export interface Preferences {
  completed: number;
  muted: boolean;
  save: (key: "completed" | "muted", value: number) => void;
}
