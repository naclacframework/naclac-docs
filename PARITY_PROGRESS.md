# Mintlify parity + DX progress (naclac docs)

Reference: `https://naclac-0d426068.mintlify.site/` (Mintlify, theme `mint`).
Local: `node bin/cli.js build ..\docs` then `node bin/cli.js start -p 3001` → `http://localhost:3001/`.
Browser tool: browser-use MCP (Claude in Chrome extension was not connected).

Goal agreed with the user (2026-12-09): the renderer must render any Mintlify
docs project faithfully (not be tailored to naclac's content), match the
Mintlify reference closely, improve DX where Mintlify falls short, and be
responsive on desktop / tablet / phone for every page.

## Confirmed findings

1. **Theme not supported.** `docs.json` says `"theme": "mint"`. The renderer
   only knows `luma` and `sequoia` (`content/nav.ts:208`); any other theme
   silently renders as `luma`. Its layout was built against swiv-docs
   (`sequoia`, see `SWIV_PARITY_AUDIT.md`). This is why the header, tabs,
   sidebar and widths differ from the reference.
2. Visible differences on `/migrating-from-anchor` at 1366×679 (dark):
   - Reference header is two rows: logo + search bar (`Ctrl K`) + "Ask
     Assistant" (`Ctrl I`) + GitHub link + theme button; second row holds
     underline-style tabs. Local is one row with pill tabs and icon-only search.
   - `navbar.links` (GitHub) is not rendered locally.
   - Reference active sidebar item is a tinted pill; local is coloured text.
   - Reference sidebar groups are bolder/larger; spacing differs.
   - Reference shows an "Ask a question" box (Mintlify AI assistant — hosted
     service, cannot be reproduced locally).
3. Fallbacks found (reported to the user, not changed yet):
   - `content/nav.ts:208` unknown theme → `luma`.
   - `content/nav.ts:245-247` invalid/missing colour hex → built-in default.
   - `content/nav.ts:259` missing `navbar.primary.label` → "Launch App".
   - `content/nav.ts:192` missing `docs.json` → tries `mint.json` (Mintlify's
     own legacy name; probably legitimate, needs a decision).
   - `next.config.mjs` asset sync swallows all errors ("Best-effort").
   - `bin/cli.js` installer falls back pnpm → yarn → npm.
   - `bin/cli.js` `--port`/`--host` invalid values → 3000 / localhost.
4. Content issue in `website/docs/docs.json`: `reference/prelude` is listed
   twice in the "Language reference" group.
5. `website/naclac-docs` is its own git repo (remote
   `naclacframework/naclac-docs`) with uncommitted changes from earlier work
   plus this session's fixes (CodeGroup, Columns, start command, SVG props).

6. **Gray palette is derived, not fixed** (confirmed): every `--gray-N` is
   Tailwind's `neutral-N` mixed 3% toward `colors.primary`, rounded.
   Verified exactly for all 11 steps against naclac (green `#16A34A`) and
   spot-checked (50, 500) against swiv (purple `#7a4deb`).
   `--background-dark` does NOT follow that rule (naclac `9 13 13`, swiv
   `11 10 15`); its derivation is still unknown — needs more mint-theme
   sites with known `docs.json` to pin down.
7. Reference captures (local only, not in repo):
   scratchpad `ref/migrating-dark-1366.html` (full DOM) and `ref/all.css`
   (all Mintlify CSS rules). Mint chrome uses `data-layout-item` hooks
   (toc, toc-item, page-header, pagination, footer) styled from one global
   stylesheet; content headings use `.anchor-link`; paragraphs are
   `<span data-as="p">`; tables sit in a full-bleed scroll wrapper.
   Fonts: Inter (variable) + "Paper Mono" (Mintlify-hosted, likely not
   redistributable — needs a decision).
8. Mint measured values (1366 wide, dark): navbar 64px row + 48px tab row
   (`--topbar-tabs-height: 3rem`), container `max-w-8xl px-8`, sidebar
   `18rem` sticky, content column `max-w-(content-width+5.95rem)` with
   `lg:pl-[5.7rem] lg:-ml-12`, TOC `w-[19rem] pl-10` sticky at `9.5rem`,
   H1 36px/600, H2 24px/600 -0.6px, H3 20px/600 -0.5px, body 16px/28px
   gray-400 (dark), inline code 14px/500 `px-2 py-0.5 rounded-md`.
   Pagination is plain text + chevrons (no cards); no feedback widget.

## Agreed decisions (2026-12-09)

- Add `mint` as a real theme; unsupported themes error clearly.
- Fix fallbacks 1, 2, 3, 5, 7 to error; keep `mint.json` (Mintlify's own
  legacy name); installer chain to be decided by the user.
- Duplicate `reference/prelude` removed from `website/docs/docs.json`.

9. Gray rule re-confirmed: deriving swiv's palette reproduces all 11
   previously hard-coded sequoia values exactly. Rule now also verified on
   hoppscotch (mint), helicone (mint), perplexity (almond), mintlify.com
   (sequoia). Does NOT hold for `aspen` (cartesia). Unverified for `luma`
   (left on its hard-coded table).
10. `--background-dark` samples: naclac & hoppscotch (green primaries)
    `9 13 13`; helicone (blue) `9 12 15`; swiv/sequoia (purple) `11 10 15`;
    mintlify/sequoia (green) `10 13 13`. Looks like a per-hue-family table;
    rule not derivable from outside. `mint` currently uses `9 13 13` — open
    question for the user.
11. Bug (all themes): `app/layout.tsx` set `.dark { --primary: colors.dark }`.
    Mintlify emits one `:root` block only; live mint page in dark keeps
    `--primary = colors.primary`. Override removed.
12. `CopyPageButton` copies the page URL, not Markdown; its "More actions"
    chevron also just copies; clipboard failure is silently swallowed;
    hidden below `sm`. Mintlify copies Markdown and opens a menu with the
    `contextual.options`. To raise with the user.
13. Real Mintlify navigation shapes the renderer cannot parse yet (seen in
    hoppscotch/firecrawl docs.json): `navigation.anchors` with groups,
    nested groups (object entries in `pages`), `versions`, link-only tabs
    (`href`), group `icon`. Phase 2 work.
14. Icons, social icons and the GitHub star icon are loaded from Mintlify's
    CDN (`d3gk2c5xim1je2.cloudfront.net`). Reusability/privacy concern to
    raise.
15. Mint fonts: Mintlify uses "Paper Mono" for code; we use JetBrains Mono.
    Licence of Paper Mono not verified — do not bundle without checking.

## Done (unverified until rebuilt and compared)

- `content/nav.ts`: themes `luma | sequoia | mint`; missing/unknown theme,
  missing/invalid colours, incomplete `navbar.primary` button, incomplete
  `navbar.links` entries now throw errors. Mint/sequoia
  grays derived from primary.
- New `components/mint/`: `navbar.tsx`, `sidebar.tsx`, `toc.tsx`,
  `page-parts.tsx` (page header, content wrapper, pagination, footer);
  `components/icons.ts` (icon URL resolution, errors on unknown library).
- `app/[[...slug]]/layout.tsx` + `page.tsx`: mint branch.
- `globals.css`: mint content typography; native page scrollbar restored
  for mint; `--container-8xl: 92rem`.
- `search.tsx` `hideTrigger`; `theme-toggle.tsx` `variant`; `mobile-nav.tsx`
  mint item styling, `links` in the mobile menu, `DocsTheme` type.

## Round 1 comparison (`/migrating-from-anchor`, 1366 dark) — confirmed

Pixel-equal: navbar, logo, tabs, sidebar group/active pill, eyebrow, H1,
TOC + first TOC item, fonts/colours of all of those. 1100px layout matches.
Differences found and fixed in round 2 (needs rebuild to verify):
- `.prose > :first-child` / `:last-child` margins (description +15px,
  first paragraph +15px, callouts +35px).
- Heading copy button made Mintlify's hover `.anchor-link` box (was inline
  "#", +1–2px heading height).
