import trophyData from "./trophies.json";
import umaData from "./umas.json";
import metaData from "./meta.json";
import releaseData from "./global-releases.json";
import { buildCharacters, type ReleaseMap } from "../lib/characters";
import type { Trophy, Uma } from "../lib/types";

export const trophies = trophyData as Trophy[];
export const umas = umaData as Uma[];
export const globalReleases = releaseData;
export const characters = buildCharacters(umas, releaseData.releases as ReleaseMap);
export const meta = metaData;

export const trophyById = new Map(trophies.map((trophy) => [trophy.id, trophy]));
export const umaById = new Map(umas.map((uma) => [uma.id, uma]));
export const characterById = new Map(characters.map((character) => [character.id, character]));
