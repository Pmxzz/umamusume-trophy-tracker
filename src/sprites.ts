import artMap from "./data/trophy-art.json";

const modules = import.meta.glob("./assets/trophies/*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;

const trophyByAsset: Record<string, string> = {};
for (const [path, url] of Object.entries(modules)) {
  const name = path.split("/").pop()?.replace(/\.webp$/, "");
  if (name) trophyByAsset[name] = url;
}

export const trophySprites: Record<string, string> = {};
for (const [raceId, asset] of Object.entries(artMap)) {
  const src = trophyByAsset[asset];
  if (src) trophySprites[raceId] = src;
}

export const trophySpriteCount = Object.keys(trophySprites).length;

const umaModules = import.meta.glob("./assets/umas/*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;

export const umaIcons: Record<string, string> = {};
for (const [path, url] of Object.entries(umaModules)) {
  const id = path.split("/").pop()?.replace(/\.webp$/, "");
  if (id) umaIcons[id] = url;
}
