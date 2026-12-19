import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const clubId = searchParams.get("clubId");

  const where: any = {};
  if (status) where.status = status;
  if (clubId) where.clubId = clubId;

  const tournaments = await prisma.tournament.findMany({
    where,
    include: {
      club: { select: { id: true, name: true } },
      _count: { select: { players: true } },
    },
    orderBy: { startTime: "asc" },
    take: 20,
  });

  return NextResponse.json(tournaments);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { name, description, buyIn, chipType, startingChips, maxPlayers, startTime, clubId } =
    await req.json();

  if (!name || !startTime) {
    return NextResponse.json({ error: "Name and start time are required" }, { status: 400 });
  }

  if (clubId) {
    const member = await prisma.clubMember.findUnique({
      where: { userId_clubId: { userId: session.user.id, clubId } },
    });
    if (!member || (member.role !== "OWNER" && member.role !== "ADMIN")) {
      return NextResponse.json({ error: "Only club owners/admins can create tournaments" }, { status: 403 });
    }
  }

  const tournament = await prisma.tournament.create({
    data: {
      name,
      description,
      buyIn: buyIn || 100,
      chipType: chipType || "CLUB_CHIPS",
      startingChips: startingChips || 1500,
      maxPlayers: maxPlayers || 50,
      startTime: new Date(startTime),
      status: "REGISTERING",
      clubId,
    },
  });

  return NextResponse.json(tournament, { status: 201 });
}
