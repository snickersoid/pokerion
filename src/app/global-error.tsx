"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body style={{ fontFamily: "system-ui", padding: "2rem", background: "#0a0f0d", color: "#e0e0e0" }}>
        <h2>Error</h2>
        <p style={{ color: "#ff6b6b" }}>{error.message}</p>
        {error.digest && <p style={{ fontSize: "0.8rem", color: "#888" }}>Digest: {error.digest}</p>}
        <button
          onClick={reset}
          style={{ marginTop: "1rem", padding: "0.5rem 1rem", cursor: "pointer", background: "#2d8c5a", border: "none", borderRadius: "0.5rem", color: "white" }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
