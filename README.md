# Umamusume trophy tracker

Static tracker for Global graded-race trophies: a spreadsheet grid, a shelf, a minimum-career planner, and a pink-spark calculator. Progress stays in `localStorage`, with JSON export and import.

```bash
npm install
npm test
npm run dev
npm run build
```

Race rows are the 152 G1/G2/G3 trophies in the attached trophy-room screenshots. Metadata is from [Uma Musume Hub](https://mihonostudios.com/database/races) (global game data, race master 2026-12-01), cross-checked with [GameTora’s race list](https://gametora.com/umamusume/races). Aptitudes for 118 global outfits are from [Uma Musume Hub’s character database](https://mihonostudios.com/database/characters), fetched 2026-12-10.

The planner is a mixed-integer program solved with [HiGHS](https://highs.dev). Six Senior-year races share Late February and cannot move, so six careers is a lower bound; the solver finds a feasible six-career cover, which makes six optimal. A second model keeps that length and groups races to cut pink-spark cost.

Scheduling structure was studied in [daftuyda/umamusume_trackblazer_scheduler](https://github.com/daftuyda/umamusume_trackblazer_scheduler) (fork of SkyeNat21). That repo has no license, so its code and `races.json` are not reused.