- Table wrapper: `1em` margin + `1em` padding, full-bleed 20px; table cell
  code `0.857em`.
- Code fences: meta now parsed (`mdx/fence-meta.ts`) → title header + frame
  (the installed CodeBlock already renders Mintlify's header/`p-0.5` frame
  when given `filename`). Options icon/highlight/focus/lines/wrap/expandable
  supported; unknown options throw. Applies to all themes.
- Tabs: first child of a tab panel loses its top margin (all themes).
- Mobile: row-1 bottom border, bolder search icon, Copy page shown below the
  description under 520px header width (container query), drawer width
  `85dvw` (19–22rem), 16px text, Mintlify tab-switcher style.
Known, intentionally different: search bar wider (no "Ask Assistant").

## Round 2 findings (user-reported + confirmed)

- User saw bullet dots on Tabs labels: my mint list rules styled component
  lists. Mintlify's prose rules exclude `.not-prose` and have zero
  specificity so component classes win. Fix: every mint content rule now
  excludes `.not-prose` subtrees and elements that carry a `class` (headings
  use `[id]` instead); body colour set via `--tw-prose-body` so component
  colour utilities still win.
- Step titles were grey and 12px low because the unlayered mint `p`/colour
  rules overrode `mt-2`/`text-gray-200`. Same fix.
- Note: the package puts its typography in `@layer utilities`, so moving the
  mint rules into `@layer components` does NOT work (tried, reverted).
- Installed `@mintlify/components` (1.0.19, latest 1.1.1 has the same
  classes) uses `stone-*` inside components; hosted Mintlify uses the
  primary-tinted `gray-*`. Fix (all themes): `--color-stone-N` →
  `rgb(var(--gray-N))`.
