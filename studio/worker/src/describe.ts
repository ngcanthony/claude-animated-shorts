import path from "node:path";

const PHASE_RE = /^PHASE:\s*(.+?)\s*$/gm;

/** All `PHASE: <stage>` lines in a text block (§4.6). */
export function phasesIn(text: string): string[] {
  return [...text.matchAll(PHASE_RE)].map((m) => m[1].slice(0, 80));
}

/** The text without PHASE lines (they become phase events instead of say events). */
export function withoutPhases(text: string): string {
  return text.replace(PHASE_RE, "").replace(/\n{3,}/g, "\n\n").trim();
}

function short(s: unknown, n = 140): string {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  return t.length <= n ? t : t.slice(0, n - 1) + "…";
}

function rel(p: unknown, cwd: string): string {
  const s = String(p ?? "");
  if (!s) return "";
  const r = path.isAbsolute(s) ? path.relative(cwd, s) : s;
  return r.startsWith("..") ? s : r;
}

/** One line per tool call, e.g. "Bash: Render the full video", "Write: src/fooStory.ts", "Subagent: Fact-check". */
export function describeTool(name: string, input: Record<string, unknown> | undefined, cwd: string): string {
  const i = input ?? {};
  switch (name) {
    case "Bash":
      return `Bash: ${short(i.description || i.command)}`;
    case "Write":
    case "Edit":
    case "MultiEdit":
    case "Read":
    case "NotebookEdit":
      return `${name}: ${rel(i.file_path ?? i.notebook_path, cwd)}`;
    case "Task":
    case "Agent":
      return `Subagent: ${short(i.description || i.subagent_type || i.prompt)}`;
    case "Skill":
      return `Skill: ${short(i.skill ?? i.name)}`;
    case "Glob":
    case "Grep":
      return `${name}: ${short(i.pattern)}`;
    case "WebFetch":
      return `WebFetch: ${short(i.url)}`;
    case "WebSearch":
      return `WebSearch: ${short(i.query)}`;
    case "TodoWrite":
      return "Updated the to-do list";
    default:
      return short(name);
  }
}
