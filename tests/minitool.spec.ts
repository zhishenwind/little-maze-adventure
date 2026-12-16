import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readBoard, labels, center } from "./helpers/maze";

test.use({
  viewport: { width: 375, height: 812 },
  hasTouch: true,
  isMobile: true,
});

async function openPackage(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const origin = "https://maze.test/";
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (url === origin + "favicon.ico") return route.fulfill({ status: 204 });
    const file = url.slice(origin.length);
    const types: Record<string, string> = {
      "index.html": "text/html; charset=utf-8",
      "maze.css": "text/css",
      "maze.js": "text/javascript",
    };
    if (!url.startsWith(origin) || !Object.hasOwn(types, file)) {
      errors.push(url);
      return route.abort();
    }
    return route.fulfill({
      contentType: types[file],
      headers: {
        "Content-Security-Policy":
          "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:",
      },
      body: execFileSync("unzip", ["-p", "little-maze-minitool.zip", file]),
    });
  });
  await page.goto(origin + "index.html");
  return errors;
}

test("ZIP offline play, guardian portrait, touch and SDK", async ({
  page,
}, info) => {
  const writes: string[] = [];
  await page.exposeFunction("persist", (data: string) => writes.push(data));
  await page.addInitScript(() => {
    Object.assign(window, {
      xhs: {
        miniTool: {
          getLaunchOptions: async () => ({
            miniToolEnv: { buildVersion: "9550001" },
          }),
          getWindowInfo: async () => ({
            safeArea: { top: 26 },
            menuButtons: { capsule: { bottom: 64 } },
          }),
          getStorage: async () => ({ data: '{"completed":2,"muted":false}' }),
          setStorage: async ({ data }: { data: string }) => {
            await (window as any).persist(data);
            return { errMsg: "setStorage:ok" };
          },
        },
      },
    });
  });
  const errors = await openPackage(page);
  const start = page.getByRole("button", { name: "开始冒险" });
  await expect(start).toBeInViewport();
  await expect(page.locator(".collection strong")).toHaveText("6");
  await expect(page.locator("body")).toHaveCSS("padding-top", "64px");
  await page.screenshot({ path: info.outputPath("start.png") });
  await page.getByRole("button", { name: "关闭音效" }).tap();
  await page.getByRole("button", { name: "我来玩" }).tap();
  await page.getByLabel("主角昵称").fill("小橙子");
  const photo = page.getByLabel("选择本机照片");
  await photo.setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("broken"),
  });
  await expect(page.getByRole("alert")).toBeVisible();
  const buffer = await page.locator(".brand-icon").screenshot();
  await photo.setInputFiles({
    name: "rabbit.png",
    mimeType: "image/png",
    buffer,
  });
  await expect(page.locator(".character-option image")).toHaveAttribute(
    "href",
    /^data:image\/jpeg/,
  );
  await page.screenshot({ path: info.outputPath("photo.png") });
  await start.tap();
  await expect(page.locator(".mission")).toContainText("小橙子");
  await expect(page.locator(".mission image, .player image")).toHaveCount(2);
  await page.getByRole("button", { name: "向上走" }).tap();
  await expect(page.getByTestId("maze")).toHaveAttribute("data-position", "0");
  await page.getByRole("button", { name: "给我一点提示" }).tap();
  await expect(page.locator(".hint-line")).toBeAttached();
  await page.screenshot({ path: info.outputPath("play.png") });
  const { size, route } = await readBoard(page);
  const cdp = await page.context().newCDPSession(page);
  let from = await center(page, 0, size);
  for (const edge of route.slice(0, 2)) {
    const to = await center(page, edge.cell, size);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [from],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [to],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(page.getByTestId("maze")).toHaveAttribute(
      "data-position",
      String(edge.cell),
    );
    from = to;
  }
  for (const step of route.slice(2))
    await page.getByRole("button", { name: labels[step.direction] }).tap();
  await expect(page.getByRole("dialog")).toContainText("小橙子");
  await expect(page.locator(".win-character image")).toHaveCount(1);
  await expect
    .poll(() => writes.map((data) => JSON.parse(data)))
    .toEqual([
      { completed: 2, muted: true },
      { completed: 3, muted: true },
    ]);
  await page.getByRole("button", { name: "换个小伙伴试试" }).tap();
  await page.getByRole("button", { name: "清除" }).tap();
  await expect(page.locator("image")).toHaveCount(0);
  await expect(page.locator(".mission")).toContainText("小主角");
  await page.getByLabel("主角昵称").fill("小丸子");
  await page.reload();
  await page.getByRole("button", { name: "我来玩" }).tap();
  await expect(page.getByLabel("主角昵称")).toHaveValue("");
  expect(errors).toEqual([]);
});

