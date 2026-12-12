# Qaraqalpaq Tili — design MASTER

The global design rules. A page that needs an exception gets `design/pages/<page>.md`; before
building a page, read its page file if it exists, otherwise this file. CLAUDE.md decisions always
win. This folder is not deployed (`.vercelignore`). Visual reference: the approved mock-up
`.tmp/redesign/plus.html` (backup: `D:\Desktop\website-backups\redesign-2026-12-01`).

## 1. Files and how a page joins the new design
- `css/tokens.css` — EVERY value: colours, the two accents, silver / chrome, jewel tones, the light,
  type, radii, spacing, shadows, motion, layers. Components and pages use only these variables.
- `css/ui.css` — the shared components (below) + a bridge that maps the old variables of
  `css/styles.css` (`--teal`, `--bg-elevated`, …) to the tokens, so the parts styles.css still
  draws (pop-ups, translator, tour) take the new palette.
- `css/<page>.css` — only the arrangement of one page (`css/home.css`). No new colours there.
- A redesigned page: `<html class="ui">`; stylesheets `styles.css → tokens.css → ui.css → <page>.css`
  (same `?v=`); in `<head>` the guide-done script, the THEME script and the STUDIO LIGHT script, in
  that order (copy them from index.html); first thing in `<body>`: `<div class="studio-light" aria-hidden="true"></div>`;
  header = `header.nav.ui-nav` with `<span class="nv-island" aria-hidden="true"></span>` as the
  first child of `.nav-inner`.
- SCRIPTS since v138: there is no app.js any more. `js/core.js` (every page: language, storage, streak, account, navbar, UI layer, shared helpers) → `js/translator.js` (Home, Dictionary) → `js/pages/<page>.js`. Plain `defer` scripts, one shared global scope, no build step; `init()` runs after all of them. Where this file says app.js "BLOCK", grep the block name in `js/`. Code used by two or more pages goes to core.js. Every local script and style tag carries the same `?v=`: vercel.json caches versioned /js and /css for a year, so a release WITHOUT a bump does not reach returning visitors. A changed picture in public/3d needs a new file name.
- app.js "UI LAYER" runs only on `html.ui`: navbar indicator + island, card light / spotlight /
  tilt, touch ripples, count-up numbers (`data-to`), filling bars
  (`.ui-bar`), the swoosh under the hero word (`uiMark`). Page code goes in its own app.js block (e.g. "HOME").
- When every page is redesigned: delete the dead parts of styles.css and app.js (WebGL hero,
  phone mock-up, showcase / features / CTA styles and strings, tubelight, pill nav).

## 2. Palette
- Near-black, cool surfaces (`--bg`, `--surface`, `--surface-2`, `--surface-sunken`); text white
  (`--text`) only for body text, `--text-dim` / `--text-faint` for the rest.
- **SILVER** is the brand: primary buttons (silver gradient, dark text ≥ 9:1) and
  the keycap letters (`--chrome` — metal with a horizon line), the six letters inside words
  (`.kl`, `--silver-text`), lit card edges (`--lit`), the selected day circle.
