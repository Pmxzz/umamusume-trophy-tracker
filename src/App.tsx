import { useEffect, useMemo, useRef, useState } from "react";
import { characters, trophies } from "./data";
import { resolveTrainingOutfit } from "./lib/characters";
import { Tracker } from "./components/Tracker";
import { Shelf } from "./components/Shelf";
import { PlannerPanel } from "./components/PlannerPanel";
import { SparkPanel } from "./components/SparkPanel";
import { About } from "./components/About";
import { Fold } from "./components/Fold";
import type { Progress, RaceGrade, SaveFile, ShelfDensity, ShelfSort, TargetGrade } from "./lib/types";
import { applyGrade, downloadSave, loadSave, parseSave, writeSave } from "./lib/storage";
import { applyTrophyData, parseTrophyData, type TrophyImportMode, type TrophyImportSummary } from "./lib/trophy-data";
import { pct } from "./lib/format";
import { playsOnGlobal, todayISO } from "./lib/release";

type Tab = "tracker" | "shelf" | "planner" | "sparks" | "about";

const TABS: { id: Tab; label: string }[] = [
  { id: "shelf", label: "Shelf" },
  { id: "tracker", label: "Tracker" },
  { id: "planner", label: "Planner" },
  { id: "sparks", label: "Sparks" },
  { id: "about", label: "Notes" },
];

