import { findProject, type ResearchEffect, type ResearchProject } from "@/server/catalog/research";

/** Pure and safe to import from the browser. */
export interface ResearchRow {
  key: string;
  startedAt: number;
  completesAt: number;
}

export type ResearchState =
  | { kind: "done" }
  | { kind: "running"; completesAt: number }
  | { kind: "available" }
  | { kind: "locked"; reason: string };

/** Where one project stands for this character right now. */
export function researchState(project: ResearchProject, rows: ResearchRow[], level: number, now: number): ResearchState {
  const row = rows.find((entry) => entry.key === project.key);
  if (row) return row.completesAt <= now ? { kind: "done" } : { kind: "running", completesAt: row.completesAt };
  if (level < project.minLevel) return { kind: "locked", reason: `Level ${project.minLevel}` };
  if (project.requires) {
    const needed = rows.find((entry) => entry.key === project.requires);
    if (!needed || needed.completesAt > now) return { kind: "locked", reason: `Needs ${findProject(project.requires)?.name ?? project.requires}` };
  }
  return { kind: "available" };
}

/** The project currently running, if any. Only one runs at a time. */
export const runningProject = (rows: ResearchRow[], now: number) => rows.find((row) => row.completesAt > now) ?? null;

/** Whether a project can be started, and why not. */
export function checkStart(input: { project?: ResearchProject; rows: ResearchRow[]; level: number; cash: number; now: number }) {
  const { project, rows, level, cash, now } = input;
  if (!project) return { ok: false as const, reason: "Unknown project." };
  const state = researchState(project, rows, level, now);
  if (state.kind === "done") return { ok: false as const, reason: `${project.name} is already finished.` };
  if (state.kind === "running") return { ok: false as const, reason: `${project.name} is already running.` };
  if (state.kind === "locked") return { ok: false as const, reason: `${project.name} needs ${state.reason}.` };
  const busy = runningProject(rows, now);
  if (busy) return { ok: false as const, reason: `The Lab is busy with ${findProject(busy.key)?.name ?? "another project"}.` };
  if (cash < project.cost) return { ok: false as const, reason: "Not enough cash." };
  return { ok: true as const, cost: project.cost };
}

/** Everything the finished projects add up to. */
export function researchBonuses(rows: ResearchRow[], now: number): Required<ResearchEffect> {
  const total: Required<ResearchEffect> = { attack: 0, defense: 0, jobSuccess: 0, heatReduction: 0, bustReduction: 0 };
  for (const row of rows) {
    if (row.completesAt > now) continue;
    const effect = findProject(row.key)?.effect;
    if (!effect) continue;
    for (const key of Object.keys(total) as (keyof ResearchEffect)[]) total[key] += effect[key] ?? 0;
  }
  return total;
}
