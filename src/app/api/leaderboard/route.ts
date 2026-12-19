import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sortBy = searchParams.get("sort") || "rating";
  const page = parseInt(searchParams.get("page") || "1");
  const limit = 50;

  const orderBy: any = {};
  if (sortBy === "rating") orderBy.rating = "desc";
  else if (sortBy === "points") orderBy.platformPoints = "desc";
  else if (sortBy === "wins") orderBy.gamesWon = "desc";
  else if (sortBy === "games") orderBy.gamesPlayed = "desc";
  else orderBy.rating = "desc";

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        image: true,
        rating: true,
        platformPoints: true,
        globalChips: true,
        gamesPlayed: true,
        gamesWon: true,
      },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count(),
  ]);

  return NextResponse.json({
    users: users.map((u, i) => ({ ...u, rank: (page - 1) * limit + i + 1 })),
    total,
    pages: Math.ceil(total / limit),
  });
}
