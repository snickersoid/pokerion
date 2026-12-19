"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Tournament {
  id: string;
  name: string;
  description: string | null;
  buyIn: number;
  chipType: string;
  status: string;
  maxPlayers: number;
  startTime: string;
  prizePool: number;
  club: { id: string; name: string } | null;
  _count: { players: number };
}

const STATUS_COLORS: Record<string, string> = {
  UPCOMING: "secondary",
  REGISTERING: "default",
  RUNNING: "default",
  FINISHED: "secondary",
  CANCELLED: "destructive",
};

export default function TournamentsPage() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/tournaments")
      .then((r) => r.json())
      .then((data) => {
        setTournaments(Array.isArray(data) ? data : []);
        setLoading(false);
      });
  }, []);

  const upcoming = tournaments.filter((t) => ["UPCOMING", "REGISTERING"].includes(t.status));
  const running = tournaments.filter((t) => t.status === "RUNNING");
  const finished = tournaments.filter((t) => t.status === "FINISHED");

  function TournamentCard({ t }: { t: Tournament }) {
    return (
      <Link href={`/tournaments/${t.id}`}>
        <Card className="transition-colors hover:border-primary/50">
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between">
              <CardTitle className="text-lg">{t.name}</CardTitle>
              <Badge variant={STATUS_COLORS[t.status] as any}>{t.status}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {t.description && (
              <p className="mb-2 text-sm text-muted-foreground line-clamp-1">{t.description}</p>
            )}
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Buy-in: </span>
                <span className="font-medium">{t.buyIn.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Prize Pool: </span>
                <span className="font-medium text-accent">{t.prizePool.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Players: </span>
                <span className="font-medium">
                  {t._count.players}/{t.maxPlayers}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Start: </span>
                <span className="font-medium">
                  {new Date(t.startTime).toLocaleDateString()}
                </span>
              </div>
            </div>
            {t.club && (
              <p className="mt-2 text-xs text-muted-foreground">Club: {t.club.name}</p>
            )}
          </CardContent>
        </Card>
      </Link>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader><div className="h-6 w-32 rounded bg-secondary" /></CardHeader>
              <CardContent><div className="h-16 rounded bg-secondary" /></CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Tournaments</h1>
        <p className="text-muted-foreground">Compete for prizes and climb the rankings</p>
      </div>

      <Tabs defaultValue="upcoming" className="space-y-4">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="running">Live ({running.length})</TabsTrigger>
          <TabsTrigger value="finished">Finished ({finished.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming">
          {upcoming.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No upcoming tournaments
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((t) => <TournamentCard key={t.id} t={t} />)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="running">
          {running.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No live tournaments
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {running.map((t) => <TournamentCard key={t.id} t={t} />)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="finished">
          {finished.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No finished tournaments yet
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {finished.map((t) => <TournamentCard key={t.id} t={t} />)}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