- Hosted-vs-package class diffs per component part (script `diff_parts2`):
  tabs-list dark border `gray-200/10` (fixed, all themes); Columns/CardGroup
  get `card-group gap-y-0 sm:grid-cols-[…]!` and no `not-prose` wrapper
  (all themes — re-verify swiv in phase 2); card hover lift/shadow disabled
  for mint (hosted only changes border colour); first/last-child margin
  reset limited to class-less elements (it was stripping cards' `my-2`).
- Green colour check: every green text/border/background computes
  identically on both sites in dark and light — user's "lighter green" not
  reproduced by measurement; asked the user to point at it.
- Package ships components the renderer does not register (Badge,
  Expandable, Frame, Icon, Panel, Tile, Tooltip, Tree, Update, View,
  Mermaid, Color, Property/ParamField) — phase 2.
- Pixel diff tool: `scratchpad/tools/pngdiff.py` (pure Python PNG decode,
  no Pillow). Background-tab screenshots time out; capture in one activated
  tab (`t2`) navigating between both sites.
- Paper Mono: SIL OFL 1.1 (Lost Coast Labs/Paper Design, based on Geist
  Mono). Bundling allowed with licence text. Needs user approval to
  download.

## Round 4 (2026-12-09) — confirmed, fixed in source

- browser-use outage cause: I passed two base64 screenshots into one `js()`
  call → daemon IPC "chunk exceed the limit" → every later call reused the
  dead connection. Recovery: stop stuck `browser_harness.daemon` processes,
  user reconnects the MCP server, start the daemon manually once. Rules now:
  never send large data into `js()`; one comparison per call; capture in my
  own window (`Target.createTarget newWindow`), which must stay visible
  (Chrome pauses hidden/covered windows, screenshots then time out).
- Paper Mono (OFL 1.1) bundled: `app/fonts/paper-mono/` (variable woff2,
  pinned commit 391e803, + OFL.txt); `--font-mono` for all themes. Inline
  code widths now match Mintlify to 0.01px.
- Mintlify named colours = Tailwind v3 sRGB swatches (measured list in
  globals.css `:root`), ours were v4 oklch → callouts etc. off. All themes.
- `html { font-feature-settings: "cv02","cv03","cv04","cv11" }` (Mintlify
  base rule). All themes.
- `<table>` had utility classes → excluded from mint table rules (+475px on
  migrating page). Classes removed from `mdx-loader.tsx` Table.
- Paragraph right after h2/h3/h4: margin-top 0 (Mintlify rule); was +2px
  per heading on every page.
- Footer: `mt-[86px]` = space Mintlify's assistant bar occupies above it.
- Card links underlined (package typography) → `a.card` no decoration;
  card icon `display:block` (was 3.6px low). All themes.
- Pagination chevron: Mintlify's 3×6 stroked chevron.
- TOC: active top-level item gets Mintlify's `-0.15px/0.15px` text-shadow.
- Copy icons: Copy-page and code-block copy buttons now a clipboard
  (Lucide, ISC) like Mintlify; code-block one via CSS mask on the package's
  `svg[viewBox="0 0 18 18"]` (the "copied" check icon is untouched).
- BUG in @mintlify/components `dedent` (all themes): strips the common
  indent of lines 2..n, ignoring line 1 → corrupted 8 code blocks (nacvm:74,
  code-generation:21,52, remaining-accounts:162, associated-token-accounts
  :136, migrating-from-anchor:270, verifiable-builds:78,
  build-a-launchpad:50). Also strips a shared indent when every line has
  one. Final fix: Turbopack loader rule in `next.config.mjs` →
  `mdx/keep-indent-loader.cjs` replaces the package's `dedent` module with
  one that only trims blank leading/trailing lines (throws a
  an error if the module's export shape changes). The earlier
  "\n"-prefix workaround was removed. Verify after rebuild: the 8 blocks
  above keep their indentation (hosted Mintlify renders them indented).
- Height sweep (before these fixes): migrating 0, others −23…−52 (= footer
  gap + 2px/heading). Launchpad −1074 was a measurement race (viewport not
  applied yet); re-measured fine.
- Verified equal: card grid, steps, code group (except icons above), TOC,
  page top in dark + light.

- VERIFIED after rebuild: loader rule applied; `/migrating-from-anchor`,
  `/concepts/remaining-accounts`, `/guides/associated-token-accounts` code
  text identical to hosted (trailing-newline difference only).
- Found: fences WITHOUT a language (trees, output, version lists) render as
  a bare div on ours (package skips highlighting when no language) vs
  `pre.shiki` plain text on hosted; ours 28px taller. Seen on nacvm (1),
  code-generation (2), verifiable-builds (4), build-a-launchpad (1). Fix:
  default `language="text"` in `Pre` and `CodeGroup` (all themes).
  Re-verify after rebuild.

## Deployment (Vercel) — 2026-12-09

- First deploy of `docs-mint` worked (`docs-mint-bice.vercel.app`) but only
  `/` resolved; deep links 404 until `cleanUrls: true` in `vercel.json`.
  (`docs-mint.vercel.app` belongs to someone else; the naclac project URL
  `docs-mint-naclac.vercel.app` is login-protected.)
- Log findings: npx installed the git dependency (~4 min), then the CLI
  installed the engine again into `~/.naclac-docs` (~3 min); pnpm failed with
  `ERR_INVALID_THIS` on Vercel and the CLI silently fell back to yarn with no
  lockfile (floating `^` versions); no build cache; total ~9 min.
- Decision (user): no lockfile commit, no npm publish. Install once, from
  GitHub, as a dependency of `docs-mint`.
- Changes (unpushed until the user pushes):
  - `bin/cli.js`: removed the pnpm→yarn→npm chain and the cache install;
    `findEngineNodeModules()` walks up from the package to the
    `node_modules` that contains Next.js, else fails with a clear error;
    `linkNodeModules()` errors instead of silently using another folder;
    `syncDocsAssets` no longer swallows errors; passes
    `NACLAC_DOCS_TURBOPACK_ROOT` (common ancestor of workspace and engine
    `node_modules`) because the old design only worked since a `yarn.lock`
    in the cache dir made Next infer a root containing both.
  - `next.config.mjs`: `turbopack.root` from that env var; removed the
    duplicated, error-swallowing asset copy (the CLI already does it).
  - `package.json`: exact versions (the set that built successfully:
    mintlify components 1.0.20, base-ui 1.8.0, @types/react 19.3.0, …);
    version 0.1.8 (workspace dir is version-keyed).
  - `docs-mint`: `package.json` (devDependency
    `github:naclacframework/naclac-docs#main`), `vercel.json`
    (`npx naclac-docs build . --out out`, `cleanUrls`), `.gitignore`,
    `.mintignore` lines.
- Local checkout needs `pnpm install --ignore-workspace` inside
  `naclac-docs` (it is not a member of the `website` pnpm workspace).
- UNVERIFIED: Turbopack accepting `turbopack.root` above a symlinked
  `node_modules`; `npx naclac-docs` resolving the local bin on Vercel;
  Mintlify hosting ignoring `package.json`. Pin the dependency to a commit
  hash once stable (currently `#main`).

- RESULT (2026-12-09): new CLI works locally and on Vercel. Vercel build
  ~9 min → ~1.5 min (install 55 s, engine build ~1 min, 154 MB build cache
  uploaded). All 47 listed pages 200 on `docs-mint-bice.vercel.app`; unknown
  URL → the renderer's 404 page; Paper Mono served. `cleanUrls` needed
  (confirmed: without it only `/` worked).
- Language-less fences: `language="text"` did NOT fix them. The package's
  `getShikiHighlightedHtml` returns early for `language === "text"` (and
  `className === "lang-text"`), so the block stays a bare div. Any other
  plain-text name (`plaintext`) goes through shiki as lang "text" and gives
  hosted-identical `pre.shiki`. `fenceLanguage()` now maps missing and
  `text` → `plaintext` (Pre and CodeGroup). Verify on next deploy with the
  7-page code-text compare (live vs hosted).
- Known, not fixed: hosted keeps every CodeGroup tab's `<pre>` in the DOM
  (hidden); ours renders only the active tab (package behaviour). No visual
  difference; affects text search of inactive tabs.

## Live-vs-hosted sweep (2026-12-09, `docs-mint-bice.vercel.app`)

- Method: per page, top-level `#content` children (y, height), page height,
  footer; text compare (`innerText`); block text compare. Measure only after
  `document.fonts.ready` + 2.5 s, in a visible window (hidden windows time
  out). Pages 0–27 of the list done (46 left: 28–47 not yet measured).
- Code blocks: 7/7 pages identical to hosted after `plaintext` fix.
- Fixed (all in source, need push + redeploy to verify):
  - Table cell inline code was 12.25px (specificity tie between the cell rule
    and the general inline-code rule); hosted 12px. +1px per row with code →
    affected every table page (migrating +28, optional-accounts +21,
    runtimes +9, errors +7, account-constraints +6, …).
  - `#content` is now `@container/columns-container` (hosted): independent
    formatting context → last list item's bottom margin stays inside (the
    −5…−8px pages: quickstart, escrow, launchpad, pdas, dynamic-fields,
    safety-model) and Columns container queries work.
  - Heading link: was a `<button>` containing a literal "#" (visible in
    copied text/screen readers/search). Now an empty
    `<a class="anchor-link">` + CSS icon, like hosted; headings are `flex`.
    All themes (swiv/sequoia: hover affordance changes from "#" to the
    link icon, matching hosted Mintlify).
  - Typographic quotes: hosted turns `'` into `’` in prose. Added
    `remark-smartypants` 3.1.0 (quotes only; dashes/ellipses off). After
    deploy, re-run the text compare to see if hosted also converts `--`,
    `...`, or double quotes.
- Known leftovers: package's hidden "Copy" tooltip text inside every code
  block's copy button appears in `innerText` (hosted has none); hosted keeps
  inactive CodeGroup tabs in the DOM.
- Content drift: hosted pages `/concepts/events`, `/zero-copy/*` etc. show
  height differences even with identical text after normalisation → likely
  the same causes above; re-check after deploy.

## Sweep 2 (after the table/container/heading/quotes deploy)

All 47 pages measured: 34 within 3 px of hosted, 13 differing. Causes found:
- BUG (all themes, latent): code blocks rendered as a bare `<pre>` with no
  frame on some pages (`/guides/on-chain-metadata` Trim block,
  `/concepts/events` event_cpi block, …). `Pre` was a client component that
  checked `isValidElement(children)`; Next streams some `children` as lazy
  RSC chunks (`$L33`) depending on payload layout, so the check failed and it
  fell back to `<pre>`. Fix: new server module `mdx/code-blocks.tsx`
  (`Pre`, `CodeGroup`) reads language/text/meta where the element tree is
  complete and passes plain data to client `CodeBlockView` /
  `CodeGroupView` in `mdx-components.tsx`. `Steps` no longer filters
  children with `isValidElement` (it silently dropped lazy children).
- Table cell inline code: `font-size: 12px` exactly (0.857em computed
  11.998px; a 0.002px difference changed wrapping of long tokens in 150px
  cells → rows ±20px, e.g. pod-types, runtimes, type-mapping,
  account-layout).
- Card grid: first card lost its `my-2` top margin (Typography zeroes
  `.prose > :first-child`) → `.card-group > .card { margin-block: .5rem }`
  (`/examples` 16 px).
- Known/unfixed: icon CDN path differs (`/v7.1.0/regular/x.svg` vs hosted
  `/fontawesome/v7.2.0/regular/x.svg`; both exist, glyphs equal); hosted
  `columns` has `dark:prose-dark`; hosted cards are `div role=link`, ours
  `a`. Icons come from Mintlify's CDN (privacy/reuse concern, pending).
- Still to check after deploy: events (−50), type-mapping (−46),
  pod-types, on-chain-metadata (bare pre), remaining pages with diff.

## Sweep 3 (after server code blocks / 12px / card margin deploy)

37/47 pages within 3 px of hosted; the other 10 are all tables
(migrating, account-constraints, runtimes, account-layout, pod-types,
cli/commands, cli/naclac-toml, reference/prelude, type-mapping,
account-space). `/concepts/events` −50 → −2 and `/examples` 0: the server
code-block and card-margin fixes confirmed live (no bare `<pre>` left).
- Table cause: hosted cell padding is 8px on both sides, except first
  column (left 0) and last column (right 0); mine was 0 left on every cell,
  so cells were 8 px too wide and wrapped differently. Fixed (th and td).
- Icons: user chose to keep loading them from Mintlify's CDN (option 1).
  Font Awesome Free icons are CC BY 4.0 (bundling allowed with licence), but
  7 of the 8 icons in these docs are `regular`-style Pro icons not in the
  free set; only `handshake` is free in `regular`. Decision recorded; no
  action.
- NOTE: Vercel dependency is `#main`; the redeploy did pick up new commits
  (build cache did not pin the old git dependency).

## Sweep 4 (after table padding deploy)

- migrating-from-anchor and pod-types now OK (padding fix confirmed). Still
  differing: account-constraints −7, runtimes +8, account-layout +9,
  cli/commands −22, naclac-toml −7, prelude −4, account-space −6, and
  type-mapping flipped to +54.
- type-mapping cause: wide tables scroll sideways and the native
  scrollbar adds ~10 px per table (6 tables ≈ +54). Hosted hides the
  native scrollbar and overlays a 4px track/thumb (visible on hover/scroll).
  New `MintTable` (client, `mdx/mdx-components.tsx`) + `.mint-table` CSS:
  hidden native scrollbar, overlay track with draggable thumb; `Table` in
  `content/mdx-loader.tsx` uses it only for theme `mint`.
- Next: re-run sweep; investigate account-constraints / runtimes /
  account-layout / cli/commands / naclac-toml / prelude / account-space
  (first diverging elements are tables).

## Sweep 5 and the pink redesign (2026-12-10)

- After the overlay-scrollbar deploy: tables fixed on migrating, runtimes,
  account-layout, pod-types. Remaining −4…−22 px on account-constraints,
  cli/commands, naclac-toml, prelude, type-mapping, account-space = exactly
  1 px per table (hosted scroll viewport is 1 px taller than its table) →
  `.mint-table > div:first-child` now `padding-bottom: 1px`.
- Phone (390): 40/47 within 3 px; the 6 differing pages are the same 1 px
  per table (guides/testing re-measured identical). Tablet (820): every page
  8–10 px short = footer gap. Hosted gap above the footer (assistant bar
  height): 86 px below 640, 94 px for 640–1024, 86 px from 1025 →
  `mt-[86px] sm:mt-[94px] min-[1025px]:mt-[86px]`.
- Mintlify agent (dashboard editor) pushed 3 commits to `docs-mint`: pink
  palette `#DC4B82 / #ED679B / #C73C6E`, navbar logos (`/logo/light-white.png`,
  `/logo/dark-new.png`, `logo.href "/"`), favicon `/logo/naclac-icon.svg`,
  and `style.css` (light-mode link/code/selection tints). Renderer already
  reads `logo`, `favicon` and `style.css`.
- Pink check: grays match hosted exactly (3 % rule now confirmed for a 3rd
  hue). `--background-dark` did NOT: renderer `9 13 13` (green) vs hosted
  `14 11 14`. Data points (primary → bg dark): green 149°/170° → 9 13 13,
  blue 237° → 9 12 15, purple 290° (sequoia) → 11 10 15, pink 0.7° →
  14 11 14: Mintlify uses a small set of hue-bucketed tints, rule unknown.
  Added `background.color.dark|light` support (real Mintlify setting) and
  `mintDarkBackground()` (hue interpolation between those anchors; exact at
  the anchors, estimate elsewhere).
- Contrast (WCAG): light-mode `#DC4B82` on white 3.91:1 (below 4.5 for small
  text: eyebrow, active sidebar item), `#C73C6E` 4.88:1, `#8F2650` 8.2:1;
  dark mode `#ED679B` 6.54:1.
- Local `docs-mint` clone is 3 commits behind origin and has uncommitted
  edits to `concepts/errors.mdx` and `concepts/events.mdx` (not made by
  this session).

## Sweep 6 — layout parity reached (2026-12-10)

After the footer-gap fix (`sm:max-[1024px]:mt-[94px]`; the earlier
`sm:` + `min-[1025px]:` pair made both rules apply at ≥1025 and the 94 won):
- desktop 1366: 47/47 pages within 3 px of hosted.
- tablet 820: 47/47 (one timeout re-measured fine).
- phone 390: 46/47. `/reference/account-space` −19 px: hosted table header
  code is 12.25 px, body-cell code 12 px; my `td, th > code` rule made header
  code 12 px so the header fit on one line (hosted wraps to two). Rule now
  `td > code` only.
- Dark background now matches hosted for pink (`14 11 14`), primary
  `#C23F71` live, grays match, logos/favicon live (transparent PNGs, no box).
- BUG (custom CSS): the agent's `style.css` (pink light-mode links and
  inline code) did not apply: it is injected as `#docs-custom-css`, but my
  unlayered mint rules had higher specificity than ordinary custom selectors
  (`html:not(.dark) .prose a`). Prefixes of the link, inline-code, strong and
  heading rules are now wrapped in `:where()` (and `:not(.anchor-link,
  .card)` in `:where`) so any project CSS wins while still beating the
  package's layered typography. Verify after deploy: light-mode link
  `#C73C6E`, inline code `#8F2650` on `#FCE6EE`.
