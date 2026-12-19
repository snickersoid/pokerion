/**
 * Game Service — bridges in-memory PokerEngine with PostgreSQL.
 */

import { prisma } from "./prisma";
import { PokerEngine } from "./poker/engine";
import { calculateElo, type EloPlayer } from "./elo";
import { trackQuestEvent } from "./quest-tracker";

interface HandResult {
  winners: { playerId: string; amount: number; hand?: string }[];
}

interface ActiveGame {
  engine: PokerEngine;
  dbGameId: string;
  clubId: string | null;
  rakePercent: number;
  chipType: string;
  handNumber: number;
}

const activeGames = new Map<string, ActiveGame>();

export function getActiveGame(gameId: string): ActiveGame | undefined {
  return activeGames.get(gameId);
}

/**
 * Initialize a game: load from DB or return existing in-memory engine.
 * Does NOT preload DB players into engine — players join explicitly via joinGame().
 */
export async function initGame(dbGameId: string): Promise<ActiveGame> {
  const existing = activeGames.get(dbGameId);
  if (existing) return existing;

  const game = await prisma.game.findUnique({
    where: { id: dbGameId },
    include: {
      club: { select: { rakePercent: true } },
    },
  });

  if (!game) throw new Error(`Game ${dbGameId} not found`);

  const engine = new PokerEngine(
    PokerEngine.createGame(dbGameId, game.smallBlind, game.bigBlind)
  );

  const active: ActiveGame = {
    engine,
    dbGameId,
    clubId: game.clubId,
    rakePercent: game.club?.rakePercent ?? 0,
    chipType: game.chipType,
    handNumber: 0,
  };

  activeGames.set(dbGameId, active);
  return active;
}

/**
 * Join a player to the game.
 * Handles three scenarios:
 * 1) Already in engine → reconnect (return ok)
 * 2) In DB (REST-joined) but not in engine → add to engine with DB data
 * 3) Completely new → create GamePlayer in DB, deduct chips, add to engine
 */
export async function joinGame(
  gameId: string,
  userId: string,
  userName: string,
  seatIndex: number,
  buyInChips: number
): Promise<{ ok: boolean; chips: number; error?: string }> {
  const ag = activeGames.get(gameId);
  if (!ag) return { ok: false, chips: 0, error: "Game not active" };

  // Already in engine → reconnect
  const existingInEngine = ag.engine.state.players.find((p) => p.id === userId);
  if (existingInEngine) {
    return { ok: true, chips: existingInEngine.chips };
  }

  // Check if already joined via REST API (GamePlayer record exists)
  const dbPlayer = await prisma.gamePlayer.findUnique({
    where: { gameId_userId: { gameId: ag.dbGameId, userId } },
  });

  let chips = buyInChips;
  let seat = seatIndex;

  if (dbPlayer && dbPlayer.chips > 0) {
    chips = dbPlayer.chips;
    seat = dbPlayer.seatIndex;
  } else {
    // Clean up stale 0-chip record if it exists
    if (dbPlayer && dbPlayer.chips <= 0) {
      await prisma.gamePlayer.delete({
        where: { gameId_userId: { gameId: ag.dbGameId, userId } },
      }).catch(() => {});
    }
    // New player — deduct chips from balance
    try {
      if (ag.chipType === "CLUB_CHIPS" && ag.clubId) {
        let member = await prisma.clubMember.findUnique({
          where: { userId_clubId: { userId, clubId: ag.clubId } },
        });

        // Auto-join public clubs when sitting at the table
        if (!member) {
          const club = await prisma.club.findUnique({
            where: { id: ag.clubId },
            select: { isPublic: true },
          });

          if (club?.isPublic) {
            member = await prisma.clubMember.create({
              data: {
                userId,
                clubId: ag.clubId,
                role: "MEMBER",
                clubChips: 10000,
              },
            });
            console.log(`[GameService] Auto-joined user ${userId} to public club ${ag.clubId}`);
          } else {
            console.error(`[GameService] User ${userId} is not a member of private club ${ag.clubId}`);
            return { ok: false, chips: 0, error: "Not a club member. Join the club first." };
          }
        }

        chips = Math.min(member.clubChips, buyInChips);
        if (chips <= 0) return { ok: false, chips: 0, error: "Not enough club chips" };
        await prisma.clubMember.update({
          where: { userId_clubId: { userId, clubId: ag.clubId } },
          data: { clubChips: { decrement: chips } },
        });
      } else if (ag.chipType === "GLOBAL_CHIPS") {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) return { ok: false, chips: 0, error: "User not found" };
        chips = Math.min(user.globalChips, buyInChips);
        if (chips <= 0) return { ok: false, chips: 0, error: "Not enough chips" };
        await prisma.user.update({
          where: { id: userId },
          data: { globalChips: { decrement: chips } },
        });
      } else {
        // PLATFORM_POINTS or free play — use default
        chips = buyInChips;
      }

      // Find available seat
      const takenSeats = ag.engine.state.players.map((p) => p.seatIndex);
      if (takenSeats.includes(seat)) {
        seat = Array.from({ length: 9 }, (_, i) => i).find(
          (s) => !takenSeats.includes(s)
        ) ?? 0;
      }

      await prisma.gamePlayer.create({
        data: {
          gameId: ag.dbGameId,
          userId,
          seatIndex: seat,
          chips,
          status: "WAITING",
        },
      });
    } catch (err: any) {
      console.error("[GameService] joinGame DB error:", err);
      return { ok: false, chips: 0, error: err.message || "Join failed" };
    }
  }

  // Ensure seat not taken
  const takenSeats = ag.engine.state.players.map((p) => p.seatIndex);
  if (takenSeats.includes(seat)) {
    seat = Array.from({ length: 9 }, (_, i) => i).find(
      (s) => !takenSeats.includes(s)
    ) ?? 0;
  }

  const added = ag.engine.addPlayer({
    id: userId,
    name: userName,
    chips,
    seatIndex: seat,
  });

  if (!added) {
    return { ok: false, chips: 0, error: "Engine rejected player (table full?)" };
  }

  return { ok: true, chips };
}

