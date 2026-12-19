"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";

interface TournamentData {
  id: string;
  name: string;
  description: string | null;
  buyIn: number;
  chipType: string;
  startingChips: number;
  status: string;
  maxPlayers: number;
  startTime: string;
  prizePool: number;
  blindLevel: number;
  club: { id: string; name: string } | null;
  players: {
    id: string;
    placement: number | null;
    prize: number;
    isActive: boolean;
    user: { id: string; name: string; rating: number };
  }[];
  _count: { players: number };
}

export default function TournamentPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const [tournament, setTournament] = useState<TournamentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/tournaments/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setTournament(data);
        setLoading(false);
      });
  }, [id]);

  const isRegistered = (tournament?.players ?? []).some((p) => p.user.id === session?.user?.id);
  const canRegister = tournament?.status === "REGISTERING" && !isRegistered;
  const canUnregister = tournament?.status === "REGISTERING" && isRegistered;

  async function handleRegister() {
    setActionLoading(true);
    const res = await fetch(`/api/tournaments/${id}/register`, { method: "POST" });
    if (res.ok) {
      const data = await fetch(`/api/tournaments/${id}`).then((r) => r.json());
      setTournament(data);
    }
    setActionLoading(false);
  }

  async function handleUnregister() {
    setActionLoading(true);
    const res = await fetch(`/api/tournaments/${id}/register`, { method: "DELETE" });
    if (res.ok) {
      const data = await fetch(`/api/tournaments/${id}`).then((r) => r.json());
      setTournament(data);
    }
    setActionLoading(false);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 rounded bg-secondary" />
          <div className="h-4 w-96 rounded bg-secondary" />
        </div>
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Tournament not found</h1>
      </div>
    );
  }

  const prizeStructure = calculatePrizeStructure(tournament.prizePool, tournament._count?.players ?? 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold">{tournament.name}</h1>
            {tournament.description && (
              <p className="mt-1 text-muted-foreground">{tournament.description}</p>
            )}
            {tournament.club && (
              <Link
                href={`/clubs/${tournament.club.id}`}
                className="text-sm text-primary hover:underline"
              >
                {tournament.club.name}
              </Link>
            )}
          </div>
          <Badge
            variant={tournament.status === "RUNNING" ? "default" : "secondary"}
            className="text-sm"
          >
            {tournament.status}
          </Badge>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">Buy-in</p>
            <p className="text-xl font-bold">{tournament.buyIn.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{tournament.chipType.replace(/_/g, " ")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">Prize Pool</p>
            <p className="text-xl font-bold text-accent">{tournament.prizePool.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">Players</p>
            <p className="text-xl font-bold">
              {tournament._count?.players ?? 0}/{tournament.maxPlayers}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">Starting Chips</p>
            <p className="text-xl font-bold">{tournament.startingChips.toLocaleString()}</p>
          </CardContent>
        </Card>
      </div>

      <div className="mb-6 flex gap-3">
        {canRegister && (
          <Button onClick={handleRegister} disabled={actionLoading}>
            {actionLoading ? "Registering..." : `Register (${tournament.buyIn} chips)`}
          </Button>
        )}
        {canUnregister && (
          <Button variant="destructive" onClick={handleUnregister} disabled={actionLoading}>
            {actionLoading ? "Unregistering..." : "Unregister"}
          </Button>
        )}
        {isRegistered && <Badge>Registered</Badge>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Players ({tournament._count?.players ?? 0})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(tournament.players ?? []).map((p, idx) => (
                <div key={p.id}>
                  <Link
                    href={`/profile/${p.user.id}`}
                    className="flex items-center justify-between rounded-lg p-2 transition-colors hover:bg-secondary/50"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-center text-sm text-muted-foreground">
                        {p.placement || idx + 1}
                      </span>
                      <Avatar className="h-7 w-7">
                        <AvatarFallback className="text-xs">
                          {p.user.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{p.user.name}</p>
                        <p className="text-xs text-muted-foreground">Rating: {p.user.rating}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {p.prize > 0 && (
                        <span className="text-sm font-medium text-accent">
                          +{p.prize.toLocaleString()}
                        </span>
                      )}
                      {!p.isActive && tournament.status === "RUNNING" && (
                        <Badge variant="secondary" className="text-xs">Eliminated</Badge>
                      )}
                    </div>
                  </Link>
                  <Separator />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Prize Structure</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {prizeStructure.map((p, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{p.place}</span>
                  <span className="font-medium text-accent">{p.prize.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function calculatePrizeStructure(pool: number, playerCount: number) {
  if (playerCount <= 2) {
    return [{ place: "1st", prize: pool }];
  }
  if (playerCount <= 6) {
    return [
      { place: "1st", prize: Math.floor(pool * 0.65) },
      { place: "2nd", prize: Math.floor(pool * 0.35) },
    ];
  }
  return [
    { place: "1st", prize: Math.floor(pool * 0.5) },
    { place: "2nd", prize: Math.floor(pool * 0.3) },
    { place: "3rd", prize: Math.floor(pool * 0.2) },
  ];
}