- Remaining ideas: hosted `dark:prose-dark` on card groups; icon CDN path;
  hosted keeps inactive CodeGroup tabs in the DOM; navbar/drawer/search
  interaction comparison on tablet and phone; light-mode colour sweep.

## Page action menu (2026-12-10)

Hosted Mintlify's "Copy page" menu, verified by clicking each item: Copy page
= `fetch('/<page>.md')` + clipboard; View as Markdown = open `/<page>.md`;
ChatGPT `https://chat.openai.com/?hints=search&q=Read from <origin><page> so I
can ask questions about it.` (page URL, no .md); Claude
`https://claude.ai/new?q=…<page>.md…`; Perplexity
`https://www.perplexity.ai/search?q=…<page>.md…`; Copy MCP / Cursor / VS
Code use `<site>/mcp` (a server Mintlify hosts).
- New `lib/page-markdown.mjs`: MDX → Markdown. Callouts → `> [!NOTE|TIP|
  WARNING]`, Step → `**N. title**`, Tab → `> [tab] title`, Card →
  `> [card] [title](/page.md)`, code fences kept, links to existing pages →
  `.md`; unknown components fail with file:line. Tested against hosted
  `.md` for all 47 pages: 44 identical word sequences; 3 differ only because
  of local uncommitted edits (instructions, remaining-accounts) and one
  source list numbering.
