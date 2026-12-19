import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clubId, amount, direction } = await req.json();

  if (!clubId || !amount || amount <= 0) {
    return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
  }

  const member = await prisma.clubMember.findUnique({
    where: { userId_clubId: { userId: session.user.id, clubId } },
  });

  if (!member) {
    return NextResponse.json({ error: "Not a club member" }, { status: 403 });
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const conversionRate = 0.9; // 10% fee on conversion

  if (direction === "club_to_global") {
    if (member.clubChips < amount) {
      return NextResponse.json({ error: "Insufficient club chips" }, { status: 400 });
    }

    const globalAmount = Math.floor(amount * conversionRate);

    await prisma.$transaction([
      prisma.clubMember.update({
        where: { userId_clubId: { userId: session.user.id, clubId } },
        data: { clubChips: { decrement: amount } },
      }),
      prisma.user.update({
        where: { id: session.user.id },
        data: { globalChips: { increment: globalAmount } },
      }),
      prisma.transaction.create({
        data: {
          userId: session.user.id,
          type: "CONVERT",
          chipType: "CLUB_CHIPS",
          amount: -amount,
          description: `Converted ${amount} club chips to ${globalAmount} global chips`,
        },
      }),
      prisma.transaction.create({
        data: {
          userId: session.user.id,
          type: "CONVERT",
          chipType: "GLOBAL_CHIPS",
          amount: globalAmount,
          description: `Received ${globalAmount} global chips from conversion`,
        },
      }),
    ]);

    return NextResponse.json({ converted: globalAmount, fee: amount - globalAmount });
  }

  if (direction === "global_to_club") {
    if (user.globalChips < amount) {
      return NextResponse.json({ error: "Insufficient global chips" }, { status: 400 });
    }

    const clubAmount = Math.floor(amount * conversionRate);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: session.user.id },
        data: { globalChips: { decrement: amount } },
      }),
      prisma.clubMember.update({
        where: { userId_clubId: { userId: session.user.id, clubId } },
        data: { clubChips: { increment: clubAmount } },
      }),
      prisma.transaction.create({
        data: {
          userId: session.user.id,
          type: "CONVERT",
          chipType: "GLOBAL_CHIPS",
          amount: -amount,
          description: `Converted ${amount} global chips to ${clubAmount} club chips`,
        },
      }),
      prisma.transaction.create({
        data: {
          userId: session.user.id,
          type: "CONVERT",
          chipType: "CLUB_CHIPS",
          amount: clubAmount,
          description: `Received ${clubAmount} club chips from conversion`,
        },
      }),
    ]);

    return NextResponse.json({ converted: clubAmount, fee: amount - clubAmount });
  }

  return NextResponse.json({ error: "Invalid direction" }, { status: 400 });
}
