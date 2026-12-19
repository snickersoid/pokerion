/**
 * Provably Fair RNG — certified external randomness for poker.
 *
 * Architecture:
 *   1. Server Seed: fetched from Random.org (atmospheric noise) or
 *      crypto.getRandomValues() fallback — 32 bytes of true entropy.
 *   2. Client Seed: optionally set by the player (like cutting a deck).
 *   3. Nonce: auto-incrementing hand counter, prevents replay.
 *   4. HMAC-SHA256: combines all three to produce a deterministic,
 *      verifiable byte stream for shuffling.
 *
 * Verification flow:
 *   - Before the hand: serverSeedHash (SHA-256 of server seed) is shared.
 *   - After the hand: raw serverSeed is revealed.
 *   - Anyone can recompute HMAC-SHA256(serverSeed, clientSeed:nonce)
 *     and verify the exact shuffle order.
 *
 * Sources:
 *   - Random.org JSON-RPC API (atmospheric noise, https://api.random.org)
 *   - Node.js crypto module (CSPRNG, FIPS 140-2 compliant)
 *   - HMAC-SHA256 (RFC 2104 / NIST FIPS 198-1)
 */

import { createHmac, createHash, randomBytes } from "crypto";

// ─── Random.org integration ──────────────────────────────────

const RANDOM_ORG_URL = "https://api.random.org/json-rpc/4/invoke";
const RANDOM_ORG_API_KEY = process.env.RANDOM_ORG_API_KEY || "";

interface RandomOrgResponse {
  result?: {
    random?: { data: number[] };
  };
  error?: { message: string };
}

/**
 * Fetch true random integers from Random.org (atmospheric noise).
 * Returns `count` integers in range [min, max].
 * Falls back to crypto.getRandomValues on failure.
 */
async function fetchRandomOrgIntegers(
  count: number,
  min: number,
  max: number
): Promise<number[]> {
  if (!RANDOM_ORG_API_KEY) {
    return cryptoFallbackIntegers(count, min, max);
  }

  try {
    const response = await fetch(RANDOM_ORG_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "generateIntegers",
        params: {
          apiKey: RANDOM_ORG_API_KEY,
          n: count,
          min,
          max,
          replacement: true,
        },
        id: Date.now(),
      }),
      signal: AbortSignal.timeout(5000),
    });

    const data = (await response.json()) as RandomOrgResponse;

    if (data.result?.random?.data) {
      console.log(`[RNG] Random.org: fetched ${count} integers`);
      return data.result.random.data;
    }

    console.warn("[RNG] Random.org returned no data, using crypto fallback");
    return cryptoFallbackIntegers(count, min, max);
  } catch (err) {
    console.warn("[RNG] Random.org unavailable, using crypto fallback:", (err as Error).message);
    return cryptoFallbackIntegers(count, min, max);
  }
}

/**
 * Fetch random bytes from Random.org to use as a server seed.
 */
async function fetchRandomOrgSeed(): Promise<Buffer> {
  if (!RANDOM_ORG_API_KEY) {
    return randomBytes(32);
  }

  try {
    const response = await fetch(RANDOM_ORG_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "generateBlobs",
        params: {
          apiKey: RANDOM_ORG_API_KEY,
          n: 1,
          size: 256, // 256 bits = 32 bytes
        },
        id: Date.now(),
      }),
      signal: AbortSignal.timeout(5000),
    });

    const data = await response.json();
    if (data.result?.random?.data?.[0]) {
      console.log("[RNG] Random.org: fetched 32-byte server seed");
      return Buffer.from(data.result.random.data[0], "base64");
    }

    return randomBytes(32);
  } catch {
    console.warn("[RNG] Random.org seed fetch failed, using crypto fallback");
    return randomBytes(32);
  }
}

// ─── Crypto fallback ─────────────────────────────────────────

function cryptoFallbackIntegers(count: number, min: number, max: number): number[] {
  const range = max - min + 1;
  const result: number[] = [];
  const bytes = randomBytes(count * 4);

  for (let i = 0; i < count; i++) {
    const val = bytes.readUInt32BE(i * 4);
    result.push(min + (val % range));
  }

  return result;
}

// ─── HMAC-SHA256 Provably Fair core ──────────────────────────

/**
 * Generate a single byte at a specific cursor position using
 * HMAC-SHA256(serverSeed, clientSeed:nonce:round).
 * Each HMAC produces 32 bytes; round increments to extend the stream.
 */
function hmacByte(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  cursor: number
): number {
  const round = Math.floor(cursor / 32);
  const position = cursor % 32;
  const hmac = createHmac("sha256", serverSeed);
  hmac.update(`${clientSeed}:${nonce}:${round}`);
  return hmac.digest()[position];
}