- `bin/cli.js` `generateMarkdownPages()` writes `<id>.md` for every page in
  `docs.json` into the workspace `public/` (served by dev, copied by export),
  tracked by a manifest so removed pages disappear; errors if docs.json lists
  a page with no `.mdx`.
- `components/context-menu.tsx` replaces `copy-page-button.tsx` (deleted):
  split button + dropdown; supports `copy, view, chatgpt, claude,
  perplexity`. `nav.ts` `resolveContextualOptions()` warns once for any
  other option (mcp, add-mcp, cursor, vscode, grok, aistudio, devin,
  windsurf, assistant …) and does not show it. Needs a user decision for the
  MCP ones. Icons are generic (clipboard, markdown, sparkle), not brand
  logos.
- docs-mint: removed 10 unused logo/image files (kept `naclac-dark.png`,
  `naclac-light.png`, `naclac-icon.png`).
- Not yet verified in a real build: the menu itself, `.md` files in `out/`.

## Final layout verification (2026-12-10, deploy with the action menu)

- Desktop 1366: 47/47, tablet 820: 47/47, phone 390: 47/47 within 3 px of
  hosted (timeouts retried; ±8 px results re-measured).
- Hosted's bottom bar height flickers between 86 px and 94 px between loads
  (same page measured 4788/4996 etc.), so an isolated ±8 px result with all
  blocks matching is reference noise; re-measure before treating it as a bug.
