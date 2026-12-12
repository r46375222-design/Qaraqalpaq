// leaderboard.html — the Top. Loaded after core.js, whose names it uses (one shared scope, no build step; see the top of core.js).
'use strict';

  // ===== LEADERBOARD (D2 v2, NEXT_MESSAGE_9; leaderboard.html + css/leaderboard.css) =====
  // Reference (Musa's pick for the PHONE board): Yashar Rakei "Breathr — Leaderboard (Dark)".
  // Top: the title | a 44px switch with a glassy thumb + my two chips (streak, rating). Then the HERO:
  // a CSS-only 3D podium (2 – 1 – 3) — solid near-black boxes, a separate glowing blue lid that
  // overhangs, light spilling up behind the avatars and down the front, a big blue light behind,
  // a dark floor with a highlight line and a reflection; #1 wears the qalpaq (?lbhat=0 = without).
  // Then the list (20 rows + "Show more"; desktop: place · avatar · name / streak · answers · this
  // week's change · rating · Duel; phones: avatar · name / streak · rating · Duel), my row with a blue
  // edge (pinned when outside the shown rows); desktop: a sticky side column "My place" (progress to
  // the next place, Play a rated quiz) + "How the rating works"; phones: a compact bar at the bottom.
  // Motion (once per page load, ~1.2 s): blocks rise 3 → 2 → 1, lids light up as they land, avatars
  // drop in, the hat lands last, numbers count up, rows slide in; a tab switch slides the thumb,
  // cross-fades the podium and moves the rows to their new places (FLIP). Reduced motion: none.
  // DATA: leaderboard() / leaderboard_week() / my_rank() (03_rating.sql, live since 2026-12-11): real
  // rows only. ?lb=sample shows the SAMPLE players (design reviews only, clearly labelled); ?lb=loading|
  // empty|few|error|guest|me-out = every state on sample data.
  
  const LB_DUEL = true;      // the "Duel" pill opens duel.html?vs=<name> (a real friend invite; a bot only with DUEL_MOCK)

  function initLeaderboardPage() {
    $$('.lb-tab').forEach(b => b.addEventListener('click', () => {
      if (lb.tab === b.dataset.tab) return;
      lb.tab = b.dataset.tab; lb.shown = LB_PAGE;
      renderLB({ flip: true });
    }));
    $('#lbPage').addEventListener('click', e => {
      if (e.target.closest('[data-lb-retry]')) lbLoad();
      if (e.target.closest('[data-lb-more]')) { lb.shown += LB_PAGE; renderLB(); }
      if (e.target.closest('[data-lb-me]')) {
        const row = $('#lbList .lb-row.is-me:not(.is-pinned)');
        if (row) { row.scrollIntoView({ block: 'center', behavior: MOTION_OK ? 'smooth' : 'instant' }); replay(row, 'is-ping'); }
      }
    });
    LANG_REDRAW.push(() => renderLB());
    ACCOUNT_REDRAW.push(() => { if (LB_SAMPLE || lb.who === accUid()) renderLB(); else if (!lb.busy) lbLoad(); });   // a load in flight looks again when it ends
    PROGRESS_REDRAW.push(() => renderLB());
    addEventListener('resize', () => { lbThumb(); lbWatchMe(); }, { passive: true });
    setInterval(lbCountdown, 30000);
    lbLoad();
  }
  function lbVariant() { try { return LB_SAMPLE ? new URLSearchParams(location.search).get('lb') || '' : ''; } catch (e) { return ''; } }
  const lbGuest = () => LB_SAMPLE ? lbVariant() === 'guest' : !ACCOUNT.user && !hasStoredSession();

  async function lbLoad() {
    if (!lb.data) { lb.status = 'loading'; renderLB(); }   // a reload (account change) keeps the board on screen
    if (LB_SAMPLE) {
      const v = lbVariant();
      if (v === 'loading') return;   // stays a skeleton (test switch)
      await new Promise(r => setTimeout(r, 300));
      if (v === 'error') { lb.status = 'error'; renderLB(); return; }
      lb.data = lbSample(v); lb.status = 'ok'; renderLB(); return;
    }
    lb.busy = true;
    try {
      const sb = await sbWithin(loadSupabase());
      const [a, w, m] = await sbWithin(Promise.all([
        sb.rpc('leaderboard', { p_limit: LB_LIMIT }), sb.rpc('leaderboard_week', { p_limit: LB_LIMIT }),
        accountReady.then(() => { lb.who = accUid(); return lb.who ? sb.rpc('my_rank') : { data: null }; }),   // who is here decides it, so wait for that
      ]));
      if (a.error || w.error) throw a.error || w.error;
      const withId = r => ({ ...r, id: 'u_' + r.username });
      lb.data = { rating: (a.data || []).map(withId), week: (w.data || []).map(withId), myRank: m.data || null };
      lb.status = 'ok';
    } catch (e) { lb.status = 'error'; }
    lb.busy = false;
    if (lb.status === 'ok' && lb.who !== accUid()) { lbLoad(); return; }   // signed in / out meanwhile
    renderLB();
  }
  const lbQ = r => r.provisional ? `<span class="lb-q" title="${escapeAttr(t('profile.provisional'))}">?</span>` : '';
  const lbNum = r => fmtNum(lb.tab === 'week' ? r.points : r.rating);
  const lbChange = (v, cls) => `<span class="${cls} ${v > 0 ? 'is-up' : v < 0 ? 'is-down' : 'is-zero'}">${v ? (v > 0 ? '+' : '−') + fmtNum(Math.abs(v)) : '—'}</span>`;
  const lbDuel = r => LB_DUEL && !r.is_me ? `<a class="ui-btn ui-btn--ghost ui-btn--sm lb-duel" href="duel.html?vs=${encodeURIComponent(r.username)}" aria-label="${escapeAttr(t('lb.duelWith', { name: r.username }))}">${escapeHtml(t('lb.duel'))}</a>` : '<span class="lb-duel-x" aria-hidden="true"></span>';

  function renderLB(opts = {}) {
    const page = $('#lbPage');
    if (!page) return;
    $('#lbSample').hidden = !LB_SAMPLE;
    $$('.lb-tab').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === lb.tab));
    page.dataset.tab = lb.tab;
    lbThumb();
    $('#lbSub').textContent = t(lb.tab === 'week' ? 'lb.subWeek' : 'lb.subRating');
    const guest = lbGuest(), my = lb.data && lb.data.myRank;
    const sN = currentStreak(), lit = streakDoneToday();
    setHTML($('#lbChips'), `<span class="lb-chip${lit ? ' is-lit' : ''}" title="${escapeAttr(t('lb.chipStreak', { n: fmtNum(sN) }))}">${icon('flame')}<b>${fmtNum(sN)}</b></span>`
      + `<span class="lb-chip" title="${escapeAttr(t('lb.chipRating', { n: my && !guest ? fmtNum(my.rating) : '—' }))}">${icon('rosette')}<b>${my && !guest ? fmtNum(my.rating) + (my.provisional ? '?' : '') : '—'}</b></span>`);

    const podium = $('#lbPodium'), list = $('#lbList'), side = $('#lbMe'), bar = $('#lbBar');
    page.setAttribute('aria-busy', lb.status === 'loading');
    if (lb.status !== 'ok') {
      bar.hidden = true; setHTML(side, '');
      if (lb.status === 'loading') {
        setHTML(podium, lbPodiumHtml([null, null, null], true));
        setHTML(list, `<p class="lb-list-h">${escapeHtml(t('lb.loading'))}</p><ol class="lb-rows">${Array.from({ length: 6 }, () => `<li class="lb-row is-skel"><span class="lb-skel lb-skel-n"></span><span class="lb-skel lb-skel-av"></span><span class="lb-skel lb-skel-t"></span></li>`).join('')}</ol>`);
      } else {
        setHTML(podium, lbPodiumHtml([null, null, null], false));
        setHTML(list, `<div class="lb-note" role="status">${icon('rotate-clockwise')}<span>${escapeHtml(t('lb.offline'))}</span><button type="button" class="ui-btn ui-btn--ghost ui-btn--sm fx-press" data-lb-retry>${escapeHtml(t('lb.retry'))}</button></div>`);
      }
      return;
    }
    // FLIP, part 1: where every row is now
    const before = new Map();
    if (opts.flip && MOTION_OK) $$('#lbList .lb-row[data-id]:not(.is-pinned)').forEach(r => before.set(r.dataset.id, r.getBoundingClientRect().top));

    const rows = (lb.tab === 'week' ? lb.data.week : lb.data.rating) || [];
    const inTop = rows.filter(r => r.place <= LB_LIMIT);
    const meRow = rows.find(r => r.is_me) || null;
    setHTML(podium, lbPodiumHtml([inTop[0] || null, inTop[1] || null, inTop[2] || null], false));
    if (inTop.length < 3) {
      const go = guest ? `<button type="button" class="ui-btn ui-btn--primary fx-press" data-open-auth="create">${escapeHtml(t('auth.signIn'))}</button>`
        : `<a class="ui-btn ui-btn--primary fx-press" href="quiz.html">${escapeHtml(t('lb.play'))} ${icon('arrow-right')}</a>`;
      setHTML(list, `<div class="lb-state lb-first">${bigIcon('trophy')}<h2>${escapeHtml(t(meRow ? 'lb.firstH' : 'lb.emptyH'))}</h2><p>${escapeHtml(t(meRow ? 'lb.firstP' : guest ? 'lb.emptyP' : 'lb.emptyPin'))}</p><div class="lb-first-go">${go}<a class="ui-btn ui-btn--ghost fx-press" href="duel.html?friend=1">${icon('link')} ${escapeHtml(t('lb.challenge'))}</a></div></div>`);
    } else {
      const rest = inTop.slice(3), shown = rest.slice(0, lb.shown), more = rest.length - shown.length;
      const meShown = meRow && shown.includes(meRow);
      setHTML(list, `<h2 class="lb-list-h">${escapeHtml(t('lb.players'))}</h2><ol class="lb-rows">${shown.map((r, i) => lbRowHtml(r, i)).join('')}</ol>`
        + (more > 0 ? `<button type="button" class="ui-btn ui-btn--ghost ui-btn--block fx-press lb-more" data-lb-more>${escapeHtml(t('lb.showMore'))} <span class="lb-more-n">(${fmtNum(more)})</span></button>` : '')
        + (meRow && !meShown && meRow.place > 3 ? `<ol class="lb-rows lb-pin" aria-label="${escapeAttr(t('lb.myPlace'))}">${lbRowHtml(meRow, 0, true)}</ol>` : ''));
    }
    setHTML(side, lbMeHtml(guest, my, rows, meRow) + lbHowHtml());
    setHTML(bar, lbBarHtml(guest, rows, meRow));
    bar.hidden = guest && inTop.length < 3;   // the invitation card already says "Sign in"; the bar would cover it
    lbCountdown();
    lbWatchMe();

    // the entrance, once per page load
    if (!lb.entered) {
      lb.entered = true;
      if (MOTION_OK) {
        page.classList.add('lb-enter');
        $$('[data-count]', page).forEach(el => lbCount(el));
        setTimeout(() => page.classList.remove('lb-enter'), 2200);
      }
    } else if (opts.flip && MOTION_OK) {
      replay(podium, 'lb-xfade');
      // FLIP, part 2: rows that stayed move from their old place to the new one; new rows fade in
      $$('#lbList .lb-row[data-id]:not(.is-pinned)').forEach(r => {
        const old = before.get(r.dataset.id);
        if (old === undefined) { replay(r, 'is-new'); return; }
        const dy = old - r.getBoundingClientRect().top;
        if (!dy) return;
        r.style.transition = 'none';
        r.style.transform = `translateY(${dy}px)`;
        void r.offsetWidth;
        r.style.transition = 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1)';
        r.style.transform = '';
        r.addEventListener('transitionend', () => { r.style.transition = ''; }, { once: true });
      });
    }
  }

  // "my place" (the side card, the phone bar) steps aside while my own row or podium seat is on screen
  let lbMeIO = null;
  function lbWatchMe() {
    if (lbMeIO) lbMeIO.disconnect();
    const side = $('#lbMe'), bar = $('#lbBar'), card = $('.lb-me', side);
    const row = lb.status === 'ok' && ($('#lbPodium .lb-seat.is-me .lb-seat-top') || $('#lbList .lb-row.is-me:not(.is-pinned)'));
    const off = on => { side.classList.toggle('is-off', on); bar.classList.toggle('is-off', on); };
    if (!row) { off(false); return; }
    if (card) side.style.setProperty('--me-h', card.offsetHeight + 14 + 'px');   // "How the rating works" moves up by the card + the gap
    const under = bar.offsetHeight ? Math.max(0, Math.round(innerHeight - bar.getBoundingClientRect().top)) : 0;   // behind the phone bar = not seen
    lbMeIO = new IntersectionObserver(es => off(es[es.length - 1].isIntersecting), { rootMargin: `-70px 0px -${under}px`, threshold: 0.6 });
    lbMeIO.observe(row);
  }

  // numbers count up over 700 ms (tabular figures, so nothing jitters)
  function lbCount(el) {
    const to = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now();
    if (!to) return;
    const step = now => { const k = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtNum(Math.round(to * e)) + suf; if (k < 1) requestAnimationFrame(step); };
    el.textContent = fmtNum(0) + suf;
    requestAnimationFrame(step);
  }
  // the switch's thumb sits under the active tab (transform only: both tabs are one width)
  function lbThumb() {
    const seg = $('.lb-seg');
    if (seg) seg.style.setProperty('--x', lb.tab === 'week' ? 1 : 0);
  }

  function lbRowHtml(r, i, pinned) {
    const week = lb.tab === 'week';
    return `<li class="lb-row${r.is_me ? ' is-me' : ''}${pinned ? ' is-pinned' : ''}" data-id="${escapeAttr(r.id)}" style="--i:${Math.min(i, 10)}"${r.is_me ? ' aria-current="true"' : ''}>
      <span class="lb-place" aria-label="${escapeAttr(t('lb.place', { n: fmtNum(r.place) }))}">${fmtNum(r.place)}</span>
      ${avatarHTML({ name: r.username, id: r.id }, 40, r.is_me ? 'is-me' : '')}
      <span class="lb-who"><b class="lb-name">${escapeHtml(r.username)}${r.is_me ? ` <span class="lb-you">${escapeHtml(t('lb.you'))}</span>` : ''}</b>
        <span class="lb-meta"><span class="lb-st${r.streak ? ' is-on' : ''}" title="${escapeAttr(t('lb.streak', { n: fmtNum(r.streak) }))}">${icon('flame')}${fmtNum(r.streak)}</span><span class="lb-dot" aria-hidden="true">·</span><span class="lb-ans">${escapeHtml(t('lb.answersN', { n: fmtNum(r.rated_count), answers: plural(r.rated_count, 'lb.ans') }))}</span><span class="lb-mval">${week ? `${lbNum(r)} ${escapeHtml(plural(r.points, 'lb.pts'))}` : lbNum(r) + lbQ(r)}</span>${week ? `<span class="lb-dot lb-mchg-dot" aria-hidden="true">·</span>${lbChange(r.week_change, 'lb-mchg')}` : ''}</span></span>
      <span class="lb-chg-w">${lbChange(r.week_change, 'lb-chg')}<small>${escapeHtml(t('lb.thisWeek'))}</small></span>
      <span class="lb-val">${lbNum(r)}${week ? `<small>${escapeHtml(plural(r.points, 'lb.pts'))}</small>` : lbQ(r)}</span>
      ${lbDuel(r)}
    </li>`;
  }

  // the 3D podium: seats in DOM order 1, 2, 3 (read in that order), shown 2 – 1 – 3 by CSS
  function lbPodiumHtml(seats, skel) {
    const hat = lbHat();
    return `<div class="lb-light" aria-hidden="true"></div><ol class="lb-podium${skel ? ' is-skel' : ''}" aria-label="${escapeAttr(t('lb.top3'))}">${seats.map((r, i) => {
      const n = i + 1, block = `<div class="lb-block" aria-hidden="true"><i class="lb-haze"></i><i class="lb-lid"><i class="lb-lid-top"></i><i class="lb-lid-front"></i></i><i class="lb-spill"></i><span class="lb-num${n === 1 ? ' is-gold' : ''}">${n}</span></div>`;
      if (!r) return `<li class="lb-seat is-${n} is-empty"><div class="lb-seat-top">${skel ? '<span class="lb-skel lb-skel-pav"></span><span class="lb-skel lb-skel-name"></span>' : `<span class="lb-pav"><span class="lb-open" aria-hidden="true"></span></span><b class="lb-pname is-open">${escapeHtml(t('lb.open'))}</b>`}</div>${block}</li>`;
      const val = lb.tab === 'week' ? r.points : r.rating, suf = lb.tab === 'week' ? '' : (r.provisional ? '?' : '');
      return `<li class="lb-seat is-${n}${r.is_me ? ' is-me' : ''}"><div class="lb-seat-top">
        <span class="lb-pav">${avatarHTML({ name: r.username, id: r.id }, 0, (n === 1 ? 'is-first' : '') + (r.is_me ? ' is-me' : ''))}${n === 1 && hat ? '<i class="lb-hat" aria-hidden="true"></i>' : ''}</span>
        <b class="lb-pname">${escapeHtml(r.username)}</b>
        <span class="lb-pval"><b class="lb-pn" data-count="${val}" data-suffix="${suf}">${fmtNum(val)}${suf}</b>${lb.tab === 'week' ? ` ${escapeHtml(plural(r.points, 'lb.pts'))}` : ''}</span>
      </div>${block}</li>`;
    }).join('')}</ol><div class="lb-floor" aria-hidden="true"></div>`;
  }

  // card 1: my place (or how to get on the board)
  function lbMeHtml(guest, my, rows, me) {
    if (guest) {
      return `<div class="ui-card lb-me lb-me-guest"><span class="ui-kicker">${escapeHtml(t('lb.myPlace'))}</span><h2>${escapeHtml(t('lb.signH'))}</h2>
        <ul class="lb-gets"><li>${icon('rosette')}<span>${escapeHtml(t('lb.get1'))}</span></li><li>${icon('flame')}<span>${escapeHtml(t('lb.get2'))}</span></li><li>${icon('users-s')}<span>${escapeHtml(t('lb.get3'))}</span></li></ul>
        <button type="button" class="ui-btn ui-btn--primary ui-btn--block fx-press" data-open-auth="create">${escapeHtml(t('auth.create'))}</button>
        <button type="button" class="ui-link lb-me-in" data-open-auth="in">${escapeHtml(t('auth.signIn'))}</button></div>`;
    }
    const week = lb.tab === 'week', name = lbMyName();
    const place = my && (week ? my.week_place : my.place), total = my && (week ? my.week_players : my.players);
    const { above, below, k } = lbNeighbours(rows, me);
    let prog = '';
    if (me && above) {
      const need = above[k] - me[k] + 1, lo = below ? below[k] : Math.max(0, me[k] - (above[k] - me[k])), frac = Math.max(0.04, Math.min(1, (me[k] - lo) / Math.max(1, above[k] - lo)));
      prog = `<div class="lb-prog"><p>${escapeHtml(t('lb.toPass', { n: fmtNum(need), pts: plural(need, 'lb.pts'), name: above.username, place: fmtNum(above.place) }))}</p><span class="ui-bar lb-bar-to is-in" aria-hidden="true"><i style="--f:${frac.toFixed(3)}"></i></span></div>`;
    } else if (me && below) {
      const ahead = me[k] - below[k];
      prog = `<div class="lb-prog is-top"><p>${escapeHtml(t('lb.onTop', { n: fmtNum(ahead), pts: plural(ahead, 'lb.pts'), name: below.username }))}</p><span class="ui-bar lb-bar-to is-in" aria-hidden="true"><i style="--f:1"></i></span></div>`;
    }
    const prov = my && my.provisional ? `<small class="lb-prov">${escapeHtml(t('lb.provMore', { n: fmtNum(Math.max(1, 20 - (my.rated_count || 0))), answers: plural(Math.max(1, 20 - (my.rated_count || 0)), 'lb.ans') }))}</small>` : '';
    return `<div class="ui-card lb-me"><span class="ui-kicker">${escapeHtml(t('lb.myPlace'))}</span>
      <div class="lb-me-who">${avatarHTML({ name, id: 'u_me' }, 48, 'is-me')}<b class="lb-me-name">${escapeHtml(name)}</b><span class="lb-you">${escapeHtml(t('lb.you'))}</span></div>
      ${place ? `<p class="lb-me-place"><b class="lb-me-n">#<span data-count="${place}">${fmtNum(place)}</span></b><span class="lb-me-of">${escapeHtml(t('lb.of', { n: fmtNum(total) }))}</span></p>` : `<p class="lb-me-none">${escapeHtml(t('lb.noPlace'))}</p>`}
      ${prog}
      <div class="lb-me-facts">
        <div class="lb-fact"><b class="lb-fact-n">${my ? `<span data-count="${my.rating}" data-suffix="${my.provisional ? '?' : ''}">${fmtNum(my.rating)}${my.provisional ? '?' : ''}</span>` : '—'}</b><span class="lb-fact-l">${escapeHtml(t('lb.ratingL'))}</span>${prov}</div>
        <div class="lb-fact"><b class="lb-fact-n">${my ? `<span data-count="${my.week_points}">${fmtNum(my.week_points)}</span>` : '—'}</b><span class="lb-fact-l">${escapeHtml(t('lb.weekL'))}</span></div>
      </div>
      <a class="ui-btn ui-btn--primary ui-btn--block fx-press" href="quiz.html">${escapeHtml(t('lb.play'))} ${icon('arrow-right')}</a></div>`;
  }
  // card 2: how the rating works (the real rules of 03_rating.sql) + the weekly reset countdown
  function lbHowHtml() {
    return `<div class="ui-card lb-how"><span class="ui-kicker">${escapeHtml(t('lb.howH'))}</span><ul class="lb-how-l">
      <li>${icon('rosette')}<span>${escapeHtml(t('lb.how1'))}</span></li><li>${icon('sparkles')}<span>${escapeHtml(t('lb.how2'))}</span></li><li>${icon('rotate-clockwise')}<span>${escapeHtml(t('lb.how3'))}</span></li></ul>
      ${lb.tab === 'week' ? `<p class="lb-reset" id="lbReset"></p>` : ''}</div>`;
  }
  // "Resets Monday 00:00 Tashkent — in 2d 14h" (Tashkent = UTC+5, no daylight saving)
  function lbCountdown() {
    const el = $('#lbReset');
    if (!el) return;
    const now = Date.now(), tk = new Date(now + 5 * 3600000);   // Tashkent wall clock, read with getUTC*
    const daysTo = ((8 - tk.getUTCDay()) % 7) || 7;
    const next = Date.UTC(tk.getUTCFullYear(), tk.getUTCMonth(), tk.getUTCDate() + daysTo) - 5 * 3600000;
    const m = Math.max(0, Math.round((next - now) / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    el.textContent = t('lb.resets', { t: d ? t('lb.dh', { d: fmtNum(d), h: fmtNum(h) }) : t('lb.hm', { h: fmtNum(h), m: fmtNum(m % 60) }) });
  }
  // phones: a compact bar above the tab-bar space — my place, rating, a mini bar to the next place
  function lbBarHtml(guest, rows, me) {
    if (guest) return `<div class="lb-bar-in is-guest"><span class="lb-bar-t">${escapeHtml(t('lb.signH'))}</span><button type="button" class="ui-btn ui-btn--primary ui-btn--sm fx-press" data-open-auth="create">${escapeHtml(t('auth.signIn'))}</button></div>`;
    if (!me) return '';
    const { above, k } = lbNeighbours(rows, me), need = above ? above[k] - me[k] + 1 : 0;
    return `<button type="button" class="lb-bar-in" data-lb-me aria-label="${escapeAttr(t('lb.myPlace'))}">
      ${avatarHTML({ name: me.username, id: me.id }, 36, 'is-me')}
      <span class="lb-bar-place">#${fmtNum(me.place)}</span>
      <span class="lb-bar-mid"><span class="lb-bar-t">${above ? escapeHtml(t('lb.toPlace', { n: fmtNum(need), place: fmtNum(above.place) })) : escapeHtml(t('lb.onTopShort'))}</span><span class="ui-bar lb-bar-to is-in" aria-hidden="true"><i style="--f:${lbBarFrac(rows, me)}"></i></span></span>
      <span class="lb-bar-val">${lbNum(me)}${lb.tab === 'week' ? '' : lbQ(me)}</span></button>`;
  }
