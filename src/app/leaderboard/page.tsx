"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

interface LeaderboardUser {
  id: string;
  name: string;
  rating: number;
  platformPoints: number;
  globalChips: number;
  gamesPlayed: number;
  gamesWon: number;
  rank: number;
}

export default function LeaderboardPage() {
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [sort, setSort] = useState("rating");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboard?sort=${sort}`)
      .then((r) => r.json())
      .then((data) => {
        setUsers(data.users || []);
        setLoading(false);
      });
  }, [sort]);

  function getRankBadge(rank: number) {
    if (rank === 1) return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">1st</Badge>;
    if (rank === 2) return <Badge className="bg-gray-400/20 text-gray-300 border-gray-400/30">2nd</Badge>;
    if (rank === 3) return <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30">3rd</Badge>;
    return <span className="w-8 text-center text-sm text-muted-foreground">#{rank}</span>;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Leaderboard</h1>
        <p className="text-muted-foreground">Top players across the platform</p>
      </div>

      <Tabs
        value={sort}
        onValueChange={setSort}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="rating">Rating</TabsTrigger>
          <TabsTrigger value="points">Points</TabsTrigger>
          <TabsTrigger value="wins">Wins</TabsTrigger>
          <TabsTrigger value="games">Games Played</TabsTrigger>
        </TabsList>

        <TabsContent value={sort}>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Top Players by {sort.charAt(0).toUpperCase() + sort.slice(1)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="h-12 animate-pulse rounded-lg bg-secondary" />
                  ))}
                </div>
              ) : users.length === 0 ? (
                <p className="py-8 text-center text-muted-foreground">No players yet</p>
              ) : (
                <div className="space-y-1">
                  {users.map((user) => (
                    <Link
                      key={user.id}
                      href={`/profile/${user.id}`}
                      className="flex items-center justify-between rounded-lg p-3 transition-colors hover:bg-secondary/50"
                    >
                      <div className="flex items-center gap-3">
                        {getRankBadge(user.rank)}
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs font-semibold">
                            {user.name.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{user.name}</span>
                      </div>
                      <div className="flex items-center gap-6 text-sm">
                        <div className="text-right">
                          <p className="font-medium">{user.rating}</p>
                          <p className="text-xs text-muted-foreground">Rating</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">{user.platformPoints.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">Points</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">
                            {user.gamesPlayed > 0
                              ? `${((user.gamesWon / user.gamesPlayed) * 100).toFixed(0)}%`
                              : "N/A"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {user.gamesWon}W / {user.gamesPlayed}G
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
