// index.html — the Home page. Loaded after core.js, whose names it uses (one shared scope, no build step; see the top of core.js).
'use strict';

  // ===== HOME (redesign 2026-12-01): index.html =====
  // Order of the page (NEXT_MESSAGE_17, 9 sections → 6): hero (headline, buttons, the six letters | word of the
  // day) → translator → today (greeting, streak, plan; a first visit: the first steps are the plan) → continue
  // learning → practice → pick a topic, then About. Everything shown is real: the visitor's own progress
  // (PROGRESS, Sózle stats), words.json, phrases.json — no invented numbers. A first-time visitor
  // sees invitations instead of zeros. Redrawn on a language switch and after a cloud sync
  // (applyBundle runs LANG_REDRAW).
  
  const arrowGo = () => `<span class="ui-go" aria-hidden="true">${icon('arrow-right', 'ui-arrow')}</span>`;
  // a CTA button (css/ui.css 5b, the same markup as the hero's two buttons in index.html)
  const CTA_FX = '<span class="cta-fx" aria-hidden="true"><i class="cta-wash"></i><i class="cta-sweep"></i></span><span class="cta-ring" aria-hidden="true"><i class="cta-comet"></i></span>';
  const ctaHtml = (kind, href, label, ico) => `<a class="ui-btn ui-btn--${kind} fx-press fx-cta" href="${escapeAttr(href)}">${CTA_FX}<span class="cta-pair">${icon(ico, 'cta-ico')}<span class="cta-l">${escapeHtml(label)}</span></span></a>`;
  const lineTile = name => `<span class="ui-tile is-line" aria-hidden="true">${icon(name)}</span>`;   // a small line icon (Today's tasks, Practice)
  const SZ_TILE = '<span class="ui-tile td-sz" aria-hidden="true"><span class="sz-word"><i class="g">S</i><i class="y">Ó</i></span></span>';
  // the same pick as renderWordOfDay(): the day of the year → a position in words.json
  function wotdFor(offset) {
    const d = new Date(Date.now() + offset * 86400000);
    return WORDS[Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000) % WORDS.length];
  }
  let homeWotdPick = history.state && history.state.wotdDay === todayStr() ? history.state.wotd : 0;   // the day picked before Back / a reload

  function renderHomeKeys() {
    const box = $('#homeKeys');
    if (!box) return;
    box.innerHTML = `<span class="ui-kicker">${escapeHtml(t('h.letters'))}</span>
      <div class="h-keyrow">${HOME_LETTERS.map(l => `<button type="button" class="ui-key fx-press" data-key="${l}" lang="kaa" aria-label="${escapeAttr(t('h.lettersAria', { l }))}"><span class="chrome-t">${l}</span></button>`).join('')}</div>`;
  }

  function renderHomeWotd() {
    const box = $('#homeWotd');
    if (!box || !WORDS.length) return;
    const w = wotdFor(homeWotdPick), [[m1, l1], [m2, l2]] = meanings(w), pos = posOf(w.category);
    const dow = (new Date().getDay() + 6) % 7, wd = t('streak.wd').split(',');
    let days = '';
    for (let i = 0; i < 7; i++) {
      const off = i - dow, past = off <= 0, dw = past ? wotdFor(off) : null;
      const circle = `<span class="ui-day${off === 0 ? ' is-today' : ''}${off === homeWotdPick ? ' is-on' : ''}${past ? '' : ' is-future'}">${past ? klHtml(upKaa(dw.kk.charAt(0))) : ''}</span>`;
      days += `<li>${past ? `<button type="button" class="ui-hit fx-press" data-off="${off}" aria-label="${escapeAttr(dw.kk)}" aria-pressed="${off === homeWotdPick}">${circle}</button>` : `<span class="ui-hit" aria-hidden="true">${circle}</span>`}<span>${escapeHtml(wd[i] || '')}</span></li>`;
    }
    const date = new Date(Date.now() + homeWotdPick * 86400000).toLocaleDateString(LANG === 'ru' ? 'ru-RU' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    box.innerHTML = `<span class="h-blob" aria-hidden="true"></span>
      <div class="ui-card ui-card--glass fx-card">${FX_LAYERS}
        <div class="h-wotd-top"><span class="ui-kicker">${escapeHtml(t('h.wotd'))}</span><span class="h-date">${escapeHtml(date)}</span></div>
        <p class="h-word" lang="kaa">${klHtml(w.kk)}</p>
        <div class="h-chips">${pos ? `<span class="ui-chip ui-chip--outline">${escapeHtml(t('h.pos.' + pos))}</span>` : ''}<span class="ui-chip">${escapeHtml(catLabel(w.category))}</span></div>
        <p class="h-mean" lang="${l1}">${escapeHtml(m1)}</p><p class="h-mean2" lang="${l2}">${escapeHtml(m2)}</p>
        <div class="h-actions">${ctaHtml('primary ui-btn--sm', flashHref(w.category) + '&w=' + encodeURIComponent(w.kk), t('h.learnIt'), 'arrow-right')}${ctaHtml('ghost ui-btn--sm', dictHref(w), t('h.inDict'), 'book-open')}</div>
        <div class="h-week"><ol aria-label="${escapeAttr(t('h.weekWords'))}">${days}</ol></div>
      </div>
      ${obj3d('bookmark', 'h-wotd-obj', true)}`;
  }

  const jewelOf = k => catJewel(k);
  const flashHref = cat => 'flashcards.html?cat=' + encodeURIComponent(cat);

  // ---- TODAY (Part 3): the streak + today's plan + the week row, right after the translator ----
  // The daily goal is asked once, inline, in this card (never a pop-up); "Change" opens the same
  // three choices again. Tasks link to: flashcards on the current topic · a quiz round on the
  // recent mistakes (or on that topic) · today's Sózle.
  let todayPicking = false;
  // the greeting: phrases.json only (its own translation under it); no such phrase = "Sálem!"
  function homeGreeting() {
    const h = new Date().getHours(), want = h >= 5 && h < 12 ? 'Qayırlı tań!' : h >= 12 && h < 18 ? 'Qayırlı kún!' : 'Qayırlı kesh!';
    const p = PHRASES.find(x => x.kk === want) || PHRASES.find(x => x.kk === 'Sálem!') || { kk: 'Sálem!', en: 'Hi!', ru: 'Привет!' };
    const name = accName();
    return { kk: name ? `${p.kk.replace(/!$/, '')}, ${name}!` : p.kk, tr: LANG === 'ru' ? p.ru : p.en };
  }
  function renderHomeToday() {
    const box = $('#homeToday');
    if (!box || !WORDS.length) return;
    const streak = currentStreak(), lit = streakDoneToday();
    const st = planStatus(), { rec } = homeTopics();
    const total = totalWordsLearned(), played = loadSozleStats().played || 0, quizzed = !!(PROGRESS.quizBestRound && PROGRESS.quizBestRound.score);
    const pDays = PROGRESS.practiceDays || [], isNew = !total && !pDays.length && !played && !quizzed;   // nothing done yet: the first steps are the plan
    const goalSet = !!PROGRESS.goal, picking = !isNew && (!goalSet || todayPicking);
    const mistakes = recentMistakes().length, quizT = st.tasks[1];
    // the quiz task says what earns (or earned) its tick; mistakes made today stay in sight under a done quiz round
    const redo = mistakes > 0 && (quizT.review || quizT.done);
    const open = quizT.done ? null : savedRound(), goOn = open && open.review === quizT.review;   // the round it asks for is half done
    const quizSub = goOn ? savedRoundText(open) : redo ? plural(mistakes, 'td.t2rP').replace('{n}', fmtNum(mistakes)) : quizT.review ? t('pf.noMistakes') : t('td.topic', { cat: catLabel(rec) });
    const wordsW = n => plural(n, 'h.words');
    // rest day: this week's one is used (written down or pending) → say so; else the rule
    const wk = weekStates(), restUsed = wk.some(d => d.st === 'rest');
    const task = (x, ic, title, sub, href) => `<li><a class="td-task${x.done ? ' is-done' : x.have ? ' is-going' : ''} fx-press" href="${href}">
        ${ic}<span class="td-task-t"><b>${escapeHtml(title)}</b>${sub ? `<small>${escapeHtml(sub)}</small>` : ''}</span>
        <em>${x.done ? `${icon('check')}<span>${escapeHtml(t('td.done'))}</span>` : `${fmtNum(x.have)} / ${fmtNum(x.need)}`}</em></a></li>`;
    const [tLearn, tQuiz, tSoz] = st.tasks;
    const first = (need, ic, title, href) => task({ have: 0, need }, ic, title, '', href);
    const tasks = isNew ? `<ol class="td-tasks">
      ${first(10, lineTile('copy-s'), t('h.s1'), 'flashcards.html')}${first(1, lineTile('bulb'), t('h.s3'), 'quiz.html')}${first(1, SZ_TILE, t('h.s4'), 'game.html')}${first(3, lineTile('flame'), t('h.s2'), 'flashcards.html')}
    </ol>` : `<ol class="td-tasks">
      ${task(tLearn, lineTile('copy-s'), plural(st.goal, 'td.t1').replace('{n}', fmtNum(st.goal)), t('td.topic', { cat: catLabel(rec) }), flashHref(rec))}
      ${task(tQuiz, lineTile('bulb'), t(tQuiz.review ? 'td.t2r' : 'td.t2q'), quizSub, goOn ? 'quiz.html' : redo ? 'quiz.html?review=1' : 'quiz.html?cat=' + encodeURIComponent(rec))}
      ${task(tSoz, SZ_TILE, t('td.t3'), t('td.t3P'), 'game.html')}
    </ol>`;
    const picker = `<div class="td-pick" role="group" aria-labelledby="tdPickH">
      <b id="tdPickH">${escapeHtml(t('td.pickH'))}</b><p>${escapeHtml(t('td.pickP'))}</p>
      <div class="td-pick-row">${Object.entries(PLAN_GOALS).map(([k, n]) => `<button type="button" class="td-goal fx-press" data-goal="${n}" aria-pressed="${st.goal === n && goalSet}"><b>${escapeHtml(t('td.g.' + k))}</b><span>${escapeHtml(t('td.gN', { n: fmtNum(n), words: wordsW(n) }))}</span></button>`).join('')}</div>
    </div>`;
    const ringC = 2 * Math.PI * 52, hi = homeGreeting(), nTasks = isNew ? 4 : st.tasks.length;
    const month = todayStr().slice(0, 7), mDays = pDays.filter(d => d.startsWith(month)).length;
    setHTML(box, `<div class="ui-head fx-rv"><div><h2 lang="kaa">${klHtml(hi.kk)}</h2><p>${escapeHtml(hi.tr)} ${escapeHtml(t('td.sub'))}</p></div>${!isNew && goalSet && !todayPicking ? `<button type="button" class="ui-link td-change" data-goal-change aria-label="${escapeAttr(t('td.goalAria'))}">${escapeHtml(t('td.goal', { n: fmtNum(st.goal), words: wordsW(st.goal) }))} · <u>${escapeHtml(t('td.change'))}</u></button>` : ''}</div>
      <div class="ui-card td-card${st.perfect ? ' is-perfect' : ''} fx-card fx-rv">${FX_LAYERS}
        <div class="td-left">
          <div class="td-streak">${obj3d('fire', 'td-fire' + (lit ? ' is-warm' : ''))}
            <div class="td-streak-t">${streak ? `<b class="td-num${lit ? ' is-lit' : ''}" data-to="${streak}">${fmtNum(streak)}</b><span class="td-num-l">${escapeHtml(plural(streak, 'h.streakN'))}</span>` : `<span class="td-start">${escapeHtml(t('h.streakStart'))}</span>`}
              <small>${escapeHtml(t('td.keep'))}</small></div></div>
          ${weekRowHtml('td-week')}
          <p class="td-rest"><b aria-hidden="true">zz</b><span>${escapeHtml(t(restUsed ? 'td.restUsed' : 'td.rest'))}</span></p>
        </div>
        <div class="td-right">
          ${picking ? picker : ''}
          <div class="td-plan">
            <div class="td-ring" role="img" aria-label="${escapeAttr(t('td.plan') + ': ' + t('td.ringOf', { a: st.done, b: nTasks }) + ' ' + t('td.ringL'))}">
              <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false"><circle class="td-ring-bg" cx="60" cy="60" r="52"/><circle class="td-ring-fg" cx="60" cy="60" r="52" stroke-dasharray="${ringC.toFixed(1)}" style="--off:${(ringC * (1 - st.frac)).toFixed(1)}" transform="rotate(-90 60 60)"/></svg>
              <span class="td-ring-in">${st.perfect ? icon('check') : `<b>${fmtNum(st.done)}<small>/${fmtNum(nTasks)}</small></b>`}<span>${escapeHtml(st.perfect ? t('td.done') : t('td.ringL'))}</span></span>
            </div>
            <div class="td-plan-t"><span class="ui-kicker">${escapeHtml(t(isNew ? 'h.steps' : 'td.plan'))}</span>
              ${st.perfect ? `<b class="td-perfect">${escapeHtml(t('td.perfect'))}</b><p>${escapeHtml(t('td.perfectP'))}</p>` : ''}
              ${tasks}</div>
          </div>
        </div>
      </div>
      ${isNew ? '' : `<p class="h-mine fx-rv"><span>${escapeHtml(t('h.mine', { n: fmtNum(total), words: plural(total, 'h.words'), d: fmtNum(mDays), days: plural(mDays, 'h.days') }))}</span><a class="ui-link" href="profile.html">${escapeHtml(t('pf.title'))} ${icon('arrow-right', 'ui-arrow')}</a></p>`}`);
  }

  function renderHome() {
    if (!$('#homeLearn') || !WORDS.length) return;
    renderHomeToday();
    const learned = PROGRESS.learned || {}, now = new Date();
    const wordsN = n => t('h.wordsN', { n: fmtNum(n), words: plural(n, 'h.words') });
    const { count, learnedIn, byCat, samples, rec } = homeTopics();

    // 1. continue learning: one lesson card; the phrase of the day is one line in it
    const nextW = (byCat[rec] || []).filter(w => !learned[wordId(w)]).slice(0, 3);
    const recN = count[rec] || 0, recLearned = learnedIn[rec] || 0;
    const sentences = PHRASES.filter(x => /\s/.test(x.kk.trim()));
    const dayN = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    const ph = sentences.length ? sentences[dayN % sentences.length] : null;
    setHTML($('#homeLearn'), `<div class="ui-head fx-rv"><h2>${escapeHtml(t('h.cont'))}</h2></div>
      <div class="ui-card h-lesson fx-card fx-rv">${FX_LAYERS}
        <div class="h-lesson-l">
          <div class="h-lesson-head">${uiTile(categoryIcon(rec), 52, jewelOf(rec))}<h3>${escapeHtml(catLabel(rec))}</h3></div>
          <div class="h-lesson-prog"><small>${escapeHtml(t('h.ofWords', { a: fmtNum(recLearned), b: fmtNum(recN) }))}</small><div class="ui-bar"><i style="--f:${recN ? recLearned / recN : 0}"></i></div></div>
          <a class="ui-btn ui-btn--primary fx-press" href="${flashHref(rec)}">${escapeHtml(t('h.go'))} ${icon('arrow-right', 'ui-arrow')}</a>
        </div>
        ${nextW.length ? `<div class="h-lesson-r"><span class="ui-kicker">${escapeHtml(t('h.nextWords'))}</span><ul class="h-next">${nextW.map(w => `<li><b lang="kaa">${klHtml(w.kk)}</b><span>${escapeHtml(meanings(w)[0][0])}</span></li>`).join('')}</ul></div>` : ''}
        ${ph ? `<p class="h-phrase"><span class="h-phrase-l">${escapeHtml(t('h.phrase'))}</span><b lang="kaa">${klHtml(ph.kk)}</b><span>${escapeHtml(LANG === 'ru' ? ph.ru : ph.en)}</span><button type="button" class="ui-link" data-try="${escapeAttr(ph.kk)}">${escapeHtml(t('h.tryIt'))}</button></p>` : ''}
      </div>`);

    // 2. practice — the four tools, small line icons
    const modes = [
      ['search', 'dictionary.html', t('nav.dictionary'), t('h.m.dictP', { n: fmtNum(WORDS.length), words: plural(WORDS.length, 'h.words') })],
      ['copy-s', 'flashcards.html', t('nav.flashcards'), t('h.m.flashP')],
      ['bulb', 'quiz.html', t('nav.quiz'), t('h.m.quizP')],
      [null, 'game.html', 'Sózle', t('h.m.sozleP')],
    ];
    setHTML($('#homeModes'), `<div class="ui-head fx-rv"><h2>${obj3d('copy')}${escapeHtml(t('h.practice'))}</h2></div>
      <div class="h-modes">${modes.map(([ic, href, name, p]) => `<a class="ui-card h-mode fx-card fx-press fx-rv" href="${href}">${FX_LAYERS}
        ${ic ? lineTile(ic) : SZ_TILE}<h3>${escapeHtml(name)}</h3><p>${escapeHtml(p)}</p></a>`).join('')}</div>`);

    // about: the three numbers, counted from the data
    setHTML($('#aboutNums'), [[WORDS.length, 'h.words'], [PHRASES.length, 'about.phrases'], [CATEGORIES.length, 'about.topics']].filter(([n]) => n)
      .map(([n, k]) => `<div><dd>${fmtNum(n)}</dd><dt>${escapeHtml(plural(n, k))}</dt></div>`).join(''));

    // 3. pick a topic — dark cards, each topic's icon tile in its own jewel tone; the
    //    recommended one is lit (border + glow + "Up next"), never filled
    setHTML($('#homeCats'), `<div class="ui-head fx-rv"><h2>${obj3d('notebook')}${escapeHtml(t('h.topics'))}</h2><a href="dictionary.html">${escapeHtml(t('h.allTopics', { n: fmtNum(CATEGORIES.length) }))} ${icon('arrow-right', 'ui-arrow')}</a></div>
      <div class="h-cats">${HOME_CATS.filter(([k]) => count[k]).map(([key, jewel]) => {
        const n = count[key], l = learnedIn[key] || 0, isRec = key === rec;
        return `<a class="ui-card h-cat${isRec ? ' is-rec' : ''} fx-card fx-press fx-rv" data-jewel="${jewel}" href="${flashHref(key)}">${FX_LAYERS}
          <div class="h-cat-top"><div>${isRec ? `<span class="h-next-k">${escapeHtml(t('h.upNext'))}</span>` : ''}<h3>${escapeHtml(catLabel(key))}</h3><span class="h-n">${escapeHtml(wordsN(n))}</span></div>${uiTile(categoryIcon(key), 56, jewel)}</div>
          <div class="h-samples" lang="kaa">${(samples[key] || []).map(w => `<span title="${escapeAttr(meanings(w)[0][0])}">${klHtml(w.kk)}</span>`).join('')}</div>
          <div class="h-cat-foot"><div class="h-prog"><small>${fmtNum(l)} / ${fmtNum(n)}<span class="lw"> ${escapeHtml(t('h.learnedLw'))}</span></small><div class="ui-bar"><i style="--f:${n ? l / n : 0}"></i></div></div>${arrowGo()}</div></a>`;
      }).join('')}</div>`);
    uiScan();
  }

  // the translator gets a letter / a phrase: app.js translates on "input"
  function homeTypeInto(text, replace) {
    const ta = $('#translatorInput');
    if (!ta) return;
    if (replace) ta.value = text;
    else {
      const a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? ta.value.length;
      ta.value = ta.value.slice(0, a) + text + ta.value.slice(b);
      ta.selectionStart = ta.selectionEnd = a + text.length;
    }
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    const r = $('#translator').getBoundingClientRect();
    if (replace || r.top > innerHeight - 120 || r.bottom < 80) $('#translator').scrollIntoView({ behavior: MOTION_OK ? 'smooth' : 'auto', block: 'center' });
  }

  function initHome() {
    renderHomeKeys();
    renderHomeWotd();
    LANG_REDRAW.push(renderHomeKeys, renderHomeWotd, renderHome);
    PROGRESS_REDRAW.push(renderHome);
    ACCOUNT_REDRAW.push(() => { renderHomeToday(); uiScan(); });   // the name in the greeting
    // the greeting and the phrase of the day need phrases.json: wait for it a moment, so the page is drawn once;
    // a hash (#about from the footer of another page) was too early for the browser, the sections were empty
    const first = () => { renderHome(); const at = /^#[\w-]+$/.test(location.hash) && $(location.hash); if (at) at.scrollIntoView({ behavior: 'instant' }); };
    Promise.race([phrasesReady, new Promise(done => setTimeout(done, 600))]).then(() => { first(); phrasesReady.then(renderHome); });
    // a day may have passed while the tab was in the background
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderHomeToday(); uiScan(); } });
    // keys: a mouse click keeps the caret in the translator
    document.addEventListener('mousedown', e => { if (e.target.closest('.ui-key[data-key]')) e.preventDefault(); });
    document.addEventListener('click', e => {
      const key = e.target.closest('.ui-key[data-key]');
      if (key) { homeTypeInto(key.dataset.key); return; }
      const tr = e.target.closest('[data-try]');
      if (tr) { homeTypeInto(tr.dataset.try, true); return; }
      // today's plan: pick / change the daily goal (saved in the progress → synced to the account)
      const goal = e.target.closest('.td-goal[data-goal]');
      if (goal) {
        PROGRESS.goal = +goal.dataset.goal;
        todayPicking = false;
        planCheck();
        saveProgress();
        renderHomeToday(); uiScan();
        const ch = $('#homeToday [data-goal-change]'); if (ch) ch.focus();
        return;
      }
      if (e.target.closest('[data-goal-change]')) {
        todayPicking = true;
        renderHomeToday(); uiScan();
        const b = $('#homeToday .td-goal[aria-pressed="true"]') || $('#homeToday .td-goal'); if (b) b.focus();
        return;
      }
      const day = e.target.closest('.ui-hit[data-off]');
      if (day) { homeWotdPick = +day.dataset.off; urlSet({}, { wotd: homeWotdPick, wotdDay: todayStr() }); renderHomeWotd(); const b = $(`.ui-hit[data-off="${homeWotdPick}"]`); if (b) b.focus(); }
    });
  }
