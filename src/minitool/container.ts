import { readFamily, type FamilyStore } from "./family.ts";
import type { Preferences } from "../preferences";

interface LaunchOptions {
  miniToolEnv?: { buildVersion?: number | string };
}
type Rect = { bottom?: number } | null;
interface MiniTool {
  getLaunchOptions?: () => Promise<LaunchOptions>;
  getWindowInfo?: () => Promise<{
    safeArea?: { top?: number; bottom?: number };
    windowHeight?: number;
    menuButtons?: Partial<Record<"capsule" | "back" | "share" | "me", Rect>>;
  }>;
  removeStorage?: (args: { key: string }) => Promise<{ errMsg: string }>;
  getStorage?: (args: {
    key: string;
    encrypt?: boolean;
  }) => Promise<{ data: string | null }>;
  setStorage?: (args: {
    key: string;
    data: string;
    encrypt?: boolean;
  }) => Promise<{ errMsg: string }>;
}
type Client = { launchOptions?: LaunchOptions; miniTool?: MiniTool };

function version(options?: LaunchOptions) {
  const build = String(options?.miniToolEnv?.buildVersion);
  return /^[1-9]\d{6,}$/.test(build) && Number.isSafeInteger(Number(build))
    ? Math.floor(Number(build) / 1000)
    : 0;
}

// A missing bridge callback must never keep a family on the loading screen.
function bounded<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("SDK timeout")), 900);
    request.then(resolve, reject).then(() => clearTimeout(timer));
  });
}

function fitWindow(tool: MiniTool) {
  let revision = 0;
  async function update() {
    const request = ++revision;
    try {
      const info = await bounded(tool.getWindowInfo!());
      if (request !== revision) return;
      const buttons = info.menuButtons;
      const top = Math.max(
        info.safeArea?.top || 0,
        buttons?.capsule?.bottom || 0,
        buttons?.back?.bottom || 0,
        buttons?.me?.bottom || 0,
        buttons?.share?.bottom || 0,
      );
      const style = document.documentElement.style;
      if (top > 0) style.setProperty("--maze-top", top + "px");
      else style.removeProperty("--maze-top");
      const bottom =
        (info.windowHeight || 0) -
        (info.safeArea?.bottom || info.windowHeight || 0);
      if (bottom > 0) style.setProperty("--maze-bottom", bottom + "px");
      else style.removeProperty("--maze-bottom");
    } catch {
      /* CSS safe-area fallback */
    }
  }
  void update();
  window.addEventListener("resize", update);
}

export async function connect(
  notify: (message: string) => void,
): Promise<Preferences> {
  const memory = { completed: 0, muted: false, save() {} };
  const client = (window as Window & { xhs?: Client }).xhs;
  const tool = client?.miniTool;
  try {
    let v = version(client?.launchOptions);
    if (!v && typeof tool?.getLaunchOptions === "function")
      v = version(await bounded(tool.getLaunchOptions()));
    if (v >= 9490 && typeof tool?.getWindowInfo === "function") fitWindow(tool);
    if (
      v < 9460 ||
      typeof tool?.getStorage !== "function" ||
      typeof tool.setStorage !== "function"
    ) {
      notify("星星和音效设置仅在本次打开时有效");
      return memory;
    }
    const familyKey = "forest-family-v1";
    let family: FamilyStore | undefined;
    if (typeof tool.removeStorage === "function") {
      try {
        const result = await bounded(
          tool.getStorage({ key: familyKey, encrypt: true }),
        );
        family = {
          saved: readFamily(result.data),
          async write(value) {
            const result = value
              ? await bounded(
                  tool.setStorage!({
                    key: familyKey,
                    encrypt: true,
                    data: JSON.stringify(value),
                  }),
                )
              : await bounded(tool.removeStorage!({ key: familyKey }));
            if (
              result.errMsg !== (value ? "setStorage:ok" : "removeStorage:ok")
            )
              throw new Error("No confirmation");
          },
        };
      } catch {
        notify("角色读取失败，本次不会覆盖已保存的角色");
      }
    }
    const key = "forest-preferences-v1";
    const { data } = await bounded(tool.getStorage({ key }));
    const record =
      data === null || data === ""
        ? { completed: 0, muted: false }
        : JSON.parse(data);
    if (
      !Number.isSafeInteger(record.completed) ||
      record.completed < 0 ||
      typeof record.muted !== "boolean"
    )
      throw new Error("Invalid preferences");
    // Serialize writes so a slow mute request cannot overwrite a later win.
    let pending = Promise.resolve();
    return {
      family,
      completed: record.completed,
      muted: record.muted,
      save(field, value) {
        record[field] = field === "muted" ? Boolean(value) : value;
        const data = JSON.stringify({
          completed: record.completed,
          muted: record.muted,
        });
        pending = pending
          .then(async () => {
            const response = await bounded(tool.setStorage!({ key, data }));
            if (response.errMsg !== "setStorage:ok")
              throw new Error("No confirmation");
            notify("");
          })
          .catch(() => notify("星星和音效设置未能确认保存，可继续玩"));
      },
    };
  } catch {
    notify("未能读取存档，本次游戏不会覆盖原记录");
    return memory;
  }
}
