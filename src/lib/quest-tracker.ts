/**
 * Quest Progress Tracker
 *
 * Automatically updates UserQuest progress when events happen.
 * Events: games_played, games_won, clubs_created, clubs_joined,
 *         tournaments_played, tournaments_won, referrals
 */

import type { PrismaClient } from "@/generated/prisma/client";

type QuestEventType =
  | "games_played"
  | "games_won"
  | "clubs_created"
  | "clubs_joined"
  | "tournaments_played"
  | "tournaments_won"
  | "referrals";

export async function trackQuestEvent(
  prisma: PrismaClient,
  userId: string,
  eventType: QuestEventType,
  increment: number = 1
): Promise<void> {
  try {
    const quests = await prisma.quest.findMany({
      where: { type: eventType },
    });

    if (quests.length === 0) return;

    for (const quest of quests) {
      const existing = await prisma.userQuest.findUnique({
        where: { userId_questId: { userId, questId: quest.id } },
      });

      if (existing) {
        if (existing.completed) continue;

        const newProgress = Math.min(existing.progress + increment, quest.target);
        await prisma.userQuest.update({
          where: { userId_questId: { userId, questId: quest.id } },
          data: {
            progress: newProgress,
            completed: newProgress >= quest.target,
          },
        });
      } else {
        const progress = Math.min(increment, quest.target);
        await prisma.userQuest.create({
          data: {
            userId,
            questId: quest.id,
            progress,
            completed: progress >= quest.target,
          },
        });
      }
    }
  } catch (err) {
    console.error(`[QuestTracker] Error tracking ${eventType} for user ${userId}:`, err);
  }
}

/**
 * Batch-check all quests for a user based on their actual stats.
 * Useful for recalculating after data migration.
 */
export async function syncQuestProgress(
  prisma: PrismaClient,
  userId: string
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      gamesPlayed: true,
      gamesWon: true,
      _count: {
        select: {
          ownedClubs: true,
          clubMemberships: true,
          tournamentPlayers: true,
          sentReferrals: true,
        },
      },
    },
  });

  if (!user) return;

  const statsMap: Record<string, number> = {
    games_played: user.gamesPlayed,
    games_won: user.gamesWon,
    clubs_created: user._count.ownedClubs,
    clubs_joined: user._count.clubMemberships,
    tournaments_played: user._count.tournamentPlayers,
    referrals: user._count.sentReferrals,
  };

  const quests = await prisma.quest.findMany();

  for (const quest of quests) {
    const actualProgress = statsMap[quest.type] ?? 0;

    await prisma.userQuest.upsert({
      where: { userId_questId: { userId, questId: quest.id } },
      create: {
        userId,
        questId: quest.id,
        progress: Math.min(actualProgress, quest.target),
        completed: actualProgress >= quest.target,
      },
      update: {
        progress: Math.min(actualProgress, quest.target),
        completed: actualProgress >= quest.target,
      },
    });
  }
}
