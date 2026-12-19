import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      clubMemberships: { include: { club: true }, take: 5 },
      _count: { select: { gamePlayers: true, tournamentPlayers: true } },
    },
  });

  if (!user) redirect("/login");

  const activeGames = await prisma.game.count({
    where: { status: "PLAYING", players: { some: { userId: user.id } } },
  });

  const upcomingTournaments = await prisma.tournament.findMany({
    where: {
      status: { in: ["UPCOMING", "REGISTERING"] },
      players: { some: { userId: user.id } },
    },
    take: 3,
    orderBy: { startTime: "asc" },
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Welcome back, {user.name}</h1>
        <p className="text-muted-foreground">Your poker command center</p>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Platform Points
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{user.platformPoints.toLocaleString()}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Global Chips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-accent">{user.globalChips.toLocaleString()}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Rating
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{user.rating}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Win Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {user.gamesPlayed > 0
                ? `${((user.gamesWon / user.gamesPlayed) * 100).toFixed(1)}%`
                : "N/A"}
            </div>
            <p className="text-xs text-muted-foreground">
              {user.gamesWon}W / {user.gamesPlayed}G
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>My Clubs</CardTitle>
            <Link href="/clubs">
              <Button variant="outline" size="sm">View all</Button>
            </Link>
          </CardHeader>
          <CardContent>
            {user.clubMemberships.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-muted-foreground mb-3">You haven&apos;t joined any clubs yet</p>
                <Link href="/clubs">
                  <Button>Browse Clubs</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {user.clubMemberships.map((m) => (
                  <Link key={m.id} href={`/clubs/${m.club.id}`} className="block">
                    <div className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-secondary/50">
                      <div>
                        <p className="font-medium">{m.club.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {m.clubChips.toLocaleString()} chips
                        </p>
                      </div>
                      <Badge variant="secondary">{m.role}</Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <Link href="/clubs/create">
                <Button variant="outline" className="w-full">Create Club</Button>
              </Link>
              <Link href="/clubs">
                <Button variant="outline" className="w-full">Join Club</Button>
              </Link>
              <Link href="/tournaments">
                <Button variant="outline" className="w-full">Tournaments</Button>
              </Link>
              <Link href="/leaderboard">
                <Button variant="outline" className="w-full">Leaderboard</Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Active Games</span>
                  <span className="font-medium">{activeGames}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Upcoming Tournaments</span>
                  <span className="font-medium">{upcomingTournaments.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Games</span>
                  <span className="font-medium">{user._count.gamePlayers}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
