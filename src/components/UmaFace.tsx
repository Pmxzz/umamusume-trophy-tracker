import type { Character } from "../lib/characters";
import { umaIcons } from "../sprites";

export function initials(name: string): string {
  const parts = name
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UmaFace({ id, name }: { id: string; name: string }) {
  const src = umaIcons[id];
  if (!src) {
    return (
      <span className="uma-face is-fallback" style={{ background: fallbackColor(id) }} aria-hidden="true">
        {initials(name)}
      </span>
    );
  }
  return <img className="uma-face" src={src} alt="" draggable={false} />;
}

export function UmaPicker({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: Character[];
  selected: Character;
  onSelect: (id: string) => void;
}) {
  return (
    <label className="field grow">
      {label}
      <span className="uma-picker">
        <UmaFace id={selected.base.id} name={selected.name} />
        {selected.region === "jp" && <span className="jp-badge">JP</span>}
        <select value={selected.id} onChange={(event) => onSelect(event.target.value)} aria-label={label}>
          {options.some((item) => item.id === selected.id) ? null : (
            <option value={selected.id}>{optionLabel(selected)}</option>
          )}
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {optionLabel(item)}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}

function optionLabel(character: Character): string {
  return character.region === "jp" ? `${character.name} · JP` : character.name;
}

function fallbackColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  const hue = hash % 360;
  return `hsl(${hue} 28% 32%)`;
}
