import { Card, SUITS, RANKS } from "./types";
import {
  type SeedState,
  provablyFairShuffle,
  hybridShuffle,
} from "./rng";

/**
 * Create an ordered 52-card deck.
 * Always the same canonical order — randomness comes from the shuffle.
 */
export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(`${rank}${suit}` as Card);
    }
  }
  return deck;
}

/**
 * Shuffle a deck using the provably fair HMAC-SHA256 algorithm.
 * Deterministic given the same SeedState — can be verified after the hand.
 */
export function shuffleDeck(deck: Card[], seed: SeedState): Card[] {
  return provablyFairShuffle(deck, seed);
}

/**
 * Shuffle a deck using hybrid mode:
 * 1. Random.org (atmospheric noise) for Fisher-Yates indices
 * 2. Fallback to HMAC-SHA256 provably fair shuffle
 */
export async function shuffleDeckAsync(deck: Card[], seed: SeedState): Promise<Card[]> {
  return hybridShuffle(deck, seed);
}

/**
 * Deal `count` cards from the top of the deck.
 */
export function dealCards(deck: Card[], count: number): { cards: Card[]; remaining: Card[] } {
  return {
    cards: deck.slice(0, count),
    remaining: deck.slice(count),
  };
}
