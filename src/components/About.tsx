import { meta } from "../data";

export function About() {
  return (
    <section className="panel about">
      <h2>How to use</h2>
      <p>The page opens on the Shelf. The other tabs are Tracker, Planner, Sparks, and these notes.</p>
      <h3>Shelf</h3>
      <p>
        Pick a character and click a trophy to mark it won or still locked. Won trophies stay in color. Locked ones are
        grey. G1, G2, and G3 each start on their own row. Sort is Calendar (career order) or In-game (the trophy
        room’s order), and that choice stays in this browser. Each grade header has Complete
        all and Clear all. After you confirm, they mark every trophy of that grade won or locked for the selected
        character, including races a search is hiding. Per row sets how many trophies sit
        on a shelf (3 to 20). Auto-fit chooses a count that fits the window. Sprite size is Room, Medium, or Compact.
        In Compact, the name shows when you hover.
      </p>
      <h3>Tracker</h3>
      <p>
        The grid is one row per character and one column per trophy. Click a cell to toggle it. Filters cover grade,
        surface, distance, and career year. Search matches the character’s name, and an outfit name still finds her.
      </p>
      <h3>Saving</h3>
      <p>
        Checklists stay in this browser. Export writes a JSON backup. Import replaces the checklists in this browser
        with that file. Clear removes every checklist after you confirm.
      </p>
      <p>
        Import trophy_data.json reads the file exported by umadump. Each graded-race win is marked for the character
        who earned it, and trophies you checked by hand stay checked. Races this tracker does not list are skipped,
        and their trophy_ids are shown after the import. Turn on Replace checklists first if the file should become
        the whole checklist. You can drop the file on that button.
      </p>
      <h3>Japan server characters</h3>
      <p>
        They are hidden until Show Japan server characters is on. The percentage in the header follows what is shown. A
        hidden checklist is kept. On the shelf, tracker, and planner those rows are marked JP. When a Global date is filled in, that
        character joins the Global list on that day in this browser, with no new download. Until then the badge reads
        "JP, Global est. 2027-01-15" for an estimate, or "JP, Global 2026-12-14" when the date has been announced.
      </p>

      <h2>How trophies work</h2>
      <p>
        Only graded races count: 34 G1, 42 G2, and 76 G3. Open, Pre-OP, maiden, and debut races are not on the shelf.
        A win on any outfit counts for that character, so alternate outfits are not separate rows. The chibi is the
        original outfit.
      </p>
      <p>
        Some races have their own trophy. A G2 or G3 race without its own art shows that racecourse’s stock trophy, so
        several races at the same track can share a cup.
      </p>

      <h2>Planner tips</h2>
      <p>
        Build minimum plan looks only at trophies this character has not won yet. A career can enter one graded race
        per turn. Late February and Late March of Senior year each have six graded races that can only be run in that
        year, so a full clear needs at least six careers. Once those races are won, the number can be smaller. If
        every trophy is already unlocked, the planner says so and does not build a schedule.
      </p>
      <p>
        Calendar and List are the same plan. Already-won races can appear grey on the calendar, but they are not
        targets. Hide won trophies takes those grey races off the calendar and the list. The unlocked count stays
        the same, and the choice is remembered in this browser. If you toggle a trophy after building a plan, the
        page asks you to build it again.
      </p>
      <p>
        Aptitudes normally follow the original outfit. When outfits disagree, a Training as menu appears. On Global
        that is Daiwa Scarlet, Haru Urara, and Vodka. With Japan server characters shown, a few more cards differ and
        can be chosen there too.
      </p>

      <h2>Sparks explained</h2>
      <p>
        Pink sparks raise Turf, Dirt, distance, and running style. A career borrows two legacies. Each legacy is
        one parent and that parent’s two parents, so it holds 3 pink sparks of up to 3★ each: 9★ per legacy, and 6
        sparks / 18★ per career. A rank and B rank are two alternative goals, and each one uses those same two
        legacies. The schedule is grouped to minimize sparks for A rank. B rank is scored on that same schedule, and
        both are shown as A rank | B rank.
      </p>
      <p>
        At career start, the stars you bring raise an aptitude by one grade at 1–3 stars, two at 4–6, three at 7–9,
        and four at 10–18. The raise stops at A, and it never adds more than four grades.
      </p>
      <p>
        Inspiration rolls twice in a career, in early April of Classic year and early April of Senior year. A parent
        pink spark procs at about 1% for 1 star, 3% for 2 stars, and 5% for 3 stars. A grandparent uses half of that.
        Affinity multiplies the chance by 1 + affinity ÷ 100, and the chance is capped at 100%.
      </p>

      <h2>Credits</h2>
      <p>
        Race names, dates, and character aptitudes come from{" "}
        <a href={meta.sources.characters}>Uma Musume Hub</a>. Trophy art is extracted from the game client. This site
        is fan-made and is not affiliated with Cygames.
      </p>
    </section>
  );
}