- Custom CSS (`style.css`) now applied: links `#C73C6E`, inline code
  `#8F2650` on `#FCE6EE`, strong text identical to hosted.
- Action menu verified live: `/<page>.md` served as `text/markdown`; Copy
  page copies the Markdown (4238 chars for quickstart); View opens the `.md`;
  ChatGPT/Claude/Perplexity open with the same prompt patterns as hosted.
- Icons switched to Mintlify's own artwork (`components/context-menu-icons.tsx`,
  path data checksummed identical for all five). Perplexity has no CDN icon;
  CDN has `openai`/`claude` Font Awesome marks that differ from the menu art,
  so the artwork is embedded instead. Not yet deployed.
- Phone menu: fits inside the viewport. Hosted menu is content-sized (256 px
  on phone with MCP items); ours is a fixed 17.5 rem. Minor, left as is.
- MCP options (`mcp`, `cursor`, `vscode`) still listed in docs.json: warned
  and hidden. Decision: remove from docs.json; MCP would need a backend.

## Icons deployed (2026-12-11)

- Live menu icons verified: path-data checksums of all five equal hosted's.

## Light-mode sweep (2026-12-11, desktop 1366)

- 7 pages x 2 scroll positions screenshot-diffed (2-3.6% pixels, all text
  anti-aliasing plus the items below), plus computed-style comparison of
  cards, tabs, tab panels, tables, callouts, hr, lists, code, headings, TOC,
  sidebar, navbar on 6 more pages: colours, sizes, weights, padding, radius
  and heights match except the items below.
