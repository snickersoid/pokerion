import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({
    where: { id },
    include: { _count: { select: { players: true } } },
  });

  if (!tournament) return NextResponse.json({ error: "Tournament not found" }, { status: 404 });
  if (tournament.status !== "REGISTERING") {
    return NextResponse.json({ error: "Registration is closed" }, { status: 400 });
  }
  if (tournament._count.players >= tournament.maxPlayers) {
    return NextResponse.json({ error: "Tournament is full" }, { status: 400 });
  }

  const existing = await prisma.tournamentPlayer.findUnique({
    where: { tournamentId_userId: { tournamentId: id, userId: session.user.id } },
  });
  if (existing) return NextResponse.json({ error: "Already registered" }, { status: 409 });

  // Deduct buy-in
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (tournament.chipType === "GLOBAL_CHIPS") {
    if (user.globalChips < tournament.buyIn) {
      return NextResponse.json({ error: "Insufficient global chips" }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: session.user.id },
      data: { globalChips: { decrement: tournament.buyIn } },
    });
  } else if (tournament.chipType === "CLUB_CHIPS" && tournament.clubId) {
    const member = await prisma.clubMember.findUnique({
      where: { userId_clubId: { userId: session.user.id, clubId: tournament.clubId } },
    });
    if (!member) return NextResponse.json({ error: "Not a club member" }, { status: 403 });
    if (member.clubChips < tournament.buyIn) {
      return NextResponse.json({ error: "Insufficient club chips" }, { status: 400 });
    }
    await prisma.clubMember.update({
      where: { userId_clubId: { userId: session.user.id, clubId: tournament.clubId } },
      data: { clubChips: { decrement: tournament.buyIn } },
    });
  }

  const player = await prisma.tournamentPlayer.create({
    data: { tournamentId: id, userId: session.user.id },
  });

  await prisma.tournament.update({
    where: { id },
    data: { prizePool: { increment: tournament.buyIn } },
  });

  await prisma.transaction.create({
    data: {
      userId: session.user.id,
      type: "BUY_IN",
      chipType: tournament.chipType,
      amount: -tournament.buyIn,
      description: `Tournament buy-in: ${tournament.name}`,
    },
  });

  return NextResponse.json(player, { status: 201 });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({ where: { id } });
  if (!tournament) return NextResponse.json({ error: "Tournament not found" }, { status: 404 });
  if (tournament.status !== "REGISTERING") {
    return NextResponse.json({ error: "Cannot unregister after start" }, { status: 400 });
  }

  const player = await prisma.tournamentPlayer.findUnique({
    where: { tournamentId_userId: { tournamentId: id, userId: session.user.id } },
  });
  if (!player) return NextResponse.json({ error: "Not registered" }, { status: 404 });

  await prisma.tournamentPlayer.delete({
    where: { tournamentId_userId: { tournamentId: id, userId: session.user.id } },
  });

  // Refund buy-in
  if (tournament.chipType === "GLOBAL_CHIPS") {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { globalChips: { increment: tournament.buyIn } },
    });
  } else if (tournament.chipType === "CLUB_CHIPS" && tournament.clubId) {
    await prisma.clubMember.update({
      where: { userId_clubId: { userId: session.user.id, clubId: tournament.clubId } },
      data: { clubChips: { increment: tournament.buyIn } },
    });
  }

  await prisma.tournament.update({
    where: { id },
    data: { prizePool: { decrement: tournament.buyIn } },
  });

  return NextResponse.json({ success: true });
}
