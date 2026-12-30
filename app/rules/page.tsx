"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";

type Vote = { name: string; vote: "yes" | "no"; at: number };
type Proposal = {
  id: string;
  title: string;
  details: string;
  author: string;
  authorSlug: string;
  createdAt: number;
  closesAt: number;
  votes: Record<string, Vote>;
  status: "open" | "passed" | "failed";
  closedAt?: number;
};
type Data = { managers: string[]; needed: number; voteDays: number; proposals: Proposal[]; error?: string };
type Me = { slug: string; name: string; pin: string };

const card: React.CSSProperties = { background: "#1e293b", border: "1px solid #334155", borderRadius: 12, padding: 16, marginTop: 12 };
const h2: React.CSSProperties = { fontSize: 22, fontWeight: 700, margin: "24px 0 0" };
const input: React.CSSProperties = { background: "#0f172a", color: "white", border: "1px solid #334155", borderRadius: 8, padding: "8px 10px", fontSize: 15 };
const goBtn: React.CSSProperties = { background: "#eab308", color: "#0f172a", fontWeight: 800, border: "none", borderRadius: 8, padding: "8px 16px", cursor: "pointer" };
const smallBtn: React.CSSProperties = { background: "#334155", color: "white", border: "none", borderRadius: 6, padding: "4px 10px", cursor: "pointer" };

function timeLeft(t: number) {
  const ms = t - Date.now();
  if (ms <= 0) return "closing...";
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  return d > 0 ? `${d}d ${h}h left` : `${h}h left`;
}

