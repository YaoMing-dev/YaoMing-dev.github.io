# Design system: Ly Tong Minh portfolio

An editorial index: type and hairlines on paper, one green accent, and real figures (0.85 F1, 0.782 mAP@50) as the only display moments below the hero. It grows out of the original `index.html`; nothing was redrawn from scratch.

Files:
- `assets/tokens.css`: every raw value. Components never use a literal colour, size or duration.
- `assets/site.css`: base styles and components.
- `assets/pipeline-flow.js`: the PipelineFlow component.
- `styleguide/index.html`: live specimens of all of the above (`/styleguide/`, noindex).
- `content/cv.json`: the single content source for the site and the CV PDF.

## Principles

1. **Type does the work.** Hierarchy comes from size, weight and family, never from boxes or colour fills.
2. **Hairlines, not containers.** Sections and list items are separated by 1px rules. Nothing on the site is a card.
3. **One accent, used for meaning.** Green (hue 158) marks figures, hover, the current step and success. Signal orange marks failure only, as text or stroke, never as a fill.
4. **Numbers and real results are the illustrations.** Photos are model output or product screens, never stock. A project shows a figure only if the repo backs it (README or code). With no figure, the column stays empty.
5. **Facts from code.** Every node, endpoint, status code and number in a pipeline comes from the repo. Unknown values show `—` or `TODO`, never an estimate.

## Tokens

| Group | Tokens | Notes |
|---|---|---|
| Colour | `--color-paper`, `paper-2`, `ink`, `ink-2`, `muted`, `rule`, `rule-strong`, `accent`, `accent-ink`, `signal`, `focus` | oklch. Light and dark sets. Dark follows the OS unless `data-theme` is set. `rule-strong` and `signal` are new. |
| Families | `--font-display` Newsreader, `--font-body` Hanken Grotesk, `--font-mono` IBM Plex Mono | Mono is new: stacks, logs, node sublabels, dates in the timeline. |
| Scale | `--step--2` 13px (mono) … `--step-4` clamp(2.6rem, 5.5vw, 4.5rem) | `--step--2` is new. |
| Rhythm | `--lh-tight` 1.04, `--lh-snug` 1.25, `--lh-body` 1.65, `--lh-mono` 1.55; `--measure` 62ch | |
| Space | `--space-0` 0.25rem … `--space-6` 6rem | `--space-0` is new. |
| Lines | `--rule-hair` 1px, `--rule-strong` 2px, `--rule-dash` 4 4 | 2px is only for "current": the active edge and the current step. |
| Radius | `--radius` 4px, `--radius-0` 0 | 4px is the maximum anywhere. |
| Motion | `--dur-1` 120ms, `--dur-2` 160ms, `--dur-3` 320ms, `--dur-step` 2400ms, `--ease` | All become 0 under `prefers-reduced-motion`. |

## Components

| Component | Class | Rules |
|---|---|---|
| Nav | `.nav`, `.nav__links`, `.wordmark` | Wordmark in display face. Current page: `aria-current="page"`, shown as an accent underline. Below 560px it takes two rows: wordmark, theme and language, then the links; nothing hides behind a menu icon. |
| Hero | `.hero`, `.hero__title`, `.hero__lede`, `.facts` | 8/4 grid: statement left, facts list right. One column below 860px. |
| Figures | `.figures`, `.figure__value`, `.figure__label`, `.figure__note` | The display numbers. Ink rule above, value in accent display face, label in body, caveat in mono (for example "8-image validation set"). Max 3 on the home page. |
| Work index item | `.work`, `.work__item`, `.work__meta`, `.work__title`, `.stack`, `.work__links`, `.work__figure` | 3/6/3 grid: number and kind / text / figure. The whole row is clickable through the title link. Stack is mono text joined by `·`, never chips. |
| Lead project | `.feature`, `.matrix` | Home page, one project only (`home.feature` in `cv.json`). Text and one real output photo, then confusion matrices as tables: green on the diagonal (correct), ink elsewhere, row percentages. |
| Timeline entry | `.timeline`, `.timeline__entry`, `--current` | 3/9 grid: dates in mono plus employment type / org, role, bullets. The current entry's date is in accent. |
| Button | `.btn`, `.btn--line`, `.btn--small` | Solid ink for the one primary action per view, line for the rest. Min height 44px (36px small). 4px radius. |
| Link | `a`, `.link-quiet` | Underline in rule colour, turning accent on hover. Quiet links (nav, "all projects") have no underline until hover. |
| Language switch | `.lang` | `EN / VI` text buttons with `aria-pressed`. Choice is stored in localStorage; `?lang=vi` also works. Content swaps through `data-vi` and `data-en` attributes. |
| Theme toggle | `.theme-toggle` | Text button ("Dark"/"Light"), stored in localStorage. |
| PipelineFlow | `.flow` + `pf-*` SVG classes, `.steps`, `.log` | See below. |
| Decisions | `.decisions`, `.decision` | "How it's put together": a title, then problem / solution / trade-off as a definition list. Two columns, one below 860px. |
| Footer | `.footer`, `.footer__close` | Closing line in display face with the email link, then a colophon row. |

## PipelineFlow

Data shape, one or more flows per project:

```js
{
  id, title: {en, vi},
  nodes: [{ id, kind: 'input'|'model'|'service'|'store'|'external'|'output', label, sub, col, row }],
  edges: [{ id, from, to, label }],
  steps: [{ nodes: [], edges: [], failed: [], text: {en, vi},
            log: [{ tag: 'RUN'|'LOG'|'REQ'|'INFER'|'EXT'|'JOB'|'SQL'|'SMTP', text, status, ms }] }]
}
```

- **Drawn from data.** `col` and `row` place a node on a grid and edges are routed automatically. Below 720px the axes swap, so the diagram runs top to bottom. A node may carry `narrow: [col, row]` to set its own phone position (the home flow does, from `home.heroFlow.layoutNarrow`). The canvas also scrolls sideways.
- **Kinds are told apart by shape and a mono kind label, not by colour or icon.** Input and output have square corners. Models and services have a 4px radius. Stores have a lid line. External services have a dashed border.
- **States:** idle (rule-strong stroke), done (ink stroke), active (2px accent stroke; the edge animates a moving dash), failed (2px signal stroke).
- **Steps list and log stay in sync with the diagram.** The ordered steps list is the text alternative: each item is a button, and the current one has `aria-current="step"`. Log lines use mono, with a status in accent (2xx) or signal (4xx/5xx), and a duration that shows `—` until measured.
- **Playback:** autoplays only when the diagram is on screen and motion is allowed. Any interaction (buttons, step click, ← and → keys on the focused canvas) stops autoplay for good. A polite live region announces steps only when the visitor drives.
- **Log text is copied from the code** (print statements, routes, status codes). Durations stay `—` until a real run is timed.

## Not allowed

Pills, chips or tag badges · gradients · glow or decorative shadows · glassmorphism or backdrop blur · emoji and decorative icons (the GitHub and LinkedIn marks are the only icons) · cards, and cards inside cards · Tailwind default blue or any second accent hue · radius above 4px · avatars and stock photos · numbers without a source.

## Accessibility checklist

- Text contrast ≥ 4.5:1 in both themes (muted on paper included). Focus ring: 2px `--color-focus`.
- Every interactive element is a real `<a>` or `<button>`. Hit areas are at least 36px tall.
- `lang` on `<html>` follows the language switch.
- Diagrams have `role="img"` with a title. The steps list carries the same information as text.
