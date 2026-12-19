"use client";

interface PlayingCardProps {
  card: string;
  size?: "sm" | "md" | "lg";
}

const SUIT_MAP: Record<string, { symbol: string; color: string }> = {
  h: { symbol: "♥", color: "#e5243b" },
  d: { symbol: "♦", color: "#e5243b" },
  c: { symbol: "♣", color: "#1a1a2e" },
  s: { symbol: "♠", color: "#1a1a2e" },
};

const RANK_DISPLAY: Record<string, string> = {
  T: "10", J: "J", Q: "Q", K: "K", A: "A",
};

const SIZES = {
  sm: { w: 38, h: 54, rank: 15, suit: 14 },
  md: { w: 52, h: 72, rank: 20, suit: 18 },
  lg: { w: 68, h: 94, rank: 26, suit: 22 },
};

export function PlayingCard({ card, size = "md" }: PlayingCardProps) {
  const s = SIZES[size];
  const isHidden = !card || card === "??" || card === "back";

  if (isHidden) {
    return (
      <div
        style={{ width: s.w, height: s.h }}
        className="relative rounded-md overflow-hidden shadow-md"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-[#2c3e7b] to-[#1a2550] border border-[#3d5299]" />
        <div className="absolute inset-[3px] rounded-sm border border-[#4a64ab]/40" />
        <div
          className="absolute inset-[6px] rounded-sm opacity-30"
          style={{
            backgroundImage:
              "repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(255,255,255,0.08) 3px, rgba(255,255,255,0.08) 4px)",
          }}
        />
      </div>
    );
  }

  const rank = card[0];
  const suit = card[1];
  const info = SUIT_MAP[suit] || SUIT_MAP.s;
  const displayRank = RANK_DISPLAY[rank] || rank;

  return (
    <div
      style={{ width: s.w, height: s.h }}
      className="relative rounded-md overflow-hidden shadow-md bg-white border border-gray-200"
    >
      {/* Top-left rank + suit */}
      <div className="absolute top-[2px] left-[3px] flex flex-col items-center leading-none">
        <span
          style={{ fontSize: s.rank, color: info.color }}
          className="font-bold leading-none"
        >
          {displayRank}
        </span>
        <span
          style={{ fontSize: s.suit, color: info.color }}
          className="leading-none -mt-[1px]"
        >
          {info.symbol}
        </span>
      </div>

      {/* Center suit (large) */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          style={{ fontSize: s.suit * 1.8, color: info.color }}
          className="opacity-30"
        >
          {info.symbol}
        </span>
      </div>

      {/* Bottom-right rank + suit (inverted) */}
      <div className="absolute bottom-[2px] right-[3px] flex flex-col items-center leading-none rotate-180">
        <span
          style={{ fontSize: s.rank, color: info.color }}
          className="font-bold leading-none"
        >
          {displayRank}
        </span>
        <span
          style={{ fontSize: s.suit, color: info.color }}
          className="leading-none -mt-[1px]"
        >
          {info.symbol}
        </span>
      </div>
    </div>
  );
}
