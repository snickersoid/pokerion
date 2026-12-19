import { create } from "zustand";

interface PlayerState {
  id: string;
  name: string;
  seatIndex: number;
  chips: number;
  bet: number;
  status: string;
  isDealer: boolean;
  cards: string[];
}

interface GameStoreState {
  gameId: string | null;
  players: PlayerState[];
  board: string[];
  pot: number;
  round: string;
  dealerSeat: number;
  currentTurn: number | null;
  smallBlind: number;
  bigBlind: number;
  messages: { text: string; type: string; timestamp: number }[];
  winners: { playerId: string; amount: number; hand?: string }[] | null;

  setGameId: (id: string) => void;
  updateState: (state: any) => void;
  addMessage: (text: string, type: string) => void;
  setWinners: (winners: any[] | null) => void;
  reset: () => void;
}

export const useGameStore = create<GameStoreState>((set) => ({
  gameId: null,
  players: [],
  board: [],
  pot: 0,
  round: "preflop",
  dealerSeat: 0,
  currentTurn: null,
  smallBlind: 10,
  bigBlind: 20,
  messages: [],
  winners: null,

  setGameId: (id) => set({ gameId: id }),

  updateState: (state) =>
    set({
      players: state.players || [],
      board: state.board || [],
      pot: state.pot || 0,
      round: state.round || "preflop",
      dealerSeat: state.dealerSeat || 0,
      currentTurn: state.currentTurn,
      smallBlind: state.smallBlind || 10,
      bigBlind: state.bigBlind || 20,
    }),

  addMessage: (text, type) =>
    set((s) => ({
      messages: [...s.messages.slice(-50), { text, type, timestamp: Date.now() }],
    })),

  setWinners: (winners) => set({ winners }),

  reset: () =>
    set({
      players: [],
      board: [],
      pot: 0,
      round: "preflop",
      currentTurn: null,
      messages: [],
      winners: null,
    }),
}));