- Fixed (not deployed): TOC marks the parent h2 as active together with the
  active child h3 (hosted does; ours marked only the child). Heading inline
  code is 0.9em inside h3 (hosted, Tailwind typography); ours was 0.875em,
  which made the pill 3 px narrower and the heading 0.25 px shorter.
- Fixed (not deployed): theme menu now matches hosted: `role=menu` /
  `menuitem`, `min-w-32` (128 px, was 144), 3 px offset below the trigger
  (was 8), only the selected item is `font-medium`, sr-only "Switch to x
  theme", trigger icon `gray-500` (was `gray-600`) with 70% hover, menu icons
  inherit the item colour. Applies to `variant="plain"` (mint navbar) for
  colours; roles/size/weights apply to all themes.
- Known, not fixed: the gray scale is off by 1/255 in some channels
  (hosted for primary #C23F71: gray-100 243 239 241, 200 228 224 225,
  300 211 207 209, 400 164 160 161, 700 68 64 66; ours 243 240 241,
  228 224 226, 211 208 209, 164 160 162, 68 64 65). sRGB mix at exactly 3%
  does not reproduce hosted exactly even for the green site; a ratio of
  ~3.05% fits 43 of 44 observed values but has no known origin, so it was
  not applied.
- Known, structural only: hosted renders paragraphs as `<span>` and cards as
  `div role=link`; ours uses `<p>` and `<a>`. No visual difference.
- Hosted-only features not implemented: "Ask Assistant" navbar button and
  the sparkle "Ask AI" button on code blocks.

## Navbar / drawer / search interactions, phone 390 (2026-12-11)

Compared closed navbar, "More actions" menu, navigation drawer, search
(empty, typed) against hosted.

- Fixed (not deployed): phone "More actions" is now hosted's pill: a
  `w-72 p-1 rounded-2xl ring-1` panel at top right with a Close button and
  only the docs.json navbar links (ours was a card listing the tabs plus
  links). Backdrop `bg-black/40` without blur; 250 ms scale/fade in. New
  component `MintMobileNavbarMenu` in `components/mobile-nav.tsx`; the
  button shows only when there is at least one link. For `navbar.primary`
  of type github the repo name is listed as a link (hosted behaviour for
  that case not measured).
- Fixed (not deployed): navigation drawer (mint) rebuilt after hosted's
  markup: one scroll area holding header, tab dropdown and groups
  (header used to stay fixed); logo 26 px; theme switch 104x38 with 30 px
  buttons, 14 px icons, `aria-pressed`, active `gray-200/50` (dark
  `gray-900`); header `mb-6`, dropdown `mb-6`, group heading `mb-3.5`,
  groups `mt-6`; dim backdrop without blur; no shadow; Close button visible
  on keyboard focus only; tab dropdown opens as a `role=menu` panel
  (`rounded-2xl p-1.5`, 4 px below the button, check mark on the active
  tab); slide-in 450 ms `cubic-bezier(.32,.72,0,1)`. Other themes keep
  the old drawer.
- Fixed (not deployed): page action menu is content-sized (`w-max`, 276.7 px
  on desktop like hosted; ours was fixed 280 px) and opens 4 px below the
  trigger (was 8).
- Not matched, left open: hosted phone page-action menu is 243 px wide at
  x=120; ours is positioned from the right edge, so its position differs by
  up to 30 px (rule used by hosted's popup positioning not derived).
- Search is the largest remaining gap. Hosted (server-side index): empty
  query shows only the 62 px search bar; results are sections and pages
  with a `#` / page icon, title plus "Page > Heading" breadcrumb, matched
  words in pink, footer hints (Select / Open / Close), "No results for
  "q"" state; matches body text ("rent exempt" finds sections whose body
  mentions it), up to ~7 results. Ours searches page titles only (query
  "pda" returns 2 pages where hosted returns 6 sections), lists all pages
  for an empty query, blurs the backdrop. Needs a decision: a client-side
  index built by the CLI from the generated Markdown (new dependency or own
  scorer; anchors must equal rehype-slug ids).
- Tablet (820) not compared yet; "Ask Assistant" button/bar still not
  implemented (needs a backend).

## Verified live after deploy (2026-12-11)

- Desktop: heading code pill 120.09 x 28 (identical to hosted); TOC active
  sequence identical at 5 scroll positions; theme menu 128 x 118, 3 px gap,
  weights and trigger colour identical.
- Phone 390 and tablet 820: "More actions" pill and navigation drawer
  match hosted (backdrop pixel value identical, drawer pixel diff 0.3-0.5%,
  only the selected state of the theme switch differs because hosted was in
  "system" and ours in "light").
- Page action menu: height and top position match; width was 258.7 vs
  hosted 276.7 because hosted reserves an invisible 14 px check after every
  item, and the arrow colour differed (hosted `gray-600`/`gray-400`).
  Hosted copy label sequence: "Copying..." then "Copied" for ~1.75 s then
  "Copy page". Fixed in code (not deployed): invisible check, arrow colour,
  "Copying..." / "Copied" labels.

