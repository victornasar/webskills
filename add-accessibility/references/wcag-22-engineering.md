# WCAG 2.2 Level A & AA Engineering Reference

Default engineering target: **WCAG 2.2 Level A and Level AA** (55 active success criteria; **4.1.1 Parsing** was removed/obsolete in WCAG 2.2 and is not counted as active).

> Automated checks detect a subset of failures (typically ~30–40% of issues by volume, or partial signals across ~48 of 55 criteria with advanced engines). **Zero automated findings is never proof of WCAG conformance.** Every criterion that depends on meaning, reading order, visual judgment, keyboard operation, or assistive-technology output requires human verification.

---

## 1. All 55 Active WCAG 2.2 Level A & AA Success Criteria

### Perceivable (20 criteria)

| SC | Level | Name | Automation signal | Primary manual check |
| --- | --- | --- | --- | --- |
| 1.1.1 | A | Non-text Content | Missing `alt`, empty `aria-label` on icons | Alt text accuracy, decorative vs informative, complex charts |
| 1.2.1 | A | Audio-only and Video-only (Prerecorded) | Presence of `<audio>`/`<video>` | Transcript or audio/text alternative accuracy |
| 1.2.2 | A | Captions (Prerecorded) | Missing `<track kind="captions">` | Caption synchronization, speaker/sound accuracy |
| 1.2.3 | A | Audio Description or Media Alternative (Prerecorded) | Media presence | Visual information conveyed in transcript or audio description |
| 1.2.4 | AA | Captions (Live) | Live media detection | Real-time caption accuracy |
| 1.2.5 | AA | Audio Description (Prerecorded) | Media presence | Audio description track for visual-only video content |
| 1.3.1 | A | Info and Relationships | Missing `<label>`, heading skips, table `<th>`, landmarks | Visual structure matches programmatic semantics |
| 1.3.2 | A | Meaningful Sequence | Tab/DOM order heuristics | Reading order with CSS disabled / screen reader |
| 1.3.3 | A | Sensory Characteristics | None | Instructions don't rely solely on shape, color, size, location, or sound |
| 1.3.4 | AA | Orientation | CSS orientation locks | Works in portrait and landscape without locking |
| 1.3.5 | AA | Identify Input Purpose | Missing `autocomplete` on personal fields | Correct `autocomplete` tokens for user-data inputs |
| 1.4.1 | A | Use of Color | Link underline heuristics | Error states, links, charts don't rely on color alone |
| 1.4.2 | A | Audio Control | `autoplay` without `muted` | Mechanism to pause/stop/mute audio > 3s |
| 1.4.3 | AA | Contrast (Minimum) | Computed/hex text contrast (4.5:1 normal, 3:1 large) | Text over images, gradients, video, SVG, canvas |
| 1.4.4 | AA | Resize Text | Zoom/font-size heuristics | 200% text resize without loss of content or functionality |
| 1.4.5 | AA | Images of Text | Heuristics | Real text used instead of rasterized text (except logos/essential) |
| 1.4.10 | AA | Reflow | 320 CSS px horizontal overflow check | No 2D scrolling at 320 CSS px (400% at 1280px) except data tables/maps |
| 1.4.11 | AA | Non-text Contrast | Partial border/focus checks | UI component boundaries, states, and graphical objects >= 3:1 |
| 1.4.12 | AA | Text Spacing | Override injection check | Survives 1.5× line-height, 2× paragraph, 0.12em letter, 0.16em word spacing |
| 1.4.13 | AA | Content on Hover or Focus | Hover/tooltip scripts | Dismissible (Esc), hoverable, persistent until dismissed |

### Operable (21 criteria)