- **Two accents, one line each in tokens.css:**
  - `--accent` dark blue #3d5fd6 — interactive: the nav line + pill, text selection, focus rings
    (`--accent-light`), links, tinted controls; it also replaces the old indigo (`--teal`).
  - `--accent-warm` carnelian #c8643f — progress only: bars, streak days, today's circle, the live
    flame (3D + badge), the streak number.
  - **One hue per half (both themes, NEXT_MESSAGE_5):** in the Today card the STREAK half is carnelian
    (flame, streak number, the week row: kept days solid / tinted, today's ring) and the PLAN half is
    blue (goal ring, "Done" pills, a started task's count). Never both hues in one half.
- **Jewel tones** (carnelian, amber, coral, lapis, turquoise, jade) ONLY on topic icon tiles and the
  glow of a lit topic card.
- **Right / wrong** (`--ok` jade, `--bad` coral, `-hi` text shades, `-soft` fills): only for answer states (quiz, duel).
- Never: lime, the old indigo glass, rainbow / multi-colour text, filled colour cards, emoji objects.
- The light: blue (`--light`), from the top, fades out by 1100px; grain over it; a dark vignette at
  the bottom.

## 2b. Two themes (Part 2, 2026-12-01)
- Dark = `:root` tokens; light = `:root[data-theme="light"]` in tokens.css. Components never test the
  theme themselves — only the few things tokens can't carry (the logo turns dark, the grain inverts,
  edged Sign in) live in ui.css under `[data-theme="light"]`.
- The head THEME script sets `data-theme` before the first paint: the remembered choice
  (`qaraqalpaq_theme`) or the system setting; the sun / moon button (`#uiTheme`, next to EN / RU and
  in the phone menu) switches and remembers; without a choice the page follows the system live.
  A 200 ms colour change on a switch (`html.theme-anim`), none on load, none with reduced motion.
- Light: silver text = gunmetal (`--chrome` in dark steel), silver buttons keep dark text + an edge,
  glass = frosted white, the light softer and "warm" only, the Chrome 3D objects unchanged, the
  Glass Fold on the light background. Every new colour goes into BOTH token sets.
- Every page and state is checked in both themes (the self-check does both by default).

## 2c. The cozy look (NEXT_MESSAGE_17, 2026-12-12) — the default
- `<html class="ui cozy">`; `?cozy=0` = the old look (remembered in `qaraqalpaq_cozy`, `?cozy=1` brings it back). Switched in the head THEME script of every page.
- It is tokens: the `:root.cozy` blocks at the end of tokens.css, plus the short COZY block at the end of ui.css. No second stylesheet.
- Warm neutrals; light cards solid #fff on #dfe3ea. Running text = `--text-body` (>= 10:1), quiet text = `--text-dim`.
- ONE level of boxes: a box inside a card has no outline, only one tone step (`--inner`), and never a third box in it.
- Nothing moves forever except the live streak flame. At most 5 3D objects on Home, one per screen. Hover lift <= 2px.
- Home = hero, translator, Today, Continue learning, Practice, Pick a topic, About (`#about`), <= 4,000px at 1536. The greeting uses only phrases from phrases.json.

## 3. Type
- Montserrat for headings, numbers, buttons, labels and every Karakalpak word; Inter for body text.
  Both have á ǵ ı ń ó ú + capitals + Cyrillic; check any new font's glyphs first (CLAUDE.md list).
- Sizes from tokens (`--fs-*`). Small labels = `.ui-kicker` (sentence case, 13px, 600, at most one per card; `?cozy=0`: uppercase, tracked). Never
  `text-transform: uppercase` on a Karakalpak word with ı (Í is its capital).
- `.kl` changes ONLY the colour of a letter — never style it through a broad `span` selector.

## 4. Components (css/ui.css)
| Class | What |
|---|---|
| `.ui-wrap`, `.ui-sec`, `.ui-head`, `.ui-kicker`, `.ui-h1`, `.ui-link` | layout, section heads, labels |
| `.ui-nav` (+ `.nv-island`, `.nv-ind` by app.js, `.nv-cur` in the markup) | the navbar: bar → island on scroll. The CURRENT page's pill + blue line are CSS from the first frame (`.nav-link.active` in the html + `.nv-cur` tied to it by anchor positioning; `::before` / `::after` without anchor support); `.nv-ind` only on hover / focus: ONE element with its line inside (`::after`), glides 280 ms between links, no spring, and cross-fades 120 ms with the current pill (NEXT_MESSAGE_21). Page changes: cross-document view transition, the pill glides (`nav-current`), content cross-fades 160 ms. Never give `.ui-nav` a `view-transition-name` (it becomes a backdrop root: the glass stops blurring; removed in NEXT_MESSAGE_16) — the island is `--nav-island`, >= 92 % opaque in both themes. Empty streak badge / Sign in keep their width before app.js (NEXT_MESSAGE_15) |
| `.studio-light` | the light layer; html `light-play on-lamp/on-warm light-go` from the head script |
| `.ui-btn` `--primary` `--ghost` `--ink` `--sm` `--block` | chunky pill buttons; primary = silver; NO cursor pull (Musa, 2026-12-11) — motion = `html[data-cta]` press (default, keycap: hover +1px lift + soft shadow, press sinks 2px onto its edge) / edge / sheen (ui.css 5b2, test `?cta=`, sheet `.tmp/buttons/sheet.html`); `.is-still` = Start Quiz |
| `.fx-cta` on a `.ui-btn` (markup: index.html hero / app.js `ctaHtml()`) | CTA buttons: edge = drop-shadow filter (3px → 5px with a 2px lift on hover / focus, 0 + scale .97 when pressed); primary: one chrome sweep + an arrow slides in; ghost: a blue comet traces the ring, then a blue ring + `--accent-soft` wash + a book tilts in; icon + label (`.cta-pair`) stay centred. Hero buttons + the word card's two |
| `.tb` (+ `.mid`, `.tb-sheet`, `.tb-veil`) | the phone TAB BAR (NEXT_MESSAGE_18, mock-up B; <= 768px, 560px wide and centred from 600px with the page in a 640px column, every page, static markup — change it in all 10 html files). `--tabbar-h` = the room it takes (0 while hidden); anything fixed at the bottom of a phone adds it. Hidden by CSS alone: a quiz round, a Sózle game, a duel round; `html.kb-open` = the keyboard. EN / RU + the theme are in the Learn sheet. `--z-tab` 110. Only its line has a view-transition-name, never the bar |
| `.ui-av` (+ `.is-me`) | the letter avatar in a chrome ring (blue ring = me); size `--s` |
| `.ui-go` | the round arrow button at a card's foot |
| `.ui-chip` `--outline` `--lg` | chips (part of speech = outline) |
| `.ui-card` `--glass` + `.fx-card` (+ `.fx-clip` layers) | cards; lit on hover / focus / tap, spotlight + tilt on desktop; `.is-rec` = lit permanently; `[data-jewel]` = lights up in its jewel tone |
| `.fx-press` | anything pressable: press scale + touch ripple |
| `.ui-tile` `[data-jewel]` | glossy icon tiles (graphite + silver glyph; jewel for topics) |
| `.ui-obj` `.is-warm` | 3D objects (chrome filter; `.is-warm` = carnelian) |
| `.ui-key` + `.chrome-t` | keycaps (the six letters; later Sózle). A row that types into a field = `letterKeys(row, input, capitals)` in core.js: the translator's `.tr-keys` under its field (Home + Dictionary, 42 × 40, NEXT_MESSAGE_24) and the dictionary search's `.dc-keys`; the hero's row stays separate |
| `.ui-bar` | progress bars (carnelian; fill on scroll) |
| `.ui-days` + `.ui-dot` | the streak week |
| `.ui-day` in a `.ui-hit` | a pressable day circle with a 44px hit area |
| `.ui-input` | text fields (16px on phones) |
| `.field-err` | a field's own error (`fieldError()` in core.js): directly under the field, in the hint's place, red border + `aria-invalid`; it names what is wrong, shows only after the field was left once or on submit, goes as soon as it is fixed. Never at the bottom of a form: that spot is for answers of the server about no single field (NEXT_MESSAGE_24) |
| `.sz-mini`, `.sz-word` | the Sózle squares motif |
| restyled in place | translator, sign-in window, profile menu, streak pop-up, feedback card, tour, footer, word request |

## 5. 3D objects
- 3dicons.co "Premium" renders (CC0 — no credit required), `dynamic` angle, trimmed to ≤ 300px
  WebP (~10 KB) in `public/3d/`; css turns them black + silver (`--obj-chrome`).
- Whole objects, never cropped; `loading="lazy"` below the first screen; `alt=""` +
  `aria-hidden` (decoration). 3dicons has no book / globe; its "cap" is a winter hat (not used).
- Used: bookmark (word of the day), chat-text (translator), bulb / calendar / trophy (progress;
  trophy only for records and the leaderboard), fire (streak), notebook (lesson), chat-bubble
  (phrase), zoom / copy / pencil (practice modes), headphone (just launched).

## 6. Motion
- Transform / opacity only (filters are static); everything inside
  `prefers-reduced-motion: no-preference`; hover only inside `(hover: hover)`; pointer effects only
  for a real mouse. `.nav` itself never animates — its pieces do.
- Reveal on scroll: app.js `setupReveal` (`.fx-rv` → `data-reveal`), uses `translate`, so a card's
  tilt (`transform`) is never fought over. Nothing is hidden without JS.
- Keyframes named `mo-…`.

## 7. Accessibility and honesty
- Text ≥ 4.5:1 (3:1 large) — never reach a dim shade with `opacity` on text (it drops the ratio; the
  self-check now multiplies it in), use `--text-dim` / `--text-faint`; text ≥ 11px, on phones ≥ 14px (`--fs-min`: write a small size as `max(0.8rem, var(--fs-min))`; exceptions: the tab bar's streak badge, letters inside avatars, the Sózle day number); focus ring on
  everything; touch targets ≥ 44px (exceptions — geometry: the seven day circles on a 360px phone
  ~41px wide; the Sózle letter keys on phones: 26px wide at 360–390 with a tap area >= 30 × 56px, 11 keys a row, edge to edge); inputs 16px on phones;
  every field has a name (`aria-label` / `<label class="sr-only">`), never a placeholder alone.
- Every page: a skip link (`.skip-link` → `<main id="main" tabindex="-1">`) as the first Tab stop.
- A kicker says something the h1 doesn't, in EN and RU; one that only restates it is removed (NEXT_MESSAGE_22: quiz, flashcards, privacy have none; kept: the dictionary's three languages, "Word game" over Sózle, "Error 404").
- Every UI string in STRINGS_EN + STRINGS_RU; numbers that depend on the data (word / topic counts)
  are computed (`{n}`), never typed in. A first-time visitor sees invitations, not rows of zeros.
- No invented numbers, transcriptions or audio.

## 8. Checking
- Before every report: `MSYS_NO_PATHCONV=1 python .tmp/tools/selfcheck.py /page.html` (+ `--seed empty`),
  then LOOK at the screenshots (silver not white, accents in their places, no fills, no emoji, no
  cropped 3D, no rainbow text), fix, re-run. UI UX Pro Max skill = checker only.

## Redesign checklist — every page and every state

Musa's rule: when `redesign` is merged into `main`, no page, pop-up or state may still look like
the old site (indigo glass, Oswald caps hero, dotted WebGL background, old tiles).
Status per theme — `[dark|light]` (Musa, 2026-12-01: every page and state is done and checked in
BOTH themes): `x` done on the real page, self-check clean · `~` restyled (tokens), not yet looked at
on screen · ` ` old style. Musa's OK is noted per page. Light-theme sections that are a whole part
(Part 2) use a single box.

### Design system (step 0b) — done 2026-12-01 (light token set added in Part 2)
- [x|x] `css/tokens.css` (the two accents: `--accent`, `--accent-warm`), `css/ui.css`, this file
- [x|x] Shared: studio light (blue; lamp first visit / warm reload; light theme: warm only), ambient light, grain, Glass Fold, selection, focus, caret, theme toggle

### Light, plan and duel (NEXT_MESSAGE_4, 2026-12-01) — one part at a time, Musa's OK after each
- [x] Part 1 (done 2026-12-01, waiting for Musa's OK) — dark theme lifted below the hero: no page-high darkening, a fixed ambient blue light, surfaces one step lighter (--bg #0d0f14, --surface #171a21, --surface-2 #1f232b, --line .10), translator a touch lighter
- [x] Hero background "Glass Fold" (Musa's pick, 2026-12-01): js/bg-fold.js — GradFlow's foldGradient (MIT, credit in the file), colours from tokens (--fold-c1/2/3), opacity 0.5, masked toward the headline and the bottom (one column: only behind the word card), half-res, ≤ 30 fps, paused off-screen / hidden tab, one still frame under reduced motion, nothing without WebGL, appears with the light; glass cards got --glass-base (dim text 5.3:1 over the fold); test `?bg=none`
- [x] Part 2 (done 2026-12-01, waiting for Musa's OK) — light theme: `[data-theme="light"]` token set; gunmetal chrome text; silver buttons with an edge; frosted white navbar island; softer blue light, "warm" only; sun / moon toggle in the header + phone menu (system default, remembered choice, set before first paint, 200 ms switch); self-check screenshots in both themes; a "light" column in this checklist
- [x] Part 3 (done 2026-12-07, Musa OK 2026-12-07; checked dark + light, 360–1440) — app.js "TODAY'S PLAN" (planStatus / planCheck, PROGRESS.goal / mistakes / restDays / perfectDays / dayLog, merged on sign-in), "REST DAYS" (restCover / liveStreak), the week row `.tw-week` (styles.css, token fallbacks: also on old pages' streak pop-up), home "Today" card (`#homeToday`, home.css `.td-*`; replaces the streak card), links flashcards.html?cat= · quiz.html?cat= / ?review=1; privacy text updated. Plan colour = blue (ring, perfect), streak = carnelian. NOTE for Part 4 leaderboard: profiles.streak_date is the last practice day — a streak alive through a rest day looks 2 days old there; count it alive if ≤ 2 days old or send the live streak. Was:
  "Today" card (after the translator): flame + streak, goal ring, up to 3 tasks (learn N words of the current topic → flashcards on that topic; review recent mistakes / a quiz round; today's Sózle), week row (perfect ✓ blue · active • · rest day zz · missed ! · today = filling ring); daily goal Casual 5 / Regular 10 / Serious 20 chosen in an inline card; one free rest day a week; the streak pop-up shows the same week row; localStorage + cloud sync; EN + RU
- [x] Part 4 — Duel = D3 (built 2026-12-07 on a BOT mock, NEXT_MESSAGE_9 §2, waiting for Musa's OK) — see "Duel — duel.html" below

### A lighter dark theme (NEXT_MESSAGE_13 §2, 2026-12-11) — waiting for Musa's pick
- [x] Option 1 (default, advisor's pick): --bg #12151c, --surface #1b1f28, --surface-2 #242934, --surface-3 #2a2f3a, --surface-sunken #171a22, --line .12; the Glass Fold's --fold-c2, --glass-base, --nav-bar, the ghost CTA face, the podium faces + floor and theme-color follow. Option 2 = `?bg=2` (`html[data-bg="2"]`, head THEME script): #161a22 / #1f2430 / #282e3a, --text-faint #939aa5 there (4.8:1 on surface-2; #8b919c would be 4.3). Remove the loser after Musa's pick

### Hero, light theme, buttons, translator (NEXT_MESSAGE_5, 2026-12-07) — waiting for Musa's OK
- [x] 1. Wider hero: `--wrap: clamp(1140px, 78vw, 1320px)` (1140 up to ~1460px, 1320 at 1920; phones / tablets unchanged); `--fs-h1` max 5rem (4.4rem at 1440, 5rem from ~1630px), `.h-sub` max-width grows with it; the Glass Fold mask keeps a 28% trace on the far left, clear 18–40% (behind the headline), full from 62%; a faint blue pool at the top-left of `--light`. Test switch `?hero=old` (head script in index.html → `html.hero-old`, block at the end of home.css) — remove after Musa's pick

- [x] 2. Light-theme harmony: blue-tinted neutrals (`--bg` #edf0f6, `--surface` #fff, `--surface-2` #f5f7fb, `--surface-sunken` #e6eaf2, lines / tints / shadows in rgba(28, 42, 90, …), `--text` #0f1320, `--text-dim` #4a5163 = 7.9:1 on white, `--text-faint` #5a6273 = 5.1:1 on sunken); carnelian on light #b85a37 (text shade #a9512f); one hue per half of the Today card (rule in §2); no coloured card border in light; neutral icon tiles = tokens `--tile-*` (graphite in dark, LIGHT CHROME in light), the Today task tiles all light chrome in light (glyph tint blue, small Sózle squares); practice badges = tokens `--badge-bg / --sh-badge` (light chrome disc in light). Checked in light: hero, word card, translator, progress, Today, modes, topics, footer, sign-in, streak pop-up, tour
- [x] 3. Hero buttons + word card buttons: `.fx-cta` (ui.css 5b), test switch `?cta=shine|spot` (head script → `html.cta-mode-shine|spot`, shine by default) — remove the other look after Musa's pick. "Try the Translator": smooth scroll (if not in view), input focused, one blue pulse on the panel border (`.translator.is-pulse`); reduced motion: jump + focus. Fixed on the way: styles.css `scroll-behavior: smooth` now off under reduced motion on `html.ui` pages
- [x] 4. Bigger translator (ui.css §13): desktop panes 260px, padding 28px, typed text `--tr-size` 2rem, the translated word `--tr-out-size` 2.6rem heavy (a note like "Full sentences aren't translated yet." 1.45rem, an engine sentence = 2rem), meaning line `--fs-lg`, labels .84rem; phones / tablet ≤768: panes 150px, 1.4rem typed (22px: no iOS zoom; the old 16px override removed) / 1.75rem translated; the 3D bubble 132px (64px on phones), never over ⇄. Checked: "dad", a long Russian phrase (word list), an unknown word, "sálem" at 1440 / 1024 / 768 / 390, both themes
- [x] NEXT_MESSAGE_6 (Musa's picks, 2026-12-07): hero `new` — wrap `clamp(1140px, 45vw + 564px, 1320px)` (~1255 at 1536 = Musa's screen, 1320 from 1680, nothing below 1280), h1 grows from 1280 (~4.9rem at 1536, 5rem max); CTA `shine` only (spot + both switches removed), the arrow / book hangs 6px left of the label and the pair stays centred (width constant); Today task tiles = one material in BOTH themes (learn = 3D cards, quiz = 3D pencil, Sózle = small squares), the streak half centred vertically; light primary button = gunmetal chrome + white text (`--btn-primary-bg / -ink / -hl`, edge #0f1320; also sign-in submit, feedback send, tour buttons); light `--sh-obj` softer + blue-tinted. Checked 360–1920 incl. 1280 / 1536, both themes, reduced motion. Main desktop size from now on: 1536 × 770
### Logo, audit, rating + duel plans (NEXT_MESSAGE_7, 2026-12-07) — waiting for Musa's pick / OK
- [x] A. New logo (Musa's pick 2026-12-07): the qara qalpaq — dark = chrome hat + blue rosette (`public/assets/logo-dark*.svg`), light = near-black hat + blue rosette (`logo-light*.svg`), `logo-mono*.svg` (currentColor) for one-colour places; `-small` = the stepped-diamond mark for <= 32 px. Navbar + footer on all 7 pages: two `<img>` (`.logo-d` / `.logo-l`), one shown by `[data-theme]` (styles.css "LOGO"; no theme = dark), height = cap height × 2.2 (22.7px in the nav), `.brand` has a 44px tap area via padding + negative margin (no layout change). `favicon.svg` (prefers-color-scheme inside) + `favicon-32.png` + `apple-touch-icon.png` (chrome hat on #0d0f14) — made by `.tmp/logo/build.py export` + `raster.py`; the old ones in brand_assets/old-*. Light theme: navbar Sign in = gunmetal. The og-image still has the OLD logo — later
- [x] B. Audit table (in the report to Musa, 2026-12-07)
- [~] C. `supabase/03_rating.sql` + `03b_words.sql` (generated by `supabase/tools/words_sql.py`) + `test_03_rating.sql`; `supabase/04_duel.sql` + `test_04_duel.sql` — written and parse-checked with the Postgres parser (pglast), NOT run yet; waiting for Musa's OK, then the advisor applies them
- [ ] D. (D1–D5 done; D5 2026-12-11, waiting for Musa's OK) Order to the merge (one step at a time, Musa's OK after each): D1 quiz page + Elo (done) → D2 leaderboard.html + "Top" → D3 duel.html + "Duel" → **D4 My profile (profile.html, NEXT_MESSAGE_8)** → D5 the remaining pages + pop-ups marked `~` → D6 phone (3 tab-bar mock-ups first; 5 tabs max incl. Duel, Top, Profile) → D7 cleanup, `?v=` bump, final self-check, merge. (NEXT_MESSAGE_8 calls the phone step "D5"; it is D6 since My profile came in.)

### Shared (every page)
- [x|x] Header (on index): sliding pill + blue line, island on scroll, flame flicker, Sign in shine, comes in with the light, "?" — each page gets it when it is redesigned
- [x|x] Once-a-day flame ignition (v136, NEXT_MESSAGE_8 check): it plays on redesigned pages again — the navbar flicker had overridden its grow-and-tremble; the flicker now waits (`:not(.is-igniting)`); "+1" in the theme carnelian. Fires where practice is recorded (quiz, flashcards, Sózle) — the home page has no practice action
- [x|x] Footer (on index)
- [x|x] Phone tab bar B (NEXT_MESSAGE_18, 2026-12-12): Home · Learn (sheet) · Duel (raised) · Top · Me; the burger menu is gone
- [x|x] Phone top bar: logo · streak · avatar / Sign in · "?"

### Home — index.html (done 2026-12-01, waiting for Musa's OK)
- [x|x] Hero: headline (gradient word `--hl-word` + a hand-drawn swoosh under it that draws in once on the studio light's visits, NEXT_MESSAGE_21; the highlighted word never shares a line with what follows it; if the h1's font, size or line-height changes, re-check that the swoosh clears the letters), buttons, á ǵ ı ń ó ú keycaps (type into the translator), Word of the day + this week's words
- [x|x] Translator, full width (word found, phrase, no match checked; sentence / several matches use the same restyled panes)
- [x|x] Your progress: tiles + streak card — with progress / first visit (invitations)
- [x|x] Continue learning (lesson card) + Phrase of the day (equal heights; phrases send to the translator)
- [x|x] Practice: four mode cards
- [x|x] First steps + Just launched (rating box + real-numbers caption kept)
- [x|x] Pick a topic (jewel tones, "Up next") — the very bottom
- [x|x] Word request form (restyled card; sending / thanks / error messages keep their text)
- [x|x] Old sections removed: Sózle banner, showcase, phone mock-up, features, CTA, WebGL hero (three.js no longer loaded), Oswald, `?hero=old` fallback
- [x|x] Feedback card (stars + comment + thanks) — checked on screen 2026-12-11 (close / stars / Send ≥ 44px)

### Dictionary — dictionary.html (D5, 2026-12-11 — waiting for Musa's OK; css/dictionary.css)
- [x|x] Page head (kicker "Karakalpak · English · Russian" + h1), progress strip with a blue bar (chosen over 4 stat tiles: one line, the page is about the words), Word of the day (home card, ui.css 5h)
- [x|x] Translator (same component as home)
- [x|x] Search: glass field + count chip; "0 results" → Request this word (form filled in); data failed to load (card + Try again)
- [x|x] Topic chips with the jewel tiles (48), active = blue; no orange
- [x|x] Word cards: dark bevelled, big word (`.kl`), quiet category chip, flip (same as flashcards), corner learned toggle (jade check + tint)
- [x|x] Paging restyled, skeleton cards while words.json loads
- [x|x] Word request form (as on home)

### Flashcards — flashcards.html
- [x|x] (D5, 2026-12-11 — waiting for Musa's OK; css/flashcards.css) Topic select (the Quiz one, `?cat=` + `&w=`), blue progress bar "12 / 40", big dark card with the chrome edge + part-of-speech chip, rotateY flip (cross-fade on reduced motion), EN + RU on the back, corner learned toggle
- [x|x] One bevelled control bar Prev / Flip / Next / Shuffle + "I know it" (primary); keys Space / ← → / K; phones swipe right = know / left = again with a jade / coral edge; end-of-topic card (know N of M, practise the rest, quiz this topic, next topic); loading + failed states

- [x|x] Deck motion (NEXT_MESSAGE_12 §3, app.js "THE DECK MOTION", Web Animations, transform / opacity): two cards peek out of the deck (none behind the last), deal-in on load, I know it = thrown right +12° with a jade edge, Next = out left, Prev = back from the left, Shuffle = the deck riffles ±8°, flip = lift 1.02 (no sheen: Musa, NEXT_MESSAGE_16), learned check pops with a jade ring, the counter rolls, swipe follows the finger (≤ 15°, tint grows, past 30% flies out, else springs back), the result card flips in; a new action finishes the running one at once; reduced motion = cross-fades
- [x|x] Trail + speed (NEXT_MESSAGE_13 §1): everything moves FLAT (translateX + fade; rotateZ 6° only for know / again; no rotateY outside the flip), the deck cards only dip vertically on Shuffle, a new word starts face up at once (no 0.6s turn back = the skewed trapezoid); Next / Prev 120 out + 140 in (≤ 180 ms), I know it ≤ 240, Shuffle ≤ 350; the ghost is removed on finish AND cancel

### Quiz — quiz.html (D1 approved 2026-12-07 with fixes, NEXT_MESSAGE_8 §1 done; css/quiz.css, app.js "QUIZ PAGE")
- [x|x] Fixes: every quiz selector is a class / child selector (no broad span / b / i / small — `.kl` letters broke words apart in the sheet and could shrink in the result list); both panels name the word ("Qıyın — Difficult"); the heading stays aside on the result too + the card lands at navbar bottom + 16px; Start = `.ui-btn.is-still` (no pull, lift, sweep or hover glow; small press); start card = a stat pair (best round "— / 10", words in the topic) in the progress-tile style. No quiz-page button uses `.fx-cta`
- [x|x] Intro: kicker + h1, a card with Topic (select + chevron), "Answers in" segmented `.lang-btn` (active = blue), Start, "Review my mistakes (n)" (only with mistakes), 3D pencil + best round + words in the topic; `?cat=` / `?review=1` start a round at once
- [x|x] Question: exit ×, one segment per question (right jade / wrong coral / now blue), "3 / 10", Score + Streak (carnelian) chips, the big word (`.kl` letters), answers A–D as chunky rows with a letter tile (hover / focus = blue outline), keys 1–4 / A–D, Enter = next; the heading steps aside during a round (screen readers keep it)
- [x|x] Answer feedback: bottom sheet (smoked glass, a jade / coral top line, icon, "Correct! / Not quite — the answer", big Next that gets focus); the page scrolls so the answers stay above it (1536 × 770); phones: full width with safe-area
- [x|x] Result: 3D trophy (7+) / pencil, chrome score "8 / 10", cheer, record (carnelian), One more round / Another category, the round's 10 words with both meanings; confetti in the site's colours only at 10 / 10
- [~|~] Rating "+12 / −8" by the rating chip + the guest line "Sign in — your answers count": ON since NEXT_MESSAGE_16 (tested with faked answers; Musa checks signed in); server unreachable = one quiet line, the round counts locally
### Sózle — game.html
- [x|x] (D5, 2026-12-11 — waiting for Musa's OK; css/game.css) Board: dark bevelled keycap tiles; jade #2f7a55 / amber #9c6312 only for game states (white ≥ 4.9:1); one phone screen (`--sozle-chrome` 360 / 398, 375 × 667 fits)
- [x|x] Keyboard (same keycaps, á ǵ ı ń ó ú silver until they get a state), smoked-glass toasts over the board (checked on screen)
- [x|x] Hint, Random word (ghost buttons), stat trio
- [x|x] End panel: win / lose + "Solved in N", the meaning (EN / RU), Practise in flashcards (flashcards.html?cat=&w=), share text (emoji kept), next-word countdown; the rating card follows feedbackMoment()
- [ | ] Tab bar hides during a game (D6); exit "×" on phones — done

### My profile — profile.html (D4, built 2026-12-11, NEXT_MESSAGE_10 §3 — waiting for Musa's OK; css/profile.css, app.js "PROFILE")
Entry: "My profile" at the top of the avatar menu (`.pp-profile`); on phones the Profile tab (D6); everyone from the streak pop-up ("Your progress →", `.sp-progress`). Refs: UIX Maruf Hossen (structure only), Odama (streak block). Data: local PROGRESS + Sózle stats + duel record + `my_profile()` + `my_rank()` (sample while `LB_SAMPLE`); nothing new stored → privacy.html unchanged. Test switch `?pstate=guest|signed|empty|loading|error`.
- [x|x] Header: letter avatar (`is-me`, blue) on a small podium block with my place, the hat if I am #1, name, "Learning since" (first practice day), chips: rating ("?" while provisional), "#14 of 25", streak
- [x|x] Rating card (signed): number, place, "N points to pass X (#n)" bar, "Open Top"; sample note while LB_SAMPLE
- [x|x] Streak: flame + current / best, a month calendar (prev / next month) of practice days with the week-row states (perfect / active / rest / missed / today) — the calendar replaces a separate week row
- [x|x] Stats tiles (ui.css 5f, shared with home): words learned, quiz record, rated answers + accuracy (signed), Sózle wins / played / best run, duels won / lost; empty tiles = invitations; desktop 3 columns with a 64px object above the number
- [x|x] My mistakes: count + "Review them" → quiz.html?review=1 (hidden when 0)
- [x|x] Duels: won / lost / draws + bot level, last 5 (local record, also for guests), "Rematch", "Words to review from duels (N)" → quiz.html?review=duel
- [x|x] Settings: daily goal (Casual / Regular / Serious), quiz answer language, theme (Dark / Light, via #uiTheme), interface language; account: sign out, delete account (confirm); change name ONLY with `RENAME_ON = true` after supabase/05_profile.sql (`set_username`, ≤ 5 a day) is applied
- [x|x] Guest view: the same local stats, "Create an account to keep this on every device" card, no rating
- [x|x] States: loading (cloud not yet in), error (local data shown + "Try again"), no practice yet ("Your first steps": flashcards, quiz, duel with the bot)
- [x|x] REAL DATA (NEXT_MESSAGE_16): rating / place / accuracy from `my_rank()` + the board (the card keeps its place as a skeleton, only the rating parts are patched); no rated answer yet = "Not on the board yet" + Play a rated quiz; rename on, its errors in plain words

### Leaderboard — leaderboard.html (v2 2026-12-07, NEXT_MESSAGE_9 §1 — on SAMPLE data, waiting for Musa's OK; css/leaderboard.css, app.js "LEADERBOARD")
Reference: Yashar Rakei "Breathr — Leaderboard (Dark)" (`Claude outputs/refs/10-leaderboard-breathr-phone.png`), phone first. v1 was "so long, so plain" (6.5/10).
- [x|x] Sample: 25 varied learners (names + handles, Áliya / Ǵayrat / Ómirbek), uneven ratings, a tie (two at #4), 3 provisional, streaks 0–120, weekly points + change; MY row #14 (my name, or "You"); the "Sample data" note stays
- [x|x] `avatarHTML(user, size, cls)` (app.js, one helper: navbar on redesigned pages, board, later profile / duel): 6 muted disc tones by a stable hash (`--av-0…5`, sat ≤ 45%, dark discs / light discs), chrome ring, `.is-first` glow, `.is-me` blue ring
- [x|x] The winner wears the qalpaq (mask of logo-mono-small, chrome / gunmetal, -12°, worn on the ring's top-left); `?lbhat=0` = without
- [x|x] 3D podium (CSS only): solid boxes (`--pod-face`, 1px top highlight, dark inner edges), a separate lid (lit trapezoid top + bright front edge, overhang 6px), haze up behind the avatars + spill down the front, a big blue light behind (fades below the floor), a dark floor with a highlight line, `-webkit-box-reflect` reflection (light pool elsewhere); numbers = `--pod-num-1` bright chrome / `--pod-num-23` blue → silver, embossed by 0-blur drop-shadows; desktop blocks 160 / 180 / 160 × 150 / 195 / 125, avatars 72 / 88; light = GUNMETAL blocks
- [x|x] Motion once per load: blocks rise 3 → 2 → 1, lids light as they land, avatars drop, the hat lands last, numbers count up 700ms, rows slide in (35ms, ≤ 10); tab switch: the glassy thumb slides, podium cross-fades, rows move to their new places (FLIP); reduced motion: none
- [x|x] Rows: desktop place · avatar · name ("You") / flame streak · answers · this week's change · rating ("?") · Duel (primary on row hover, not on my row); phones avatar · name / flame · rating (week: points · change) · Duel; 20 + "Show more"; my row = 3px blue edge + tint, pinned copy (sticky) when outside the shown rows (desktop)
- [x|x] Side (desktop, sticky at island + 16px): My place (#14 of 25, a bar "28 points to pass X (#13)" / "on top, N ahead of Y", Rating ("provisional: N more answers") + This week, Play a rated quiz) + How the rating works (3 rules from 03_rating.sql; week tab: "Resets Monday 00:00 Tashkent — in 2d 14h", live); phones: a compact bar above the tab-bar space (avatar, #14, mini bar "27 to #13", rating; tap = scroll to my row); guests: "Sign in to get on the board" + what you get
- [x|x] Top bar: 44px switch with a glassy thumb (lit top edge), 40px chips (flame + streak, the rosette rating mark — our logo motif, not a trophy)
- [x|x] States (`?lb=` while on sample data): loading, empty / few, error, guest, me-out; ties share a place
- [x|x] REAL DATA (NEXT_MESSAGE_16): real rows only, sample players only with `?lb=`. 0–2 players: real ones on the podium, empty pedestals = a dashed ring + "Free spot", a card "Be one of the first on the board" (Sign in / Play a rated quiz + Challenge a friend; on the board already: "You’re one of the first here"); guests on phones: no bottom bar then. Unreachable: the empty podium + one small note + Try again (10 s limit)

### Polish of Top + Duel (NEXT_MESSAGE_10 §1, 2026-12-07)
- [x|x] The qalpaq is WORN: 50% of the avatar, on the ring at ~11 o'clock, the brim overlapping the ring by ~25%, a contact shadow (Top #1 + the duel winner)
- [x|x] "Me" = the blue disc + blue ring everywhere (`avatarHTML(…, 'is-me')`: navbar, Top rows / card / bar, every duel screen) — a stray backspace character in the regex had broken it
- [x|x] Rating / places bars = BLUE (`--accent` + glow); carnelian stays the streak's
- [x|x] ONE pop-up at a time: the rating card ("Enjoying…") comes only right after a finished activity (quiz round, duel, Sózle game — `feedbackMoment()`), after FEEDBACK.showAfterSeconds on the site, never on the first visit to a page, never with the tour note / tour on screen, never during a duel countdown / round (all pages with the card)
- [x|x] Duel words list: one grid for every row (word | meaning | who), plain 1px dividers; game mode (countdown + rounds) hides the footer (`html.du-game`); the navbar stays (leaving is safe), "Leave the duel" is the way out
- [x|x] Top desktop rows: the Duel pill is a quiet outline, primary on row hover / focus; phones unchanged. The floor fades out to the sides; light theme: no reflection of the dark blocks (a light pool)

### Duel — duel.html (D3 2026-12-07, NEXT_MESSAGE_9 §2 — BOT mock `DUEL_MOCK = true`, waiting for Musa's OK; css/duel.css, app.js "DUEL")
Rules = 04_duel.sql (10 words, 15 s each, first right answer takes it, wrong = out of that word, nobody on both wrong / time, 2.5 s between words, 3 · 2 · 1 first). Ref: Abu Hossain "Quiz Battle" — BLUE = me, CARNELIAN = opponent, chrome VS. Reuses the answer tiles (ui.css 5d), the podium materials + the qalpaq (ui.css 5e), the avatars (5c; my disc is always blue). Test switch `?dstate=`.
- [x|x] Lobby: me VS ? + "Duel" + one line; guests a nickname (2–20, = duel_nick_ok); Challenge a friend / Random opponent / Practice with a bot; Recent duels (last 5, local while mocked) with Rematch
- [x|x] Invite: two avatars + chrome VS + presence dot, "Waiting for your friend…", link card (Copy, Share = navigator.share), "works 14 days", Cancel, "Play a bot while you wait"; ?d=<code> = the friend's "Join the duel"
- Random opponent: REMOVED in NEXT_MESSAGE_22 (there was no matchmaking behind it)
- [x|x] Countdown 3 · 2 · 1 (600 ms, chrome numbers)
- [x|x] Round (fits 390 × 700): me pill | "4 / 10" + draining time bar | opponent pill; one segment per word (blue / carnelian / none / now); the word card + tiles A–D (keys 1–4); "Aruzhan got it" + their avatar pulses; wrong locks only you out; strip "+1 You / +1 Aruzhan / Nobody" (~900 ms); "Leave the duel"
- [x|x] Result: You win! / You lose / Draw + "7 – 5", the two on podium blocks (winner taller, wears the qalpaq, chrome number), Rematch + Back to Top, the 10 words with who took each; a finished duel counts as practice (streak)
- [x|x] Edge: they left (walkover), connection lost (offline banner, `online`/`offline` events), invite expired, duel full, already in a duel in another tab (BroadcastChannel 'qq-duel', "Play here")
- [x|x] Wiring: "Duel" in the nav (7 links fit 769–1366 EN / RU; the wordmark hides 769–1279), the leaderboard's Duel pills → duel.html?vs=<name> (a bot duel with that player), tour (3 steps), GUIDE_PAGES + head scripts
- [x|x] REAL friend duels (NEXT_MESSAGE_16; tested live, two browsers): invite → "{name} is here!" + Start (host), "Waiting for {name} to start" (friend), live rounds timed by the server, "Play now — {name} plays later" (async, 14 days), rematch moves both, reload resumes, third visitor / expired / unreachable. Top’s Duel pill and a friend’s Rematch = a real invite, never a bot under a real name

### Duel v2 (NEXT_MESSAGE_10 §2, 2026-12-11)
- [x|x] ADAPTIVE BOT (`DUEL_LEVELS`, localStorage `qaraqalpaq_duel_bot`, starts at 2; +1 after a win, −1 after a loss by 3+): 1 = 5–9 s / 55 %, 2 = 3.5–7 s / 65 %, 3 = 2.5–5.5 s / 75 %, 4 = 2–4.5 s / 80 %, 5 = 1.8–4 s / 88 %; a harder (longer) word is slower (up to +35 % of the range) and −12 % accurate at every level; chip "bot · level N" by its name (desktop; phones hide names)
- [x|x] An alive opponent: three thinking dots under its avatar while it has not answered; its score flashes when it takes the word; "missed" on its avatar when it misses (dots stop)
- [x|x] A visible timer: a thin bar along the top of the word card (blue, carnelian in the last 5 s) + the small one; reduced motion: both step once a second
- [x|x] Learning: every word I did not take goes to "My mistakes" and to `quiz.html?review=duel` (exactly those words; localStorage `qaraqalpaq_duel_review`); result button "Review the words you missed (N)" or "Clean sweep. Nothing to review."
- [x|x] Result copy: "You win!" / "{name} wins" (+ "Rematch: the bot's level drops to N." or "So close — just one word in it.") / "Draw"; a win can say "The bot moves up to level N."
- [x|x] Lobby: a podium hero (me on a small block, a chrome VS, "?" on the other, the blue light); "Practice with a bot" = the main card (glowing top edge, "Level 2 · you won 1 of 3"); friend + random = small cards under it; the nickname is asked only inside the friend / random flow (a sheet; never for the bot; never for signed-in users); desktop: left the ways to play, right "How a duel works" (3 steps) + Recent duels

### Other pages
- [x|x] privacy.html (D5, 2026-12-11; css/privacy.css): new header (no "?": no tour) + footer, kicker "Your data" + h1, the date chip, a numbered in-page index (a card on phones, a sticky column on desktop), ~68ch text in Inter, sections divided by lines; texts unchanged (still true: nothing new is stored)
- [x|x] 404.html (D5, 2026-12-11; css/404.css): the qalpaq (logo-mono.svg as a chrome / gunmetal mask, a slow drift; still on reduced motion) over a blue pool, "Error 404" + "This page wandered off", a search that opens dictionary.html?q= (checked), Home / Quiz / Duel; every path starts with "/"

### Pop-ups, windows, overlays
- [x|~] Sign in / Create account window (smoked glass, silver tabs + button; checked on screen) — every field error under its own field, a space in a name becomes `_` (NEXT_MESSAGE_24; the same in Profile → Change name)
- [x|x] Profile menu: "My profile" on top, name, rating with "?", streak, Sign out, Delete account + confirm (palette coral, not stock red) — checked on screen 2026-12-11, all targets ≥ 44px
- [x|x] Streak pop-up (desktop): lit / not lit, week circles, guest hint — checked; light theme pointer now white (was a dark diamond). Phone version (Odama style) = D6
- [x|x] Tour ("?"): the one-time note + caption steps (smoked glass, silver "Next"); HELP_TIPS index updated; phones: the one-time note docks at the bottom (it covered the h1 / tabs / avatar); light pointers white
- [x|x] Feedback card, word-request messages (error text = `--bad-hi` via the `--danger-text` bridge: was 2.6:1 in light), swap tip (was hidden under the panes; now smoked glass), Sózle toasts — checked on screen 2026-12-11, both themes, 390 + 1536

### Audit 2026-12-10 (.impeccable/audit) — handled in D5, 2026-12-11
- [x|x] P1 weekday labels: no opacity on `.tw-wd` / profile calendar dim days (text-faint only)
- [x|x] P2 field names: translator, word request (word + note), feedback comment get `aria-label` (EN + RU keys `a11y.*`); 404 search has a hidden `<label>`
- [x|x] P2 EN / RU inactive option: `--text-dim` instead of opacity .5 (was 3.35:1 in light)
- [ | ] P2 page weight (app.js 441 KB, styles.css 157 KB on every page) — D7 cleanup
- [x] P2 selfcheck.py: contrast multiplies ancestor opacity; disabled controls exempt
- [x|x] P3 text < 11px: "You" chip `--fs-xs`, home ring label 0.7rem at 390
- [x|x] P3 tour note at 390 docks at the bottom
- [x|x] P3 kickers: Dictionary / Flashcards / Quiz kickers no longer repeat the h1 (profile "My profile" over the name kept: it names the page)
- [x|x] P3 skip link on all 10 pages
- [x] Found on the way: a signed-in visitor crashed app.js on every redesigned page (`avatarHTML` called `klHtml` / `upKaa` before their `const` lines: TDZ) — now hoisted function declarations

### Performance + flaws (NEXT_MESSAGE_13 §3–4, 2026-12-11)
- [x] The page rests: app.js `uiAnimRest` (one IntersectionObserver: infinite animations `.anim-off` off-screen, ≤ 2 floating objects at once; `html.tab-hidden`), Glass Fold freezes after 8 s without the pointer + still frame on reduced motion / Save-Data / ≤ 4 cores, island = IntersectionObserver on a 40px marker, no layout reads on scroll, blur 10 / 12 px (no saturate), `content-visibility` on dictionary cards
- [x] Loading: styles.css pruned by `.tmp/n13/deadcss.py` (154 → 68 KB, pixel-diffed on all 10 pages), dead JS + 71 strings out, words.json skipped on Top / privacy / 404 + cached in localStorage by `?v=`, phrases only with a translator, Inter 400/600/700/900 only, dictionary scripts deferred
- [x] app.js split DONE in NEXT_MESSAGE_19 (v138; core.js 270 KB raw, page files 13–55 KB). The old target: app.js split into core + page files (core + page ≤ 150 KB), styles.css ≤ 40 KB (the rest are live classes overridden by ui.css — needs a per-rule look), home words.json lazy (the hero's Word of the day needs it at once)
- [x|x] §4: one day mark (`dayMark`) for the week row, streak pop-up and profile calendar — a missed day is an empty outline, no "!"; the tour note asks once per SITE (`qaraqalpaq_guide_asked`); flashcards open on the plan topic (`homeTopics().rec`), "All words" last, `?cat=` wins

### Impeccable fixes (NEXT_MESSAGE_22, 2026-12-12) — these win over older lines above
- [x|x] Duel: the main card = "Quick match: play a bot now", under it "Challenge a friend". A bot is named as a bot wherever its name stands: `duTag(u)` (the tag: countdown, round, result seats, recent duels), `duSay(u)` ("Aruzhan (bot)" in sentences), "Bot" in the word list. Phones show the tag instead of the name in the round
- [x|x] Hero: `.ht-l:last-child` sits 0.12em lower, the swoosh is >= 3px (phones) / 4px (desktop) clear of the next line; measure with `.tmp/n22/swoosh.py`
- [x|x] Tour note: never in play (`inPlay()`: quiz round, Sózle game, duel); <= 768px one low row above the tab bar, on screen only while no control is under it (`askFree()`), otherwise it waits and is not used up
- [x|x] Quiz on phones: the page scrolls until a guest's "Sign in…" line is whole above the sheet
- [x|x] Dictionary: the meaning in the interface language on the front (`.dc-gloss`); page 1 = `DC_FIRST` (48 everyday words), then the old order
- [x|x] Top with fewer than `LB_FULL` = 8 players on a tab: no podium, a short invitation with ONE button (guest: Sign in, else a rated quiz) + the real rows. Loading and unreachable have no podium either; from 8 players on put the podium back into the skeleton

### Cleanup (last, before the merge)
- [ | ] Delete dead CSS (styles.css: hero, showcase, phone mock-up, features, CTA, tubelight, pill nav …) and dead app.js (WebGL `initDottedSurface`, `initPhoneMockup`, `setupBannerTiles`, unused strings)
- [ | ] `?v=` bump on every page at release
