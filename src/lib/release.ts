export type ReleaseStatus = "confirmed" | "estimated";

/** When a Japan server character is expected to join Global. The saved region stays "jp". */
export type GlobalRelease = {
  date: string;
  status: ReleaseStatus;
};

type ReleaseCarrier = {
  region: "global" | "jp";
  globalRelease?: GlobalRelease;
};

/** The viewer's calendar date, so a release flips over without a rebuild. */
export function todayISO(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function releaseHasArrived(release: GlobalRelease | undefined, today: string): boolean {
  return Boolean(release && release.date <= today);
}

/** Global rows, plus Japan server rows whose date is today or earlier. */
export function playsOnGlobal(character: ReleaseCarrier, today: string): boolean {
  return character.region === "global" || releaseHasArrived(character.globalRelease, today);
}

/** Short label on Shelf, Tracker, Planner, and Sparks. Null once the character counts as Global. */
export function japanServerPhrase(character: ReleaseCarrier, today: string): string | null {
  if (character.region !== "jp" || releaseHasArrived(character.globalRelease, today)) return null;
  const release = character.globalRelease;
  if (!release) return "JP";
  if (release.status === "estimated") return `JP, Global est. ${release.date}`;
  return `JP, Global ${release.date}`;
}

export function japanServerTitle(character: ReleaseCarrier): string {
  const release = character.globalRelease;
  if (!release) return "Japan server character. No Global date yet.";
  if (release.status === "estimated") {
    return `Japan server. Estimated Global release ${release.date}. Not an official announcement.`;
  }
  return `Japan server. Announced Global release ${release.date}.`;
}

/** Label for one outfit. A Japan server character shares its date. A Global character's Japan server outfit does not. */
export function outfitServerPhrase(
  outfit: { region: "global" | "jp" },
  character: ReleaseCarrier,
  today: string,
): string | null {
  if (outfit.region !== "jp") return null;
  if (character.region === "jp") return japanServerPhrase(character, today);
  return "JP";
}
