import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const game = await prisma.game.findUnique({
    where: { id },
    include: {
      club: { select: { id: true, name: true } },
      players: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { seatIndex: "asc" },
      },
      _count: { select: { players: true, actions: true } },
    },
  });

  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  return NextResponse.json(game);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const { action } = await req.json();

  if (action === "join") {
    const game = await prisma.game.findUnique({
      where: { id },
      include: { players: true },
    });

    if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

    const existingPlayer = game.players.find((p) => p.userId === session.user.id);
    if (existingPlayer) {
      return NextResponse.json({ error: "Already in game" }, { status: 409 });
    }

    if (game.players.length >= game.maxPlayers) {
      return NextResponse.json({ error: "Game is full" }, { status: 400 });
    }

    const takenSeats = game.players.map((p) => p.seatIndex);
    const availableSeat = Array.from({ length: game.maxPlayers }, (_, i) => i).find(
      (s) => !takenSeats.includes(s)
    );

    if (availableSeat === undefined) {
      return NextResponse.json({ error: "No available seats" }, { status: 400 });
    }

    let buyIn = 0;
    if (game.chipType === "CLUB_CHIPS" && game.clubId) {
      const member = await prisma.clubMember.findUnique({
        where: { userId_clubId: { userId: session.user.id, clubId: game.clubId } },
      });
      if (!member) return NextResponse.json({ error: "Not a club member" }, { status: 403 });
      buyIn = Math.min(member.clubChips, game.bigBlind * 100);
      await prisma.clubMember.update({
        where: { userId_clubId: { userId: session.user.id, clubId: game.clubId } },
        data: { clubChips: { decrement: buyIn } },
      });
    } else if (game.chipType === "GLOBAL_CHIPS") {
      const user = await prisma.user.findUnique({ where: { id: session.user.id } });
      if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
      buyIn = Math.min(user.globalChips, game.bigBlind * 100);
      await prisma.user.update({
        where: { id: session.user.id },
        data: { globalChips: { decrement: buyIn } },
      });
    }

    const player = await prisma.gamePlayer.create({
      data: {
        gameId: id,
        userId: session.user.id,
        seatIndex: availableSeat,
        chips: buyIn || game.bigBlind * 100,
      },
    });

    return NextResponse.json(player, { status: 201 });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
