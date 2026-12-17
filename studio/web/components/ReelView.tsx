"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import CopyButton from "./CopyButton";
import type { Reel, ReelDetailResponse, ReelEvent, VersionMedia } from "@/lib/types";
import { EVENT_LABELS, clockTime, formatUsd, statusLabel } from "@/lib/format";
import { PROMPT_MAX, reviseBlocker } from "@/lib/validate";

const POLL_MS = 3000;
const MEDIA_REFRESH_MS = 45 * 60 * 1000; // signed URLs live 1 h

export default function ReelView({ id }: { id: string }) {
  const router = useRouter();
  const [reel, setReel] = useState<Reel | null>(null);
  const [events, setEvents] = useState<ReelEvent[]>([]);
  const [media, setMedia] = useState<Record<string, VersionMedia>>({});
  const [picked, setPicked] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pollKey, setPollKey] = useState(0);

  const lastTs = useRef(0);
  const mediaAt = useRef(0);

  const fetchOnce = useCallback(async (): Promise<Reel | null> => {
    // Page through events (500 per response) until caught up.
    for (let page = 0; page < 20; page++) {
      const res = await fetch(`/api/reels/${id}?after=${lastTs.current}`, { cache: "no-store" });
      if (res.status === 401) {
        router.replace(`/signin?callbackUrl=${encodeURIComponent(`/reels/${id}`)}`);
        return null;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      const data = (await res.json()) as ReelDetailResponse;
      setReel(data.reel);
      if (data.events.length) {
        lastTs.current = data.events[data.events.length - 1].ts;
        setEvents((prev) => [...prev, ...data.events]);
      }
      // Keep existing URLs so the player doesn't reload on every poll; refresh all before they expire.
      const now = Date.now();
      if (now - mediaAt.current > MEDIA_REFRESH_MS) {
        mediaAt.current = now;
        setMedia(data.media);
      } else {
        setMedia((prev) => ({ ...data.media, ...prev }));
      }
      if (data.events.length < 500) return data.reel;
    }
    return null;
  }, [id, router]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let extra = 1; // one more poll after the run ends, to catch the final events
    let wasActive = false; // keep retrying through network errors only while a run is in progress

    const tick = async () => {
      let r: Reel | null = null;
      try {
        r = await fetchOnce();
        setLoadError(null);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : String(e));
      }
      if (stopped) return;
      const active = !!r?.activeRunId;
      if (r) wasActive = active;
      if (active) extra = 1;
      if (active || (r && extra-- > 0) || (!r && wasActive)) timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [fetchOnce, pollKey]);

  if (!reel) {
    return loadError ? (
      <div className="card">
        <p className="notice error">{loadError}</p>
        <Link href="/">Back to all reels</Link>
      </div>
    ) : (
      <p className="muted">Loading…</p>
    );
  }

  const versions = reel.versions;
  const latest = versions.length ? versions[versions.length - 1].n : null;
  const shownN = picked ?? latest;
  const shown = versions.find((v) => v.n === shownN) ?? null;
  const m = shownN != null ? media[String(shownN)] : undefined;
  const lastRun = reel.runs[reel.runs.length - 1];
  const active = !!reel.activeRunId;
  const pct = reel.capUsd > 0 ? Math.min(100, (reel.spentUsd / reel.capUsd) * 100) : 100;

  return (
    <div className="stack-lg">
      <div>
        <Link href="/" className="small">
          ← All reels
        </Link>
        <h1>{reel.title || "Untitled reel"}</h1>
        <div className="row wrap gap">
          <span className={`badge ${reel.status}`}>{statusLabel(reel.status)}</span>
          {active && reel.phase ? <span className="muted">Now: {reel.phase}</span> : null}
        </div>
      </div>

      {loadError ? <p className="notice error">Couldn&apos;t refresh: {loadError}</p> : null}

      {lastRun?.status === "failed" && !active ? (
        <div className="notice error">
          <strong>The last {lastRun.kind === "create" ? "attempt" : "change request"} didn&apos;t finish.</strong>
          <div>{lastRun.error || "Something went wrong while making the reel."}</div>
          {reel.sessionId ? (
            <div className="small">You can ask for a change below and Claude will pick up where it stopped.</div>
          ) : null}
        </div>
      ) : null}

      <div className="grid">
        <section className="card">
          {shown && m?.video ? (
            <>
              <video key={m.video} className="player" src={m.video} controls playsInline preload="metadata" />
              {versions.length > 1 ? (
                <div className="row wrap gap picker">
                  <span className="small muted">Version:</span>
                  {versions.map((v) => (
                    <button
                      key={v.n}
                      type="button"
                      className={`chip ${v.n === shownN ? "on" : ""}`}
                      onClick={() => setPicked(v.n === latest ? null : v.n)}
                    >
                      v{v.n}
                      {v.n === latest ? " (latest)" : ""}
                    </button>
                  ))}
                </div>
              ) : null}
              {shown.notes ? <p className="small">{shown.notes}</p> : null}
              <div className="row wrap gap">
                {m.uploadVideoDownload ? (
                  <a className="btn primary" href={m.uploadVideoDownload}>
                    Download video for Instagram
                  </a>
                ) : null}
                {m.coverDownload ? (
                  <a className="btn" href={m.coverDownload}>
                    Download cover
                  </a>
                ) : null}
              </div>
            </>
          ) : (
            <div className="placeholder">
              {active ? "Your video will appear here when it's ready." : "No video yet."}
            </div>
          )}
        </section>

        <section className="card stack">
          <h2>Spend</h2>
          <div className="spend">
            <div className="spend-bar">
              <div className={`spend-fill ${pct >= 100 ? "full" : ""}`} style={{ width: `${pct}%` }} />
            </div>
            <div className="small">
              {formatUsd(reel.spentUsd)} of {formatUsd(reel.capUsd)}
            </div>
          </div>
          {m?.cover ? (
            <>
              <h2>Cover</h2>
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
              <img className="cover" src={m.cover} alt="Reel cover" />
            </>
          ) : null}
        </section>
      </div>

      <section className="card">
        <h2>Progress</h2>
        <ProgressLog events={events} active={active} />
      </section>

      <RevisionBox reel={reel} onStarted={() => setPollKey((k) => k + 1)} />

      {reel.caption ? (
        <section className="card stack">
          <div className="row between">
            <h2>Caption</h2>
            <CopyButton text={reel.caption} label="Copy caption" />
          </div>
          <pre className="text">{reel.caption}</pre>
        </section>
      ) : null}

      {reel.script ? (
        <section className="card stack">
          <h2>Script</h2>
          <pre className="text">{reel.script}</pre>
        </section>
      ) : null}

      <section className="card stack">
        <h2>History</h2>
        <ol className="history">
          {reel.runs.map((r) => (
            <li key={r.id}>
              <div className="small muted">
                {r.kind === "create" ? "First request" : "Change request"} · {new Date(r.createdAt).toLocaleString()}{" "}
                · <span className={`badge ${r.status}`}>{statusLabel(r.status)}</span>
                {r.costUsd != null ? ` · ${formatUsd(r.costUsd)}` : ""}
              </div>
              <div className="prompt">{r.prompt}</div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function ProgressLog({ events, active }: { events: ReelEvent[]; active: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useLayoutEffect(() => {
    const el = box.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [events.length]);

  if (!events.length) {
    return <p className="muted small">{active ? "Starting up… this can take a minute." : "No activity yet."}</p>;
  }
  return (
    <div
      ref={box}
      className="log"
      onScroll={(e) => {
        const el = e.currentTarget;
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      }}
    >
      {events.map((ev, i) => (
        <div key={`${ev.ts}-${i}`} className={`log-row t-${ev.type}`}>
          <span className="log-time">{clockTime(ev.ts)}</span>
          <span className={`log-tag t-${ev.type}`}>{EVENT_LABELS[ev.type] ?? ev.type}</span>
          <span className="log-text">{ev.text}</span>
        </div>
      ))}
      {active ? <div className="log-row muted small">Working…</div> : null}
    </div>
  );
}

function RevisionBox({ reel, onStarted }: { reel: Reel; onStarted: () => void }) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blocker = reviseBlocker(reel);
  const disabled = !!blocker || busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled || !prompt.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/reels/${reel.id}/revise`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = (await res.json().catch(() => ({}))) as { runId?: string; error?: string };
      if (!res.ok) setError(data.error ?? "Something went wrong. Please try again.");
      else {
        setPrompt("");
        if (data.error) setError(data.error);
      }
      onStarted();
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <section className="card stack">
      <h2>Ask for a change</h2>
      {blocker ? <p className="small muted">{blocker.reason}</p> : null}
      <form onSubmit={submit} className="stack">
        <textarea
          rows={3}
          maxLength={PROMPT_MAX}
          placeholder="e.g. Make the opening line punchier and use a warmer voice."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={disabled}
        />
        <div className="row between">
          <span className="small muted">Each change makes a new version. Older versions stay available.</span>
          <button type="submit" className="btn primary" disabled={disabled || !prompt.trim()}>
            {busy ? "Sending…" : "Send change request"}
          </button>
        </div>
      </form>
      {error ? <p className="notice error">{error}</p> : null}
    </section>
  );
}
