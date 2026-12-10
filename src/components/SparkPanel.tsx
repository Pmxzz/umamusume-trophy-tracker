import { useMemo, useState } from "react";
import type { Plan } from "../lib/planner";
import { assertFeasible, remainingTrophies, solveCover, solveForUma } from "../lib/planner";
import type { Character } from "../lib/characters";
import { characterHaystack, trainingChoices } from "../lib/characters";
import type { Progress, TargetGrade, Trophy, Uma } from "../lib/types";
import { ASSUMPTIONS, chooseStyle, reportCareer, type CareerSparkReport } from "../lib/sparks";
import { GRADES } from "../lib/types";
import { UmaPicker } from "./UmaFace";

type Ready = {
  outfitId: string;
  target: TargetGrade;
  wonKey: string;
  plan: Plan;
  minimumRuns: number;
};

export function SparkPanel({
  characters,
  character,
  outfit,
  trophies,
  progress,
  onSelect,
  onOutfit,
  showJapan,
  target,
  onTarget,
  affinity,
  onAffinity,
}: {
  characters: Character[];
  character: Character;
  outfit: Uma;
  trophies: Trophy[];
  progress: Progress;
  onSelect: (id: string) => void;
  onOutfit: (id: string) => void;
  showJapan: boolean;
  target: TargetGrade;
  onTarget: (target: TargetGrade) => void;
  affinity: number;
  onAffinity: (value: number) => void;
}) {
  const won = progress[character.id] ?? {};
  const wonKey = useMemo(
    () => trophies.filter((trophy) => won[trophy.id]).map((trophy) => trophy.id).sort().join(","),
    [trophies, won],
  );
  const remaining = useMemo(() => remainingTrophies(trophies, won), [trophies, won]);
  const unlockedCount = trophies.length - remaining.length;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"idle" | "solving" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [ready, setReady] = useState<Ready | null>(null);
  const choices = trainingChoices(character, showJapan);
  const progressStale = Boolean(ready && ready.wonKey !== wonKey);
  const matches = characters.filter((item) => {
    const q = query.trim().toLowerCase();
    return !q || characterHaystack(item).includes(q);
  });

  async function compute() {
    if (remaining.length === 0) return;
    if (outfit.aptitudesKnown === false || !outfit.aptitudes) {
      setStatus("error");
      setError("This outfit has no published aptitudes, so a spark plan would be a guess. Trophy checkboxes still use the Global race list.");
      return;
    }
    setStatus("solving");
    setError("");
    await new Promise((resolve) => setTimeout(resolve, 40));
    try {
      const cover = await solveCover(remaining);
      const plan = await solveForUma(remaining, outfit, target, cover.plan.runCount);
      assertFeasible(remaining, plan);
      setReady({ outfitId: outfit.id, target, wonKey, plan, minimumRuns: cover.plan.runCount });
      setStatus("done");
    } catch (reason) {
      setStatus("error");
      setError(reason instanceof Error ? reason.message : "The solver failed.");
    }
  }

  const reports = useMemo(() => {
    if (!ready || ready.outfitId !== outfit.id || ready.target !== target || ready.wonKey !== wonKey) return null;
    const byId = new Map(trophies.map((trophy) => [trophy.id, trophy]));
    const style = chooseStyle(outfit, target);
    const groups = new Map<number, Trophy[]>();
    for (const race of ready.plan.races) {
      const list = groups.get(race.career) ?? [];
      list.push(byId.get(race.trophyId)!);
      groups.set(race.career, list);
    }
    const careers = [...groups.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([career, races]) => reportCareer(outfit, races, career, target, affinity, style));
    return { style, careers, minimumRuns: ready.minimumRuns };
  }, [ready, outfit, target, affinity, trophies, wonKey]);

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

  const aptitudeRows = reports ? breakdownRows(reports.careers) : [];

  return (
    <section className="panel sparks-panel">
      <div className="toolbar">
        <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a character" aria-label="Find a character" />
        <UmaPicker label="Trainee" options={matches} selected={character} onSelect={onSelect} />
        {choices.length > 1 && (
          <label className="field">
            Training as
            <select value={outfit.id} onChange={(event) => onOutfit(event.target.value)} aria-label="Training outfit">
              {choices.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.region === "jp" ? `${item.outfit} · JP` : item.outfit}
                </option>
              ))}
            </select>
          </label>
        )}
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
        <button className="primary" onClick={compute} disabled={status === "solving" || remaining.length === 0}>
          {status === "solving" ? "Solving…" : remaining.length === 0 ? "Nothing left" : "Calculate sparks"}
        </button>
      </div>

      <p className="summary-line">
        {unlockedCount} of {trophies.length} already unlocked, {remaining.length} remaining. Spark plans use only the
        locked races and {choices.length > 1 ? `${outfit.outfit} aptitudes` : `the original outfit (${character.base.outfit})`}.
      </p>
      {remaining.length === 0 && (
        <div className="callout">
          <strong>Every graded trophy is already unlocked for {character.name}.</strong>
          <p>There is no remaining career to pack sparks for.</p>
        </div>
      )}
      {progressStale && status !== "solving" && remaining.length > 0 && (
        <p className="summary-line">Progress changed. Calculate sparks again so the plan uses only the remaining races.</p>
      )}
      {error && <p className="error">{error}</p>}

      <details className="assumptions">
        <summary>How the spark numbers are calculated</summary>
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
      </details>

      {reports && totals && (
        <>
          <div className="stat-row">
            <article>
              <span>Pink sparks to bring</span>
              <strong>{totals.sparks}</strong>
              <em>across {reports.minimumRuns} minimum careers · {reports.style.label}</em>
            </article>
            <article>
              <span>Stars in those sparks</span>
              <strong>{totals.stars}</strong>
              <em>sum of the stars packed into the six lineage slots</em>
            </article>
            <article>
              <span>Grades still up to chance</span>
              <strong>{totals.inspire}</strong>
              <em>{totals.expected.toFixed(2)} expected inspiration procs</em>
            </article>
          </div>
          <div className="spark-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Aptitude</th>
                  <th>Now</th>
                  {reports.careers.map((career) => (
                    <th key={career.career}>C{career.career + 1}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {aptitudeRows.map((row) => (
                  <tr key={row.key}>
                    <td>{row.label}</td>
                    <td>{row.current}</td>
                    {row.cells.map((cell, index) => (
                      <td key={index}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="spark-grid">
            {reports.careers.map((career) => (
              <article key={career.career} className="career-card spark-mini">
                <header>
                  <h3>Career {career.career + 1}</h3>
                  <span>
                    {career.pack.slotsUsed}/6 · {career.pack.starsBrought}★ · {career.pack.inspirationGrades} left
                  </span>
                </header>
                <p className="spark-line">
                  {career.pack.sparks.length
                    ? career.pack.sparks.map((spark) => `${spark.label} ${spark.stars}★`).join(" · ")
                    : "No pink sparks needed"}
                </p>
                {career.procs.map((proc) => (
                  <p key={proc.key} className="proc">
                    {proc.label}: {proc.needed} grade{proc.needed === 1 ? "" : "s"} left, {(proc.estimate.probability * 100).toFixed(0)}% chance
                  </p>
                ))}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function breakdownRows(careers: CareerSparkReport[]) {
  const order: string[] = [];
  const rows = new Map<string, { key: string; label: string; current: string; cells: string[] }>();
  careers.forEach((career, index) => {
    for (const need of career.pack.needs) {
      if (need.plan.gap <= 0 && need.starsBrought === 0) continue;
      let row = rows.get(need.key);
      if (!row) {
        row = { key: need.key, label: need.label, current: need.current, cells: careers.map(() => "—") };
        rows.set(need.key, row);
        order.push(need.key);
      }
      const afterIndex = Math.min(GRADES.indexOf(need.current) + need.gradesGained, GRADES.indexOf("S"));
      const stars = need.starsBrought > 0 ? `${need.starsBrought}★→${GRADES[afterIndex]}` : "—";
      row.cells[index] = need.inspireLeft > 0 ? `${stars} +${need.inspireLeft}` : stars;
    }
  });
  return order.map((key) => rows.get(key)!);
}
