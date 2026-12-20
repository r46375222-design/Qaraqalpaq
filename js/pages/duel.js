// duel.html — duels (friends and the bot). Loaded after core.js, whose names it uses (one shared scope, no build step; see the top of core.js).
'use strict';

  // ===== DUEL (D3, NEXT_MESSAGE_9; duel.html + css/duel.css) =====
  // Rules = supabase/04_duel.sql: the same 10 words for both, 4 options, 15 s a word; the FIRST right
  // answer takes the word, a wrong answer is out of that word only, nobody when both miss or time
  // runs out; 2.5 s between words (the result strip shows ~900 ms); a 3 · 2 · 1 countdown first.
  // Screens: lobby (Quick match = a bot at once / Challenge a friend; guests type a nickname for a
  // friend; recent duels) → invite (link + Copy / Share, two avatars + a chrome VS, waiting) →
  // countdown → round (me | 4 / 10 + a draining time bar | them,
  // one segment per word, the word card + the quiz's answer tiles) → result (Win / Lose / Draw, the
  // two avatars on podium blocks, the winner wears the qalpaq, the 10 words and who took each,
  // Rematch, Back to Top). Edge states: they left (walkover), connection lost, invite expired,
  // link already used, already in a duel in another tab.
  // No "random opponent": the server has no matchmaking (NEXT_MESSAGE_22). A bot is always labelled (duTag / duSay).
  // DATA: "Quick match" = the adaptive BOT (guests too, no account; also ?dstate=). A friend duel
  // is REAL (04_duel.sql, live since 2026-12-11: DuelNet below — duel_create / duel_join / duel_state /
  // duel_answer + the "duel:<code>" Realtime ping); DUEL_MOCK = true turns friends back into the bot.
  // Test switch (for screenshots): ?dstate=lobby|invite|countdown|round|
  // result-win|result-lose|result-draw|left|offline|expired|used|othertab.
  const DUEL_MOCK = false;
  const DUEL_N = 10, DUEL_WORD_MS = 15000, DUEL_PAUSE_MS = 2500, DUEL_COUNT_MS = 600;
  // THE local duel record (NEXT_MESSAGE_11 §1): every count, empty state and list (lobby, profile)
  // comes from this one history, so they can never disagree. DUEL_BOT keeps only the bot's level.
  const DUEL_KEEP = 200;
  function duBotSave(b) { try { localStorage.setItem(DUEL_BOT, JSON.stringify(b)); } catch (e) {} }
  const du = { screen: 'lobby', match: null, timers: [], chan: null, busyElsewhere: false };

  function duClear() { du.timers.forEach(clearTimeout); du.timers = []; clearInterval(du.step); }
  function duLater(fn, ms) { du.timers.push(setTimeout(fn, ms)); }
  function duMe() {
    let nick = ''; try { nick = localStorage.getItem(DUEL_NICK) || ''; } catch (e) {}
    const name = accName() || nick || t('duel.you');
    return { name, id: 'u_' + name };
  }
  const duNickOk = s => /^[A-Za-zÁáǴǵÍıŃńÓóÚúА-Яа-яЁё0-9_ ]{2,20}$/.test((s || '').trim());   // = duel_nick_ok() in 04
  const duOpp = name => ({ name, id: 'u_' + name });
  // a bot plays under a person's name, so it says "bot" wherever the name stands: a tag (markup) or "Aruzhan (bot)" (sentences)
  const duTag = u => (u && u.bot ? ` <span class="du-bot-tag">${escapeHtml(t('duel.botTag'))}</span>` : '');
  const duSay = u => (u.bot ? `${u.name} (${t('duel.botTag')})` : u.name);
  function duRandomPerson(not) { const ps = LB_PEOPLE.filter(p => p[0] && p[0] !== not); return ps[Math.floor(Math.random() * ps.length)][0]; }

  function initDuelPage() {
    const q = new URLSearchParams(location.search);
    $('#duelPage').addEventListener('click', duClick);
    $('#duelPage').addEventListener('submit', e => e.preventDefault());
    document.addEventListener('keydown', duKeys);
    addEventListener('offline', () => duNet(true));
    addEventListener('online', () => duNet(false));
    LANG_REDRAW.push(() => duRender());
    ACCOUNT_REDRAW.push(() => { if (du.screen === 'lobby') duRender(); });
    duTabGuard();
    const pre = q.get('dstate');
    if (pre) { duPreview(pre); return; }
    const vs = q.get('vs'), code = q.get('d');
    if (code && !DUEL_MOCK) { duNetOpen(code); return; }
    if (q.get('bot')) { duStartBot(duOpp(q.get('bot').slice(0, 24))); return; }   // a bot rematch from the profile
    if (vs && DUEL_MOCK) { duStartBot(duOpp(vs.slice(0, 24))); return; }        // from the leaderboard's "Duel" pill
    if (code) { du.screen = 'join'; du.joinCode = code; duRender(); return; }
    du.screen = 'lobby'; duRender();
    if (vs || q.get('friend')) duWant('friend');   // Top's Duel pill / "Challenge a friend": a real invite
  }

  // one duel at a time per browser: a tab in a match answers "busy" to a new tab
  function duTabGuard() {
    if (!('BroadcastChannel' in window)) return;
    du.chan = new BroadcastChannel('qq-duel');
    du.chan.onmessage = e => {
      if (e.data === 'ping' && du.match && du.match.live) du.chan.postMessage('busy');
      if (e.data === 'busy') du.busyElsewhere = true;
      if (e.data === 'take' && du.match && du.match.live) { duClear(); du.match.live = false; du.screen = 'othertab'; duRender(); }
    };
    du.chan.postMessage('ping');
  }
  // the one small banner: "connection lost" (off = true) or a notice key (du.notice: the server said no)
  // never over the end of a duel: nothing reconnects there, and a late refused answer must not say so
  const duOver = () => /^(result|left|expired|used)$/.test(du.screen);
  function duNet(off) {
    const el = $('#duelNet');
    off = off && !duOver();
    el.hidden = !off && !du.notice;
    el.innerHTML = off ? `${icon('rotate-clockwise')}<b>${escapeHtml(t('duel.offlineH'))}</b> <span>${escapeHtml(t('duel.offlineP'))}</span>`
      : du.notice ? `${icon('rotate-clockwise')}<span>${escapeHtml(t(du.notice))}</span>` : '';
  }

  function duClick(e) {
    const a = e.target.closest('[data-du]');
    if (!a) return;
    const act = a.dataset.du;
    if (du.notice) { du.notice = ''; duNet(false); }
    if (act === 'nick-ok') {   // the nickname sheet: check, remember, go on with the flow that asked
      const inp = $('#duNick'), v = inp ? inp.value.trim() : '';
      if (!duNickOk(v)) { $('#duNickErr').hidden = false; inp.focus(); return; }
      try { localStorage.setItem(DUEL_NICK, v); } catch (er) {}
      duGo(du.nextAct); return;
    }
    if (act === 'friend' || act === 'bot') { duWant(act); return; }
    if (act === 'join' && !DUEL_MOCK) { duWant('join'); return; }
    if (act === 'start') { a.disabled = true; DuelNet.start(du.net.code).then(duSync).catch(duNetFail); return; }
    if (act === 'async') { duAsyncPlay(); return; }
    if (act === 'rematch' && !a.dataset.opp && du.match && du.match.mode === 'net') { a.disabled = true; duNetRematch(); return; }

    if (act === 'cancel' || act === 'lobby') { duNetStop(); duClear(); if (du.match) du.match.live = false; du.match = null; du.screen = 'lobby'; duRender(); history.replaceState(null, '', 'duel.html'); return; }
    if (act === 'play-bot') { duNetStop(); duClear(); duStartBot(duOpp(duRandomPerson(duMe().name))); return; }
    if (act === 'join') { duStartBot(duOpp(t('duel.friendName'))); return; }
    if (act === 'rematch' && a.dataset.opp && !a.hasAttribute('data-bot') && !DUEL_MOCK) { history.replaceState(null, '', 'duel.html?vs=' + encodeURIComponent(a.dataset.opp)); duWant('friend'); return; }
    if (act === 'rematch') { const o = a.dataset.opp ? duOpp(a.dataset.opp) : du.match && du.match.opp; duStartBot(o || duOpp(duRandomPerson(duMe().name))); return; }
    if (act === 'here') { if (du.chan) du.chan.postMessage('take'); du.busyElsewhere = false; du.screen = 'lobby'; duRender(); return; }
    if (act === 'copy') {
      const link = $('#duLink').value;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => { a.textContent = t('duel.copied'); }).catch(() => { $('#duLink').select(); });
      return;
    }
    if (act === 'share' && navigator.share) { navigator.share({ title: t('duel.h'), text: t('duel.shareText'), url: $('#duLink').value }).catch(() => {}); return; }
    if (act === 'exit' || act === 'exit-no') { du.leaving = act === 'exit'; $('#duLeave').innerHTML = duLeaveHtml(); $('#duLeave [data-du]').focus(); return; }
    if (act === 'finish-bot') { duFinishWithBot(); return; }
    if (act === 'exit-yes') { duNetStop(); duClear(); if (du.match) du.match.live = false; du.match = null; du.screen = 'lobby'; duRender(); history.replaceState(null, '', 'duel.html'); return; }
    if (act === 'opt') duAnswer('me', +a.dataset.i);
  }
  // guests type a nickname only when a real person will see it (friend / join), never for the bot
  function duWant(act) {
    let saved = ''; try { saved = localStorage.getItem(DUEL_NICK) || ''; } catch (er) {}
    if (act !== 'bot' && !ACCOUNT.user && !hasStoredSession() && !duNickOk(saved)) { du.nextAct = act; du.screen = 'nick'; duRender(); const f = $('#duNick'); if (f) f.focus(); return; }
    duGo(act);
  }
  function duGo(act, me = duMe()) {
    if (du.busyElsewhere) { du.screen = 'othertab'; duRender(); return; }
    if (act === 'join') { duNetJoin(); return; }
    if (act === 'friend' && !DUEL_MOCK) { duNetCreate(); return; }
    if (act === 'friend') { du.code = Math.random().toString(36).slice(2, 12); du.screen = 'invite'; duRender(); }
    if (act === 'bot') duStartBot(duOpp(duRandomPerson(me.name)));
  }
  function duKeys(e) {
    if (du.screen === 'nick' && e.key === 'Enter' && e.target && e.target.id === 'duNick') { e.preventDefault(); $('[data-du="nick-ok"]').click(); return; }
    if (du.screen !== 'round' || !du.match || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    const k = e.key.toLowerCase(), i = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (i >= 0) { e.preventDefault(); duAnswer('me', i); }
  }

  // ---- the match (the same flow for the bot and, later, the server) ----
  function duPickWords(lang) {
    const pool = WORDS.filter(w => w.kk.length <= 16 && !/[!?]/.test(w.kk)), out = [], seen = new Set();
    while (out.length < DUEL_N && seen.size < pool.length) {
      const w = pool[Math.floor(Math.random() * pool.length)];
      if (seen.has(w.kk)) continue;
      seen.add(w.kk);
      if (isGiveaway(w, lang)) continue;
      const right = w[lang], opts = new Set([right]);
      let guard = 0;
      while (opts.size < 4 && guard++ < 200) opts.add(pool[Math.floor(Math.random() * pool.length)][lang]);
      const list = shuffle([...opts]);
      out.push({ w, opts: list, right: list.indexOf(right) });
    }
    return out;
  }
  function duStartBot(opp) {
    duClear();
    opp.bot = true;
    const lang = quizLangPicked() || LANG;
    du.match = { mode: 'bot', live: true, me: duMe(), opp, lang, words: duPickWords(lang), n: 0, score: [0, 0], log: [], round: null, level: duBot().level };
    if (du.chan) du.chan.postMessage('busy');
    duCountdown(3);
  }
  function duCountdown(k) {
    du.screen = 'countdown'; du.count = k; duRender();
    if (k > 1) duLater(() => duCountdown(k - 1), DUEL_COUNT_MS);
    else duLater(duNextWord, DUEL_COUNT_MS);
  }
  function duNextWord() {
    const m = du.match;
    if (!m || !m.live) return;
    if (m.n >= DUEL_N) { duFinish(); return; }
    m.n++;
    m.round = { at: Date.now(), me: null, opp: null, closed: false, winner: null };
    du.screen = 'round'; duRender();
    // the bot at its level (DUEL_LEVELS); a harder (longer) word: slower and less accurate
    const word = m.words[m.n - 1], hard = Math.min(1, Math.max(0, (word.w.kk.length - 3) / 9)), [lo, hi, acc] = DUEL_LEVELS[m.level || 2];
    const delay = lo + (Math.random() * 0.65 + hard * 0.35) * (hi - lo), right = Math.random() < acc - hard * 0.12;
    duLater(() => duAnswer('opp', right ? word.right : (word.right + 1 + Math.floor(Math.random() * 3)) % 4), delay);
    duLater(() => duClose(null, 'time'), DUEL_WORD_MS);
  }
  function duAnswer(who, i) {
    if (du.match && du.match.mode === 'net') { if (who === 'me') duNetAnswer(i); return; }
    const m = du.match, r = m && m.round;
    if (!r || r.closed || r[who] !== null || du.screen !== 'round') return;
    const word = m.words[m.n - 1], ok = i === word.right;
    r[who] = { i, ok };
    if (who === 'me') recordPractice();   // an answer is practice; a duel only watched is not
    if (ok) { duClose(who); return; }
    // a wrong answer is out of this word only; both out → nobody
    if (who === 'me') duPaint({ meWrong: i });
    else duPaint({ oppMissed: true });
    if (r.me && r.opp) duClose(null, 'both');
  }
  function duClose(winner, why) {
    const m = du.match, r = m && m.round;
    if (!r || r.closed) return;
    duClear();
    r.closed = true; r.winner = winner;
    if (winner === 'me') m.score[0]++;
    if (winner === 'opp') m.score[1]++;
    m.log.push({ word: m.words[m.n - 1], winner, why });
    duPaint({ reveal: true, winner, why });
    duLater(duNextWord, DUEL_PAUSE_MS);
  }
  function duFinish() {
    const m = du.match;
    m.live = false;
    const [a, b] = m.score;
    if (m.mode === 'bot' && !m.cont) {   // the bot's level follows the learner: +1 after a win, −1 after a loss by 3 or more
      const bot = duBot();
      m.levelFrom = bot.level;
      if (a > b) bot.level = Math.min(5, bot.level + 1);
      else if (b - a >= 3) bot.level = Math.max(1, bot.level - 1);
      m.levelTo = bot.level;
      duBotSave(bot);
    }
    du.screen = 'result'; duKeep(m); duRender();
    feedbackMoment(2600);
  }
  // a played match: the words to review, the local history
  function duKeep(m) {
    // learning: every word I did not take (they took it, nobody did, or I missed) goes to "My mistakes"
    // and to quiz.html?review=duel
    const now = Date.now(), missed = m.log.filter(l => l.winner !== 'me' && l.word && l.word.w.category).map(l => wordId(l.word.w));
    const mk = PROGRESS.mistakes || (PROGRESS.mistakes = {});
    missed.forEach(id => { mk[id] = now; });
    m.missed = missed;
    try { localStorage.setItem(DUEL_REVIEW, JSON.stringify(missed)); } catch (e) {}
    saveProgress();
    if (m.cont) return;   // the rest of a duel they left, played with the bot: that duel is in the history already
    try {
      const h = JSON.parse(localStorage.getItem(DUEL_HIST) || '[]');
      h.unshift({ opp: m.opp.name, my: m.score[0], their: m.score[1], at: Date.now(), bot: m.mode === 'bot', code: m.code || undefined, walk: m.walk || undefined });
      localStorage.setItem(DUEL_HIST, JSON.stringify(h.slice(0, DUEL_KEEP)));
    } catch (e) {}
  }

  // ---- drawing ----
  const duAv = (u, size, cls) => avatarHTML({ name: u.name, id: u.id }, size, cls);
  function duRender() {
    const v = $('#duelView');
    if (!v) return;
    const s = du.screen;
    $('#duelPage').dataset.screen = s;
    document.documentElement.classList.toggle('du-game', s === 'countdown' || s === 'round');
    // the same screen drawn again (language, account) keeps still: same HTML = no DOM change, new HTML = no
    // entry animation (NEXT_MESSAGE_15 §3); the countdown and the rounds always draw anew
    const live = s === 'countdown' || s === 'round';
    if (!live) du.leaving = false;
    const moved = v.dataset.drawn && v.dataset.drawn !== s;
    v.classList.toggle('no-enter', !live && v.dataset.drawn === s);
    v.dataset.drawn = s;
    if (live) v.__html = null;
    const html = s === 'lobby' ? duLobbyHtml() : s === 'invite' ? duInviteHtml() : s === 'join' ? duJoinHtml() : s === 'nick' ? duNickHtml()
      : s === 'countdown' ? duCountHtml() : s === 'round' ? duRoundHtml() : s === 'result' ? duResultHtml() : s === 'left' ? duLeftHtml()
      : s.startsWith('net-') ? duNetPanelHtml(s) : duEdgeHtml(s);
    const h1 = s === 'lobby' || s === 'result' ? '' : `<h1 class="sr-only">${escapeHtml(t('duel.h'))}</h1>`;   // those two show their own
    if (live) v.innerHTML = h1 + html; else setHTML(v, h1 + html);
    if (moved) scrollTo({ top: 0, behavior: 'instant' });   // a new screen starts at its top (the result's heading was under the header)
    if (duOver()) duNet(false);
    if (s === 'round') duTimeBar();
    if (s === 'round') { const f = $('#duelView .qz-opt'); if (f && !du.leaving && document.activeElement && document.activeElement.closest('#duelView')) f.focus({ preventScroll: true }); }
  }

  function duLobbyHtml() {
    const me = duMe(), bot = duBot();
    const rec = duRecord(), hist = rec.recent;
    const lvl = t('duel.level', { n: fmtNum(bot.level) }) + ' · ' + (rec.botGames ? t('duel.botRecord', { w: fmtNum(rec.botWins), g: fmtNum(rec.botGames) }) : t('duel.botFirst'));
    const small = (act, ic, h, p) => `<button type="button" class="ui-card fx-card du-mode" data-du="${act}">${FX_LAYERS}<span class="ui-tile du-mode-ic" aria-hidden="true">${icon(ic)}</span><span class="du-mode-t"><b class="du-mode-h">${escapeHtml(t(h))}</b><span class="du-mode-p">${escapeHtml(t(p))}</span></span>${icon('arrow-right', 'du-mode-go')}</button>`;
    const block = side => `<div class="lb-block du-mini-block" aria-hidden="true"><i class="lb-haze"></i><i class="lb-lid"><i class="lb-lid-top"></i><i class="lb-lid-front"></i></i><i class="lb-spill"></i></div>`;
    return `<div class="du-lobby">
      <div class="du-hero">
        <div class="du-hero-stage" aria-hidden="true">
          <div class="du-hero-seat is-me">${duAv(me, 0, 'is-me')}${block('me')}</div>
          <span class="du-vs is-big">VS</span>
          <div class="du-hero-seat is-opp">${avatarHTML({ name: '?', id: '?' })}${block('opp')}</div>
        </div>
        <div class="lb-floor du-hero-floor" aria-hidden="true"></div>
        <h1 class="du-h1">${escapeHtml(t('duel.h'))}</h1>
        <p class="du-sub">${escapeHtml(t('duel.sub'))}</p>
      </div>
      <div class="du-lobby-grid">
        <div class="du-ways">
          <button type="button" class="ui-card fx-card du-main" data-du="bot">${FX_LAYERS}
            <span class="du-main-top"><span class="ui-tile du-main-ic" aria-hidden="true">${icon('robot')}</span><span class="du-level">${escapeHtml(lvl)}</span></span>
            <b class="du-main-h">${escapeHtml(t('duel.bot'))}</b>
            <span class="du-main-p">${escapeHtml(t('duel.botP'))}</span>
            <span class="ui-btn ui-btn--primary du-main-go">${escapeHtml(t('duel.play'))} ${icon('arrow-right')}</span>
          </button>
          <div class="du-modes">${small('friend', 'link', 'duel.friend', 'duel.friendP')}</div>
        </div>
        <aside class="du-aside">
          <div class="ui-card du-how"><h2 class="du-how-h">${escapeHtml(t('duel.howH'))}</h2><ol class="du-how-l">
            <li class="du-how-i">${icon('copy-s')}<span>${escapeHtml(t('duel.how1'))}</span></li>
            <li class="du-how-i">${icon('bolt')}<span>${escapeHtml(t('duel.how2'))}</span></li>
            <li class="du-how-i">${icon('lock')}<span>${escapeHtml(t('duel.how3'))}</span></li></ol></div>
          ${hist.length ? `<div class="ui-card du-recent"><h2 class="du-recent-h">${escapeHtml(t('duel.recent'))}</h2><ol class="du-recent-l">${hist.map(h => {
            const res = duRes(h);
            return `<li class="du-rec">${avatarHTML({ name: h.opp, id: 'u_' + h.opp }, 36)}<span class="du-rec-t"><b class="du-rec-n">${escapeHtml(h.opp)}${duTag(h)}</b><span class="du-rec-s is-${res}">${escapeHtml(t('duel.' + res))} · ${fmtNum(h.my)} – ${fmtNum(h.their)}</span></span><button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" data-du="rematch" data-opp="${escapeAttr(h.opp)}"${h.bot ? ' data-bot' : ''}>${escapeHtml(t('duel.rematch'))}</button></li>`;
          }).join('')}</ol></div>` : ''}
        </aside>
      </div>
    </div>`;
  }
  // the nickname, asked only inside the friend flow (guests; a real person will see it)
  function duNickHtml() {
    let nick = ''; try { nick = localStorage.getItem(DUEL_NICK) || ''; } catch (e) {}
    return `<div class="du-panel"><div class="ui-card du-sheet">
      <h2 class="du-h2">${escapeHtml(t('duel.nickH'))}</h2><p class="du-note">${escapeHtml(t('duel.nickP'))}</p>
      <label class="du-nick"><span class="du-nick-l">${escapeHtml(t('duel.nick'))}</span><input class="ui-input" id="duNick" maxlength="20" autocomplete="nickname" value="${escapeAttr(nick)}" placeholder="${escapeAttr(t('duel.nickHint'))}"><span class="du-nick-err" id="duNickErr" hidden>${escapeHtml(t('duel.nickBad'))}</span></label>
      <div class="du-actions"><button type="button" class="ui-btn ui-btn--primary fx-press" data-du="nick-ok">${escapeHtml(t('duel.continue'))} ${icon('arrow-right')}</button><button type="button" class="ui-btn ui-btn--ghost fx-press" data-du="lobby">${escapeHtml(t('duel.cancel'))}</button></div>
    </div></div>`;
  }

  function duVsHtml(left, right, waiting) {
    return `<div class="du-face" aria-hidden="true"><span class="du-side is-me">${duAv(left, 0, 'is-me')}<b class="du-side-n">${escapeHtml(left.name)}</b></span><span class="du-vs is-big">VS</span><span class="du-side is-opp${waiting ? ' is-waiting' : ''}">${right ? duAv(right, 0) : avatarHTML({ name: '?', id: '?' })}<b class="du-side-n">${escapeHtml(right ? right.name : '…')}${duTag(right)}</b><i class="du-dot"></i></span></div>`;
  }
  // the language of the answers, said before anybody joins: the host's quiz choice decides it for both
  const duAnsHtml = () => { const l = du.net && du.net.lang; return l ? `<p class="du-ans">${escapeHtml(t('duel.ans.' + l))}</p>` : ''; };
  function duInviteHtml() {
    const link = du.code ? `${location.origin}${location.pathname.replace(/[^/]*$/, '')}duel.html?d=${du.code}` : '', vs = new URLSearchParams(location.search).get('vs');
    const them = du.net && du.net.them, who = them ? them.nick : vs;
    const wait = !du.code ? t('duel.making') : them ? t('duel.joined', { name: them.nick }) : vs ? t('duel.waiting', { name: vs }) : t('duel.waitingFriend');
    const acts = them
      ? `<button type="button" class="ui-btn ui-btn--primary fx-press" data-du="start">${escapeHtml(t('duel.start'))} ${icon('arrow-right')}</button><button type="button" class="ui-link du-alt" data-du="async">${escapeHtml(t('duel.playNow', { name: them.nick }))}</button>`
      : `<button type="button" class="ui-btn ui-btn--ghost fx-press" data-du="cancel">${escapeHtml(t('duel.cancel'))}</button>${du.net && du.code ? `<button type="button" class="ui-link du-alt" data-du="async">${escapeHtml(who ? t('duel.playNow', { name: who }) : t('duel.playNowFriend'))}</button>` : ''}<button type="button" class="ui-link du-alt" data-du="play-bot">${escapeHtml(t('duel.botInstead'))}</button>`;
    return `<div class="du-panel">
      ${duVsHtml(duMe(), who ? duOpp(who) : null, !them)}
      <p class="du-wait"><i class="du-dot${them ? '' : ' is-wait'}" aria-hidden="true"></i>${escapeHtml(wait)}</p>
      ${duAnsHtml()}
      ${them ? '' : `<div class="ui-card du-link"><span class="ui-kicker">${escapeHtml(t('duel.inviteH'))}</span>
        <div class="du-link-row"><input class="ui-input du-link-in" id="duLink" readonly value="${escapeAttr(link)}" placeholder="…" aria-label="${escapeAttr(t('duel.inviteH'))}">
          <button type="button" class="ui-btn ui-btn--primary ui-btn--sm fx-press" data-du="copy"${link ? '' : ' disabled'}>${escapeHtml(t('duel.copy'))}</button>
          ${navigator.share && link ? `<button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" data-du="share">${escapeHtml(t('duel.share'))}</button>` : ''}</div>
        <p class="du-note">${escapeHtml(t('duel.linkKeeps'))}</p></div>`}
      <div class="du-actions">${acts}</div>
    </div>`;
  }
  function duJoinHtml() {
    const host = du.net && du.net.host;
    return `<div class="du-panel">${duVsHtml(duMe(), duOpp(host ? host.nick : t('duel.friendName')))}
      <p class="du-wait">${escapeHtml(host ? t('duel.joinFrom', { name: host.nick }) : t('duel.joinP'))}</p>
      ${duAnsHtml()}
      <div class="du-actions"><button type="button" class="ui-btn ui-btn--primary fx-press" data-du="join">${escapeHtml(t('duel.join'))} ${icon('arrow-right')}</button><button type="button" class="ui-btn ui-btn--ghost fx-press" data-du="lobby">${escapeHtml(t('duel.cancel'))}</button></div></div>`;
  }
  function duCountHtml() {
    const m = du.match;
    return `<div class="du-panel du-count">${duVsHtml(m.me, m.opp)}<p class="du-ready">${escapeHtml(t('duel.ready'))}</p><b class="du-count-n" aria-live="assertive">${fmtNum(du.count)}</b></div>`;
  }

  function duPill(u, score, side) {
    const m = du.match, bot = side === 'opp' && m.mode === 'bot';
    return `<div class="du-pill is-${side}${side === 'opp' && m.async ? ' is-done' : ''}" id="duPill-${side}"><span class="du-pill-av">${duAv(u, 40, side === 'me' ? 'is-me' : '')}${side === 'opp' ? '<span class="du-think" id="duThink" aria-hidden="true"><i></i><i></i><i></i></span><span class="du-miss" id="duMiss">' + escapeHtml(t('duel.missedTag')) + '</span>' : ''}</span><span class="du-pill-t"><b class="du-pill-n">${escapeHtml(u.name)}</b>${bot ? `<span class="du-bot-tag">${escapeHtml(t('duel.botTag'))}<span class="du-bot-lvl"> · ${escapeHtml(t('duel.level', { n: fmtNum(m.level || 2) }).toLowerCase())}</span></span>` : ''}</span><b class="du-pill-s">${fmtNum(score)}</b></div>`;
  }
  function duSegs() {
    const m = du.match;
    return `<ol class="du-segs" aria-hidden="true">${Array.from({ length: DUEL_N }, (_, i) => {
      const l = m.log[i];
      return `<li class="${l ? (l.winner === 'me' ? 'is-me' : l.winner === 'opp' ? 'is-opp' : 'is-none') : i === m.n - 1 ? 'is-now' : ''}"></li>`;
    }).join('')}</ol>`;
  }
  function duRoundHtml() {
    const m = du.match, word = m.words[m.n - 1];
    return `<div class="du-round">
      <div class="du-top">
        ${duPill(m.me, m.score[0], 'me')}
        <div class="du-mid"><span class="du-n">${escapeHtml(t('duel.of', { n: fmtNum(m.n), total: fmtNum(DUEL_N) }))}</span><span class="du-time" aria-hidden="true"><i id="duTime"></i></span></div>
        ${duPill(m.opp, m.score[1], 'opp')}
      </div>
      ${duSegs()}
      <div class="ui-card qz-q du-q"><i class="du-qtime" id="duQTime" aria-hidden="true"></i><span class="ui-kicker">${escapeHtml(t('quiz.whatMean'))}</span><span class="qz-word" lang="kaa">${klHtml(word.w.kk)}</span><span class="du-strip" id="duStrip" aria-hidden="true"></span></div>
      <div class="qz-opts du-opts" role="group" aria-label="${escapeAttr(t('quiz.whatMean'))}">${word.opts.map((o, i) => `<button type="button" class="qz-opt fx-press${MOTION_OK ? ' opt-in' : ''}" style="--i:${i}" data-du="opt" data-i="${i}"><span class="qz-l" aria-hidden="true">${'ABCD'[i]}</span><span class="qz-t">${escapeHtml(o)}</span></button>`).join('')}</div>
      <p class="du-status" id="duStatus" role="status"></p>
      <div class="du-leave" id="duLeave">${duLeaveHtml()}</div>
    </div>`;
  }
  // "Leave the duel" asks once, in its own place (the next word may come meanwhile: du.leaving keeps the question)
  function duLeaveHtml() {
    return du.leaving ? `<span class="du-leave-q" role="status">${escapeHtml(t('duel.leaveQ'))}</span><button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" data-du="exit-no">${escapeHtml(t('duel.stay'))}</button><button type="button" class="ui-btn ui-btn--sm fx-press du-leave-yes" data-du="exit-yes">${escapeHtml(t('duel.leaveYes'))}</button>`
      : `<button type="button" class="ui-link du-exit" data-du="exit">${icon('x')} ${escapeHtml(t('duel.exit'))}</button>`;
  }
  // the time bar drains (transform only) from what is left of the 15 s
  function duTimeBar() {
    // two bars drain together: the small one under "4 / 10" and a thin one along the top of the word
    // card (blue → carnelian in the last 5 s). Reduced motion: no glide — the bars step once a second.
    const bars = [$('#duTime'), $('#duQTime')].filter(Boolean), m = du.match;
    if (!bars.length || !m || !m.round) return;
    const left = Math.max(0, DUEL_WORD_MS - (Date.now() - m.round.at));
    bars.forEach(bar => { bar.style.transition = 'none'; bar.style.transform = `scaleX(${left / DUEL_WORD_MS})`; });
    void bars[0].offsetWidth;
    if (MOTION_OK) bars.forEach(bar => { bar.style.transition = `transform ${left}ms linear`; bar.style.transform = 'scaleX(0)'; });
    else {
      clearInterval(du.step);
      du.step = setInterval(() => {
        if (!du.match || !du.match.round || du.match.round.closed) { clearInterval(du.step); return; }
        const l = Math.max(0, DUEL_WORD_MS - (Date.now() - du.match.round.at));
        bars.forEach(bar => { bar.style.transform = `scaleX(${Math.ceil(l / 1000) * 1000 / DUEL_WORD_MS})`; });
      }, 1000);
    }
    duLater(() => { const q = $('#duQTime'); if (q) q.classList.add('is-late'); }, Math.max(0, left - 5000));
  }
  // one change inside the round, without redrawing it
  function duPaint(ev) {
    const m = du.match, word = m.words[m.n - 1], st = $('#duStatus');
    if (!st) return;
    if (ev.meWrong !== undefined) {
      $$('#duelView .qz-opt').forEach(b => { b.disabled = true; if (+b.dataset.i === ev.meWrong) { b.classList.add('is-wrong'); $('.qz-l', b).innerHTML = icon('x'); } else b.classList.add('is-other'); });
      st.textContent = t('duel.out'); st.className = 'du-status is-bad';
    }
    if (ev.oppMissed) { st.textContent = t('duel.missed', { name: duSay(m.opp) }); st.className = 'du-status'; const p = $('#duPill-opp'); if (p) p.classList.add('is-missed'); }
    if (ev.reveal) {
      $$('#duelView .qz-opt').forEach(b => {
        b.disabled = true;
        const i = +b.dataset.i;
        if (i === word.right) { b.classList.add('is-right'); b.classList.remove('is-other'); $('.qz-l', b).innerHTML = icon('check'); if (ev.winner === 'me') b.classList.add('is-picked'); }
        else if (!b.classList.contains('is-wrong')) b.classList.add('is-other');
      });
      clearInterval(du.step);
      [$('#duTime'), $('#duQTime')].forEach(bar => { if (bar) { bar.style.transition = 'none'; bar.style.transform = `scaleX(${bar.getBoundingClientRect().width / bar.parentElement.getBoundingClientRect().width})`; } });
      const op = $('#duPill-opp'); if (op) op.classList.add('is-done');   // the thinking dots stop
      if (ev.winner === 'opp') { st.textContent = t('duel.got', { name: duSay(m.opp) }); st.className = 'du-status is-opp'; replay($('#duPill-opp'), 'is-pulse'); replay($('#duPill-opp'), 'is-flash'); }
      else if (ev.winner === 'me') { st.textContent = t('quiz.correct'); st.className = 'du-status is-ok'; replay($('#duPill-me'), 'is-pulse'); replay($('#duPill-me'), 'is-flash'); }
      else { st.textContent = t(ev.why === 'time' ? 'duel.timeUp' : 'duel.nobodyGot'); st.className = 'du-status'; }
      $('#duPill-me .du-pill-s').textContent = fmtNum(m.score[0]);
      $('#duPill-opp .du-pill-s').textContent = fmtNum(m.score[1]);
      const segs = $('#duelView .du-segs'); if (segs) segs.outerHTML = duSegs();
      const strip = $('#duStrip');
      strip.className = 'du-strip is-on is-' + (ev.winner || 'none');
      strip.textContent = ev.winner === 'me' ? t('duel.plusYou') : ev.winner === 'opp' ? t('duel.plusThem', { name: duSay(m.opp) }) : t('duel.nobody');
      duLater(() => { strip.className = 'du-strip'; }, 900);
    }
  }

  function duResultHtml() {
    const m = du.match, [a, b] = m.score, res = a > b ? 'win' : a < b ? 'lose' : 'draw';
    const seat = (u, score, win, side) => `<div class="du-seat is-${side}${win ? ' is-win' : ''}"><span class="du-seat-av">${duAv(u, 0, (side === 'me' ? 'is-me' : '') + (win ? ' is-first' : ''))}${win ? '<i class="lb-hat" aria-hidden="true"></i>' : ''}</span><b class="du-seat-n">${escapeHtml(u.name)}${duTag(u)}</b>
      <div class="lb-block du-block" aria-hidden="true"><i class="lb-haze"></i><i class="lb-lid"><i class="lb-lid-top"></i><i class="lb-lid-front"></i></i><i class="lb-spill"></i><span class="lb-num${win ? ' is-gold' : ''}">${fmtNum(score)}</span></div></div>`;
    const head = res === 'win' ? t('duel.winH') : res === 'lose' ? t('duel.oppWins', { name: duSay(m.opp) }) : t('duel.drawH');
    const line = res === 'lose' && m.levelTo < m.levelFrom ? t('duel.levelDrop', { n: fmtNum(m.levelTo) })
      : res === 'lose' && b - a === 1 ? t('duel.soClose') : res === 'win' && m.levelTo > m.levelFrom ? t('duel.levelUp', { n: fmtNum(m.levelTo) }) : '';
    const missed = m.missed || m.log.filter(l => l.winner !== 'me' && l.word && l.word.w.category).map(l => wordId(l.word.w));
    return `<div class="du-result is-${res}">
      <h1 class="du-res-h">${escapeHtml(head)}</h1>
      <p class="du-res-s" aria-label="${escapeAttr(`${a} – ${b}`)}">${fmtNum(a)} – ${fmtNum(b)}</p>
      ${line ? `<p class="du-res-line">${escapeHtml(line)}</p>` : ''}
      <div class="du-stage"><div class="du-seats">${seat(m.me, a, res === 'win', 'me')}${seat(m.opp, b, res === 'lose', 'opp')}</div><div class="lb-floor" aria-hidden="true"></div></div>
      <div class="du-actions"><button type="button" class="ui-btn ui-btn--primary fx-press" data-du="rematch">${escapeHtml(t('duel.rematch'))} ${icon('arrow-right')}</button><a class="ui-btn ui-btn--ghost fx-press" href="leaderboard.html">${escapeHtml(t('duel.backTop'))}</a></div>
      ${missed.length ? `<a class="ui-btn ui-btn--ghost fx-press du-review" href="quiz.html?review=duel">${icon('rotate-clockwise')} ${escapeHtml(t('duel.review', { n: fmtNum(missed.length) }))}</a>` : `<p class="du-clean">${icon('check')} ${escapeHtml(t('duel.clean'))}</p>`}
      <div class="ui-card du-words"><h2 class="du-words-h">${escapeHtml(t('duel.words'))}</h2><ol class="du-words-l">${m.log.filter(l => l.word).map(l => {
        const [[m1]] = meanings(l.word.w), who = l.winner === 'me' ? m.me : l.winner === 'opp' ? m.opp : null;
        return `<li class="du-w is-${l.winner || 'none'}"><b class="du-w-kk" lang="kaa">${klHtml(l.word.w.kk)}</b><span class="du-w-m">${escapeHtml(m1)}</span><span class="du-w-who">${who ? duAv(who, 28, l.winner === 'me' ? 'is-me' : '') + `<span class="du-w-name">${escapeHtml(l.winner === 'me' ? t('duel.you') : who.bot ? t('duel.botName') : who.name)}</span>` : `<span class="du-w-name">${escapeHtml(t('duel.nobody'))}</span>`}</span></li>`;
      }).join('')}</ol></div>
    </div>`;
  }

  function duLeftHtml() {
    const m = du.match, [a, b] = m.score, more = DUEL_N - m.log.length;
    return `<div class="du-panel du-edge">${duVsHtml(m.me, m.opp)}<h2 class="du-h2">${escapeHtml(t('duel.leftH', { name: m.opp.name }))}</h2>
      <p class="du-res-s" aria-label="${escapeAttr(`${a} – ${b}`)}">${fmtNum(a)} – ${fmtNum(b)}</p>
      <p class="du-edge-p" role="status">${escapeHtml(t('duel.leftWin', { name: m.opp.name }))}</p>
      <div class="du-actions">${more > 0 ? `<button type="button" class="ui-btn ui-btn--primary fx-press" data-du="finish-bot">${escapeHtml(t('duel.finishBot'))} ${icon('arrow-right')}</button>` : ''}<button type="button" class="ui-btn ui-btn--ghost fx-press" data-du="lobby">${escapeHtml(t('duel.backDuel'))}</button></div></div>`;
  }
  function duEdgeHtml(kind) {
    const E = {
      expired: ['clock', t('duel.expiredH'), t('duel.expiredP'), 'lobby', 'duel.newDuel'],
      used: ['link', t('duel.usedH'), t('duel.usedP'), 'lobby', 'duel.newDuel'],
      othertab: ['rotate-clockwise', t('duel.tabH'), t('duel.tabP'), 'here', 'duel.playHere'],
    }[kind] || ['link', t('duel.expiredH'), t('duel.expiredP'), 'lobby', 'duel.newDuel'];
    return `<div class="du-panel du-edge"><span class="ui-tile du-edge-ic" aria-hidden="true">${icon(E[0])}</span><h2 class="du-h2">${escapeHtml(E[1])}</h2><p class="du-edge-p">${escapeHtml(E[2])}</p>
      <div class="du-actions"><button type="button" class="ui-btn ui-btn--primary fx-press" data-du="${E[3]}">${escapeHtml(t(E[4]))}</button><a class="ui-btn ui-btn--ghost fx-press" href="leaderboard.html">${escapeHtml(t('duel.backTop'))}</a></div></div>`;
  }

  // the test switch: show any state at once (screenshots); a fake match where one is needed
  function duPreview(s) {
    const fake = () => {
      const lang = quizLangPicked() || LANG, opp = duOpp('Aruzhan');
      const m = { mode: 'bot', live: false, me: duMe(), opp: { ...opp, bot: s !== 'left' }, lang, words: duPickWords(lang), n: 4, score: [2, 1], log: [], level: 2, round: { at: Date.now() - 5200, me: null, opp: null, closed: false } };
      const who = ['me', 'opp', 'me', null, 'me', 'opp', 'me', 'opp', 'me', 'opp'];
      return { m, who };
    };
    if (s === 'round' || s === 'left') { const { m, who } = fake(); m.log = who.slice(0, 3).map((w, i) => ({ word: m.words[i], winner: w })); du.match = m; du.screen = s; duRender(); return; }
    if (s.startsWith('result')) {
      const { m, who } = fake(), res = s.split('-')[1];
      const seq = res === 'win' ? who : res === 'lose' ? who.map(w => w === 'me' ? 'opp' : w === 'opp' ? 'me' : w) : ['me', 'opp', 'me', 'opp', null, 'me', 'opp', 'me', 'opp', null];
      m.log = seq.map((w, i) => ({ word: m.words[i], winner: w })); m.n = DUEL_N;
      if (res === 'lose') { m.levelFrom = 3; m.levelTo = 2; } else if (res === 'win') { m.levelFrom = 2; m.levelTo = 3; }
      m.score = [seq.filter(w => w === 'me').length, seq.filter(w => w === 'opp').length];
      du.match = m; du.screen = 'result'; duRender(); return;
    }
    if (s === 'countdown') { du.match = fake().m; du.count = 2; du.screen = 'countdown'; duRender(); return; }
    if (s === 'invite') { du.code = 'k7m2qp9xwz'; }
    if (/^(invite|join)$/.test(s)) du.net = { lang: quizLangPicked() || LANG };   // the line about the answers' language
    if (s === 'nick') { du.nextAct = 'friend'; }
    if (s === 'offline') { du.screen = 'lobby'; duRender(); duNet(true); return; }
    du.screen = s; duRender();
  }

  // ---- the REAL friend duel (04_duel.sql) ----
  // The server decides everything. duel_create / duel_join give a seat token (localStorage per code, so
  // the host can close the tab and come back to the link). The "duel:<code>" Realtime ping only says
  // "something changed": duel_state() is the truth (a broadcast is never trusted), and it is also
  // polled every 2 s, so a duel works without Realtime. Times are the server's (du.net.off).
  // LIVE: the host presses Start, rounds are timed by the server. ASYNC ("Play now"): each seat plays the
  // same 10 words alone, the result comes when both have. Unreachable / refused: the lobby + one notice.
  const DUEL_POLL_MS = 2000;
  const DuelNet = {
    key: code => 'qaraqalpaq_duel_' + code,
    token(code) { try { return localStorage.getItem(this.key(code)); } catch (e) { return null; } },
    keep(code, token) { try { localStorage.setItem(this.key(code), token); } catch (e) {} },
    async rpc(fn, args) { const sb = await sbWithin(loadSupabase()); const { data, error } = await sbWithin(sb.rpc(fn, args)); if (error) throw error; return data; },
    seat(fn, code, more) { return this.rpc(fn, { p_code: code, p_token: this.token(code), ...more }); },
    async create(nick, lang) { const d = await this.rpc('duel_create', { p_nick: nick, p_lang: lang, p_category: null }); this.keep(d.code, d.token); return d; },
    async join(code, nick) { const d = await this.rpc('duel_join', { p_code: code, p_nick: nick }); this.keep(code, d.token); return d; },
    state(code) { return this.seat('duel_state', code); },
    start(code) { return this.seat('duel_start', code); },
    answer(code, n, choice) { return this.seat('duel_answer', code, { p_n: n, p_choice: choice }); },
    playAsync(code) { return this.seat('duel_play_async', code); },
    asyncNext(code) { return this.seat('duel_async_next', code); },
    rematch(code) { return this.seat('duel_rematch', code); },
    async listen(code, onPing, onHere, onJoin) {
      const sb = await loadSupabase();
      const ch = sb.channel('duel:' + code);
      ch.on('broadcast', { event: '*' }, msg => onPing(msg))
        .on('presence', { event: 'sync' }, () => onHere(Object.values(ch.presenceState()).flat().map(x => x.seat)))
        .subscribe(st => { if (st === 'SUBSCRIBED') onJoin(); });
      return ch;
    },
  };
  // a duel word from the server ({kk} or a review row {kk, en, ru}) → the words.json entry (for the
  // meaning and "My mistakes"); unknown (words.json changed) = a bare entry that is never counted
  function duFindWord(kk, x) {
    return WORDS.find(w => w.kk === kk && (!x || w.en === x.en)) || { kk, en: (x && x.en) || '', ru: (x && x.ru) || '', category: '' };
  }
  const duNetCode = e => { const m = (e && e.message) || ''; return /no_duel|closed/.test(m) ? 'expired' : /full|own_duel/.test(m) ? 'used' : ''; };
  function duNetStop() {
    const n = du.net;
    if (!n) return;
    clearInterval(n.poll); clearTimeout(n.tick);
    if (n.ch) n.ch.unsubscribe();
    du.net = null;
  }
  function duNetFail(e) {
    const edge = duNetCode(e);
    duNetStop(); duClear();
    if (du.match) du.match.live = false;
    du.match = null;
    history.replaceState(null, '', 'duel.html');
    if (edge) { du.screen = edge; duRender(); return; }
    du.notice = /busy|too_many/.test((e && e.message) || '') ? 'duel.busy' : 'duel.netErr';
    du.screen = 'lobby'; duRender(); duNet(false);
  }
  function duNetWatch(code) {
    duNetStop();
    const n = du.net = { code, off: 0 };
    du.code = code;
    n.poll = setInterval(duPull, DUEL_POLL_MS);
    duPull();
    DuelNet.listen(code, msg => {
      if (msg && msg.event === 'rematch' && msg.payload && msg.payload.code) duNetFollow(msg.payload.code, code);
      else duPull();
    }, seats => { if (du.net === n) duHere(seats); }, () => { n.tracked = 0; duTrack(); })
      .then(ch => { if (du.net === n) { n.ch = ch; duTrack(); } else ch.unsubscribe(); }).catch(() => {});   // no Realtime: the poll still works
  }
  async function duPull() {
    const n = du.net;
    if (!n || n.busy) return;
    n.busy = true;
    const tok = DuelNet.token(n.code);
    try {
      const st = await DuelNet.state(n.code);
      if (du.net === n) { duNet(false); if (DuelNet.token(n.code) === tok) duSync(st); else setTimeout(duPull, 0); }   // I joined meanwhile: a stale answer, ask again
    }
    catch (e) { if (du.net === n) { if (duNetCode(e)) duNetFail(e); else duNet(true); } }   // offline: the banner, keep trying
    finally { n.busy = false; }
  }
  function duNetOpen(code) { du.screen = 'net-load'; duRender(); duNetWatch(code); }
  async function duNetCreate() {
    du.code = null; du.screen = 'invite'; duRender();
    try {
      const d = await DuelNet.create(duMe().name, quizLangPicked() || LANG);
      if (du.screen !== 'invite') return;   // cancelled meanwhile
      const vs = new URLSearchParams(location.search).get('vs');
      history.replaceState(null, '', 'duel.html?d=' + d.code + (vs ? '&vs=' + encodeURIComponent(vs) : ''));
      duNetWatch(d.code); duRender();
    } catch (e) { duNetFail(e); }
  }
  async function duNetJoin() {
    const code = du.code;
    try { await DuelNet.join(code, duMe().name); if (!du.net) duNetWatch(code); else duPull(); } catch (e) { duNetFail(e); }
  }
  async function duNetRematch() {
    const code = du.match && du.match.code;
    try { const r = await DuelNet.rematch(code); duNetFollow(r.code, code); } catch (e) { duNetFail(e); }
  }
  // a rematch = a new duel with the same two seats: both pages move to it (the old token works there);
  // a ping is never trusted: the server must say that my seat is in that duel
  // shortcut: both press Rematch within the same second = two new duels, each waits in its own; add a rematch link column when it happens
  async function duNetFollow(code, from) {
    if (!du.net || du.net.code !== from) return;
    const tok = DuelNet.token(from);
    try { const st = await DuelNet.rpc('duel_state', { p_code: code, p_token: tok }); if (!st.me || !du.net || du.net.code !== from) return; } catch (e) { return; }
    DuelNet.keep(code, tok);
    duClear(); du.match = null;
    history.replaceState(null, '', 'duel.html?d=' + code);
    du.screen = 'net-load'; duRender(); duNetWatch(code);
  }
  // THEY LEFT (NEXT_MESSAGE_17): both seats are present on the duel's Realtime channel. Seen once and then gone
  // for 3 s (a reload comes back sooner) while the duel is live = they left: my win, at once.
  // shortcut: the server is not told, so somebody who returns later finds nobody there; add a duel_leave RPC if that matters
  const DUEL_GONE_MS = 3000;
  function duTrack() {
    const n = du.net;
    if (n && n.ch && n.ch.state === 'joined' && n.seat && n.tracked !== n.seat) { n.tracked = n.seat; n.ch.track({ seat: n.seat }); }
  }
  function duHere(seats) {
    const n = du.net;
    if (!n || !n.seat) return;
    if (seats.includes(3 - n.seat)) { n.seen = true; n.gone = 0; return; }
    if (n.seen && !n.gone) { n.gone = Date.now(); setTimeout(duGone, DUEL_GONE_MS + 50); }
  }
  function duGone() {
    const n = du.net, m = du.match;
    if (!n || n.done || !n.gone || Date.now() - n.gone < DUEL_GONE_MS || !m || m.mode !== 'net' || m.async || !m.live || !/^(countdown|round)$/.test(du.screen)) return;
    duNetStop(); duClear();
    m.live = false; m.walk = true;
    history.replaceState(null, '', 'duel.html');
    if (m.log.length) duKeep(m);
    du.screen = 'left'; duRender();
  }
  // the words that are left, against the bot, from the same score
  function duFinishWithBot() {
    const was = du.match, played = was.log.length, fresh = duPickWords(was.lang);
    duClear();
    du.match = { mode: 'bot', cont: true, live: true, me: duMe(), opp: duOpp(t('duel.botName')), lang: was.lang, n: played, score: was.score.slice(), log: was.log.slice(),
      words: Array.from({ length: DUEL_N }, (_, i) => (i < played ? was.log[i].word : fresh[i])), round: null, level: duBot().level };
    if (du.chan) du.chan.postMessage('busy');
    duCountdown(3);
  }
  // the server's state → the screens
  function duSync(st) {
    const n = du.net;
    if (!n || n.done || !st || st.code !== n.code) return;
    n.off = Date.parse(st.now) - Date.now(); n.lang = st.lang;
    const ps = st.players || [];
    n.seat = st.me; duTrack(); n.mine = ps.find(p => p.me) || null; n.them = ps.find(p => !p.me) || null; n.host = ps[0] || null;
    if (!st.me) {   // a visitor with the link
      if (st.can_join) { if (du.screen !== 'nick') { du.screen = 'join'; duRender(); } return; }
      duNetStop(); du.screen = st.status === 'expired' ? 'expired' : 'used'; duRender(); return;
    }
    if (st.status === 'expired') { duNetStop(); du.screen = 'expired'; duRender(); return; }
    if (st.status === 'done') { duNetDone(st); return; }
    if (n.playing) return;   // async play drives itself
    if (st.status === 'waiting') { du.screen = st.me === 1 ? 'invite' : 'net-wait'; duRender(); return; }
    if (st.status === 'async') { du.screen = n.mine && n.mine.finished ? 'net-done-wait' : 'net-async'; duRender(); return; }
    if (st.status === 'live') duLive(st);
  }
  function duNetMatch(extra) {
    const n = du.net;
    if (!du.match || du.match.code !== n.code) {
      du.match = { mode: 'net', code: n.code, live: true, me: duMe(), opp: duOpp(n.them ? n.them.nick : t('duel.friendName')), lang: n.lang, words: [], n: 0, score: [0, 0], log: [], round: null, ...extra };
      if (du.chan) du.chan.postMessage('busy');
    }
    if (n.them) du.match.opp = duOpp(n.them.nick);
    return du.match;
  }
  function duLive(st) {
    const n = du.net, r = st.round, m = duNetMatch();
    if (!r) return;
    if (n.gone) { duGone(); if (du.net !== n) return; }   // they left before Start
    const sc = seat => ((st.players || []).find(p => p.seat === seat) || {}).score || 0;
    m.score = [sc(n.seat), sc(3 - n.seat)];
    // a closed round not shown yet: the reveal
    if (r.last && m.round && !m.round.closed && r.last.n === m.n) {
      const w = m.words[m.n - 1], winner = r.last.winner == null ? null : r.last.winner === n.seat ? 'me' : 'opp', why = winner ? null : m.round.me ? 'both' : 'time';
      w.right = r.last.right; m.round.closed = true;
      m.log[m.n - 1] = { word: w, winner, why };
      duPaint({ reveal: true, winner, why });
    }
    const now = Date.now() + n.off, starts = Date.parse(r.starts_at), ends = Date.parse(r.ends_at);
    if (r.n > m.n && r.kk && !r.closed) {   // the next word is on
      while (m.log.length < r.n - 1) m.log.push({ word: null, winner: null });   // rounds missed by a reload
      m.n = r.n;
      m.words[r.n - 1] = { w: duFindWord(r.kk), opts: r.opts, right: -1 };
      m.round = { at: starts - n.off, me: r.answered ? { i: -1 } : null, opp: null, closed: false };
      du.screen = 'round'; duRender();
      if (r.answered) $$('#duelView .qz-opt').forEach(b => { b.disabled = true; });
    } else if (r.n === 1 && !r.kk && du.screen !== 'countdown') {   // 3 · 2 · 1 before the first word
      du.screen = 'countdown'; du.count = Math.max(1, Math.min(3, Math.ceil((starts - now) / 1000))); duRender();
      for (let k = du.count - 1; k >= 1; k--) duLater(() => { if (du.screen === 'countdown') { du.count = k; duRender(); } }, starts - now - k * 1000);
    }
    // the server closes a round whose time is up when asked: ask right after it ends / the next word starts
    clearTimeout(n.tick);
    const at = now < starts ? starts : !r.closed && now < ends ? ends : 0;
    if (at) n.tick = setTimeout(duPull, at - now + 150);
  }
  async function duNetAnswer(i) {
    const m = du.match, r = m && m.round, n = du.net;
    if (!n || !r || r.closed || r.me || du.screen !== 'round') return;
    r.me = { i };
    recordPractice();
    $$('#duelView .qz-opt').forEach(b => { b.disabled = true; });
    try {
      const res = await DuelNet.answer(n.code, m.n, i);
      if (du.match !== m) return;
      if (m.async) {   // alone: the word closes for me at once
        const w = m.words[m.n - 1]; w.right = res.right; r.closed = true;
        if (res.correct) m.score[0]++;
        if (!res.correct) duPaint({ meWrong: i });
        m.log[m.n - 1] = { word: w, winner: res.correct ? 'me' : null, why: 'both' };
        duPaint({ reveal: true, winner: res.correct ? 'me' : null, why: 'both' });
        clearTimeout(n.tick); n.tick = setTimeout(duAsyncNextQ, DUEL_PAUSE_MS);
        return;
      }
      if (!res.late && !res.correct) duPaint({ meWrong: i });
      if (res.state) duSync(res.state);
    } catch (e) {
      if (du.match !== m || du.net !== n) return;   // the duel went on without this answer
      const no = e && e.code === 'P0001' && !duNetCode(e);   // the server said no (the word or the duel is over already): not a lost connection
      if (no && !/too_early/.test(e.message)) { if (m.async) duAsyncNextQ(); else duPull(); return; }
      r.me = null; $$('#duelView .qz-opt').forEach(b => { b.disabled = false; });
      if (duNetCode(e)) duNetFail(e); else if (!no) duNet(true);
    }
  }
  // async: the server serves one word at a time and times it (a reload keeps the clock)
  async function duAsyncPlay() {
    const n = du.net;
    if (!n) return;
    n.playing = true;
    try { duAsyncShow(await DuelNet.playAsync(n.code)); } catch (e) { n.playing = false; duNetFail(e); }
  }
  async function duAsyncNextQ() {
    const n = du.net;
    if (!n) return;
    try { duAsyncShow(await DuelNet.asyncNext(n.code)); } catch (e) { if (duNetCode(e)) duNetFail(e); else { duNet(true); clearTimeout(n.tick); n.tick = setTimeout(duAsyncNextQ, DUEL_POLL_MS); } }
  }
  function duAsyncShow(q) {
    const n = du.net;
    if (!n || !q) return;
    duNet(false);
    if (q.finished) { n.playing = false; duSync(q.state); return; }
    const m = duNetMatch({ async: true });
    m.async = true;
    while (m.log.length < q.n - 1) m.log.push({ word: null, winner: null });
    m.n = q.n;
    m.words[q.n - 1] = { w: duFindWord(q.kk), opts: q.opts, right: -1 };
    const off = Date.parse(q.now) - Date.now();
    m.round = { at: Date.parse(q.served_at) - off, me: null, opp: null, closed: false };
    du.screen = 'round'; duRender();
    clearTimeout(n.tick);
    n.tick = setTimeout(() => {   // time is up: the server counts it wrong when it serves the next word
      if (m.round.closed) return;
      m.round.closed = true; m.log[m.n - 1] = { word: m.words[m.n - 1], winner: null, why: 'time' };
      duPaint({ reveal: true, winner: null, why: 'time' });
      n.tick = setTimeout(duAsyncNextQ, DUEL_PAUSE_MS);
    }, Math.max(0, Date.parse(q.ends_at) - Date.parse(q.now)) + 150);
  }
  // the end: the server's review (both seats' answers, the right meaning) → the usual result screen
  function duNetDone(st) {
    const n = du.net;
    if (n.done) return;
    n.done = true;
    clearInterval(n.poll); clearTimeout(n.tick);   // the channel stays: a rematch arrives on it
    const ps = st.players || [], mine = n.seat, them = 3 - mine, p = seat => ps.find(x => x.seat === seat) || {};
    const log = (st.review || []).map(x => {
      const a = x['seat' + mine], b = x['seat' + them];
      return { word: { w: duFindWord(x.kk, x), opts: [], right: -1 }, winner: a ? 'me' : b ? 'opp' : null };
    });
    duClear();
    du.match = { mode: 'net', code: n.code, live: true, me: duMe(), opp: duOpp(p(them).nick || t('duel.friendName')), lang: st.lang,
      words: log.map(l => l.word), n: DUEL_N, score: [p(mine).score || 0, p(them).score || 0], log, round: null };
    let seen = []; try { seen = JSON.parse(localStorage.getItem(DUEL_HIST) || '[]'); } catch (e) {}
    if (Array.isArray(seen) && seen.some(h => h && h.code === n.code)) { du.match.live = false; du.screen = 'result'; duRender(); return; }
    duFinish();
  }
  function duNetPanelHtml(s) {
    const n = du.net || {}, other = n.seat === 2 ? n.host : n.them, name = other ? other.nick : t('duel.friendName');
    const vs = duVsHtml(duMe(), other ? duOpp(other.nick) : null, s !== 'net-async');
    const leave = `<button type="button" class="ui-btn ui-btn--ghost fx-press" data-du="lobby">${escapeHtml(t('duel.cancel'))}</button>`;
    if (s === 'net-load') return `<div class="du-panel">${vs}<p class="du-wait"><i class="du-dot is-wait" aria-hidden="true"></i>${escapeHtml(t('duel.loading'))}</p><div class="du-actions">${leave}</div></div>`;
    if (s === 'net-wait') return `<div class="du-panel">${vs}<p class="du-wait"><i class="du-dot is-wait" aria-hidden="true"></i>${escapeHtml(t('duel.waitHost', { name }))}</p>
      <div class="du-actions"><button type="button" class="ui-btn ui-btn--primary fx-press" data-du="async">${escapeHtml(t('duel.playNow', { name }))}</button>${leave}</div></div>`;
    if (s === 'net-async') return `<div class="du-panel">${vs}<p class="du-wait">${escapeHtml(t('duel.asyncP', { name }))}</p>
      <div class="du-actions"><button type="button" class="ui-btn ui-btn--primary fx-press" data-du="async">${escapeHtml(t('duel.playWords'))} ${icon('arrow-right')}</button>${leave}</div></div>`;
    return `<div class="du-panel">${vs}<p class="du-wait">${escapeHtml(t('duel.doneWait', { n: fmtNum((n.mine && n.mine.score) || 0), name }))}</p>
      <div class="du-actions"><button type="button" class="ui-btn ui-btn--primary fx-press" data-du="lobby">${escapeHtml(t('duel.newDuel'))}</button><a class="ui-btn ui-btn--ghost fx-press" href="leaderboard.html">${escapeHtml(t('duel.backTop'))}</a></div></div>`;
  }
