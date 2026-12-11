#!/usr/bin/env bash
# Source of truth for Clerk CLI init + shadcn theme package. Invoked by bin/webskills.
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "usage: init.sh <absolute-target-directory>" >&2
  exit 2
fi

TARGET="$1"

if [[ "$TARGET" != /* ]]; then
  echo "add-clerk: target must be an absolute path (got: $TARGET)" >&2
  exit 2
fi

if [[ ! -d "$TARGET" ]]; then
  echo "add-clerk: target directory does not exist: $TARGET" >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "add-clerk: node is required but was not found on PATH" >&2
  exit 1
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "add-clerk: pnpm is required but was not found on PATH" >&2
  exit 1
fi

if grep -q '"@clerk/nextjs"' "$TARGET/package.json" 2>/dev/null; then
  echo "add-clerk: @clerk/nextjs already in package.json — Clerk appears initialized. Aborting." >&2
  exit 1
fi

for f in proxy.ts middleware.ts src/proxy.ts src/middleware.ts; do
  if [[ -e "$TARGET/$f" ]]; then
    echo "add-clerk: $f already exists — merging into an existing proxy/middleware is unsupported. Aborting." >&2
    exit 1
  fi
done

cd "$TARGET"

# Locked init: accountless temporary keys → .env.local; --no-skills keeps agent skills out of global dirs.
pnpm dlx clerk@latest init --framework next --pm pnpm --accountless --no-skills -y

# shadcn theme package, only when shadcn is initialized. core-js (transitive) has a banner-only
# postinstall; pnpm's strict build check would fail the add, so keep it ignored without failing.
if [[ -f components.json ]]; then
  pnpm add @clerk/ui --config.strict-dep-builds=false

  if [[ -d src/app ]]; then APP_DIR=src/app; else APP_DIR=app; fi
  # Exact-match edits: if the Clerk CLI changes how it writes these files, abort instead of half-editing.
  node -e '
const fs = require("fs");
const [layout, css] = process.argv.slice(1);
const fail = (msg) => { console.error("add-clerk: " + msg + " Aborting."); process.exit(1); };
let l = fs.readFileSync(layout, "utf8");
let c = fs.readFileSync(css, "utf8");
const PROVIDER_IMPORT = "import { ClerkProvider } from \"@clerk/nextjs\";\n";
const TW = "@import \"tailwindcss\";\n";
if (l.split("<ClerkProvider>").length !== 2 || !l.includes(PROVIDER_IMPORT)) fail(`${layout} has no single bare <ClerkProvider> from the Clerk CLI.`);
if (c.split(TW).length !== 2) fail(`${css} has no single @import "tailwindcss"; line.`);
l = l
  .replace(PROVIDER_IMPORT, PROVIDER_IMPORT + "import { shadcn } from \"@clerk/ui/themes\";\n")
  .replace("<ClerkProvider>", "<ClerkProvider appearance={{ theme: shadcn }}>");
c = c.replace(TW, TW + "@import \"@clerk/ui/themes/shadcn.css\";\n");
fs.writeFileSync(layout, l);
fs.writeFileSync(css, c);
' "$APP_DIR/layout.tsx" "$APP_DIR/globals.css"
fi

pnpm dlx clerk@latest doctor

echo "add-clerk: Clerk initialized on an unclaimed accountless app$( [[ -f components.json ]] && echo ', shadcn theme applied' ); doctor passed"
