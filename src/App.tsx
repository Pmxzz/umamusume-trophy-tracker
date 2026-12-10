import { useEffect, useMemo, useState } from "react";
import { characters, trophies } from "./data";
import { resolveTrainingOutfit } from "./lib/characters";
import { Tracker } from "./components/Tracker";
import { Shelf } from "./components/Shelf";
import { PlannerPanel } from "./components/PlannerPanel";
import { SparkPanel } from "./components/SparkPanel";
import { About } from "./components/About";
import type { Progress, SaveFile, ShelfDensity, TargetGrade, TrophyArtMode } from "./lib/types";
import { TrophyArtProvider } from "./components/TrophyGlyph";
import { downloadSave, loadSave, parseSave, writeSave } from "./lib/storage";
import { pct } from "./lib/format";

type Tab = "tracker" | "shelf" | "planner" | "sparks" | "about";

const TABS: { id: Tab; label: string }[] = [
  { id: "tracker", label: "Tracker" },
  { id: "shelf", label: "Shelf" },
  { id: "planner", label: "Planner" },
  { id: "sparks", label: "Sparks" },
  { id: "about", label: "Notes" },
];

export default function App() {
  const initial = useMemo(() => loadSave(), []);
  const [tab, setTab] = useState<Tab>("tracker");
  const [progress, setProgress] = useState<Progress>(initial.progress);
  const [selectedId, setSelectedId] = useState(
    initial.selectedUmaId && characters.some((character) => character.id === initial.selectedUmaId) ? initial.selectedUmaId : "1001",
  );
  const [trainingOutfitId, setTrainingOutfitId] = useState(initial.trainingOutfitId);
  const [target, setTarget] = useState<TargetGrade>(initial.target ?? "A");
  const [affinity, setAffinity] = useState(initial.affinity ?? 100);
  const [showJapan, setShowJapan] = useState(initial.showJapan === true);
  const [shelfColumns, setShelfColumns] = useState<number | "auto">(initial.shelfColumns ?? 3);
  const [shelfDensity, setShelfDensity] = useState<ShelfDensity>(initial.shelfDensity ?? "room");
  const [trophyArt, setTrophyArt] = useState<TrophyArtMode>(initial.trophyArt ?? "original");
  const [notice, setNotice] = useState("");
  const visibleCharacters = useMemo(
    () => characters.filter((character) => showJapan || character.region !== "jp"),
    [showJapan],
  );
  const selectedCharacter = visibleCharacters.find((character) => character.id === selectedId) ?? visibleCharacters[0];
  const trainingOutfit = selectedCharacter ? resolveTrainingOutfit(selectedCharacter, trainingOutfitId, showJapan) : undefined;

  useEffect(() => {
    const save: SaveFile = {
      version: 1,
      progress,
      selectedUmaId: selectedId,
      target,
      affinity,
      showJapan,
      shelfColumns,
      shelfDensity,
      trainingOutfitId,
      trophyArt,
    };
    writeSave(save);
  }, [progress, selectedId, target, affinity, showJapan, shelfColumns, shelfDensity, trainingOutfitId, trophyArt]);

  useEffect(() => {
    if (!visibleCharacters.some((character) => character.id === selectedId)) {
      const fallback = visibleCharacters.find((character) => character.id === "1001") ?? visibleCharacters[0];
      if (fallback) setSelectedId(fallback.id);
    }
  }, [visibleCharacters, selectedId]);

  const unlocked = useMemo(() => {
    const known = new Set(trophies.map((trophy) => trophy.id));
    let count = 0;
    for (const character of visibleCharacters) {
      for (const id of Object.keys(progress[character.id] ?? {})) {
        if (known.has(id)) count += 1;
      }
    }
    return count;
  }, [progress, visibleCharacters]);

  function toggle(umaId: string, trophyId: string) {
    setProgress((current) => {
      const row = { ...(current[umaId] ?? {}) };
      if (row[trophyId]) delete row[trophyId];
      else row[trophyId] = true;
      return { ...current, [umaId]: row };
    });
  }

  function onImport(file: File) {
    file.text().then((text) => {
      try {
        const save = parseSave(text);
        setProgress(save.progress);
        if (save.selectedUmaId && characters.some((character) => character.id === save.selectedUmaId)) setSelectedId(save.selectedUmaId);
        if (save.trainingOutfitId) setTrainingOutfitId(save.trainingOutfitId);
        if (save.target) setTarget(save.target);
        if (typeof save.affinity === "number" && Number.isFinite(save.affinity)) setAffinity(save.affinity);
        setShowJapan(save.showJapan === true);
        if (save.shelfColumns) setShelfColumns(save.shelfColumns);
        if (save.shelfDensity) setShelfDensity(save.shelfDensity);
        if (save.trophyArt) setTrophyArt(save.trophyArt);
        setNotice("Backup imported. It replaced the checklists in this browser.");
      } catch (reason) {
        setNotice(reason instanceof Error ? reason.message : "Could not read that file.");
      }
    });
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <p className="eyebrow">Umamusume Pretty Derby · Global</p>
          <h1>Completionist Tracker</h1>
        </div>
        <div className="top-stat">
          <strong>{pct(unlocked, visibleCharacters.length * trophies.length)}</strong>
          <span>
            {unlocked.toLocaleString()} / {(visibleCharacters.length * trophies.length).toLocaleString()} cells
            {showJapan ? " · global + Japan-only characters" : " · global characters"}
          </span>
        </div>
        <div className="top-actions">
          <label className={`jp-toggle ${showJapan ? "is-on" : ""}`}>
            <input type="checkbox" checked={showJapan} onChange={(event) => setShowJapan(event.target.checked)} />
            Show Japan-only characters
          </label>
          <div className="chips" role="group" aria-label="Trophy art">
            <button
              className={`chip ${trophyArt === "original" ? "is-on" : ""}`}
              aria-pressed={trophyArt === "original"}
              onClick={() => setTrophyArt("original")}
            >
              Original sprites
            </button>
            <button
              className={`chip ${trophyArt === "basic" ? "is-on" : ""}`}
              aria-pressed={trophyArt === "basic"}
              onClick={() => setTrophyArt("basic")}
            >
              Basic trophy
            </button>
          </div>
          <button
            onClick={() =>
              downloadSave({
                version: 1,
                progress,
                selectedUmaId: selectedId,
                target,
                affinity,
                showJapan,
                shelfColumns,
                shelfDensity,
                trainingOutfitId,
                trophyArt,
              })
            }
          >
            Export
          </button>
          <label className="file">
            Import
            <input
              type="file"
              accept="application/json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onImport(file);
                event.target.value = "";
              }}
            />
          </label>
          <button
            onClick={() => {
              if (confirm("Clear every checklist in this browser?")) setProgress({});
            }}
          >
            Clear
          </button>
        </div>
      </header>
      <nav className="tabs">
        {TABS.map((item) => (
          <button key={item.id} className={tab === item.id ? "is-on" : ""} onClick={() => setTab(item.id)} aria-pressed={tab === item.id}>
            {item.label}
          </button>
        ))}
      </nav>
      <TrophyArtProvider mode={trophyArt}>
      {notice && (
        <p className="notice">
          {notice}
          <button onClick={() => setNotice("")}>Dismiss</button>
        </p>
      )}
      {tab === "tracker" && (
        <Tracker characters={visibleCharacters} trophies={trophies} progress={progress} selectedId={selectedId} onSelect={setSelectedId} onToggle={toggle} />
      )}
      {tab === "shelf" && selectedCharacter && (
        <Shelf
          characters={visibleCharacters}
          trophies={trophies}
          progress={progress}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onToggle={toggle}
          shelfColumns={shelfColumns}
          shelfDensity={shelfDensity}
          onShelfColumns={setShelfColumns}
          onShelfDensity={setShelfDensity}
        />
      )}
      {selectedCharacter && trainingOutfit && (
        <div hidden={tab !== "planner"}>
          <PlannerPanel
            characters={visibleCharacters}
            trophies={trophies}
            character={selectedCharacter}
            outfit={trainingOutfit}
            onSelect={setSelectedId}
            onOutfit={setTrainingOutfitId}
            showJapan={showJapan}
            target={target}
            progress={progress}
          />
        </div>
      )}
      {selectedCharacter && trainingOutfit && (
        <div hidden={tab !== "sparks"}>
          <SparkPanel
            characters={visibleCharacters}
            character={selectedCharacter}
            outfit={trainingOutfit}
            trophies={trophies}
            progress={progress}
            onSelect={setSelectedId}
            onOutfit={setTrainingOutfitId}
            showJapan={showJapan}
            target={target}
            onTarget={setTarget}
            affinity={affinity}
            onAffinity={setAffinity}
          />
        </div>
      )}
      {tab === "about" && <About />}
      </TrophyArtProvider>
    </div>
  );
}