| SC | Level | Name | Automation signal | Primary manual check |
| --- | --- | --- | --- | --- |
| 2.1.1 | A | Keyboard | Clickable `<div>`/`<span>`, missing `tabindex`/key handlers | Full keyboard operability of every control and widget |
| 2.1.2 | A | No Keyboard Trap | Tab-loop detection | Escape/Tab exits all modals, embeds, custom widgets |
| 2.1.4 | A | Character Key Shortcuts | None | Single-char shortcuts can be turned off, remapped, or focus-scoped |
| 2.2.1 | A | Timing Adjustable | `<meta http-equiv="refresh">` | Session/timeout warnings allow extend/turn off/adjust |
| 2.2.2 | A | Pause, Stop, Hide | `<marquee>`, animated carousels | Moving/auto-updating content > 5s can be paused/stopped/hidden |
| 2.3.1 | A | Three Flashes or Below Threshold | None | No content flashes > 3 times/sec above threshold |
| 2.4.1 | A | Bypass Blocks | Missing skip link / `<main>` landmark | Skip link is visible on focus and actually moves focus to `<main>` |
| 2.4.2 | A | Page Titled | Missing/empty `<title>` | Title is unique and describes page topic/purpose (incl. SPA routes) |
| 2.4.3 | A | Focus Order | Positive `tabindex` (`> 0`) | Focus order matches logical/visual flow, esp. after opening/closing modals |
| 2.4.4 | A | Link Purpose (In Context) | Generic link text ("click here", "read more") | Link purpose clear from text or programmatic context |
| 2.4.5 | AA | Multiple Ways | None | At least two ways to find pages (nav, search, sitemap) unless step in process |
| 2.4.6 | AA | Headings and Labels | Empty headings/labels | Headings and labels accurately describe topic/purpose |
| 2.4.7 | AA | Focus Visible | `outline: none` without replacement | Clearly visible focus indicator on every interactive element |
| 2.4.11 | AA | Focus Not Obscured (Minimum) | Sticky header/footer overlap checks | Focused element is not completely hidden by sticky bars/banners/modals |
| 2.5.1 | A | Pointer Gestures | None | Multipoint/path gestures (pinch, swipe) have single-pointer alternative |
| 2.5.2 | A | Pointer Cancellation | `onMouseDown`/`onPointerDown` triggers | Actions trigger on up-event or can be aborted/undone |
| 2.5.3 | A | Label in Name | Visible text vs `aria-label` mismatch | Accessible name contains visible label text (for voice control) |
| 2.5.4 | A | Motion Actuation | DeviceMotion listeners | Shake/tilt actions have UI alternative and can be disabled |
| 2.5.7 | AA | Dragging Movements | Drag/sortable handlers | Every drag operation has a single-pointer non-drag alternative |
| 2.5.8 | AA | Target Size (Minimum) | Rendered target bounding-box < 24×24 CSS px | 24×24 CSS px minimum (or 24px spacing exemption, inline text, etc.) |

*(Note: 2.1.1 through 2.5.8 above = 20 criteria; **2.4.11** is new in 2.2, **2.5.7** and **2.5.8** are new in 2.2. Together with **3.2.6**, **3.3.7**, **3.3.8** below, WCAG 2.2 adds 6 new A/AA criteria and removes 4.1.1, giving 55 total A/AA criteria: 20 Perceivable + 20 Operable + 13 Understandable + 2 Robust = 55.)*

### Understandable (13 criteria)

| SC | Level | Name | Automation signal | Primary manual check |
| --- | --- | --- | --- | --- |
| 3.1.1 | A | Language of Page | Missing/invalid `<html lang>` | Language code matches primary page language |
| 3.1.2 | AA | Language of Parts | None | Inline passages in another language carry `lang="..."` |
| 3.2.1 | A | On Focus | Focus event navigation/submission | Focusing an element does not trigger unexpected context change |
| 3.2.2 | A | On Input | `onChange` auto-submit/redirect | Changing a control value does not unexpectedly change context without warning |
| 3.2.3 | AA | Consistent Navigation | Cross-page nav comparison | Repeated navigation appears in the same relative order across pages |
| 3.2.4 | AA | Consistent Identification | Cross-page control comparison | Components with the same functionality have consistent labels/names |
| 3.2.6 | A | Consistent Help | Cross-page help link check | Help mechanisms (contact, chat, FAQ) appear in the same relative order |
| 3.3.1 | A | Error Identification | `aria-invalid`, error text presence | Errors are described in text and programmatically associated |
| 3.3.2 | A | Labels or Instructions | Missing labels/instructions | Clear labels, format hints, required indicators before submission |
| 3.3.3 | AA | Error Suggestion | None | Validation errors suggest how to fix when known |
| 3.3.4 | AA | Error Prevention (Legal, Financial, Data) | None | Reversible, checked, or confirmed before committing legal/financial/data actions |
| 3.3.7 | A | Redundant Entry | Multi-step form checks | Previously entered info in the same process is auto-populated or selectable |
| 3.3.8 | AA | Accessible Authentication (Minimum) | `onPaste` blocking, CAPTCHA checks | No cognitive function test (memorizing passwords/puzzles) without password-manager/passkey/email-link/copy-paste support |

