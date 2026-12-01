# Qaraqalpaq Tili — design MASTER

Global design rules live here (written in step 0b). A page that needs an exception gets
`design/pages/<page>.md`; before building a page, read its page file if it exists, otherwise this
file. CLAUDE.md decisions always win. This folder is not deployed (`.vercelignore`).

## Redesign checklist — every page and every state

Musa's rule: when `redesign` is merged into `main`, no page, pop-up or state may still look like
the old site (indigo glass, Oswald caps hero, dotted WebGL background, old tiles).
Status: `[ ]` old style · `[~]` designed on the mock-up (`.tmp/redesign/plus.html`), not yet on the
real page · `[x]` done on the real page, self-check clean.

### Shared (every page)
- [~] Header: logo, links, EN / RU switch, streak badge, Sign in / avatar, "?" tour button — sliding pill + dark-blue glow line, island on scroll, flame flicker, Sign in shine, comes in together with the light (logo from the first frame); the word ticker was removed
- [~] Blue palette leftovers: text selection, focus rings, caret (no lime anywhere)
- [~] The studio light: blue, switches on with "lamp" on the first visit of a session, "warm" on a reload
- [~] Background: studio light + grain + bottom vignette
- [ ] Footer: brand, tagline, contact, Guide, Privacy, 3D credit line if needed
- [ ] Phone menu (burger dropdown) → replaced by the bottom tab bar (Home · Dictionary · Learn · Sózle · Top)
- [ ] Phone top bar: logo · streak · rating (signed in) · avatar / Sign in
- [ ] Focus rings, hover / press / ripple states, reduced-motion versions

### Home — index.html
- [~] Hero: headline, buttons, á ǵ ı ń ó ú keycaps, Word of the day (+ this week's words)
- [~] Translator, full width — empty, word found, several matches, phrase, sentence (beta), "no match", swap tip
- [~] Your progress: tiles + streak card — with progress / first visit (invitations)
- [~] Continue learning (lesson card) + Phrase of the day
- [~] Practice: four mode cards
- [~] First steps + Just launched (rating: "Rate the site" / ★ score; real-numbers caption when > 50 learners)
- [~] Pick a topic (jewel tones, "Up next")
- [ ] Word request form — empty, sending, thanks, error
- [ ] Old sections to remove or restyle: Sózle banner, showcase, phone mock-up, features, CTA, WebGL hero, `?hero=old` fallback
- [ ] Feedback card (stars + comment + thanks)

### Dictionary — dictionary.html
- [ ] Page head, progress widget, Word of the day
- [ ] Translator (same component as home)
- [ ] Search + result count, "0 results", data failed to load
- [ ] Category pills / all 48 category cards (each its own jewel icon tile)
- [ ] Word cards: front / back (flip), learned mark, category badge
- [ ] Pagination, loading state before words.json arrives
- [ ] Word request form (as on home)

### Flashcards — flashcards.html
- [ ] Category select, progress, big word card (front / back) + part-of-speech chip, learned state
- [ ] Prev / Flip / Next / Shuffle / "I know it", swipe on phones, end of a category

### Quiz — quiz.html
- [ ] Intro: category, answer language toggle (`.lang-btn`), Start
- [ ] Question: counter + round progress, big word, answer tiles A–D (chosen one outlined), live score / streak
- [ ] Answer feedback: correct / wrong bottom sheet with a big Next, the "burst"
- [ ] Result: score, best round, again; (Part 4) rating "+12 / −8", guest line "Sign in — your answers count"

### Sózle — game.html
- [ ] Board: dark bevelled keycap tiles; green / yellow only for game states; still fits one phone screen (`--sozle-chrome`)
- [ ] Keyboard (same keycaps, á ǵ ı ń ó ú), message toasts ("too short", "not in list")
- [ ] Hint, Random word (free play), stats row
- [ ] End panel: win / lose, share text (emoji kept), next-word countdown
- [ ] Tab bar hides during a game, exit "×"

### Leaderboard — leaderboard.html (Part 4, new)
- [ ] Tabs Rating / This week, podium top 3, list, own row, provisional "?", streak flame
- [ ] Loading, empty ("few players yet"), signed-out view, error

### Other pages
- [ ] privacy.html (EN / RU)
- [ ] 404.html

### Pop-ups, windows, overlays
- [ ] Sign in / Create account window: tabs, fields, errors (8 kinds), busy, success
- [ ] Profile menu: name, rating with "?", streak, Sign out, Delete account + confirm
- [ ] Streak pop-up: lit / not lit, week circles, guest hint; phone version (Odama style)
- [ ] Tour ("?"): the one-time "Show me" note, spotlight hole + caption steps, HELP_TIPS per page
- [ ] Feedback card, word-request messages, swap tip, Sózle toasts

### Design system (step 0b)
- [ ] `css/tokens.css` — colours, radii, shadows, spacing, type; every page uses it
- [ ] This file: global rules; `design/pages/*.md` only for exceptions
