import { useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { Character } from "../lib/characters";
import { characterHaystack } from "../lib/characters";
import type { Progress, RaceGrade, Surface, Distance, Trophy, Year } from "../lib/types";
import { byDispOrder } from "../lib/disp-order";
import { calendarRank, courseLabel, directionLabel, pct, trophyMatches, whenLabel } from "../lib/format";
import { countUnlocked } from "../lib/storage";
import { TrophyArt } from "./TrophyGlyph";
import { TrophySearch } from "./TrophySearch";
import { JapanServerBadge, UmaFace } from "./UmaFace";
import { Fold } from "./Fold";

type SortUma = "name" | "completion" | "remaining";
type SortTrophy = "room" | "calendar" | "grade" | "ingame" | "name";

const GRADES: RaceGrade[] = ["G1", "G2", "G3"];
const SURFACES: Surface[] = ["turf", "dirt"];
const DISTANCES: Distance[] = ["sprint", "mile", "medium", "long"];
const YEARS: Year[] = ["junior", "classic", "senior"];

function useTrackerMetrics() {
  const read = () => {
    const compact = typeof window !== "undefined" && window.innerWidth <= 700;
    return { compact, nameWidth: compact ? 132 : 292, headHeight: compact ? 112 : 156, colWidth: compact ? 44 : 52 };
  };
  const [metrics, setMetrics] = useState(read);
  useEffect(() => {
    const update = () => setMetrics(read());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return metrics;
}

export function Tracker({
  characters,
  trophies,
  progress,
  selectedId,
  onSelect,
  onToggle,
}: {
  characters: Character[];
  trophies: Trophy[];
  progress: Progress;
  selectedId: string;
  onSelect: (id: string) => void;
  onToggle: (characterId: string, trophyId: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { nameWidth, headHeight, colWidth } = useTrackerMetrics();
  const [query, setQuery] = useState("");
  const [trophyQuery, setTrophyQuery] = useState("");
  const [grades, setGrades] = useState<Set<RaceGrade>>(new Set());
  const [surfaces, setSurfaces] = useState<Set<Surface>>(new Set());
  const [distances, setDistances] = useState<Set<Distance>>(new Set());
  const [years, setYears] = useState<Set<Year>>(new Set());
  const [sortUma, setSortUma] = useState<SortUma>("name");
  const [sortTrophy, setSortTrophy] = useState<SortTrophy>("room");
  const [hideComplete, setHideComplete] = useState(false);
  const [selectedTrophy, setSelectedTrophy] = useState<string | null>(trophies[0]?.id ?? null);

  const filteredTrophies = useMemo(() => {
    const list = trophies.filter((trophy) => {
      if (grades.size && !grades.has(trophy.grade)) return false;
      if (surfaces.size && !surfaces.has(trophy.surface)) return false;
      if (distances.size && !distances.has(trophy.distanceCategory)) return false;
      if (years.size && !trophy.years.some((year) => years.has(year))) return false;
      if (!trophyMatches(trophy, trophyQuery)) return false;
      return true;
    });
    const gradeRank = { G1: 0, G2: 1, G3: 2 };
    list.sort((a, b) => {
      if (sortTrophy === "name") return a.name.localeCompare(b.name);
      if (sortTrophy === "grade") return gradeRank[a.grade] - gradeRank[b.grade] || a.roomOrder - b.roomOrder;
      if (sortTrophy === "calendar") return calendarRank(a) - calendarRank(b) || a.name.localeCompare(b.name);
      if (sortTrophy === "ingame") return gradeRank[a.grade] - gradeRank[b.grade] || byDispOrder(a, b);
      return a.roomOrder - b.roomOrder;
    });
    return list;
  }, [trophies, grades, surfaces, distances, years, sortTrophy, trophyQuery]);

  const scopedTrophyCount = useMemo(
    () =>
      trophies.filter((trophy) => {
        if (grades.size && !grades.has(trophy.grade)) return false;
        if (surfaces.size && !surfaces.has(trophy.surface)) return false;
        if (distances.size && !distances.has(trophy.distanceCategory)) return false;
        if (years.size && !trophy.years.some((year) => years.has(year))) return false;
        return true;
      }).length,
    [trophies, grades, surfaces, distances, years],
  );

  const filteredUmas = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = characters.filter((character) => {
      if (q && !characterHaystack(character).includes(q)) return false;
      if (hideComplete && countUnlocked(progress, character.id) >= filteredTrophies.length && filteredTrophies.length > 0) {
        const done = filteredTrophies.every((trophy) => progress[character.id]?.[trophy.id]);
        if (done) return false;
      }
      return true;
    });
    list.sort((a, b) => {
      if (sortUma !== "name") {
        const ac = countUnlocked(progress, a.id);
        const bc = countUnlocked(progress, b.id);
        const diff = sortUma === "completion" ? bc - ac : ac - bc;
        if (diff !== 0) return diff;
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [characters, query, hideComplete, progress, filteredTrophies, sortUma]);

  const rowVirtualizer = useVirtualizer({
    count: filteredUmas.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 48,
    overscan: 8,
  });
  const colVirtualizer = useVirtualizer({
    horizontal: true,
    count: filteredTrophies.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => colWidth,
    overscan: 8,
  });
  useEffect(() => {
    colVirtualizer.measure();
  }, [colWidth, colVirtualizer]);

  const visibleTrophyId = filteredTrophies.some((trophy) => trophy.id === selectedTrophy)
    ? selectedTrophy
    : (filteredTrophies[0]?.id ?? null);
  const detail = trophies.find((trophy) => trophy.id === visibleTrophyId) ?? null;
  const visibleDone = filteredUmas.reduce(
    (sum, uma) => sum + filteredTrophies.filter((trophy) => progress[uma.id]?.[trophy.id]).length,
    0,
  );
  const visibleTotal = filteredUmas.length * filteredTrophies.length;

  function toggleSet<T>(set: Set<T>, value: T, update: (next: Set<T>) => void) {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    update(next);
  }

  return (
    <section className="panel">
      <Fold className="filter-fold" summary="Tracker filters">
      <div className="toolbar">
        <input
          className="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search character"
          aria-label="Search trainees"
        />
        <TrophySearch
          value={trophyQuery}
          onChange={setTrophyQuery}
          matched={filteredTrophies.length}
          total={scopedTrophyCount}
        />
        <div className="chips" role="group" aria-label="Grade">
          {GRADES.map((grade) => (
            <button
              key={grade}
              className={`chip grade-${grade} ${grades.has(grade) ? "is-on" : ""}`}
              onClick={() => toggleSet(grades, grade, setGrades)}
              aria-pressed={grades.has(grade)}
            >
              {grade}
            </button>
          ))}
        </div>
        <div className="chips" role="group" aria-label="Surface">
          {SURFACES.map((surface) => (
            <button
              key={surface}
              className={`chip ${surfaces.has(surface) ? "is-on" : ""}`}
              onClick={() => toggleSet(surfaces, surface, setSurfaces)}
              aria-pressed={surfaces.has(surface)}
            >
              {surface}
            </button>
          ))}
        </div>
        <div className="chips" role="group" aria-label="Distance">
          {DISTANCES.map((distance) => (
            <button
              key={distance}
              className={`chip ${distances.has(distance) ? "is-on" : ""}`}
              onClick={() => toggleSet(distances, distance, setDistances)}
              aria-pressed={distances.has(distance)}
            >
              {distance}
            </button>
          ))}
        </div>
        <div className="chips" role="group" aria-label="Career year">
          {YEARS.map((year) => (
            <button
              key={year}
              className={`chip ${years.has(year) ? "is-on" : ""}`}
              onClick={() => toggleSet(years, year, setYears)}
              aria-pressed={years.has(year)}
            >
              {year}
            </button>
          ))}
        </div>
        <label className="field">
          Trainees
          <select value={sortUma} onChange={(event) => setSortUma(event.target.value as SortUma)}>
            <option value="name">Name</option>
            <option value="completion">Most complete</option>
            <option value="remaining">Least complete</option>
          </select>
        </label>
        <label className="field">
          Trophies
          <select value={sortTrophy} onChange={(event) => setSortTrophy(event.target.value as SortTrophy)}>
            <option value="room">Trophy room</option>
            <option value="ingame">In-game</option>
            <option value="calendar">Calendar</option>
            <option value="grade">Grade</option>
            <option value="name">Name</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={hideComplete} onChange={(event) => setHideComplete(event.target.checked)} />
          Hide complete rows
        </label>
      </div>
      </Fold>

      <p className="summary-line">
        Showing {filteredUmas.length} trainees × {filteredTrophies.length} trophies · {visibleDone.toLocaleString()} unlocked ·{" "}
        {pct(visibleDone, visibleTotal)} of this view
      </p>

      {detail && (
        <div className="detail-strip">
            <TrophyArt id={detail.id} grade={detail.grade} locked={false} variant="detail" />
          <div>
            <strong>
              {detail.grade} · {detail.name}
            </strong>
            <span>
              {detail.track} · {directionLabel(detail.direction)} · {courseLabel(detail.course)} · {detail.surface} ·{" "}
              {detail.distanceCategory} {detail.distance}m · {whenLabel(detail)}
              {detail.fillyOnly ? " · fillies-only listing" : ""} · {detail.fansToEnter.toLocaleString()} fans to enter
            </span>
          </div>
        </div>
      )}

      <div
        className="grid-scroll"
        ref={scrollRef}
        style={{
          ["--tracker-name" as string]: `${nameWidth}px`,
          ["--tracker-head" as string]: `${headHeight}px`,
        }}
      >
        <div
          className="grid-canvas"
          style={{
            width: nameWidth + colVirtualizer.getTotalSize(),
            height: headHeight + rowVirtualizer.getTotalSize(),
          }}
        >
          <div className="grid-head">
            <div className="corner">Trainee</div>
            <div className="head-cols" style={{ width: colVirtualizer.getTotalSize() }}>
              {colVirtualizer.getVirtualItems().map((col) => {
                const trophy = filteredTrophies[col.index];
                return (
                  <button
                    key={trophy.id}
                    className={`col-head grade-${trophy.grade} ${visibleTrophyId === trophy.id ? "is-selected" : ""}`}
                    style={{ transform: `translateX(${col.start}px)`, width: col.size }}
                    onClick={() => setSelectedTrophy(trophy.id)}
                    title={trophy.name}
                  >
                    <span>{trophy.short}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid-body" style={{ height: rowVirtualizer.getTotalSize() }}>
            {rowVirtualizer.getVirtualItems().map((row) => {
              const character = filteredUmas[row.index];
              const done = filteredTrophies.filter((trophy) => progress[character.id]?.[trophy.id]).length;
              return (
                <div key={character.id} className="grid-row" style={{ transform: `translateY(${row.start}px)`, height: row.size }}>
                  <button
                    className={`row-name ${selectedId === character.id ? "is-selected" : ""}`}
                    onClick={() => onSelect(character.id)}
                  >
                    <UmaFace id={character.base.id} name={character.name} />
                    <span className="row-copy">
                      <span className="row-title">
                        {character.name}
                        <JapanServerBadge character={character} />
                      </span>
                      <span className="row-sub">
                        {done}/{filteredTrophies.length} · {pct(done, filteredTrophies.length)}
                      </span>
                    </span>
                  </button>
                  <div className="row-cells" style={{ width: colVirtualizer.getTotalSize() }}>
                    {colVirtualizer.getVirtualItems().map((col) => {
                      const trophy = filteredTrophies[col.index];
                      const on = Boolean(progress[character.id]?.[trophy.id]);
                      return (
                        <button
                          key={trophy.id}
                          className={`cell ${on ? "is-open" : "is-locked"} grade-${trophy.grade}`}
                          style={{ transform: `translateX(${col.start}px)`, width: col.size }}
                          aria-pressed={on}
                          aria-label={`${character.name} ${trophy.name} ${on ? "unlocked" : "locked"}`}
                          onClick={() => onToggle(character.id, trophy.id)}
                        >
                          <TrophyArt id={trophy.id} grade={trophy.grade} locked={!on} variant="grid" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
