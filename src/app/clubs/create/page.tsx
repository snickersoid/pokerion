"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function CreateClubPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const formData = new FormData(e.currentTarget);

    const res = await fetch("/api/clubs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        description: formData.get("description"),
        rakePercent: parseFloat(formData.get("rakePercent") as string) || 5,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to create club");
      setLoading(false);
      return;
    }

    const club = await res.json();
    router.push(`/clubs/${club.id}`);
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Create a Club</CardTitle>
          <CardDescription>Start your own poker club and invite players</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
            )}
            <div className="space-y-2">
              <Label htmlFor="name">Club Name</Label>
              <Input id="name" name="name" required placeholder="Enter club name" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input id="description" name="description" placeholder="What is your club about?" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rakePercent">Rake %</Label>
              <Input id="rakePercent" name="rakePercent" type="number" min={0} max={20} step={0.5} defaultValue={5} />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating..." : "Create Club"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
