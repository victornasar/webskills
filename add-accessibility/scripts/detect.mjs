#!/usr/bin/env node
/**
 * Read-only stack & accessibility tooling detector for add-accessibility.
 * Zero external dependencies. Never modifies package.json, lockfiles, or app files.
 *
 * Usage: node detect.mjs <target-directory>
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const VERSION = "1.0.0";

function usage() {
  console.error("usage: detect.mjs <target-directory>");
  process.exit(2);
}

const rawTarget = process.argv[2];
if (!rawTarget) usage();

const target = path.resolve(rawTarget);
if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
  console.error(`add-accessibility: target directory does not exist: ${target}`);
  process.exit(1);
}

// Self-hit guard: refuse to target this skill package root itself.
const skillMd = path.join(target, "SKILL.md");
if (fs.existsSync(skillMd)) {
  const head = fs.readFileSync(skillMd, "utf8").slice(0, 400);
  if (/^name:\s*add-accessibility\b/m.test(head)) {
    console.error("add-accessibility: refusing to run against the skill package directory itself.");
    process.exit(2);
  }
}

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function whichSafe(cmd) {
  try {
    const out = execFileSync("which", [cmd], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return out || null;
  } catch {
    return null;
  }
}

function cmdVersionSafe(cmd, args = ["--version"]) {
  try {
    const out = execFileSync(cmd, args, {
      encoding: "utf8",
      timeout: 3000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return out.split(/\r?\n/)[0] || null;
  } catch {
    return null;
  }
}

const pkgPath = path.join(target, "package.json");
const pkg = readJsonSafe(pkgPath);
const allDeps = {
  ...(pkg?.dependencies || {}),
  ...(pkg?.devDependencies || {}),
  ...(pkg?.peerDependencies || {}),
};

// Detect package manager
let packageManager = "unknown";
if (typeof pkg?.packageManager === "string") {
  const pm = pkg.packageManager.split("@")[0];
  if (["pnpm", "npm", "yarn", "bun"].includes(pm)) packageManager = pm;
}
if (packageManager === "unknown") {
  if (fs.existsSync(path.join(target, "pnpm-lock.yaml"))) packageManager = "pnpm";
  else if (fs.existsSync(path.join(target, "yarn.lock"))) packageManager = "yarn";
  else if (fs.existsSync(path.join(target, "bun.lockb")) || fs.existsSync(path.join(target, "bun.lock"))) packageManager = "bun";
  else if (fs.existsSync(path.join(target, "package-lock.json"))) packageManager = "npm";
}

// Detect framework & layout
const hasAppDir = fs.existsSync(path.join(target, "app"));
const hasSrcAppDir = fs.existsSync(path.join(target, "src", "app"));
const hasPagesDir = fs.existsSync(path.join(target, "pages")) || fs.existsSync(path.join(target, "src", "pages"));
const rootPrefix = hasSrcAppDir ? "src/" : "";

let framework = "unknown";
if (allDeps.next) {
  framework = hasAppDir || hasSrcAppDir ? "next-app-router" : hasPagesDir ? "next-pages" : "next";
} else if (allDeps.astro) {
  framework = "astro";
} else if (allDeps.svelte || allDeps["@sveltejs/kit"]) {
  framework = "svelte";
} else if (allDeps.vue || allDeps.nuxt) {
  framework = "vue";
} else if (allDeps.react) {
  framework = "react";
} else {
  const entries = fs.readdirSync(target);
  if (entries.some((f) => f.endsWith(".html") || f.endsWith(".htm"))) {
    framework = "static-html";
  }
}

// Detect installed accessibility & testing dependencies (read-only)
const A11Y_DEP_KEYS = [
  "@axe-core/playwright",
  "axe-core",
  "@playwright/test",
  "playwright",
  "vitest-axe",
  "jest-axe",
  "cypress-axe",
  "eslint-plugin-jsx-a11y",
  "eslint-config-next",
  "lighthouse",
  "@lhci/cli",
  "pa11y",
  "@storybook/addon-a11y",
  "@testing-library/react",
  "@testing-library/jest-dom",
  "vitest",
  "jest",
];

const installedDeps = {};
for (const key of A11Y_DEP_KEYS) {
  if (allDeps[key]) installedDeps[key] = allDeps[key];
}

// Detect Radix / shadcn / UI libraries
const hasShadcn = fs.existsSync(path.join(target, "components.json"));
const hasRadix = Object.keys(allDeps).some((k) => k.startsWith("@radix-ui/") || k === "radix-ui");

// Detect external CLIs on PATH (offline, no installs)
const externalTools = {
  node: { available: true, version: process.version },
  a11ytoolkit: (() => {
    const p = whichSafe("a11ytoolkit");
    return { available: Boolean(p), path: p, version: p ? cmdVersionSafe("a11ytoolkit", ["--version"]) : null };
  })(),
  uvx: (() => {
    const p = whichSafe("uvx");
    return { available: Boolean(p), path: p };
  })(),
  playwright: (() => {
    const localBin = path.join(target, "node_modules", ".bin", "playwright");
    const hasLocal = fs.existsSync(localBin);
    const p = hasLocal ? localBin : whichSafe("playwright");
    return { available: Boolean(p), local: hasLocal, path: p };
  })(),
  lighthouse: (() => {
    const localBin = path.join(target, "node_modules", ".bin", "lighthouse");
    const hasLocal = fs.existsSync(localBin);
    const p = hasLocal ? localBin : whichSafe("lighthouse");
    return { available: Boolean(p), local: hasLocal, path: p };
  })(),
};

// Inspect project .cursor/mcp.json if present (read-only)
const mcpConfigPath = path.join(target, ".cursor", "mcp.json");
const mcpConfig = readJsonSafe(mcpConfigPath);
const configuredMcpServers = mcpConfig?.mcpServers ? Object.keys(mcpConfig.mcpServers) : [];

const result = {
  detectorVersion: VERSION,
  target,
  packageName: pkg?.name || path.basename(target),
  packageManager,
  framework,
  layout: {
    rootPrefix,
    hasAppDir,
    hasSrcAppDir,
    hasComponentsUi: fs.existsSync(path.join(target, rootPrefix, "components", "ui")),
    hasFeaturesDir: fs.existsSync(path.join(target, rootPrefix, "features")),
    hasShadcn,
    hasRadix,
    hasAgentsMd: fs.existsSync(path.join(target, "AGENTS.md")),
    hasEslintConfig:
      fs.existsSync(path.join(target, "eslint.config.mjs")) ||
      fs.existsSync(path.join(target, "eslint.config.js")) ||
      fs.existsSync(path.join(target, "eslint.config.ts")),
    hasGuardrails: fs.existsSync(path.join(target, "eslint.guardrails.mjs")),
  },
  installedDeps,
  externalTools,
  configuredMcpServers,
  recommendations: {
    canRunStaticAudit: true,
    canRunPlaywrightAxe: Boolean(installedDeps["@axe-core/playwright"] && (installedDeps["@playwright/test"] || installedDeps.playwright)),
    canRunA11yToolkitCli: externalTools.a11ytoolkit.available,
    canRunLighthouse: externalTools.lighthouse.available,
    note: "Read-only detection complete. Do not modify package.json or lockfiles without explaining why.",
  },
};

console.log(JSON.stringify(result, null, 2));
