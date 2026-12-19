import { GameState, Player, PlayerAction, Round, Card, SidePot, ActionType, HandSeedInfo } from "./types";
import { createDeck, shuffleDeckAsync, dealCards } from "./deck";
import { compareHands } from "./hand-evaluator";
import { type SeedState, createSeedState, advanceNonce } from "./rng";

export class PokerEngine {
  state: GameState;
  private seedState: SeedState | null = null;

  constructor(state: GameState) {
    this.state = state;
  }

  static createGame(id: string, smallBlind: number, bigBlind: number): GameState {
    return {
      id,
      players: [],
      board: [],
      deck: [],
      pot: 0,
      sidePots: [],
      round: "preflop",
      dealerSeat: 0,
      currentTurn: null,
      smallBlind,
      bigBlind,
      minRaise: bigBlind,
      lastRaise: bigBlind,
      lastAggressor: null,
      actedThisRound: new Set(),
    };
  }

  addPlayer(player: Omit<Player, "cards" | "bet" | "status" | "isDealer">): boolean {
    if (this.state.players.length >= 10) return false;
    if (this.state.players.some((p) => p.id === player.id)) return false;

    this.state.players.push({
      ...player,
      cards: [],
      bet: 0,
      status: "waiting",
      isDealer: false,
    });
    return true;
  }

  removePlayer(playerId: string): void {
    this.state.players = this.state.players.filter((p) => p.id !== playerId);
  }

  private getActivePlayers(): Player[] {
    return this.state.players.filter((p) => p.status === "active" || p.status === "all_in");
  }

  private getActionablePlayers(): Player[] {
    return this.state.players.filter((p) => p.status === "active");
  }

  private getNextActiveIndex(fromSeat: number): number | null {
    const players = this.state.players;
    const n = players.length;
    for (let i = 1; i <= n; i++) {
      const idx = (fromSeat + i) % n;
      if (players[idx]?.status === "active") return idx;
    }
    return null;
  }

  /**
   * Start a new hand with provably fair RNG.
   * 1. Creates/advances the seed state (Random.org + HMAC-SHA256)
   * 2. Shuffles the deck using hybrid external RNG
   * 3. Publishes the serverSeedHash for pre-commitment
   * 4. After the hand, serverSeed is revealed for verification
   */
  async startHand(): Promise<HandSeedInfo | null> {
    const activePlayers = this.state.players.filter((p) => p.chips > 0);
    if (activePlayers.length < 2) return null;

    // Initialize or advance seed state
    if (!this.seedState) {
      this.seedState = await createSeedState();
    } else {
      this.seedState = advanceNonce(this.seedState);
    }

    // Shuffle deck using hybrid RNG (Random.org → HMAC-SHA256 fallback)
    const orderedDeck = createDeck();
    this.state.deck = await shuffleDeckAsync(orderedDeck, this.seedState);

    this.state.board = [];
    this.state.pot = 0;
    this.state.sidePots = [];
    this.state.round = "preflop";
    this.state.minRaise = this.state.bigBlind;
    this.state.lastRaise = this.state.bigBlind;
    this.state.lastAggressor = null;
    this.state.actedThisRound = new Set();

    // Store seed info for this hand (hash only, seed revealed later)
    this.state.handSeed = {
      serverSeedHash: this.seedState.serverSeedHash,
      clientSeed: this.seedState.clientSeed,
      nonce: this.seedState.nonce,
      source: this.seedState.source,
    };

    for (const p of this.state.players) {
      p.cards = [];
      p.bet = 0;
      p.isDealer = false;
      p.status = p.chips > 0 ? "active" : "out";
    }

    // Set dealer
    const activeIndices = this.state.players
      .map((p, i) => (p.status === "active" ? i : -1))
      .filter((i) => i >= 0);

    const dealerIdx = activeIndices.find((i) => i > this.state.dealerSeat) ?? activeIndices[0];
    this.state.dealerSeat = dealerIdx;
    this.state.players[dealerIdx].isDealer = true;

    // Deal hole cards
    for (const p of this.state.players) {
      if (p.status !== "active") continue;
      const { cards, remaining } = dealCards(this.state.deck, 2);
      p.cards = cards;
      this.state.deck = remaining;
    }

    // Post blinds
    const sbIdx = this.getNextActiveIndex(this.state.dealerSeat);
    const bbIdx = sbIdx !== null ? this.getNextActiveIndex(sbIdx) : null;

    if (sbIdx !== null) {
      this.postBlind(sbIdx, this.state.smallBlind);
    }
    if (bbIdx !== null) {
      this.postBlind(bbIdx, this.state.bigBlind);
    }

    // First to act is after big blind
    const firstToAct = bbIdx !== null ? this.getNextActiveIndex(bbIdx) : null;
    this.state.currentTurn = firstToAct;

    console.log(
      `[Engine] Hand started: seed source=${this.seedState.source}, ` +
      `nonce=${this.seedState.nonce}, hash=${this.seedState.serverSeedHash.slice(0, 12)}...`
    );

    return this.state.handSeed;
  }

