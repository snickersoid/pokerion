import { Card, Rank, RANKS, HandRank, HandResult } from "./types";

const RANK_VALUES: Record<Rank, number> = {
  "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
  T: 10, J: 11, Q: 12, K: 13, A: 14,
};

function parseCard(card: Card): { rank: Rank; suit: string; value: number } {
  const rank = card[0] as Rank;
  const suit = card[1];
  return { rank, suit, value: RANK_VALUES[rank] };
}

function getCombinations(arr: Card[], k: number): Card[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [first, ...rest] = arr;
  const withFirst = getCombinations(rest, k - 1).map((combo) => [first, ...combo]);
  const withoutFirst = getCombinations(rest, k);
  return [...withFirst, ...withoutFirst];
}

function evaluateFiveCards(cards: Card[]): { rank: HandRank; value: number; name: string } {
  const parsed = cards.map(parseCard).sort((a, b) => b.value - a.value);
  const values = parsed.map((c) => c.value);
  const suits = parsed.map((c) => c.suit);

  const isFlush = suits.every((s) => s === suits[0]);

  let isStraight = false;
  let straightHigh = 0;

  if (
    values[0] - values[1] === 1 &&
    values[1] - values[2] === 1 &&
    values[2] - values[3] === 1 &&
    values[3] - values[4] === 1
  ) {
    isStraight = true;
    straightHigh = values[0];
  }

  // Ace-low straight (A-2-3-4-5)
  if (values[0] === 14 && values[1] === 5 && values[2] === 4 && values[3] === 3 && values[4] === 2) {
    isStraight = true;
    straightHigh = 5;
  }

  const counts: Record<number, number> = {};
  for (const v of values) counts[v] = (counts[v] || 0) + 1;
  const groups = Object.entries(counts)
    .map(([v, c]) => ({ value: parseInt(v), count: c }))
    .sort((a, b) => b.count - a.count || b.value - a.value);

  if (isFlush && isStraight) {
    if (straightHigh === 14) {
      return { rank: HandRank.ROYAL_FLUSH, value: encode(9, [14]), name: "Royal Flush" };
    }
    return { rank: HandRank.STRAIGHT_FLUSH, value: encode(8, [straightHigh]), name: "Straight Flush" };
  }

  if (groups[0].count === 4) {
    return {
      rank: HandRank.FOUR_OF_A_KIND,
      value: encode(7, [groups[0].value, groups[1].value]),
      name: "Four of a Kind",
    };
  }

  if (groups[0].count === 3 && groups[1].count === 2) {
    return {
      rank: HandRank.FULL_HOUSE,
      value: encode(6, [groups[0].value, groups[1].value]),
      name: "Full House",
    };
  }

  if (isFlush) {
    return { rank: HandRank.FLUSH, value: encode(5, values), name: "Flush" };
  }

  if (isStraight) {
    return { rank: HandRank.STRAIGHT, value: encode(4, [straightHigh]), name: "Straight" };
  }

  if (groups[0].count === 3) {
    const kickers = groups.filter((g) => g.count === 1).map((g) => g.value);
    return {
      rank: HandRank.THREE_OF_A_KIND,
      value: encode(3, [groups[0].value, ...kickers]),
      name: "Three of a Kind",
    };
  }

  if (groups[0].count === 2 && groups[1].count === 2) {
    const pairs = [groups[0].value, groups[1].value].sort((a, b) => b - a);
    const kicker = groups[2].value;
    return {
      rank: HandRank.TWO_PAIR,
      value: encode(2, [...pairs, kicker]),
      name: "Two Pair",
    };
  }

  if (groups[0].count === 2) {
    const kickers = groups.filter((g) => g.count === 1).map((g) => g.value);
    return {
      rank: HandRank.PAIR,
      value: encode(1, [groups[0].value, ...kickers]),
      name: "Pair",
    };
  }

  return { rank: HandRank.HIGH_CARD, value: encode(0, values), name: "High Card" };
}

function encode(rank: number, kickers: number[]): number {
  let value = rank * Math.pow(15, 6);
  for (let i = 0; i < kickers.length && i < 5; i++) {
    value += kickers[i] * Math.pow(15, 5 - i);
  }
  return value;
}

export function evaluateHand(holeCards: Card[], board: Card[]): HandResult {
  const allCards = [...holeCards, ...board];
  const combinations = getCombinations(allCards, 5);

  let best: { rank: HandRank; value: number; name: string; cards: Card[] } | null = null;

  for (const combo of combinations) {
    const result = evaluateFiveCards(combo);
    if (!best || result.value > best.value) {
      best = { ...result, cards: combo };
    }
  }

  return {
    rank: best!.rank,
    rankName: best!.name,
    value: best!.value,
    cards: best!.cards,
  };
}

export function compareHands(
  players: { id: string; cards: Card[] }[],
  board: Card[]
): { winnerId: string; hand: HandResult }[] {
  const results = players.map((p) => ({
    id: p.id,
    hand: evaluateHand(p.cards, board),
  }));

  results.sort((a, b) => b.hand.value - a.hand.value);
  const maxValue = results[0].hand.value;

  return results
    .filter((r) => r.hand.value === maxValue)
    .map((r) => ({ winnerId: r.id, hand: r.hand }));
}
