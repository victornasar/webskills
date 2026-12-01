#!/usr/bin/env node
/**
 * Evidence report generator for add-accessibility.
 * Consumes JSON output from static-audit.mjs (and optional detect.mjs JSON)
 * and produces a structured Markdown or JSON report with all 55 active WCAG 2.2 A/AA criteria.
 *
 * Never infers "Passed" from zero automated findings. Never fabricates unexecuted checks.
 *
 * Usage:
 *   node report.mjs --audit <static-audit.json> [--detect <detect.json>] [--mode Audit] [--format md|json] [--out <file>]
 */

import fs from "node:fs";
import path from "node:path";

const VERSION = "1.0.0";

// All 55 active WCAG 2.2 Level A & AA success criteria (4.1.1 removed in WCAG 2.2)
const WCAG_22_AA_CRITERIA = [
  ["1.1.1", "A", "Non-text Content"],
  ["1.2.1", "A", "Audio-only and Video-only (Prerecorded)"],
  ["1.2.2", "A", "Captions (Prerecorded)"],
  ["1.2.3", "A", "Audio Description or Media Alternative (Prerecorded)"],
  ["1.2.4", "AA", "Captions (Live)"],
  ["1.2.5", "AA", "Audio Description (Prerecorded)"],
  ["1.3.1", "A", "Info and Relationships"],
  ["1.3.2", "A", "Meaningful Sequence"],
  ["1.3.3", "A", "Sensory Characteristics"],
  ["1.3.4", "AA", "Orientation"],
  ["1.3.5", "AA", "Identify Input Purpose"],
  ["1.4.1", "A", "Use of Color"],
  ["1.4.2", "A", "Audio Control"],
  ["1.4.3", "AA", "Contrast (Minimum)"],
  ["1.4.4", "AA", "Resize Text"],
  ["1.4.5", "AA", "Images of Text"],
  ["1.4.10", "AA", "Reflow"],
  ["1.4.11", "AA", "Non-text Contrast"],
  ["1.4.12", "AA", "Text Spacing"],
  ["1.4.13", "AA", "Content on Hover or Focus"],
  ["2.1.1", "A", "Keyboard"],
  ["2.1.2", "A", "No Keyboard Trap"],
  ["2.1.4", "A", "Character Key Shortcuts"],
  ["2.2.1", "A", "Timing Adjustable"],
  ["2.2.2", "A", "Pause, Stop, Hide"],
  ["2.3.1", "A", "Three Flashes or Below Threshold"],
  ["2.4.1", "A", "Bypass Blocks"],
  ["2.4.2", "A", "Page Titled"],
  ["2.4.3", "A", "Focus Order"],
  ["2.4.4", "A", "Link Purpose (In Context)"],
  ["2.4.5", "AA", "Multiple Ways"],
  ["2.4.6", "AA", "Headings and Labels"],
  ["2.4.7", "AA", "Focus Visible"],
  ["2.4.11", "AA", "Focus Not Obscured (Minimum)"],
  ["2.5.1", "A", "Pointer Gestures"],
  ["2.5.2", "A", "Pointer Cancellation"],
  ["2.5.3", "A", "Label in Name"],
  ["2.5.4", "A", "Motion Actuation"],
  ["2.5.7", "AA", "Dragging Movements"],
  ["2.5.8", "AA", "Target Size (Minimum)"],
  ["3.1.1", "A", "Language of Page"],
  ["3.1.2", "AA", "Language of Parts"],
  ["3.2.1", "A", "On Focus"],
  ["3.2.2", "A", "On Input"],
  ["3.2.3", "AA", "Consistent Navigation"],
  ["3.2.4", "AA", "Consistent Identification"],
  ["3.2.6", "A", "Consistent Help"],
  ["3.3.1", "A", "Error Identification"],
  ["3.3.2", "A", "Labels or Instructions"],
  ["3.3.3", "AA", "Error Suggestion"],
  ["3.3.4", "AA", "Error Prevention (Legal, Financial, Data)"],
  ["3.3.7", "A", "Redundant Entry"],
  ["3.3.8", "AA", "Accessible Authentication (Minimum)"],
  ["4.1.2", "A", "Name, Role, Value"],
  ["4.1.3", "AA", "Status Messages"],
];

