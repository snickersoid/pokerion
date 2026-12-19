import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const referrals = await prisma.referral.findMany({
    where: { referrerId: session.user.id },
    include: { referee: { select: { id: true, name: true, createdAt: true } } },
    orderBy: { createdAt: "desc" },
  });

  const totalPoints = referrals.reduce((sum, r) => sum + r.pointsEarned, 0);

  return NextResponse.json({
    referralCode: session.user.id,
    referralLink: `${process.env.NEXTAUTH_URL}/register?ref=${session.user.id}`,
    referrals,
    totalPoints,
    count: referrals.length,
  });
}
