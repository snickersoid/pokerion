"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface Props {
  clubId: string;
  onCreated: (game: any) => void;
}

export function CreateGameDialog({ clubId, onCreated }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const fd = new FormData(e.currentTarget);
    const res = await fetch(`/api/clubs/${clubId}/games`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        smallBlind: parseInt(fd.get("smallBlind") as string) || 10,
        bigBlind: parseInt(fd.get("bigBlind") as string) || 20,
        maxPlayers: parseInt(fd.get("maxPlayers") as string) || 9,
      }),
    });

    if (res.ok) {
      const game = await res.json();
      onCreated(game);
      setOpen(false);
    }
    setLoading(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Create Game</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a new game</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Small Blind</Label>
              <Input name="smallBlind" type="number" defaultValue={10} min={1} />
            </div>
            <div className="space-y-2">
              <Label>Big Blind</Label>
              <Input name="bigBlind" type="number" defaultValue={20} min={2} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Max Players</Label>
            <Input name="maxPlayers" type="number" defaultValue={9} min={2} max={10} />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Creating..." : "Create Game"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
