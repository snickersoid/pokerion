/**
 * Tournament Manager — full tournament lifecycle.
 *
 * Handles: starting, blind levels, player elimination,
 * table balancing, prize distribution, and DB persistence.
 */

import { prisma } from "./prisma";
import { PokerEngine } from "./poker/engine";
import { calculateElo, type EloPlayer } from "./elo";
import { trackQuestEvent } from "./quest-tracker";

interface BlindLevel {
  level: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  durationMs: number;
}

const DEFAULT_BLIND_STRUCTURE: BlindLevel[] = [
  { level: 1, smallBlind: 10, bigBlind: 20, ante: 0, durationMs: 10 * 60000 },
  { level: 2, smallBlind: 15, bigBlind: 30, ante: 0, durationMs: 10 * 60000 },
  { level: 3, smallBlind: 25, bigBlind: 50, ante: 5, durationMs: 10 * 60000 },
  { level: 4, smallBlind: 50, bigBlind: 100, ante: 10, durationMs: 10 * 60000 },
  { level: 5, smallBlind: 75, bigBlind: 150, ante: 15, durationMs: 8 * 60000 },
  { level: 6, smallBlind: 100, bigBlind: 200, ante: 25, durationMs: 8 * 60000 },
  { level: 7, smallBlind: 150, bigBlind: 300, ante: 30, durationMs: 8 * 60000 },
  { level: 8, smallBlind: 200, bigBlind: 400, ante: 50, durationMs: 6 * 60000 },
  { level: 9, smallBlind: 300, bigBlind: 600, ante: 75, durationMs: 6 * 60000 },
  { level: 10, smallBlind: 500, bigBlind: 1000, ante: 100, durationMs: 6 * 60000 },
  { level: 11, smallBlind: 750, bigBlind: 1500, ante: 150, durationMs: 5 * 60000 },
  { level: 12, smallBlind: 1000, bigBlind: 2000, ante: 200, durationMs: 5 * 60000 },
];

function getPayoutStructure(playerCount: number): number[] {
  if (playerCount <= 6) return [70, 30];
  if (playerCount <= 18) return [50, 30, 20];
  if (playerCount <= 27) return [40, 25, 18, 10, 7];
  return [35, 22, 15, 10, 7, 5, 3, 2, 1];
}

interface TournamentState {
  id: string;
  blindLevel: number;
  blindTimer: NodeJS.Timeout | null;
  tables: Map<string, PokerEngine>;
  playerChips: Map<string, number>;
  eliminationOrder: string[];
  startedAt: number;
  totalPlayers: number;
  prizePool: number;
}

const activeTournaments = new Map<string, TournamentState>();

/**
 * Start a tournament: assign seats, create tables, begin.
 */
export async function startTournament(tournamentId: string): Promise<boolean> {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      players: { include: { user: { select: { id: true, name: true } } } },
    },
  });

  if (!tournament || tournament.status !== "REGISTERING") return false;
  if (tournament.players.length < 2) return false;

  const players = tournament.players.map((tp) => ({
    id: tp.user.id,
    name: tp.user.name,
  }));

  const shuffled = [...players].sort(() => Math.random() - 0.5);

  const maxPerTable = 9;
  const tableCount = Math.ceil(shuffled.length / maxPerTable);
  const tables = new Map<string, PokerEngine>();
  const playerChips = new Map<string, number>();

  for (let t = 0; t < tableCount; t++) {
    const tableId = `${tournamentId}_table_${t}`;
    const tablePlayers = shuffled.filter((_, i) => i % tableCount === t);

    const engine = new PokerEngine(
      PokerEngine.createGame(
        tableId,
        DEFAULT_BLIND_STRUCTURE[0].smallBlind,
        DEFAULT_BLIND_STRUCTURE[0].bigBlind
      )
    );

    tablePlayers.forEach((p, seat) => {
      engine.addPlayer({
        id: p.id,
        name: p.name,
        chips: tournament.startingChips,
        seatIndex: seat,
      });
      playerChips.set(p.id, tournament.startingChips);
    });

    tables.set(tableId, engine);
  }

  const state: TournamentState = {
    id: tournamentId,
    blindLevel: 0,
    blindTimer: null,
    tables,
    playerChips,
    eliminationOrder: [],
    startedAt: Date.now(),
    totalPlayers: players.length,
    prizePool: tournament.prizePool,
  };

  activeTournaments.set(tournamentId, state);

  await prisma.tournament.update({
    where: { id: tournamentId },
    data: { status: "RUNNING", blindLevel: 1 },
  });

  scheduleBlindsUp(state);

  return true;
}

