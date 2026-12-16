import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { connect } from "./container.ts";

function bridge(
  t: import("node:test").TestContext,
  version: string,
  stored: string | null,
) {
  const reads: string[] = [];
  const writes: string[] = [];
  const messages: string[] = [];
  const miniTool = {
    getLaunchOptions: async () => ({ miniToolEnv: { buildVersion: version } }),
    getStorage: async ({ key }: { key: string }) => {
      reads.push(key);
      return { data: stored };
    },
    setStorage: async ({ data }: { data: string }) => {
      writes.push(data);
      return { errMsg: "setStorage:ok" };
    },
  };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { xhs: { miniTool } },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "window");
  });
  return {
    reads,
    writes,
    messages,
    miniTool,
    load: () => connect((s) => messages.push(s)),
  };
}

test("unknown and pre-9.46 versions use memory only", async (t) => {
  for (const version of ["", "invalid", "9459999"]) {
    const api = bridge(t, version, "");
    const prefs = await api.load();
    prefs.save("completed", 1);
    await setImmediate();
    assert.deepEqual(api.reads, []);
    assert.deepEqual(api.writes, []);
    assert.match(api.messages[0], /本次/);
  }
});

test("empty and null storage work as new records", async (t) => {
  for (const stored of ["", null]) {
    const api = bridge(t, "9460000", stored);
    const prefs = await api.load();
    assert.equal(prefs.completed, 0);
    prefs.save("muted", 1);
    await setImmediate();
    assert.deepEqual(JSON.parse(api.writes[0]), { completed: 0, muted: true });
  }
});

test("malformed data is never overwritten", async (t) => {
  for (const stored of ["bad", "null", '{"muted":false,"completed":-1}']) {
    const api = bridge(t, "9550003", stored);
    const prefs = await api.load();
    prefs.save("completed", 1);
    await setImmediate();
    assert.deepEqual(api.writes, []);
    assert.match(api.messages[0], /未能读取/);
  }
});

test("only game preferences are saved; rejected writes report failure and allow retry", async (t) => {
  const api = bridge(t, "9550002", '{"completed":5,"muted":true,"extra":1}');
  const prefs = await api.load();
  assert.equal(prefs.completed, 5);
  assert.equal(prefs.muted, true);
  const write = api.miniTool.setStorage;
  api.miniTool.setStorage = async () => {
    throw new Error("denied");
  };
  prefs.save("muted", 0);
  await setImmediate();
  assert.match(api.messages[0], /未能确认保存/);
  api.miniTool.setStorage = write;
  prefs.save("completed", 6);
  await setImmediate();
  assert.deepEqual(JSON.parse(api.writes[0]), { completed: 6, muted: false });
  assert.equal(api.messages[1], "");
});

test("family uses an independent encrypted record and can be removed", async (t) => {
  const api = bridge(t, "9550001", "");
  const family = {
    hero: { name: "小云", photo: "" },
    friend: { name: "圆圆", photo: "", animal: "bear" as const },
  };
  const record = "forest-family-v1";
  let saved = "";
  Object.assign(api.miniTool, {
    getStorage: async ({
      key,
      encrypt,
    }: {
      key: string;
      encrypt?: boolean;
    }) => {
      if (key !== record) return { data: "" };
      assert.equal(encrypt, true);
      return { data: saved };
    },
    setStorage: async ({
      key,
      data,
      encrypt,
    }: {
      key: string;
      data: string;
      encrypt?: boolean;
    }) => {
      assert.equal(key, record);
      assert.equal(encrypt, true);
      saved = data;
      return { errMsg: "setStorage:ok" };
    },
    removeStorage: async ({ key }: { key: string }) => {
      assert.equal(key, record);
      saved = "";
      return { errMsg: "removeStorage:ok" };
    },
  });
  const prefs = await api.load();
  assert.ok(prefs.family);
  assert.equal(prefs.family.saved, undefined);
  await prefs.family.write(family);
  assert.deepEqual((await api.load()).family?.saved, family);
  await prefs.family.write(null);
  assert.equal(saved, "");
  saved = JSON.stringify({
    ...family,
    hero: { name: "", photo: "https://example.com/photo" },
  });
  assert.equal((await api.load()).family, undefined);
  assert.match(api.messages.at(-1)!, /角色读取失败/);
});
