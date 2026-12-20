// quiz.html — the quiz round and its result. Loaded after core.js, whose names it uses (one shared scope, no build step; see the top of core.js).
'use strict';

  // ===== QUIZ PAGE (redesign D1, 2026-12-07; quiz.html + css/quiz.css) =====
  // Intro card (topic, answer language, Start, "Review my mistakes", the best round) → a round of
  // QUIZ_ROUND questions: exit ×, one segment per question (right / wrong / now), the word, answers
  // A–D (keys 1–4 or A–D) → after each answer a bottom sheet "Correct! / Not quite" with a big Next
  // (Enter) → the result: score, a cheer that fits it, the record, the round's words with their
  // translations. The ELO RATING (Part 4; 03_rating.sql applied 2026-12-11): a signed-in learner's
  // answers go to submit_answer and "+12" / "−8" flashes by the rating; a guest keeps the local quiz
  // and sees one quiet line under the answers; the server unreachable = the same quiet line, the round counts locally.
  const RATING_ON = true;
  function initQuizPage() {
    buildSelectOptions($('#quizCategory'));
    $('#quizStart').addEventListener('click', startQuiz);
    $('#quizCont').addEventListener('click', () => startQuiz({ saved: savedRound() }));
    $('#quizNext').addEventListener('click', nextQuizQuestion);
    $('#quizAgain').addEventListener('click', startQuiz);          // the same category again
    $('#quizOther').addEventListener('click', () => quizToIntro());
    $('#quizExit').addEventListener('click', () => quizToIntro());
    $('#quizReview').addEventListener('click', () => startQuiz({ review: true }));
    $('#quizCategory').addEventListener('change', e => {   // the address follows the picked topic: a reload keeps it
      history.replaceState(null, '', e.target.value === 'All' ? location.pathname : '?cat=' + encodeURIComponent(e.target.value));
      renderQuizIntro();
    });
    document.addEventListener('keydown', quizKeys);
    const auto = $('#quizAuto');
    auto.checked = quizAutoOn();
    auto.addEventListener('change', () => { try { localStorage.setItem(QUIZ_AUTO_KEY, auto.checked ? '1' : '0'); } catch (e) {} });
    // the pointer coming onto the answers (or focus there) holds the wait; a pointer already resting there
    // after the click does not (mouseenter only fires on entering)
    const opts = $('#quizOptions');
    opts.addEventListener('mouseenter', () => quizAutoPause(true));
    opts.addEventListener('mouseleave', () => quizAutoPause(false));
    opts.addEventListener('focusin', () => quizAutoPause(true));
    opts.addEventListener('focusout', () => quizAutoPause(false));
    setupQuizLangToggle();
    const q = new URLSearchParams(location.search), qCat = urlCat();
    if (qCat) $('#quizCategory').value = qCat;
    renderQuizIntro();
    // quiz.html?review=1 (today's plan: your recent mistakes) or ?cat=<key> (a round on a topic) starts a round
    // straight away; not after a reload or Back, and never over an unfinished round: that one is offered first
    const nav = performance.getEntriesByType('navigation')[0], fresh = (!nav || nav.type === 'navigate') && !savedRound();
    let duelIds = []; try { duelIds = JSON.parse(localStorage.getItem('qaraqalpaq_duel_review') || '[]'); } catch (e) {}
    if (fresh && q.get('review') === '1' && recentMistakes().length) startQuiz({ review: true });
    else if (fresh && q.get('review') === 'duel' && duelIds.length) startQuiz({ review: true, ids: duelIds });   // the words a duel slipped
    else if (fresh && qCat) startQuiz();
    LANG_REDRAW.push(() => {
      buildSelectOptions($('#quizCategory')); renderQuizIntro(); renderQuizFeedback(); renderQuizCount();
      if (!$('#quizResult').hidden) renderQuizResult();
    });
    PROGRESS_REDRAW.push(renderQuizIntro);
    ACCOUNT_REDRAW.push(() => { quizGuestLine(); renderQuizRating(); renderQuizRated(); });   // sign-in may resolve after the round began
  }

  // the intro card's two small facts + the "Review my mistakes" button (only when there are some)
  function renderQuizIntro() {
    const best = PROGRESS.quizBestRound, cat = $('#quizCategory').value;
    // a stat pair in the home progress-tile style: the best round ("—" before the first) + words in the topic
    $('#quizBestNum').textContent = best ? `${fmtNum(best.score)} / ${fmtNum(best.size)}` : `— / ${fmtNum(QUIZ_ROUND)}`;
    const n = WORDS.filter(w => cat === 'All' || w.category === cat).length;
    $('#quizWordsNum').textContent = fmtNum(n);
    $('#quizWordsL').textContent = plural(n, 'h.words');
    const m = recentMistakes().length, rb = $('#quizReview');
    rb.hidden = !m;
    rb.textContent = t('qz.review', { n: fmtNum(Math.min(m, QUIZ_ROUND)) });
    // an unfinished round comes first: Continue is the main button, Start steps back
    const open = savedRound();
    $('#quizOpen').hidden = !open;
    $('#quizStart').classList.toggle('ui-btn--primary', !open);
    $('#quizStart').classList.toggle('ui-btn--ghost', !!open);
    if (open) $('#quizOpenP').textContent = `${savedRoundText(open)} · ${open.review ? t('pf.mistakesH') : open.cat === 'All' ? t('cats.all') : catLabel(open.cat)}`;
  }
  // AUTO-NEXT (NEXT_MESSAGE_15 §5): after an answer the next question comes by itself, 1.1 s after a right
  // answer and 2.2 s after a wrong one (time to read the right one). The thin line on Next IS the timer
  // (its animation's end moves on), so pausing the line pauses the wait; reduced motion hides the line only.
  const QUIZ_AUTO_KEY = 'qaraqalpaq_quiz_auto';
  const quizAutoOn = () => { try { return localStorage.getItem(QUIZ_AUTO_KEY) !== '0'; } catch (e) { return true; } };
  let quizAutoAnim = null;
  function quizAutoStop() {
    const a = quizAutoAnim;
    quizAutoAnim = null;
    if (a) a.cancel();
  }
  function quizAutoStart(ok) {
    quizAutoStop();
    const bar = $('#quizNextBar');
    if (!quizAutoOn() || !bar || !bar.animate) return;
    const a = quizAutoAnim = bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ok ? 1100 : 2200, fill: 'forwards' });
    a.finished.then(() => { if (quizAutoAnim === a) { quizAutoAnim = null; nextQuizQuestion(); } }, () => {});
  }
  function quizAutoPause(on) { if (quizAutoAnim) { if (on) quizAutoAnim.pause(); else quizAutoAnim.play(); } }
  function quizToIntro() {
    quizAutoStop();
    quizSheet(false);
    $('#quizStage').hidden = true;
    $('#quizResult').hidden = true;
    $('#quizIntro').hidden = false;
    state.quiz.round = null;
    $('#view-quiz').classList.remove('is-playing');
    renderQuizIntro();
    $('#quizIntro').scrollIntoView({ block: 'nearest' });
    $('#quizCategory').focus({ preventScroll: true });
  }

  // keys: 1–4 / A–D pick an answer, Enter / → next (never while typing in a field)
  function quizKeys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    if ($('#quizStage').hidden) return;
    if (!state.quiz.locked) {
      const k = e.key.toLowerCase(), i = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
      const btn = i >= 0 && $$('#quizOptions .qz-opt')[i];
      if (btn) { e.preventDefault(); handleQuizAnswer(btn); }
    } else if ((e.key === 'Enter' || e.key === 'ArrowRight') && !$('#quizSheet').hidden && document.activeElement !== $('#quizNext')) {
      e.preventDefault(); nextQuizQuestion();
    }
  }
  function setQuizLang(lang) {
    state.quiz.lang = lang;
    $$('#quizLangToggle .lang-btn').forEach(b => { b.classList.toggle('active', b.dataset.lang === lang); b.setAttribute('aria-pressed', b.dataset.lang === lang); });
    if (!$('#quizStage').hidden && state.quiz.current && !state.quiz.locked) renderQuizOptions(state.quiz.current.correct);
  }
  function setupQuizLangToggle() {
    const wrap = $('#quizLangToggle');
    if (!wrap) return;
    setQuizLang(quizLangPicked() || LANG);
    $$('.lang-btn', wrap).forEach(btn => {
      btn.addEventListener('click', () => {
        try { localStorage.setItem(QUIZ_LANG_KEY, btn.dataset.lang); } catch (e) {}
        setQuizLang(btn.dataset.lang);
      });
    });
    LANG_REDRAW.push(() => { if (!quizLangPicked()) setQuizLang(LANG); });   // follows the interface until picked
  }

  const QUIZ_LANG_FIELD = { en: 'en', ru: 'ru' };

  // ROUNDS (v133, the advisor): a round is QUIZ_ROUND questions, each word at most once; a
  // category with fewer words gives a shorter round (4 at least — four options are needed).
  // "Quiz Best" on the progress tiles = the best round (PROGRESS.quizBestRound).
  const QUIZ_ROUND = 10;
  // review = a round on the learner's recent mistakes (quiz.html?review=1, from today's plan): the
  // asked words are those, the wrong options come from their topics (or the whole dictionary)
  // saved = savedRound(): the same words in the same order, from the first one not answered yet
  function startQuiz(e) {
    const saved = e && e.saved, review = !!(saved || e || {}).review;
    state.quiz.review = review;
    if (saved) $('#quizCategory').value = saved.cat;
    const cat = $('#quizCategory').value;
    state.quiz.category = cat;
    let order = saved ? saved.ids.map(id => WORDS.find(w => wordId(w) === id)) : null;
    if (review) {
      if (!saved) {
        const ids = new Set(e.ids || recentMistakes().slice(0, QUIZ_ROUND));
        order = shuffle(WORDS.filter(w => ids.has(wordId(w))));
      }
      const cats = new Set(order.map(w => w.category));
      state.quiz.pool = WORDS.filter(w => cats.has(w.category));
      if (state.quiz.pool.length < 8) state.quiz.pool = WORDS.slice();
    } else state.quiz.pool = WORDS.filter(w => cat === 'All' || w.category === cat);
    const log = saved ? saved.log.map((ok, i) => ({ w: order[i], ok: !!ok })) : [];
    state.quiz.score = log.filter(a => a.ok).length;
    state.quiz.streak = log.length - 1 - log.map(a => a.ok).lastIndexOf(false);
    state.quiz.answered = log.length;
    if (state.quiz.pool.length < 4 || (order && !order.length)) return;   // the smallest topic has 7 words
    const asks = order || state.quiz.pool.filter(w => !isGiveaway(w, state.quiz.lang));
    if (!order && asks.length < 4) asks.push(...shuffle(state.quiz.pool.filter(w => !asks.includes(w))).slice(0, 4 - asks.length));   // a topic made of loanwords (Tech & Gadgets): still 4 questions
    const size = order ? order.length : Math.min(QUIZ_ROUND, asks.length);
    state.quiz.round = { size, order: order || shuffle(asks).slice(0, size), index: log.length - 1, result: null, log, rate: saved ? saved.rate : undefined };
    updateQuizScoreboard.last = null;   // a new round: nothing to bump from
    $('#quizIntro').hidden = true;
    $('#quizResult').hidden = true;
    $('#quizBurst').replaceChildren();
    $('#quizStage').hidden = false;
    $('#view-quiz').classList.add('is-playing');
    quizGuestLine();
    renderQuizRating();
    updateQuizScoreboard();
    nextQuizQuestion();
    $('#quizStage').scrollIntoView({ block: 'nearest' });
  }

  function nextQuizQuestion() {
    const round = state.quiz.round;
    if (!round) return;
    quizAutoStop();
    quizSheet(false);
    if (round.index + 1 >= round.size) { showQuizResult(); return; }
    round.index++;
    const correct = round.order[round.index];
    renderQuizCount();
    // the last question's button leads to the end screen
    const label = $('#quizNext [data-i18n]');
    label.dataset.i18n = round.index === round.size - 1 ? 'quiz.toResult' : 'quiz.next';
    label.textContent = t(label.dataset.i18n);
    $('#quizQuestionWord').innerHTML = klHtml(correct.kk);
    replay($('#quizQuestionWord'), 'q-in');
    state.quiz.feedback = null;
    renderQuizFeedback();
    renderQuizOptions(correct);
    // the new word must be on screen: after an answer the page may stand lower (short screens)
    const bar = $('.ui-nav .nav-inner'), over = $('.qz-q').getBoundingClientRect().top - (bar ? bar.getBoundingClientRect().bottom : 0) - 12;
    if (over < 0) scrollBy({ top: over, behavior: MOTION_OK ? 'smooth' : 'instant' });
    const first = $('#quizOptions .qz-opt');
    if (first && document.activeElement === $('#quizNext')) first.focus({ preventScroll: true });   // keyboard users stay in the round
  }

  function renderQuizOptions(correct) {
    const pool = state.quiz.pool;
    const targetField = QUIZ_LANG_FIELD[state.quiz.lang] || 'en';

    const distractors = [];
    const used = new Set([correct[targetField]]);
    let attempts = 0;
    while (distractors.length < 3 && attempts < 200) {
      attempts++;
      const candidate = pool[Math.floor(Math.random() * pool.length)];
      const val = candidate[targetField];
      if (!used.has(val)) {
        used.add(val);
        distractors.push(val);
      }
    }
    const options = shuffle([correct[targetField], ...distractors]);

    state.quiz.current = { correct, targetField, options };
    state.quiz.locked = false;

    const optWrap = $('#quizOptions');
    optWrap.innerHTML = options.map((opt, i) =>
      `<button type="button" class="qz-opt fx-press${MOTION_OK ? ' opt-in' : ''}" style="--i:${i}" data-val="${escapeAttr(opt)}"><span class="qz-l" aria-hidden="true">${'ABCD'[i]}</span><span class="qz-t">${escapeHtml(opt)}</span></button>`
    ).join('');

    $$('.qz-opt', optWrap).forEach(btn => {
      btn.addEventListener('click', () => handleQuizAnswer(btn));
    });
  }

  function handleQuizAnswer(btn) {
    if (state.quiz.locked) return;
    state.quiz.locked = true;
    const { correct, targetField } = state.quiz.current;
    const correctVal = correct[targetField];
    const chosen = btn.dataset.val;
    const isCorrect = chosen === correctVal;

    // Musa, 2026-10-09: an answer must READ as an answer: the right option is marked right (a
    // tick in its letter tile), a wrong pick wrong (a cross), the other two step back; the sheet
    // says it in words.
    $$('.qz-opt').forEach(b => {
      b.disabled = true;
      b.classList.remove('opt-in'); // a quick answer must not keep the entrance over the pop
      const l = $('.qz-l', b);
      if (b.dataset.val === correctVal) { b.classList.add('is-right'); l.innerHTML = icon('check'); }
      else if (b === btn) { b.classList.add('is-wrong'); l.innerHTML = icon('x'); }
      else b.classList.add('is-other');
    });
    btn.classList.add('is-picked');
    state.quiz.feedback = { ok: isCorrect, answer: correctVal };
    state.quiz.round.log.push({ w: correct, ok: isCorrect });
    renderQuizFeedback();
    renderQuizCount();

    state.quiz.answered++;
    if (isCorrect) {
      state.quiz.score++;
      state.quiz.streak++;
    } else {
      state.quiz.streak = 0;
    }
    recordQuizAnswer(wordId(correct), isCorrect);
    quizSave();
    quizRate(correct, state.quiz.lang, chosen);
    updateQuizScoreboard();
    quizSheet(true);
    quizAutoStart(isCorrect);
  }

  function quizSave() {
    const r = state.quiz.round;
    try { localStorage.setItem(QUIZ_ROUND_KEY, JSON.stringify({ cat: state.quiz.category, review: state.quiz.review, ids: r.order.map(wordId), log: r.log.map(a => +a.ok), rate: r.rate })); } catch (e) {}
  }

  // the bottom sheet: in with a slide (transform), Next gets the focus; the stage keeps room for it
  function quizSheet(open) {
    const sh = $('#quizSheet');
    if (!sh) return;
    clearTimeout(quizSheet.t);
    if (open) {
      sh.hidden = false;
      $('#quizStage').classList.add('has-sheet');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        sh.classList.add('is-open');
        // the answers must stay visible above the sheet (short screens: 1536 × 770): scroll just enough
        // (and a guest's whole "Sign in…" line under them)
        const guest = $('#quizRateGuest'), last = guest.hidden ? $('#quizOptions') : guest;
        const top = innerHeight - $('.qz-sheet-in').offsetHeight - 28, over = last.getBoundingClientRect().bottom - top;
        if (over > 0) scrollBy({ top: over, behavior: MOTION_OK ? 'smooth' : 'instant' });
      }));
      $('#quizNext').focus({ preventScroll: true });
    } else {
      sh.classList.remove('is-open');
      $('#quizStage').classList.remove('has-sheet');
      quizSheet.t = setTimeout(() => { if (!sh.classList.contains('is-open')) sh.hidden = true; }, MOTION_OK ? 260 : 0);
    }
  }

  // "Correct!" or "Not quite — the answer: Tie" in the sheet
  function renderQuizFeedback() {
    const el = $('#quizFeedback'), sh = $('#quizSheet');
    if (!el) return;
    const f = state.quiz.feedback;
    if (!f) { el.innerHTML = ''; return; }
    sh.classList.toggle('is-ok', f.ok);
    sh.classList.toggle('is-wrong', !f.ok);
    $('#quizSheetIco').innerHTML = icon(f.ok ? 'check' : 'x');
    el.innerHTML = f.ok
      ? `<b class="qz-sheet-title">${escapeHtml(t('quiz.correct'))}</b><span class="qz-sheet-sub"><span lang="kaa">${klHtml(state.quiz.current.correct.kk)}</span> — ${escapeHtml(f.answer)}</span>`
      : `<b class="qz-sheet-title">${escapeHtml(t('qz.wrongH'))}</b><span class="qz-sheet-sub"><span lang="kaa">${klHtml(state.quiz.current.correct.kk)}</span> — ${escapeHtml(f.answer)}</span>`;   // names the word too, like Correct
  }

  // "3 / 10" + one segment per question: right / wrong / now
  function renderQuizCount() {
    const r = state.quiz.round;
    if (!r) return;
    $('#quizCount').textContent = `${fmtNum(Math.max(1, r.index + 1))} / ${fmtNum(r.size)}`;
    $('#quizSegs').innerHTML = Array.from({ length: r.size }, (_, i) => {
      const a = r.log[i];
      return `<li class="${a ? (a.ok ? 'is-ok' : 'is-bad') : i === r.index ? 'is-now' : ''}"></li>`;
    }).join('');
  }

  // the end of a round
  function showQuizResult() {
    const r = state.quiz.round, score = state.quiz.score;
    const best = PROGRESS.quizBestRound;
    const isNew = score > 0 && !state.quiz.review && (!best || score > best.score);   // a short review round sets no record
    if (isNew) PROGRESS.quizBestRound = { score, size: r.size };
    planRoundDone(state.quiz.review);   // today's plan: a quiz round finished (saves)
    try { localStorage.removeItem(QUIZ_ROUND_KEY); } catch (e) {}
    feedbackMoment();
    r.result = { score, size: r.size, isNew, tier: score === r.size ? 'perfect' : score / r.size >= 0.7 ? 'good' : 'low' };
    $('#quizStage').hidden = true;
    $('#quizResult').hidden = false;
    renderQuizResult();   // the heading stays aside (is-playing) on the result too
    quizRatedPlace();
    const panel = $('#quizResult');
    // the card's top just under the navbar (island or bar) + 16px — never under it
    const navEl = $('.ui-nav .nav-inner'), navB = navEl ? navEl.getBoundingClientRect().bottom : 0, top = panel.getBoundingClientRect().top;
    if (top < navB + 16 || top > innerHeight * 0.4) scrollTo({ top: Math.max(0, scrollY + top - navB - 16), behavior: 'instant' });
    $('#quizAgain').focus({ preventScroll: true });
    // the cheer: 10 of 10 — a burst of small tiles; 7–9 — the cup springs; less — words only.
    // Only transform / opacity move; nothing at all under prefers-reduced-motion (MOTION_OK).
    if (r.result.tier === 'perfect') quizConfetti($('#quizBurst'));
    if (r.result.tier !== 'low') replay($('#quizResultIcon'), 'spring');
    replay(panel, 'panel-in');
  }
  function renderQuizResult() {
    const r = state.quiz.round, res = r && r.result;
    if (!res) return;
    const best = PROGRESS.quizBestRound;
    $('#quizResultIcon').innerHTML = obj3d(res.tier === 'low' ? 'pencil' : 'trophy', 'qz-res-obj', true);
    $('#quizResultScore').innerHTML = `<b class="qz-score-n">${fmtNum(res.score)}</b><span class="qz-score-of">/ ${fmtNum(res.size)}</span>`;
    $('#quizResultScore').setAttribute('aria-label', t('quiz.result', { n: fmtNum(res.score), total: fmtNum(res.size) }));
    $('#quizResultMsg').textContent = t(res.tier === 'perfect' ? 'quiz.perfect' : res.tier === 'good' ? 'quiz.good' : 'quiz.low');
    $('#quizResultBest').textContent = res.isNew ? t('quiz.newBest')
      : best ? t('quiz.best', { n: fmtNum(best.score), total: fmtNum(best.size) }) : '';
    $('#quizResultBest').classList.toggle('is-new', res.isNew);
    renderQuizRated();
    // the round's words, so a round still teaches: the word — its meaning (both languages), right / wrong
    $('#quizLog').innerHTML = r.log.map(a => {
      const [[m1], [m2]] = meanings(a.w);
      return `<li class="${a.ok ? 'is-ok' : 'is-bad'}"><span class="qz-log-i" aria-label="${escapeAttr(t(a.ok ? 'quiz.correct' : 'qz.wrongH'))}">${icon(a.ok ? 'check' : 'x')}</span><b class="qz-log-w" lang="kaa">${klHtml(a.w.kk)}</b><span class="qz-log-m">${escapeHtml(m1)}<small class="qz-log-m2">${escapeHtml(m2)}</small></span></li>`;
    }).join('');
  }
  // ~40 small tiles in the site's colours (silver, the two accents, jewel tones) fly out, 1.5 s, once
  const CONFETTI_COLORS = ['#e6e9ee', '#c3c8d0', '#3d5fd6', '#7d9cf0', '#c8643f', '#e48d6a', '#c58b2c', '#2f9a93'];
  function quizConfetti(host) {
    if (!host || !MOTION_OK) return;
    host.replaceChildren();
    const n = 40, frag = document.createDocumentFragment();
    for (let i = 0; i < n; i++) {
      const tile = document.createElement('i');
      const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5, d = 90 + Math.random() * 130;
      tile.style.cssText = `--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d * 0.75 - 40)}px;` +
        `--r:${Math.round(Math.random() * 600 - 300)}deg;--d:${Math.round(Math.random() * 140)}ms;background:${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}`;
      frag.appendChild(tile);
    }
    host.appendChild(frag);
    clearTimeout(quizConfetti.t);
    quizConfetti.t = setTimeout(() => host.replaceChildren(), 1900);
  }

  function updateQuizScoreboard() {
    $('#quizScoreLive').textContent = fmtNum(state.quiz.score);
    $('#quizStreakLive').textContent = fmtNum(state.quiz.streak);
    // a point / a longer streak: the number bumps
    const prev = updateQuizScoreboard.last;
    if (prev && state.quiz.score > prev.score) replay($('#quizScoreLive'), 'bump');
    if (prev && state.quiz.streak > prev.streak) replay($('#quizStreakLive'), 'bump');
    updateQuizScoreboard.last = { score: state.quiz.score, streak: state.quiz.streak };
  }

  // ---- the Elo rating in the quiz (Part 4) — OFF until 03_rating.sql is applied (RATING_ON) ----
  const quizGuest = () => RATING_ON && !ACCOUNT.user && !hasStoredSession();
  function quizGuestLine() {   // (the "rating server isn't answering" notice uses this line too)
    $('#quizRateGuest').hidden = !quizGuest();
    $('#quizRateGuest').textContent = t('qz.rateGuest');
  }
  // the result's rating line (NEXT_MESSAGE_17): "Rating 1,000 → 1,157? (+157) · #1 on Top →", a guest: "Sign in to
  // get a rating". round.rate = {from, to, prov} from submit_answer; round.sent = the answers still on their way
  function renderQuizRated() {
    const el = $('#quizResultRate'), r = state.quiz.round;
    if (!el || !r || !r.result) return;
    const x = r.rate, place = r.place;
    el.hidden = false;
    if (quizGuest()) { setHTML(el, `<button type="button" class="ui-link" data-open-auth="create">${escapeHtml(t('qz.rateSign'))} ${icon('arrow-right')}</button>`); return; }
    if (!x) { el.hidden = !r.rateOff; setHTML(el, escapeHtml(t('qz.rateOff'))); return; }
    const d = x.to - x.from, q = x.prov ? '?' : '';
    setHTML(el, `<span>${escapeHtml(t('qz.rateL'))} ${d ? `${fmtNum(x.from)} → ` : ''}<b>${fmtNum(x.to)}${q}</b>${d ? ` <span class="qz-rate-d ${d > 0 ? 'is-up' : 'is-down'}">(${d > 0 ? '+' : '−'}${fmtNum(Math.abs(d))})</span>` : ''}</span>`
      + `<a class="ui-link" href="leaderboard.html">${escapeHtml(place ? t('qz.rateTop', { n: fmtNum(place) }) : t('pf.openTop'))} ${icon('arrow-right')}</a>`);
  }
  function quizRatedPlace() {   // my place, once the round's last answer is counted
    const r = state.quiz.round;
    if (!RATING_ON || !ACCOUNT.user || !r) return;
    Promise.all(r.sent || []).then(() => r.rate && sbWithin(loadSupabase().then(sb => sb.rpc('my_rank'))))
      .then(m => { if (m && m.data) r.place = m.data.place; if (state.quiz.round === r) renderQuizRated(); }).catch(() => {});
  }
  function renderQuizRating() {
    const box = $('#quizRating'), p = ACCOUNT.profile;
    if (!box) return;
    box.hidden = !(RATING_ON && ACCOUNT.user && p);
    if (box.hidden) return;
    $('#quizRatingNum').textContent = fmtNum(p.rating) + (p.rated_count < 20 ? '?' : '');
  }
  function quizRate(word, lang, chosen) {
    if (!RATING_ON || !ACCOUNT.user) return;
    const r = state.quiz.round;
    const sent = sbWithin(loadSupabase().then(sb => sb.rpc('submit_answer', { p_word_id: wordId(word), p_lang: lang, p_chosen: chosen }))).then(({ data, error }) => {
      if (error && !/unknown_word|cooldown/.test(error.message || '')) throw error;
      if (error || !data || !ACCOUNT.profile) return;
      ACCOUNT.profile.rating = data.rating;
      ACCOUNT.profile.rated_count = data.rated_count;
      r.rate = { from: r.rate ? r.rate.from : data.rating - (data.delta || 0), to: data.rating, prov: data.rated_count < 20 };
      renderQuizRating(); renderQuizRated();
      if (!data.rated || !data.delta) return;   // the same word within 24 h / the hourly cap: plain practice
      const d = $('#quizDelta');
      d.textContent = (data.delta > 0 ? '+' : '−') + fmtNum(Math.abs(data.delta));
      d.className = 'qz-delta ' + (data.delta > 0 ? 'is-up' : 'is-down');
      replay(d, 'is-flash');
    }).catch(() => { r.rateOff = true; const g = $('#quizRateGuest'); if (g && g.hidden) { g.textContent = t('qz.rateOff'); g.hidden = false; } });
    (r.sent = r.sent || []).push(sent);
  }
