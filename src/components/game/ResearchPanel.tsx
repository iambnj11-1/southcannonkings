"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useToast } from "@/components/shared/useToast";
import { RESEARCH_PROJECTS, RESEARCH_TRACKS, findProject } from "@/server/catalog/research";
import { researchState, runningProject, type ResearchRow } from "@/server/engine/research-math";

function clock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

const duration = (minutes: number) => (minutes >= 60 ? `${minutes / 60} hr` : `${minutes} min`);

/** The Lab: start one project at a time, watch its timer, and see what each one will give you. */
export function ResearchPanel({ rows, level, cash }: { rows: ResearchRow[]; level: number; cash: number }) {
  const router = useRouter();
  const { toast, show } = useToast();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Until the browser's clock is known, treat the Lab as idle so the first paint matches the server.
  const clockNow = now ?? 0;
  const active = now === null ? null : runningProject(rows, clockNow);
  const activeProject = active ? findProject(active.key) : null;

  // When a timer runs out, refresh so the server's numbers (bonuses, archives) catch up.
  useEffect(() => {
    if (!active) return;
    const wait = Math.max(500, active.completesAt - Date.now() + 500);
    const timeout = window.setTimeout(() => router.refresh(), wait);
    return () => window.clearTimeout(timeout);
  }, [active, router]);

  async function start(key: string) {
    setBusy(true);
    const response = await fetch("/api/research", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project: key }) });
    const result = await response.json();
    show(result.ok ? `Started ${result.name}.` : result.reason);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  const finished = rows.filter((row) => row.completesAt <= clockNow).length;

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Research</h1>
        <p className="eyebrow">{finished} of {RESEARCH_PROJECTS.length} finished</p>
      </div>

      <article className="card accent">
        {activeProject && active ? (
          <>
            <p className="eyebrow">In progress</p>
            <h2>{activeProject.name}</h2>
            <div className="chips">
              <span><b>{clock(active.completesAt - clockNow)}</b> left</span>
              <span>{activeProject.effectText}</span>
            </div>
          </>
        ) : (
          <>
            <p className="eyebrow">No project running</p>
            <h2>The Lab is free</h2>
            <p>Pay for a project, wait out the timer, and its bonus is yours for good. One project at a time.</p>
          </>
        )}
      </article>

      {RESEARCH_TRACKS.map((track) => (
        <section key={track.key} className="research-track">
          <p className="eyebrow">{track.title} · {track.blurb}</p>
          {RESEARCH_PROJECTS.filter((project) => project.track === track.key).map((project) => {
            const state = researchState(project, rows, level, clockNow);
            return (
              <article key={project.key} className={state.kind === "locked" ? "row-card dim" : "row-card"}>
                <div>
                  <h3>{project.name}</h3>
                  <div className="chips">
                    <span><b>{project.effectText}</b></span>
                    <span>{duration(project.minutes)}</span>
                    {state.kind === "available" && <span>${project.cost.toLocaleString()}</span>}
                  </div>
                  <p>{project.blurb}</p>
                </div>
                {state.kind === "done" ? (
                  <button className="secondary-button compact" type="button" disabled>Finished</button>
                ) : state.kind === "running" ? (
                  <button className="secondary-button compact" type="button" disabled>Running</button>
                ) : state.kind === "locked" ? (
                  <button className="secondary-button compact" type="button" disabled>{state.reason}</button>
                ) : (
                  <button className="primary-button compact" type="button" disabled={busy || Boolean(active) || cash < project.cost} onClick={() => start(project.key)}>
                    {active ? "Lab busy" : `Start $${project.cost.toLocaleString()}`}
                  </button>
                )}
              </article>
            );
          })}
        </section>
      ))}

      <div className="card-row">
        <Link className="btn-link solid" href="/lab/archives">Research archives</Link>
        <Link className="btn-link" href="/workshop">Build facilities</Link>
      </div>
      {toast}
    </div>
  );
}
