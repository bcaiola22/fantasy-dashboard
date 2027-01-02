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

  const fixName = (s: string) => (s ?? "").replace(/\s+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());

  const ProposalCard = (p: Proposal) => {
    const votes = Object.entries(p.votes);
    const yes = votes.filter(([, v]) => v.vote === "yes");
    const no = votes.filter(([, v]) => v.vote === "no");
    const mine = me ? p.votes[me.slug]?.vote : undefined;
    const isOpen = p.status === "open";
    const color = p.status === "passed" ? "#22c55e" : p.status === "failed" ? "#ef4444" : "#facc15";
    const total = data.managers.length || 12;
    const notVoted = data.managers.filter((m) => !votes.some(([, v]) => v.name.toLowerCase() === m.toLowerCase()));
    const needPct = (data.needed / total) * 100;

    return (
      <div key={p.id} className="ru-panel ru-prop" style={{ "--c": color } as React.CSSProperties}>
        <div className="ru-prop-head">
          <div>
            <div className="ru-prop-title">{p.title}</div>
            <div className="ru-meta">
              Proposed by {fixName(p.author)} · {new Date(p.createdAt).toLocaleDateString()}
            </div>
          </div>
          <span className="ru-stamp">
            {p.status === "passed" ? "✅ Passed" : p.status === "failed" ? "❌ Failed" : "🗳️ Voting"}
          </span>
        </div>

        {p.details && <p className="ru-details">{p.details}</p>}

        <div className="ru-tally">
          <div className="ru-count" style={{ color: "#22c55e" }}>
            <div className="ru-led">{yes.length}</div>
            <div className="ru-lbl">Yes</div>
          </div>
          <div style={{ flex: 1 }}>
            <div className="ru-bar">
              <div style={{ width: `${(yes.length / total) * 100}%`, background: "#22c55e", boxShadow: "0 0 10px #22c55e" }} />
              <div style={{ flex: 1 }} />
              <div style={{ width: `${(no.length / total) * 100}%`, background: "#ef4444", boxShadow: "0 0 10px #ef4444" }} />
              <span className="ru-mark" style={{ left: `${needPct}%` }} />
              <span className="ru-mark" style={{ left: `${100 - needPct}%` }} />
            </div>
            <div className="ru-lbl" style={{ textAlign: "center", marginTop: 6 }}>
              {data.needed} needed to pass · {data.needed} to fail
            </div>
          </div>
          <div className="ru-count" style={{ color: "#ef4444" }}>
            <div className="ru-led">{no.length}</div>
            <div className="ru-lbl">No</div>
          </div>
        </div>

        {isOpen && (
          <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <button onClick={() => vote(p.id, "yes")} disabled={busy} className={`ru-vote yes${mine === "yes" ? " on" : ""}`}>
              ✅ Yes{mine === "yes" && " · Your Vote"}
            </button>
            <button onClick={() => vote(p.id, "no")} disabled={busy} className={`ru-vote no${mine === "no" ? " on" : ""}`}>
              ❌ No{mine === "no" && " · Your Vote"}
            </button>
          </div>
        )}

        <div className="ru-voters">
          {yes.length > 0 && (
            <div>
              <b style={{ color: "#22c55e" }}>YES</b>
              {yes.map(([k, v]) => <span key={k} className="ru-chip" style={{ borderColor: "#22c55e" }}>{fixName(v.name)}</span>)}
            </div>
          )}
          {no.length > 0 && (
            <div>
              <b style={{ color: "#ef4444" }}>NO</b>
              {no.map(([k, v]) => <span key={k} className="ru-chip" style={{ borderColor: "#ef4444" }}>{fixName(v.name)}</span>)}
            </div>
          )}
          {isOpen && notVoted.length > 0 && (
            <div>
              <b>WAITING ON</b>
              {notVoted.map((n) => <span key={n} className="ru-chip">{fixName(n)}</span>)}
            </div>
          )}
        </div>

        {admin && (
          <button onClick={() => remove(p.id)} className="ru-btn" style={{ marginTop: 12, borderColor: "#ef4444", color: "#ef4444" }}>
            🗑️ Delete (commissioner)
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <NavBar />
      <style>{`
        .ru { max-width: 1000px; margin: 0 auto; padding: 24px; }
        .ru-panel {
          background: radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg,#0b1220,#04070d);
          border: 1px solid rgba(250,204,21,0.3);
          border-radius: 14px;
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
          padding: 20px;
          margin-top: 14px;
        }
        .ru-prop { border-color: var(--c); border-left: 5px solid var(--c); }
        .ru-h2 { font-family: Oswald, sans-serif; font-size: 24px; letter-spacing: 1px; text-transform: uppercase; margin: 36px 0 0; }
        .ru-prop-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
        .ru-prop-title { font-family: Oswald, sans-serif; font-size: 22px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
        .ru-meta { font-size: 13px; color: #94a3b8; }
        .ru-stamp {
          border: 2px solid var(--c); color: var(--c); border-radius: 6px; padding: 4px 10px;
          font-family: Oswald, sans-serif; font-size: 13px; letter-spacing: 2px; text-transform: uppercase;
          transform: rotate(-3deg); white-space: nowrap; box-shadow: 0 0 12px color-mix(in srgb, var(--c) 40%, transparent);
        }
        .ru-details { white-space: pre-wrap; color: #e2e8f0; margin: 12px 0 0; font-size: 16px; }
        .ru-tally { display: flex; align-items: center; gap: 16px; margin-top: 16px; }
        .ru-count { text-align: center; min-width: 64px; background: #02050a; border: 1px solid #1e293b; border-radius: 10px; padding: 8px; }
        .ru-led { font-family: "DotGothic16", monospace; font-size: 34px; line-height: 1; text-shadow: 0 0 10px currentColor; }
        .ru-lbl { font-family: Oswald, sans-serif; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #64748b; }
        .ru-bar { position: relative; display: flex; height: 14px; border-radius: 7px; overflow: hidden; background: #1e293b; }
        .ru-mark { position: absolute; top: 0; bottom: 0; width: 2px; background: #facc15; box-shadow: 0 0 6px #facc15; }
        .ru-vote {
          flex: 1; padding: 12px; border-radius: 10px; cursor: pointer; color: white;
          font-family: Oswald, sans-serif; font-size: 16px; letter-spacing: 1px; text-transform: uppercase;
          background: #02050a; border: 1px solid #334155; transition: all 0.15s;
        }
        .ru-vote.yes:hover, .ru-vote.yes.on { border-color: #22c55e; background: rgba(34,197,94,0.15); box-shadow: 0 0 14px rgba(34,197,94,0.35); }
        .ru-vote.no:hover, .ru-vote.no.on { border-color: #ef4444; background: rgba(239,68,68,0.15); box-shadow: 0 0 14px rgba(239,68,68,0.35); }
        .ru-vote:disabled { opacity: 0.6; cursor: wait; }
        .ru-voters { margin-top: 14px; display: grid; gap: 8px; font-size: 13px; }
        .ru-voters b { font-family: Oswald, sans-serif; letter-spacing: 2px; font-size: 12px; color: #94a3b8; margin-right: 8px; }
        .ru-chip { display: inline-block; border: 1px solid #334155; border-radius: 999px; padding: 2px 10px; margin: 2px 4px 2px 0; color: #cbd5e1; }
        .ru-input {
          background: #02050a; color: white; border: 1px solid #334155; border-radius: 8px;
          padding: 10px 12px; font-size: 15px; font-family: inherit;
        }
        .ru-input:focus { outline: none; border-color: #facc15; box-shadow: 0 0 10px rgba(250,204,21,0.3); }
        .ru-go {
          background: linear-gradient(180deg,#facc15,#ca8a04); color: #0b1220; border: none; border-radius: 8px;
          padding: 10px 20px; cursor: pointer; font-family: Oswald, sans-serif; font-weight: 700;
          letter-spacing: 1px; text-transform: uppercase; box-shadow: 0 0 14px rgba(250,204,21,0.35);
        }
        .ru-go:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }
        .ru-btn {
          background: transparent; color: #facc15; border: 1px solid rgba(250,204,21,0.5); border-radius: 8px;
          padding: 6px 14px; cursor: pointer; font-family: Oswald, sans-serif; letter-spacing: 1px; text-transform: uppercase;
        }
        @media (max-width: 600px) { .ru-tally { gap: 8px; } .ru-count { min-width: 48px; } .ru-led { font-size: 26px; } }
      `}</style>

      <main className="ru">
        <h1 style={{ fontSize: 36, fontWeight: 700, margin: 0 }}>⚖️ Rules Committee</h1>
        <p style={{ color: "#94a3b8", marginTop: 4 }}>
          Propose a rule change and let the league decide. A proposal passes when {data.needed} of {data.managers.length}{" "}
          managers vote Yes, and fails at {data.needed} No votes. Voting stays open until one side gets there.
        </p>

        <div className="ru-panel">
          {me ? (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div>
                <span className="ru-lbl">Signed in as</span>
                <div style={{ fontFamily: "Oswald, sans-serif", fontSize: 20, textTransform: "uppercase", color: "#facc15" }}>
                  {fixName(me.name)}
                </div>
              </div>
              <button onClick={logout} className="ru-btn">Sign out</button>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <select value={name} onChange={(e) => setName(e.target.value)} className="ru-input">
                <option value="">Pick your name...</option>
                {data.managers.map((n) => (
                  <option key={n} value={n}>{fixName(n)}</option>
                ))}
              </select>
              <input
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="4-digit PIN"
                inputMode="numeric"
                type="password"
                className="ru-input"
                style={{ width: 130 }}
              />
              <button onClick={login} disabled={busy} className="ru-go">Sign in</button>
              <span style={{ color: "#94a3b8", fontSize: 13 }}>Same PIN as the sportsbook.</span>
            </div>
          )}
          {msg && <div style={{ marginTop: 10 }}>{msg}</div>}
        </div>

        {me && (
          <>
            <h2 className="ru-h2">📝 Propose a Rule Change</h2>
            <div className="ru-panel">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title (e.g. Switch to full PPR scoring)"
                maxLength={120}
                className="ru-input"
                style={{ width: "100%", boxSizing: "border-box" }}
              />
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Explain the change and why. When would it start?"
                maxLength={1500}
                rows={4}
                className="ru-input"
                style={{ width: "100%", boxSizing: "border-box", marginTop: 10, resize: "vertical" }}
              />
              <button onClick={propose} disabled={busy || title.trim().length < 3} className="ru-go" style={{ marginTop: 10 }}>
                Submit Proposal
              </button>
            </div>
          </>
        )}

        <h2 className="ru-h2">🗳️ Open Votes ({open.length})</h2>
        {open.length === 0 ? (
          <div className="ru-panel">No open proposals. Got an idea? Propose it above.</div>
        ) : (
          open.map(ProposalCard)
        )}

        <h2 className="ru-h2">📜 Rule Change History</h2>
        {closed.length === 0 ? <div className="ru-panel">No decided proposals yet.</div> : closed.map(ProposalCard)}
      </main>
    </>
  );
}