### Robust (2 criteria)

| SC | Level | Name | Automation signal | Primary manual check |
| --- | --- | --- | --- | --- |
| 4.1.2 | A | Name, Role, Value | Missing accessible name, invalid ARIA roles/attrs, duplicate IDs | Custom widgets expose accurate name, role, state, and value to AT |
| 4.1.3 | AA | Status Messages | Missing `role="status"` / `aria-live` on async updates | Toasts, search result counts, form status announce without moving focus |

---

## 2. Core Engineering Domains

### Semantic HTML & Landmarks
- Prefer native HTML elements (`<button>`, `<a href>`, `<input>`, `<select>`, `<textarea>`, `<dialog>`, `<details>/<summary>`) over ARIA-emulated `<div>`/`<span>`.
- Use one `<main>` per page, `<header>`, `<nav>` (with `aria-label` when multiple `<nav>` exist), and `<footer>`.
- Maintain one logical heading hierarchy (`<h1>` for primary page title, sequential `<h2>`–`<h6>` without skipping levels for visual sizing). Style headings with CSS classes, not by picking arbitrary heading levels.
- Always set `<html lang="...">` and a descriptive, route-specific `<title>`.

### Accessible Names
- Every interactive control (`<button>`, `<a>`, `<input>`, `<select>`, `<textarea>`, custom widgets) must have a non-empty accessible name.
- Icon-only buttons: provide `aria-label="..."` or visually hidden text (`sr-only`), and set `aria-hidden="true"` (and `focusable="false"` if needed) on the decorative `<svg>`.
- Follow **Label in Name (2.5.3)**: if a button displays visible text "Save", its `aria-label` (if overridden) must contain "Save" (e.g., "Save profile", never "Submit form").
- Decorative images: `alt=""` (empty string, never omitted). Informative images: concise `alt` conveying the image's purpose in context, without "image of" / "picture of".

### ARIA & Native HTML Semantics
- First rule of ARIA: do not use ARIA when a native HTML element provides the semantics and keyboard behavior.
- Never add redundant or silencing ARIA (e.g., `role="button"` on `<button>`, `aria-label` duplicating visible text, `aria-hidden="true"` on a focusable element).
- Never use `aria-hidden="true"` on a container that still holds focusable descendants; use the HTML `inert` attribute to disable background trees (e.g., behind a modal).

### Keyboard Accessibility
- Every interactive control must be reachable via `Tab` / `Shift+Tab` and operable via `Enter` and/or `Space` (buttons: `Enter` + `Space`; links: `Enter`; checkboxes: `Space`; radio groups / tabs / menus: arrow keys).
- Never attach `onClick` to a `<div>` or `<span>` for interactive actions. If a native `<button>` or `<a>` genuinely cannot be used, add `role`, `tabIndex={0}`, and `onKeyDown` handling `Enter` and `Space` (preventing scroll on `Space`).
- Never use positive `tabIndex` (`tabIndex={1}` etc.); rely on natural DOM order.
- Provide a skip link (`<a href="#main-content" className="sr-only focus:not-sr-only ...">Skip to main content</a>`) targeting `<main id="main-content" tabIndex={-1}>`.

### Focus Management
- Never remove focus outlines (`outline-none` / `outline: none`) without providing a clearly visible replacement (`focus-visible:ring-2 focus-visible:ring-offset-2` with >= 3:1 contrast against adjacent colors).
- Ensure sticky headers, cookie banners, and floating bars do not completely obscure focused elements (**2.4.11**); use `scroll-margin-top` / `scroll-padding-top` to account for sticky headers.
- On closing a modal, drawer, popover, or deleting a list item, return focus to the triggering element or the next logical element — never drop focus to `<body>`.

### Screen Readers
- Verify the rendered accessibility tree (name, role, state, value, grouping) and test spoken output with a real screen reader (VoiceOver on macOS/iOS, NVDA/JAWS on Windows, TalkBack on Android) for critical flows.
- Use `<fieldset>` + `<legend>` for radio groups, checkbox groups, and related multi-field sets (e.g., date of birth, shipping address).
- Avoid CSS `content:` for meaningful text or icons that carry information.

