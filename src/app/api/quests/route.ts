import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const quests = await prisma.quest.findMany({
    include: {
      userQuests: {
        where: { userId: session.user.id },
        take: 1,
      },
    },
  });

  const result = quests.map((q) => ({
    id: q.id,
    title: q.title,
    description: q.description,
    reward: q.reward,
    rewardType: q.rewardType,
    target: q.target,
    type: q.type,
    progress: q.userQuests[0]?.progress || 0,
    completed: q.userQuests[0]?.completed || false,
    claimed: !!q.userQuests[0]?.claimedAt,
  }));

  return NextResponse.json(result);
}
