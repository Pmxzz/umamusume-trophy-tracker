import { useEffect, useMemo, useState } from "react";
import { trophies, umas } from "./data";
import { Tracker } from "./components/Tracker";
import { Shelf } from "./components/Shelf";
import { PlannerPanel } from "./components/PlannerPanel";
import { SparkPanel } from "./components/SparkPanel";
import { About } from "./components/About";
import type { Progress, SaveFile, TargetGrade } from "./lib/types";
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
  const [selectedId, setSelectedId] = useState(initial.selectedUmaId && umas.some((uma) => uma.id === initial.selectedUmaId) ? initial.selectedUmaId : "100101");
  const [target, setTarget] = useState<TargetGrade>(initial.target ?? "A");
  const [affinity, setAffinity] = useState(initial.affinity ?? 100);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const save: SaveFile = { version: 1, progress, selectedUmaId: selectedId, target, affinity };
    writeSave(save);
  }, [progress, selectedId, target, affinity]);

  const unlocked = useMemo(() => {
    const known = new Set(trophies.map((trophy) => trophy.id));
    let count = 0;
    for (const uma of umas) {
      for (const id of Object.keys(progress[uma.id] ?? {})) {
        if (known.has(id)) count += 1;
      }
    }
    return count;
  }, [progress]);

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
        if (save.selectedUmaId && umas.some((uma) => uma.id === save.selectedUmaId)) setSelectedId(save.selectedUmaId);
        if (save.target) setTarget(save.target);
        if (typeof save.affinity === "number" && Number.isFinite(save.affinity)) setAffinity(save.affinity);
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
          <h1>Trophy room</h1>
        </div>
        <div className="top-stat">
          <strong>{pct(unlocked, umas.length * trophies.length)}</strong>
          <span>
            {unlocked.toLocaleString()} / {(umas.length * trophies.length).toLocaleString()} cells
          </span>
        </div>
        <div className="top-actions">
          <button onClick={() => downloadSave({ version: 1, progress, selectedUmaId: selectedId, target, affinity })}>Export</button>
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
      {notice && (
        <p className="notice">
          {notice}
          <button onClick={() => setNotice("")}>Dismiss</button>
        </p>
      )}
      {tab === "tracker" && (
        <Tracker umas={umas} trophies={trophies} progress={progress} selectedId={selectedId} onSelect={setSelectedId} onToggle={toggle} />
      )}
      {tab === "shelf" && (
        <Shelf umas={umas} trophies={trophies} progress={progress} selectedId={selectedId} onSelect={setSelectedId} onToggle={toggle} />
      )}
      {tab === "planner" && <PlannerPanel umas={umas} trophies={trophies} selectedId={selectedId} onSelect={setSelectedId} target={target} />}
      {tab === "sparks" && (
        <SparkPanel
          umas={umas}
          trophies={trophies}
          selectedId={selectedId}
          onSelect={setSelectedId}
          target={target}
          onTarget={setTarget}
          affinity={affinity}
          onAffinity={setAffinity}
        />
      )}
      {tab === "about" && <About />}
    </div>
  );
}