const args = process.argv.slice(2);
let auditPath = null;
let detectPath = null;
let mode = "Audit";
let format = "md";
let outPath = null;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--audit" && args[i + 1]) auditPath = args[++i];
  else if (a === "--detect" && args[i + 1]) detectPath = args[++i];
  else if (a === "--mode" && args[i + 1]) mode = args[++i];
  else if (a === "--format" && args[i + 1]) format = args[++i];
  else if (a === "--out" && args[i + 1]) outPath = args[++i];
  else {
    console.error(`Unknown argument: ${a}`);
    process.exit(1);
  }
}

if (!auditPath) {
  console.error("usage: report.mjs --audit <static-audit.json> [--detect <detect.json>] [--mode Audit] [--format md|json] [--out <file>]");
  process.exit(1);
}

const audit = JSON.parse(fs.readFileSync(path.resolve(auditPath), "utf8"));
const detect = detectPath ? JSON.parse(fs.readFileSync(path.resolve(detectPath), "utf8")) : null;

// Map findings to WCAG criterion codes
const findingsByCriterion = new Map();
for (const f of audit.findings || []) {
  const codes = (f.wcag || "").match(/\b\d\.\d\.\d{1,2}\b/g) || [];
  for (const code of codes) {
    if (!findingsByCriterion.has(code)) findingsByCriterion.set(code, []);
    findingsByCriterion.get(code).push(f);
  }
}

// Build 55-criterion ledger. Never mark "Passed" from automated checks alone.
const criterionLedger = WCAG_22_AA_CRITERIA.map(([code, level, name]) => {
  const matched = findingsByCriterion.get(code) || [];
  let status = "Manual verification required";
  if (matched.some((f) => f.status === "Confirmed automated failure")) {
    status = "Confirmed automated failure";
  } else if (matched.some((f) => f.status === "Potential barrier")) {
    status = "Potential barrier";
  }
  return {
    criterion: code,
    level,
    name,
    status,
    findingIds: matched.map((f) => f.id),
  };
});

const structured = {
  reportVersion: VERSION,
  generatedAt: new Date().toISOString(),
  mode,
  scope: {
    target: audit.target,
    framework: detect?.framework || "not detected",
    packageManager: detect?.packageManager || "not detected",
    filesTested: audit.filesScanned || [],
    standard: "WCAG 2.2 Level A & AA (55 active criteria; 4.1.1 removed)",
    overallConformanceVerdict: "Not determined (manual verification required)",
  },
  toolsExecuted: [
    {
      name: audit.tool || "add-accessibility/scripts/static-audit.mjs",
      version: audit.toolVersion || "1.0.0",
      executed: true,
    },
    ...(detect
      ? [
          {
            name: "add-accessibility/scripts/detect.mjs",
            version: detect.detectorVersion || "1.0.0",
            executed: true,
          },
        ]
      : []),
  ],
  statusCounts: audit.summary?.statusCounts || {},
  findings: audit.findings || [],
  criterionLedger,
  manualTestingRequired: [
    "Keyboard-only traversal (Tab, Shift+Tab, Enter, Space, Escape, arrow keys) and focus order (2.1.1, 2.1.2, 2.4.3)",
    "Focus indicator visibility (2.4.7) and focus not obscured by sticky bars/modals (2.4.11)",
    "Screen-reader verification (VoiceOver / NVDA / Virtual SR) for reading order, announcements, and live regions (1.3.2, 4.1.2, 4.1.3)",
    "200% text resize (1.4.4), 320 CSS px reflow (1.4.10), and WCAG text spacing (1.4.12)",
    "Rendered color contrast over images/gradients and non-text UI contrast >= 3:1 (1.4.3, 1.4.11)",
    "Alt text quality, heading/label clarity, link purpose, error suggestions, and reduced motion",
  ],
  knownLimitations: [
    ...(audit.knownLimitations || []),
    "No live browser, screen-reader, or human usability tests are claimed by this script unless separately executed and attached.",
  ],
};

