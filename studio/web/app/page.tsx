import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import NewReelForm from "@/components/NewReelForm";
import AutoRefresh from "@/components/AutoRefresh";
import { latestCoverUrl, listReels } from "@/lib/reels";
import { isAllowedEmail } from "@/lib/validate";
import { formatUsd, statusLabel, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

async function loadHome() {
  const reels = await listReels();
  const covers = await Promise.all(reels.map((r) => latestCoverUrl(r).catch(() => null)));
  return { reels, covers, now: Date.now() };
}

export default async function Home() {
  const session = await auth();
  if (!isAllowedEmail(session?.user?.email, process.env.ALLOWED_EMAILS)) redirect("/signin");

  const { reels, covers, now } = await loadHome();
  const anyActive = reels.some((r) => r.activeRunId);

  return (
    <>
      <section className="card">
        <h1 className="h-big">What should the next reel be about?</h1>
        <NewReelForm />
      </section>

      <section>
        <h2>Your reels</h2>
        {anyActive ? <AutoRefresh everyMs={10000} /> : null}
        {reels.length === 0 ? (
          <p className="muted">No reels yet. Describe your first one above.</p>
        ) : (
          <ul className="reel-list">
            {reels.map((r, i) => (
              <li key={r.id}>
                <Link href={`/reels/${r.id}`} className="reel-row">
                  <div className="thumb">
                    {covers[i] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
                      <img src={covers[i]!} alt="" loading="lazy" />
                    ) : (
                      <span className="thumb-empty">{r.activeRunId ? "…" : "No cover"}</span>
                    )}
                  </div>
                  <div className="reel-meta">
                    <div className="reel-title">{r.title || "Untitled reel"}</div>
                    <div className="small muted">
                      <span className={`badge ${r.status}`}>{statusLabel(r.status)}</span>
                      {r.activeRunId && r.phase ? <span> · {r.phase}</span> : null}
                      <span> · {r.versions.length} version{r.versions.length === 1 ? "" : "s"}</span>
                      <span> · {formatUsd(r.spentUsd)} of {formatUsd(r.capUsd)}</span>
                      <span> · {timeAgo(r.updatedAt, now)}</span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