## Search rewrite (2026-12-11, written, not deployed)

- Index: `app/search-index.json/route.ts` (static, `force-static`) returns
  `buildSearchIndex()` from `content/search-index.ts`: every docs.json page
  compiled with the page pipeline plus `mdx/rehype-search-sections.ts`,
  which runs right after rehype-slug and splits the page into sections at
  h2/h3/h4 (anchor = the heading id rehype-slug assigned, so links equal the
  rendered anchors). String `title`/`description` attributes of JSX
  components count as text. `mdx-loader.tsx` now exposes `evaluatePage`.
- Ranking (`components/search-engine.ts`): every query word must occur in
  the page title, a heading or the body; heading > page title > body;
  phrase bonus; limit 10. Hosted's own ranking is server side and is not
  reproduced (for example "rent exempt" returns different sections there).
- UI: `Search` takes `variant="mint"` (used by the mint navbar) with hosted's
  dialog markup: 640 px at 54 px from the top (phone: 16/22 px), empty
  query shows only the 62 px bar, `#` / page icons, title and
  "Page > Heading" (or "Tab > Group") crumbs with pink matches, footer
  hints only when there are results, "No results for "q"" at 366 px height,
  `bg-black/40` backdrop with no blur. Other themes keep their layout but
  use the same index (results link to the heading).
- Index fetch failure shows the error in the dialog and in the console; no
  fallback to page-title search.
- Not matched: "Ask Assistant" button inside the dialog.

## Search verified live (2026-12-11)

- `/search-index.json`: 47 pages, 571 sections, 392 KB.
- Desktop 1366 dialog: x=356, y=54, width 640; empty query 62 px tall;
  no-result state 366 px tall with "No results for “zzzzq”"; results with
  `#` / page icons, pink matches and footer hints; Arrow keys move the
  highlight, Enter opens the heading (scrolled to it). Phone 390: dialog at
  16 px / 22 px like hosted.
- Differences found and fixed (not deployed): result limit was 10 (hosted
  shows 6 in both samples seen); first breadcrumb used the sidebar title
  (hosted uses the page's `title`); the index now stores the frontmatter
  `title`.
- `getGithubStars` no longer returns null on failure: malformed URL, network
  error, non-2xx status and unexpected body all throw. Renderer errors carry
  no "Naclac" prefix (that prefix is reserved for the framework itself).
  null only when docs.json has no GitHub link.
- Browser automation stalled repeatedly on this machine while free RAM was
  about 300 MB; layout of the dialog measured 2 ms, so those stalls were not
  caused by the page.

## Inline components and MDX errors (2026-12-16, written, not deployed)

- docs-mint gained `benchmarks.mdx`, which declares `export const BenchChart`
  (uses `useState` and click handlers). Server-side `evaluate` cannot run
  that, so pages with a top-level `export` outside code fences are now
  compiled with `serialize` and rendered by the client component
  `mdx/client-mdx.tsx` (`MDXClient`), with React hooks in scope and the same
  component map; a render error shows an alert in the page. All other pages
  stay server rendered.
- `next-mdx-remote-client`'s `evaluate` returns `{ content: <empty div>,
  error }` instead of throwing when a page does not compile. The old code
  ignored `error`, so a page with any MDX/math syntax problem rendered
  blank with no message (very likely the earlier swiv "mechanics page shows
  nothing" bug). `evaluatePage` now throws `Could not compile <page>.mdx:
  <reason>`, so the build fails and names the page. Expect pages that were
  silently blank to start failing builds until fixed.
- `CardGroup` moved into `mdx/mdx-components.tsx` (shared by server and
  client maps).
- The CLI's Markdown export (`lib/page-markdown.mjs`) failed the whole build
  on `<BenchChart>` ("not supported in Markdown export"), the likely Vercel
  error. It now blanks top-level `export const|let|var|function|class`
  statements (bracket/string/template aware) and omits the page's own
  self-closing components from the `.md` (they have no Markdown form); a
  page component with children, or an unsupported `export` form, is an
  error naming file and line. Checked against benchmarks.mdx: 5965 chars, no
  chart code, all sections and steps kept.

## Inter bundled (2026-12-16)

- A build failed because `next/font/google` could not reach
  fonts.googleapis.com. Inter is now a local font: `app/fonts/inter/
  InterVariable.woff2` (352 KB, downloaded from the official rsms/inter
  repository) with its SIL OFL 1.1 licence beside it, loaded through
  `next/font/local` like Paper Mono. Builds no longer need the network for
  fonts. The variable font keeps the `cv02/cv03/cv04/cv11` features the
  page CSS enables.

## In progress

- Deploy inline components + MDX error reporting; build docs-mint and
  swiv-docs locally to find pages that now fail.
- Deploy the search title/limit fix and the star count change.
- swiv-docs (`sequoia`): it built with the new search; smoke test pending.
- swiv-docs (`sequoia`) regression check: needs a local build of
  `website/swiv-docs` (no reference or deployment known).
- Search rewrite awaiting a decision (see above).

## Next steps

1. Implement the `mint` theme shell (header, tabs, sidebar, content widths,
   TOC) from measured reference values.
2. Page-by-page comparison of all 50 pages at 1366 / 820 / 390 widths,
   dark + light, logging each difference and fix here.