/**
 * Schedule blind level increase.
 */
function scheduleBlindsUp(state: TournamentState): void {
  const level = DEFAULT_BLIND_STRUCTURE[state.blindLevel];
  if (!level) return;

  state.blindTimer = setTimeout(() => {
    state.blindLevel = Math.min(state.blindLevel + 1, DEFAULT_BLIND_STRUCTURE.length - 1);
    const newLevel = DEFAULT_BLIND_STRUCTURE[state.blindLevel];

    for (const engine of state.tables.values()) {
      engine.state.smallBlind = newLevel.smallBlind;
      engine.state.bigBlind = newLevel.bigBlind;
    }

    prisma.tournament.update({
      where: { id: state.id },
      data: { blindLevel: state.blindLevel + 1 },
    }).catch(() => {});

    scheduleBlindsUp(state);
  }, level.durationMs);
}

/**
 * Eliminate a player from the tournament.
 */
export async function eliminatePlayer(
  tournamentId: string,
  playerId: string
): Promise<void> {
  const state = activeTournaments.get(tournamentId);
  if (!state) return;

  state.eliminationOrder.push(playerId);
  state.playerChips.delete(playerId);

  const placement = state.totalPlayers - state.eliminationOrder.length + 1;

  await prisma.tournamentPlayer.updateMany({
    where: { tournamentId, userId: playerId },
    data: { placement, isActive: false },
  });

  const remainingPlayers = state.totalPlayers - state.eliminationOrder.length;

  if (remainingPlayers <= 1) {
    await finishTournament(tournamentId);
  } else {
    await rebalanceTables(state);
  }
}

/**
 * Rebalance tables when player counts become uneven.
 */
async function rebalanceTables(state: TournamentState): Promise<void> {
  const tableEntries = [...state.tables.entries()];
  const activeTables = tableEntries.filter(
    ([, engine]) => engine.state.players.filter((p) => p.chips > 0).length > 0
  );

  for (const [tableId, engine] of activeTables) {
    const remaining = engine.state.players.filter((p) => p.chips > 0);
    if (remaining.length === 0) {
      state.tables.delete(tableId);
    }
  }

  if (state.tables.size > 1) {
    const sizes = [...state.tables.values()].map(
      (e) => e.state.players.filter((p) => p.chips > 0).length
    );
    const maxDiff = Math.max(...sizes) - Math.min(...sizes);

    if (maxDiff > 1) {
      // Move player from largest to smallest table
      const sorted = [...state.tables.entries()].sort(
        (a, b) =>
          b[1].state.players.filter((p) => p.chips > 0).length -
          a[1].state.players.filter((p) => p.chips > 0).length
      );

      const largest = sorted[0][1];
      const smallest = sorted[sorted.length - 1][1];

      const playerToMove = largest.state.players.find((p) => p.chips > 0);
      if (playerToMove) {
        largest.removePlayer(playerToMove.id);
        const seat = smallest.state.players.length;
        smallest.addPlayer({
          id: playerToMove.id,
          name: playerToMove.name,
          chips: playerToMove.chips,
          seatIndex: seat,
        });
      }
    }
  }
}

/**
 * Finish tournament: distribute prizes, update ELO, track quests.
 */
