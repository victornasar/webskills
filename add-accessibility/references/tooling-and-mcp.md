# Tooling, External MCP Integrations & Testing Recipes

`add-accessibility` is designed to work **offline with zero required external dependencies**, while seamlessly reusing tools already installed in the target project and integrating optional open-source MCP/CLI engines when available.

> **Policy:** Never blindly install dependencies. Never modify `package.json` or lockfiles without explaining why and getting explicit approval (or when the user explicitly requests adding a test dependency).

---

## 1. Tooling Hierarchy (Detect → Reuse → Optional External)

Run `node <skill-dir>/scripts/detect.mjs <target-dir>` first. It inspects the target project (read-only) and prints a JSON capability inventory:

1. **Project-local tools (preferred when already installed):**
   - `@axe-core/playwright` + `@playwright/test` / `playwright`
   - `axe-core` / `vitest-axe` / `jest-axe` / `cypress-axe`
   - `eslint-plugin-jsx-a11y` (often bundled with `eslint-config-next`)
   - `lighthouse` / `@lhci/cli`
   - `@storybook/addon-a11y`
2. **Optional external engines (use when installed or configured in MCP; never mandatory):**
   - **`kinti/a11y-toolkit`** (primary external CLI/MCP engine)
   - **`weAAAre/a11y-agents-kit`** (selective screen-reader & color MCP servers)
   - **`CarlasHub/accessibility-audit-plugin`** (evidence/reporting reference & optional GitHub Action)
3. **Built-in offline fallback (always available):**
   - `<skill-dir>/scripts/static-audit.mjs` — zero-dependency Node.js static analyzer for HTML/JSX/TSX/CSS.
   - `<skill-dir>/scripts/report.mjs` — structured Markdown + JSON evidence report generator with the 55-criterion WCAG 2.2 A/AA ledger.

---

## 2. Optional External Engines (Attribution & Integration)

We do **not** fork or vendor these projects. All three are MIT-licensed open-source projects; users opt into them as external CLI/MCP tools.

### A. `kinti/a11y-toolkit` (Primary Optional CLI/MCP Engine)
- **Repository:** <https://github.com/kinti/a11y-toolkit> (MIT License, Jesús Quintana Fernández)
- **What it adds:** Static + rendered WCAG 2.2 audits (automated signals across 48/55 A/AA criteria, 34/37 W3C ACT rules), contrast over images (`a11y_contrast_image`), 320px reflow (`a11y_reflow`), keyboard-trap & skip-link checks (`a11y_keyboard`), form error checks (`a11y_forms`), hover dismissibility (`a11y_hover`), reduced motion (`a11y_reduced_motion`), forced colors (`a11y_forced_colors`), WebVTT caption checks (`a11y_vtt_check`), blindfold usability journeys (`blindfold-task` + `a11y_journey_verdict`), regression budgets (`budget`, `trace diff`, `a11y_snapshot` / `a11y_diff`), and sealed evidence packs (`a11y_evidence`, VPAT/OpenACR/SARIF/EARL).
- **Cursor / MCP Setup (optional):**
  ```json
  {
    "mcpServers": {
      "a11y-toolkit": {
        "command": "uvx",
        "args": ["--from", "a11y-toolkit", "a11y-toolkit-mcp"]
      }
    }
  }
  ```
  Or via npm launcher (requires Python 3.9+):
  ```json
  {
    "mcpServers": {
      "a11y-toolkit": {
        "command": "npx",
        "args": ["-y", "-p", "@kinti/a11y-toolkit", "a11y-toolkit-mcp"]
      }
    }
  }
  ```
- **CLI Examples (when `a11ytoolkit` or `uvx` is available):**
  ```bash
  a11ytoolkit audit --url http://localhost:3000 > audit.json
  a11ytoolkit dom http://localhost:3000
  a11ytoolkit reflow http://localhost:3000
  a11ytoolkit kbd http://localhost:3000
  a11ytoolkit pair "#767676" "#ffffff"
  a11ytoolkit budget --init --audit audit.json > budget.json
  a11ytoolkit budget --budget budget.json --audit next.json
  ```
- **Fallback when unavailable:** Use `static-audit.mjs` + project-local Playwright/axe-core + manual verification procedures.

### B. `weAAAre/a11y-agents-kit` (Selective Screen-Reader & Color MCPs)
- **Repository:** <https://github.com/weAAAre/a11y-agents-kit> (MIT License, weAAAre)
- **Selective rule:** Do **not** ask every user to install all 5 servers. Pick only what matches the OS and testing need:
  - **Cross-platform (Linux / macOS / Windows CI or dev):** `@weaaare/mcp-virtual-screen-reader-auditor` — headless browser + virtual screen reader (`virtual_start`, `virtual_next`, `virtual_perform`, `virtual_spoken_phrase_log`).
  - **macOS native VoiceOver:** `@weaaare/mcp-voiceover-auditor` — drives macOS VoiceOver via AppleScript (`check_setup`, `voiceover_start`, `voiceover_next`, `voiceover_spoken_phrase_log`). Requires macOS with VoiceOver + AppleScript enabled.
  - **Windows native NVDA:** `@weaaare/mcp-nvda-auditor` — drives NVDA via Guidepup (`check_setup`, `nvda_start`, `nvda_perform`, `nvda_spoken_phrase_log`). Requires Windows with NVDA installed.
  - **Color/CVD/token audits (optional):** `@weaaare/mcp-a11y-color` — WCAG contrast, 8 CVD simulations, palette/token matrix.
