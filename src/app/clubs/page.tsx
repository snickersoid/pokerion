"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Club {
  id: string;
  name: string;
  description: string | null;
  rakePercent: number;
  owner: { id: string; name: string };
  _count: { members: number; games: number };
}

export default function ClubsPage() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetch(`/api/clubs?search=${encodeURIComponent(search)}`)
        .then((r) => r.json())
        .then((data) => {
          setClubs(data.clubs);
          setLoading(false);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Clubs</h1>
          <p className="text-muted-foreground">Find a club or create your own</p>
        </div>
        <Link href="/clubs/create">
          <Button>Create Club</Button>
        </Link>
      </div>

      <div className="mb-6">
        <Input
          placeholder="Search clubs..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader><div className="h-6 w-32 rounded bg-secondary" /></CardHeader>
              <CardContent><div className="h-4 w-full rounded bg-secondary" /></CardContent>
            </Card>
          ))}
        </div>
      ) : clubs.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-lg text-muted-foreground">No clubs found</p>
          <Link href="/clubs/create">
            <Button className="mt-4">Create the first club</Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clubs.map((club) => (
            <Link key={club.id} href={`/clubs/${club.id}`}>
              <Card className="transition-colors hover:border-primary/50">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg">{club.name}</CardTitle>
                    <Badge variant="secondary">{club.rakePercent}% rake</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="mb-3 text-sm text-muted-foreground line-clamp-2">
                    {club.description || "No description"}
                  </p>
                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span>{club._count.members} members</span>
                    <span>{club._count.games} games</span>
                    <span>by {club.owner.name}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
