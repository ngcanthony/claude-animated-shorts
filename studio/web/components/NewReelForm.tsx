"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PROMPT_MAX } from "@/lib/validate";

export default function NewReelForm() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reels", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (data.id) {
        router.push(`/reels/${data.id}`);
        return;
      }
      setError(data.error ?? "Something went wrong. Please try again.");
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="stack">
      <textarea
        className="big-input"
        rows={5}
        maxLength={PROMPT_MAX}
        placeholder="e.g. Why your squat stalls at parallel, and the one cue that fixes it. Friendly, 30 seconds."
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        disabled={busy}
      />
      <div className="row between">
        <span className="small muted">
          Claude writes the script, records the voice, makes the pictures and animation, and gives you a cover and
          caption. It usually takes a while; you can leave this page.
        </span>
        <button type="submit" className="btn primary" disabled={busy || !prompt.trim()}>
          {busy ? "Starting…" : "Make this reel"}
        </button>
      </div>
      {error ? <p className="notice error">{error}</p> : null}
    </form>
  );
}
