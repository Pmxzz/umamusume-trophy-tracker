import { useMemo, useState } from "react";
import type { Plan, SolveEngine } from "../lib/planner";
import { assertFeasible, pigeonhole, remainingTrophies, solveCover, solveForUma } from "../lib/planner";
import type { Character } from "../lib/characters";
import { characterHaystack, trainingChoices } from "../lib/characters";
import type { Progress, TargetGrade, Trophy, Uma } from "../lib/types";
import { DISTANCE_LABEL, MONTHS, SURFACE_LABEL, YEAR_LABEL, halfLabel } from "../lib/format";
import { chooseStyle, reportCareer } from "../lib/sparks";
import { outfitOptionLabel, UmaPicker } from "./UmaFace";
import { CareerCalendar } from "./CareerCalendar";

type Solved = {
  outfitId: string;
  target: TargetGrade;
  wonKey: string;
  proof: string;
  minimumRuns: number;
  blind: Plan;
  optimized: Plan;
  engine: SolveEngine;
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
  hideWon,
  onHideWon,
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
  hideWon: boolean;
  onHideWon: (value: boolean) => void;
}) {
  const won = progress[character.id] ?? {};
  const wonKey = useMemo(
    () => trophies.filter((trophy) => won[trophy.id]).map((trophy) => trophy.id).sort().join(","),
    [trophies, won],
  );
  const remaining = useMemo(() => remainingTrophies(trophies, won), [trophies, won]);
  const unlockedCount = trophies.length - remaining.length;
  const hole = useMemo(() => pigeonhole(remaining), [remaining]);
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
  const progressStale = Boolean(solved && solved.wonKey !== wonKey);
  const stale = Boolean(solved && (solved.outfitId !== outfit.id || solved.target !== target || progressStale));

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
      assertFeasible(remaining, cover.plan);
      const optimized = await solveForUma(remaining, outfit, target, cover.plan.runCount);
      assertFeasible(remaining, optimized);
      setSolved({
        outfitId: outfit.id,
        target,
        wonKey,
        proof: cover.hole.proof,
        minimumRuns: cover.plan.runCount,
        blind: cover.plan,
        optimized,
        engine: cover.engine,
      });
      setStatus("done");
    } catch (reason) {
      setStatus("error");
      setError(reason instanceof Error ? reason.message : "The solver failed.");
    }
  }

  const described = solved && !stale ? describe(solved, outfit, remaining, target) : null;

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
                  {outfitOptionLabel(item, character)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="check">
          <input type="checkbox" checked={hideWon} onChange={(event) => onHideWon(event.target.checked)} />
          Hide won trophies
        </label>
        <button className="primary" onClick={compute} disabled={status === "solving" || remaining.length === 0}>
          {status === "solving" ? "Solving…" : remaining.length === 0 ? "Nothing left" : "Build minimum plan"}
        </button>
      </div>

      <p className="summary-line">
        {unlockedCount} of {trophies.length} already unlocked, {remaining.length} remaining. Aptitudes follow{" "}
        {choices.length > 1 ? outfit.outfit : `the original outfit, ${character.base.outfit}`}. Won races are not
        scheduled.
      </p>
      {remaining.length === 0 ? (
        <div className="callout">
          <strong>Every graded trophy is already unlocked for {character.name}.</strong>
          <p>Nothing left to schedule. The number of careers still required is 0.</p>
        </div>
      ) : (
        <div className="callout">
          <strong>Lower bound for the {remaining.length} locked trophies: {hole.bound} {hole.bound === 1 ? "career" : "careers"}.</strong>
          <p>
            {hole.proof} Already-won races are left out, so the bound can be lower than the six careers needed for a
            full room. A feasible schedule of that length is optimal.
          </p>
        </div>
      )}

      {error && <p className="error">{error}</p>}
      {progressStale && status !== "solving" && remaining.length > 0 && (
        <p className="summary-line">Progress changed. Build the plan again so it covers only the remaining trophies.</p>
      )}
      {stale && !progressStale && status !== "solving" && (
        <p className="summary-line">The trainee or outfit changed. Build the plan again to match them.</p>
      )}

      {described && (
        <>
          <div className="stat-row">
            <article>
              <span>Minimum for the races still locked</span>
              <strong>{described.minimumRuns}</strong>
              <em>{solved?.engine === "greedy" ? "careers, feasible schedule" : "careers, proved optimal"}</em>
            </article>
            <article>
              <span>This trainee, same minimum</span>
              <strong>{described.optimizedRunCount}</strong>
              <em>{solved?.engine === "greedy" ? "careers on the same schedule" : "careers, sparks grouped second"}</em>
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
            {solved?.engine === "greedy"
              ? `Method: feasible schedule packed without the WebAssembly solver. Career count is ${described.minimumRuns === hole.bound ? "at the lower bound" : "above the lower bound"}. Running style: ${described.style.label} (${described.style.current} → ${target}).`
              : `Method: mixed-integer program solved with HiGHS. Career count is fixed at the lower bound, so a feasible schedule is optimal. A second model groups sparks. Running style: ${described.style.label} (${described.style.current} → ${target}).`}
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
            <CareerCalendar
              careers={described.careers}
              trophies={trophies}
              progress={progress}
              characterId={character.id}
              won={trophies.filter((trophy) => won[trophy.id])}
              hideWon={hideWon}
            />
          ) : (
            <div className="career-list">
              {described.careers.map((career) => {
                const visibleRaces = hideWon ? career.races.filter((race) => !won[race.trophy.id]) : career.races;
                return (
                <article key={career.career} className="career-card">
                  <header>
                    <h3>Career {career.career + 1}</h3>
                    <span>
                      {visibleRaces.length} races · {career.report.pack.slotsUsed} pink sparks ·{" "}
                      {career.report.pack.inspirationGrades} grades left to inspiration
                    </span>
                  </header>
                  <div className="year-columns">
                    {(["junior", "classic", "senior"] as const).map((year) => {
                      const races = visibleRaces.filter((race) => race.year === year);
                      if (!races.length) return null;
                      return (
                        <div key={year} className="year-block">
                          <h4>{YEAR_LABEL[year]}</h4>
                          <ol>
                            {races.map((race) => (
                              <li key={race.trophy.id}>
                                <span className="race-title">
                                  <b className={`grade-${race.trophy.grade}`}>{race.trophy.grade}</b>
                                  <span className="race-name">{race.trophy.name}</span>
                                  <span className="race-when">
                                    {halfLabel(race.trophy.half)} {MONTHS[race.trophy.month]}
                                  </span>
                                </span>
                                <span className="race-meta">
                                  {SURFACE_LABEL[race.trophy.surface]} {DISTANCE_LABEL[race.trophy.distanceCategory]} {race.trophy.distance}m · {race.trophy.track}
                                </span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      );
                    })}
                  </div>
                </article>
                );
              })}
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
