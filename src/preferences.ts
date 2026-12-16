export interface Preferences {
  family?: import("./minitool/family").FamilyStore;
  completed: number;
  muted: boolean;
  save: (key: "completed" | "muted", value: number) => void;
}
