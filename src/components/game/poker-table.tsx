"use client";

import { useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { useGameStore } from "@/store/game-store";
import { PlayerSeat } from "./player-seat";
import { PlayingCard } from "./playing-card";
import { ActionButtons } from "./action-buttons";

/* PokerNow-style seat positions (% of table container) */
const SEAT_POSITIONS: Record<number, { top: string; left: string }> = {
  0: { top: "88%", left: "50%" },
  1: { top: "76%", left: "14%" },
  2: { top: "44%", left: "4%" },
  3: { top: "14%", left: "18%" },
  4: { top: "6%", left: "38%" },
  5: { top: "6%", left: "62%" },
  6: { top: "14%", left: "82%" },
  7: { top: "44%", left: "96%" },
  8: { top: "76%", left: "86%" },
};

interface PokerTableProps {
  gameId: string;
  buyInChips: number;
}

export function PokerTable({ gameId, buyInChips }: PokerTableProps) {
  const { data: session } = useSession();
  const { connected, emit, on } = useSocket();
  const store = useGameStore();
  const hasJoined = useRef(false);

  const userId = session?.user?.id;
  const userName = session?.user?.name;

  const currentPlayer = store.players.find((p) => p.id === userId);
  const isMyTurn = currentPlayer
    ? store.players.indexOf(currentPlayer) === store.currentTurn
    : false;
  const isInGame = !!currentPlayer;

  useEffect(() => {
    store.setGameId(gameId);
  }, [gameId]);

  useEffect(() => {
    if (!connected) return;
    const cleanups = [
      on("game:state", (state: any) => store.updateState(state)),
      on("game:your_state", (state: any) => store.updateState(state)),
      on("game:message", (msg: any) => store.addMessage(msg.text, msg.type)),
      on("game:action_made", (data: any) => {
        store.addMessage(`${data.action} ${data.amount || ""}`.trim(), "action");
      }),
      on("game:hand_result", (data: any) => {
        store.setWinners(data.winners);
        const winText = data.winners
          .map((w: any) => `Won ${w.amount}${w.hand ? ` (${w.hand})` : ""}`)
          .join(", ");
        store.addMessage(winText, "result");
      }),
      on("game:hand_started", () => {
        store.setWinners(null);
        store.addMessage("New hand dealt", "info");
      }),
      on("game:error", (data: any) => store.addMessage(data.message, "error")),
    ];
    return () => cleanups.forEach((fn) => fn?.());
  }, [connected, on]);

  useEffect(() => {
    if (!connected || !userId || !userName || hasJoined.current) return;
    hasJoined.current = true;
    emit("game:join", {
      gameId,
      playerId: userId,
      playerName: userName,
      chips: buyInChips,
      seatIndex: 0,
    });
  }, [connected, userId, userName, gameId, buyInChips, emit]);

  const handleStart = useCallback(() => {
    emit("game:start", { gameId });
  }, [gameId, emit]);

  const handleAction = useCallback(
    (action: string, amount?: number) => {
      emit("game:action", { gameId, playerId: userId, action, amount });
    },
    [gameId, userId, emit]
  );

  const handleLeave = useCallback(() => {
    emit("game:leave", { gameId, playerId: userId });
    hasJoined.current = false;
    store.reset();
  }, [gameId, userId, emit]);

  const maxBet = Math.max(...store.players.map((p) => p.bet), 0);

  return (
    <div className="flex h-full flex-col lg:flex-row gap-3">
      {/* Main table area */}
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        {/* Table container */}
        <div className="relative w-full max-w-[900px] aspect-[16/9]">
          {/* Outer rim */}
          <div className="absolute inset-0 rounded-[48%] bg-gradient-to-b from-[#1a1a2e] to-[#0f0f1a] shadow-2xl" />

          {/* Table rail */}
          <div className="absolute inset-[6px] rounded-[47%] bg-gradient-to-b from-[#3a2c1a] to-[#2a1f12] shadow-inner" />

          {/* Felt */}
          <div
            className="absolute inset-[14px] rounded-[46%] shadow-[inset_0_0_100px_rgba(0,0,0,0.4)]"
            style={{
              background: "radial-gradient(ellipse at 50% 40%, #1a5c37 0%, #145230 35%, #0e3d23 70%, #0a2e1a 100%)",
            }}
          >
            {/* Felt texture overlay */}
            <div
              className="absolute inset-0 rounded-[46%] opacity-[0.03]"
              style={{
                backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='4' height='4' viewBox='0 0 4 4' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 3h1v1H1V3zm2-2h1v1H3V1z' fill='%23fff' fill-opacity='1'/%3E%3C/svg%3E\")",
              }}
            />

            {/* Center line (subtle) */}
            <div className="absolute top-1/2 left-[20%] right-[20%] h-[1px] bg-white/[0.04] rounded-full" />
          </div>

          {/* Pot display */}
          {store.pot > 0 && (
            <div className="absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 z-10">
              <div className="flex items-center gap-1.5 bg-black/50 backdrop-blur-sm rounded-full px-3.5 py-1.5 border border-white/10">
                <div className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 border border-yellow-300" />
                <span className="text-sm font-bold text-white">{store.pot.toLocaleString()}</span>
              </div>
            </div>
          )}

          {/* Community cards */}
          <div className="absolute left-1/2 top-[50%] -translate-x-1/2 -translate-y-1/2 flex gap-1.5 z-10">
            {store.board.map((card, i) => (
              <PlayingCard key={i} card={card} size="md" />
            ))}
          </div>

          {/* Player seats */}
          {store.players.map((player, idx) => (
            <PlayerSeat
              key={player.id}
              player={player}
              isCurrentTurn={idx === store.currentTurn}
              isCurrentUser={player.id === userId}
              position={SEAT_POSITIONS[player.seatIndex] || SEAT_POSITIONS[0]}
            />
          ))}

          {/* Round badge */}
          {store.round !== "preflop" && (
            <div className="absolute top-[18%] left-1/2 -translate-x-1/2 z-10">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-white/30">
                {store.round}
              </span>
            </div>
          )}

          {/* RNG source indicator */}
          <div className="absolute bottom-2 right-4 z-10">
            <span className="text-[9px] text-white/20 font-mono">
              {store.round === "preflop" && store.players.length > 0 ? "Provably Fair" : ""}
            </span>
          </div>

          {/* Connection indicator */}
          {!connected && (
            <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-red-900/80 backdrop-blur-sm rounded-full px-3 py-1">
              <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
              <span className="text-[11px] text-red-200 font-medium">Connecting...</span>
            </div>
          )}

          {/* Winners overlay */}
          {store.winners && (
            <div className="absolute inset-0 flex items-center justify-center z-30 rounded-[46%] bg-black/50 backdrop-blur-[2px]">
              <div className="bg-[#1a1a2e]/95 border border-white/10 rounded-2xl px-8 py-5 text-center shadow-2xl max-w-[80%]">
                <h3 className="text-base font-bold text-white mb-3">Hand Result</h3>
                {store.winners.map((w, i) => (
                  <div key={i} className="flex items-center justify-center gap-2 mb-1.5">
                    <span className="text-sm font-bold text-emerald-400">
                      {store.players.find((p) => p.id === w.playerId)?.name || "?"}
                    </span>
                    <span className="text-sm text-white">wins</span>
                    <span className="text-sm font-bold text-yellow-400">{w.amount.toLocaleString()}</span>
                    {w.hand && <span className="text-xs text-white/50">({w.hand})</span>}
                  </div>
                ))}
                <button
                  onClick={handleStart}
                  className="mt-3 px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold transition-all active:scale-95"
                >
                  Next Hand
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Action bar — below the table */}
        <div className="flex items-center gap-3 min-h-[60px]">
          {isInGame && store.players.length >= 2 && store.currentTurn === null && !store.winners && (
            <button
              onClick={handleStart}
              className="px-8 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-bold text-base transition-all shadow-lg shadow-blue-900/40 active:scale-95"
            >
              Deal
            </button>
          )}

          {isInGame && isMyTurn && currentPlayer && (
            <ActionButtons
              validActions={getValidActions(currentPlayer, maxBet, store.bigBlind)}
              currentBet={maxBet}
              playerBet={currentPlayer.bet}
              playerChips={currentPlayer.chips}
              bigBlind={store.bigBlind}
              minRaise={store.bigBlind}
              onAction={handleAction}
            />
          )}

          {isInGame && (
            <button
              onClick={handleLeave}
              className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white/80 text-xs font-medium transition-all border border-white/5"
            >
              Leave Table
            </button>
          )}

          {!isInGame && connected && (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              <span className="text-sm text-white/40">Sitting down...</span>
            </div>
          )}

          {!connected && (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
              <span className="text-sm text-white/40">Connecting to server...</span>
            </div>
          )}
        </div>
      </div>

      {/* Game log — right sidebar */}
      <div className="hidden lg:flex w-56 flex-col rounded-xl bg-[#12121e] border border-white/5">
        <div className="px-3 py-2 border-b border-white/5">
          <h3 className="text-xs font-semibold text-white/60 uppercase tracking-wider">Game Log</h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {store.messages.map((msg, i) => (
            <p
              key={i}
              className={`text-[11px] leading-relaxed ${
                msg.type === "error"
                  ? "text-red-400"
                  : msg.type === "result"
                    ? "text-emerald-400 font-medium"
                    : msg.type === "action"
                      ? "text-white/70"
                      : "text-white/40"
              }`}
            >
              {msg.text}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

function getValidActions(
  player: { chips: number; bet: number; status: string },
  maxBet: number,
  _bigBlind: number
): string[] {
  if (player.status !== "active") return [];
  const toCall = maxBet - player.bet;
  const actions: string[] = ["fold"];
  if (toCall === 0) actions.push("check");
  else actions.push("call");
  if (player.chips > toCall) actions.push("raise");
  actions.push("all_in");
  return actions;
}
