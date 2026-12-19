import Link from "next/link";

const LOGO_IMG = "https://i.postimg.cc/cC50kqM6/2026-03-10-22-18.png";

function CardSmall({ rank, suit }: { rank: string; suit: string }) {
  const isRed = suit === "♥" || suit === "♦";
  return (
    <div className="playing-card-landing">
      <span className={isRed ? "text-red-500" : "text-gray-900"}>
        {rank}
        <span className="text-[10px] block leading-none">{suit}</span>
      </span>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="landing-bg landing-grid relative min-h-screen overflow-x-hidden">
      {/* Glow orbs */}
      <div className="glow-orb glow-orb-top" />
      <div className="glow-orb glow-orb-bottom" />

      <div className="relative z-10 mx-auto w-full max-w-[1180px] px-5 pb-12 pt-9">
        {/* ───── HERO ───── */}
        <section className="text-center">
          {/* Logo */}
          <div className="mx-auto mb-8 mt-10 flex justify-center">
            <img
              src={LOGO_IMG}
              alt="Pokerion"
              className="logo-glow block h-auto w-[60vw] max-w-[420px]"
              style={{
                maskImage: "radial-gradient(circle at center, #000 38%, transparent 82%)",
                WebkitMaskImage: "radial-gradient(circle at center, #000 38%, transparent 82%)",
              }}
            />
          </div>

          {/* Brand name */}
          <h1
            className="text-[32px] font-light uppercase tracking-[0.42em] text-[#d7deea]"
            style={{ textIndent: "0.42em" }}
          >
            Pokerion
          </h1>

          {/* Tagline */}
          <p className="mt-3.5 text-[16px] uppercase tracking-[0.26em] text-[#c9ced6]">
            Competitive Poker, Elevated
          </p>
          <p className="mt-3 text-[13px] uppercase tracking-[0.16em] text-[#8E95A9]">
            Enter the global poker league. Climb rankings. Compete for status.
          </p>

          {/* Buttons */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/register"
              className="btn-landing-primary inline-flex items-center gap-2 px-8 py-3 text-[13px]"
            >
              Join Now <span className="text-[13px] opacity-90">↗</span>
            </Link>
            <Link
              href="/leaderboard"
              className="btn-landing-secondary inline-flex items-center px-8 py-3 text-[13px]"
            >
              Learn More
            </Link>
          </div>

          {/* ───── POKER TABLE PREVIEW ───── */}
          <div className="relative mx-auto mt-14 aspect-[16/8] w-full max-w-3xl">
            {/* Felt */}
            <div className="poker-table-felt absolute inset-[5%] rounded-[50%]">
              {/* Community cards */}
              <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 gap-1.5">
                <CardSmall rank="4" suit="♦" />
                <CardSmall rank="7" suit="♠" />
                <CardSmall rank="K" suit="♦" />
                <CardSmall rank="6" suit="♣" />
                <CardSmall rank="Q" suit="♦" />
              </div>

              {/* Pot */}
              <div className="absolute left-1/2 top-[30%] -translate-x-1/2 rounded-full bg-black/50 px-4 py-1 text-sm font-bold text-[#C9CED6] backdrop-blur-sm">
                Pot: 133,420
              </div>

              {/* Player seats */}
              {[
                { name: "Daniil.779", chips: "49,740", top: "5%", left: "38%" },
                { name: "BabaYoga", chips: "0", top: "5%", left: "62%" },
                { name: "The go", chips: "15,077", top: "18%", left: "88%" },
                { name: "Sirota", chips: "133,420", top: "65%", left: "88%", highlight: true },
                { name: "BatmanX", chips: "80,093", top: "78%", left: "50%" },
                { name: "4 Cheese", chips: "79,190", top: "65%", left: "12%" },
                { name: "ППОшнік", chips: "32,480", top: "18%", left: "12%" },
              ].map((p) => (
                <div
                  key={p.name}
                  className={`seat-glow absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-xl bg-[#0a0e1a]/80 px-2.5 py-1.5 backdrop-blur-sm ${
                    p.highlight ? "border border-[#2E5BFF]/60 shadow-[0_0_20px_rgba(46,91,255,0.5)]" : "border border-white/10"
                  }`}
                  style={{ top: p.top, left: p.left }}
                >
                  <span className="text-[10px] font-medium text-white">{p.name}</span>
                  <span className={`text-[10px] ${p.highlight ? "font-bold text-green-400" : "text-[#8E95A9]"}`}>
                    {p.highlight ? `+${p.chips}` : p.chips}
                  </span>
                </div>
              ))}

              {/* Tournament badge */}
              <div className="absolute right-[8%] top-[8%] rounded-md bg-[#0a0e1a]/80 px-2 py-1 text-[9px] uppercase tracking-wider text-[#8E95A9] backdrop-blur-sm border border-white/10">
                NLH ~ Final Table
              </div>
            </div>
          </div>

          {/* ───── 3 PANELS ───── */}
          <div className="hero-panels-bg relative mt-12 grid gap-[18px] sm:grid-cols-2 lg:grid-cols-3">
            {/* Panel 1 — Rankings */}
            <div className="rank-panel p-[18px]">
              <div className="relative z-10">
                <div className="mb-3.5 flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-[0.22em] text-[#8E95A9]">
                    Top poker league rankings
                  </span>
                  <span className="text-[16px] text-white">100,000</span>
                </div>

                {/* Main rank row */}
                <div className="mb-3 flex items-center gap-2.5">
                  <div className="avatar-badge h-11 w-10">
                    <div className="relative h-full w-full overflow-hidden rounded-[9px]">
                      <div
                        className="absolute inset-[-25%] opacity-90 blur-[10px] brightness-95"
                        style={{ background: `url(${LOGO_IMG}) center/cover no-repeat` }}
                      />
                      <img src={LOGO_IMG} alt="" className="relative z-10 h-full w-full rounded-[9px] object-cover" />
                    </div>
                  </div>
                  <div>
                    <div className="text-[14px] uppercase tracking-[0.18em] text-white">Chipsteer</div>
                    <div className="text-[11px] text-[#8E95A9]">CHIPSTEER</div>
                  </div>
                </div>

                {/* Rank rows */}
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center gap-2.5 rounded-lg bg-[#070a14]/90 px-2 py-1.5">
                    <span className="w-4 text-[#C9CED6]">1</span>
                    <span className="flex-1 text-white">Chipsteer</span>
                    <span className="text-[#C9CED6]">100 000</span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="w-4 text-[#C9CED6]">2</span>
                    <div className="flex flex-1 items-center gap-2">
                      <div className="chip-icon" />
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#05070d]">
                        <div className="bar-fill-blue h-full w-[70%] rounded-full" />
                      </div>
                    </div>
                    <span className="text-[#C9CED6]">55k</span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="w-4 text-[#C9CED6]">3</span>
                    <div className="flex flex-1 items-center gap-2">
                      <div className="chip-icon" />
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#05070d]">
                        <div className="bar-fill-dark h-full w-[40%] rounded-full" />
                      </div>
                    </div>
                    <span className="text-[#C9CED6]">44k</span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="w-4 text-[#C9CED6]">4</span>
                    <div className="flex-1 text-white">—</div>
                    <span className="text-[#C9CED6]">33k</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Panel 2 — Tournament */}
            <div className="landing-panel p-3.5">
              <div className="relative z-10">
                <div className="mb-2.5">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-[#C9CED6]">
                    Live Pokerion Tournament
                  </div>
                  <div className="mt-0.5 text-[11px] uppercase tracking-[0.12em] text-[#8E95A9]">
                    Legend
                  </div>
                </div>

                <div className="grid grid-cols-[1.1fr_1fr] gap-2.5">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.16em] text-[#8E95A9]">
                      Current Prize Pool
                    </div>
                    <div className="mt-1 text-[18px] text-white">$10,000</div>
                    <div className="mt-0.5 text-[10px] text-[#8E95A9]">
                      346 entries · Late reg open
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <div className="avatar-badge-round h-[60px] w-[60px]">
                      <div className="relative h-full w-full overflow-hidden rounded-full">
                        <div
                          className="absolute inset-[-25%] opacity-95 blur-[12px] brightness-95"
                          style={{ background: `url(${LOGO_IMG}) center/cover no-repeat` }}
                        />
                        <img src={LOGO_IMG} alt="" className="relative z-10 h-full w-full rounded-full object-cover" />
                      </div>
                    </div>
                    <span className="text-[10px] uppercase tracking-[0.16em] text-[#C9CED6]">
                      Legend Poker Event
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Panel 3 — Balance */}
            <div className="landing-panel p-3.5 sm:col-span-2 lg:col-span-1">
              <div className="relative z-10">
                <div className="mb-2.5">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-[#C9CED6]">
                    Poker Balance
                  </div>
                </div>

                <div className="text-[18px] text-white">$1,110</div>

                <div className="my-4 flex justify-center gap-3.5">
                  <button className="btn-landing-ghost min-w-[130px] px-6 py-2.5 text-[12px] shadow-[0_10px_26px_rgba(0,0,0,0.95),0_0_18px_rgba(46,91,255,0.55)] border-[rgba(201,206,214,0.6)]">
                    Deposit
                  </button>
                  <button className="btn-landing-ghost min-w-[130px] px-6 py-2.5 text-[12px] shadow-[0_10px_26px_rgba(0,0,0,0.95),0_0_18px_rgba(46,91,255,0.55)] border-[rgba(201,206,214,0.6)]">
                    Withdraw
                  </button>
                </div>

                <div className="text-[10px] text-[#8E95A9]">
                  Compete in exclusive league tournaments.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ───── FOOTER ───── */}
        <footer className="mt-[70px] border-t border-[rgba(201,206,214,0.2)] pt-[18px]">
          <div className="mb-3 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            {/* Brand */}
            <div className="flex items-center gap-2.5">
              <img
                src={LOGO_IMG}
                alt="Pokerion"
                className="h-[34px] w-[34px] rounded-full object-cover shadow-[0_0_18px_rgba(46,91,255,0.9),0_0_28px_rgba(108,92,231,0.9)]"
                style={{
                  maskImage: "radial-gradient(circle at center, #000 55%, transparent 100%)",
                  WebkitMaskImage: "radial-gradient(circle at center, #000 55%, transparent 100%)",
                }}
              />
              <div className="text-[12px]">
                <div className="text-white">Pokerion League</div>
                <div className="text-[11px] text-[#8E95A9]">Competitive poker ecosystem</div>
              </div>
            </div>

            {/* Socials */}
            <div className="flex flex-wrap gap-2">
              <a href="#" className="social-pill">Telegram</a>
              <a href="#" className="social-pill">Twitter / X</a>
              <a href="#" className="social-pill">Discord</a>
              <a href="#" className="social-pill">Email Support</a>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-2.5 text-[11px] text-[#8E95A9] sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-3">
              <a href="#" className="footer-link-landing">Terms of Service</a>
              <a href="#" className="footer-link-landing">Privacy Policy</a>
              <a href="#" className="footer-link-landing">League Rules</a>
              <a href="#" className="footer-link-landing">Contact / Feedback</a>
            </div>
            <div>© Pokerion League. All rights reserved.</div>
          </div>
        </footer>
      </div>
    </div>
  );
}
