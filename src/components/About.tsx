import { meta, trophies, umas } from "../data";

export function About() {
  const grades = meta.grades as { G1: number; G2: number; G3: number };
  const differing = ["Daiwa Scarlet", "Haru Urara", "Vodka"];
  return (
    <section className="panel about">
      <h2>What is being tracked</h2>
      <p>
        Rows are trainable outfits, not a single account-wide checklist. The trophy room records a win from the career
        you actually run, and the room can be filtered by uma. Uma Musume Hub’s game data treats each outfit as its own
        version: aptitudes can differ, and a career is started on that card. {differing.join(", ")} each have two global
        outfits whose grades are not the same, so one shared row would hide a real difference in the spark plan.
        Checklists are stored separately and are not copied between outfits. Searching by name puts a character’s
        outfits next to each other.
      </p>
      <h2>Trophy list</h2>
      <p>
        The twelve trophy-room screenshots contain {trophies.length} trophies. That matches the global graded calendar
        exactly: {grades.G1} G1, {grades.G2} G2, and {grades.G3} G3. Open, Pre-OP, maiden, and debut races are not in
        the room and are not in this list. Names, grades, dates, surfaces, distances, tracks, direction, and
        inner/outer course come from Uma Musume Hub’s extract of global game data (race master date {meta.raceMasterDate}
        ). Distance category is the game’s own course field: sprint through 1400m, mile through 1800m, medium through
        2400m, long from 2500m. The same names and grades are the set published on GameTora’s race list.
      </p>
      <h2>Trainees</h2>
      <p>
        {meta.umaCount} global outfits of {meta.characterCount} characters, fetched {meta.characterFetchDate}. Every one
        of them had a confirmed aptitude for all ten ratings. None are marked unknown. Japan-only outfits are omitted.
        No global outfit has a base S; S is reached through inspiration, not the card’s starting grades. Source:{" "}
        <a href={meta.sources.characters}>{meta.sources.characters}</a>.
      </p>
      <h2>Planner</h2>
      <p>
        A career may enter one race on a turn. A turn is a year plus a half-month. Each trophy keeps the years the game
        actually schedules, so classic-only G1s (Oka Sho, Satsuki Sho, NHK Mile Cup, Japanese Oaks, Japanese Derby,
        Shuka Sho, Kikuka Sho, Japan Dirt Derby) cannot move to Senior year, and junior graded races cannot move up.
        The longest list of races locked to one turn is a lower bound. HiGHS solves a mixed-integer model with that
        many careers; a feasible solution meets the bound and is optimal. A second model keeps that career count and
        minimizes the pink sparks that will not fit in a six-spark lineage, then leftover inspiration grades, then
        stars. Fan requirements are shown on each race and are not enforced. Fillies-only is recorded and does not
        remove the race: completionist runs enter every graded race on the trainee you are raising.
      </p>
      <h2>Scheduling reference</h2>
      <p>
        The career-turn MILP idea was studied in{" "}
        <a href="https://github.com/daftuyda/umamusume_trackblazer_scheduler">daftuyda/umamusume_trackblazer_scheduler</a>{" "}
        (a fork of SkyeNat21’s scheduler). That repository has no license and says to contact the owner before reuse, so
        none of its code or <code>races.json</code> is included here. This site uses HiGHS (MIT, University of
        Edinburgh) through the <code>highs</code> package, and race rows from the Hub extract above.
      </p>
      <p className="summary-line">
        {umas.length} outfits · {trophies.length} trophies · progress stays in this browser unless you export it.
      </p>
    </section>
  );
}
