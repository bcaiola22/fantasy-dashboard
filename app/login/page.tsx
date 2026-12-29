"use client";

import { useState } from "react";

export default function LoginPage() {
  const [pw, setPw] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(false);
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw }),
    });
    setBusy(false);
    if (!r.ok) return setError(true);
    const next = new URLSearchParams(window.location.search).get("next") || "/";
    window.location.href = next.startsWith("/") ? next : "/";
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        background: "#0f172a",
      }}
    >
      <div
        style={{
          background: "#1e293b",
          border: "1px solid #eab308",
          borderRadius: 16,
          padding: 32,
          width: "100%",
          maxWidth: 380,
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 48 }}>🏈</div>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: "8px 0 4px" }}>PJP BOYS</h1>
        <p style={{ color: "#94a3b8", marginTop: 0 }}>🔒 Members only. Enter the league password.</p>
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="League password"
          autoFocus
          style={{
            width: "100%",
            boxSizing: "border-box",
            background: "#0f172a",
            color: "white",
            border: "1px solid #334155",
            borderRadius: 8,
            padding: "12px 14px",
            fontSize: 16,
            marginTop: 12,
          }}
        />
        <button
          onClick={submit}
          disabled={busy || !pw}
          style={{
            width: "100%",
            marginTop: 12,
            background: "#eab308",
            color: "#0f172a",
            fontWeight: 800,
            border: "none",
            borderRadius: 8,
            padding: "12px 14px",
            fontSize: 16,
            cursor: "pointer",
            opacity: busy || !pw ? 0.6 : 1,
          }}
        >
          {busy ? "Checking..." : "Enter"}
        </button>
        {error && <p style={{ color: "#ef4444", marginBottom: 0 }}>❌ Wrong password</p>}
      </div>
    </main>
  );
}