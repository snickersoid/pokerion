import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const games = await prisma.game.findMany({
    where: { clubId: id },
    include: {
      players: { include: { user: { select: { id: true, name: true } } } },
      _count: { select: { players: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return NextResponse.json(games);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const member = await prisma.clubMember.findUnique({
    where: { userId_clubId: { userId: session.user.id, clubId: id } },
  });

  if (!member) return NextResponse.json({ error: "Not a club member" }, { status: 403 });

  const { smallBlind, bigBlind, maxPlayers, chipType } = await req.json();

  const game = await prisma.game.create({
    data: {
      clubId: id,
      type: "CASH",
      chipType: chipType || "CLUB_CHIPS",
      smallBlind: smallBlind || 10,
      bigBlind: bigBlind || 20,
      maxPlayers: maxPlayers || 9,
      status: "WAITING",
    },
  });

  const withCount = await prisma.game.findUnique({
    where: { id: game.id },
    select: {
      id: true,
      status: true,
      smallBlind: true,
      bigBlind: true,
      maxPlayers: true,
      chipType: true,
      _count: { select: { players: true } },
    },
  });

  return NextResponse.json(withCount ?? game, { status: 201 });
}
