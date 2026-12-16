// Release only the allowlisted files, never the web build or source tree.
import {
  copyFileSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";

const dir = "dist-minitool";
const zip = resolve("little-maze-minitool.zip");
const files = ["index.html", "maze.css", "maze.js"];
copyFileSync("src/minitool/index.html", dir + "/index.html");
assert.deepEqual(readdirSync(dir).sort(), files);
const [html, css, js] = files.map((name) =>
  readFileSync(dir + "/" + name, "utf8"),
);
assert.match(html, /<script defer src="\.\/maze\.js"><\/script>/);
assert.match(html, /href="\.\/maze\.css"/);
assert.doesNotMatch(
  html,
  /<script(?! defer src="\.\/maze\.js">)|<iframe|<object|<base |\son\w+\s*=|javascript:|https?:/i,
);
assert.doesNotMatch(css, /@import|url\(\s*["']?(?:https?:|\/\/)/i);
assert.doesNotMatch(
  js,
  /\b(?:fetch|eval|import)\s*\(|new Function\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|serviceWorker|requestFullscreen|WebAssembly|window\.open\s*\(/,
);
assert.doesNotMatch(
  html + css + js,
  /伊一|yiyi|data:image\/[^;]+;base64,[A-Za-z0-9+/]{128}/i,
);
rmSync(zip, { force: true });
execFileSync("zip", ["-X", "-q", "-9", zip, ...files], { cwd: dir });
assert.deepEqual(
  execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).trim().split("\n"),
  files,
);
assert.ok(statSync(zip).size <= 10 * 1024 * 1024, "ZIP exceeds 10 MiB");
console.log("小工具 ZIP 校验通过", zip, statSync(zip).size, "bytes");
