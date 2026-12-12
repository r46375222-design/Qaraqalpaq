// profile.html — My profile. Loaded after core.js, whose names it uses (one shared scope, no build step; see the top of core.js).
'use strict';

  // ===== MY PROFILE (D4, NEXT_MESSAGE_10 §3; profile.html + css/profile.css) =====
  // Phone first. Header: me on a small podium block (ui.css 5e; the qalpaq if I am #1 on Top), name,
  // "learning since", rating + place. Then: Rating (signed in: "#14 of 25" + the blue bar to the next
  // place, Open Top), Streak (current / best, a month calendar with the week-row states — perfect,
  // active, rest, missed, today; months swipe on phones), stat tiles (the home tiles, ui.css 5f),
  // My mistakes, Duels (won / lost / draws, the bot's level, the last 5 with Rematch, words to review),
  // Settings (daily goal, quiz answer language, theme, interface language) and the account (sign out,
  // delete; change name once 05_profile.sql is applied — RENAME_ON). Guests: the same local numbers +
  // one "Create an account" card. A brand-new learner sees first steps, not zeros.
  // DATA: local PROGRESS / Sózle / duel stats; the rating is SAMPLE data while LB_SAMPLE is on (said
  // on the card), then my_rank() + leaderboard(). Test switch: ?pstate=guest|signed|empty|loading|error.
  const RENAME_ON = true;     // set_username (05_profile.sql, applied 2026-12-11)
  const pf = { y: 0, m: 0, confirmDel: false, pstate: '', rename: null };   // rename = {val, err (a server error's key), left, spaced, busy} while the name field is open

  function initProfilePage() {
    const now = new Date();
    pf.y = now.getFullYear(); pf.m = now.getMonth();
    try { pf.pstate = new URLSearchParams(location.search).get('pstate') || ''; } catch (e) {}
    const page = $('#pfPage');
    page.addEventListener('click', pfClick);
    page.addEventListener('input', e => {
      const r = pf.rename, f = e.target;
      if (!r || f.id !== 'pfName') return;
      if (nameSpaces(f)) r.spaced = true;
      r.val = f.value; r.err = '';
      fieldError(f, pfNameErr());
    });
    page.addEventListener('focusout', e => {   // the same moments as in the sign-in window (onAuthLeave)
      if (!pf.rename || e.target.id !== 'pfName') return;
      nameSpaces(e.target, true); pf.rename.val = e.target.value;
      if (!e.target.value || (e.relatedTarget && e.relatedTarget.closest('button'))) return;
      pf.rename.left = true;
      fieldError(e.target, pfNameErr());
    });
    page.addEventListener('submit', e => { e.preventDefault(); if (pf.rename) pfRenameSave(); });
    page.addEventListener('keydown', e => { if (e.key === 'Escape' && pf.rename) pfRenameClose(); });
    // months swipe on phones (and with a mouse drag)
    let x0 = null;
    page.addEventListener('pointerdown', e => { if (e.target.closest('.pf-cal')) x0 = e.clientX; });
    page.addEventListener('pointerup', e => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) pfMonth(dx < 0 ? 1 : -1);
    });
    LANG_REDRAW.push(renderProfile);
    ACCOUNT_REDRAW.push(renderProfile);
    PROGRESS_REDRAW.push(renderProfile);
    renderProfile();
  }

  // the real rating for the signed-in learner: my_rank() + the board (for "N points to pass X"), once per
  // account; unreachable = the local numbers + the one "Try again" note
  function pfLoadRank() {
    if (!ACCOUNT.user) { if (ACCOUNT.known) pf.rankErr = true; return; }   // a stored session, but the server can't be reached
    if (pf.rankFor === ACCOUNT.user.id) return;
    pf.rankFor = ACCOUNT.user.id; pf.rankErr = false; pf.real = null;
    const fake = FAKE_AUTH && lbSample('');   // ?fakeauth= has no server session: the sample board (#14 of 25, 1,371)
    const load = () => fake ? Promise.resolve([{ data: fake.myRank }, { data: fake.rating }]) : sbWithin(loadSupabase().then(sb => Promise.all([sb.rpc('my_rank'), sb.rpc('leaderboard', { p_limit: LB_LIMIT })])))
      .then(([m, b]) => { if (m.error || b.error) throw m.error || b.error; return [m, b]; });
    load().catch(load)   // a slow first page load: once more by itself before the error note
      .then(([m, b]) => { pf.real = { rank: m.data, rows: (b.data || []).map(r => ({ ...r, id: 'u_' + r.username })) }; })
      .catch(() => { pf.rankErr = true; })
      .then(() => { pf.patch = !pf.rankErr; renderProfile(); pf.patch = false; });
  }
  function pfMode() {
    if (pf.pstate) return pf.pstate;
    return ACCOUNT.user || hasStoredSession() ? 'signed' : 'guest';
  }
  // ?fakeauth= (localhost): a sample 7-day streak and a few duels, only shown, never saved over the real progress
  const pfFakeDays = () => Array.from({ length: 7 }, (_, i) => localDateStr(new Date(Date.now() - (6 - i) * 86400000)));
  const pfDays = () => FAKE_AUTH ? pfFakeDays() : PROGRESS.practiceDays || [];
  const PF_FAKE_DUELS = { recent: [{ opp: 'Azamat', my: 6, their: 4 }, { opp: 'Madina', my: 3, their: 5 }, { opp: 'Jasur', my: 7, their: 2 }], games: 3, won: 2, lost: 1, draw: 0 };
  function pfFirstDay() {
    const days = pfDays().slice().sort();
    const learnedAt = Object.values(PROGRESS.learned || {}).map(e => e && e.at).filter(Boolean);
    const fromLearned = learnedAt.length ? localDateStr(new Date(Math.min(...learnedAt))) : null;
    return [days[0], fromLearned].filter(Boolean).sort()[0] || null;
  }
  // the longest run of days kept (practice or a rest day), at least the live streak
  function pfBestStreak() {
    const set = new Set([...pfDays(), ...(PROGRESS.restDays || [])]);
    const days = [...set].sort();
    let best = 0, run = 0, prev = null;
    days.forEach(s => {
      const d = new Date(s + 'T12:00:00');
      run = prev && Math.round((d - prev) / 86400000) === 1 ? run + 1 : 1;
      best = Math.max(best, run); prev = d;
    });
    return Math.max(best, currentStreak());
  }
  function pfMonth(step) {
    const now = new Date(), first = pfFirstDay();
    let y = pf.y, m = pf.m + step;
    if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
    if (y > now.getFullYear() || (y === now.getFullYear() && m > now.getMonth())) return;
    const fd = first ? new Date(first + 'T12:00:00') : now;
    if (y < fd.getFullYear() || (y === fd.getFullYear() && m < fd.getMonth())) return;
    pf.y = y; pf.m = m;
    const cal = $('#pfCal');
    if (cal) { cal.outerHTML = pfCalHtml(); if (MOTION_OK) replay($('#pfCal .pf-cal-grid'), step > 0 ? 'is-next' : 'is-prev'); }
  }
  // a month of practice days (NEXT_MESSAGE_11 §1: calm, not a page of errors): the number sits in the
  // circle, a small mark under it — active = carnelian dot · perfect = carnelian disc + check · rest = zz
  // on a tint · missed = a quiet ring, nothing else · today = bold number + blue ring · before the first
  // day / future = a dim number, no ring
  function pfCalHtml() {
    const today = todayStr(), y = pf.y, m = pf.m, first = pfFirstDay() || today;
    const practiced = new Set(pfDays()), perfect = new Set(PROGRESS.perfectDays || []), rest = new Set(PROGRESS.restDays || []);
    const lead = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
    const names = t('streak.wd').split(',');
    const now = new Date(), isNow = y === now.getFullYear() && m === now.getMonth();
    const fd = new Date(first + 'T12:00:00'), isFirst = y === fd.getFullYear() && m === fd.getMonth();
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<li class="pf-blank" aria-hidden="true"></li>';
    for (let d = 1; d <= n; d++) {
      const s = localDateStr(new Date(y, m, d));
      const st = s > today ? 'future' : perfect.has(s) ? 'perfect' : practiced.has(s) ? 'active' : rest.has(s) ? 'rest' : s === today ? 'today' : s > first ? 'missed' : 'before';
      const mark = dayMark(st, 'pf-d-m');
      cells += `<li class="pf-d is-${st}${s === today ? ' is-now' : ''}" aria-label="${escapeAttr(fmtNum(d) + ': ' + t('tw.' + st))}"${s === today ? ' aria-current="date"' : ''}><span class="pf-d-c" aria-hidden="true"><b class="pf-d-n">${fmtNum(d)}</b>${mark}</span></li>`;
    }
    const title = new Date(y, m, 15).toLocaleDateString(LANG === 'ru' ? 'ru-RU' : 'en-GB', { month: 'long', year: 'numeric' });
    return `<div class="pf-cal" id="pfCal">
      <div class="pf-cal-top"><button type="button" class="pf-cal-nav fx-press" data-pf="prev" aria-label="${escapeAttr(t('pf.prev'))}"${isFirst ? ' disabled' : ''}>${icon('arrow-right', 'pf-flip')}</button>
        <b class="pf-cal-t">${escapeHtml(title)}</b>
        <button type="button" class="pf-cal-nav fx-press" data-pf="next" aria-label="${escapeAttr(t('pf.next'))}"${isNow ? ' disabled' : ''}>${icon('arrow-right')}</button></div>
      <ol class="pf-cal-wd" aria-hidden="true">${names.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ol>
      <ol class="pf-cal-grid" aria-label="${escapeAttr(title)}">${cells}</ol>
      <ul class="pf-lg" aria-hidden="true">${[['active', ''], ['perfect', icon('check', 'pf-d-m')], ['rest', ''], ['missed', ''], ['now', '']].map(([k, g]) => `<li><span class="pf-lg-s is-${k}">${g}</span>${escapeHtml(t('pf.lg.' + k))}</li>`).join('')}</ul>
    </div>`;
  }

  function renderProfile() {
    const v = $('#pfView');
    if (!v) return;
    const mode = pfMode(), guest = mode === 'guest', empty = mode === 'empty';
    const signed = !guest && mode !== 'empty' ? true : false;
    // me + the rating (sample data while LB_SAMPLE)
    let nick = ''; try { nick = localStorage.getItem(DUEL_NICK) || ''; } catch (e) {}
    const name = accName() || (guest || empty ? nick || t('pf.guestName') : t('lb.you'));
    const me = { name, id: 'u_me' };
    const sample = LB_SAMPLE && signed ? lbSample('') : null;
    if (signed && !sample && mode === 'signed') pfLoadRank();
    const real = !sample && signed && pf.real, rows = sample ? sample.rating : real ? real.rows : [];
    const myRow = rows.find(r => r.is_me) || null, rank = sample ? sample.myRank : real && real.rank && real.rank.place ? real.rank : null;
    const top1 = rank && rank.place === 1;
    const first = pfFirstDay(), since = first ? new Date(first + 'T12:00:00').toLocaleDateString(LANG === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    // local numbers
    const learned = empty ? 0 : Object.keys(PROGRESS.learned || {}).filter(id => WORD_IDS.has(id)).length;
    const qb = empty ? null : PROGRESS.quizBestRound;
    const sz = empty ? { played: 0, won: 0, maxStreak: 0 } : loadSozleStats();
    const bot = duBot(), rec = empty ? { recent: [], games: 0, won: 0, lost: 0, draw: 0 } : FAKE_AUTH ? PF_FAKE_DUELS : duRecord();
    const duelGames = rec.games, duelWins = rec.won, duelLost = rec.lost, duelDraws = rec.draw;
    const streak = empty ? 0 : FAKE_AUTH ? 7 : currentStreak(), best = empty ? 0 : pfBestStreak(), lit = !empty && (!!FAKE_AUTH || streakDoneToday());
    const mistakes = empty ? 0 : recentMistakes().length;
    const hist = rec.recent;
    let duelReview = []; try { duelReview = empty ? [] : JSON.parse(localStorage.getItem(DUEL_REVIEW) || '[]'); } catch (e) {}
    const loading = mode === 'loading', error = mode === 'error' || (signed && !sample && pf.rankErr);

    const block = `<div class="lb-block pf-block" aria-hidden="true"><i class="lb-haze"></i><i class="lb-lid"><i class="lb-lid-top"></i><i class="lb-lid-front"></i></i><i class="lb-spill"></i>${rank ? `<span class="lb-num${top1 ? ' is-gold' : ''}">${fmtNum(rank.place)}</span>` : ''}</div>`;
    const head = `<div class="ui-card pf-head">
      <div class="pf-stage"><span class="pf-av">${avatarHTML(me, 0, 'is-me' + (top1 ? ' is-first' : ''))}${top1 && lbHat() ? '<i class="lb-hat" aria-hidden="true"></i>' : ''}</span>${block}<div class="lb-floor pf-floor" aria-hidden="true"></div></div>
      <div class="pf-who">
        <span class="ui-kicker">${escapeHtml(t('pf.title'))}</span>
        <h1 class="pf-name">${loading ? '<span class="lb-skel pf-skel-name"></span>' : escapeHtml(name)}</h1>
        ${since ? `<p class="pf-since">${escapeHtml(t('pf.since', { date: since }))}</p>` : ''}
        <div class="pf-chips">${rank ? `<span class="pf-chip">${icon('rosette')}<b>${fmtNum(rank.rating)}${rank.provisional ? '?' : ''}</b></span><span class="pf-chip">#${fmtNum(rank.place)} ${escapeHtml(t('lb.of', { n: fmtNum(rank.players) }))}</span>` : ''}<span class="pf-chip${lit ? ' is-lit' : ''}">${icon('flame')}<b>${fmtNum(streak)}</b></span>${guest ? `<span class="pf-chip">${escapeHtml(t('pf.guestTag'))}</span>` : ''}</div>
      </div></div>`;

    const note = error ? `<div class="ui-card pf-note is-error" role="status">${icon('rotate-clockwise')}<span><b>${escapeHtml(t('pf.errorH'))}</b> ${escapeHtml(t('pf.errorP'))}</span><button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" data-pf="retry">${escapeHtml(t('lb.retry'))}</button></div>`
      : loading ? `<div class="ui-card pf-note" role="status"><span class="lb-skel pf-skel-dot"></span><span>${escapeHtml(t('pf.loading'))}</span></div>` : '';
    const guestCard = guest || empty ? `<div class="ui-card pf-guest"><div><h2 class="pf-h2">${escapeHtml(t('pf.guestH'))}</h2><p class="pf-p">${escapeHtml(t('pf.guestP'))}</p></div><div class="pf-guest-go"><button type="button" class="ui-btn ui-btn--primary fx-press" data-open-auth="create">${escapeHtml(t('auth.create'))}</button><button type="button" class="ui-link" data-open-auth="in">${escapeHtml(t('auth.signIn'))}</button></div></div>` : '';

    // the rating (signed in)
    let ratingCard = '';
    if (signed) {
      const waiting = !sample && !real && !pf.rankErr && mode === 'signed';   // the card keeps its place until my_rank() answers
      if (loading || waiting) ratingCard = `<div class="ui-card pf-card pf-rating"><span class="ui-kicker">${escapeHtml(t('pf.ratingH'))}</span><span class="lb-skel pf-skel-big"></span><span class="lb-skel pf-skel-bar"></span></div>`;
      else if (rank && myRow) {
        lb.tab = 'rating';
        const { above, k } = lbNeighbours(rows, myRow);
        const need = above ? above[k] - myRow[k] + 1 : 0;
        ratingCard = `<div class="ui-card pf-card pf-rating"><div class="pf-card-top"><span class="ui-kicker">${escapeHtml(t('pf.ratingH'))}</span><a class="ui-link" href="leaderboard.html">${escapeHtml(t('pf.openTop'))} ${icon('arrow-right')}</a></div>
          <p class="pf-big"><b class="pf-big-n">${fmtNum(rank.rating)}${rank.provisional ? '?' : ''}</b><span class="pf-big-l">#${fmtNum(rank.place)} ${escapeHtml(t('lb.of', { n: fmtNum(rank.players) }))}</span></p>
          ${above ? `<p class="pf-p">${escapeHtml(t('lb.toPass', { n: fmtNum(need), pts: plural(need, 'lb.pts'), name: above.username, place: fmtNum(above.place) }))}</p><span class="ui-bar lb-bar-to is-in" aria-hidden="true"><i style="--f:${lbBarFrac(rows, myRow)}"></i></span>` : ''}
          ${LB_SAMPLE ? `<p class="pf-sample">${escapeHtml(t('pf.sample'))}</p>` : ''}</div>`;
      } else if (real) {   // signed in, no rated answer yet
        ratingCard = `<div class="ui-card pf-card pf-rating"><div class="pf-card-top"><span class="ui-kicker">${escapeHtml(t('pf.ratingH'))}</span><a class="ui-link" href="leaderboard.html">${escapeHtml(t('pf.openTop'))} ${icon('arrow-right')}</a></div>
          <p class="pf-p">${escapeHtml(t('lb.noPlace'))}</p><a class="ui-btn ui-btn--ghost fx-press" href="quiz.html">${escapeHtml(t('lb.play'))} ${icon('arrow-right')}</a></div>`;
      }
    }
    // the streak: Odama-style block + the month calendar (carnelian is allowed here: it is the streak)
    const streakCard = `<div class="ui-card pf-card pf-streak"><div class="pf-streak-top">${obj3d('fire', 'pf-fire' + (lit ? ' is-warm' : ''), true)}
        <div class="pf-streak-t">${streak ? `<b class="pf-streak-n">${fmtNum(streak)}</b><span class="pf-streak-l">${escapeHtml(plural(streak, 'h.streakN'))}</span>` : `<b class="pf-streak-start">${escapeHtml(t('h.streakStart'))}</b>`}
          <span class="pf-best">${escapeHtml(t('pf.best', { n: fmtNum(best) }))}</span></div></div>
      ${pfCalHtml()}</div>`;
    // the stat tiles (ui.css 5f)
    // has = something to count (a lost duel still shows "0 won · 1 lost", not an invitation)
    const tile = (o, n, suffix, label, href, invite, has = !!n) => `<a class="ui-card h-tile fx-card fx-press" href="${href}">${FX_LAYERS}${o.startsWith('<') ? o : obj3d(o)}${has ? `<b class="h-num">${fmtNum(n)}${suffix}</b>` : `<b class="h-invite">${escapeHtml(invite)}</b>`}<span>${escapeHtml(label)}</span></a>`;
    const d30 = localDateStr(new Date(Date.now() - 29 * 86400000)), days30 = empty ? 0 : pfDays().filter(d => d >= d30).length;
    const todayN = empty ? 0 : wordsLearnedToday(), monday = parseDay(mondayOf(todayStr())).getTime();
    const weekN = Object.entries(PROGRESS.learned || {}).filter(([id, e]) => countsAsWord(id) && e && e.at >= monday).length;
    const szMini = '<span class="ui-obj pf-sz" aria-hidden="true"><span class="sz-word"><i class="g">S</i><i class="y">Ó</i><i>Z</i></span></span>';
    const tiles = `<div class="pf-tiles">
      ${tile('bulb', learned, '', t('h.total'), learned ? 'dictionary.html' : 'flashcards.html', t('h.firstWord'))}
      ${tile('trophy', qb ? qb.score : 0, qb ? '/' + qb.size : '', t('h.best'), 'quiz.html', t('h.firstRecord'))}
      ${signed ? tile('notebook', rank ? rank.rated_count || 0 : 0, '', (rank && rank.accuracy != null ? t('pf.ratedL', { p: fmtNum(rank.accuracy) }) : t('pf.ratedL0')), 'quiz.html', t('pf.firstRated')) : ''}
      ${tile(szMini, sz.won, '', t('pf.sozleL', { p: fmtNum(sz.played), s: fmtNum(sz.maxStreak || 0) }), 'game.html', t('pf.firstSozle'), sz.played > 0)}
      ${tile('calendar', todayN, '', t('h.today'), 'flashcards.html', t('h.startToday'))}
      ${tile('chat-bubble', duelWins, '', t('pf.duelsL', { l: fmtNum(duelLost) }), 'duel.html', t('pf.firstDuel'), duelGames > 0)}
    </div>${days30 ? `<div class="h-mini"><div><b>${fmtNum(days30)}</b><span>${escapeHtml(t('h.days30'))}</span></div><div><b>${fmtNum(weekN)}</b><span>${escapeHtml(t('h.weekLearned'))}</span></div></div>` : ''}`;
    const firstSteps = empty || (!learned && !qb && !sz.played && !duelGames) ? `<div class="ui-card pf-card pf-first"><span class="ui-kicker">${escapeHtml(t('pf.firstH'))}</span><ol class="pf-steps">
        <li><a class="pf-step" href="flashcards.html">${icon('sparkles')}<span>${escapeHtml(t('pf.step1'))}</span>${icon('arrow-right', 'pf-go')}</a></li>
        <li><a class="pf-step" href="quiz.html">${icon('bulb')}<span>${escapeHtml(t('pf.step2'))}</span>${icon('arrow-right', 'pf-go')}</a></li>
        <li><a class="pf-step" href="duel.html">${icon('robot')}<span>${escapeHtml(t('pf.step3'))}</span>${icon('arrow-right', 'pf-go')}</a></li></ol></div>` : '';
    // my mistakes
    const mistakesCard = `<div class="ui-card pf-card"><span class="ui-kicker">${escapeHtml(t('pf.mistakesH'))}</span>
      ${mistakes ? `<p class="pf-big"><b class="pf-big-n">${fmtNum(mistakes)}</b><span class="pf-big-l">${escapeHtml(t('pf.mistakesP', { words: plural(mistakes, 'h.words') }))}</span></p><a class="ui-btn ui-btn--primary fx-press" href="quiz.html?review=1">${escapeHtml(t('pf.review'))} ${icon('arrow-right')}</a>`
        : `<p class="pf-p">${escapeHtml(t('pf.noMistakes'))}</p>`}</div>`;
    // duels
    const duelsCard = `<div class="ui-card pf-card pf-duels"><div class="pf-card-top"><span class="ui-kicker">${escapeHtml(t('pf.duelsH'))}</span><a class="ui-link" href="duel.html">${escapeHtml(t('duel.h'))} ${icon('arrow-right')}</a></div>
      ${duelGames ? `<p class="pf-p">${escapeHtml(t(duelDraws ? 'pf.wld' : 'pf.wl', { w: fmtNum(duelWins), l: fmtNum(duelLost), d: fmtNum(duelDraws) }))} · <span class="pf-level">${escapeHtml(t('pf.botLevel', { n: fmtNum(bot.level) }))}</span></p>` : `<p class="pf-p">${escapeHtml(t('pf.noDuels'))}</p><a class="ui-btn ui-btn--primary fx-press" href="duel.html">${escapeHtml(t('pf.firstDuel'))} ${icon('arrow-right')}</a>`}
      ${hist.length ? `<ol class="du-recent-l pf-recent">${hist.map(h => {
        const res = duRes(h);
        return `<li class="du-rec">${avatarHTML({ name: h.opp, id: 'u_' + h.opp }, 36)}<span class="du-rec-t"><b class="du-rec-n">${escapeHtml(h.opp)}${h.bot ? ` <span class="du-bot-tag">${escapeHtml(t('duel.botTag'))}</span>` : ''}</b><span class="du-rec-s is-${res}">${escapeHtml(t('duel.' + res))} · ${fmtNum(h.my)} – ${fmtNum(h.their)}</span></span><a class="ui-btn ui-btn--ghost ui-btn--sm fx-press" href="duel.html?${h.bot ? 'bot' : 'vs'}=${encodeURIComponent(h.opp)}">${escapeHtml(t('duel.rematch'))}</a></li>`;
      }).join('')}</ol>` : ''}
      ${duelReview.length ? `<a class="ui-btn ui-btn--ghost ui-btn--block fx-press" href="quiz.html?review=duel">${icon('rotate-clockwise')} ${escapeHtml(t('pf.duelWords', { n: fmtNum(duelReview.length) }))}</a>` : ''}</div>`;
    // settings
    const seg = (key, cur, opts) => `<div class="pf-seg" role="group">${opts.map(([val, label]) => `<button type="button" class="pf-seg-b" data-pf="${key}" data-val="${val}" aria-pressed="${String(cur) === String(val)}">${escapeHtml(label)}</button>`).join('')}</div>`;
    const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    const settings = `<div class="ui-card pf-card pf-settings"><span class="ui-kicker">${escapeHtml(t('pf.settingsH'))}</span>
      <div class="pf-set"><span class="pf-set-l">${escapeHtml(t('pf.goal'))}</span>${seg('goal', PROGRESS.goal || PLAN_GOALS.regular, Object.entries(PLAN_GOALS).map(([k, n]) => [n, t('td.g.' + k)]))}</div>
      <div class="pf-set"><span class="pf-set-l">${escapeHtml(t('pf.ansLang'))}</span>${seg('alang', quizLangPicked() || LANG, [['en', t('quiz.ansEn')], ['ru', t('quiz.ansRu')]])}</div>
      <div class="pf-set"><span class="pf-set-l">${escapeHtml(t('pf.theme'))}</span>${seg('theme', theme, [['dark', t('pf.dark')], ['light', t('pf.light')]])}</div>
      <div class="pf-set"><span class="pf-set-l">${escapeHtml(t('pf.uiLang'))}</span>${seg('ulang', LANG, [['en', 'English'], ['ru', 'Русский']])}</div>
      ${signed && !loading ? `<div class="pf-account"><span class="pf-set-l">${escapeHtml(t('pf.accountH'))}</span>
        ${pf.rename ? `<form class="pf-rename" novalidate><label class="pf-rename-l" for="pfName">${escapeHtml(t('pf.rename'))}</label>
            <input class="ui-input" id="pfName" autocomplete="nickname" autocapitalize="off" spellcheck="false" value="${escapeAttr(pf.rename.val)}" aria-describedby="pfNameHint pfNameErr"${pfNameErr() ? ' aria-invalid="true"' : ''}>
            <small id="pfNameHint">${escapeHtml(t(pf.rename.spaced ? 'name.spaces' : 'pf.nameRules'))}</small><p class="field-err" id="pfNameErr" role="alert"${pfNameErr() ? '' : ' hidden'}>${escapeHtml(pfNameErr())}</p>
            <div class="pf-row"><button type="submit" class="ui-btn ui-btn--primary ui-btn--sm fx-press"${pf.rename.busy ? ' disabled' : ''}>${escapeHtml(t('pf.nameSave'))}</button><button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" data-pf="rename-no">${escapeHtml(t('profile.cancel'))}</button></div></form>`
          : pf.confirmDel ? `<p class="pf-warn">${escapeHtml(t('profile.deleteConfirm'))}</p><div class="pf-row"><button type="button" class="ui-btn ui-btn--sm fx-press pf-danger" data-pf="delete-yes">${escapeHtml(t('profile.deleteYes'))}</button><button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" data-pf="delete-no">${escapeHtml(t('profile.cancel'))}</button></div>`
          : `<div class="pf-row">${RENAME_ON ? `<button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" data-pf="rename">${escapeHtml(t('pf.rename'))}</button>` : ''}<button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" data-pf="signout">${escapeHtml(t('profile.signOut'))}</button><button type="button" class="ui-link pf-del" data-pf="delete">${escapeHtml(t('profile.delete'))}</button></div>`}</div>` : ''}
    </div>`;
    if (v.firstChild) v.classList.add('no-enter');   // the cards come in once per page load (§3)
    const html = `${head}${note}${guestCard}<div class="pf-grid"><div class="pf-main">${ratingCard}${streakCard}${firstSteps}${tiles}</div><aside class="pf-side">${mistakesCard}${duelsCard}${settings}</aside></div>`;
    if (!pf.patch || !v.firstChild) { setHTML(v, html); return; }
    // the rating has arrived: only its parts change, the page is not drawn again
    const d = document.createElement('div');
    d.innerHTML = html;
    ['.pf-av', '.pf-block', '.pf-chips', '.pf-rating', '.pf-tiles > a:nth-child(3)'].forEach(sel => {
      const a = $(sel, v), b = $(sel, d);
      if (a && b) a.replaceWith(b);
    });
    v.__html = html;
  }

  async function pfClick(e) {
    const b = e.target.closest('[data-pf]');
    if (!b) return;
    const act = b.dataset.pf, val = b.dataset.val;
    if (act === 'prev') pfMonth(-1);
    if (act === 'next') pfMonth(1);
    if (act === 'retry' && !ACCOUNT.user && hasStoredSession() && !pf.pstate) { location.reload(); return; }
    if (act === 'retry') { pf.pstate = ''; pf.rankErr = false; pf.rankFor = null; renderProfile(); }
    if (act === 'goal') { PROGRESS.goal = +val; saveProgress(); renderProfile(); }
    if (act === 'alang') { try { localStorage.setItem(QUIZ_LANG_KEY, val); } catch (er) {} renderProfile(); }
    if (act === 'theme' && document.documentElement.dataset.theme !== val && $('#uiTheme')) { $('#uiTheme').click(); renderProfile(); }
    if (act === 'ulang' && LANG !== val) setLang(val);
    if (act === 'delete') { pf.confirmDel = true; renderProfile(); }
    if (act === 'delete-no') { pf.confirmDel = false; renderProfile(); }
    if (act === 'signout' || act === 'delete-yes') {
      b.disabled = true;
      try {
        const sb = await loadSupabase();
        if (act === 'delete-yes') { const { error } = await sb.rpc('delete_account'); if (error) throw error; }
        await sb.auth.signOut({ scope: 'local' });
      } catch (err) {
        b.disabled = false;
        if (act === 'delete-yes') { b.textContent = authError(err); return; }
        try { localStorage.removeItem(SB_STORE); } catch (e2) {}
      }
      pf.confirmDel = false;
      onSignedOut();
      renderProfile();
    }
    if (act === 'rename' && RENAME_ON) { pf.rename = { val: accName(), err: '' }; renderProfile(); $('#pfName').select(); }
    if (act === 'rename-no') pfRenameClose();
  }
  function pfRenameClose() { pf.rename = null; renderProfile(); const b = $('[data-pf="rename"]'); if (b) b.focus(); }
  const pfNameErr = () => { const r = pf.rename; return r.err ? t(r.err) : r.left ? nameProblem(r.val) : ''; };
  // the server's rules (username_ok, set_username) decide; the same check here only saves a trip. Its errors
  // show under the field. ?fakeauth=1 gets faked answers: "taken" / "many" = that error, anything else is accepted
  async function pfRenameSave() {
    const r = pf.rename, f = $('#pfName');
    if (r.busy) return;
    nameSpaces(f, true);
    const next = r.val = f.value;
    if (next === accName()) { pfRenameClose(); return; }
    r.err = ''; r.left = true;
    fieldError(f, pfNameErr());
    if (pfNameErr()) { f.focus(); return; }
    r.busy = true;
    try {
      if (FAKE_AUTH) {
        if (/^(taken|many)$/i.test(next)) throw new Error(/^t/i.test(next) ? 'username_taken' : 'too_many_changes');
        ACCOUNT.profile.username = next;
      } else {
        const { error } = await sbWithin(loadSupabase().then(sb => sb.rpc('set_username', { p_name: next })));
        if (error) throw error;
        ACCOUNT.profile = { ...ACCOUNT.profile, username: next };
        writeJSON(PROFILE_CACHE, ACCOUNT.profile);
      }
      pf.rename = null; renderAuthBtn(); pfRenameClose();
    } catch (err) {
      r.busy = false; r.err = /too_many/.test(err.message || '') ? 'pf.nameMany' : /bad_name/.test(err.message || '') ? 'auth.err.nameFormat' : /username_taken/.test(err.message || '') ? 'auth.err.taken' : 'auth.err.network';
      renderProfile(); const f2 = $('#pfName'); if (f2) { fieldError(f2, pfNameErr()); f2.focus(); }   // the page may be unchanged for setHTML, the field is not
    }
  }
