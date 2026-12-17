import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const pexec = promisify(execFile);

export async function sh(cmd: string, args: string[], opts: { cwd?: string } = {}) {
  try {
    return await pexec(cmd, args, { cwd: opts.cwd, maxBuffer: 64 * 1024 * 1024 });
  } catch (e) {
    const err = e as { stderr?: string; message: string };
    throw new Error(`${cmd} ${args.slice(0, 3).join(" ")} failed: ${(err.stderr || err.message).slice(-800)}`);
  }
}

export type Paths = {
  appRepo: string; // read-only baseline, /app/repo
  work: string; // /work
  repo: string; // /work/repo
  scratch: string; // /work/scratch
  out: string; // /work/out
  baseline: string; // /work/.baseline
  home: string; // $HOME
};

export function makePaths(appRoot: string, workRoot: string, home: string): Paths {
  return {
    appRepo: path.join(appRoot, "repo"),
    work: workRoot,
    repo: path.join(workRoot, "repo"),
    scratch: path.join(workRoot, "scratch"),
    out: path.join(workRoot, "out"),
    baseline: path.join(workRoot, ".baseline"),
    home,
  };
}

/** §4.2: cp -a /app/repo /work/repo, mkdir scratch/out, touch the baseline marker. */
export async function prepareWorkspace(p: Paths) {
  fs.mkdirSync(p.work, { recursive: true });
  if (fs.existsSync(p.repo)) fs.rmSync(p.repo, { recursive: true, force: true });
  await sh("cp", ["-a", p.appRepo, p.repo]);
  fs.mkdirSync(p.scratch, { recursive: true });
  fs.mkdirSync(p.out, { recursive: true });
  // Baseline: 2 s in the past, so every file written after this point (including files extracted from the saved
  // state, which are extracted with fresh mtimes) is strictly newer, while the copied repo keeps its build-time
  // mtimes and stays older.
  fs.writeFileSync(p.baseline, "");
  const t = new Date(Date.now() - 2000);
  fs.utimesSync(p.baseline, t, t);
}

/** Extract a .tar.gz with fresh mtimes (-m), so restored files count as changed for the next state save. */
export async function extractTar(tarPath: string, dest: string) {
  fs.mkdirSync(dest, { recursive: true });
  await sh("tar", ["-xzmf", tarPath, "-C", dest]);
}

/**
 * Install the repo skill for the session: /work/repo/.claude/skills/fitness-shorts/SKILL.md, a copy of the root
 * SKILL.md whose frontmatter `name` is set to `fitness-shorts` (the agent instructions refer to it by that name;
 * a skill's name must match its directory). Adds frontmatter when the root file has none.
 */
export function installSkill(repo: string) {
  const src = fs.readFileSync(path.join(repo, "SKILL.md"), "utf8");
  const dir = path.join(repo, ".claude", "skills", "fitness-shorts");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "SKILL.md"), withSkillFrontmatter(src));
}

export function withSkillFrontmatter(src: string): string {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(src);
  const defaultDescription =
    "Make a short animated gym-tip reel (portrait, Remotion) end to end: script, fact-check, narration, " +
    "pictures, animation, checks, render, mix, cover, upload copy and caption.";
  if (!fm) {
    return `---\nname: fitness-shorts\ndescription: ${defaultDescription}\n---\n\n${src}`;
  }
  let head = fm[1];
  head = /^name:.*$/m.test(head) ? head.replace(/^name:.*$/m, "name: fitness-shorts") : `name: fitness-shorts\n${head}`;
  if (!/^description:/m.test(head)) head += `\ndescription: ${defaultDescription}`;
  return `---\n${head}\n---\n${src.slice(fm[0].length)}`;
}

/** §4.3: the scripts read the Gemini key from ~/.config/gemini/api_key. */
export function writeGeminiKey(home: string, key: string | undefined) {
  if (!key) return false;
  const dir = path.join(home, ".config", "gemini");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const f = path.join(dir, "api_key");
  fs.writeFileSync(f, key.trim() + "\n", { mode: 0o600 });
  fs.chmodSync(f, 0o600);
  return true;
}

// ---------- state tars (§2, §4.7) ----------

const SKIP_DIRS = new Set(["node_modules", ".cache", ".git", "__pycache__"]);
/** Inside any `out/` directory of the repo only these are kept (the last render and its events file are what
 *  patch_render.py needs for a revision); stills, frames and other intermediates are dropped. */
const OUT_KEEP = /\.(mp4|json|wav)$/i;
const MAX_FILE_BYTES = 1024 * 1024 * 1024; // skip single files over 1 GiB

/** Files under `root` modified after `sinceMs`, as paths relative to `relTo`. */
export function changedFiles(root: string, sinceMs: number, relTo: string): string[] {
  const outFiles: string[] = [];
  const walk = (dir: string, inOut: boolean) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name)) continue;
        walk(full, inOut || e.name === "out");
      } else if (e.isFile() || e.isSymbolicLink()) {
        if (inOut && !OUT_KEEP.test(e.name)) continue;
        let st: fs.Stats;
        try {
          st = fs.lstatSync(full);
        } catch {
          continue;
        }
        if (st.mtimeMs > sinceMs && st.size <= MAX_FILE_BYTES) outFiles.push(path.relative(relTo, full));
      }
    }
  };
  walk(root, false);
  return outFiles.sort();
}

/** All files under `root` (no filters except node_modules/.cache), relative to `relTo`. */
export function allFiles(root: string, relTo: string): string[] {
  const res: string[] = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === "node_modules" || e.name === ".cache") continue;
        walk(full);
      } else if (e.isFile() || e.isSymbolicLink()) {
        if (fs.lstatSync(full).size <= MAX_FILE_BYTES) res.push(path.relative(relTo, full));
      }
    }
  };
  walk(root);
  return res.sort();
}

/** tar.gz of `files` (relative to `cwd`). Uses a NUL-separated list file so any name is safe. */
export async function createTar(cwd: string, files: string[], tarPath: string) {
  const list = tarPath + ".list";
  fs.writeFileSync(list, files.map((f) => f + "\0").join(""));
  try {
    await sh("tar", ["-czf", tarPath, "-C", cwd, "--null", "-T", list]);
  } finally {
    fs.rmSync(list, { force: true });
  }
}

/** The workspace state: changed repo files + /work/scratch + /work/out, paths relative to /work. */
export function workspaceStateFiles(p: Paths): string[] {
  const since = fs.statSync(p.baseline).mtimeMs;
  return [
    ...changedFiles(p.repo, since, p.work),
    ...allFiles(p.scratch, p.work),
    ...allFiles(p.out, p.work),
  ];
}
