#!/usr/bin/env node
/**
 * Deterministic, zero-dependency static accessibility analyzer for HTML, JSX, TSX, and CSS.
 * Runs completely offline. Never modifies files.
 *
 * Usage:
 *   node static-audit.mjs <target-path> [--format json|md] [--baseline <baseline.json>] [--out <file>]
 *
 * Exit codes:
 *   0 = ran cleanly (and no new regressions if --baseline supplied)
 *   1 = execution / usage error
 *   2 = regression detected against --baseline
 */

import fs from "node:fs";
import path from "node:path";

const TOOL_NAME = "add-accessibility/scripts/static-audit.mjs";
const TOOL_VERSION = "1.0.0";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".next",
  ".git",
  "dist",
  "build",
  "out",
  "coverage",
  ".turbo",
  ".vercel",
]);

const SCANNABLE_EXTS = new Set([".html", ".htm", ".jsx", ".tsx", ".css"]);

// Parse CLI args
const args = process.argv.slice(2);
let targetArg = null;
let format = "json";
let baselinePath = null;
let outPath = null;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--format" && args[i + 1]) {
    format = args[++i];
  } else if (a === "--baseline" && args[i + 1]) {
    baselinePath = args[++i];
  } else if (a === "--out" && args[i + 1]) {
    outPath = args[++i];
  } else if (!a.startsWith("--") && !targetArg) {
    targetArg = a;
  } else {
    console.error(`Unknown argument: ${a}`);
    process.exit(1);
  }
}

if (!targetArg) {
  console.error("usage: static-audit.mjs <target-path> [--format json|md] [--baseline <file.json>] [--out <file>]");
  process.exit(1);
}

const target = path.resolve(targetArg);
if (!fs.existsSync(target)) {
  console.error(`add-accessibility: target does not exist: ${target}`);
  process.exit(1);
}

// Collect files
function collectFiles(entry) {
  const stat = fs.statSync(entry);
  if (stat.isFile()) {
    return SCANNABLE_EXTS.has(path.extname(entry).toLowerCase()) ? [entry] : [];
  }
  const files = [];
  for (const item of fs.readdirSync(entry, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(item.name)) continue;
    const full = path.join(entry, item.name);
    if (item.isDirectory()) {
      files.push(...collectFiles(full));
    } else if (item.isFile() && SCANNABLE_EXTS.has(path.extname(item.name).toLowerCase())) {
      files.push(full);
    }
  }
  return files.sort();
}

