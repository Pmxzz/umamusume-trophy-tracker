import { characters, meta, trophies } from "../data";

export function About() {
  const grades = meta.grades as { G1: number; G2: number; G3: number };
  const globalCount = characters.filter((character) => character.region === "global").length;
  const japanCount = characters.filter((character) => character.region === "jp").length;
  return (
    <section className="panel about">
      <h2>What is being tracked</h2>
      <p>
        Rows are characters. A trophy won on an alternate outfit counts for the character it belongs to, so each
        character has one checklist. The chibi is the original outfit. Aptitudes on the planner and spark pages use
        that original outfit. Daiwa Scarlet, Haru Urara, and Vodka have global outfits whose grades differ, and a few
        other characters change a grade on a later or Japan-only card. For those, the planner and spark pages add a
        second menu for the outfit you are training. Older checklists that were saved per outfit are merged onto the
        character, so a win on any of her cards stays unlocked.
      </p>
      <h2>Trophy list</h2>
      <p>
        The twelve trophy-room screenshots contain {trophies.length} trophies. That matches the global graded calendar
        exactly: {grades.G1} G1, {grades.G2} G2, and {grades.G3} G3. The pictures are the game’s own textures, extracted
        from the client: a race with its own cup uses that texture, and the others use the racecourse’s stock trophy.
        Open, Pre-OP, maiden, and debut races are not in the room and are not in this list. Names, grades, dates,
        surfaces, distances, tracks, direction, and
        inner/outer course come from Uma Musume Hub’s extract of global game data (race master date {meta.raceMasterDate}
        ). Distance category is the game’s own course field: sprint through 1400m, mile through 1800m, medium through
        2400m, long from 2500m. The same names and grades are the set published on GameTora’s race list.
      </p>
      <h2>Trainees</h2>
      <p>
        {globalCount} global characters and {japanCount} Japan-only characters ({meta.outfitCountAll} outfits in the
        source), fetched {meta.characterFetchDate}. Japan-only characters stay hidden until “Show Japan-only
        characters” is turned on. Completion counts in the header follow that toggle, so a hidden Japan-only checklist
        is kept but not included in the percentage. Daiwa Scarlet’s outfit 陣風の花紺青 is the one card with no aptitude
        block, so it is not offered as a training outfit. Every other card had confirmed grades. No original outfit in
        this extract has a base S. Source: <a href={meta.sources.characters}>{meta.sources.characters}</a>.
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
        {characters.length} characters · {trophies.length} trophies · progress stays in this browser unless you export it.
      </p>
    </section>
  );
}
