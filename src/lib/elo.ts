/**
 * ELO Rating Calculator for Pokerion
 *
 * K-factor: 32 for players with < 30 games, 16 for experienced.
 * Multiplayer: each pair of players contributes a micro-match.
 */

const K_NEW = 32;
const K_EXPERIENCED = 16;
const GAMES_THRESHOLD = 30;

function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export interface EloPlayer {
  id: string;
  rating: number;
  gamesPlayed: number;
}

export interface EloResult {
  playerId: string;
  oldRating: number;
  newRating: number;
  delta: number;
}

/**
 * Calculate new ELO ratings after a hand/game.
 *
 * @param players - all players in the hand
 * @param finishOrder - player IDs ordered by placement (index 0 = winner)
 *                      Players at the same index tied.
 */
export function calculateElo(
  players: EloPlayer[],
  finishOrder: string[][]
): EloResult[] {
  const ratingMap = new Map(players.map((p) => [p.id, p]));
  const deltas = new Map<string, number>(players.map((p) => [p.id, 0]));

  const allIds = finishOrder.flat();
  const placementMap = new Map<string, number>();
  finishOrder.forEach((group, placement) => {
    for (const id of group) {
      placementMap.set(id, placement);
    }
  });

  for (let i = 0; i < allIds.length; i++) {
    for (let j = i + 1; j < allIds.length; j++) {
      const a = allIds[i];
      const b = allIds[j];
      const playerA = ratingMap.get(a)!;
      const playerB = ratingMap.get(b)!;

      const placementA = placementMap.get(a)!;
      const placementB = placementMap.get(b)!;

      let scoreA: number;
      if (placementA < placementB) scoreA = 1;
      else if (placementA > placementB) scoreA = 0;
      else scoreA = 0.5;

      const expectedA = expectedScore(playerA.rating, playerB.rating);
      const expectedB = 1 - expectedA;

      const kA = playerA.gamesPlayed < GAMES_THRESHOLD ? K_NEW : K_EXPERIENCED;
      const kB = playerB.gamesPlayed < GAMES_THRESHOLD ? K_NEW : K_EXPERIENCED;

      const n = allIds.length;
      const scaleA = kA / (n - 1);
      const scaleB = kB / (n - 1);

      deltas.set(a, deltas.get(a)! + scaleA * (scoreA - expectedA));
      deltas.set(b, deltas.get(b)! + scaleB * (1 - scoreA - expectedB));
    }
  }

  return players.map((p) => {
    const delta = Math.round(deltas.get(p.id)!);
    return {
      playerId: p.id,
      oldRating: p.rating,
      newRating: Math.max(100, p.rating + delta),
      delta,
    };
  });
}

/**
 * Simple 1v1 ELO for heads-up pots.
 */
export function calculateElo1v1(
  winner: EloPlayer,
  loser: EloPlayer
): { winnerDelta: number; loserDelta: number } {
  const expected = expectedScore(winner.rating, loser.rating);
  const kW = winner.gamesPlayed < GAMES_THRESHOLD ? K_NEW : K_EXPERIENCED;
  const kL = loser.gamesPlayed < GAMES_THRESHOLD ? K_NEW : K_EXPERIENCED;

  const winnerDelta = Math.round(kW * (1 - expected));
  const loserDelta = Math.round(kL * (0 - (1 - expected)));

  return { winnerDelta, loserDelta };
}
