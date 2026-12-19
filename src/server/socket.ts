import { Server as SocketServer } from "socket.io";
import { Server as HttpServer } from "http";
import {
  initGame,
  joinGame,
  leaveGame,
  startHand,
  processAction,
  getPublicState,
  getActiveGame,
} from "@/lib/game-service";

/** Map socket.id → { userId, gameId } for auth & per-player state */
const socketMeta = new Map<string, { userId: string; gameId: string }>();

export function initSocketServer(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
    path: "/api/socketio",
  });

  io.on("connection", (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    // ─── JOIN ────────────────────────────────────────────
    socket.on("game:join", async ({ gameId, playerId, playerName, chips, seatIndex }) => {
      if (!gameId || !playerId || !playerName) {
        socket.emit("game:error", { message: "Missing required fields" });
        return;
      }

      try {
        await initGame(gameId);
        const result = await joinGame(gameId, playerId, playerName, seatIndex ?? 0, chips ?? 2000);

        if (!result.ok) {
          socket.emit("game:error", { message: result.error || "Could not join game" });
          return;
        }

        socket.join(gameId);
        socketMeta.set(socket.id, { userId: playerId, gameId });

        console.log(`[Socket] ${playerName} (${playerId}) joined room ${gameId} with ${result.chips} chips`);

        // Send personal state to the joining player
        socket.emit("game:your_state", getPublicState(gameId, playerId));

        // Broadcast updated state to ALL players in the room
        broadcastPrivate(io, gameId);

        io.to(gameId).emit("game:message", {
          text: `${playerName} joined the table`,
          type: "info",
        });
      } catch (err: any) {
        console.error("[Socket] game:join error:", err);
        socket.emit("game:error", { message: err.message || "Join failed" });
      }
    });

    // ─── START HAND ──────────────────────────────────────
    socket.on("game:start", async ({ gameId }) => {
      const ag = getActiveGame(gameId);
      if (!ag) {
        socket.emit("game:error", { message: "Game not found" });
        return;
      }

      if (ag.engine.state.players.length < 2) {
        socket.emit("game:error", { message: "Need at least 2 players" });
        return;
      }

      const ok = await startHand(gameId);
      if (!ok) {
        socket.emit("game:error", { message: "Cannot start hand" });
        return;
      }

      io.to(gameId).emit("game:hand_started", {
        dealerSeat: ag.engine.state.dealerSeat,
      });

      broadcastPrivate(io, gameId);
    });

    // ─── PLAYER ACTION ───────────────────────────────────
    socket.on("game:action", async ({ gameId, playerId, action, amount }) => {
      const meta = socketMeta.get(socket.id);
      const effectivePlayerId = meta?.userId || playerId;

      if (!effectivePlayerId) {
        socket.emit("game:error", { message: "Unknown player" });
        return;
      }

      const result = await processAction(gameId, effectivePlayerId, action, amount || 0);

      if (!result.valid) {
        socket.emit("game:error", { message: result.error || "Invalid action" });
        return;
      }

      io.to(gameId).emit("game:action_made", {
        playerId: effectivePlayerId,
        action,
        amount,
      });

      if (result.handFinished && result.result) {
        const ag = getActiveGame(gameId);

        // On showdown, reveal all cards
        io.to(gameId).emit("game:hand_result", {
          winners: result.result.winners,
          board: ag?.engine.state.board || [],
          players: ag?.engine.state.players.map((p) => ({
            id: p.id,
            name: p.name,
            cards: p.cards,
            chips: p.chips,
          })) || [],
        });

        // Also send updated state with revealed cards
        broadcastState(io, gameId);
      } else {
        broadcastPrivate(io, gameId);
      }
    });

    // ─── LEAVE ───────────────────────────────────────────
    socket.on("game:leave", async ({ gameId, playerId }) => {
      const meta = socketMeta.get(socket.id);
      const effectivePlayerId = meta?.userId || playerId;
      const ag = getActiveGame(gameId);

      if (ag && effectivePlayerId) {
        const player = ag.engine.state.players.find((p) => p.id === effectivePlayerId);
        const playerName = player?.name || "Player";
        const returned = await leaveGame(gameId, effectivePlayerId);

        broadcastPrivate(io, gameId);
        io.to(gameId).emit("game:message", {
          text: `${playerName} left the table${returned > 0 ? ` (+${returned} chips returned)` : ""}`,
          type: "info",
        });
      }

      socket.leave(gameId);
      socketMeta.delete(socket.id);
    });

    // ─── CHAT ────────────────────────────────────────────
    socket.on("game:chat", ({ gameId, playerName, text }) => {
      if (!text || text.length > 200) return;
      io.to(gameId).emit("game:chat_message", {
        playerName,
        text: text.slice(0, 200),
        timestamp: Date.now(),
      });
    });

    // ─── DISCONNECT ──────────────────────────────────────
    socket.on("disconnect", () => {
      const meta = socketMeta.get(socket.id);
      console.log(`[Socket] Disconnected: ${socket.id}${meta ? ` (user: ${meta.userId})` : ""}`);
      socketMeta.delete(socket.id);
    });
  });

  return io;
}

/**
 * Broadcast public state (hidden cards) to all in room.
 */
function broadcastState(io: SocketServer, gameId: string): void {
  const state = getPublicState(gameId);
  if (state) io.to(gameId).emit("game:state", state);
}

/**
 * Broadcast per-player state (each player sees only their own cards).
 */
function broadcastPrivate(io: SocketServer, gameId: string): void {
  const ag = getActiveGame(gameId);
  if (!ag) return;

  const room = io.sockets.adapter.rooms.get(gameId);
  if (!room) return;

  for (const socketId of room) {
    const meta = socketMeta.get(socketId);
    const sock = io.sockets.sockets.get(socketId);
    if (sock && meta) {
      sock.emit("game:state", getPublicState(gameId, meta.userId));
    } else if (sock) {
      sock.emit("game:state", getPublicState(gameId));
    }
  }
}
