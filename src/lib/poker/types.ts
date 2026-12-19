export const SUITS = ["h", "d", "c", "s"] as const;
export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"] as const;

export type Suit = (typeof SUITS)[number];
export type Rank = (typeof RANKS)[number];
export type Card = `${Rank}${Suit}`;

export type Round = "preflop" | "flop" | "turn" | "river" | "showdown";

export type ActionType = "fold" | "check" | "call" | "raise" | "all_in" | "small_blind" | "big_blind";

export interface PlayerAction {
  playerId: string;
  action: ActionType;
  amount: number;
}

export interface Player {
  id: string;
  name: string;
  seatIndex: number;
  chips: number;
  bet: number;
  cards: Card[];
  status: "waiting" | "active" | "folded" | "all_in" | "out";
  isDealer: boolean;
}

export interface SidePot {
  amount: number;
  eligible: string[];
}

/** Provably fair seed info attached to each hand for verification */
export interface HandSeedInfo {
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  source: "random.org" | "crypto";
  serverSeed?: string; // revealed after hand ends
}

export interface GameState {
  id: string;
  players: Player[];
  board: Card[];
  deck: Card[];
  pot: number;
  sidePots: SidePot[];
  round: Round;
  dealerSeat: number;
  currentTurn: number | null;
  smallBlind: number;
  bigBlind: number;
  minRaise: number;
  lastRaise: number;
  lastAggressor: string | null;
  actedThisRound: Set<string>;
  /** Provably fair seed info for the current hand */
  handSeed?: HandSeedInfo;
}

export enum HandRank {
  HIGH_CARD = 0,
  PAIR = 1,
  TWO_PAIR = 2,
  THREE_OF_A_KIND = 3,
  STRAIGHT = 4,
  FLUSH = 5,
  FULL_HOUSE = 6,
  FOUR_OF_A_KIND = 7,
  STRAIGHT_FLUSH = 8,
  ROYAL_FLUSH = 9,
}

export interface HandResult {
  rank: HandRank;
  rankName: string;
  value: number;
  cards: Card[];
}