### Color Contrast & Non-Text Contrast
- Normal text (< 18pt / 24px, or < 14pt / 18.67px bold): **>= 4.5:1** contrast ratio against its rendered background.
- Large text (>= 18pt / 24px, or >= 14pt / 18.67px bold): **>= 3:1**.
- UI component boundaries (input borders, toggle tracks, focus rings, active states) and meaningful graphical objects (chart slices, status icons): **>= 3:1** (**1.4.11**).
- Never convey meaning by color alone (**1.4.1**): pair color with text, icons, patterns, or underlines (links inside body copy should be underlined or have >= 3:1 contrast against surrounding text plus a non-color hover/focus cue).
- Verify contrast over gradients, photos, and dark mode / high-contrast (`forced-colors`) themes.

### Zoom, Reflow & Responsive Interfaces
- Support **200% text resize (1.4.4)**: use relative units (`rem`, `em`) for typography and containers; avoid fixed pixel heights on text containers that clip enlarged text.
- Support **320 CSS px reflow (1.4.10)**: content must reflow into a single column with no horizontal scrolling at 320px width (except two-dimensional content like complex data tables, maps, or diagrams, which should live in a keyboard-scrollable container `tabIndex={0}` with `role="region"` and `aria-label`).
- Support **Text Spacing (1.4.12)**: layout must not clip or overlap when line-height is 1.5×, paragraph spacing 2×, letter-spacing 0.12em, word-spacing 0.16em.
- Do not disable pinch-zoom (`maximum-scale=1` or `user-scalable=no` in `<meta name="viewport">`).

### Forms & Error Handling
- Every `<input>`, `<select>`, and `<textarea>` must have an explicit programmatic label (`<label htmlFor="id">` or wrapping `<label>`). Never rely on `placeholder` as a label.
- Associate helper text and inline errors via `aria-describedby`. Mark invalid fields with `aria-invalid="true"` and `aria-errormessage` or `aria-describedby`.
- Indicate required fields visually and programmatically (`required` or `aria-required="true"`), without relying on color alone.
- On submit failure, either move focus to an error summary (`role="alert"` or `tabIndex={-1}` heading) or to the first invalid field, and announce the error count.
- Add `autocomplete` attributes (`name`, `email`, `tel`, `street-address`, `postal-code`, `cc-number`, `one-time-code`, etc.) on personal data inputs (**1.3.5**).

