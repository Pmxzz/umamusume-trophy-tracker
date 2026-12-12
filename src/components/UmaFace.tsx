import type { Character } from "../lib/characters";
import type { Uma } from "../lib/types";
import { japanServerPhrase, japanServerTitle, outfitServerPhrase, todayISO } from "../lib/release";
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
  const today = todayISO();
  return (
    <label className="field grow">
      {label}
      <span className="uma-picker">
        <UmaFace id={selected.base.id} name={selected.name} />
        <JapanServerBadge character={selected} today={today} />
        <select value={selected.id} onChange={(event) => onSelect(event.target.value)} aria-label={label}>
          {options.some((item) => item.id === selected.id) ? null : (
            <option value={selected.id}>{characterOptionLabel(selected, today)}</option>
          )}
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {characterOptionLabel(item, today)}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}

export function JapanServerBadge({ character, today = todayISO() }: { character: Character; today?: string }) {
  const phrase = japanServerPhrase(character, today);
  if (!phrase) return null;
  return (
    <span className="jp-badge" title={japanServerTitle(character)}>
      {phrase}
    </span>
  );
}

export function characterOptionLabel(character: Character, today = todayISO()): string {
  const phrase = japanServerPhrase(character, today);
  return phrase ? `${character.name} · ${phrase}` : character.name;
}

export function outfitOptionLabel(outfit: Uma, character: Character, today = todayISO()): string {
  const phrase = outfitServerPhrase(outfit, character, today);
  return phrase ? `${outfit.outfit} · ${phrase}` : outfit.outfit;
}

function fallbackColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  const hue = hash % 360;
  return `hsl(${hue} 28% 32%)`;
}
