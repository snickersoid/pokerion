import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || "";
  const page = parseInt(searchParams.get("page") || "1");
  const limit = 12;

  const clubs = await prisma.club.findMany({
    where: {
      isPublic: true,
      ...(search && { name: { contains: search, mode: "insensitive" } }),
    },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { members: true, games: true } },
    },
    orderBy: { members: { _count: "desc" } },
    skip: (page - 1) * limit,
    take: limit,
  });

  const total = await prisma.club.count({
    where: {
      isPublic: true,
      ...(search && { name: { contains: search, mode: "insensitive" } }),
    },
  });

  return NextResponse.json({ clubs, total, pages: Math.ceil(total / limit) });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { name, description, rakePercent, isPublic } = await req.json();

  if (!name || name.length < 2) {
    return NextResponse.json({ error: "Club name must be at least 2 characters" }, { status: 400 });
  }

  const existing = await prisma.club.findUnique({ where: { name } });
  if (existing) {
    return NextResponse.json({ error: "Club name already taken" }, { status: 409 });
  }

  const club = await prisma.club.create({
    data: {
      name,
      description,
      rakePercent: rakePercent ?? 5,
      isPublic: isPublic ?? true,
      ownerId: session.user.id,
      members: {
        create: {
          userId: session.user.id,
          role: "OWNER",
          clubChips: 10000,
        },
      },
    },
  });

  return NextResponse.json(club, { status: 201 });
}
