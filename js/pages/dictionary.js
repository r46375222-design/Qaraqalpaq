// dictionary.html — the word grid, search, topics. Loaded after core.js, whose names it uses (one shared scope, no build step; see the top of core.js).
'use strict';

  // ===== DICTIONARY PAGE (redesign D5, 2026-12-11; dictionary.html + css/dictionary.css) =====
  // head + progress strip + search | the word of the day (the home card) → topic chips (each its
  // jewel tile) → word cards (flip to the meaning in the "answers in" language, a small learned
  // toggle in the corner; the meaning in the interface language is on the front too) → pages → the translator (the home component) → word request.
  // Skeleton cards sit in the html until words.json is in; a failed load shows a "Try again" card.
  function initDictionaryPage() {
    // the address: q + w (the entry's id) = the word a link asked for, cat = the topic, p = the page. A typed search is
    // kept in history.state only: the address goes to the visit counter (Vercel), typed text must not
    const url = new URLSearchParams(location.search), typed = (history.state || {}).q;
    state.search = $('#searchInput').value = (typed !== undefined ? typed : url.get('q') || '').trim();
    state.pick = url.get('w') || '';
    buildCategoryPills();
    if (urlCat()) setActiveCategory(urlCat());
    state.page = Math.max(1, Math.floor(+url.get('p')) || 1);
    setupSearch();
    setupPillsScroll();
    $('#categoryPills').addEventListener('click', e => {
      const chip = e.target.closest('.dc-chip');
      if (!chip) return;
      setActiveCategory(chip.dataset.cat);
      renderDictionary();
    });
    $('#categoryPills').addEventListener('keydown', e => {   // one Tab stop for all the topics: the arrows move between them
      const chips = $$('#categoryPills .dc-chip'), i = chips.indexOf(document.activeElement);
      const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: chips.length - 1 }[e.key];
      if (i < 0 || to === undefined) return;
      e.preventDefault();
      const next = chips[(to + chips.length) % chips.length];
      chips[i].tabIndex = -1; next.tabIndex = 0; next.focus();
    });
    $('#wordGrid').addEventListener('click', e => {
      const learn = e.target.closest('.dc-learn');
      if (learn) { handleLearnToggle(learn); return; }
      const flip = e.target.closest('.dc-flip');
      if (flip) dcFlip(flip.closest('.dc-card'));
    });
    $('#emptyState').addEventListener('click', e => {
      if (e.target.closest('[data-dc="request"]')) { dcRequest(state.search.trim()); return; }
      if (e.target.closest('[data-dc="topics"]')) { setActiveCategory('All'); renderDictionary(); $('#searchInput').focus({ preventScroll: true }); return; }
      if (e.target.closest('[data-dc="all"]')) { $('#searchInput').value = ''; state.search = ''; setActiveCategory('All'); renderDictionary(); $('#searchInput').focus(); }
    });
    $('#pagination').addEventListener('click', e => {
      const b = e.target.closest('.dc-page');
      if (!b || b.disabled) return;
      state.page = +b.dataset.page;
      renderDictionary();
      $('#dcBrowse').scrollIntoView({ behavior: MOTION_OK ? 'smooth' : 'auto', block: 'start' });
    });
    // the six letters under the search type into it at the caret (the word of the day lives on Home only, §6)
    letterKeys($('#dcKeys'), $('#searchInput'));
    renderDictionary();
    loadExamples();   // a card gets its example when it is turned (dcFlip)
    LANG_REDRAW.push(() => { buildCategoryPills(); renderDictionary(); });
    PROGRESS_REDRAW.push(renderDictionary);
  }
  // PAGE 1 without a topic or a search = everyday words (48 = PAGE_SIZE), then every other word in the usual
  // order. A word renamed in words.json just leaves this list.
  const DC_FIRST = new Map(Object.entries({
    'Basic Phrases': ['Sálem!', 'Sálemetsiz be!', 'Qalay?', 'Raxmet', 'Marhamat', 'Keshiriń', 'Awa', 'Yaq', 'Jaqsı', 'Xosh'],
    'People & Family': ['Shańaraq', 'Ana', 'Áke', 'Ata', 'Áje', 'Aǵa', 'Qarındas', 'Bala', 'Dos'],
    'Food & Drinks': ['Nan', 'Shay', 'Sút', 'Gósh', 'Palaw', 'Gúrish', 'Alma', 'Qawın', 'Duz'],
    'Numbers': ['Bir', 'Eki', 'Úsh', 'Tórt', 'Bes', 'Altı', 'Jeti', 'Segiz', 'Toǵız', 'On'],
    'Calendar & Time': ['Búgin', 'Erteń', 'Keshe', 'Házir', 'Tań', 'Kesh'],
    'Home & Household': ['Esik', 'Tereze', 'Asxana', 'Kese'],
  }).flatMap(([cat, kks]) => kks.map(kk => `${cat}::${kk}`)).map((id, i, all) => [id, i - all.length]));   // negative ranks: before everything
  const dcWordsN = n => t('h.wordsN', { n: fmtNum(n), words: plural(n, 'h.words') });

  function buildCategoryPills() {
    const wrap = $('#categoryPills');
    const count = {};
    WORDS.forEach(w => { count[w.category] = (count[w.category] || 0) + 1; });
    wrap.innerHTML = ['All', ...catsByLabel()].map(cat => {
      const all = cat === 'All';
      return `<button type="button" class="dc-chip fx-press" data-cat="${escapeAttr(cat)}" aria-pressed="${cat === state.category}" tabindex="${cat === state.category ? 0 : -1}">${all ? uiTile('books', 30) : uiTile(categoryIcon(cat), 30, catJewel(cat))}<span class="dc-chip-l">${escapeHtml(all ? t('cats.allPill') : catLabel(cat))}</span><em>${fmtNum(all ? WORDS.length : count[cat] || 0)}</em></button>`;
    }).join('');
  }

  function setActiveCategory(cat) {
    state.category = cat;
    state.page = 1;
    $$('#categoryPills .dc-chip').forEach(p => { p.setAttribute('aria-pressed', p.dataset.cat === cat); p.tabIndex = p.dataset.cat === cat ? 0 : -1; });
    const on = $('#categoryPills .dc-chip[aria-pressed="true"]');
    const row = $('#categoryPills');
    if (on && row) {   // keep the chosen chip in view (horizontal only — the page does not jump)
      const r = on.getBoundingClientRect(), w = row.getBoundingClientRect();
      if (r.left < w.left || r.right > w.right) row.scrollBy({ left: r.left - w.left - 40, behavior: MOTION_OK ? 'smooth' : 'auto' });
    }
  }

  function setupPillsScroll() {
    const pills = $('#categoryPills');
    const step = () => Math.max(220, pills.clientWidth * 0.7);
    $('#pillsLeft').addEventListener('click', () => pills.scrollBy({ left: -step(), behavior: MOTION_OK ? 'smooth' : 'auto' }));
    $('#pillsRight').addEventListener('click', () => pills.scrollBy({ left: step(), behavior: MOTION_OK ? 'smooth' : 'auto' }));
    const ends = () => { $('#pillsLeft').disabled = pills.scrollLeft < 4; $('#pillsRight').disabled = pills.scrollLeft + pills.clientWidth > pills.scrollWidth - 4; };
    pills.addEventListener('scroll', ends, { passive: true });
    addEventListener('resize', ends);
    requestAnimationFrame(ends);
  }

  function setupSearch() {
    const input = $('#searchInput');
    let timer;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        state.search = input.value.trim();
        state.pick = '';
        state.page = 1;
        renderDictionary();
      }, 120);
    });
  }

  // -1 = the very word that was asked for (a link, "Find in dictionary"), 0 = the word itself (or one of its "a / b" variants), 1 = starts with the query, 2 = contains it
  function searchRank(item, q) {
    const isExact = map => { const hit = map.get(q); return !!hit && hit.includes(item.w); };
    if (wordId(item.w) === state.pick) return -1;
    if (isExact(TRANS_INDEX.kk) || isExact(TRANS_INDEX.en) || isExact(TRANS_INDEX.ru)) return 0;
    if (item.kk.startsWith(q) || item.en.startsWith(q) || item.ru.startsWith(q)) return 1;
    return 2;
  }

  // The grid search folds text exactly like the translator does (foldKey), so
  // "salem" finds "Sálem!" and "ıdıs" finds "Ídıs". Returns [{ w, rank }].
  function getFilteredWords(topic = state.category) {
    const raw = norm(state.search).trim();
    const q = foldKey(state.search);
    const inCategory = w => topic === 'All' || w.category === topic;
    if (!raw) return WORDS.filter(inCategory).map(w => ({ w, rank: topic === 'All' && DC_FIRST.get(wordId(w)) || 0 }));
    if (!q) {
      // Only punctuation typed ("!", "?") — nothing to fold, match the raw text
      return WORDS
        .filter(w => inCategory(w) && (norm(w.kk).includes(raw) || norm(w.en).includes(raw) || norm(w.ru).includes(raw)))
        .map(w => ({ w, rank: 0 }));
    }
    if (!TRANS_INDEX) buildTranslatorIndex(); // also builds SEARCH_KEYS (folded copies of every word)
    const out = [];
    for (const item of SEARCH_KEYS) {
      if (!inCategory(item.w)) continue;
      if (item.kk.includes(q) || item.en.includes(q) || item.ru.includes(q)) out.push({ w: item.w, rank: searchRank(item, q) });
    }
    return out;
  }

  function dcFlip(card) {
    const on = !card.classList.contains('flipped');
    const [front, back] = $$('.dc-face', card);
    if (on && !$('.ui-ex', back)) $('.dc-mean2', back).insertAdjacentHTML('afterend', exampleHtml($('.dc-learn', card).dataset.id));
    card.classList.toggle('flipped', on);
    front.inert = on; back.inert = !on;
    const had = card.contains(document.activeElement);
    if (had) { const f = $((on ? '.dc-back' : '.dc-front') + ' .dc-flip', card); if (f) f.focus({ preventScroll: true }); }
    if (MOTION_OK) replay($('.dc-learn', card), 'is-turning');
  }

  // "Request this word" (0 results): the word-request window, the word filled in
  const dcRequest = q => openWordReq(q);

  function handleLearnToggle(btn) {
    const id = btn.dataset.id;
    toggleLearned(id);
    const on = isLearned(id), card = btn.closest('.dc-card');
    card.classList.toggle('is-learned', on);
    btn.setAttribute('aria-pressed', on);
    btn.setAttribute('aria-label', t(on ? 'dc.unlearn' : 'dc.learn', { w: card.dataset.kk }));
    if (on && MOTION_OK) replay(btn, 'is-pop');
    renderProgressBar();
  }

  function renderDictionary() {
    const filtered = getFilteredWords();
    renderProgressBar();
    const grid = $('#wordGrid'), empty = $('#emptyState'), pages = $('#pagination'), count = $('#searchCount');
    grid.removeAttribute('aria-busy');
    const keep = () => urlSet({ q: state.pick && state.search, w: state.search && state.pick, cat: state.category === 'All' ? '' : state.category, p: state.page > 1 ? state.page : '' }, { q: state.search });
    if (filtered.length === 0) {
      renderDictionary.lastKey = '';
      count.textContent = t('dict.none');
      grid.innerHTML = '';
      pages.innerHTML = '';
      const q = state.search.trim();
      const other = q && state.category !== 'All' ? getFilteredWords('All').length : 0;   // the topic has none, the dictionary does
      keep();
      empty.hidden = false;
      empty.innerHTML = `${obj3d('zoom', 'dc-state-obj')}<h2 class="dc-state-h">${escapeHtml(other ? t('dc.noneIn', { q, t: catLabel(state.category) }) : q ? t('dc.noneQ', { q }) : t('dc.noneH'))}</h2>
        <p class="dc-state-p">${escapeHtml(other ? t('dc.noneInP', { n: fmtNum(other) }) : t(q ? 'dc.noneP' : 'dict.empty'))}</p>
        <div class="dc-state-act">${other ? `<button type="button" class="ui-btn ui-btn--primary fx-press" data-dc="topics">${escapeHtml(t('dc.inAll'))} ${icon('arrow-right')}</button>` : q ? `<button type="button" class="ui-btn ui-btn--primary fx-press" data-dc="request">${escapeHtml(t('dc.request'))} ${icon('arrow-right')}</button>` : ''}<button type="button" class="ui-btn ui-btn--ghost fx-press" data-dc="all">${escapeHtml(t('dc.showAll'))}</button></div>`;
      return;
    }
    empty.hidden = true;
    // best match first (while searching) / the everyday words first (all topics), then topic, then word (topics by their shown name)
    const catCmp = LANG === 'ru' ? (a, b) => catLabel(a).localeCompare(catLabel(b), 'ru') : (a, b) => a.localeCompare(b);
    const sorted = filtered
      .sort((a, b) => a.rank - b.rank || catCmp(a.w.category, b.w.category) || a.w.kk.localeCompare(b.w.kk))
      .map(x => x.w);
    const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    keep();
    const startIdx = (state.page - 1) * PAGE_SIZE;
    const pageItems = sorted.slice(startIdx, startIdx + PAGE_SIZE);
    count.textContent = dcWordsN(sorted.length);
    grid.innerHTML = pageItems.map(wordCardHtml).join('');
    // other cards than before (search, topic, page) → a quick cascade of the cards on screen (≤ 12);
    // not on page load, not when the same cards are drawn again (language switch). Read all, then write.
    const pageKey = pageItems.map(wordId).join('|');
    if (MOTION_OK && renderDictionary.lastKey !== undefined && pageKey !== renderDictionary.lastKey) {
      const inView = $$('.dc-card', grid).slice(0, 12).filter(c => c.getBoundingClientRect().top < innerHeight);
      inView.forEach((c, i) => { c.style.setProperty('--i', i); c.classList.add('is-in'); });
    }
    renderDictionary.lastKey = pageKey;
    renderPagination(totalPages);
  }

  function wordCardHtml(w) {
    const id = wordId(w), learned = isLearned(id), [[m1, l1], [m2, l2]] = dcMeanings(w), [[g, gl]] = meanings(w), cat = escapeHtml(catLabel(w.category)), kk = w.kk;
    const len = Array.from(kk).length;   // long words / phrases: a smaller size (never broken mid-word)
    return `<article class="dc-card${learned ? ' is-learned' : ''}" data-kk="${escapeAttr(kk)}">
      <div class="dc-inner">
        <div class="dc-face dc-front"><button type="button" class="dc-flip"><span class="dc-cat">${cat}</span><span class="dc-word${len > 16 ? ' is-xlong' : len > 10 ? ' is-long' : ''}" lang="kaa">${klHtml(kk)}</span><span class="dc-gloss" lang="${gl}">${escapeHtml(g)}</span><span class="dc-hint">${icon('rotate-clockwise')} ${escapeHtml(t('dc.more'))}</span></button></div>
        <div class="dc-face dc-back" inert><button type="button" class="dc-flip"><span class="dc-cat">${cat}</span><span class="dc-mean" lang="${l1}">${escapeHtml(m1)}</span><span class="dc-mean2" lang="${l2}">${escapeHtml(m2)}</span><span class="dc-hint">${icon('rotate')} ${escapeHtml(t('card.tapBack'))}</span></button><a class="dc-go" href="${escapeAttr(flashHref(w.category, kk))}" aria-label="${escapeAttr(t('sz.flash') + ': ' + kk)}" title="${escapeAttr(t('sz.flash'))}">${icon('school')}</a></div>
      </div>
      <button type="button" class="dc-learn ui-learn" data-id="${escapeAttr(id)}" aria-pressed="${learned}" aria-label="${escapeAttr(t(learned ? 'dc.unlearn' : 'dc.learn', { w: kk }))}">${icon('check')}</button>
    </article>`;
  }

  function renderPagination(totalPages) {
    const el = $('#pagination');
    if (totalPages <= 1) { el.innerHTML = ''; return; }
    const cur = state.page, pages = [];
    const pushRange = (a, b) => { for (let i = a; i <= b; i++) pages.push(i); };
    if (totalPages <= 7) pushRange(1, totalPages);
    else {
      pages.push(1);
      if (cur > 3) pages.push('...');
      pushRange(Math.max(2, cur - 1), Math.min(totalPages - 1, cur + 1));
      if (cur < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    const btn = (p, label, aria, dis, on) => `<button type="button" class="dc-page fx-press${on ? ' is-on' : ''}" data-page="${p}"${dis ? ' disabled' : ''}${on ? ' aria-current="page"' : ''} aria-label="${escapeAttr(aria)}">${label}</button>`;
    el.innerHTML = btn(cur - 1, icon('chevron-left'), t('dc.prev'), cur === 1)
      + pages.map(p => p === '...' ? '<span class="dc-gap" aria-hidden="true">…</span>' : btn(p, fmtNum(p), t('dc.page', { n: fmtNum(p) }), false, p === cur)).join('')
      + btn(cur + 1, icon('chevron-right'), t('dc.next'), cur === totalPages);
  }
