#!/usr/bin/env bash
# Source of truth for shadcn init + core component add. Invoked by bin/webskills.
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "usage: init.sh <absolute-target-directory>" >&2
  exit 2
fi

TARGET="$1"

if [[ "$TARGET" != /* ]]; then
  echo "add-shadcn: target must be an absolute path (got: $TARGET)" >&2
  exit 2
fi

if [[ ! -d "$TARGET" ]]; then
  echo "add-shadcn: target directory does not exist: $TARGET" >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "add-shadcn: node is required but was not found on PATH" >&2
  exit 1
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "add-shadcn: pnpm is required but was not found on PATH" >&2
  exit 1
fi

if [[ -f "$TARGET/components.json" ]]; then
  echo "add-shadcn: components.json already exists — shadcn appears initialized. Aborting." >&2
  exit 1
fi

# Locked init: CLI v4 defaults → style radix-nova, baseColor neutral, cssVariables true, rsc true, oklch theme.
pnpm dlx shadcn@latest init -d --base radix --css-variables --no-monorepo -y -c "$TARGET"

# Fixed core primitives. form omitted: current registry yields no files.
COMPONENTS=(
  button
  input
  label
  card
  dialog
  dropdown-menu
  separator
  sonner
  skeleton
)

pnpm dlx shadcn@latest add "${COMPONENTS[@]}" -y -c "$TARGET"

# Mount the sonner Toaster once in the root layout. Exact-match edit: a layout create-next-app or
# shadcn no longer writes this way aborts here, so upstream drift surfaces instead of a half-edit.
cd "$TARGET"
if [[ -d src/app ]]; then LAYOUT=src/app/layout.tsx; else LAYOUT=app/layout.tsx; fi
node -e '
const fs = require("fs");
const file = process.argv[1];
let src = fs.readFileSync(file, "utf8");
if (src.includes("@/components/ui/sonner")) process.exit(0);
const BODY = "<body>{children}</body>";
const UTILS = "import { cn } from \"@/lib/utils\";\n";
if (src.split(BODY).length !== 2 || !src.includes(UTILS)) {
  console.error(`add-shadcn: ${file} does not match the shadcn baseline (expected one ${BODY} and the cn import). Aborting.`);
  process.exit(1);
}
src = src
  .replace(UTILS, UTILS + "import { Toaster } from \"@/components/ui/sonner\";\n")
  .replace(BODY, "<body>\n        {children}\n        <Toaster />\n      </body>");
fs.writeFileSync(file, src);
' "$LAYOUT"

echo "add-shadcn: initialized components.json, added ${COMPONENTS[*]}, mounted <Toaster /> in $LAYOUT"
