#!/usr/bin/env python3
"""Opt-in spend ledger shared by the billable tools (imagegen.py, gemini_tts.py, tts.py, veo.py).

Off unless env SPEND_LEDGER is set: then charge() returns at once and nothing is written (local use is unchanged).
When set, every billable request first adds its (deliberately high) dollar estimate to the JSON ledger at
$SPEND_LEDGER, {"total_usd_est": float, "items": [{"tool", "what", "usd_est", "ts"}]}, under an exclusive fcntl
lock on <ledger>.lock, so parallel tools share one total. A request that would take the total over $SPEND_CAP is
refused: "refused: spend cap ..." on stderr and exit code 3, before anything is sent. Estimates are charged before
the request and never refunded. Ledgers written by veo.py's own --ledger (a "clips" list) are read too.
"""
import datetime, fcntl, json, os, sys, tempfile


def _load(path):
    if not os.path.exists(path) or os.path.getsize(path) == 0:
        return {"total_usd_est": 0.0, "items": []}
    with open(path) as f:
        led = json.load(f)
    led.setdefault("total_usd_est", 0.0)
    led.setdefault("items", [])
    return led


def charge(tool, what, usd):
    """Add usd to the shared ledger, or exit 3 if that would pass SPEND_CAP. No-op when SPEND_LEDGER is unset."""
    path = os.environ.get("SPEND_LEDGER")
    if not path:
        return
    usd = float(usd)
    d = os.path.dirname(os.path.abspath(path))
    os.makedirs(d, exist_ok=True)
    with open(path + ".lock", "a") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)
        try:
            cap_s = os.environ.get("SPEND_CAP")
            try:
                cap = float(cap_s)
            except (TypeError, ValueError):
                print(f"refused: spend cap (SPEND_LEDGER is set but SPEND_CAP={cap_s!r} is not a number) for {tool} {what}",
                      file=sys.stderr)
                sys.exit(3)
            led = _load(path)
            total = float(led["total_usd_est"])
            if total + usd > cap + 1e-9:
                print(f"refused: spend cap (${total:.2f} spent + ${usd:.2f} > ${cap:.2f} cap) for {tool} {what}",
                      file=sys.stderr)
                sys.exit(3)
            led["items"].append({"tool": tool, "what": what, "usd_est": round(usd, 4),
                                 "ts": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")})
            led["total_usd_est"] = round(total + usd, 4)
            fd, tmp = tempfile.mkstemp(dir=d, prefix=".spend-", suffix=".json")
            try:
                with os.fdopen(fd, "w") as f:
                    json.dump(led, f, indent=1)
                    f.flush()
                    os.fsync(f.fileno())
                os.replace(tmp, path)
            except BaseException:
                if os.path.exists(tmp):
                    os.unlink(tmp)
                raise
        finally:
            fcntl.flock(lk, fcntl.LOCK_UN)
