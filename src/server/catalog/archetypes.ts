export type ArchetypeKey = "mechanic" | "strategist" | "runner";

export interface Archetype {
  key: ArchetypeKey;
  name: string;
  nickname: string;
  role: string;
  summary: string;
  attributes: {
    strength: number;
    dexterity: number;
    endurance: number;
    intelligence: number;
    charisma: number;
    streetSmarts: number;
  };
}

export const ARCHETYPES: Archetype[] = [
  {
    key: "mechanic",
    name: "Marcus Vance",
    nickname: "Mack",
    role: "Mechanic",
    summary: "Starts with practical strength and gets more efficient under pressure.",
    attributes: { strength: 6, dexterity: 8, endurance: 6, intelligence: 7, charisma: 4, streetSmarts: 5 },
  },
  {
    key: "strategist",
    name: "Devon Brooks",
    nickname: "D-Lo",
    role: "Strategist",
    summary: "Starts sharp: better reads, better negotiations, and smarter reinvestment.",
    attributes: { strength: 5, dexterity: 6, endurance: 6, intelligence: 9, charisma: 8, streetSmarts: 7 },
  },
  {
    key: "runner",
    name: "Isaiah Carter",
    nickname: "Zay",
    role: "Runner",
    summary: "Fast feet and steady nerves make high-risk jobs more viable.",
    attributes: { strength: 8, dexterity: 9, endurance: 8, intelligence: 5, charisma: 6, streetSmarts: 7 },
  },
];
