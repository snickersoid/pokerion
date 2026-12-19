import { NextResponse } from "next/server";
import { verifyHand } from "@/lib/poker/rng";
import { createDeck } from "@/lib/poker/deck";

/**
 * POST /api/verify — Provably Fair hand verification.
 *
 * Players submit the revealed serverSeed, clientSeed, nonce,
 * and serverSeedHash. The API reproduces the exact shuffle
 * and confirms whether it matches the committed hash.
 */
export async function POST(req: Request) {
  try {
    const { serverSeed, clientSeed, nonce, serverSeedHash } = await req.json();

    if (!serverSeed || !clientSeed || nonce === undefined || !serverSeedHash) {
      return NextResponse.json(
        { error: "Missing fields: serverSeed, clientSeed, nonce, serverSeedHash" },
        { status: 400 }
      );
    }

    const orderedDeck = createDeck().map(String);

    const result = verifyHand(serverSeed, clientSeed, nonce, serverSeedHash, orderedDeck);

    return NextResponse.json({
      valid: result.valid,
      computedHash: result.computedHash,
      expectedHash: serverSeedHash,
      hashMatch: result.computedHash === serverSeedHash,
      shuffledDeck: result.valid ? result.shuffledDeck : [],
      explanation: result.valid
        ? "The server seed hash matches. The shuffle is provably fair."
        : "Hash mismatch — the server seed does not match the pre-committed hash.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Verification failed" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/verify — Info about the provably fair system.
 */
export async function GET() {
  return NextResponse.json({
    algorithm: "HMAC-SHA256 (RFC 2104 / NIST FIPS 198-1)",
    entropySource: "Random.org atmospheric noise + Node.js crypto CSPRNG fallback",
    shuffleMethod: "Fisher-Yates with cryptographic floats",
    verification: {
      step1: "Before each hand, serverSeedHash (SHA-256) is published to all players.",
      step2: "The deck is shuffled using HMAC-SHA256(serverSeed, clientSeed:nonce).",
      step3: "After the hand, the raw serverSeed is revealed.",
      step4: "Anyone can verify: SHA-256(serverSeed) === serverSeedHash, then replay the shuffle.",
    },
    deck: "Standard 52-card deck in canonical order (2h..As) — randomness comes only from the shuffle.",
    howToVerify:
      "POST /api/verify with { serverSeed, clientSeed, nonce, serverSeedHash } " +
      "to independently reproduce and verify any hand.",
  });
}
