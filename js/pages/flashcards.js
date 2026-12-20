// flashcards.html — the cards. Loaded after core.js, whose names it uses (one shared scope, no build step; see the top of core.js).
'use strict';

  // ===== FLASHCARDS PAGE =====
  
  // ===== FLASHCARDS PAGE (redesign D5, 2026-12-11; flashcards.html + css/flashcards.css) =====
  // One pass through a topic: flip, then "I know it" (= learned, next) or swipe left = "again"
  // (next, remembered for this pass). Prev / Next only move. Past the last card: the result card —
  // "You know 28 of 40", practise the rest, quiz this topic, next topic. Keys: Space flip, ← →, K.
  const fc = { again: new Set(), swipedAt: 0, anims: [] };

  // THE DECK MOTION (NEXT_MESSAGE_12 §3) — Web Animations, transform / opacity only. The leaving card is a
  // copy (fcGhost) flying off on top while the real card already shows the next word and rises from the
  // deck behind it (two .fc-deck layers, hidden when no cards are left). Any new action first finishes the
  // running animations at once (fcSettle), so a fast tapper is never blocked. Reduced motion: cross-fades.
  const FC_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
  function fcAnim(el, frames, opts) {
    if (!el || !el.animate) return null;
    const a = el.animate(frames, Object.assign({ duration: 280, easing: FC_EASE }, opts));
    fc.anims.push(a);
    a.finished.then(() => { fc.anims = fc.anims.filter(x => x !== a); }, () => {});
    return a;
  }
  function fcSettle() {
    const p = fc.pending;   // a content swap waiting for its old content to leave: do it now
    fc.pending = null;
    if (p) p();
    fc.anims.slice().forEach(a => { try { a.finish(); } catch (e) { a.cancel(); } });
    fc.anims = [];
    $$('.fc-ghost').forEach(g => g.remove());
  }
  function fcGhost(from) {   // a still copy of the card as it is now (no ids, not focusable)
    const card = $('#flashcard'), g = card.cloneNode(true);
    g.removeAttribute('id');
    g.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    g.classList.remove('is-drag', 'is-flipping');
    g.classList.add('fc-ghost');
    g.setAttribute('aria-hidden', 'true');
    g.inert = true;
    g.style.transform = from || '';
    card.parentNode.appendChild(g);
    return g;
  }
  const fcDeckBase = () => 'none';   // the deck edges sit in place through CSS (NEXT_MESSAGE_15 §1)
  // NEXT_MESSAGE_14 §1.1 — nothing semi-transparent ever overlaps another card.
  // Next / Prev / Shuffle: the card SHELL stays put; only its content leaves (∓16px + fade, 70 ms), then the
  // new content comes in (±16px, 110 ms) once the old one is gone. apply() changes the state in between.
  function fcSwap(dir, apply, dip) {
    const card = $('#flashcard'), old = $(state.flash.flipped ? '#fcFlipBack' : '#fcFlipFront');
    const dx = MOTION_OK ? 16 : 0;
    const out = fcAnim(old, [{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dx * dir}px)`, opacity: 0 }], { duration: 70, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
    if (dip && MOTION_OK) [1, 2].forEach(i => fcAnim($('.fc-deck-' + i), [{ transform: fcDeckBase(i) }, { transform: `translateY(${3 * i}px)`, offset: 0.45 }, { transform: fcDeckBase(i) }], { duration: 300, delay: 20 * i, easing: 'ease-in-out' }));
    fc.pending = () => {
      if (out) out.cancel();
      card.classList.remove('is-flipping');
      apply();
      showFlashcard();
      fcAnim($('#fcFlipFront'), [{ transform: `translateX(${dx * dir}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 110 });
    };
    if (out) out.finished.then(() => { if (fc.pending) { const p = fc.pending; fc.pending = null; p(); } }, () => {});
    else fcSettle();
  }
  // I know it / Again: the old card (a copy) is THROWN — fully opaque while it covers the card, fading only in
  // its last 25 %; the new card is already in place underneath at full opacity. The jade / coral edge stays.
  function fcThrow(kind, g, from) {
    if (!g) return;
    const right = kind === 'know', tint = right ? '.fc-tint.is-ok' : '.fc-tint.is-bad';
    const to = `translateX(${right ? 110 : -110}%) rotate(${right ? 6 : -6}deg)`;
    const out = fcAnim(g, [{ transform: from || 'none', opacity: 1 }, { opacity: 1, offset: 0.75 }, { transform: to, opacity: 0 }], { duration: 200, easing: 'cubic-bezier(0.4, 0, 0.9, 0.6)', fill: 'forwards' });
    fcAnim($(tint, g), [{ opacity: from ? 1 : 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1 }], { duration: 200 });
    const drop = () => g.remove();
    if (out) out.finished.then(drop, drop); else drop();   // finish or cancel: the copy never stays behind
  }
  // the first deal: the top card rises 24px with a fade, the two behind follow 60ms apart
  function fcDeal() {
    if (!MOTION_OK) return;
    const card = $('#flashcard');
    fcAnim(card, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, fill: 'backwards' });
    [1, 2].forEach(i => {
      const d = $('.fc-deck-' + i), o = getComputedStyle(d).opacity;
      fcAnim(d, [{ transform: `translateY(${-12 + 4 * i}px)`, opacity: 0 }, { transform: fcDeckBase(i), opacity: o }], { duration: 420, delay: 60 * i, fill: 'backwards' });
    });
  }
  function initFlashcardsPage() {
    buildSelectOptions($('#flashCategory'), true);
    // ?cat= wins, else the plan's / "Continue learning" topic; ?w= = the word to open (its kk, or its whole id in "All")
    const url = new URLSearchParams(location.search), want = url.get('w');
    const startCat = urlCat() || (url.get('cat') === 'All' ? 'All' : homeTopics().rec);
    state.flash.category = startCat; $('#flashCategory').value = startCat;
    $('#flashCategory').addEventListener('change', e => { state.flash.category = e.target.value; refreshFlashList(); });
    const card = $('#flashcard');
    card.addEventListener('click', e => {
      if (e.target.closest('#flashLearnToggle')) { fcToggleLearned(); return; }
      if (e.target.closest('.fc-flip') && Date.now() - fc.swipedAt > 400) flipFlashcard();   // the tail of a swipe is not a tap
    });
    $('#flashFlipBtn').addEventListener('click', flipFlashcard);
    $('#flashPrev').addEventListener('click', () => stepFlashcard(-1));
    $('#flashNext').addEventListener('click', () => stepFlashcard(1));
    $('#flashKnow').addEventListener('click', () => fcAnswer(true));
    $('#flashShuffle').addEventListener('click', () => {
      fcSettle();
      if (!state.flash.list.length) return;
      fcSwap(1, () => { shuffle(state.flash.list); state.flash.index = 0; }, true);
    });
    $('#fcEnd').addEventListener('click', fcEndClick);
    fcSwipe(card);
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || $('#fcPlay').hidden) return;
      const tag = (e.target && e.target.tagName) || '';
      if (/^(input|textarea|select)$/i.test(tag)) return;   // the topic select uses the arrows itself
      if (e.target.closest && e.target.closest('#uiLang, #uiTheme, #tabBar, #streakBadge, #streakPop, #authBtn, #authModal, #profilePop, .feedback-card, .tour-cap')) return;
      if (e.key === 'ArrowRight') stepFlashcard(1);
      else if (e.key === 'ArrowLeft') stepFlashcard(-1);
      else if (e.key === 'k' || e.key === 'K' || e.key === 'к' || e.key === 'К') fcAnswer(true);
      else if (e.key === ' ' && !/^(button|a)$/i.test(tag)) { e.preventDefault(); flipFlashcard(); }   // Space would scroll
    });
    refreshFlashList();
    loadExamples().then(() => fcExample());
    let i = want ? state.flash.list.findIndex(w => wordId(w) === want) : -1;
    if (i < 0 && want) i = state.flash.list.findIndex(w => w.kk === want);
    if (i < 0) i = state.flash.list.findIndex(w => !isLearned(wordId(w)));   // else the first one not learned yet
    if (i > 0) { state.flash.index = i; showFlashcard(); }
    LANG_REDRAW.push(() => {
      buildSelectOptions($('#flashCategory'), true);
      if (!$('#fcEnd').hidden) fcEnd(); else showFlashcard(true);
    });
    PROGRESS_REDRAW.push(() => { if (!$('#fcEnd').hidden) fcEnd(); else showFlashcard(true); });
    fcDeal();
  }

  function refreshFlashList() {
    fcSettle();
    const cat = state.flash.category;
    state.flash.list = WORDS.filter(w => cat === 'All' || w.category === cat);
    state.flash.index = 0;
    fc.again.clear();
    showFlashcard();
  }

  function fcFaces(on, instant) {
    const card = $('#flashcard'), inner = $('.fc-inner', card);
    if (instant && card.classList.contains('flipped') !== on) {   // a new word starts face up at once: a 0.42s turn back would skew it (the trail, NEXT_MESSAGE_13)
      inner.style.transition = 'none';
      card.classList.toggle('flipped', on);
      void inner.offsetWidth;
      inner.style.transition = '';
    }
    card.classList.toggle('flipped', on);
    state.flash.flipped = on;
    $('.fc-front', card).inert = on;
    $('.fc-back', card).inert = !on;
  }

  function showFlashcard(keepFlip) {
    const { list, index } = state.flash;
    $('#fcPlay').hidden = false;
    $('#fcEnd').hidden = true;
    const had = $('#flashcard').contains(document.activeElement);
    if (!keepFlip) fcFaces(false, true);
    const n = list.length, w = list[index], prog = $('#flashProgress'), txt = `${fmtNum(n ? index + 1 : 0)} / ${fmtNum(n)}`;
    if (prog.textContent !== txt) {
      const was = prog.textContent;
      prog.textContent = txt;
      if (was && MOTION_OK) fcAnim(prog, [{ transform: 'translateY(55%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 140 });   // the number rolls up
    }
    $('.fc-stage').dataset.left = Math.min(2, Math.max(0, n - 1 - index));   // cards peeking out of the deck
    $('#flashBar').style.setProperty('--f', n ? (index + 1) / n : 0);
    $('#flashPrev').disabled = !n || index === 0;
    ['#flashNext', '#flashFlipBtn', '#flashShuffle', '#flashKnow'].forEach(sel => { $(sel).disabled = !n; });
    const word = $('#flashWordKK'), toggle = $('#flashLearnToggle');
    if (!w) {
      word.textContent = t('flash.none'); word.className = 'fc-word is-long';
      $('#flashCatBadge').textContent = '—'; $('#flashPos').hidden = true;
      toggle.hidden = true;
      return;
    }
    urlSet({ cat: state.flash.category, w: state.flash.category === 'All' ? wordId(w) : w.kk });
    const pos = posOf(w.category), len = Array.from(w.kk).length;
    $('#flashCatBadge').textContent = catLabel(w.category);
    $('#flashPos').hidden = !pos;
    if (pos) $('#flashPos').textContent = t('h.pos.' + pos);
    word.innerHTML = klHtml(w.kk);
    word.className = 'fc-word' + (len > 18 ? ' is-xlong' : len > 11 ? ' is-long' : '');
    $('#flashWordBack').innerHTML = klHtml(w.kk);
    dcMeanings(w).forEach(([text, lang], i) => { const el = $(i ? '#flashMean2' : '#flashMean1'); el.textContent = text; el.lang = lang; });
    $('#fcFlipFront').setAttribute('aria-label', t('dc.flipTo', { w: w.kk }));
    fcExample(w);
    toggle.hidden = false;
    fcLearnedState(w);
    if (had) $(state.flash.flipped ? '#fcFlipBack' : '#fcFlipFront').focus({ preventScroll: true });
  }

  function fcExample(w = state.flash.list[state.flash.index]) { $('#flashEx').innerHTML = w ? exampleHtml(wordId(w)) : ''; }

  function fcLearnedState(w) {
    const on = isLearned(wordId(w)), toggle = $('#flashLearnToggle');
    $('#flashcard').classList.toggle('is-learned', on);
    toggle.setAttribute('aria-pressed', on);
    toggle.setAttribute('aria-label', t(on ? 'dc.unlearn' : 'dc.learn', { w: w.kk }));
  }

  function fcToggleLearned() {
    fcSettle();
    const w = state.flash.list[state.flash.index];
    if (!w) return;
    toggleLearned(wordId(w));
    if (isLearned(wordId(w))) { fc.again.delete(wordId(w)); if (MOTION_OK) replay($('#flashLearnToggle'), 'is-pop'); }
    fcLearnedState(w);
  }

  function flipFlashcard() {
    if (!state.flash.list.length) return;
    const had = $('#flashcard').contains(document.activeElement);
    fcSettle();
    fcFaces(!state.flash.flipped);
    if (had) $(state.flash.flipped ? '#fcFlipBack' : '#fcFlipFront').focus({ preventScroll: true });
    if (MOTION_OK) { replay($('#flashLearnToggle'), 'is-turning'); replay($('#flashcard'), 'is-flipping'); }   // a slight lift at mid-flip
  }

  // know = learned + next; again = remembered for this pass + next (learned marks stay as they are)
  function fcAnswer(know, from) {
    fcSettle();   // a swap still in flight first: the answer is for the word on screen
    const w = state.flash.list[state.flash.index];
    if (!w) return;
    const id = wordId(w);
    if (know) { if (!isLearned(id)) setLearned(id, true); fc.again.delete(id); }
    else fc.again.add(id);
    stepFlashcard(1, know ? 'know' : 'again', from);
  }

  function stepFlashcard(dir, kind, from) {
    const { list } = state.flash;
    if (!list.length) return;
    fcSettle();
    if (dir > 0 && state.flash.index >= list.length - 1) { fcEnd(); return; }   // past the last card: the result
    if (dir < 0 && state.flash.index === 0) return;
    if (!kind || !MOTION_OK) { fcSwap(dir, () => { state.flash.index += dir; }); return; }   // Next / Prev; reduced motion: a content cross-fade
    const g = fcGhost(from);
    $('#flashcard').classList.remove('is-flipping');
    state.flash.index += dir;
    showFlashcard();
    fcThrow(kind, g, from);
  }

  function fcKnown() {
    const list = state.flash.list;
    return list.filter(w => isLearned(wordId(w)) && !fc.again.has(wordId(w)));
  }

  function fcNextCat() {
    const cat = state.flash.category;
    if (cat === 'All') return null;
    const cats = catsByLabel();
    return cats[(cats.indexOf(cat) + 1) % cats.length];
  }

  function fcEnd() {
    const list = state.flash.list, n = list.length, known = fcKnown().length, miss = n - known;
    const cat = state.flash.category, next = fcNextCat(), end = $('#fcEnd');
    $('#fcPlay').hidden = true;
    end.hidden = false;
    $('#flashProgress').textContent = `${fmtNum(n)} / ${fmtNum(n)}`;
    $('#flashBar').style.setProperty('--f', 1);
    const topic = cat === 'All' ? t('cats.all') : catLabel(cat);
    end.innerHTML = `${obj3d(miss ? 'bulb' : 'trophy', 'fc-end-obj', true)}
      <span class="ui-kicker">${escapeHtml(topic)}</span>
      <h2 class="fc-end-h" tabindex="-1">${escapeHtml(t('fc.endH', { k: fmtNum(known), n: fmtNum(n) }))}</h2>
      <p class="fc-end-p">${escapeHtml(t(miss ? 'fc.endSome' : 'fc.endAll'))}</p>
      <div class="ui-bar is-blue fc-end-bar"><i style="--f:${n ? known / n : 0}"></i></div>
      <div class="fc-end-act">
        ${miss ? `<button type="button" class="ui-btn ui-btn--primary fx-press" data-fc="again">${icon('rotate-clockwise')} ${escapeHtml(t('fc.practise', { n: fmtNum(miss) }))}</button>` : ''}
        <a class="ui-btn ui-btn--${miss ? 'ghost' : 'primary'} fx-press" href="quiz.html${cat === 'All' ? '' : '?cat=' + encodeURIComponent(cat)}">${escapeHtml(t('fc.quiz'))}</a>
        ${next ? `<button type="button" class="ui-btn ui-btn--ghost fx-press" data-fc="next">${escapeHtml(t('fc.nextTopic', { t: catLabel(next) }))} ${icon('arrow-right')}</button>` : `<button type="button" class="ui-btn ui-btn--ghost fx-press" data-fc="restart">${escapeHtml(t('fc.restart'))}</button>`}
      </div>`;
    uiScan();
    $('.fc-end-h', end).focus({ preventScroll: true });
    end.scrollIntoView({ behavior: MOTION_OK ? 'smooth' : 'auto', block: 'center' });
    feedbackMoment(1800);   // a finished topic is a finished activity (the pop-up rules)
  }

  function fcEndClick(e) {
    const b = e.target.closest('[data-fc]');
    if (!b) return;
    const act = b.dataset.fc;
    if (act === 'again') {
      const known = new Set(fcKnown().map(wordId));
      state.flash.list = state.flash.list.filter(w => !known.has(wordId(w)));
      state.flash.index = 0;
      fc.again.clear();
      showFlashcard();
    } else if (act === 'next') {
      const next = fcNextCat();
      state.flash.category = next;
      $('#flashCategory').value = next;
      refreshFlashList();
    } else refreshFlashList();
    $('#fcFlipFront').focus({ preventScroll: true });
    $('.fc-bar').scrollIntoView({ behavior: MOTION_OK ? 'smooth' : 'auto', block: 'start' });
  }

  // phones: drag the card — right = I know it (jade edge), left = again (coral edge); a mostly
  // vertical drag scrolls the page (touch-action: pan-y)
  function fcSwipe(card) {
    let s = null;
    const reset = () => { card.classList.remove('is-drag'); ['--dx', '--k', '--rot'].forEach(v => card.style.removeProperty(v)); };
    card.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch' || e.target.closest('#flashLearnToggle') || !state.flash.list.length) return;
      s = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false };
    });
    card.addEventListener('pointermove', e => {
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.on) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (Math.abs(dy) > Math.abs(dx)) { s = null; return; }
        s.on = true;
        s.w = card.offsetWidth;
        fcSettle();
        try { card.setPointerCapture(e.pointerId); } catch (err) {}
        card.classList.add('is-drag');
      }
      card.style.setProperty('--dx', dx + 'px');
      card.style.setProperty('--rot', Math.max(-15, Math.min(15, dx / s.w * 30)).toFixed(2) + 'deg');
      card.style.setProperty('--k', Math.max(-1, Math.min(1, dx / (0.3 * s.w))).toFixed(3));
    });
    const end = e => {
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x, was = s.on, w = s.w || card.offsetWidth;
      s = null;
      if (!was) { reset(); return; }
      fc.swipedAt = Date.now();
      if (Math.abs(dx) > 0.3 * w) {   // past 30% of the width: it flies out from where the finger left it
        const from = `translateX(${dx}px) rotate(${Math.max(-15, Math.min(15, dx / w * 30)).toFixed(2)}deg)`;
        card.classList.add('no-spring');
        reset();
        fcAnswer(dx > 0, from);
        requestAnimationFrame(() => card.classList.remove('no-spring'));
      } else reset();   // otherwise it springs back (css)
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', e => { s = null; reset(); });
  }