/**
 * Remove player, return remaining chips to their balance.
 */
export async function leaveGame(gameId: string, userId: string): Promise<number> {
  const ag = activeGames.get(gameId);
  if (!ag) return 0;

  const player = ag.engine.state.players.find((p) => p.id === userId);
  const remainingChips = player?.chips ?? 0;

  ag.engine.removePlayer(userId);

  if (remainingChips > 0) {
    await returnChipsToBalance(ag, userId, remainingChips);
  }

  await prisma.gamePlayer.deleteMany({
    where: { gameId: ag.dbGameId, userId },
  });

  if (ag.engine.state.players.length === 0) {
    activeGames.delete(gameId);
    await prisma.game.update({
      where: { id: ag.dbGameId },
      data: { status: "FINISHED" },
    });
  }

  return remainingChips;
}

/**
 * Start a new hand and update DB game status.
 */
export async function startHand(gameId: string): Promise<boolean> {
  const ag = activeGames.get(gameId);
  if (!ag) return false;

  if (ag.engine.state.players.filter((p) => p.chips > 0).length < 2) {
    return false;
  }

  // engine.startHand() is now async (fetches entropy from Random.org)
  const seedInfo = await ag.engine.startHand();
  ag.handNumber++;

  await prisma.game.update({
    where: { id: ag.dbGameId },
    data: {
      status: "PLAYING",
      round: ag.engine.state.round,
      dealerSeat: ag.engine.state.dealerSeat,
      pot: ag.engine.state.pot,
    },
  });

  if (seedInfo) {
    console.log(
      `[GameService] Hand #${ag.handNumber}: RNG source=${seedInfo.source}, ` +
      `hash=${seedInfo.serverSeedHash.slice(0, 16)}...`
    );
  }

  return true;
}

/**
 * Process a player action, persist to DB.
 */
export async function processAction(
  gameId: string,
  playerId: string,
  action: string,
  amount: number
): Promise<{ valid: boolean; error?: string; handFinished?: boolean; result?: HandResult }> {
  const ag = activeGames.get(gameId);
  if (!ag) return { valid: false, error: "Game not found" };

  const result = ag.engine.processAction({
    playerId,
    action: action as any,
    amount: amount || 0,
  });

  if (!result.valid) return result;

  const actionTypeMap: Record<string, string> = {
    fold: "FOLD",
    check: "CHECK",
    call: "CALL",
    raise: "RAISE",
    all_in: "ALL_IN",
  };

  try {
    await prisma.gameAction.create({
      data: {
        gameId: ag.dbGameId,
        userId: playerId,
        action: (actionTypeMap[action] || "CHECK") as any,
        amount: amount || 0,
        round: ag.engine.state.round,
      },
    });
  } catch (_) {
    // Non-critical
  }

  if (ag.engine.state.round === "showdown") {
    const handResult = await finishHand(gameId);
    return { valid: true, handFinished: true, result: handResult };
  }

  return { valid: true, handFinished: false };
}

/**
 * Finish a hand: distribute pot (with rake), update stats, ELO, quests.
 */
