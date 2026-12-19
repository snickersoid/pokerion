"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CreateGameDialog } from "@/components/club/create-game-dialog";

interface ClubData {
  id: string;
  name: string;
  description: string | null;
  rakePercent: number;
  owner: { id: string; name: string; rating: number };
  members: {
    id: string;
    role: string;
    clubChips: number;
    user: { id: string; name: string; rating: number; image: string | null };
  }[];
  _count: { members: number; games: number; tournaments: number };
}

interface GameData {
  id: string;
  status: string;
  smallBlind: number;
  bigBlind: number;
  maxPlayers: number;
  chipType: string;
  _count: { players: number };
}

export default function ClubPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const router = useRouter();
  const [club, setClub] = useState<ClubData | null>(null);
  const [games, setGames] = useState<GameData[]>([]);
  const [loading, setLoading] = useState(true);

  const isMember = club?.members.some((m) => m.user.id === session?.user?.id);
  const isOwner = club?.owner.id === session?.user?.id;
  const myMembership = club?.members.find((m) => m.user.id === session?.user?.id);

  useEffect(() => {
    Promise.all([
      fetch(`/api/clubs/${id}`).then((r) => r.json()),
      fetch(`/api/clubs/${id}/games`).then((r) => r.json()),
    ]).then(([clubData, gamesData]) => {
      setClub(clubData);
      setGames(Array.isArray(gamesData) ? gamesData : []);
      setLoading(false);
    });
  }, [id]);

  async function handleJoin() {
    const res = await fetch(`/api/clubs/${id}/join`, { method: "POST" });
    if (res.ok) router.refresh();
  }

  async function handleLeave() {
    const res = await fetch(`/api/clubs/${id}/join`, { method: "DELETE" });
    if (res.ok) router.push("/clubs");
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 rounded bg-secondary" />
          <div className="h-4 w-96 rounded bg-secondary" />
        </div>
      </div>
    );
  }

  if (!club) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Club not found</h1>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">{club.name}</h1>
          <p className="text-muted-foreground">{club.description || "No description"}</p>
          <div className="mt-2 flex gap-3 text-sm text-muted-foreground">
            <span>{club._count.members} members</span>
            <span>{club._count.games} games</span>
            <span>{club.rakePercent}% rake</span>
          </div>
        </div>
        <div className="flex gap-2">
          {!isMember && <Button onClick={handleJoin}>Join Club</Button>}
          {isMember && !isOwner && (
            <Button variant="outline" onClick={handleLeave}>Leave</Button>
          )}
        </div>
      </div>

      {isMember && myMembership && (
        <Card className="mb-6">
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex gap-6">
              <div>
                <p className="text-sm text-muted-foreground">Your Club Chips</p>
                <p className="text-xl font-bold text-primary">{myMembership.clubChips.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Role</p>
                <Badge>{myMembership.role}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="games" className="space-y-4">
        <TabsList>
          <TabsTrigger value="games">Games</TabsTrigger>
          <TabsTrigger value="members">Members ({club._count.members})</TabsTrigger>
        </TabsList>

        <TabsContent value="games" className="space-y-4">
          {isMember && (
            <CreateGameDialog clubId={club.id} onCreated={(game) => setGames([game, ...games])} />
          )}

          {games.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No games yet. Create one to get started!
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {games.map((game) => (
                <Link key={game.id} href={`/game/${game.id}`}>
                  <Card className="transition-colors hover:border-primary/50">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">
                          {game.smallBlind}/{game.bigBlind} Blinds
                        </CardTitle>
                        <Badge
                          variant={game.status === "PLAYING" ? "default" : "secondary"}
                        >
                          {game.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex gap-4 text-sm text-muted-foreground">
                        <span>{(game._count?.players ?? 0)}/{game.maxPlayers} players</span>
                        <span>{(game.chipType ?? "").replace(/_/g, " ")}</span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="members">
          <Card>
            <CardContent className="py-4">
              <div className="space-y-2">
                {club.members.map((member) => (
                  <div key={member.id}>
                    <Link
                      href={`/profile/${member.user.id}`}
                      className="flex items-center justify-between rounded-lg p-2 transition-colors hover:bg-secondary/50"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">
                            {member.user.name.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-medium">{member.user.name}</p>
                          <p className="text-xs text-muted-foreground">Rating: {member.user.rating}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-muted-foreground">
                          {member.clubChips.toLocaleString()} chips
                        </span>
                        <Badge variant="secondary" className="text-xs">{member.role}</Badge>
                      </div>
                    </Link>
                    <Separator />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
