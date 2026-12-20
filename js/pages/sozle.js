// game.html — Sózle. Loaded after core.js, whose names it uses (one shared scope, no build step; see the top of core.js).
'use strict';

  // ===== SÓZLE — the Karakalpak word game (Wordle-style, data from words.json) =====
  
  const SOZLE_ALLOWED = new Set('aábdefgǵhıijklmnńoópqrstuúvwxyz');
  const SOZLE_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'ı', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ń', 'ǵ'],
    ['enter', 'z', 'x', 'v', 'b', 'n', 'm', 'á', 'ó', 'ú', 'back'],
  ];

  let SOZLE_LIST = null; // [{key, w}] in the frozen order of SOZLE_ANSWERS
  let sozle = null;      // current game

  // THE ANSWER LIST IS FROZEN (v129, Musa: the first people already play, the word of the day
  // must never jump). Until v128 the list was rebuilt on every load from the five-letter words
  // of words.json and shuffled with a fixed seed, so ANY added or removed five-letter word
  // reshuffled every future day. These are those 357 words, in exactly the order v128 used
  // (puzzle #1 = the first word, 22.07.2026; it came from a mulberry32 shuffle, seed 20260722,
  // which is no longer needed). A word added to words.json later can be TYPED
  // as a guess (guesses are not checked against a list) but is never an answer. To add
  // answers one day, append them at the END: days before #358 stay the same.
  // DICTIONARY CLEANUP v132 (Musa): a word whose SPELLING was corrected is corrected here too
  // and keeps its day (tarak → taraq #221, paltó → palto #120). Alqan became Alaqan — six
  // letters, it cannot be an answer — so 'alqan' stays as it was and, like the 17 deleted
  // words, finds no entry: its day takes the next word (see sozleAnswerFor).
  // v133: Álsiz became Hálsiz (six letters) — 'álsiz' stays the same way.
  // v135: dúken → dúkan (#98) and parde → perde (#279) keep their days; Seniw became Iseniw (six letters) — 'seniw' stays the same way.
  const SOZLE_ANSWERS = (
    'qulaq ásten tekst qızıq aǵash qızıl alsaq urlaw qaqpa qońır kútiw súlgi jótel qurıw dáliz qoyan ' +
    'tegis erkin vanna dárya tuxım uqsas bilek kórpe júzıq qırıq durıs sawaq bazar tamır sábiz toǵız ' +
    'biliw súret jılqı pısıq ásker tatlı akula tsirk jabıq túlki sasıq sabaq búrge bóliw shkaf keyin ' +
    'divan tuqım buwın qońsı jeyiw model pútin gitar nusqa qatal qarǵa tútin gáyka hárip muzey ketiw ' +
    'temir shosh taksı qayıs qısqa kúliw badam jaqsı tufli jipek ókshe gúreń jeńiw burın qaǵaz arqan ' +
    'tozań qatıq bawır tuwrı tsifr murın moyın shege juwan erteń samal filtr ǵarrı shiye poezd jiraf ' +
    'qayıq dúkan hayal eshek ústel minez jiyen mekan júriw mıyıq kesiw satıw pirog segiz qalta árman ' +
    'limon tósek buzıw turıw qalas jáhán aqsha palto jıllı ashıw seziw qonaq túnde júziw keliw jalın ' +
    'boyaw seniw kamod xalat aspaz kóshe kitap qazan jılan semiz kedey kirpi qarjı beriw ertek jılǵa ' +
    'mápli gubka sıyır gúman balta bulaq palaw keste palız tenge qosıq gúmis tolıq oylaw tereń álsiz ' +
    'geziw teńiz aldaw bolǵa saray yarım úńgir kóriw truba jılwı jemis jaman awqat banan dáwir piyaz ' +
    'alpıs karta apayı eshki mánti payda múshe aqlıq tólew sanaw ekran balıq kómir izlew rayon keshe ' +
    'ishek qutan qayǵı rámká jaziw sulıw zárúr tuman lampa taban báhár toqay jaqın músin toǵay saqal ' +
    'tigiw qıyın tosap sızıw úlken tumba hápte kedei uqlıw súyek boran tutıw taraq túrme qawın altın ' +
    'ashıq yubka saxna orbit máyek bilim parta rásim kúyew beket pikir waqıt jasıl dawıl polka kelin ' +
    'oshaq áwmet zebra biyik arzan jelim polat ushıw bilet júrek jeńil qalam sorpa súdyá kamin boǵaz ' +
    'tırna nawda gilem túyme sebet súyiw orman ziyan gońsı sirop pıste kishi soraw sopin tiyiw juwap ' +
    'gúzar sabın júzim tabıs aspan krant perde uslaw alqan tabaq lazer jabıw sayız qálem papka sińli ' +
    'qıyar jasaw mákke shash qobız ishiw qońız jazıw teńge baxıt bursh dutar álpis suwıq sınıf ayran ' +
    'áwlad sapar ańsat nomer asman mayka jaǵis jaqtı radio beton juwıw islew barıw tiyın qımız jigit ' +
    'qubbi qattı qızba doska minut dámli tawıq dawıs terek házir basqa paxta emlew oynaw bólme kúrek ' +
    'somka kópir náwpe jılaw qulaw albom xalıq qasıq teatr jeyde zavod tabıw artıw somsa qagaz tatıw ' +
    'salát qalıń búgin sırǵa qarın'
  ).split(' ');
  function buildSozleList() {
    const byKey = new Map();   // the first entry of each spelling, as v128 picked it
    WORDS.forEach(w => { const key = String(w.kk || '').trim().toLowerCase(); if (!byKey.has(key)) byKey.set(key, w); });
    // a word deleted from words.json keeps its place (w = null); that day takes the next word
    SOZLE_LIST = SOZLE_ANSWERS.map(key => ({ key, w: byKey.get(key) || null }));
  }
  function sozleAnswerFor(num) {
    const n = SOZLE_LIST.length;
    for (let k = 0; k < n; k++) { const e = SOZLE_LIST[(((num - 1 + k) % n) + n) % n]; if (e.w) return e; }
    return SOZLE_LIST[0];
  }
  function saveSozleStats(s) { saveSozleStatsRaw(s); try { cloudTouch(); } catch (e) {} }   // + the account's cloud copy (v137)

  // Classic Wordle evaluation: two passes so repeated letters colour correctly
  function sozleEval(guess, answer) {
    const res = new Array(5).fill('absent');
    const left = {};
    for (let i = 0; i < 5; i++) {
      if (guess[i] === answer[i]) res[i] = 'correct';
      else left[answer[i]] = (left[answer[i]] || 0) + 1;
    }
    for (let i = 0; i < 5; i++) {
      if (res[i] !== 'correct' && left[guess[i]]) { res[i] = 'present'; left[guess[i]]--; }
    }
    return res;
  }

  // what the next drawing of the board should animate: 'type' (the letter just typed lands)
  // or { row, win } (that guess turns over; on a win the tiles hop after it). One drawing only.
  let sozleAnim = null;
  const sozleSays = (ch, state) => `${ch}: ${t('sz.' + state)}`;   // "k: right spot" — for screen readers, the colours mean nothing there
  function sozleRenderBoard() {
    const board = $('#sozleBoard');
    const anim = MOTION_OK ? sozleAnim : null;
    sozleAnim = null;
    let html = '';
    for (let r = 0; r < 6; r++) {
      html += '<div class="sozle-row">';
      for (let c = 0; c < 5; c++) {
        let ch = '', cls = '';
        let style = '';
        if (r < sozle.guesses.length) {
          ch = sozle.guesses[r][c];
          style = ` role="img" aria-label="${escapeAttr(sozleSays(ch, sozle.evals[r][c]))}"`;
          cls = ' is-' + sozle.evals[r][c];
          if (anim && anim.row === r) { cls += anim.win ? ' flip-in win-hop' : ' flip-in'; style += ` style="--i:${c}"`; }
        } else if (r === sozle.guesses.length && !sozle.done) {
          ch = sozle.cur[c] || '';
          if (ch) cls = ' is-filled';
          if (ch && anim === 'type' && c === sozle.cur.length - 1) cls += ' just-typed';
        }
        html += `<div class="sozle-tile${cls}"${style}>${cls.includes(' is-correct') || cls.includes(' is-present') || cls.includes(' is-absent') ? escapeHtml(ch) : klHtml(ch)}</div>`;
      }
      html += '</div>';
    }
    board.innerHTML = html;
  }

  function sozleRenderKeys() {
    const status = {}; // letter → best status
    const rank = { absent: 1, present: 2, correct: 3 };
    sozle.guesses.forEach((g, gi) => {
      for (let i = 0; i < 5; i++) {
        const s = sozle.evals[gi][i];
        if (!status[g[i]] || rank[s] > rank[status[g[i]]]) status[g[i]] = s;
      }
    });
    $('#sozleKeys').innerHTML = SOZLE_ROWS.map(row =>
      '<div class="sozle-key-row">' + row.map(k => {
        if (k === 'enter') return `<button class="sozle-key sozle-key-wide" data-key="enter">${escapeHtml(t('sozle.enter'))}</button>`;
        if (k === 'back') return `<button class="sozle-key sozle-key-wide" data-key="back" aria-label="${escapeAttr(t('a11y.backspace'))}">${icon('backspace')}</button>`;
        const s = status[k] ? ' is-' + status[k] : '';
        return `<button class="sozle-key${s}" data-key="${k}"${s ? ` aria-label="${escapeAttr(sozleSays(k, status[k]))}"` : ''}>${s ? k : klHtml(k)}</button>`;
      }).join('') + '</div>'
    ).join('');
  }

  function sozleRenderStats() {
    const s = loadSozleStats();
    const winPct = s.played ? Math.round((s.won / s.played) * 100) : 0;
    // A streak is alive only if the last win was today's or yesterday's puzzle —
    // otherwise show 0 instead of a number from weeks ago
    const streak = s.lastWonNum >= sozleDayNum() - 1 ? s.streak : 0;
    // the stat trio (redesign D5): number over a small label; the streak number carnelian when alive
    $('#sozleStats').innerHTML = `
      <span class="sz-stat"><b>${fmtNum(s.played)}</b><small>${escapeHtml(t('sz.played'))}</small></span>
      <span class="sz-stat"><b>${winPct}%</b><small>${escapeHtml(t('sz.won'))}</small></span>
      <span class="sz-stat${streak ? ' is-lit' : ''}"><b>${icon('flame')}${fmtNum(streak)}</b><small>${escapeHtml(t('sz.streak'))}</small></span>`;
  }

  function sozleMsg(text, sticky) {
    const el = $('#sozleMsg');   // a smoked-glass toast over the board (takes no height of its own)
    el.textContent = text;
    el.classList.toggle('is-on', !!text);
    if (text) replay(el, 'msg-in');
    clearTimeout(sozleMsg._t);
    if (!sticky && text) sozleMsg._t = setTimeout(() => { el.textContent = ''; el.classList.remove('is-on'); }, 2200);
  }

  function sozleShareText() {
    const n = sozle.mode === 'daily' ? `#${sozle.num}` : t('sozle.sharePractice');
    const score = sozle.win ? sozle.guesses.length : 'X';
    const hint = sozle.hintUsed ? ' 💡' : '';
    const grid = sozle.evals.map(row =>
      row.map(s => s === 'correct' ? '🟩' : s === 'present' ? '🟨' : '⬛').join('')
    ).join('\n');
    return `Sózle ${n} ${score}/6${hint}\n${grid}\nhttps://qaraqalpaq.vercel.app/game.html`;
  }

  // the end panel (redesign D5): win / lose, the word with its meaning (learning value first), practise
  // it in flashcards, the share text (emoji kept), the countdown to the next daily word
  function sozleEndPanel() {
    const w = sozle.entry.w, n = sozle.guesses.length, [[m1, l1], [m2, l2]] = meanings(w), daily = sozle.mode === 'daily';
    $('#sozlePanel').innerHTML = `
      <div class="sz-end-top"><span class="sz-end-badge is-${sozle.win ? 'win' : 'lose'}" aria-hidden="true">${icon(sozle.win ? 'check' : 'x')}</span>
        <div><p class="sz-end-h">${escapeHtml(sozle.win ? t('sozle.cheer' + n) : t('sz.lost'))}</p><p class="sz-end-sub">${escapeHtml(sozle.win ? t('sz.solved', { n: fmtNum(n) }) : t('sozle.wordWas'))}</p></div></div>
      <div class="sz-end-word"><span class="sz-end-kk" lang="kaa">${klHtml(w.kk)}</span><span class="ui-chip">${escapeHtml(catLabel(w.category))}</span></div>
      <p class="sz-end-mean" lang="${l1}">${escapeHtml(m1)}</p><p class="sz-end-mean2" lang="${l2}">${escapeHtml(m2)}</p>
      <div class="sz-end-act">
        <button type="button" class="ui-btn ui-btn--primary ui-btn--sm fx-press" data-sz-another>${icon('arrow-right')} ${escapeHtml(t('sz.another'))}</button>
        <a class="ui-btn ui-btn--ghost ui-btn--sm fx-press" href="flashcards.html?cat=${encodeURIComponent(w.category)}&w=${encodeURIComponent(w.kk)}">${icon('school')} ${escapeHtml(t('sz.flash'))}</a>
        <a class="ui-btn ui-btn--ghost ui-btn--sm fx-press" href="dictionary.html?q=${encodeURIComponent(w.kk)}">${escapeHtml(t('tr.find'))}</a>
      </div>
      <div class="sz-end-share">
        <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" id="sozleCopy">${escapeHtml(t('sozle.copy'))}</button>
        <a class="ui-btn ui-btn--ghost ui-btn--sm fx-press" id="sozleTg" target="_blank" rel="noopener"
           href="https://t.me/share/url?url=${encodeURIComponent('https://qaraqalpaq.vercel.app/game.html')}&text=${encodeURIComponent(sozleShareText())}">${escapeHtml(t('sozle.tg'))}</a>
      </div>
      ${daily ? `<p class="sz-next">${icon('clock')} ${escapeHtml(t('sz.next'))} <b id="sozleCountdown"></b></p>` : ''}`;
    $('#sozlePanel').hidden = false;
    $('#sozleFree').hidden = false;
    $('#sozleHint').hidden = true;
    const copyBtn = $('#sozleCopy');
    copyBtn.addEventListener('click', () => {
      const done = () => { copyBtn.innerHTML = `${escapeHtml(t('sozle.copied'))} ${icon('check')}`; replay(copyBtn, 'pop'); setTimeout(() => { copyBtn.textContent = t('sozle.copy'); }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(sozleShareText()).then(done, done);
      else done();
    });
    sozleTodayLine();
  }

  // one line above the board once today's word is finished (NEXT_MESSAGE_15 §4): the result, the countdown,
  // and a way to play on
  function sozleTodayLine() {
    const el = $('#sozleToday');
    if (!el) return;
    const g = loadSozleStats().lastGame, done = !!g && g.num === sozleDayNum();
    el.hidden = !done;
    if (done) el.innerHTML = `${escapeHtml(g.win ? t('sz.todayWon', { n: fmtNum(g.guesses.length) }) : t('sz.todayLost'))}<span class="sz-today-cd"> · ${escapeHtml(t('sz.nextIn'))} <b data-sz-cd></b></span> · <button type="button" class="ui-link" data-sz-another>${escapeHtml(t('sz.another'))}</button>`;
    sozleCountdown();
  }
  // a new day (a background tab can skip any exact second): today's game starts, unless a practice game is on
  function sozleNewDay() {
    if (!sozle || sozleDayNum() === sozle.num) return false;
    if (sozle.mode === 'daily' || sozle.done) sozleStart('daily');
    else { const el = $('#sozleToday'); if (el) el.hidden = true; }
    return true;
  }
  // the next daily word comes at local midnight (sozleDayNum is the local date)
  function sozleCountdown() {
    clearInterval(sozleCountdown._t);
    const tick = () => {
      if (sozleNewDay()) return;
      const els = $$('#sozleCountdown, [data-sz-cd]');
      if (!els.length) { clearInterval(sozleCountdown._t); return; }
      const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const sec = Math.max(0, Math.round((next - now) / 1000));
      const pad = v => String(v).padStart(2, '0');
      els.forEach(el => { el.textContent = `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`; });
    };
    tick();
    sozleCountdown._t = setInterval(tick, 1000);
  }

  // a language switch on the Sózle page: the stats, the keys, the "· practice" label, an open
  // hint and the end panel are drawn again (and the board: its tiles' names are words)
  PROGRESS_REDRAW.push(() => { if (typeof sozle !== 'undefined' && sozle && $('#sozleBoard')) sozleRenderStats(); });
  LANG_REDRAW.push(() => {
    if (typeof sozle === 'undefined' || !sozle || !$('#sozleBoard')) return;
    sozleRenderBoard();
    sozleRenderKeys();
    sozleRenderStats();
    sozleRenderNum();
    if (sozle.hintUsed && !$('#sozleHintText').hidden) sozleShowHint();
    if (sozle.done && $('#sozlePanel') && !$('#sozlePanel').hidden) sozleEndPanel();
    else sozleTodayLine();
  });

  function sozleFinish(win) {
    sozle.done = true;
    sozle.win = win;
    sozle.doneAt = Date.now();
    feedbackMoment(FEEDBACK.afterGameMs);   // after a pause: read the answer and share the result first
    usageAdd('sozle');   // daily and practice games alike (usage stats, v137)
    if (sozle.mode === 'daily') {
      const s = loadSozleStats();
      s.current = null; // no longer in progress
      if (s.lastPlayedNum !== sozle.num) {
        s.played++;
        s.lastPlayedNum = sozle.num;
        if (win) {
          s.won++;
          s.dist[sozle.guesses.length - 1]++;
          s.streak = s.lastWonNum === sozle.num - 1 ? s.streak + 1 : 1;
          s.maxStreak = Math.max(s.maxStreak, s.streak);
          s.lastWonNum = sozle.num;
        } else {
          s.streak = 0;
        }
        s.lastGame = { num: sozle.num, guesses: sozle.guesses, evals: sozle.evals, win, hintUsed: sozle.hintUsed };
      }
      saveSozleStats(s);
      recordPractice(); // counts toward the site-wide day streak too
    }
    sozleRenderStats();
    sozleEndPanel();
    replay($('#sozlePanel'), 'panel-in'); // only for a game finished now — not for a board restored on load
  }

  function sozleSubmit() {
    if (sozle.done) return;
    if (sozle.cur.length < 5) {
      sozleMsg(t('sozle.short'));
      replay($$('#sozleBoard .sozle-row')[sozle.guesses.length], 'shake'); // the row itself says "not yet"
      return;
    }
    const guess = sozle.cur;
    const ev = sozleEval(guess, sozle.answer);
    sozle.guesses.push(guess);
    sozle.evals.push(ev);
    sozle.cur = '';
    sozleAnim = { row: sozle.guesses.length - 1, win: guess === sozle.answer };
    sozleRenderBoard();
    sozleRenderKeys();
    $('#sozleSay').textContent = `${sozle.guesses.length}. ${ev.map((s, i) => sozleSays(guess[i], s)).join(', ')}`;
    if (guess === sozle.answer) { sozleFinish(true); return; }
    if (sozle.guesses.length >= 6) { sozleFinish(false); return; }
    sozleSaveCurrent();
  }

  // Today's unfinished game is saved after every guess, so a reload or a closed tab
  // brings the board back — instead of handing out six fresh tries at the same word.
  // Practice games are not saved.
  function sozleSaveCurrent() {
    if (!sozle || sozle.mode !== 'daily' || sozle.done) return;
    const s = loadSozleStats();
    s.current = { num: sozle.num, answer: sozle.answer, guesses: sozle.guesses, hintUsed: sozle.hintUsed };
    saveSozleStats(s);
  }

  function sozleShowHint() {
    const w = sozle.entry.w;
    const el = $('#sozleHintText');
    el.innerHTML = `${icon('bulb')} ${tHtml('sozle.means', { en: `<strong>${escapeHtml(w.en)}</strong>`, ru: escapeHtml(w.ru) })}`;
    el.hidden = false;
  }

  function sozleKey(k) {
    if (!sozle || sozle.done) return;
    if (k === 'enter') { sozleSubmit(); return; }
    if (k === 'back') { sozle.cur = sozle.cur.slice(0, -1); sozleRenderBoard(); return; }
    if (sozle.cur.length >= 5 || !SOZLE_ALLOWED.has(k)) return;
    sozle.cur += k;
    sozleAnim = 'type';
    sozleRenderBoard();
  }

  // á ǵ ı ń ó ú have no key on a physical keyboard: type the plain letter, then '.
  // Pressing ' again turns it back.
  const SOZLE_ACCENT = { a: 'á', g: 'ǵ', i: 'ı', n: 'ń', o: 'ó', u: 'ú', 'á': 'a', 'ǵ': 'g', 'ı': 'i', 'ń': 'n', 'ó': 'o', 'ú': 'u' };
  function sozleAccent() {
    if (!sozle || sozle.done || !sozle.cur) return;
    const swap = SOZLE_ACCENT[sozle.cur.slice(-1)];
    if (!swap) return;
    sozle.cur = sozle.cur.slice(0, -1) + swap;
    sozleAnim = 'type';
    sozleRenderBoard();
  }

  // "Sózle #123" for today's word, "Sózle · practice" for a random one
  function sozleRenderNum() {
    $('#sozleNum').textContent = sozle.mode === 'daily' ? ` #${sozle.num}` : ' · ' + t('sozle.practice');
  }

  function sozleStart(mode) {
    const num = sozleDayNum();
    const entry = mode === 'daily'
      ? sozleAnswerFor(num)
      : (list => list[Math.floor(Math.random() * list.length)])(SOZLE_LIST.filter(e => e.w));
    sozle = { mode, num, entry, answer: entry.key, guesses: [], evals: [], cur: '', done: false, win: false, hintUsed: false };
    sozleRenderNum();
    $('#sozlePanel').hidden = true;
    $('#sozleHint').hidden = false;
    $('#sozleHintText').hidden = true;
    $('#sozleFree').hidden = true;
    sozleMsg('');

    // Already finished today's puzzle → restore the finished board (no replaying for stats)
    if (mode === 'daily') {
      const s = loadSozleStats();
      if (s.lastGame && s.lastGame.num === num) {
        sozle.guesses = s.lastGame.guesses;
        sozle.evals = s.lastGame.evals;
        sozle.done = true;
        sozle.win = s.lastGame.win;
        sozle.hintUsed = !!s.lastGame.hintUsed;
        sozleRenderBoard();
        sozleRenderKeys();
        sozleRenderStats();
        sozleEndPanel();
        return;
      }
      // Started today's puzzle earlier and left → put the guesses back.
      // Same day AND same answer only (the pool can change between deploys);
      // colours are recomputed from the answer, never read from storage.
      const c = s.current;
      if (c && c.num === num && c.answer === entry.key && Array.isArray(c.guesses)) {
        const valid = c.guesses
          .filter(g => typeof g === 'string' && g.length === 5 && [...g].every(ch => SOZLE_ALLOWED.has(ch)))
          .slice(0, 5);
        if (!valid.includes(entry.key)) {
          sozle.guesses = valid;
          sozle.evals = valid.map(g => sozleEval(g, entry.key));
        }
        sozle.hintUsed = !!c.hintUsed;
        if (sozle.hintUsed) sozleShowHint();
      }
    }
    sozleRenderBoard();
    sozleRenderKeys();
    sozleRenderStats();
    sozleTodayLine();
  }

  function initSozle() {
    buildSozleList();
    if (!SOZLE_LIST.length) return;
    sozleStart('daily');

    $('#sozleKeys').addEventListener('click', e => {
      const btn = e.target.closest('.sozle-key');
      if (btn) sozleKey(btn.dataset.key);
    });
    // A mouse or touch press must not leave keyboard focus on an on-screen key:
    // otherwise the next physical Enter or Space "presses" that key a second time
    // (click ú, type the rest, hit Enter with 4 letters → a stray second ú).
    $('#sozleKeys').addEventListener('mousedown', e => {
      if (e.target.closest('.sozle-key')) e.preventDefault();
    });

    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target && /^(input|textarea|select)$/i.test(e.target.tagName)) return; // don't steal typing from forms
      if (e.target && e.target.closest && e.target.closest('#navHelp, #tourCard, #tourAsk, #footerGuide, #uiLang, #tabBar, #streakBadge, #streakPop, #authBtn, #authModal, #profilePop')) return; // the guide, the EN / RU switch, the streak or the account, not the game
      if (e.key === 'Enter') {
        // Enter always submits the guess — it never "presses" a focused on-screen key
        if (e.target && e.target.closest && e.target.closest('.sozle-key')) e.preventDefault();
        sozleKey('enter');
        return;
      }
      if (e.key === 'Backspace') { sozleKey('back'); return; }
      // 1. The key already is a letter of the alphabet (Latin layouts, Turkish ı…)
      const k = e.key.length === 1 ? e.key.toLowerCase() : '';
      if (SOZLE_ALLOWED.has(k)) { sozleKey(k); return; }
      // 2. Apostrophe (or the ` key): turn the last letter into its Karakalpak
      //    variant — a' → á, g' → ǵ, i' → ı, n' → ń, o' → ó, u' → ú
      if (e.code === 'Quote' || e.code === 'Backquote' || (k && "'`’ʼ´".includes(k))) {
        e.preventDefault(); // Firefox opens quick-find on '
        sozleAccent();
        return;
      }
      // 3. A letter of another script (Russian layout: the Q key sends "й"): go by the
      //    key's POSITION, so typing works without switching the keyboard to English
      const pos = /^Key([A-Z])$/.exec(e.code || '');
      if (pos && k && /\p{L}/u.test(k) && SOZLE_ALLOWED.has(pos[1].toLowerCase())) sozleKey(pos[1].toLowerCase());
    });

    $('#sozleHint').addEventListener('click', () => {
      sozle.hintUsed = true;
      sozleShowHint();
      sozleSaveCurrent();
    });

    $('#sozleFree').addEventListener('click', () => sozleStart('free'));
    document.addEventListener('click', e => {   // "Play another word" (end panel, today line): a practice game on a clean board
      if (!e.target.closest('[data-sz-another]')) return;
      sozleStart('free');
      if (scrollY > 0) scrollTo({ top: 0, behavior: MOTION_OK ? 'smooth' : 'instant' });
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sozleNewDay(); });
  }
