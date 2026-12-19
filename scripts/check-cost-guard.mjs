import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// Cloudflare Pages bills a Worker for request-time Next features.
// This check fails the pull request before those files can ship.
const ROOT = process.cwd();
const SKIP_DIRS = new Set([
  ".git",
  ".next",
  "node_modules",
  "out",
  "coverage",
  "playwright-report",
  "test-results",
  "blob-report",
]);
const CODE_EXT = /\.(?:[cm]?[jt]sx?)$/;
const PROXY_FILES = [
  "middleware.ts",
  "middleware.js",
  "middleware.mjs",
  "proxy.ts",
  "proxy.js",
  "proxy.mjs",
];
const FORCE_DYNAMIC = /force-dynamic/;
const NEXT_IMAGE_IMPORT = /from\s+["']next\/image["']|require\(\s*["']next\/image["']\s*\)/;
const UNOPTIMIZED_TRUE = /unoptimized\s*:\s*true/;
const CONFIG_FILES = [
  "next.config.ts",
  "next.config.js",
  "next.config.mjs",
  "next.config.cjs",
];

const failures = [];

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const info = statSync(full);
    if (info.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

for (const dir of [ROOT, join(ROOT, "src")]) {
  if (!existsSync(dir)) continue;
  for (const name of PROXY_FILES) {
    const full = join(dir, name);
    if (existsSync(full) && statSync(full).isFile()) {
      failures.push(
        `${relative(ROOT, full)} runs on each request. Static hosting cannot use middleware or proxy.`,
      );
    }
  }
}

const files = walk(ROOT);

for (const full of files) {
  if (!CODE_EXT.test(full)) continue;
  const rel = relative(ROOT, full);
  if (rel === join("scripts", "check-cost-guard.mjs")) continue;
  const text = readFileSync(full, "utf8");
  if (FORCE_DYNAMIC.test(text)) {
    failures.push(
      `${rel} sets force-dynamic. That turns the route into request-time SSR.`,
    );
  }
}

const configPath = CONFIG_FILES.map((name) => join(ROOT, name)).find((full) =>
  existsSync(full),
);
const configText = configPath ? readFileSync(configPath, "utf8") : "";
const imagesGuarded = UNOPTIMIZED_TRUE.test(configText);

if (!configPath) {
  failures.push("Missing next.config. Image optimization must stay disabled.");
} else if (!imagesGuarded) {
  failures.push(
    `${relative(ROOT, configPath)} must set images.unoptimized to true. Default Next image optimization needs a server.`,
  );
}

for (const full of files) {
  if (!CODE_EXT.test(full)) continue;
  const rel = relative(ROOT, full);
  if (rel === join("scripts", "check-cost-guard.mjs")) continue;
  const text = readFileSync(full, "utf8");
  if (NEXT_IMAGE_IMPORT.test(text) && !imagesGuarded) {
    failures.push(
      `${rel} imports next/image while image optimization is unguarded.`,
    );
  }
}

if (failures.length > 0) {
  console.error("Cost guard failed:");
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(
  "Cost guard passed: no middleware or proxy, no force-dynamic SSR, image optimization stays off.",
);
