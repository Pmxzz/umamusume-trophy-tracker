import { useMemo, useState } from "react";
import type { Distance, Progress, RaceGrade, Surface, Trophy, Uma } from "../lib/types";
import { pct, umaLabel } from "../lib/format";
import { TrophyArt } from "./TrophyGlyph";

export function Shelf({
  umas,
  trophies,
  progress,
  selectedId,
  onSelect,
  onToggle,
}: {
  umas: Uma[];
  trophies: Trophy[];
  progress: Progress;
  selectedId: string;
  onSelect: (id: string) => void;
  onToggle: (umaId: string, trophyId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState<RaceGrade | "all">("all");
  const [surface, setSurface] = useState<Surface | "all">("all");
  const [distance, setDistance] = useState<Distance | "all">("all");
  const uma = umas.find((item) => item.id === selectedId) ?? umas[0];
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return umas.filter((item) => !q || `${item.name} ${item.outfit}`.toLowerCase().includes(q));
  }, [umas, query]);
  const shown = trophies
    .filter((trophy) => (grade === "all" ? true : trophy.grade === grade))
    .filter((trophy) => (surface === "all" ? true : trophy.surface === surface))
    .filter((trophy) => (distance === "all" ? true : trophy.distanceCategory === distance))
    .slice()
    .sort((a, b) => a.roomOrder - b.roomOrder);
  const done = shown.filter((trophy) => progress[uma.id]?.[trophy.id]).length;

  return (
    <section className="panel">
      <div className="toolbar">
        <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a trainee" aria-label="Find a trainee" />
        <label className="field grow">
          Trophy shelf
          <select value={uma.id} onChange={(event) => onSelect(event.target.value)}>
            {matches.map((item) => (
              <option key={item.id} value={item.id}>
                {umaLabel(item)}
              </option>
            ))}
          </select>
        </label>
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
      <p className="summary-line">
        {uma.name} · {uma.outfit} · {done}/{shown.length} on this shelf · {pct(done, shown.length)}
      </p>
      <div className="room">
        {chunk(shown, 3).map((row, index) => (
          <div className="shelf-row" key={index}>
            {row.map((trophy) => {
              const on = Boolean(progress[uma.id]?.[trophy.id]);
              return (
                <button
                  key={trophy.id}
                  className={`shelf-slot ${on ? "is-open" : "is-locked"}`}
                  onClick={() => onToggle(uma.id, trophy.id)}
                  aria-pressed={on}
                >
                  <span className="spot" />
                  <TrophyArt id={trophy.id} grade={trophy.grade} locked={!on} variant="shelf" />
                  <span className="shelf-name">{trophy.short}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}