test("compact screens, no SDK, retry, and changing theme", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 550 });
  const errors = await openPackage(page);
  await expect(
    page.getByRole("status").filter({ hasText: "仅在本次" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /迷宫高手/ }).tap();
  await page.getByRole("button", { name: "蓝色海洋" }).tap();
  await page.getByRole("button", { name: "开始冒险" }).tap();
  await expect(page.locator(".game-topbar")).toContainText("蓝色海洋");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.getByRole("button", { name: "重新开始当前迷宫" }).tap();
  await page.getByRole("button", { name: "返回设置" }).tap();
  await page.getByRole("button", { name: /先练习拖动/ }).tap();
  await page.getByRole("button", { name: "开始冒险" }).tap();
  await expect(page.getByTestId("maze")).toHaveAttribute("data-cols", "4");
  expect(errors).toEqual([]);
});

test("corrupt SDK storage never overwritten", async ({ page }) => {
  await page.addInitScript(() =>
    Object.assign(window, {
      xhs: {
        launchOptions: { miniToolEnv: { buildVersion: 9460000 } },
        miniTool: {
          getStorage: async () => ({ data: "{bad" }),
          setStorage: async () => {
            document.title = "unexpected write";
          },
        },
      },
    }),
  );
  const errors = await openPackage(page);
  await expect(page.locator("#save-status")).toContainText("未能读取");
  await page.getByRole("button", { name: "关闭音效" }).tap();
  await expect(page).toHaveTitle(/迷路小森林/);
  expect(errors).toEqual([]);
});

test("static welcome without JS", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await openPackage(page);
  await expect(page.locator(".welcome")).toContainText("沿小路滑到终点");
  await page.close();
});

test("friends, explicit encrypted storage, reopen and clear", async ({
  page,
}) => {
  const records = new Map<string, string>();
  await page.exposeFunction(
    "readRecord",
    (key: string) => records.get(key) ?? "",
  );
  await page.exposeFunction(
    "writeRecord",
    (key: string, data: string | null) => {
      if (data === null) records.delete(key);
      else records.set(key, data);
    },
  );
  await page.addInitScript(() => {
    const w = window as any;
    w.xhs = {
      launchOptions: { miniToolEnv: { buildVersion: 9550001 } },
      miniTool: {
        getStorage: async ({ key, encrypt }: any) => ({
          data: encrypt ? await w.readRecord(key) : "",
        }),
        setStorage: async ({ key, data, encrypt }: any) => {
          if (!encrypt) throw Error("missing encryption");
          await w.writeRecord(key, data);
          return { errMsg: "setStorage:ok" };
        },
        removeStorage: async ({ key }: any) => {
          await w.writeRecord(key, null);
          return { errMsg: "removeStorage:ok" };
        },
      },
    };
  });
  const errors = await openPackage(page);
  const tap = async (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await tap("我来玩");
  await tap("小猫");
  await page.getByLabel("朋友昵称").fill("果果");
  await page.getByLabel("主角昵称").fill("橙橙");
  await expect(page.locator(".mission")).toContainText("帮橙橙找到果果");
  expect(records.size).toBe(0);
  const buffer = await page.locator(".brand-icon").screenshot();
  for (const label of ["选择本机照片", "选择朋友照片"]) {
    await page
      .getByLabel(label)
      .setInputFiles({ name: "test.png", mimeType: "image/png", buffer });
    await expect(
      page.getByRole("button", { name: "保存到本机" }),
    ).toBeEnabled();
  }
  await tap("保存到本机");
  await expect(page.locator(".family")).toContainText("已保存");
  await page.reload();
  await expect(page.getByLabel("朋友昵称")).toHaveValue("果果");
  await expect(page.locator(".maze-svg image")).toHaveCount(2);
  await tap("移除朋友照片");
  await expect(
    page.getByRole("button", { name: "小猫", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await tap("清除");
  await expect(page.locator(".family")).toContainText("已清除");
  expect(records.size).toBe(0);
  await page.reload();
  await tap("我来玩");
  await expect(page.getByLabel("朋友昵称")).toHaveValue("");
  await expect(page.locator("image")).toHaveCount(0);
  expect(errors).toEqual([]);
});
