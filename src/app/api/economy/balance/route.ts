import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { platformPoints: true, globalChips: true },
  });

  const clubBalances = await prisma.clubMember.findMany({
    where: { userId: session.user.id },
    select: { clubChips: true, club: { select: { id: true, name: true } } },
  });

  return NextResponse.json({
    platformPoints: user?.platformPoints || 0,
    globalChips: user?.globalChips || 0,
    clubBalances: clubBalances.map((cb) => ({
      clubId: cb.club.id,
      clubName: cb.club.name,
      chips: cb.clubChips,
    })),
  });
}