- **Cursor `.cursor/mcp.json` snippet (pick only what you need):**
  ```json
  {
    "mcpServers": {
      "virtual-screen-reader-auditor": {
        "command": "npx",
        "args": ["-y", "@weaaare/mcp-virtual-screen-reader-auditor"]
      }
    }
  }
  ```
- **Limitation:** Programmatic screen-reader MCPs are a fast feedback loop; they do not replace manual testing with real assistive-technology users.

### C. `CarlasHub/accessibility-audit-plugin` (Evidence Model Reference & Optional CI Action)
- **Repository:** <https://github.com/CarlasHub/accessibility-audit-plugin> (MIT License, CarlasHub)
- **Concepts adopted in our reporting model:**
  - Account for all **55 active WCAG 2.2 Level A & AA criteria** (never count removed 4.1.1; never infer pass from zero automated errors).
  - Separate **confirmed automated failures**, **potential barriers / review candidates**, **coverage blockers**, and **manual verification required**.
  - Separate **severity / user impact** (Critical, Serious, Moderate, Minor) from WCAG level and evidence confidence.
  - Consolidate repeated component-level findings rather than flooding reports with duplicate page rows.
  - Test **200% text resize** and **320px reflow** as distinct checks.
- **Optional CI integration:** Teams wanting a reusable GitHub Actions workflow with HTML/XLSX/SARIF/screenshot artifacts can reference `CarlasHub/accessibility-audit-plugin/.github/workflows/reusable-accessibility-audit.yml@v1` directly in `.github/workflows/`.

---

## 3. Project-Local Testing Recipes

### Playwright + `@axe-core/playwright` (when already installed)
```ts
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("home page has no WCAG 2.2 AA axe-core violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
```

### Keyboard-Only Testing Protocol
1. Unplug/ignore the mouse. Start at the address bar and press `Tab`.
2. Verify the first focusable item is a visible **Skip to main content** link that moves focus into `<main>`.
3. `Tab` through the entire page (and `Shift+Tab` back):
   - Every interactive element is reachable and has a clearly visible focus indicator (**2.4.7**).
   - Focus order matches logical visual order (**2.4.3**).
   - No focused element is completely hidden behind sticky headers/footers/banners (**2.4.11**).
   - No keyboard traps (**2.1.2**).
4. Operate interactive widgets:
   - Buttons activate with `Enter` and `Space`; links with `Enter`.
   - Dialogs trap focus while open, close on `Escape`, and return focus to the trigger.
   - Menus, tabs, and disclosures respond to expected APG keys (`Escape`, `Arrow*`, `Home`/`End`).
   - Forms validate, announce errors, and allow correction without a mouse.

### Responsive, Zoom & Reflow Testing Protocol
Test at three distinct configurations (do not conflate 200% text resize with 320px reflow):
1. **Desktop baseline:** `1440×900` (or `1280×800`).
2. **Mobile viewport:** `390×844` — verify touch targets >= 24×24 CSS px (**2.5.8**), portrait & landscape orientation (**1.3.4**).
3. **320px Reflow (1.4.10):** `320×568` (or 1280px at 400% zoom) — verify no horizontal page scroll, no clipped/overlapping text, and all functionality remains operable.
4. **200% Text Resize (1.4.4):** Increase root font size / browser text zoom to 200% — verify no truncated labels, overlapping controls, or hidden buttons.
5. **Text Spacing (1.4.12):** Apply `line-height: 1.5; letter-spacing: 0.12em; word-spacing: 0.16em;` and `margin-bottom: 2em` on paragraphs — verify no clipping.
6. **Reduced Motion:** Emulate `prefers-reduced-motion: reduce` (Playwright `page.emulateMedia({ reducedMotion: "reduce" })`) — verify non-essential animations stop.

### Lighthouse (when available)
- Useful as a quick supplementary check (`npx lighthouse <url> --only-categories=accessibility --output=json`), not a standalone conformance verdict. Remember Lighthouse runs a subset of axe-core rules on initial load only (it does not test modals, form error states, or keyboard flows).

### Regression Comparisons
- Save the JSON output from `static-audit.mjs` (or `a11ytoolkit budget` / Playwright snapshots) as a baseline, then diff new runs against the baseline before merging or releasing.
- Every remediated issue should get a targeted regression test (Playwright keyboard/axe test, Vitest/Jest component test, or ESLint rule) so the barrier cannot silently return.
