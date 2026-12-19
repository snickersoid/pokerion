import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const quests = [
    {
      title: "First Game",
      description: "Play your first poker game",
      reward: 50,
      rewardType: "PLATFORM_POINTS" as const,
      target: 1,
      type: "games_played",
    },
    {
      title: "Winning Streak",
      description: "Win 5 poker games",
      reward: 200,
      rewardType: "PLATFORM_POINTS" as const,
      target: 5,
      type: "games_won",
    },
    {
      title: "Club Founder",
      description: "Create your own poker club",
      reward: 100,
      rewardType: "PLATFORM_POINTS" as const,
      target: 1,
      type: "clubs_created",
    },
    {
      title: "Social Butterfly",
      description: "Join 3 different clubs",
      reward: 150,
      rewardType: "PLATFORM_POINTS" as const,
      target: 3,
      type: "clubs_joined",
    },
    {
      title: "Tournament Player",
      description: "Participate in your first tournament",
      reward: 100,
      rewardType: "PLATFORM_POINTS" as const,
      target: 1,
      type: "tournaments_played",
    },
    {
      title: "High Roller",
      description: "Play 50 games total",
      reward: 500,
      rewardType: "GLOBAL_CHIPS" as const,
      target: 50,
      type: "games_played",
    },
    {
      title: "Referral Master",
      description: "Invite 5 friends to the platform",
      reward: 500,
      rewardType: "PLATFORM_POINTS" as const,
      target: 5,
      type: "referrals",
    },
    {
      title: "Champion",
      description: "Win a tournament",
      reward: 1000,
      rewardType: "GLOBAL_CHIPS" as const,
      target: 1,
      type: "tournaments_won",
    },
  ];

  for (const quest of quests) {
    await prisma.quest.upsert({
      where: { id: quest.type + "_" + quest.target },
      update: quest,
      create: { id: quest.type + "_" + quest.target, ...quest },
    });
  }

  console.log("Seed completed: quests created");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
