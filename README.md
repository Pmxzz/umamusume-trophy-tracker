# Umamusume Completionist Tracker

The tracker is live at <https://pmxzz.github.io/umamusume-trophy-tracker/>.

[Download the latest release](https://github.com/Pmxzz/umamusume-trophy-tracker/releases/latest)

A fan-made tracker for graded-race trophies in **Umamusume: Pretty Derby** (Global). It is a single static page: a trophy shelf, a character spreadsheet, a minimum-career planner, and a pink-spark calculator. Checklists stay in this browser. You can export and import them as JSON. Import trophy_data.json (the export from [umadump](https://github.com/Werseter/umadump)) marks those graded-race wins for each character without clearing trophies you checked by hand. The release zip works offline: unzip it and double-click `index.html`.

This project is not affiliated with Cygames. Umamusume and its art belong to their owners.

Japan server characters stay off the list until you turn on Show Japan server characters. Each one can have a Global date. On that day, in your time zone, the character joins the Global list without a new build. On the shelf, tracker, and planner the badge reads "JP, Global est. YYYY-MM-DD" for an estimate, or "JP, Global YYYY-MM-DD" when the date has been announced. Dates were taken on 2026-12-12 from [GameTora’s foresight timeline](https://gametora.com/umamusume/foresight-timeline) (the predicted release of each character’s earliest card; confirmed when GameTora marks it confirmed) and checked against the [Game8 December 2026 schedule](https://game8.co/games/Umamusume-Pretty-Derby/archives/641411). The same notes are in `src/data/global-releases.json`.

## Open it

```bash
npm install
npm run build
```

`npm run build` writes one file, `dist/index.html`. Double-click that file to open it in Chrome or Edge. It runs from `file://` and does not need Node, a server, or another download after it is built. The planner’s solver is included in the file.

## What’s inside

- **Shelf** shows each character’s trophies, with search, grade rows, and in-game or calendar order.
- **Tracker** is a grid of characters and trophies.
- **Planner** builds a minimum set of careers for the trophies still locked, as a calendar or a list.
- **Sparks** packs those careers into two legacies (three pink sparks each) for an A-rank goal and a B-rank goal.

`npm test` runs the checks. `npm run dev` starts a local preview while you work on the source.