  /**
   * Reveal the server seed after the hand ends (for verification).
   */
  revealServerSeed(): string | null {
    if (!this.seedState) return null;
    if (this.state.handSeed) {
      this.state.handSeed.serverSeed = this.seedState.serverSeed;
    }
    return this.seedState.serverSeed;
  }

  private postBlind(playerIdx: number, amount: number): void {
    const player = this.state.players[playerIdx];
    const actual = Math.min(amount, player.chips);
    player.chips -= actual;
    player.bet += actual;
    this.state.pot += actual;

    if (player.chips === 0) {
      player.status = "all_in";
    }
  }

  processAction(action: PlayerAction): { valid: boolean; error?: string } {
    const player = this.state.players.find((p) => p.id === action.playerId);
    if (!player) return { valid: false, error: "Player not found" };

    const playerIdx = this.state.players.indexOf(player);
    if (playerIdx !== this.state.currentTurn) {
      return { valid: false, error: "Not your turn" };
    }

    if (player.status !== "active") {
      return { valid: false, error: "Player is not active" };
    }

    const maxBet = Math.max(...this.state.players.map((p) => p.bet));
    const toCall = maxBet - player.bet;

    switch (action.action) {
      case "fold":
        player.status = "folded";
        break;

      case "check":
        if (toCall > 0) return { valid: false, error: "Cannot check, must call or raise" };
        break;

      case "call": {
        const callAmount = Math.min(toCall, player.chips);
        player.chips -= callAmount;
        player.bet += callAmount;
        this.state.pot += callAmount;
        if (player.chips === 0) player.status = "all_in";
        break;
      }

      case "raise": {
        const raiseTotal = action.amount;
        if (raiseTotal < maxBet + this.state.minRaise && player.chips > raiseTotal - player.bet) {
          return { valid: false, error: `Minimum raise is ${maxBet + this.state.minRaise}` };
        }
        const raiseAmount = Math.min(raiseTotal - player.bet, player.chips);
        this.state.lastRaise = raiseTotal - maxBet;
        this.state.minRaise = Math.max(this.state.minRaise, this.state.lastRaise);
        this.state.lastAggressor = player.id;
        player.chips -= raiseAmount;
        player.bet += raiseAmount;
        this.state.pot += raiseAmount;
        if (player.chips === 0) player.status = "all_in";
        this.state.actedThisRound = new Set([player.id]);
        break;
      }

      case "all_in": {
        const allInAmount = player.chips;
        if (player.bet + allInAmount > maxBet) {
          this.state.lastAggressor = player.id;
          this.state.actedThisRound = new Set([player.id]);
        }
        player.bet += allInAmount;
        this.state.pot += allInAmount;
        player.chips = 0;
        player.status = "all_in";
        break;
      }

      default:
        return { valid: false, error: "Invalid action" };
    }

    this.state.actedThisRound.add(player.id);
    this.advanceTurn();
    return { valid: true };
  }

  private advanceTurn(): void {
    const active = this.getActivePlayers();
    const actionable = this.getActionablePlayers();

    const nonFolded = this.state.players.filter(
      (p) => p.status === "active" || p.status === "all_in"
    );
    if (nonFolded.length <= 1) {
      this.state.currentTurn = null;
      this.finishHand();
      return;
    }

    if (actionable.length <= 1) {
      this.state.currentTurn = null;
      while (this.state.round !== "showdown") {
        this.advanceRound();
      }
      this.finishHand();
      return;
    }

    const maxBet = Math.max(...this.state.players.map((p) => p.bet));
    const allActed = actionable.every(
      (p) => this.state.actedThisRound.has(p.id) && p.bet === maxBet
    );

    if (allActed) {
      this.advanceRound();
      return;
    }

    const currentIdx = this.state.currentTurn!;
    this.state.currentTurn = this.getNextActiveIndex(currentIdx);
  }

  private advanceRound(): void {
    const nextRound: Record<Round, Round> = {
      preflop: "flop",
      flop: "turn",
      turn: "river",
      river: "showdown",
      showdown: "showdown",
    };

    this.state.round = nextRound[this.state.round];

    for (const p of this.state.players) {
      p.bet = 0;
    }
    this.state.minRaise = this.state.bigBlind;
    this.state.lastRaise = this.state.bigBlind;
    this.state.lastAggressor = null;
    this.state.actedThisRound = new Set();

    switch (this.state.round) {
      case "flop": {
        const { cards, remaining } = dealCards(this.state.deck, 3);
        this.state.board.push(...cards);
        this.state.deck = remaining;
        break;
      }
      case "turn":
      case "river": {
        const { cards, remaining } = dealCards(this.state.deck, 1);
        this.state.board.push(...cards);
        this.state.deck = remaining;
        break;
      }
      case "showdown":
        this.finishHand();
        return;
    }

    const firstToAct = this.getNextActiveIndex(this.state.dealerSeat);
    this.state.currentTurn = firstToAct;
  }

