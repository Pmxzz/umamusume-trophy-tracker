import { useMemo, useState } from "react";
import type { Plan } from "../lib/planner";
import { assertFeasible, pigeonhole, solveCover, solveForUma } from "../lib/planner";
import type { Character } from "../lib/characters";
import { characterHaystack, trainingChoices } from "../lib/characters";
import type { Progress, TargetGrade, Trophy, Uma } from "../lib/types";
import { DISTANCE_LABEL, MONTHS, SURFACE_LABEL, YEAR_LABEL, halfLabel } from "../lib/format";
import { chooseStyle, reportCareer } from "../lib/sparks";
import { UmaPicker } from "./UmaFace";
import { CareerCalendar } from "./CareerCalendar";

type Solved = {
  outfitId: string;
  target: TargetGrade;
  proof: string;
  minimumRuns: number;
  blind: Plan;
  optimized: Plan;
};

export function PlannerPanel({
  characters,
  trophies,
  character,
  outfit,
  onSelect,
  onOutfit,
  showJapan,
  target,
  progress,
}: {
  characters: Character[];
  trophies: Trophy[];
  character: Character;
  outfit: Uma;
  onSelect: (id: string) => void;
  onOutfit: (id: string) => void;
  showJapan: boolean;
  target: TargetGrade;
  progress: Progress;
}) {
  const hole = useMemo(() => pigeonhole(trophies), [trophies]);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [status, setStatus] = useState<"idle" | "solving" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [solved, setSolved] = useState<Solved | null>(null);
  const choices = trainingChoices(character, showJapan);

  const matches = characters.filter((item) => {
    const q = query.trim().toLowerCase();
    return !q || characterHaystack(item).includes(q);
  });
  const stale = solved && (solved.outfitId !== outfit.id || solved.target !== target);

  async function compute() {
    if (outfit.aptitudesKnown === false || !outfit.aptitudes) {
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
      const optimized = await solveForUma(trophies, outfit, target, cover.plan.runCount);
      assertFeasible(trophies, optimized);
      setSolved({
        outfitId: outfit.id,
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

  const described = solved && !stale ? describe(solved, outfit, trophies, target) : null;

  return (
    <section className="panel">
      <div className="toolbar">
        <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a character" aria-label="Find a character" />
        <UmaPicker label="Plan for" options={matches} selected={character} onSelect={onSelect} />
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
        <button className="primary" onClick={compute} disabled={status === "solving"}>
          {status === "solving" ? "Solving…" : "Build minimum plan"}
        </button>
      </div>

      <p className="summary-line">
        Trophies are tracked per character, and the career calendar is the Global graded set. Aptitudes follow{" "}
        {choices.length > 1 ? outfit.outfit : `the original outfit, ${character.base.outfit}`}.
      </p>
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
        <p className="summary-line">The trainee or outfit changed. Build the plan again to match them.</p>
      )}

      {described && (
        <>
          <div className="stat-row">
            <article>
              <span>Global minimum, aptitudes ignored</span>
              <strong>{described.minimumRuns}</strong>
              <em>careers, proved optimal</em>
            </article>
            <article>
              <span>This trainee, same minimum</span>
              <strong>{described.optimizedRunCount}</strong>
              <em>careers, sparks grouped second</em>
            </article>
            <article>
              <span>Inspiration grades left</span>
              <strong>{described.optimizedBurden.inspire}</strong>
              <em>
                versus {described.blindBurden.inspire} in an aptitude-blind cover · {described.optimizedBurden.stars} stars vs{" "}
                {described.blindBurden.stars}
              </em>
            </article>
          </div>
          <p className="proof">{described.proof}</p>
          <p className="summary-line">
            Method: mixed-integer program solved with HiGHS. Career count is fixed at the lower bound, so a feasible
            schedule is optimal. A second model groups sparks. Running style: {described.style.label} ({described.style.current} → {target}).
          </p>
          <div className="chips" role="group" aria-label="Plan layout">
            <button className={`chip ${view === "calendar" ? "is-on" : ""}`} aria-pressed={view === "calendar"} onClick={() => setView("calendar")}>
              Calendar
            </button>
            <button className={`chip ${view === "list" ? "is-on" : ""}`} aria-pressed={view === "list"} onClick={() => setView("list")}>
              List
            </button>
          </div>
          {view === "calendar" ? (
            <CareerCalendar careers={described.careers} trophies={trophies} progress={progress} characterId={character.id} />
          ) : (
            <div className="career-list">
              {described.careers.map((career) => (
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
          )}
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
