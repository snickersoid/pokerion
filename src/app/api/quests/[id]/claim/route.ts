import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const userQuest = await prisma.userQuest.findUnique({
    where: { userId_questId: { userId: session.user.id, questId: id } },
    include: { quest: true },
  });

  if (!userQuest) return NextResponse.json({ error: "Quest not found" }, { status: 404 });
  if (!userQuest.completed) return NextResponse.json({ error: "Quest not completed" }, { status: 400 });
  if (userQuest.claimedAt) return NextResponse.json({ error: "Already claimed" }, { status: 409 });

  await prisma.userQuest.update({
    where: { userId_questId: { userId: session.user.id, questId: id } },
    data: { claimedAt: new Date() },
  });

  if (userQuest.quest.rewardType === "PLATFORM_POINTS") {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { platformPoints: { increment: userQuest.quest.reward } },
    });
  } else if (userQuest.quest.rewardType === "GLOBAL_CHIPS") {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { globalChips: { increment: userQuest.quest.reward } },
    });
  }

  await prisma.transaction.create({
    data: {
      userId: session.user.id,
      type: "EARN",
      chipType: userQuest.quest.rewardType,
      amount: userQuest.quest.reward,
      description: `Quest reward: ${userQuest.quest.title}`,
    },
  });

  return NextResponse.json({ success: true, reward: userQuest.quest.reward });
}