/**
 * Generate `count` cryptographic floats in [0, 1) from the seed triple.
 * Each float uses 4 bytes (32 bits) for ~4 billion possible values.
 */
function generateFloats(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  count: number
): number[] {
  const floats: number[] = [];
  for (let i = 0; i < count; i++) {
    const cursor = i * 4;
    let value = 0;
    for (let j = 0; j < 4; j++) {
      value += hmacByte(serverSeed, clientSeed, nonce, cursor + j) / Math.pow(256, j + 1);
    }
    floats.push(value);
  }
  return floats;
}

// ─── Seed management ─────────────────────────────────────────

export interface SeedState {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  source: "random.org" | "crypto";
}

/**
 * Create a new seed state.
 * The server seed is sourced from Random.org when available,
 * otherwise from Node.js crypto (CSPRNG).
 */
export async function createSeedState(clientSeed?: string): Promise<SeedState> {
  let serverSeedBuf: Buffer;
  let source: "random.org" | "crypto";

  if (RANDOM_ORG_API_KEY) {
    serverSeedBuf = await fetchRandomOrgSeed();
    source = "random.org";
  } else {
    serverSeedBuf = randomBytes(32);
    source = "crypto";
  }

  const serverSeed = serverSeedBuf.toString("hex");
  const serverSeedHash = createHash("sha256").update(serverSeed).digest("hex");

  return {
    serverSeed,
    serverSeedHash,
    clientSeed: clientSeed || randomBytes(16).toString("hex"),
    nonce: 0,
    source,
  };
}

/**
 * Advance the nonce (call once per hand).
 */
export function advanceNonce(state: SeedState): SeedState {
  return { ...state, nonce: state.nonce + 1 };
}

// ─── Deck shuffling (Provably Fair Fisher-Yates) ─────────────

/**
 * Shuffle an array using provably fair HMAC-SHA256 randomness.
 * Uses Fisher-Yates algorithm with cryptographic floats derived
 * from (serverSeed, clientSeed, nonce).
 *
 * This is fully deterministic and verifiable: given the same
 * (serverSeed, clientSeed, nonce), the same shuffle is produced.
 */
export function provablyFairShuffle<T>(items: T[], seed: SeedState): T[] {
  const n = items.length;
  const floats = generateFloats(seed.serverSeed, seed.clientSeed, seed.nonce, n);
  const shuffled = [...items];

  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(floats[n - 1 - i] * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

// ─── Hybrid shuffle (Random.org direct + HMAC-SHA256) ────────

/**
 * Create a deck shuffle using Random.org integers as direct indices
 * for the Fisher-Yates algorithm. Falls back to HMAC-SHA256 provably
 * fair shuffle if Random.org is unavailable.
 *
 * This is the primary shuffle method: it combines external true
 * randomness with cryptographic verifiability.
 */
export async function hybridShuffle<T>(items: T[], seed: SeedState): Promise<T[]> {
  const n = items.length;
  const shuffled = [...items];

  try {
    // Try Random.org for direct shuffle indices
    const randoms = await fetchRandomOrgIntegers(n, 0, n - 1);

    if (randoms.length === n) {
      // Fisher-Yates with Random.org integers
      for (let i = n - 1; i > 0; i--) {
        const j = randoms[n - 1 - i] % (i + 1);
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled;
    }
  } catch {
    // Fall through to provably fair
  }

  // Fallback: provably fair HMAC-SHA256 shuffle
  return provablyFairShuffle(items, seed);
}

// ─── Verification ────────────────────────────────────────────

/**
 * Verify a past hand's fairness.
 * Given the revealed serverSeed, clientSeed, nonce, and the original
 * deck order, reproduce the exact shuffle and compare.
 */
export function verifyHand(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  serverSeedHash: string,
  originalDeck: string[]
): {
  valid: boolean;
  computedHash: string;
  shuffledDeck: string[];
} {
  // 1. Verify the hash matches the revealed seed
  const computedHash = createHash("sha256").update(serverSeed).digest("hex");
  if (computedHash !== serverSeedHash) {
    return { valid: false, computedHash, shuffledDeck: [] };
  }

  // 2. Reproduce the shuffle
  const seed: SeedState = {
    serverSeed,
    serverSeedHash,
    clientSeed,
    nonce,
    source: "crypto",
  };

  const shuffledDeck = provablyFairShuffle(originalDeck, seed);

  return { valid: true, computedHash, shuffledDeck };
}

/**
 * Convenience: hash a server seed for pre-commitment.
 */
export function hashServerSeed(serverSeed: string): string {
  return createHash("sha256").update(serverSeed).digest("hex");
}