async function finishTournament(tournamentId: string): Promise<void> {
  const state = activeTournaments.get(tournamentId);
  if (!state) return;

  if (state.blindTimer) clearTimeout(state.blindTimer);

  const winnerId = [...state.playerChips.keys()][0];
  if (winnerId) {
    state.eliminationOrder.push("__winner__");
  }

  const finishOrder = [winnerId, ...state.eliminationOrder.filter((id) => id !== "__winner__").reverse()];

  const payouts = getPayoutStructure(state.totalPlayers);
  const prizeResults: { playerId: string; prize: number; placement: number }[] = [];

  for (let i = 0; i < finishOrder.length && i < payouts.length; i++) {
    const pid = finishOrder[i];
    const prize = Math.floor(state.prizePool * (payouts[i] / 100));
    prizeResults.push({ playerId: pid, prize, placement: i + 1 });
  }

  if (winnerId) {
    await prisma.tournamentPlayer.updateMany({
      where: { tournamentId, userId: winnerId },
      data: { placement: 1, isActive: false },
    });
  }

  // Distribute prizes
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { chipType: true, clubId: true },
  });

  for (const pr of prizeResults) {
    if (pr.prize <= 0) continue;

    await prisma.tournamentPlayer.updateMany({
      where: { tournamentId, userId: pr.playerId },
      data: { prize: pr.prize, placement: pr.placement },
    });

    if (tournament?.chipType === "GLOBAL_CHIPS") {
      await prisma.user.update({
        where: { id: pr.playerId },
        data: { globalChips: { increment: pr.prize } },
      });
    } else if (tournament?.chipType === "CLUB_CHIPS" && tournament.clubId) {
      await prisma.clubMember.updateMany({
        where: { userId: pr.playerId, clubId: tournament.clubId },
        data: { clubChips: { increment: pr.prize } },
      });
    }

    await prisma.transaction.create({
      data: {
        userId: pr.playerId,
        type: "PRIZE",
        chipType: tournament?.chipType as any || "GLOBAL_CHIPS",
        amount: pr.prize,
        description: `Tournament prize: #${pr.placement} (+${pr.prize})`,
      },
    });
  }

  // ELO update for all tournament players
  try {
    const allPlayerIds = finishOrder;
    const users = await prisma.user.findMany({
      where: { id: { in: allPlayerIds } },
      select: { id: true, rating: true, gamesPlayed: true },
    });

    const eloPlayers: EloPlayer[] = users.map((u) => ({
      id: u.id,
      rating: u.rating,
      gamesPlayed: u.gamesPlayed,
    }));

    const eloOrder = finishOrder.map((id) => [id]);
    const eloResults = calculateElo(eloPlayers, eloOrder);

    for (const er of eloResults) {
      await prisma.user.update({
        where: { id: er.playerId },
        data: { rating: er.newRating },
      });
    }
  } catch (err) {
    console.error("[TournamentManager] ELO error:", err);
  }

  // Quest tracking
  for (const pid of finishOrder) {
    await trackQuestEvent(prisma as any, pid, "tournaments_played", 1);
  }
  if (winnerId) {
    await trackQuestEvent(prisma as any, winnerId, "tournaments_won", 1);
  }

  await prisma.tournament.update({
    where: { id: tournamentId },
    data: { status: "FINISHED" },
  });

  activeTournaments.delete(tournamentId);
}

/**
 * Get tournament state for broadcasting.
 */
export function getTournamentState(tournamentId: string) {
  const state = activeTournaments.get(tournamentId);
  if (!state) return null;

  const level = DEFAULT_BLIND_STRUCTURE[state.blindLevel];
  return {
    id: state.id,
    blindLevel: state.blindLevel + 1,
    smallBlind: level?.smallBlind ?? 0,
    bigBlind: level?.bigBlind ?? 0,
    ante: level?.ante ?? 0,
    playersRemaining: state.totalPlayers - state.eliminationOrder.length,
    totalPlayers: state.totalPlayers,
    prizePool: state.prizePool,
    tables: [...state.tables.entries()].map(([id, engine]) => ({
      tableId: id,
      players: engine.state.players.filter((p) => p.chips > 0).length,
    })),
    elapsed: Date.now() - state.startedAt,
  };
}

export { activeTournaments };
