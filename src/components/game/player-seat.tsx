"use client";

import { PlayingCard } from "./playing-card";

interface PlayerSeatProps {
  player: {
    id: string;
    name: string;
    chips: number;
    bet: number;
    status: string;
    isDealer: boolean;
    cards: string[];
  };
  isCurrentTurn: boolean;
  isCurrentUser: boolean;
  position: { top: string; left: string };
}

export function PlayerSeat({ player, isCurrentTurn, isCurrentUser, position }: PlayerSeatProps) {
  const isFolded = player.status === "folded";
  const isOut = player.status === "out";
  const isAllIn = player.status === "all_in";
  const isWaiting = player.status === "waiting";

  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ top: position.top, left: position.left, zIndex: isCurrentTurn ? 20 : 10 }}
    >
      <div className={`flex flex-col items-center gap-1 ${isFolded ? "opacity-35" : ""} ${isOut ? "opacity-20" : ""}`}>
        {/* Cards — above the player box */}
        {player.cards.length > 0 && !isFolded && !isOut && (
          <div className="flex -space-x-2 mb-[-4px]">
            {player.cards.map((card, i) => (
              <div
                key={i}
                style={{ transform: i === 0 ? "rotate(-5deg)" : "rotate(5deg)" }}
              >
                <PlayingCard card={card} size={isCurrentUser ? "md" : "sm"} />
              </div>
            ))}
          </div>
        )}

        {/* Player info box — PokerNow style */}
        <div
          className={`
            relative flex items-center gap-2 rounded-full px-3 py-1.5 min-w-[110px] justify-center
            transition-all duration-200 border-2
            ${isCurrentTurn
              ? "border-yellow-400 shadow-[0_0_16px_rgba(250,204,21,0.5)]"
              : isCurrentUser
                ? "border-blue-400/70"
                : "border-transparent"
            }
          `}
          style={{
            background: isCurrentUser
              ? "linear-gradient(135deg, #1e3a5f 0%, #162d4a 100%)"
              : "linear-gradient(135deg, #2a2a3d 0%, #1e1e2f 100%)",
          }}
        >
          {/* Avatar circle */}
          <div
            className={`
              flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold
              ${isCurrentUser ? "bg-blue-500 text-white" : "bg-gray-600 text-gray-200"}
            `}
          >
            {player.name.charAt(0).toUpperCase()}
          </div>

          {/* Name + chips */}
          <div className="flex flex-col items-start min-w-0">
            <span className="text-[11px] font-semibold text-white truncate max-w-[70px] leading-tight">
              {player.name}
            </span>
            <span className={`text-[11px] leading-tight font-medium ${
              player.chips > 0 ? "text-emerald-400" : "text-red-400"
            }`}>
              {player.chips > 0 ? player.chips.toLocaleString() : "—"}
            </span>
          </div>

          {/* Dealer button */}
          {player.isDealer && (
            <div className="absolute -top-2 -right-1 w-5 h-5 rounded-full bg-yellow-400 text-black text-[10px] font-black flex items-center justify-center shadow-md border border-yellow-600">
              D
            </div>
          )}

          {/* All-in badge */}
          {isAllIn && (
            <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold uppercase tracking-wide shadow">
              All In
            </div>
          )}

          {/* Turn timer indicator */}
          {isCurrentTurn && (
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-3/4 h-[3px] rounded-full bg-yellow-400 animate-pulse" />
          )}
        </div>

        {/* Bet chip — below the player */}
        {player.bet > 0 && (
          <div className="flex items-center gap-1 mt-0.5">
            <div className="w-4 h-4 rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 border border-yellow-300 shadow-sm" />
            <span className="text-xs font-bold text-yellow-300">
              {player.bet.toLocaleString()}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