let outText;
if (format === "json") {
  outText = JSON.stringify(structured, null, 2);
} else {
  const lines = [
    "# Accessibility Audit Report",
    "",
    "> **Notice:** Automated checks detect only a subset of WCAG 2.2 Level A & AA barriers. Passing automated checks is **not** proof of WCAG conformance or legal compliance.",
    "",
    "## Audit Scope",
    "",
    `- **Target:** \`${structured.scope.target}\``,
    `- **Mode:** ${structured.mode}`,
    `- **Framework / PM:** ${structured.scope.framework} / ${structured.scope.packageManager}`,
    `- **Standard:** ${structured.scope.standard}`,
    `- **Overall Conformance Verdict:** ${structured.scope.overallConformanceVerdict}`,
    `- **Generated:** ${structured.generatedAt}`,
    "",
    "## Files / Pages Tested",
    "",
    ...(structured.scope.filesTested.length
      ? structured.scope.filesTested.map((f) => `- \`${f}\``)
      : ["- None"]),
    "",
    "## Tools & Versions Executed",
    "",
    "| Tool | Version | Executed |",
    "| --- | --- | --- |",
    ...structured.toolsExecuted.map((t) => `| \`${t.name}\` | \`${t.version}\` | ${t.executed ? "Yes" : "No"} |`),
    "",
    "## Status Summary",
    "",
    "| Status | Count |",
    "| --- | --- |",
    ...Object.entries(structured.statusCounts).map(([k, v]) => `| ${k} | ${v} |`),
    "",
    "## Findings",
    "",
  ];

  if (structured.findings.length === 0) {
    lines.push("No automated static findings were detected in the scanned files. Manual verification is still required.");
    lines.push("");
  } else {
    for (const f of structured.findings) {
      lines.push(`### ${f.id} — ${f.title}`);
      lines.push(`- **Status:** ${f.status}`);
      lines.push(`- **Severity & User Impact:** ${f.severity} — ${f.userImpact}`);
      lines.push(`- **WCAG Criterion:** ${f.wcag}`);
      lines.push(`- **Affected Page & Component:** \`${f.file}:${f.line}\` (\`${f.component}\`)`);
      lines.push(`- **Evidence:** \`${f.evidence}\``);
      lines.push(`- **Root Cause:** ${f.rootCause}`);
      lines.push(`- **Recommended Correction:** ${f.recommendation}`);
      lines.push(`- **Actual Code Changes:** ${f.actualCodeChanges}`);
      lines.push(`- **Regression Test:** ${f.regressionTest}`);
      lines.push(`- **Verification Result:** ${f.verificationResult}`);
      lines.push("");
    }
  }

  lines.push("## WCAG 2.2 Level A & AA Criterion Ledger (55 Active Criteria)");
  lines.push("");
  lines.push("| Criterion | Level | Name | Status | Findings |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const c of criterionLedger) {
    lines.push(`| ${c.criterion} | ${c.level} | ${c.name} | ${c.status} | ${c.findingIds.join(", ") || "—"} |`);
  }
  lines.push("");
  lines.push("## Manual Testing Still Required");
  lines.push("");
  for (const item of structured.manualTestingRequired) {
    lines.push(`- [ ] ${item}`);
  }
  lines.push("");
  lines.push("## Known Limitations");
  lines.push("");
  for (const lim of structured.knownLimitations) {
    lines.push(`- ${lim}`);
  }
  lines.push("");
  outText = lines.join("\n");
}

if (outPath) {
  fs.writeFileSync(path.resolve(outPath), outText, "utf8");
} else {
  console.log(outText);
}