// Contrast helpers (WCAG 2.2 relative luminance)
function parseHexColor(hex) {
  if (!hex || typeof hex !== "string") return null;
  let clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    clean = clean.split("").map((c) => c + c).join("");
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance({ r, g, b }) {
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatio(hex1, hex2) {
  const c1 = parseHexColor(hex1);
  const c2 = parseHexColor(hex2);
  if (!c1 || !c2) return null;
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function getAttr(tagStr, attrName) {
  // Matches attr="val", attr='val', attr={"val"}, attr={'val'}, or boolean attr
  const re = new RegExp(`(?:^|\\s)${attrName}(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*["'\`]([^"'\`]*)["'\`]\\s*\\}|\\{([^}]*)\\}))?(?=\\s|/?>|$)`, "i");
  const m = tagStr.match(re);
  if (!m) return { present: false, value: null };
  const val = m[1] ?? m[2] ?? m[3] ?? m[4] ?? "";
  return { present: true, value: val };
}

function stripTagsAndIcons(inner) {
  // Remove comments and <svg>...</svg> and icon components like <XIcon .../> or <Close />
  let s = inner
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, "")
    .replace(/<[A-Z][A-Za-z0-9]*Icon\b[^>]*\/?>/g, "")
    .replace(/<(?:X|Close|Menu|Search|Plus|Minus|Trash|Edit|Check|Chevron\w+|Arrow\w+)\b[^>]*\/?>/g, "");
  // Keep sr-only text if present
  s = s.replace(/<[^>]+>/g, " ").replace(/\{[^}]*\}/g, (expr) => {
    // If JSX expression looks like a string or text variable, keep a placeholder token
    if (/["'`]/.test(expr) || /[a-zA-Z]/.test(expr)) return " expr ";
    return "";
  });
  return s.replace(/\s+/g, " ").trim();
}

const findings = [];
let findingSeq = 0;

function addFinding({
  ruleId,
  title,
  status,
  severity,
  wcag,
  file,
  line,
  component,
  evidence,
  userImpact,
  rootCause,
  recommendation,
}) {
  findingSeq += 1;
  findings.push({
    id: `A11Y-${String(findingSeq).padStart(3, "0")}`,
    ruleId,
    title,
    status,
    severity,
    wcag,
    file: path.relative(fs.statSync(target).isDirectory() ? target : path.dirname(target), file) || path.basename(file),
    line,
    component: component || path.basename(file, path.extname(file)),
    evidence: evidence.trim().slice(0, 220),
    userImpact,
    rootCause,
    recommendation,
    actualCodeChanges: "Pending",
    regressionTest: "None yet",
    verificationResult: "Not yet verified",
  });
}

function analyzeMarkupFile(filePath, content) {
  const ext = path.extname(filePath).toLowerCase();
  const isHtmlDoc = ext === ".html" || ext === ".htm";

  // 1. Document-level checks for HTML files
  if (isHtmlDoc) {
    const htmlTag = content.match(/<html\b[^>]*>/i);
    if (htmlTag && !getAttr(htmlTag[0], "lang").present) {
      addFinding({
        ruleId: "html-has-lang",
        title: "Missing lang attribute on <html>",
        status: "Confirmed automated failure",
        severity: "Serious",
        wcag: "3.1.1 Language of Page (Level A)",
        file: filePath,
        line: lineNumberAt(content, htmlTag.index),
        evidence: htmlTag[0],
        userImpact: "Screen readers cannot select the correct pronunciation profile for the page language.",
        rootCause: "Root <html> element does not declare a valid BCP 47 lang attribute.",
        recommendation: 'Add a valid language tag, e.g., <html lang="en">.',
      });
    }
    const titleMatch = content.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    if (!titleMatch || !titleMatch[1].trim()) {
      addFinding({
        ruleId: "document-title",
        title: "Missing or empty <title> element",
        status: "Confirmed automated failure",
        severity: "Serious",
        wcag: "2.4.2 Page Titled (Level A)",
        file: filePath,
        line: 1,
        evidence: titleMatch ? titleMatch[0] : "<head> missing <title>",
        userImpact: "Screen-reader and browser-tab users cannot identify the page topic or purpose.",
        rootCause: "HTML document lacks a non-empty <title> element.",
        recommendation: "Add a unique, descriptive <title> describing the page topic or purpose.",
      });
    }
    const viewportMatch = content.match(/<meta\b[^>]*name=["']viewport["'][^>]*>/i);
    if (viewportMatch && /(?:user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:\.0)?\b)/i.test(viewportMatch[0])) {
      addFinding({
        ruleId: "meta-viewport-zoom",
        title: "Viewport meta disables user pinch-zoom",
        status: "Confirmed automated failure",
        severity: "Critical",
        wcag: "1.4.4 Resize Text (Level AA)",
        file: filePath,
        line: lineNumberAt(content, viewportMatch.index),
        evidence: viewportMatch[0],
        userImpact: "Low-vision users on mobile devices are prevented from zooming in to read content.",
        rootCause: "Viewport meta tag sets user-scalable=no or maximum-scale=1.",
        recommendation: 'Use <meta name="viewport" content="width=device-width, initial-scale=1"> without restricting zoom.',
      });
    }
  }

  // 2. Missing image alternatives (<img> and Next.js <Image>)
  const imgRe = /<(?:img|Image)\b[^>]*>/g;
  for (const m of content.matchAll(imgRe)) {
    const tag = m[0];
    const alt = getAttr(tag, "alt");
    const ariaHidden = getAttr(tag, "aria-hidden");
    const role = getAttr(tag, "role");
    if (ariaHidden.value === "true" || role.value === "presentation" || role.value === "none") continue;
    if (!alt.present) {
      addFinding({
        ruleId: "img-alt",
        title: "Image missing alt attribute",
        status: "Confirmed automated failure",
        severity: "Critical",
        wcag: "1.1.1 Non-text Content (Level A)",
        file: filePath,
        line: lineNumberAt(content, m.index),
        evidence: tag,
        userImpact: "Screen-reader users hear the raw filename or nothing instead of the image's meaning.",
        rootCause: "Image element omits the alt attribute.",
        recommendation: 'Add concise, meaningful alt="..." for informative images, or alt="" for strictly decorative images.',
      });
    } else if (/^(?:image|photo|picture|icon|img|graphic)$/i.test((alt.value || "").trim())) {
      addFinding({
        ruleId: "img-alt-placeholder",
        title: "Image uses generic placeholder alt text",
        status: "Potential barrier",
        severity: "Moderate",
        wcag: "1.1.1 Non-text Content (Level A)",
        file: filePath,
        line: lineNumberAt(content, m.index),
        evidence: tag,
        userImpact: "Generic alt text like 'image' or 'photo' conveys no information to non-visual users.",
        rootCause: "Placeholder string used instead of contextual description.",
        recommendation: "Replace with text conveying the image's purpose in context, or alt=\"\" if decorative.",
      });
    }
  }

  // 3. Missing form labels
  const labelForIds = new Set();
  for (const lm of content.matchAll(/<(?:label|Label)\b[^>]*\b(?:for|htmlFor)\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*["'`]([^"'`]+)["'`]\s*\}|\{\s*([A-Za-z_$][\w$.]*)\s*\})/g)) {
    labelForIds.add(lm[1] || lm[2] || lm[3] || lm[4]);
  }
  const wrappedLabelRanges = [];
  for (const wm of content.matchAll(/<(?:label|Label)\b[^>]*>[\s\S]*?<\/(?:label|Label)>/g)) {
    wrappedLabelRanges.push([wm.index, wm.index + wm[0].length]);
  }
  const isInsideLabel = (idx) => wrappedLabelRanges.some(([s, e]) => idx >= s && idx <= e);

  const formCtrlRe = /<(?:input|select|textarea|Input|Select|Textarea)\b[^>]*>/g;
  for (const m of content.matchAll(formCtrlRe)) {
    const tag = m[0];
    const type = (getAttr(tag, "type").value || "").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    const id = getAttr(tag, "id").value;
    const ariaLabel = getAttr(tag, "aria-label");
    const ariaLabelledBy = getAttr(tag, "aria-labelledby");
    const title = getAttr(tag, "title");
    const hasAssociatedLabel =
      (id && labelForIds.has(id)) ||
      isInsideLabel(m.index) ||
      (ariaLabel.present && ariaLabel.value !== "") ||
      (ariaLabelledBy.present && ariaLabelledBy.value !== "") ||
      (title.present && title.value !== "");

    if (!hasAssociatedLabel) {
      addFinding({
        ruleId: "form-label",
        title: "Form control missing programmatic label",
        status: "Confirmed automated failure",
        severity: "Critical",
        wcag: "1.3.1 Info and Relationships (Level A), 3.3.2 Labels or Instructions (Level A)",
        file: filePath,
        line: lineNumberAt(content, m.index),
        evidence: tag,
        userImpact: "Screen-reader and voice-control users cannot determine what information the field expects.",
        rootCause: "Input/select/textarea has no associated <label htmlFor/for>, wrapping <label>, aria-label, or aria-labelledby (placeholder is not a label).",
        recommendation: "Associate a visible <label htmlFor={id}> with a matching id on the control.",
      });
    }
  }

  // 4. Heading structure (empty headings, skipped levels, multiple h1)
  const headingRe = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  let prevLevel = 0;
  let h1Count = 0;
  for (const m of content.matchAll(headingRe)) {
    const level = Number(m[1]);
    const innerText = stripTagsAndIcons(m[2]);
    const line = lineNumberAt(content, m.index);
    if (!innerText) {
      addFinding({
        ruleId: "empty-heading",
        title: `Empty <h${level}> heading element`,
        status: "Confirmed automated failure",
        severity: "Serious",
        wcag: "2.4.6 Headings and Labels (Level AA), 1.3.1 Info and Relationships (Level A)",
        file: filePath,
        line,
        evidence: m[0],
        userImpact: "Screen-reader users navigating by headings encounter a blank, meaningless heading stop.",
        rootCause: "Heading element contains no accessible text.",
        recommendation: "Add descriptive heading text or remove the empty heading element.",
      });
    }
    if (level === 1) h1Count++;
    if (prevLevel > 0 && level > prevLevel + 1) {
      addFinding({
        ruleId: "heading-order",
        title: `Skipped heading level (<h${prevLevel}> to <h${level}>)`,
        status: "Confirmed automated failure",
        severity: "Moderate",
        wcag: "1.3.1 Info and Relationships (Level A), 2.4.6 Headings and Labels (Level AA)",
        file: filePath,
        line,
        evidence: m[0],
        userImpact: "Screen-reader users navigating the document outline may think content is missing or misnested.",
        rootCause: `Heading jumped from h${prevLevel} directly to h${level}, often to achieve a smaller font size.`,
        recommendation: `Use <h${prevLevel + 1}> for logical outline order and control visual size with CSS classes.`,
      });
    }
    prevLevel = level;
  }
  if (h1Count > 1) {
    addFinding({
      ruleId: "multiple-h1",
      title: `Multiple <h1> headings (${h1Count}) in one file`,
      status: "Potential barrier",
      severity: "Minor",
      wcag: "1.3.1 Info and Relationships (Level A)",
      file: filePath,
      line: 1,
      evidence: `Found ${h1Count} <h1> elements in ${path.basename(filePath)}`,
      userImpact: "Multiple top-level headings can obscure the primary page title for screen-reader users.",
      rootCause: "More than one <h1> rendered in the same document or page template.",
      recommendation: "Reserve <h1> for the primary page heading and use <h2>–<h6> for subsections.",
    });
  }

  // 5. Keyboard-inaccessible clickable non-interactive elements
  const clickableNonInteractiveRe = /<(div|span|li|p|section|article|img)\b([^>]*\b(?:onClick|onclick)\s*=[^>]*)>/g;
  for (const m of content.matchAll(clickableNonInteractiveRe)) {
    const tag = m[0];
    const tagName = m[1];
    const hasRole = getAttr(tag, "role").present;
    const hasTabIndex = getAttr(tag, "tabIndex").present || getAttr(tag, "tabindex").present;
    const hasKeyHandler = /\b(?:onKeyDown|onKeyUp|onKeyPress|onkeydown|onkeyup)\s*=/i.test(tag);
    if (!hasRole || !hasTabIndex || !hasKeyHandler) {
      addFinding({
        ruleId: "keyboard-inaccessible-control",
        title: `Clickable <${tagName}> is not keyboard accessible`,
        status: "Confirmed automated failure",
        severity: "Critical",
        wcag: "2.1.1 Keyboard (Level A), 4.1.2 Name, Role, Value (Level A)",
        file: filePath,
        line: lineNumberAt(content, m.index),
        evidence: tag,
        userImpact: "Keyboard-only and switch users cannot focus or activate this control.",
        rootCause: `Click handler attached to non-interactive <${tagName}> without native button/link semantics or full keyboard support.`,
        recommendation: 'Replace with a native <button type="button"> (for actions) or <a href="..."> / <Link> (for navigation).',
      });
    }
  }

  // Positive tabIndex
  for (const m of content.matchAll(/\btab[Ii]ndex\s*=\s*(?:"([1-9]\d*)"|'([1-9]\d*)'|\{\s*([1-9]\d*)\s*\})/g)) {
    addFinding({
      ruleId: "tabindex-positive",
      title: `Positive tabIndex (${m[1] || m[2] || m[3]}) disrupts natural focus order`,
      status: "Confirmed automated failure",
      severity: "Serious",
      wcag: "2.4.3 Focus Order (Level A)",
      file: filePath,
      line: lineNumberAt(content, m.index),
      evidence: m[0],
      userImpact: "Keyboard focus jumps unpredictably ahead of earlier interactive elements.",
      rootCause: "Positive tabindex overrides natural DOM focus sequence.",
      recommendation: "Remove positive tabindex values and place elements in logical DOM order (use 0 or -1 only when needed).",
    });
  }

  // 6. Missing accessible names on buttons & links
  const btnRe = /<(button|Button)\b([^>]*)>([\s\S]*?)<\/\1>/g;
  for (const m of content.matchAll(btnRe)) {
    const openTag = `<${m[1]}${m[2]}>`;
    const inner = m[3];
    const ariaLabel = getAttr(openTag, "aria-label");
    const ariaLabelledBy = getAttr(openTag, "aria-labelledby");
    const title = getAttr(openTag, "title");
    const text = stripTagsAndIcons(inner);
    if (!text && !(ariaLabel.present && ariaLabel.value) && !(ariaLabelledBy.present && ariaLabelledBy.value) && !(title.present && title.value)) {
      addFinding({
        ruleId: "button-name",
        title: "Button has no accessible name",
        status: "Confirmed automated failure",
        severity: "Critical",
        wcag: "4.1.2 Name, Role, Value (Level A)",
        file: filePath,
        line: lineNumberAt(content, m.index),
        evidence: m[0].replace(/\s+/g, " "),
        userImpact: "Screen readers announce only 'button' with no indication of what activating it does.",
        rootCause: "Icon-only or empty button lacks visible text, sr-only text, aria-label, or aria-labelledby.",
        recommendation: 'Add a concise aria-label="..." (or visually hidden <span className="sr-only">...</span>) and mark decorative SVGs aria-hidden="true".',
      });
    }
  }

  const linkRe = /<(a|Link)\b([^>]*)>([\s\S]*?)<\/\1>/g;
  for (const m of content.matchAll(linkRe)) {
    const openTag = `<${m[1]}${m[2]}>`;
    const inner = m[3];
    const ariaLabel = getAttr(openTag, "aria-label");
    const ariaLabelledBy = getAttr(openTag, "aria-labelledby");
    const text = stripTagsAndIcons(inner);
    if (!text && !(ariaLabel.present && ariaLabel.value) && !(ariaLabelledBy.present && ariaLabelledBy.value)) {
      addFinding({
        ruleId: "link-name",
        title: "Link has no accessible name",
        status: "Confirmed automated failure",
        severity: "Critical",
        wcag: "2.4.4 Link Purpose (In Context) (Level A), 4.1.2 Name, Role, Value (Level A)",
        file: filePath,
        line: lineNumberAt(content, m.index),
        evidence: m[0].replace(/\s+/g, " "),
        userImpact: "Screen-reader users cannot tell where the link navigates.",
        rootCause: "Link contains only an icon/SVG or is empty without aria-label or sr-only text.",
        recommendation: 'Add descriptive link text, sr-only text, or aria-label="..." describing the destination.',
      });
    }
  }

  // Iframe missing title
  for (const m of content.matchAll(/<iframe\b[^>]*>/gi)) {
    const tag = m[0];
    if (getAttr(tag, "aria-hidden").value === "true") continue;
    const title = getAttr(tag, "title");
    if (!title.present || !title.value.trim()) {
      addFinding({
        ruleId: "iframe-title",
        title: "<iframe> missing descriptive title attribute",
        status: "Confirmed automated failure",
        severity: "Serious",
        wcag: "4.1.2 Name, Role, Value (Level A)",
        file: filePath,
        line: lineNumberAt(content, m.index),
        evidence: tag,
        userImpact: "Screen-reader users cannot identify the purpose of the embedded frame.",
        rootCause: "Embedded iframe lacks a non-empty title attribute.",
        recommendation: 'Add title="..." describing the embedded content (or aria-hidden="true" if strictly non-interactive/hidden).',
      });
    }
  }

  // 7. Insufficient text contrast on explicit hex pairs (inline style or Tailwind arbitrary hex)
  // 7a. Inline HTML style="color: #...; background-color: #..." or JSX style={{ color: "#...", backgroundColor: "#..." }}
  const inlineStyleRe = /style\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\{([\s\S]*?)\}\})/g;
  for (const m of content.matchAll(inlineStyleRe)) {
    const body = m[1] || m[2] || m[3] || "";
    const fgMatch = body.match(/(?:^|[;,\s{])color\s*:\s*["']?(#[0-9a-fA-F]{3,6})["']?/i);
    const bgMatch = body.match(/background(?:-?color|Color)?\s*:\s*["']?(#[0-9a-fA-F]{3,6})["']?/i);
    if (fgMatch && bgMatch) {
      const ratio = contrastRatio(fgMatch[1], bgMatch[1]);
      if (ratio !== null && ratio < 4.5) {
        addFinding({
          ruleId: "color-contrast-inline",
          title: `Insufficient text contrast (${ratio}:1 for ${fgMatch[1]} on ${bgMatch[1]})`,
          status: ratio < 3.0 ? "Confirmed automated failure" : "Confirmed automated failure",
          severity: ratio < 3.0 ? "Critical" : "Serious",
          wcag: "1.4.3 Contrast (Minimum) (Level AA)",
          file: filePath,
          line: lineNumberAt(content, m.index),
          evidence: `color: ${fgMatch[1]}, background: ${bgMatch[1]} -> contrast ratio ${ratio}:1 (minimum 4.5:1 for normal text, 3.0:1 for large text)`,
          userImpact: "Users with low vision or color-vision deficiency struggle or fail to read the text.",
          rootCause: "Foreground and background color pair does not meet WCAG 2.2 AA contrast threshold.",
          recommendation: "Darken the foreground or lighten the background to achieve at least 4.5:1 (3:1 for >= 24px or >= 18.67px bold).",
        });
      }
    }
  }

  // 7b. Tailwind arbitrary hex classes on the same element: text-[#...] + bg-[#...]
  const classAttrRe = /(?:class|className)\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*`([^`]+)`\s*\})/g;
  for (const m of content.matchAll(classAttrRe)) {
    const cls = m[1] || m[2] || m[3] || "";
    const fgMatch = cls.match(/\btext-\[(#[0-9a-fA-F]{3,6})\]/);
    const bgMatch = cls.match(/\bbg-\[(#[0-9a-fA-F]{3,6})\]/);
    if (fgMatch && bgMatch) {
      const ratio = contrastRatio(fgMatch[1], bgMatch[1]);
      if (ratio !== null && ratio < 4.5) {
        addFinding({
          ruleId: "color-contrast-tailwind",
          title: `Insufficient text contrast (${ratio}:1 for ${fgMatch[1]} on ${bgMatch[1]})`,
          status: "Confirmed automated failure",
          severity: ratio < 3.0 ? "Critical" : "Serious",
          wcag: "1.4.3 Contrast (Minimum) (Level AA)",
          file: filePath,
          line: lineNumberAt(content, m.index),
          evidence: `text-[${fgMatch[1]}] bg-[${bgMatch[1]}] -> contrast ratio ${ratio}:1 (minimum 4.5:1 normal text)`,
          userImpact: "Users with low vision struggle to read low-contrast text.",
          rootCause: "Arbitrary Tailwind hex pair falls below WCAG 2.2 AA 4.5:1 threshold.",
          recommendation: "Adjust token or hex colors so contrast is >= 4.5:1 for normal text (>= 3:1 for large text).",
        });
      }
    }
    // Check outline-none without focus-visible replacement
    if (/\boutline-none\b/.test(cls) && !/\bfocus(?:-visible)?:(?:ring|outline|border)/.test(cls)) {
      addFinding({
        ruleId: "focus-outline-removed",
        title: "Focus outline removed (outline-none) without visible focus replacement",
        status: "Confirmed automated failure",
        severity: "Serious",
        wcag: "2.4.7 Focus Visible (Level AA)",
        file: filePath,
        line: lineNumberAt(content, m.index),
        evidence: cls,
        userImpact: "Keyboard users cannot tell which control currently has focus.",
        rootCause: "outline-none suppresses browser focus indicator without a focus-visible ring or border.",
        recommendation: "Pair outline-none with focus-visible:ring-2 focus-visible:ring-offset-2 (>= 3:1 contrast) or keep the native outline.",
      });
    }
  }

  // 8. Broken dialog focus management
  const dialogRe = /<(?:div|section|aside|dialog)\b([^>]*\b(?:role\s*=\s*["']dialog["']|aria-modal\s*=\s*["']true["'])[^>]*)>/gi;
  for (const m of content.matchAll(dialogRe)) {
    const tag = m[0];
    const line = lineNumberAt(content, m.index);
    const hasAriaModal = getAttr(tag, "aria-modal").value === "true";
    const hasName = getAttr(tag, "aria-labelledby").present || getAttr(tag, "aria-label").present;
    const isNativeDialog = /^<dialog\b/i.test(tag);

    if (!isNativeDialog && !hasAriaModal) {
      addFinding({
        ruleId: "dialog-aria-modal",
        title: 'Custom dialog missing aria-modal="true"',
        status: "Confirmed automated failure",
        severity: "Serious",
        wcag: "4.1.2 Name, Role, Value (Level A), 2.4.3 Focus Order (Level A)",
        file: filePath,
        line,
        evidence: tag,
        userImpact: "Assistive technology may continue reading background page content behind the open modal.",
        rootCause: 'Custom role="dialog" container omits aria-modal="true".',
        recommendation: 'Add aria-modal="true" (and inert background content), or use native <dialog> / Radix Dialog.',
      });
    }
    if (!hasName) {
      addFinding({
        ruleId: "dialog-accessible-name",
        title: "Dialog missing accessible name (aria-labelledby or aria-label)",
        status: "Confirmed automated failure",
        severity: "Serious",
        wcag: "4.1.2 Name, Role, Value (Level A)",
        file: filePath,
        line,
        evidence: tag,
        userImpact: "Screen-reader users hear 'dialog' without knowing what the modal is for.",
        rootCause: "Dialog element omits aria-labelledby (pointing to its title) and aria-label.",
        recommendation: 'Add aria-labelledby="dialog-title-id" referencing the dialog heading, or aria-label="...".',
      });
    }
    // Check if the file implements Escape handling and focus management for custom non-Radix dialogs
    const usesRadixDialog = /@radix-ui\/react-dialog|DialogContent|showModal\s*\(/.test(content);
    if (!usesRadixDialog) {
      const hasEscape = /Escape|Esc\b/.test(content);
      const hasFocusMgmt = /\.focus\s*\(|autoFocus|focus-trap|FocusTrap/.test(content);
      if (!hasEscape || !hasFocusMgmt) {
        addFinding({
          ruleId: "dialog-focus-management",
          title: "Custom dialog lacks keyboard focus management and/or Escape dismissal",
          status: "Confirmed automated failure",
          severity: "Critical",
          wcag: "2.1.2 No Keyboard Trap (Level A), 2.4.3 Focus Order (Level A), 2.1.1 Keyboard (Level A)",
          file: filePath,
          line,
          evidence: `${tag} (hasEscape=${hasEscape}, hasFocusManagement=${hasFocusMgmt})`,
          userImpact: "Keyboard and screen-reader users lose focus behind the modal or cannot dismiss it with Escape.",
          rootCause: "Hand-rolled modal dialog does not move/trap focus inside the dialog, handle Escape, or restore focus on close.",
          recommendation: "Use native <dialog>.showModal() or Radix/shadcn Dialog; if custom, move initial focus into the dialog, trap Tab, close on Escape, and restore focus to the trigger.",
        });
      }
    }
  }

  // 9. Missing status announcements (4.1.3)
  // Look for elements that represent toast/status/notification/error banner regions without role="status"|"alert" or aria-live
  const statusContainerRe = /<(div|p|span|section|aside)\b([^>]*\b(?:class|className|id|data-testid)\s*=\s*(?:"[^"]*\b(?:toast|status-message|status-banner|form-error|error-banner|notification-banner|alert-banner)\b[^"]*"|'[^']*\b(?:toast|status-message|status-banner|form-error|error-banner|notification-banner|alert-banner)\b[^']*')[^>]*)>/gi;
  for (const m of content.matchAll(statusContainerRe)) {
    const tag = m[0];
    const role = (getAttr(tag, "role").value || "").toLowerCase();
    const ariaLive = getAttr(tag, "aria-live").present;
    if (!ariaLive && role !== "status" && role !== "alert" && role !== "log") {
      addFinding({
        ruleId: "status-announcement-missing",
        title: "Dynamic status/error/toast region missing live-region semantics",
        status: "Confirmed automated failure",
        severity: "Serious",
        wcag: "4.1.3 Status Messages (Level AA)",
        file: filePath,
        line: lineNumberAt(content, m.index),
        evidence: tag,
        userImpact: "Screen-reader users are not notified when async status updates, toasts, or form errors appear.",
        rootCause: "Status/toast/error container renders visual text without role=\"status\", role=\"alert\", or aria-live.",
        recommendation: 'Add role="status" aria-live="polite" for non-urgent updates (or role="alert" for urgent errors), mounted before text updates.',
      });
    }
  }

  // 10. Accessible authentication: blocking paste on inputs (3.3.8)
  if (/onPaste\s*=\s*\{[^}]*preventDefault\s*\(\)/i.test(content)) {
    const m = content.match(/onPaste\s*=\s*\{[^}]*preventDefault\s*\(\)/i);
    addFinding({
      ruleId: "auth-paste-blocked",
      title: "Input blocks paste (preventDefault on onPaste)",
      status: "Confirmed automated failure",
      severity: "Serious",
      wcag: "3.3.8 Accessible Authentication (Minimum) (Level AA)",
      file: filePath,
      line: lineNumberAt(content, m.index),
      evidence: m[0],
      userImpact: "Users relying on password managers or copy-paste for credentials/codes are blocked.",
      rootCause: "onPaste handler calls preventDefault().",
      recommendation: "Allow pasting into all authentication, email, and confirmation fields.",
    });
  }
}

function analyzeCssFile(filePath, content) {
  // Check CSS rule blocks for explicit hex color + background-color contrast
  const blockRe = /([^{}]+)\{([^{}]+)\}/g;
  for (const m of content.matchAll(blockRe)) {
    const selector = m[1].trim();
    const decls = m[2];
    const line = lineNumberAt(content, m.index);

    const fgMatch = decls.match(/(?:^|[;\s])color\s*:\s*(#[0-9a-fA-F]{3,6})\b/i);
    const bgMatch = decls.match(/background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})\b/i);
    if (fgMatch && bgMatch) {
      const ratio = contrastRatio(fgMatch[1], bgMatch[1]);
      if (ratio !== null && ratio < 4.5) {
        addFinding({
          ruleId: "css-color-contrast",
          title: `Insufficient CSS text contrast (${ratio}:1 in ${selector})`,
          status: "Confirmed automated failure",
          severity: ratio < 3.0 ? "Critical" : "Serious",
          wcag: "1.4.3 Contrast (Minimum) (Level AA)",
          file: filePath,
          line,
          component: selector,
          evidence: `${selector} { color: ${fgMatch[1]}; background: ${bgMatch[1]}; } -> ${ratio}:1`,
          userImpact: "Low-vision users may be unable to read text styled by this rule.",
          rootCause: "Explicit CSS color/background pair is below 4.5:1.",
          recommendation: "Update color tokens so contrast is >= 4.5:1 for normal text (>= 3:1 for large text).",
        });
      }
    }

    if (/:focus\b/.test(selector) && /outline\s*:\s*(?:none|0)\b/i.test(decls) && !/(?:box-shadow|border|background)/i.test(decls)) {
      addFinding({
        ruleId: "css-focus-outline-none",
        title: `Focus outline removed in CSS rule (${selector})`,
        status: "Confirmed automated failure",
        severity: "Serious",
        wcag: "2.4.7 Focus Visible (Level AA)",
        file: filePath,
        line,
        component: selector,
        evidence: `${selector} { ${decls.trim().replace(/\s+/g, " ")} }`,
        userImpact: "Keyboard users lose visual indication of focused elements.",
        rootCause: "CSS :focus rule sets outline: none/0 without a visible replacement.",
        recommendation: "Keep native outline or provide a high-contrast :focus-visible outline/box-shadow.",
      });
    }
  }
}

const files = collectFiles(target);
for (const file of files) {
  const content = fs.readFileSync(file, "utf8");
  if (path.extname(file).toLowerCase() === ".css") {
    analyzeCssFile(file, content);
  } else {
    analyzeMarkupFile(file, content);
  }
}

const statusCounts = {
  "Confirmed automated failure": 0,
  "Potential barrier": 0,
  "Manual verification required": 0,
  "Not tested": 0,
  "Not applicable": 0,
  "Fixed and verified": 0,
  "Fixed but not verified": 0,
};
for (const f of findings) {
  if (statusCounts[f.status] !== undefined) statusCounts[f.status] += 1;
}

// Optional regression comparison against baseline JSON
let regression = null;
let exitCode = 0;
if (baselinePath) {
  const base = JSON.parse(fs.readFileSync(path.resolve(baselinePath), "utf8"));
  const keyOf = (f) => `${f.ruleId}|${f.file}|${f.evidence}`;
  const baseKeys = new Set((base.findings || []).map(keyOf));
  const currentKeys = new Set(findings.map(keyOf));
  const newFindings = findings.filter((f) => !baseKeys.has(keyOf(f)));
  const resolvedCount = (base.findings || []).filter((f) => !currentKeys.has(keyOf(f))).length;
  regression = {
    baselinePath: path.resolve(baselinePath),
    baselineCount: (base.findings || []).length,
    currentCount: findings.length,
    newCount: newFindings.length,
    resolvedCount,
    newFindings: newFindings.map((f) => ({ id: f.id, ruleId: f.ruleId, file: f.file, line: f.line, title: f.title })),
  };
  if (newFindings.length > 0) exitCode = 2;
}

const report = {
  tool: TOOL_NAME,
  toolVersion: TOOL_VERSION,
  executedAt: new Date().toISOString(),
  target,
  filesScanned: files.map((f) => path.relative(fs.statSync(target).isDirectory() ? target : path.dirname(target), f) || path.basename(f)),
  standard: "WCAG 2.2 Level A & AA (static subset only — manual verification required)",
  summary: {
    totalFindings: findings.length,
    statusCounts,
  },
  regression,
  findings,
  knownLimitations: [
    "Static analysis inspects source code only; it cannot verify rendered computed styles, text over images/gradients, keyboard traps at runtime, screen-reader spoken output, 200% text resize, or 320px reflow.",
    "Zero static findings is never proof of WCAG 2.2 conformance.",
  ],
};

let outputText;
if (format === "md") {
  const lines = [
    "# Static Accessibility Audit",
    "",
    `- **Tool:** \`${report.tool}\` (${report.toolVersion})`,
    `- **Target:** \`${report.target}\``,
    `- **Files scanned:** ${report.filesScanned.length}`,
    `- **Confirmed automated failures:** ${statusCounts["Confirmed automated failure"]}`,
    `- **Potential barriers:** ${statusCounts["Potential barrier"]}`,
    "",
    "> Automated static checks cover only a subset of WCAG 2.2 Level A & AA. Manual keyboard, screen-reader, zoom/reflow, and content checks remain required.",
    "",
  ];
  if (findings.length === 0) {
    lines.push("No static automated findings detected in scanned files. Proceed with rendered and manual verification.");
  } else {
    for (const f of findings) {
      lines.push(`## ${f.id}: ${f.title}`);
      lines.push(`- **Status:** ${f.status}`);
      lines.push(`- **Severity:** ${f.severity}`);
      lines.push(`- **WCAG:** ${f.wcag}`);
      lines.push(`- **Location:** \`${f.file}:${f.line}\` (Component: \`${f.component}\`)`);
      lines.push(`- **Evidence:** \`${f.evidence}\``);
      lines.push(`- **User impact:** ${f.userImpact}`);
      lines.push(`- **Root cause:** ${f.rootCause}`);
      lines.push(`- **Recommended correction:** ${f.recommendation}`);
      lines.push("");
    }
  }
  outputText = lines.join("\n");
} else {
  outputText = JSON.stringify(report, null, 2);
}

if (outPath) {
  fs.writeFileSync(path.resolve(outPath), outputText, "utf8");
} else {
  console.log(outputText);
}

process.exit(exitCode);
