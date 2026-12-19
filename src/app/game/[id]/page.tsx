"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { PokerTable } from "@/components/game/poker-table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface GameData {
  id: string;
  type: string;
  chipType: string;
  status: string;
  smallBlind: number;
  bigBlind: number;
  maxPlayers: number;
  club: { id: string; name: string } | null;
  players: { id: string; userId: string; seatIndex: number; chips: number }[];
}

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();
  const [game, setGame] = useState<GameData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/game/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setGame(null);
        } else {
          setGame(data);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading || authStatus === "loading") {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="animate-pulse text-lg text-muted-foreground">Loading game...</div>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="flex h-[calc(100vh-4rem)] flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold">Game not found</h1>
        <Button variant="outline" onClick={() => router.back()}>
          Go back
        </Button>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex h-[calc(100vh-4rem)] flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold">Please log in to play</h1>
        <Button onClick={() => router.push("/login")}>Log In</Button>
      </div>
    );
  }

  const myPlayer = game.players.find((p) => p.userId === session.user?.id);
  const defaultBuyIn = myPlayer?.chips || game.bigBlind * 100;

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-2">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            ← Back
          </Button>
          {game.club && (
            <span className="text-sm text-muted-foreground">{game.club.name}</span>
          )}
          <Badge variant="secondary">
            {game.smallBlind}/{game.bigBlind}
          </Badge>
          <Badge variant="secondary">{game.chipType.replace(/_/g, " ")}</Badge>
        </div>
        <div className="text-sm text-muted-foreground">
          {game.maxPlayers} max players
        </div>
      </div>

      {/* Table — auto-joins via socket */}
      <div className="flex-1 p-4">
        <PokerTable gameId={game.id} buyInChips={defaultBuyIn} />
      </div>
    </div>
  );
}