  private calculateSidePots(): SidePot[] {
    const allIn = this.state.players
      .filter((p) => p.status === "all_in" || p.status === "active")
      .map((p) => ({ id: p.id, totalBet: p.bet }))
      .sort((a, b) => a.totalBet - b.totalBet);

    const pots: SidePot[] = [];
    let processed = 0;

    const uniqueBets = [...new Set(allIn.map((p) => p.totalBet))].sort((a, b) => a - b);

    for (const betLevel of uniqueBets) {
      const potAmount = (betLevel - processed) * allIn.filter((p) => p.totalBet >= betLevel).length;
      const eligible = allIn.filter((p) => p.totalBet >= betLevel).map((p) => p.id);
      if (potAmount > 0) {
        pots.push({ amount: potAmount, eligible });
      }
      processed = betLevel;
    }

    return pots;
  }

  finishHand(): { winners: { playerId: string; amount: number; hand?: string }[] } {
    this.state.round = "showdown";
    this.state.currentTurn = null;

    const active = this.state.players.filter(
      (p) => p.status === "active" || p.status === "all_in"
    );

    if (active.length === 1) {
      const winner = active[0];
      winner.chips += this.state.pot;
      const result = [{ playerId: winner.id, amount: this.state.pot }];
      this.state.pot = 0;
      // Reveal seed after hand
      this.revealServerSeed();
      return { winners: result };
    }

    const sidePots = this.calculateSidePots();
    const results: { playerId: string; amount: number; hand?: string }[] = [];

    if (sidePots.length === 0) {
      const winners = compareHands(
        active.map((p) => ({ id: p.id, cards: p.cards })),
        this.state.board
      );
      const share = Math.floor(this.state.pot / winners.length);
      for (const w of winners) {
        const player = this.state.players.find((p) => p.id === w.winnerId)!;
        player.chips += share;
        results.push({ playerId: w.winnerId, amount: share, hand: w.hand.rankName });
      }
    } else {
      for (const pot of sidePots) {
        const eligible = active.filter((p) => pot.eligible.includes(p.id));
        const winners = compareHands(
          eligible.map((p) => ({ id: p.id, cards: p.cards })),
          this.state.board
        );
        const share = Math.floor(pot.amount / winners.length);
        for (const w of winners) {
          const player = this.state.players.find((p) => p.id === w.winnerId)!;
          player.chips += share;
          const existing = results.find((r) => r.playerId === w.winnerId);
          if (existing) {
            existing.amount += share;
          } else {
            results.push({ playerId: w.winnerId, amount: share, hand: w.hand.rankName });
          }
        }
      }
    }

    this.state.pot = 0;
    // Reveal seed after hand ends
    this.revealServerSeed();
    return { winners: results };
  }

  getValidActions(playerId: string): ActionType[] {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player || player.status !== "active") return [];

    const playerIdx = this.state.players.indexOf(player);
    if (playerIdx !== this.state.currentTurn) return [];

    const maxBet = Math.max(...this.state.players.map((p) => p.bet));
    const toCall = maxBet - player.bet;
    const actions: ActionType[] = ["fold"];

    if (toCall === 0) {
      actions.push("check");
    } else {
      actions.push("call");
    }

    if (player.chips > toCall) {
      actions.push("raise");
    }

    actions.push("all_in");
    return actions;
  }

  getPublicState(forPlayerId?: string): any {
    return {
      id: this.state.id,
      board: this.state.board,
      pot: this.state.pot,
      round: this.state.round,
      dealerSeat: this.state.dealerSeat,
      currentTurn: this.state.currentTurn,
      smallBlind: this.state.smallBlind,
      bigBlind: this.state.bigBlind,
      handSeed: this.state.handSeed
        ? {
            serverSeedHash: this.state.handSeed.serverSeedHash,
            clientSeed: this.state.handSeed.clientSeed,
            nonce: this.state.handSeed.nonce,
            source: this.state.handSeed.source,
            // Only include revealed seed (after hand ends)
            ...(this.state.handSeed.serverSeed
              ? { serverSeed: this.state.handSeed.serverSeed }
              : {}),
          }
        : null,
      players: this.state.players.map((p) => ({
        id: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        chips: p.chips,
        bet: p.bet,
        status: p.status,
        isDealer: p.isDealer,
        cards:
          p.id === forPlayerId
            ? p.cards
            : this.state.round === "showdown" &&
                (p.status === "active" || p.status === "all_in")
              ? p.cards
              : p.cards.map(() => "??"),
      })),
    };
  }
}
