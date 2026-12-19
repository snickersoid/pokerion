import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const club = await prisma.club.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, rating: true } },
      members: {
        include: { user: { select: { id: true, name: true, rating: true, image: true } } },
        orderBy: { role: "asc" },
      },
      _count: { select: { members: true, games: true, tournaments: true } },
    },
  });

  if (!club) {
    return NextResponse.json({ error: "Club not found" }, { status: 404 });
  }

  return NextResponse.json(club);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const club = await prisma.club.findUnique({ where: { id } });
  if (!club) return NextResponse.json({ error: "Club not found" }, { status: 404 });
  if (club.ownerId !== session.user.id) {
    return NextResponse.json({ error: "Not the club owner" }, { status: 403 });
  }

  const data = await req.json();
  const updated = await prisma.club.update({ where: { id }, data });

  return NextResponse.json(updated);
}