export default function App() {
  const initial = useMemo(() => loadSave(), []);
  const [tab, setTab] = useState<Tab>("shelf");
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
  const [shelfSort, setShelfSort] = useState<ShelfSort>(initial.shelfSort ?? "calendar");
  const [hideWon, setHideWon] = useState(initial.hideWon === true);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const [notice, setNotice] = useState("");
  const [trophyReport, setTrophyReport] = useState<{ summary: TrophyImportSummary; mode: TrophyImportMode } | null>(null);
  const [replaceTrophies, setReplaceTrophies] = useState(false);
  const [trophyDrop, setTrophyDrop] = useState(false);
  const today = todayISO();
  const visibleCharacters = useMemo(
    () => characters.filter((character) => showJapan || playsOnGlobal(character, today)),
    [showJapan, today],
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
      shelfSort,
      hideWon,
      trainingOutfitId,
    };
    writeSave(save);
  }, [progress, selectedId, target, affinity, showJapan, shelfColumns, shelfDensity, shelfSort, hideWon, trainingOutfitId]);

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

  function setGrade(characterId: string, grade: RaceGrade, won: boolean) {
    const ids = trophies.filter((trophy) => trophy.grade === grade).map((trophy) => trophy.id);
    setProgress((current) => applyGrade(current, characterId, ids, won));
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
        if (save.shelfSort) setShelfSort(save.shelfSort);
        setHideWon(save.hideWon === true);
        setTrophyReport(null);
        setNotice("Backup imported. It replaced the checklists in this browser.");
      } catch (reason) {
        setNotice(reason instanceof Error ? reason.message : "Could not read that file.");
      }
    });
  }

  function onTrophyData(file: File) {
    const mode: TrophyImportMode = replaceTrophies ? "replace" : "merge";
    if (mode === "replace" && !confirm("Replace every checklist with this file? Wins that are not in it will be cleared.")) return;
    file.text().then((text) => {
      try {
        const entries = parseTrophyData(text);
        const knownTrophies = new Set(trophies.map((trophy) => trophy.id));
        const knownCharacters = new Set(characters.map((character) => character.id));
        const result = applyTrophyData(progressRef.current, entries, mode, knownTrophies, knownCharacters);
        setProgress(result.progress);
        setTrophyReport({ summary: result.summary, mode });
        setNotice("");
      } catch (reason) {
        setTrophyReport(null);
        setNotice(reason instanceof Error ? reason.message : "Could not read that file.");
      }
    }, () => {
      setNotice("Could not read that file.");
    });
  }

  return (
    <div
      className="app"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
    >
      <header className="top">
        <div className="brand">
          <p className="eyebrow">Umamusume Pretty Derby · Global</p>
          <h1>Completionist Tracker</h1>
        </div>
        <div className="top-stat">
          <strong>{pct(unlocked, visibleCharacters.length * trophies.length)}</strong>
          <span>
            {unlocked.toLocaleString()} / {(visibleCharacters.length * trophies.length).toLocaleString()} cells
            {showJapan ? " · Global + Japan server characters" : " · Global characters"}
          </span>
        </div>
        <div className="top-actions">
          <label className={`jp-toggle ${showJapan ? "is-on" : ""}`}>
            <input type="checkbox" checked={showJapan} onChange={(event) => setShowJapan(event.target.checked)} />
            Show Japan server characters
          </label>
          <Fold className="save-fold" summary="Save and import">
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
                shelfSort,
                hideWon,
                trainingOutfitId,
              })
            }
          >
            Export
          </button>
          <label className="file">
            Import
            <input
              type="file"
              accept="application/json,.json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onImport(file);
                event.target.value = "";
              }}
            />
          </label>
          <label
            className={`file ${trophyDrop ? "is-drop" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
              setTrophyDrop(true);
            }}
            onDragLeave={(event) => {
              if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
              setTrophyDrop(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setTrophyDrop(false);
              const file = event.dataTransfer.files?.[0];
              if (file) onTrophyData(file);
            }}
          >
            Import trophy_data.json
            <input
              type="file"
              accept="application/json,.json"
              aria-label="Import trophy_data.json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onTrophyData(file);
                event.target.value = "";
              }}
            />
          </label>
          <label className="replace-toggle" title="Replace existing checklists with the file. Leave this off to merge.">
            <input type="checkbox" checked={replaceTrophies} onChange={(event) => setReplaceTrophies(event.target.checked)} />
            Replace checklists
          </label>
          <button
            onClick={() => {
              if (confirm("Clear every checklist in this browser?")) setProgress({});
            }}
          >
            Clear
          </button>
          </Fold>
        </div>
      </header>
      <nav className="tabs">
        {TABS.map((item) => (
          <button key={item.id} className={tab === item.id ? "is-on" : ""} onClick={() => setTab(item.id)} aria-pressed={tab === item.id}>
            {item.label}
          </button>
        ))}
      </nav>
      {notice && (
        <p className="notice">
          {notice}
          <button onClick={() => setNotice("")}>Dismiss</button>
        </p>
      )}
      {trophyReport && (
        <div className="notice import-result">
          <div>
            {trophyReport.mode === "replace" && <p>Existing checklists were replaced. Wins that were not in the file were cleared.</p>}
            <p>
              Marked {trophyReport.summary.marked.toLocaleString()} {trophyReport.summary.marked === 1 ? "cell" : "cells"} as won.{" "}
              {trophyReport.summary.already.toLocaleString()} {trophyReport.summary.already === 1 ? "was" : "were"} already won.{" "}
              {trophyReport.summary.matchedTrophies.toLocaleString()}{" "}
              {trophyReport.summary.matchedTrophies === 1 ? "trophy matches" : "trophies match"} this tracker.
            </p>
            {trophyReport.summary.unmatchedTrophyIds.length > 0 ? (
              <p className="unmatched">
                Could not match {trophyReport.summary.unmatchedTrophyIds.length} trophy_ids: {trophyReport.summary.unmatchedTrophyIds.join(", ")}
              </p>
            ) : (
              <p>Every trophy_id in the file is in this tracker.</p>
            )}
            {trophyReport.summary.unknownCharacterIds.length > 0 && (
              <p>Skipped characters this tracker does not list: {trophyReport.summary.unknownCharacterIds.join(", ")}</p>
            )}
          </div>
          <button onClick={() => setTrophyReport(null)}>Dismiss</button>
        </div>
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
          onSetGrade={setGrade}
          shelfColumns={shelfColumns}
          shelfDensity={shelfDensity}
          shelfSort={shelfSort}
          onShelfColumns={setShelfColumns}
          onShelfDensity={setShelfDensity}
          onShelfSort={setShelfSort}
        />
      )}
      {selectedCharacter && trainingOutfit && (
        <div className="tab-frame" hidden={tab !== "planner"}>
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
            hideWon={hideWon}
            onHideWon={setHideWon}
          />
        </div>
      )}
      {selectedCharacter && trainingOutfit && (
        <div className="tab-frame" hidden={tab !== "sparks"}>
          <SparkPanel
            characters={visibleCharacters}
            character={selectedCharacter}
            outfit={trainingOutfit}
            trophies={trophies}
            progress={progress}
            onSelect={setSelectedId}
            onOutfit={setTrainingOutfitId}
            showJapan={showJapan}
            affinity={affinity}
            onAffinity={setAffinity}
          />
        </div>
      )}
      {tab === "about" && <About />}
    </div>
  );
}
