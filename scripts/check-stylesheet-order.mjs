import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { argv } from "node:process";
import { URL } from "node:url";
import { JSDOM } from "jsdom";

const outDir = argv[2] ?? "dist";
const manifest = JSON.parse(
  readFileSync(join(outDir, ".vite/manifest.json"), "utf8"),
);
const globalFile = manifest["src/styles/index.scss"]?.file;
assert.ok(
  globalFile,
  "Missing standalone global stylesheet in the build manifest",
);

const html = readFileSync(join(outDir, "index.html"), "utf8");
const { document } = new JSDOM(html, { url: "https://example.test/" }).window;
const styles = [...document.querySelectorAll('link[rel~="stylesheet"]')];
const globalLinks = styles.filter((link) =>
  new URL(link.href).pathname.endsWith(`/${globalFile}`),
);
assert.equal(
  globalLinks.length,
  1,
  "Expected one link to the global stylesheet",
);
assert.equal(
  styles[0],
  globalLinks[0],
  "Global stylesheet must precede component stylesheets",
);