### Dialogs & Interactive Components
- Prefer native `<dialog>` (`showModal()`) or battle-tested accessible primitives (Radix UI / shadcn/ui Dialog, Headless UI, React Aria).
- A modal dialog must have: `role="dialog"` (or `<dialog>`), `aria-modal="true"`, an accessible name (`aria-labelledby` pointing to the title, or `aria-label`), initial focus moved inside the dialog, Tab/Shift+Tab trapped inside while open, `Escape` to close, background made `inert`, and focus restored to the trigger on close.
- Accordions, tabs, comboboxes, menus, and toolbars must follow the [W3C ARIA Authoring Practices Guide (APG)](https://www.w3.org/WAI/ARIA/apg/) keyboard and state contracts (`aria-expanded`, `aria-controls`, `aria-selected`, roving `tabIndex`).

### Tables & Data Visualization
- Use `<table>` only for tabular data, never for layout.
- Include `<caption>` (or `aria-labelledby`/`aria-label`), `<th scope="col">` / `<th scope="row">`, and `<thead>`/`<tbody>`. For complex multi-level headers, use `headers`/`id`.
- For charts and data visualizations: provide a concise text summary, a keyboard/screen-reader-accessible data table alternative (or visually toggled table), >= 3:1 contrast for data series/markers, and patterns/labels so color is not the sole cue.

### Media & Captions
- Prerecorded video with audio: synchronized captions (`<track kind="captions">`) and audio description or media alternative.
- Prerecorded audio-only: full text transcript.
- No auto-playing audio > 3 seconds without a pause/mute control at the top of the page.
- Respect `prefers-reduced-motion` for background video/animations and provide a visible pause control for looping visual media > 5 seconds (**2.2.2**).

### Reduced Motion
- Wrap non-essential transitions, parallax, and keyframe animations in `@media (prefers-reduced-motion: no-preference)` or neutralize them under `@media (prefers-reduced-motion: reduce)` (`motion-safe:` / `motion-reduce:` in Tailwind).
- Keep functional feedback (e.g., opacity fade or instant state change) intact when motion is reduced.

### Accessible Authentication (3.3.8)
- Never block paste (`onPaste={e => e.preventDefault()}`) on password, email, or OTP fields.
- Allow password managers (`autocomplete="current-password"`, `autocomplete="new-password"`, `autocomplete="one-time-code"`).
- Offer non-cognitive auth mechanisms (passkeys/WebAuthn, magic email links, OAuth) or object-recognition alternatives rather than text/puzzle CAPTCHAs without accessible alternatives.

### Dynamic Content & Announcements (4.1.3)
- Mount live regions (`role="status"` / `aria-live="polite"`, or `role="alert"` / `aria-live="assertive"` for urgent errors) **before** content is injected into them; dynamically inserting a brand-new element with `aria-live` is inconsistently announced across screen readers.
- Use `aria-live="polite"` for toasts, filter counts, save confirmations, and loading-complete messages. Reserve `role="alert"` for time-sensitive errors.
- Avoid spamming live regions on every keystroke; debounce or announce on completion.

### Mobile & Touch Accessibility
- Minimum target size **24×24 CSS px** (WCAG 2.2 AA **2.5.8**); prefer **44×44 CSS px** for touch comfort.
- Do not lock orientation (**1.3.4**).
- Provide single-pointer button alternatives for swipe, pinch, long-press, and drag-and-drop (**2.5.1**, **2.5.7**).
- Fire actions on pointer-up / `click` rather than `touchstart` / `mousedown` (**2.5.2**).

### Third-Party Integrations
- Every embedded `<iframe>` must have a descriptive `title` attribute (or `aria-hidden="true"` + `tabIndex={-1}` if strictly decorative/tracking).
- Audit third-party widgets (chat widgets, cookie/consent banners, payment forms, calendars, auth modals, maps) for keyboard traps, focus obscuration, contrast, and accessible names.
- Never assume an "accessibility overlay" widget fixes underlying code barriers or provides legal compliance.

---

## 3. React & Next.js App Router Specifics

### Document & Metadata
- Set `<html lang="en">` (or the active locale) in `app/layout.tsx`.
- Export route-specific `metadata` / `generateMetadata` with a unique `title` on every page (**2.4.2**); use `title: { default: ..., template: "%s | Site" }` in root layout.

### Client-Side Navigation & Focus
- Next.js App Router uses client-side transitions via `<Link>`. Screen readers may not reliably announce route changes or reset focus unless handled cleanly.
- Ensure `<main id="main-content" tabIndex={-1}>` exists in the root layout with a skip link as the first focusable element in `<body>`.
- When building custom route-change announcers or focus managers, verify they work with React 19 / Next.js App Router without violating project lint rules (e.g., if `add-guardrails` bans `useEffect`, check whether Next.js built-in `<RouteAnnouncer>` covers the title announcement and handle focus transitions via event handlers or ask the user before introducing effects).

### Links vs Buttons
- Use `<Link href="...">` for navigation (changes URL/route). Never wrap a `<button>` inside `<Link>` or `<Link>` inside `<button>`.
- Use `<button type="button">` for in-page actions (opening dialogs, toggling menus, submitting forms with `type="submit"`).

### Images (`next/image`)
- `next/image` requires `alt`. Pass `alt=""` explicitly for decorative images; pass meaningful `alt` text for informative images. Never pass `alt={fileName}` or generic placeholders like `alt="image"`.

### Server & Client Components
- Keep semantic structure, landmarks, headings, and labels in Server Components whenever possible so HTML is immediately accessible without hydration delay.
- Interactive ARIA states (`aria-expanded`, `aria-controls`, `aria-invalid`, dialog focus trap) belong in Client Components (`"use client"`). Use `useId()` from React to generate stable, SSR-safe `id` / `htmlFor` / `aria-describedby` / `aria-labelledby` relationships without hydration mismatches.

### shadcn/ui & Radix Primitives
- Radix UI primitives (used by `add-shadcn`) handle dialog focus trapping, `Escape` dismissal, `aria-modal`, roving `tabIndex`, and keyboard navigation out of the box — **provided you supply their required accessible parts**:
  - Always include `<DialogTitle>` (use `className="sr-only"` if visually hidden) and `<DialogDescription>` (or `aria-describedby={undefined}` only when truly no description applies).
  - Always pair `<Input>` with `<Label htmlFor={id}>`.
  - Keep `Toaster` (Sonner) mounted once in `app/layout.tsx` and verify toast contrast and keyboard dismissibility.
  - Never strip `focus-visible:` ring utilities from `components/ui/*`.
