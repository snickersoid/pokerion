import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const club = await prisma.club.findUnique({ where: { id } });
  if (!club) return NextResponse.json({ error: "Club not found" }, { status: 404 });

  const existing = await prisma.clubMember.findUnique({
    where: { userId_clubId: { userId: session.user.id, clubId: id } },
  });

  if (existing) {
    return NextResponse.json({ error: "Already a member" }, { status: 409 });
  }

  const member = await prisma.clubMember.create({
    data: {
      userId: session.user.id,
      clubId: id,
      role: "MEMBER",
      clubChips: 1000,
    },
  });

  return NextResponse.json(member, { status: 201 });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const member = await prisma.clubMember.findUnique({
    where: { userId_clubId: { userId: session.user.id, clubId: id } },
  });

  if (!member) return NextResponse.json({ error: "Not a member" }, { status: 404 });
  if (member.role === "OWNER") {
    return NextResponse.json({ error: "Owner cannot leave the club" }, { status: 400 });
  }

  await prisma.clubMember.delete({
    where: { userId_clubId: { userId: session.user.id, clubId: id } },
  });

  return NextResponse.json({ success: true });
}
