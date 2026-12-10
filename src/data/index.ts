import trophyData from "./trophies.json";
import umaData from "./umas.json";
import metaData from "./meta.json";
import { buildCharacters } from "../lib/characters";
import type { Trophy, Uma } from "../lib/types";

export const trophies = trophyData as Trophy[];
export const umas = umaData as Uma[];
export const characters = buildCharacters(umas);
export const meta = metaData;

export const trophyById = new Map(trophies.map((trophy) => [trophy.id, trophy]));
export const umaById = new Map(umas.map((uma) => [uma.id, uma]));
export const characterById = new Map(characters.map((character) => [character.id, character]));
