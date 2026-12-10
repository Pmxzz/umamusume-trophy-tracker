# Umamusume trophy tracker

Static tracker for Global graded-race trophies: a spreadsheet grid, a shelf, a minimum-career planner, and a pink-spark calculator. Progress stays in `localStorage`, with JSON export and import.

```bash
npm install
npm test
npm run dev
npm run build
```

`npm run build` writes a single `dist/index.html`. Double-click that file to open it in Edge or Chrome. Trophy art is extracted from the game client: races with their own cup use `outgame/trophy/trophy_race_{id}`, and the others use that racecourse’s stock trophy `outgame/trophy/trophy_course_race_{trackId}`. The full 512×512 PNGs are in `assets/trophies/`; the page embeds a 256px copy that keeps the original alpha. Each outfit row shows that outfit's chibi from [Uma Musume Hub](https://mihonostudios.com/database/characters) (`/img/characters/outfits/{id}.webp`). The HiGHS solver is embedded in the page, so the file does not need Node, a local server, or any other download. Progress is stored in the browser for that file. Use Export if you want a backup you can move to another computer.

Race rows are the 152 G1/G2/G3 trophies in the attached trophy-room screenshots. Metadata is from [Uma Musume Hub](https://mihonostudios.com/database/races) (global game data, race master 2026-12-01), cross-checked with [GameTora’s race list](https://gametora.com/umamusume/races). Aptitudes for 118 global outfits are from [Uma Musume Hub’s character database](https://mihonostudios.com/database/characters), fetched 2026-12-10.

The planner is a mixed-integer program solved with [HiGHS](https://highs.dev). Six Senior-year races share Late February and cannot move, so six careers is a lower bound; the solver finds a feasible six-career cover, which makes six optimal. A second model keeps that length and groups races to cut pink-spark cost.

Scheduling structure was studied in [daftuyda/umamusume_trackblazer_scheduler](https://github.com/daftuyda/umamusume_trackblazer_scheduler) (fork of SkyeNat21). That repo has no license, so its code and `races.json` are not reused.
