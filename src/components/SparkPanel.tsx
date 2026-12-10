import { useMemo, useState } from "react";
import type { Plan } from "../lib/planner";
import { assertFeasible, solveCover, solveForUma } from "../lib/planner";
import type { TargetGrade, Trophy, Uma } from "../lib/types";
import { ASSUMPTIONS, chooseStyle, reportCareer, type CareerSparkReport } from "../lib/sparks";
import { GRADES } from "../lib/types";
import { UmaPicker } from "./UmaFace";

type Ready = {
  umaId: string;
  target: TargetGrade;
  plan: Plan;
  minimumRuns: number;
};

export function SparkPanel({
  umas,
  trophies,
  selectedId,
  onSelect,
  target,
  onTarget,
  affinity,
  onAffinity,
}: {
  umas: Uma[];
  trophies: Trophy[];
  selectedId: string;
  onSelect: (id: string) => void;
  target: TargetGrade;
  onTarget: (target: TargetGrade) => void;
  affinity: number;
  onAffinity: (value: number) => void;
}) {
  const uma = umas.find((item) => item.id === selectedId) ?? umas[0];
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"idle" | "solving" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [ready, setReady] = useState<Ready | null>(null);
  const matches = umas.filter((item) => {
    const q = query.trim().toLowerCase();
    return !q || `${item.name} ${item.outfit}`.toLowerCase().includes(q);
  });

  async function compute() {
    if (uma.aptitudesKnown === false || !uma.aptitudes) {
      setStatus("error");
      setError("This outfit has no published aptitudes, so a spark plan would be a guess. Trophy checkboxes still use the Global race list.");
      return;
    }
    setStatus("solving");
    setError("");
    await new Promise((resolve) => setTimeout(resolve, 40));
    try {
      const cover = await solveCover(trophies);
      const plan = await solveForUma(trophies, uma, target, cover.plan.runCount);
      assertFeasible(trophies, plan);
      setReady({ umaId: uma.id, target, plan, minimumRuns: cover.plan.runCount });
      setStatus("done");
    } catch (reason) {
      setStatus("error");
      setError(reason instanceof Error ? reason.message : "The solver failed.");
    }
  }

  const reports = useMemo(() => {
    if (!ready || ready.umaId !== uma.id || ready.target !== target) return null;
    const byId = new Map(trophies.map((trophy) => [trophy.id, trophy]));
    const style = chooseStyle(uma, target);
    const groups = new Map<number, Trophy[]>();
    for (const race of ready.plan.races) {
      const list = groups.get(race.career) ?? [];
      list.push(byId.get(race.trophyId)!);
      groups.set(race.career, list);
    }
    const careers = [...groups.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([career, races]) => reportCareer(uma, races, career, target, affinity, style));
    return { style, careers, minimumRuns: ready.minimumRuns };
  }, [ready, uma, target, affinity, trophies]);

  const totals = reports
    ? reports.careers.reduce(
        (sum, career) => {
          sum.stars += career.pack.starsBrought;
          sum.inspire += career.pack.inspirationGrades;
          sum.sparks += career.pack.slotsUsed;
          sum.expected += career.procs.reduce((inner, proc) => inner + proc.estimate.expected, 0);
          return sum;
        },
        { stars: 0, inspire: 0, sparks: 0, expected: 0 },
      )
    : null;

  return (
    <section className="panel">
      <div className="toolbar">
        <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a trainee" aria-label="Find a trainee" />
        <UmaPicker label="Trainee" options={matches} selected={uma} onSelect={onSelect} />
        <div className="chips" role="group" aria-label="Target aptitude">
          {(["A", "B"] as const).map((grade) => (
            <button key={grade} className={`chip ${target === grade ? "is-on" : ""}`} aria-pressed={target === grade} onClick={() => onTarget(grade)}>
              Target {grade}
            </button>
          ))}
        </div>
        <label className="field">
          Affinity
          <input
            type="number"
            min={0}
            max={300}
            value={affinity}
            onChange={(event) => onAffinity(Number(event.target.value))}
          />
        </label>
        <button className="primary" onClick={compute} disabled={status === "solving"}>
          {status === "solving" ? "Solving…" : "Calculate sparks"}
        </button>
      </div>

      <p className="summary-line">Spark plans use the Global trophy list. Japan-only trainees do not add Japan-only races.</p>
      {error && <p className="error">{error}</p>}

      <article className="assumptions">
        <h2>How the spark numbers are calculated</h2>
        {ASSUMPTIONS.map((item) => (
          <section key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </section>
        ))}
        <p className="summary-line">
          Grades run {GRADES.join(" < ")}. Affinity {affinity} multiplies parent proc rates by {(1 + affinity / 100).toFixed(2)} and
          grandparent rates by half of that, capped at 100% per roll.
        </p>
      </article>

      {reports && totals && (
        <>
          <div className="stat-row">
            <article>
              <span>Pink sparks to bring</span>
              <strong>{totals.sparks}</strong>
              <em>across {reports.minimumRuns} minimum careers</em>
            </article>
            <article>
              <span>Stars in those sparks</span>
              <strong>{totals.stars}</strong>
              <em>style raised: {reports.style.label}</em>
            </article>
            <article>
              <span>Grades still up to chance</span>
              <strong>{totals.inspire}</strong>
              <em>{totals.expected.toFixed(2)} expected inspiration procs</em>
            </article>
          </div>
          <div className="career-list">
            {reports.careers.map((career) => (
              <CareerCard key={career.career} career={career} target={target} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function CareerCard({ career, target }: { career: CareerSparkReport; target: TargetGrade }) {
  return (
    <article className="career-card">
      <header>
        <h3>Career {career.career + 1}</h3>
        <span>
          {career.pack.slotsUsed}/6 slots · {career.pack.starsBrought} stars · {career.pack.inspirationGrades} grades left
          {career.pack.fitsFullBudget ? " · full budget fits" : " · budget trimmed to six sparks"}
        </span>
      </header>
      <table>
        <thead>
          <tr>
            <th>Aptitude</th>
            <th>Now</th>
            <th>After sparks</th>
            <th>Stars</th>
            <th>Sparks</th>
            <th>Still short</th>
          </tr>
        </thead>
        <tbody>
          {career.pack.needs.map((need) => {
            const afterIndex = Math.min(GRADES.indexOf(need.current) + need.gradesGained, GRADES.indexOf("S"));
            return (
              <tr key={need.key}>
                <td>{need.label}</td>
                <td>{need.current}</td>
                <td>{GRADES[afterIndex]}</td>
                <td>{need.starsBrought}</td>
                <td>{need.split.length ? need.split.map((star) => `${star}★`).join(" + ") : "—"}</td>
                <td>{need.inspireLeft ? `${need.inspireLeft} to reach ${target}` : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {career.pack.sparks.length > 0 && (
        <ul className="lineage">
          {career.pack.sparks.map((spark, index) => (
            <li key={`${spark.aptitude}-${index}`}>
              {spark.role === "parent" ? "Parent" : "Grandparent"} · {spark.label} {spark.stars}★
            </li>
          ))}
        </ul>
      )}
      {career.procs.map((proc) => (
        <p key={proc.key} className="proc">
          {proc.label} still needs {proc.needed} inspiration grade{proc.needed === 1 ? "" : "s"}. Expected procs{" "}
          {proc.estimate.expected.toFixed(2)} across {proc.estimate.trials} rolls. Chance of enough procs:{" "}
          {(proc.estimate.probability * 100).toFixed(1)}%.
          {proc.estimate.probability < 0.5
            ? " That is unlikely in one career. Initial inheritance cannot cover more than four grades."
            : ""}
        </p>
      ))}
    </article>
  );
}
