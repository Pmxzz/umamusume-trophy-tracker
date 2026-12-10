const modules = import.meta.glob("./assets/trophies/*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;

export const trophySprites: Record<string, string> = {};
for (const [path, url] of Object.entries(modules)) {
  const id = path.split("/").pop()?.replace(/\.webp$/, "");
  if (id) trophySprites[id] = url;
}

export const trophySpriteCount = Object.keys(trophySprites).length;