export default function RulesPage() {
  const [data, setData] = useState<Data | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [admin, setAdmin] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () =>
    fetch("/api/rules", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData({ error: "x" } as Data));

  useEffect(() => {
    const saved = localStorage.getItem("pjp-me");
    if (saved) setMe(JSON.parse(saved));
    setAdmin(new URLSearchParams(window.location.search).get("admin") ?? "");
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);

  const post = async (body: object) => {
    const r = await fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return r.json();
  };

  const login = async () => {
    setBusy(true);
    setMsg("");
    const d = await post({ action: "login", name, pin });
    setBusy(false);
    if (!d.ok) return setMsg(`❌ ${d.error}`);
    const m = { slug: d.slug, name: d.name, pin };
    localStorage.setItem("pjp-me", JSON.stringify(m));
    setMe(m);
    setMsg(`✅ Welcome, ${d.name}!`);
  };

  const logout = () => {
    localStorage.removeItem("pjp-me");
    setMe(null);
  };

  const propose = async () => {
    if (!me) return;
    setBusy(true);
    setMsg("");
    const d = await post({ action: "propose", name: me.name, pin: me.pin, title, details });
    setBusy(false);
    if (!d.ok) return setMsg(`❌ ${d.error}`);
    setTitle("");
    setDetails("");
    setMsg("✅ Proposal submitted! Voting is open.");
    load();
  };

  const vote = async (id: string, v: "yes" | "no") => {
    if (!me) return setMsg("❌ Sign in to vote");
    setBusy(true);
    setMsg("");
    const d = await post({ action: "vote", name: me.name, pin: me.pin, id, vote: v });
    setBusy(false);
    if (!d.ok) setMsg(`❌ ${d.error}`);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this proposal for good?")) return;
    const d = await post({ action: "delete", admin, id });
    if (!d.ok) setMsg(`❌ ${d.error}`);
    load();
  };

  if (!data)
    return (
      <>
        <NavBar />
        <main style={{ padding: 24 }}>Loading the Rules Committee...</main>
      </>
    );
  if (data.error)
    return (
      <>
        <NavBar />
        <main style={{ padding: 24 }}>Couldn&apos;t load proposals.</main>
      </>
    );

  const open = data.proposals.filter((p) => p.status === "open");
  const closed = data.proposals.filter((p) => p.status !== "open");

  const ProposalCard = (p: Proposal) => {
    const votes = Object.entries(p.votes);
    const yes = votes.filter(([, v]) => v.vote === "yes");
    const no = votes.filter(([, v]) => v.vote === "no");
    const mine = me ? p.votes[me.slug]?.vote : undefined;
    const isOpen = p.status === "open";
    const color = p.status === "passed" ? "#22c55e" : p.status === "failed" ? "#ef4444" : "#eab308";
    const total = data.managers.length || 12;
    const notVoted = data.managers.filter((m) => !votes.some(([, v]) => v.name.toLowerCase() === m.toLowerCase()));

    return (
      <div key={p.id} style={{ ...card, borderColor: color }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{p.title}</div>
            <div style={{ fontSize: 12, color: "#94a3b8" }}>
              Proposed by {p.author} · {new Date(p.createdAt).toLocaleDateString()}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <b style={{ color, textTransform: "uppercase", fontSize: 13 }}>
              {p.status === "passed" ? "✅ Passed" : p.status === "failed" ? "❌ Failed" : "🗳️ Voting"}
            </b>
            {isOpen && <div style={{ fontSize: 12, color: "#94a3b8" }}>{timeLeft(p.closesAt)}</div>}
          </div>
        </div>

        {p.details && <p style={{ whiteSpace: "pre-wrap", color: "#e2e8f0", margin: "10px 0" }}>{p.details}</p>}

        <div style={{ display: "flex", height: 10, borderRadius: 5, overflow: "hidden", background: "#334155", marginTop: 8 }}>
          <div style={{ width: `${(yes.length / total) * 100}%`, background: "#22c55e" }} />
          <div style={{ flex: 1 }} />
          <div style={{ width: `${(no.length / total) * 100}%`, background: "#ef4444" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 4 }}>
          <b style={{ color: "#22c55e" }}>✅ {yes.length} Yes</b>
          <span style={{ color: "#94a3b8" }}>{data.needed} needed to pass</span>
          <b style={{ color: "#ef4444" }}>{no.length} No ❌</b>
        </div>

        {isOpen && (
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button
              onClick={() => vote(p.id, "yes")}
              disabled={busy}
              style={{
                flex: 1,
                padding: 10,
                borderRadius: 8,
                fontWeight: 800,
                cursor: "pointer",
                border: mine === "yes" ? "2px solid #22c55e" : "1px solid #334155",
                background: mine === "yes" ? "rgba(34,197,94,0.2)" : "#0f172a",
                color: "white",
              }}
            >
              ✅ Yes{mine === "yes" && " (your vote)"}
            </button>
            <button
              onClick={() => vote(p.id, "no")}
              disabled={busy}
              style={{
                flex: 1,
                padding: 10,
                borderRadius: 8,
                fontWeight: 800,
                cursor: "pointer",
                border: mine === "no" ? "2px solid #ef4444" : "1px solid #334155",
                background: mine === "no" ? "rgba(239,68,68,0.2)" : "#0f172a",
                color: "white",
              }}
            >
              ❌ No{mine === "no" && " (your vote)"}
            </button>
          </div>
        )}

        <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 10, lineHeight: 1.6 }}>
          {yes.length > 0 && (
            <div>
              <b style={{ color: "#22c55e" }}>Yes:</b> {yes.map(([, v]) => v.name).join(", ")}
            </div>
          )}
          {no.length > 0 && (
            <div>
              <b style={{ color: "#ef4444" }}>No:</b> {no.map(([, v]) => v.name).join(", ")}
            </div>
          )}
          {isOpen && notVoted.length > 0 && (
            <div>
              <b>Haven&apos;t voted:</b> {notVoted.join(", ")}
            </div>
          )}
        </div>

        {admin && (
          <button onClick={() => remove(p.id)} style={{ ...smallBtn, marginTop: 10, background: "#7f1d1d" }}>
            🗑️ Delete (commissioner)
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <NavBar />
      <main style={{ maxWidth: 900, margin: "0 auto", padding: 16 }}>
        <h1 style={{ fontSize: 32, fontWeight: 800, margin: "8px 0 0" }}>⚖️ Rules Committee</h1>
        <p style={{ color: "#94a3b8", marginTop: 4 }}>
          Propose a rule change and let the league decide. A proposal passes when {data.needed} of {data.managers.length}{" "}
          managers vote Yes, and fails at {data.needed} No votes. Otherwise voting closes after {data.voteDays} days
          and the side with more votes wins (ties fail).
        </p>

        <div style={card}>
          {me ? (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div>
                Signed in as <b>{me.name}</b>
              </div>
              <button onClick={logout} style={smallBtn}>Sign out</button>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <select value={name} onChange={(e) => setName(e.target.value)} style={input}>
                <option value="">Pick your name...</option>
                {data.managers.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <input
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="4-digit PIN"
                inputMode="numeric"
                type="password"
                style={{ ...input, width: 120 }}
              />
              <button onClick={login} disabled={busy} style={goBtn}>Sign in</button>
              <span style={{ color: "#94a3b8", fontSize: 12 }}>Same PIN as the sportsbook.</span>
            </div>
          )}
          {msg && <div style={{ marginTop: 8 }}>{msg}</div>}
        </div>

        {me && (
          <>
            <h2 style={h2}>📝 Propose a Rule Change</h2>
            <div style={card}>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title (e.g. Switch to full PPR scoring)"
                maxLength={120}
                style={{ ...input, width: "100%", boxSizing: "border-box" }}
              />
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Explain the change and why. When would it start?"
                maxLength={1500}
                rows={4}
                style={{ ...input, width: "100%", boxSizing: "border-box", marginTop: 8, resize: "vertical", fontFamily: "inherit" }}
              />
              <button
                onClick={propose}
                disabled={busy || title.trim().length < 3}
                style={{ ...goBtn, marginTop: 8, opacity: busy || title.trim().length < 3 ? 0.5 : 1 }}
              >
                Submit Proposal
              </button>
            </div>
          </>
        )}

        <h2 style={h2}>🗳️ Open Votes ({open.length})</h2>
        {open.length === 0 ? <div style={card}>No open proposals. Got an idea? Propose it above.</div> : open.map(ProposalCard)}

        <h2 style={h2}>📜 Rule Change History</h2>
        {closed.length === 0 ? <div style={card}>No decided proposals yet.</div> : closed.map(ProposalCard)}
      </main>
    </>
  );
}