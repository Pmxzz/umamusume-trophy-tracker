import { useMemo, useState } from "react";
import type { Plan } from "../lib/planner";
import { assertFeasible, pigeonhole, solveCover, solveForUma } from "../lib/planner";
import type { TargetGrade, Trophy, Uma } from "../lib/types";
import { DISTANCE_LABEL, MONTHS, SURFACE_LABEL, YEAR_LABEL, halfLabel } from "../lib/format";
import { chooseStyle, reportCareer } from "../lib/sparks";
import { UmaPicker } from "./UmaFace";

type Solved = {
  umaId: string;
  target: TargetGrade;
  proof: string;
  minimumRuns: number;
  blind: Plan;
  optimized: Plan;
};

export function PlannerPanel({
  umas,
  trophies,
  selectedId,
  onSelect,
  target,
}: {
  umas: Uma[];
  trophies: Trophy[];
  selectedId: string;
  onSelect: (id: string) => void;
  target: TargetGrade;
}) {
  const uma = umas.find((item) => item.id === selectedId) ?? umas[0];
  const hole = useMemo(() => pigeonhole(trophies), [trophies]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"idle" | "solving" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [solved, setSolved] = useState<Solved | null>(null);

  const matches = umas.filter((item) => {
    const q = query.trim().toLowerCase();
    return !q || `${item.name} ${item.outfit}`.toLowerCase().includes(q);
  });
  const stale = solved && (solved.umaId !== uma.id || solved.target !== target);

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
      assertFeasible(trophies, cover.plan);
      const optimized = await solveForUma(trophies, uma, target, cover.plan.runCount);
      assertFeasible(trophies, optimized);
      setSolved({
        umaId: uma.id,
        target,
        proof: cover.hole.proof,
        minimumRuns: cover.plan.runCount,
        blind: cover.plan,
        optimized,
      });
      setStatus("done");
    } catch (reason) {
      setStatus("error");
      setError(reason instanceof Error ? reason.message : "The solver failed.");
    }
  }

  const view = solved && !stale ? describe(solved, uma, trophies, target) : null;

  return (
    <section className="panel">
      <div className="toolbar">
        <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a trainee" aria-label="Find a trainee" />
        <UmaPicker label="Plan for" options={matches} selected={uma} onSelect={onSelect} />
        <button className="primary" onClick={compute} disabled={status === "solving"}>
          {status === "solving" ? "Solving…" : "Build minimum plan"}
        </button>
      </div>

      <p className="summary-line">Trophies and the career calendar are the Global graded set, including for Japan-only trainees.</p>
      <div className="callout">
        <strong>Lower bound before solving: {hole.bound} careers.</strong>
        <p>
          {hole.year[0].toUpperCase()}
          {hole.year.slice(1)} {halfLabel(hole.half)} {MONTHS[hole.month]} locks {hole.pureBound} graded races to one
          turn. The full slot check (classic-only, senior-only, and races that can move between those years) also
          comes out to {hole.combinedBound}. The solver looks for a schedule of that length. If it finds one, the
          length is optimal.
        </p>
      </div>

      {error && <p className="error">{error}</p>}
      {stale && status !== "solving" && (
        <p className="summary-line">The target or trainee changed. Build the plan again to match them.</p>
      )}

      {view && (
        <>
          <div className="stat-row">
            <article>
              <span>Global minimum, aptitudes ignored</span>
              <strong>{view.minimumRuns}</strong>
              <em>careers, proved optimal</em>
            </article>
            <article>
              <span>This outfit, same minimum</span>
              <strong>{view.optimizedRunCount}</strong>
              <em>careers, sparks grouped second</em>
            </article>
            <article>
              <span>Inspiration grades left</span>
              <strong>{view.optimizedBurden.inspire}</strong>
              <em>
                versus {view.blindBurden.inspire} in an aptitude-blind cover · {view.optimizedBurden.stars} stars vs{" "}
                {view.blindBurden.stars}
              </em>
            </article>
          </div>
          <p className="proof">{view.proof}</p>
          <p className="summary-line">
            Method: mixed-integer linear program solved with HiGHS. Career count is fixed at the pigeonhole lower
            bound; a feasible solution is therefore optimal. Among those schedules, a second model minimizes sparks
            that do not fit in six lineage slots, then inspiration grades, then stars. Running style used for the
            spark cost: {view.style.label} ({view.style.current} → {target}). Fan gates and fillies-only listings are
            not hard constraints.
          </p>
          <div className="career-list">
            {view.careers.map((career) => (
              <article key={career.career} className="career-card">
                <header>
                  <h3>Career {career.career + 1}</h3>
                  <span>
                    {career.races.length} races · {career.report.pack.slotsUsed} pink sparks ·{" "}
                    {career.report.pack.inspirationGrades} grades left to inspiration
                  </span>
                </header>
                {(["junior", "classic", "senior"] as const).map((year) => {
                  const races = career.races.filter((race) => race.year === year);
                  if (!races.length) return null;
                  return (
                    <div key={year} className="year-block">
                      <h4>{YEAR_LABEL[year]}</h4>
                      <ol>
                        {races.map((race) => (
                          <li key={race.trophy.id}>
                            <b className={`grade-${race.trophy.grade}`}>{race.trophy.grade}</b>
                            {halfLabel(race.trophy.half)} {MONTHS[race.trophy.month]} · {race.trophy.name}
                            <i>
                              {SURFACE_LABEL[race.trophy.surface]} {DISTANCE_LABEL[race.trophy.distanceCategory]}{" "}
                              {race.trophy.distance}m
                            </i>
                          </li>
                        ))}
                      </ol>
                    </div>
                  );
                })}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function describe(solved: Solved, uma: Uma, trophies: Trophy[], target: TargetGrade) {
  const byId = new Map(trophies.map((trophy) => [trophy.id, trophy]));
  const style = chooseStyle(uma, target);
  const toCareers = (plan: Plan) => {
    const map = new Map<number, { trophy: Trophy; year: Plan["races"][number]["year"] }[]>();
    for (const race of plan.races) {
      const list = map.get(race.career) ?? [];
      list.push({ trophy: byId.get(race.trophyId)!, year: race.year });
      map.set(race.career, list);
    }
    return [...map.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([career, races]) => {
        races.sort((a, b) => yearOrder(a.year) - yearOrder(b.year) || a.trophy.month - b.trophy.month || halfOrder(a.trophy.half, b.trophy.half));
        const report = reportCareer(
          uma,
          races.map((race) => race.trophy),
          career,
          target,
          0,
          style,
        );
        return { career, races, report };
      });
  };
  const optimized = toCareers(solved.optimized);
  const blind = toCareers(solved.blind);
  const burden = (careers: ReturnType<typeof toCareers>) => ({
    inspire: careers.reduce((sum, career) => sum + career.report.pack.inspirationGrades, 0),
    stars: careers.reduce((sum, career) => sum + career.report.pack.starsBrought, 0),
  });
  return {
    proof: solved.proof,
    minimumRuns: solved.minimumRuns,
    optimizedRunCount: solved.optimized.runCount,
    careers: optimized,
    style,
    optimizedBurden: burden(optimized),
    blindBurden: burden(blind),
  };
}

function yearOrder(year: string): number {
  return year === "junior" ? 0 : year === "classic" ? 1 : 2;
}
function halfOrder(a: string, b: string): number {
  return Number(a === "late") - Number(b === "late");
}
