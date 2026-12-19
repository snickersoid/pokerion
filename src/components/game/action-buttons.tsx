"use client";

import { useState, useCallback } from "react";

interface ActionButtonsProps {
  validActions: string[];
  currentBet: number;
  playerBet: number;
  playerChips: number;
  bigBlind: number;
  minRaise: number;
  onAction: (action: string, amount?: number) => void;
}

export function ActionButtons({
  validActions,
  currentBet,
  playerBet,
  playerChips,
  bigBlind,
  minRaise,
  onAction,
}: ActionButtonsProps) {
  const toCall = currentBet - playerBet;
  const minRaiseTotal = currentBet + minRaise;
  const maxRaise = playerChips + playerBet;
  const potSize = currentBet * 2;

  const [raiseAmount, setRaiseAmount] = useState(minRaiseTotal);

  const setPreset = useCallback((val: number) => {
    setRaiseAmount(Math.min(Math.max(val, minRaiseTotal), maxRaise));
  }, [minRaiseTotal, maxRaise]);

  if (validActions.length === 0) return null;

  return (
    <div className="flex flex-col items-center gap-2">
      {/* Raise slider + presets */}
      {validActions.includes("raise") && (
        <div className="flex items-center gap-2 bg-black/40 rounded-xl px-4 py-2 backdrop-blur-sm">
          {/* Preset buttons */}
          <button
            onClick={() => setPreset(minRaiseTotal)}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors"
          >
            Min
          </button>
          <button
            onClick={() => setPreset(Math.floor(potSize * 0.5))}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors"
          >
            ½ Pot
          </button>
          <button
            onClick={() => setPreset(potSize)}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors"
          >
            Pot
          </button>
          <button
            onClick={() => setPreset(maxRaise)}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors"
          >
            Max
          </button>

          {/* Slider */}
          <input
            type="range"
            min={minRaiseTotal}
            max={maxRaise}
            value={raiseAmount}
            onChange={(e) => setRaiseAmount(parseInt(e.target.value))}
            className="w-24 h-1.5 accent-blue-500"
          />

          {/* Value display */}
          <span className="text-sm font-bold text-white min-w-[50px] text-center">
            {raiseAmount.toLocaleString()}
          </span>
        </div>
      )}

      {/* Main action buttons */}
      <div className="flex gap-2">
        {validActions.includes("fold") && (
          <button
            onClick={() => onAction("fold")}
            className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition-all shadow-lg shadow-red-900/30 active:scale-95"
          >
            Fold
          </button>
        )}

        {validActions.includes("check") && (
          <button
            onClick={() => onAction("check")}
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-all shadow-lg shadow-emerald-900/30 active:scale-95"
          >
            Check
          </button>
        )}

        {validActions.includes("call") && (
          <button
            onClick={() => onAction("call")}
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-all shadow-lg shadow-emerald-900/30 active:scale-95"
          >
            Call {toCall > 0 ? toCall.toLocaleString() : ""}
          </button>
        )}

        {validActions.includes("raise") && (
          <button
            onClick={() => onAction("raise", raiseAmount)}
            className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm transition-all shadow-lg shadow-blue-900/30 active:scale-95"
          >
            Raise {raiseAmount.toLocaleString()}
          </button>
        )}

        {validActions.includes("all_in") && (
          <button
            onClick={() => onAction("all_in")}
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-400 hover:to-red-500 text-white font-bold text-sm transition-all shadow-lg shadow-red-900/40 active:scale-95"
          >
            All In {playerChips.toLocaleString()}
          </button>
        )}
      </div>
    </div>
  );
}
