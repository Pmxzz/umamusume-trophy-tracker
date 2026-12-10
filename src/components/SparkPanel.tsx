import { useMemo, useState } from "react";
import type { Plan } from "../lib/planner";
import { assertFeasible, remainingTrophies, solveCover, solveForUma } from "../lib/planner";
import type { Character } from "../lib/characters";
import { characterHaystack, trainingChoices } from "../lib/characters";
import type { Progress, Trophy, Uma } from "../lib/types";
import { ASSUMPTIONS, chooseStyle, reportCareer, type CareerSparkReport, type Legacy } from "../lib/sparks";
import { GRADES } from "../lib/types";
import { UmaPicker } from "./UmaFace";

type Ready = {
  outfitId: string;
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
      const plan = await solveForUma(remaining, outfit, "A", cover.plan.runCount);
      assertFeasible(remaining, plan);
      setReady({ outfitId: outfit.id, wonKey, plan, minimumRuns: cover.plan.runCount });
      setStatus("done");
    } catch (reason) {
      setStatus("error");
      setError(reason instanceof Error ? reason.message : "The solver failed.");
    }
  }

  const reports = useMemo(() => {
    if (!ready || ready.outfitId !== outfit.id || ready.wonKey !== wonKey) return null;
    const byId = new Map(trophies.map((trophy) => [trophy.id, trophy]));
    const styleA = chooseStyle(outfit, "A");
    const styleB = chooseStyle(outfit, "B");
    const groups = new Map<number, Trophy[]>();
    for (const race of ready.plan.races) {
      const list = groups.get(race.career) ?? [];
      list.push(byId.get(race.trophyId)!);
      groups.set(race.career, list);
    }
    const careers = [...groups.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([career, races]) => ({
        career,
        a: reportCareer(outfit, races, career, "A", affinity, styleA),
        b: reportCareer(outfit, races, career, "B", affinity, styleB),
      }));
    return { styleA, styleB, careers, minimumRuns: ready.minimumRuns };
  }, [ready, outfit, affinity, trophies, wonKey]);

  const totals = reports
    ? reports.careers.reduce(
        (sum, career) => {
          addSide(sum.a, career.a);
          addSide(sum.b, career.b);
          return sum;
        },
        { a: emptySide(), b: emptySide() },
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
        {unlockedCount} of {trophies.length} already unlocked, {remaining.length} remaining. Races are grouped to
        minimize sparks for an A-rank goal. The B-rank goal is scored on that same schedule. Each goal uses your 2
        legacies. Aptitudes follow{" "}
        {choices.length > 1 ? outfit.outfit : `the original outfit, ${character.base.outfit}`}.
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
              <span>Pink sparks across all careers · A rank | B rank</span>
              <strong>
                {totals.a.sparks} | {totals.b.sparks}
              </strong>
              <em>
                {reports.minimumRuns} careers · 6 per career · {reports.styleA.label} for A rank, {reports.styleB.label} for B rank
              </em>
            </article>
            <article>
              <span>Stars across all careers · A rank | B rank</span>
              <strong>
                {totals.a.stars} | {totals.b.stars}
              </strong>
              <em>each career at most 18★ · each legacy at most 9★</em>
            </article>
            <article>
              <span>Grades still up to chance · A rank | B rank</span>
              <strong>
                {totals.a.inspire} | {totals.b.inspire}
              </strong>
              <em>
                {totals.a.expected.toFixed(2)} | {totals.b.expected.toFixed(2)} expected procs
              </em>
            </article>
          </div>
          <div className="spark-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Aptitude</th>
                  <th>Now</th>
                  {reports.careers.map((career) => (
                    <th key={career.career}>
                      C{career.career + 1}
                      <br />
                      A rank | B rank
                    </th>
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
          <p className="spark-note">Two alternative goals — each uses your 2 legacies.</p>
          <div className="spark-grid">
            {reports.careers.map((career) => (
              <article key={career.career} className="career-card spark-mini">
                <header>
                  <h3>Career {career.career + 1}</h3>
                </header>
                <h4 className="spark-aim">
                  Aim for A rank — {career.a.pack.starsBrought}/18★
                  {career.a.pack.inspirationGrades > 0 ? ` · ${career.a.pack.inspirationGrades} left` : ""}
                </h4>
                {career.a.pack.legacies.map((legacy) => (
                  <p key={`a-${legacy.index}`} className="spark-line">
                    {legacyText(legacy)}
                  </p>
                ))}
                <h4 className="spark-aim">
                  Aim for B rank — {career.b.pack.starsBrought}/18★
                  {career.b.pack.inspirationGrades > 0 ? ` · ${career.b.pack.inspirationGrades} left` : ""}
                </h4>
                {career.b.pack.legacies.map((legacy) => (
                  <p key={`b-${legacy.index}`} className="spark-line">
                    {legacyText(legacy)}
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

function emptySide() {
  return { stars: 0, inspire: 0, sparks: 0, expected: 0 };
}

function addSide(sum: ReturnType<typeof emptySide>, career: CareerSparkReport) {
  sum.stars += career.pack.starsBrought;
  sum.inspire += career.pack.inspirationGrades;
  sum.sparks += career.pack.slotsUsed;
  sum.expected += career.procs.reduce((inner, proc) => inner + proc.estimate.expected, 0);
}

function legacyText(legacy: Legacy) {
  const slots = legacy.slots.map((slot) => {
    const tag = slot.role === "parent" ? "P" : "GP";
    return slot.spark ? `${slot.spark.label} ${slot.spark.stars}★ (${tag})` : `— (${tag})`;
  });
  return `Legacy ${legacy.index}: ${slots.join(" · ")} — ${legacy.stars}/9★`;
}

function needText(need: CareerSparkReport["pack"]["needs"][number] | undefined) {
  if (!need || (need.plan.gap <= 0 && need.starsBrought === 0)) return "—";
  const afterIndex = Math.min(GRADES.indexOf(need.current) + need.gradesGained, GRADES.indexOf("S"));
  const stars = need.starsBrought > 0 ? `${need.starsBrought}★→${GRADES[afterIndex]}` : "—";
  return need.inspireLeft > 0 ? `${stars}+${need.inspireLeft}` : stars;
}

function breakdownRows(careers: { a: CareerSparkReport; b: CareerSparkReport }[]) {
  const order: string[] = [];
  const rows = new Map<string, { key: string; label: string; current: string; cells: string[] }>();
  careers.forEach((career, index) => {
    const keys = new Set([...career.a.pack.needs, ...career.b.pack.needs].map((need) => need.key));
    for (const key of keys) {
      const a = career.a.pack.needs.find((need) => need.key === key);
      const b = career.b.pack.needs.find((need) => need.key === key);
      const sample = a ?? b;
      if (!sample) continue;
      const left = needText(a);
      const right = needText(b);
      if (left === "—" && right === "—") continue;
      let row = rows.get(key);
      if (!row) {
        row = { key, label: sample.label, current: sample.current, cells: careers.map(() => "— | —") };
        rows.set(key, row);
        order.push(key);
      }
      row.cells[index] = `${left} | ${right}`;
    }
  });
  return order.map((key) => rows.get(key)!);
}
