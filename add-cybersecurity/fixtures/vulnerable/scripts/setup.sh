#!/usr/bin/env bash
# add-cybersecurity-fixture: intentionally vulnerable
set -euo pipefail

# Unpinned executable fetched and run at install time.
pnpm dlx shadcn@latest init -d -y
# Build-script review gate disabled for every dependency.
pnpm add some-package --config.strict-dep-builds=false