async function finishHand(gameId: string): Promise<HandResult> {
  const ag = activeGames.get(gameId);
  if (!ag) return { winners: [] };

  const potBeforeRake = ag.engine.state.pot;
  let rakeAmount = 0;

  if (ag.clubId && ag.rakePercent > 0 && potBeforeRake > 0) {
    rakeAmount = Math.floor(potBeforeRake * (ag.rakePercent / 100));
    ag.engine.state.pot -= rakeAmount;
  }

  const result = ag.engine.finishHand();

  const chipUpdates = ag.engine.state.players.map((p) =>
    prisma.gamePlayer.updateMany({
      where: { gameId: ag.dbGameId, userId: p.id },
      data: { chips: p.chips },
    })
  );
  await Promise.all(chipUpdates);

  await prisma.game.update({
    where: { id: ag.dbGameId },
    data: {
      pot: 0,
      round: "preflop",
      board: ag.engine.state.board,
    },
  });

  if (rakeAmount > 0 && ag.clubId) {
    await prisma.transaction.create({
      data: {
        userId: result.winners[0]?.playerId || ag.engine.state.players[0]?.id || "",
        type: "RAKE",
        chipType: ag.chipType as any,
        amount: -rakeAmount,
        description: `Rake: ${rakeAmount} from pot ${potBeforeRake}`,
      },
    });
  }

  for (const w of result.winners) {
    await prisma.transaction.create({
      data: {
        userId: w.playerId,
        type: "PRIZE",
        chipType: ag.chipType as any,
        amount: w.amount,
        description: `Won pot: ${w.amount}${w.hand ? ` (${w.hand})` : ""}`,
      },
    });
  }

  const winnerIds = new Set(result.winners.map((w) => w.playerId));
  const participantIds = ag.engine.state.players
    .filter((p) => p.status !== "out" && p.status !== "waiting")
    .map((p) => p.id);

  const statUpdates = participantIds.map((pid) => {
    const won = winnerIds.has(pid);
    return prisma.user.update({
      where: { id: pid },
      data: {
        gamesPlayed: { increment: 1 },
        ...(won ? { gamesWon: { increment: 1 } } : {}),
      },
    });
  });
  await Promise.all(statUpdates);

  try {
    const users = await prisma.user.findMany({
      where: { id: { in: participantIds } },
      select: { id: true, rating: true, gamesPlayed: true },
    });

    const eloPlayers: EloPlayer[] = users.map((u) => ({
      id: u.id,
      rating: u.rating,
      gamesPlayed: u.gamesPlayed,
    }));

    const winnerGroup = result.winners.map((w) => w.playerId);
    const losers = participantIds.filter((id) => !winnerIds.has(id));
    const finishOrder = [winnerGroup, losers];

    const eloResults = calculateElo(eloPlayers, finishOrder);

    const eloUpdates = eloResults.map((er) =>
      prisma.user.update({
        where: { id: er.playerId },
        data: { rating: er.newRating },
      })
    );
    await Promise.all(eloUpdates);
  } catch (err) {
    console.error("[GameService] ELO update error:", err);
  }

  for (const pid of participantIds) {
    await trackQuestEvent(prisma as any, pid, "games_played", 1);
    if (winnerIds.has(pid)) {
      await trackQuestEvent(prisma as any, pid, "games_won", 1);
    }
  }

  return result;
}

async function returnChipsToBalance(
  ag: ActiveGame,
  userId: string,
  amount: number
): Promise<void> {
  if (ag.chipType === "CLUB_CHIPS" && ag.clubId) {
    await prisma.clubMember.update({
      where: { userId_clubId: { userId, clubId: ag.clubId } },
      data: { clubChips: { increment: amount } },
    });
  } else if (ag.chipType === "GLOBAL_CHIPS") {
    await prisma.user.update({
      where: { id: userId },
      data: { globalChips: { increment: amount } },
    });
  }

  await prisma.transaction.create({
    data: {
      userId,
      type: "PRIZE",
      chipType: ag.chipType as any,
      amount,
      description: "Chips returned on leave",
    },
  });
}

export function getPublicState(gameId: string, forPlayerId?: string) {
  const ag = activeGames.get(gameId);
  if (!ag) return null;
  return ag.engine.getPublicState(forPlayerId);
}

export function getValidActions(gameId: string, playerId: string): string[] {
  const ag = activeGames.get(gameId);
  if (!ag) return [];
  return ag.engine.getValidActions(playerId);
}

export function cleanupGames(): void {
  for (const [id, ag] of activeGames) {
    if (ag.engine.state.players.length === 0) {
      activeGames.delete(id);
    }
  }
}

export { prisma };
