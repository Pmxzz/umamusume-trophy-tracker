import { useState } from "react";
import type { Half, Progress, Trophy, Year } from "../lib/types";
import { DISTANCE_LABEL, MONTHS, SURFACE_LABEL, YEAR_LABEL, halfLabel } from "../lib/format";
import { TrophyArt } from "./TrophyGlyph";

const YEARS: Year[] = ["junior", "classic", "senior"];
const HALVES: Half[] = ["early", "late"];
const MONTH_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

type RaceSlot = { trophy: Trophy; year: Year; career: number };

export function CareerCalendar({
  careers,
  trophies,
  progress,
  characterId,
  won = [],
  hideWon = false,
}: {
  careers: { career: number; races: { trophy: Trophy; year: Year }[] }[];
  trophies: Trophy[];
  progress: Progress;
  characterId: string;
  won?: Trophy[];
  hideWon?: boolean;
}) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<{ year: Year; month: number; half: Half } | null>(null);
  const career = careers[Math.min(active, careers.length - 1)];
  const placed = new Map<string, RaceSlot>();
  for (const entry of careers) {
    for (const race of entry.races) {
      placed.set(race.trophy.id, { trophy: race.trophy, year: race.year, career: entry.career });
    }
  }
  const unlocked = progress[characterId] ?? {};
  const onThisCareer = new Map<string, Trophy>();
  if (career) {
    for (const race of career.races) {
      if (hideWon && unlocked[race.trophy.id]) continue;
      onThisCareer.set(turnKey(race.year, race.trophy.month, race.trophy.half), race.trophy);
    }
  }
  const visibleWon = hideWon ? [] : won;
  const alternatives = open
    ? trophies
        .filter((trophy) => trophy.years.includes(open.year) && trophy.month === open.month && trophy.half === open.half)
        .filter((trophy) => !(hideWon && unlocked[trophy.id]))
        .sort((a, b) => a.grade.localeCompare(b.grade) || a.name.localeCompare(b.name))
    : [];

  return (
    <div className="calendar">
      <div className="career-tabs" role="tablist" aria-label="Planned careers">
        {careers.map((entry, index) => (
          <button
            key={entry.career}
            className={index === active ? "is-on" : ""}
            role="tab"
            aria-selected={index === active}
            onClick={() => {
              setActive(index);
              setOpen(null);
            }}
          >
            Career {entry.career + 1}
          </button>
        ))}
      </div>
      {YEARS.map((year) => (
        <section key={year} className="cal-year" aria-label={`${YEAR_LABEL[year]} year`}>
          <h3>{YEAR_LABEL[year]} year</h3>
          <div className="cal-grid">
            <span className="cal-corner" />
            {MONTH_NUMBERS.map((month) => (
              <span key={month} className="cal-month">
                {MONTHS[month].slice(0, 3)}
              </span>
            ))}
            {HALVES.map((half) => (
              <HalfRow
                key={half}
                year={year}
                half={half}
                onThisCareer={onThisCareer}
                won={visibleWon}
                open={open}
                onOpen={setOpen}
              />
            ))}
          </div>
        </section>
      ))}
      {open && (
        <div className="turn-alts">
          <header>
            <strong>
              {YEAR_LABEL[open.year]} · {halfLabel(open.half)} {MONTHS[open.month]}
            </strong>
            <button onClick={() => setOpen(null)}>Close</button>
          </header>
          {alternatives.length === 0 ? (
            <p>No graded race is scheduled on this turn.</p>
          ) : (
            <ul>
              {alternatives.map((trophy) => {
                const slot = placed.get(trophy.id);
                const here = slot?.career === career?.career && slot.year === open.year;
                const already = Boolean(unlocked[trophy.id]);
                return (
                  <li key={trophy.id} className={here ? "is-scheduled" : ""}>
                    <TrophyArt id={trophy.id} grade={trophy.grade} locked={already} variant="cal" />
                    <div>
                      <b className={`grade-${trophy.grade}`}>{trophy.grade}</b> {trophy.name}
                      <span>
                        {SURFACE_LABEL[trophy.surface]} · {DISTANCE_LABEL[trophy.distanceCategory]} {trophy.distance}m
                        {already
                          ? " · already unlocked, not a target"
                          : here
                            ? " · in this career"
                            : slot
                              ? ` · career ${slot.career + 1}, ${YEAR_LABEL[slot.year]}`
                              : ""}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function HalfRow({
  year,
  half,
  onThisCareer,
  won,
  open,
  onOpen,
}: {
  year: Year;
  half: Half;
  onThisCareer: Map<string, Trophy>;
  won: Trophy[];
  open: { year: Year; month: number; half: Half } | null;
  onOpen: (turn: { year: Year; month: number; half: Half }) => void;
}) {
  return (
    <>
      <span className="cal-half">{halfLabel(half)}</span>
      {MONTH_NUMBERS.map((month) => {
        const planned = onThisCareer.get(turnKey(year, month, half));
        const context = won.filter((trophy) => trophy.years.includes(year) && trophy.month === month && trophy.half === half);
        const trophy = planned ?? context[0];
        const isContext = !planned && context.length > 0;
        const selected = open?.year === year && open.month === month && open.half === half;
        return (
          <button
            key={month}
            className={`turn-cell ${trophy ? `has-race grade-${trophy.grade}` : "is-empty"} ${isContext ? "is-context" : ""} ${selected ? "is-selected" : ""}`}
            onClick={() => onOpen({ year, month, half })}
            title={
              planned
                ? planned.name
                : isContext
                  ? `Already unlocked: ${context.map((item) => item.name).join(", ")}`
                  : `${YEAR_LABEL[year]} ${halfLabel(half)} ${MONTHS[month]}`
            }
          >
            {trophy ? (
              <>
                <TrophyArt id={trophy.id} grade={trophy.grade} locked={isContext} variant="cal" />
                <span className="turn-name">{trophy.short}</span>
                <span className="turn-meta">
                  {isContext
                    ? context.length > 1
                      ? `Won +${context.length - 1}`
                      : "Already won"
                    : `${trophy.grade} · ${SURFACE_LABEL[trophy.surface].slice(0, 1)} ${DISTANCE_LABEL[trophy.distanceCategory].slice(0, 3)}`}
                </span>
              </>
            ) : (
              <span className="turn-meta">—</span>
            )}
          </button>
        );
      })}
    </>
  );
}

function turnKey(year: Year, month: number, half: Half): string {
  return `${year}|${month}|${half}`;
}
