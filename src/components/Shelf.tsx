import { useEffect, useMemo, useRef, useState } from "react";
import type { Character } from "../lib/characters";
import { characterHaystack } from "../lib/characters";
import type { Distance, Progress, RaceGrade, ShelfDensity, ShelfSort, Surface, Trophy } from "../lib/types";
import { byDispOrder } from "../lib/disp-order";
import { calendarRank, pct, trophyMatches } from "../lib/format";
import { fitSearchShelf, fitShelf, SHELF_DENSITY } from "../lib/shelf";
import { TrophyArt } from "./TrophyGlyph";
import { TrophySearch } from "./TrophySearch";
import { JapanServerBadge, UmaFace, UmaPicker } from "./UmaFace";
import { Fold } from "./Fold";

const GRADE_ORDER: RaceGrade[] = ["G1", "G2", "G3"];

export function Shelf({
  characters,
  trophies,
  progress,
  selectedId,
  onSelect,
  onToggle,
  onSetGrade,
  shelfColumns,
  shelfDensity,
  shelfSort,
  onShelfColumns,
  onShelfDensity,
  onShelfSort,
}: {
  characters: Character[];
  trophies: Trophy[];
  progress: Progress;
  selectedId: string;
  onSelect: (id: string) => void;
  onToggle: (characterId: string, trophyId: string) => void;
  onSetGrade: (characterId: string, grade: RaceGrade, won: boolean) => void;
  shelfColumns: number | "auto";
  shelfDensity: ShelfDensity;
  shelfSort: ShelfSort;
  onShelfColumns: (value: number | "auto") => void;
  onShelfDensity: (value: ShelfDensity) => void;
  onShelfSort: (value: ShelfSort) => void;
}) {
  const [query, setQuery] = useState("");
  const [trophyQuery, setTrophyQuery] = useState("");
  const [grade, setGrade] = useState<RaceGrade | "all">("all");
  const [surface, setSurface] = useState<Surface | "all">("all");
  const [distance, setDistance] = useState<Distance | "all">("all");
  const roomRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const character = characters.find((item) => item.id === selectedId) ?? characters[0];
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return characters.filter((item) => !q || characterHaystack(item).includes(q));
  }, [characters, query]);
  const scoped = trophies
    .filter((trophy) => (grade === "all" ? true : trophy.grade === grade))
    .filter((trophy) => (surface === "all" ? true : trophy.surface === surface))
    .filter((trophy) => (distance === "all" ? true : trophy.distanceCategory === distance));
  const shown = scoped.filter((trophy) => trophyMatches(trophy, trophyQuery));
  const sections = GRADE_ORDER.map((raceGrade) =>
    shown
      .filter((trophy) => trophy.grade === raceGrade)
      .slice()
      .sort(shelfSort === "ingame" ? byDispOrder : byCalendar),
  ).filter((group) => group.length > 0);
  const done = shown.filter((trophy) => progress[character.id]?.[trophy.id]).length;
  const auto = shelfColumns === "auto";
  const searching = trophyQuery.trim().length > 0;
  const layoutKey = GRADE_ORDER.map((raceGrade) => scoped.filter((trophy) => trophy.grade === raceGrade).length).join(",");
  const shownKey = sections.map((group) => group.length).join(",") || "0";
  const fitted = useMemo(() => {
    const baseline = fitShelf(layoutKey.split(",").map(Number), box.w, box.h, shelfDensity);
    if (!searching) return baseline;
    return fitSearchShelf(shownKey.split(",").map(Number), box.w, box.h, shelfDensity, baseline);
  }, [layoutKey, shownKey, searching, box.w, box.h, shelfDensity]);
  const columns = auto ? fitted.cols : shelfColumns;
  const sprite = auto ? fitted.sprite : SHELF_DENSITY[shelfDensity].sprite;

  function askGrade(raceGrade: RaceGrade, won: boolean) {
    const count = trophies.filter((trophy) => trophy.grade === raceGrade).length;
    const action = won ? "Complete" : "Clear";
    const effect = won ? "won" : "locked";
    const ok = window.confirm(
      `${action} all ${count} ${raceGrade} trophies for ${character.name}? This marks every ${raceGrade} ${effect}, including races hidden by the search.`,
    );
    if (ok) onSetGrade(character.id, raceGrade, won);
  }

  useEffect(() => {
    const el = roomRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="panel shelf-panel">
      <div className="mobile-picker">
        <UmaPicker label="Trophy shelf" options={matches} selected={character} onSelect={onSelect} />
      </div>
      <Fold className="filter-fold" summary="Shelf filters and layout">
      <div className="toolbar">
        <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a trainee" aria-label="Find a trainee" />
        <TrophySearch value={trophyQuery} onChange={setTrophyQuery} matched={shown.length} total={scoped.length} />
        <UmaPicker label="Trophy shelf" options={matches} selected={character} onSelect={onSelect} />
        <label className="field">
          Grade
          <select value={grade} onChange={(event) => setGrade(event.target.value as RaceGrade | "all")}>
            <option value="all">All</option>
            <option>G1</option>
            <option>G2</option>
            <option>G3</option>
          </select>
        </label>
        <label className="field">
          Surface
          <select value={surface} onChange={(event) => setSurface(event.target.value as Surface | "all")}>
            <option value="all">All</option>
            <option value="turf">Turf</option>
            <option value="dirt">Dirt</option>
          </select>
        </label>
        <label className="field">
          Distance
          <select value={distance} onChange={(event) => setDistance(event.target.value as Distance | "all")}>
            <option value="all">All</option>
            <option value="sprint">Sprint</option>
            <option value="mile">Mile</option>
            <option value="medium">Medium</option>
            <option value="long">Long</option>
          </select>
        </label>
      </div>
      <div className="shelf-controls">
        <label className="field">
          Sort
          <select value={shelfSort} aria-label="Shelf sort" onChange={(event) => onShelfSort(event.target.value as ShelfSort)}>
            <option value="calendar">Calendar</option>
            <option value="ingame">In-game</option>
          </select>
        </label>
        <label className="field shelf-slider">
          Per row
          <span className="slider-line">
            <input
              type="range"
              min={3}
              max={20}
              value={Math.min(20, Math.max(3, columns))}
              aria-label="Trophies per shelf row"
              onChange={(event) => onShelfColumns(Number(event.target.value))}
            />
            <b>{auto ? `Auto ${columns}` : columns}</b>
          </span>
        </label>
        <label className={`jp-toggle ${auto ? "is-on" : ""}`}>
          <input
            type="checkbox"
            checked={auto}
            onChange={(event) => onShelfColumns(event.target.checked ? "auto" : Math.min(20, Math.max(3, columns)))}
          />
          Auto-fit
        </label>
        <label className="field">
          Sprite
          <select value={shelfDensity} onChange={(event) => onShelfDensity(event.target.value as ShelfDensity)}>
            <option value="room">Room</option>
            <option value="medium">Medium</option>
            <option value="compact">Compact</option>
          </select>
        </label>
      </div>
      </Fold>
      <p className="summary-line">
        <UmaFace id={character.base.id} name={character.name} /> {character.name}
        <JapanServerBadge character={character} /> · {done}/{shown.length} on this shelf ·{" "}
        {pct(done, shown.length)} · {columns} per row · G1, then G2, then G3,{" "}
        {shelfSort === "ingame" ? "in the in-game trophy room order" : "in calendar order"}
      </p>
      <div
        className={`room ${shelfDensity === "compact" ? "is-compact" : ""} ${shelfDensity === "medium" ? "is-medium" : ""}`}
        ref={roomRef}
        style={{
          ["--shelf-cols" as string]: columns,
          ["--shelf-sprite" as string]: `${sprite}px`,
          ["--shelf-label" as string]: `${SHELF_DENSITY[shelfDensity].label}px`,
          ["--shelf-gap" as string]: `${SHELF_DENSITY[shelfDensity].gap}px`,
          ["--shelf-bar" as string]: `${SHELF_DENSITY[shelfDensity].bar}px`,
          ["--shelf-pad" as string]: `${SHELF_DENSITY[shelfDensity].pad}px`,
        }}
      >
        {sections.length === 0 && <p className="shelf-empty">No trophies match this search.</p>}
        {sections.map((group) => (
          <section className="shelf-grade" key={group[0].grade} aria-label={group[0].grade}>
            <div className="shelf-grade-head">
              <h3 className={`shelf-grade-label grade-${group[0].grade}`}>{group[0].grade}</h3>
              <div className="grade-actions">
                <button type="button" onClick={() => askGrade(group[0].grade, true)}>
                  Complete all
                </button>
                <button type="button" onClick={() => askGrade(group[0].grade, false)}>
                  Clear all
                </button>
              </div>
            </div>
            {chunk(group, columns).map((row, index) => (
              <div className="shelf-row" key={index} data-grade={group[0].grade}>
                {row.map((trophy) => {
                  const on = Boolean(progress[character.id]?.[trophy.id]);
                  return (
                    <button
                      key={trophy.id}
                      className={`shelf-slot ${on ? "is-open" : "is-locked"}`}
                      onClick={() => onToggle(character.id, trophy.id)}
                      aria-pressed={on}
                      title={trophy.name}
                    >
                      <span className="spot" />
                      <TrophyArt id={trophy.id} grade={trophy.grade} locked={!on} variant="shelf" />
                      <span className="shelf-name">{trophy.short}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}

function byCalendar(a: Trophy, b: Trophy): number {
  return calendarRank(a) - calendarRank(b) || a.name.localeCompare(b.name);
}

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  const width = Math.max(1, size);
  for (let i = 0; i < items.length; i += width) rows.push(items.slice(i, i + width));
  return rows;
}
