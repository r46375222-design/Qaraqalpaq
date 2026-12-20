// The translator of Home and Dictionary: word index, phrasebook, sentence engine, missed-query log. Loaded after core.js
// (shared names, see its top) and before the page's own file; the engine itself (kaa-*.js) comes later, loadSentenceEngine().
'use strict';

  // ===== TRANSLATOR (dictionary-based, no external APIs) =====
  let TRANS_INDEX = null;   // exact-match maps: kk/en/ru → Map(foldedKey → [words])
  let SEARCH_KEYS = null;   // per-word folded keys for suggestion scans
  // WORD FORMS (Musa, 2026-10-10) — NO GRAMMAR, only the way from a form back to a word the
  // dictionary has. en: base verb ("go") → the "To go" entries; ru: infinitive ("любить") →
  // the entries of that verb. Filled by buildTranslatorIndex(); see lookupForm().
  let FORM_INDEX = null;    // { en: Map(base → {lemma, words}), ru: Map(infinitive → {lemma, words}) }

  function buildTranslatorIndex() {
    TRANS_INDEX = { kk: new Map(), en: new Map(), ru: new Map() };
    SEARCH_KEYS = [];
    const add = (map, key, w) => {
      const arr = map.get(key);
      if (arr) { if (!arr.includes(w)) arr.push(w); }
      else map.set(key, [w]);
    };
    FORM_INDEX = { en: new Map(), ru: new Map() };
    const addForm = (map, key, lemma, w) => {
      const e = map.get(key);
      if (!e) map.set(key, { lemma, words: [w] });
      else if (!e.words.includes(w)) e.words.push(w);
    };
    // "Excuse me / Sorry (polite)" → ["Excuse me", "Sorry"], as written
    const shownVariants = s => String(s || '').replace(/\([^)]*\)/g, ' ').split(/[\/,;]/).map(x => x.trim()).filter(Boolean);
    WORDS.forEach(w => {
      textVariants(w.kk).forEach(k => add(TRANS_INDEX.kk, k, w));
      textVariants(w.en).forEach(k => add(TRANS_INDEX.en, k, w));
      textVariants(w.ru).forEach(k => add(TRANS_INDEX.ru, k, w));
      SEARCH_KEYS.push({ w, kk: foldKey(w.kk), en: foldKey(w.en), ru: foldKey(w.ru) });
      // a verb = an entry whose English is "To …" (147 of them); only verbs get forms,
      // nouns never (too many false hits)
      const enVerbs = shownVariants(w.en).filter(v => /^to\s/i.test(v));
      if (!enVerbs.length) return;
      enVerbs.forEach(v => addForm(FORM_INDEX.en, foldKey(v).slice(3), v.charAt(0).toLowerCase() + v.slice(1), w));
      shownVariants(w.ru).forEach(v => {
        const k = foldKey(v);
        if (/(ть|ти|чь)(ся|сь)?$/.test(k) && !/\s/.test(k)) addForm(FORM_INDEX.ru, k, v.toLowerCase(), w);
      });
    });
  }

  // Pronouns. Russian case forms lead back to the pronoun the dictionary has
  // (тебя → ты → Sen); English object forms the same way (me → I → Men). Ambiguous forms
  // ("ним": him or them) are left out on purpose.
  const RU_PRON_FORMS = {
    'я': 'меня мне мной мною', 'ты': 'тебя тебе тобой тобою', 'он': 'его ему него нему нём',
    'она': 'её ей неё ней ею нею', 'мы': 'нас нам нами', 'вы': 'вас вам вами', 'они': 'их им них ими ними',
  };
  const EN_PRON_FORMS = { i: 'me', he: 'him', she: 'her', we: 'us', they: 'them' };
  const PRON_BASE = { ru: new Map(), en: new Map() };   // folded form → pronoun as written
  Object.entries(RU_PRON_FORMS).forEach(([base, forms]) => forms.split(' ').forEach(f => PRON_BASE.ru.set(foldKey(f), base)));
  Object.entries(EN_PRON_FORMS).forEach(([base, form]) => PRON_BASE.en.set(form, base === 'i' ? 'I' : base));
  const PRONOUNS = {   // after one of these the next word is looked up as a verb first
    ru: new Set(['я', 'ты', 'он', 'она', 'оно', 'мы', 'вы', 'они', ...PRON_BASE.ru.keys()].map(foldKey)),
    en: new Set(['i', 'you', 'he', 'she', 'it', 'we', 'they', ...PRON_BASE.en.keys()]),
  };
  // English words that carry no meaning of their own here: never shown as "not found"
  const EN_SKIP = new Set(['to', 'a', 'an', 'the']);

  // goes / loved / going → go / love — only when the base verb is in the dictionary
  function enVerbLookup(k) {
    const map = FORM_INDEX.en;
    if (map.has(k)) return map.get(k);
    const c = [];
    if (k.endsWith('ies')) c.push(k.slice(0, -3) + 'y');                  // tries → try
    if (k.endsWith('es')) c.push(k.slice(0, -2));                         // goes → go
    if (k.endsWith('s') && !k.endsWith('ss')) c.push(k.slice(0, -1));     // loves → love
    if (k.endsWith('ied')) c.push(k.slice(0, -3) + 'y');                  // tried → try
    if (k.endsWith('ed')) { const st = k.slice(0, -2); c.push(st + 'e', st); if (/([^aeiou])\1$/.test(st)) c.push(st.slice(0, -1)); }
    if (k.endsWith('ing')) { const st = k.slice(0, -3); c.push(st, st + 'e'); if (/([^aeiou])\1$/.test(st)) c.push(st.slice(0, -1)); if (st.endsWith('y')) c.push(st.slice(0, -1) + 'ie'); }
    for (const b of c) if (b.length >= 2 && map.has(b)) return map.get(b);
    return null;
  }

  // люблю / любишь / любит / любим / любят / любил / любила → любить; идём → идти.
  // Candidate infinitives are built from the ending and kept only if the dictionary has
  // that verb. Text is folded (ё → е, й → и), like everything in the index.
  function ruVerbLookup(k) {
    const map = FORM_INDEX.ru;
    if (map.has(k)) return map.get(k);
    let s = k, refl = '';
    if (/(ся|сь)$/.test(s) && s.length > 4) { refl = 'ся'; s = s.slice(0, -2); }
    const c = [];
    const past = s.match(/^(.{2,}?)(л|ла|ло|ли)$/);                      // любил, любила
    if (past) c.push(past[1] + 'ть');
    for (const end of ['ите', 'ете', 'ишь', 'ешь', 'ют', 'ут', 'ят', 'ат', 'ит', 'ет', 'им', 'ем', 'ю', 'у']) {
      if (!s.endsWith(end) || s.length - end.length < 2) continue;
      const st = s.slice(0, -end.length);
      if (/[аеиоуыэюя]$/.test(st)) c.push(st + 'ть', st + 'ять', st + 'вать');   // знаю, стою, даю
      else c.push(st + 'ить', st + 'еть', st + 'ать', st + 'ти', st + 'ять');    // любит, видит, слышит, идёт
      if (/[бвмпф]л$/.test(st)) c.push(st.slice(0, -1) + 'ить');                // люблю → любить
      if (/у$/.test(st)) c.push(st.slice(0, -1) + 'овать', st.slice(0, -1) + 'евать'); // рисую → рисовать
      if (end === 'у' || end === 'ю') {                                          // вижу → видеть, прошу → просить
        const alt = { 'ж': ['д', 'з'], 'ч': ['т'], 'ш': ['с'], 'щ': ['ст', 'ск'] }[st.slice(-1)];
        if (alt) alt.forEach(a => c.push(st.slice(0, -1) + a + 'еть', st.slice(0, -1) + a + 'ить', st.slice(0, -1) + a + 'ать'));
      }
    }
    for (const cand of c) if (map.has(cand + refl)) return map.get(cand + refl);
    return null;
  }

  // one word that is not in the dictionary as typed, but whose dictionary word we can name.
  // → { src, matches, lemma } or null. lang: detectLang() of the whole input (null = plain Latin).
  function lookupForm(k, lang) {
    if (lang === 'ru') {
      const v = ruVerbLookup(k);
      if (v) return { src: 'ru', matches: v.words, lemma: v.lemma };
      const base = PRON_BASE.ru.get(k);
      const hit = base && TRANS_INDEX.ru.get(foldKey(base));
      if (hit) return { src: 'ru', matches: hit, lemma: base };
      return null;
    }
    if (lang === 'kk') return null;
    const v = enVerbLookup(k);
    if (v) return { src: 'en', matches: v.words, lemma: v.lemma };
    const base = PRON_BASE.en.get(k);
    const hit = base && TRANS_INDEX.en.get(foldKey(base));
    if (hit) return { src: 'en', matches: hit, lemma: base };
    return null;
  }

  // the words of a sentence, one by one. Plain Latin is read as English when more of its
  // words are English than Qaraqalpaq ("I love it": "it" is the pronoun, not It = dog).
  // Right after a pronoun a word is looked up as a VERB first ("I love you": Súyiw, not Muhabbat).
  // plain Latin is English when more of its words are English than Qaraqalpaq
  // tie = as many of each is English enough to ask the engine, which knows all the words of a sentence or says no
  function latinIsEnglish(keys, tie) {
    const en = keys.filter(k => EN_SKIP.has(k) || PRONOUNS.en.has(k) || TRANS_INDEX.en.has(k) || enVerbLookup(k)).length;
    const kk = keys.filter(k => TRANS_INDEX.kk.has(k)).length;
    return en > kk || (!!tie && en > 0 && en === kk);
  }
  function phraseParts(rawTokens, lang) {
    const keys = rawTokens.map(foldKey);
    let order = lang;
    if (!lang) order = latinIsEnglish(keys) ? 'en' : null;
    const pron = lang === 'ru' ? PRONOUNS.ru : PRONOUNS.en;
    let prevPron = false;
    return rawTokens.map((raw, i) => {
      const k = keys[i];
      if (order === 'en' && EN_SKIP.has(k)) return { raw, skip: true };
      const verbFirst = prevPron && lang !== 'kk';
      prevPron = lang !== 'kk' && pron.has(k);
      let part = null;
      if (verbFirst) {
        const v = lang === 'ru' ? ruVerbLookup(k) : enVerbLookup(k);
        if (v) part = { src: lang === 'ru' ? 'ru' : 'en', matches: v.words, lemma: v.lemma };
      }
      if (!part && order === 'en') {
        const en = TRANS_INDEX.en.get(k);
        part = en ? { src: 'en', matches: en } : lookupForm(k, null);
        if (!part && TRANS_INDEX.kk.get(k)) part = { src: 'kk', matches: TRANS_INDEX.kk.get(k) };
      }
      if (!part) {
        const ex = lookupExact(k, lang);
        part = ex.matches.length ? ex : (lookupForm(k, lang) || ex);
      }
      return Object.assign({ raw }, part);
    });
  }

  function detectLang(raw) {
    if (/[Ѐ-ӿ]/.test(raw)) return 'ru';
    if (/[áǵńóúıÁǴŃÓÚ]/.test(raw)) return 'kk'; // á ǵ ń ó ú ı
    return null; // plain Latin — could be Qaraqalpaq or English
  }

  function lookupExact(key, lang) {
    if (lang === 'ru') return { src: 'ru', matches: TRANS_INDEX.ru.get(key) || [] };
    if (lang === 'kk') return { src: 'kk', matches: TRANS_INDEX.kk.get(key) || [] };
    const kk = TRANS_INDEX.kk.get(key) || [];
    if (kk.length) return { src: 'kk', matches: kk };
    return { src: 'en', matches: TRANS_INDEX.en.get(key) || [] };
  }

  function suggestWords(key, lang, limit = 6) {
    const fields = lang === 'ru' ? ['ru'] : lang === 'kk' ? ['kk'] : ['kk', 'en'];
    const starts = [], contains = [];
    for (const item of SEARCH_KEYS) {
      let placed = false;
      for (const f of fields) {
        if (item[f].startsWith(key)) { starts.push(item.w); placed = true; break; }
      }
      if (!placed) {
        for (const f of fields) {
          if (item[f].includes(key)) { contains.push(item.w); break; }
        }
      }
      if (starts.length >= limit) break;
    }
    return starts.concat(contains).slice(0, limit);
  }

  // ===== PHRASEBOOK (v134) =====
  // public/data/phrases.json = 95 whole phrases Musa checked: { cat, kk, ru, en, ruKeys, enKeys }.
  // The texts are shown exactly as written there. Keys of a phrase: its kk / ru / en without
  // the part in brackets, each " / " variant on its own (like textVariants, but commas do NOT
  // split — "Повторите, пожалуйста." must not answer «пожалуйста»), plus ruKeys / enKeys, plus
  // the whole text WITH its brackets (that is what ⇄ puts into the field: «Как дела? (вежливо)»
  // must come back to Awhalıńız qalay?, not to the first «как дела»).
  let PHRASE_INDEX = null;   // { kk, ru, en: Map(folded key → [phrase, …] in file order) }
  let onPhrases = null;      // set by initTranslator: translate an open query again when the phrases arrive
  const PHRASE_MAX = 3;      // at most three answers: phrases, or a dictionary word + phrases
  // like foldKey, but an apostrophe is DROPPED, not turned into a space: what's → whats,
  // don't → dont (the keys in phrases.json are written that way). Used for phrases only.
  const phraseFold = s => foldKey(String(s || '').replace(/['’‘ʼ`´]/g, ''));

  function buildPhraseIndex() {
    PHRASE_INDEX = { kk: new Map(), ru: new Map(), en: new Map() };
    const add = (lang, text, p) => {
      const k = phraseFold(text);
      if (!k) return;
      const arr = PHRASE_INDEX[lang].get(k);
      if (!arr) PHRASE_INDEX[lang].set(k, [p]);
      else if (!arr.includes(p)) arr.push(p);
    };
    PHRASES.forEach(p => ['kk', 'ru', 'en'].forEach(lang => {
      const text = String(p[lang] || '');
      const noParen = text.replace(/\([^)]*\)/g, ' ');
      add(lang, noParen, p);                                  // «Как дела? (другу)» → как дела
      noParen.split('/').forEach(v => add(lang, v, p));       // «Счастливого пути! / В добрый путь!» → счастливого пути · в добрый путь
      add(lang, text, p);                                     // → как дела другу (for ⇄)
      (Array.isArray(p[lang + 'Keys']) ? p[lang + 'Keys'] : []).forEach(v => add(lang, v, p));
    }));
  }

  // → { src, phrases } or null. Cyrillic → the Russian keys; á ǵ ı ń ó ú → Karakalpak; plain
  // Latin → Karakalpak first, then English (like lookupExact)
  function lookupPhrases(pkey, lang) {
    if (!PHRASES.length || !pkey) return null;
    if (!PHRASE_INDEX) buildPhraseIndex();
    for (const l of lang === 'ru' ? ['ru'] : lang === 'kk' ? ['kk'] : ['kk', 'en']) {
      const hit = PHRASE_INDEX[l].get(pkey);
      if (hit) return { src: l, phrases: hit };
    }
    return null;
  }

  // items already shown, by their Karakalpak text: the same kk is shown once
  // (the dictionary's «Raxmet» and the phrasebook's «Raxmet!» are one answer)
  const sameKk = (list, kk) => list.some(x => foldKey(x.kk) === foldKey(kk));

  // TEMPLATES, checked before the phrases. Name: «меня зовут X» / «моё имя X» / «my name is X» /
  // «meniń atım X», X = 1–3 words as typed, each with a capital → «Meniń atım X.» · «Меня зовут
  // X.» · «My name is X.» Age, digits 1–120 only: «мне N лет / год / года», «I am N», «I'm N
  // (years old)», «men N jastaman» → «Men N jastaman.» · «Мне N лет.» (plural) · «I'm N years old.»
  const TPL_KK = { name: 'Meniń atım {x}.', age: 'Men {n} jastaman.' };
  const TPL_NAME = [['ru', 'меня зовут'], ['ru', 'мое имя'], ['en', 'my name is'], ['kk', 'menin atim']];   // folded
  // the capital of ı is Í (KARAKALPAK_GRAMMAR.md §1) — toUpperCase() would give I
  const capWord = w => (w.charAt(0) === 'ı' ? 'Í' : w.charAt(0).toUpperCase()) + w.slice(1);
  function matchTemplate(raw) {
    const words = String(raw).trim().replace(/[\s.!?…]+$/u, '').split(/\s+/).filter(Boolean);
    const folded = words.map(phraseFold);
    for (const [src, start] of TPL_NAME) {
      const n = start.split(' ').length;
      if (words.length <= n || folded.slice(0, n).join(' ') !== start) continue;
      const name = words.slice(n).join(' ').replace(/^["'«»“”„(]+|["'«»“”„),;:]+$/gu, '').split(' ');
      if (name.length > 3 || !name.every(w => /^\p{L}[\p{L}\p{M}'’ʼ-]*$/u.test(w))) return null;
      const x = name.map(capWord).join(' ');
      return { src, tpl: 'name', kk: TPL_KK.name.replace('{x}', x), ru: tIn('ru', 'tpl.name', { x }), en: tIn('en', 'tpl.name', { x }) };
    }
    const m = folded.join(' ').match(/^(?:мне (\d+) (?:лет|год|года)|(?:i am|im) (\d+)(?: years? old)?|men (\d+) jastaman)$/);
    if (!m) return null;
    const digits = m[1] || m[2] || m[3];
    const n = Number(digits);
    if (!/^[1-9]\d{0,2}$/.test(digits) || n > 120) return null;
    return {
      src: m[1] ? 'ru' : m[2] ? 'en' : 'kk', tpl: 'age',
      kk: TPL_KK.age.replace('{n}', n),
      ru: tIn('ru', 'tpl.age', { n, years: plural(n, 'tpl.years', 'ru') }),
      en: tIn('en', 'tpl.age', { n, years: plural(n, 'tpl.years', 'en') }),
    };
  }

  // WRAPPERS: «как по-каракалпакски X», «переведи X», «what does X mean» … → X, translated the
  // usual way. Checked AFTER the whole-phrase lookup («Я немного говорю по-каракалпакски» is a
  // phrase, not "X по-каракалпакски"). Nothing left → the whole input goes the usual way.
  const KAR = 'по[\\s-]+каракалпакски';
  const WRAPPERS = [
    new RegExp(`^как\\s+(?:будет\\s+|сказать\\s+)?${KAR}[\\s:,—–-]+(.+)$`, 'iu'),
    new RegExp(`^как\\s+(?:будет|сказать)\\s+(.+?)\\s+${KAR}$`, 'iu'),
    new RegExp(`^(.+?)\\s+${KAR}$`, 'iu'),
    /^переведи(?:те)?[\s:,—–-]+(.+)$/iu,
    /^перевод[\s:,—–-]+(.+)$/iu,
    /^что\s+значит[\s:,—–-]+(.+)$/iu,
    /^how\s+(?:do\s+you|to)\s+say\s+(.+?)\s+in\s+(?:karakalpak|qaraqalpaq)$/iu,
    /^(.+?)\s+in\s+(?:karakalpak|qaraqalpaq)$/iu,
    /^translate[\s:,—–-]+(.+)$/iu,
    /^what\s+does\s+(.+?)\s+mean$/iu,
  ];
  // what "X по-каракалпакски" / "X in Karakalpak" leaves when there was no X
  const WRAP_EMPTY = new Set(['как', 'как будет', 'как сказать', 'how do you say', 'how to say']);
  function unwrap(raw) {
    const s = String(raw).trim().replace(/\s+/g, ' ').replace(/[\s?!.…]+$/u, '');
    for (const re of WRAPPERS) {
      const m = s.match(re);
      if (!m) continue;
      const rest = m[1].replace(/^[\s"'«»“”„:—–-]+|[\s"'«»“”„]+$/gu, '');
      return rest && !WRAP_EMPTY.has(phraseFold(rest)) ? rest : null;
    }
    return null;
  }

  // up to PHRASE_MAX in all: the dictionary's words first, then phrases with another kk
  function morePhrases(words, phrases) {
    const out = [];
    for (const p of phrases) {
      if (words.length + out.length >= PHRASE_MAX) break;
      if (!sameKk(words, p.kk) && !sameKk(out, p.kk)) out.push(p);
    }
    return out;
  }

  // ===== SENTENCE ENGINE (v135, beta) =====
  // js/kaa-morph.js + kaa-lexicon.js + kaa-sentence.js = the advisor's builder of simple Russian /
  // English sentences in Karakalpak (KARAKALPAK_GRAMMAR.md §20–§27), loaded by loadSentenceEngine() on the
  // two pages with a translator, after the page itself. KaaSentence.translate(raw, 'ru' | 'en') → { kk } or null; null is
  // its honest "I can't", and then the translator shows the words one by one as before. A missing
  // or broken engine changes nothing else on the site.
  let SENT_STATE = 0;   // 0 not started · 1 ready · -1 failed or not on this page
  let sentLoading = null;
  function loadSentenceEngine() {
    return sentLoading || (sentLoading = Promise.all(['kaa-morph', 'kaa-lexicon', 'kaa-sentence'].map(f => new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = `/js/${f}.js?v=${DATA_V}`; s.async = false;   // in this order: each one needs the one before
      s.onload = ok; s.onerror = fail;
      document.head.appendChild(s);
    }))).then(initSentenceEngine, () => { SENT_STATE = -1; }).then(() => { if (onPhrases) onPhrases(); }));   // a sentence typed meanwhile is answered again
  }
  function initSentenceEngine() {
    if (SENT_STATE) return SENT_STATE === 1;
    try {
      if (!window.KaaSentence || !WORDS.length) throw new Error('no engine');
      window.KaaSentence.init(WORDS);
      SENT_STATE = 1;
    } catch (e) {
      SENT_STATE = -1;
      if (window.KaaSentence) console.warn('Sentence engine failed to start', e);
    }
    return SENT_STATE === 1;
  }
  const sentPending = () => SENT_STATE === 0 && !window.KaaSentence;
  function sentenceEngine(raw, lang) {
    if (sentPending()) { loadSentenceEngine(); return null; }
    if (!initSentenceEngine()) return null;
    try {
      const r = window.KaaSentence.translate(raw, lang);
      return r && r.kk ? r : null;
    } catch (e) { return null; }
  }

  // The words of a sentence the engine BUILT: none of them is "not found". A dictionary match stays when it stands in the
  // sentence («есть» in «у меня есть» is bar, not Jew); otherwise the engine says which word it took (books → Kitap);
  // what is left has no word of its own (am, in, «в»): it is in the endings and the word order.
  function sentenceParts(parts, raw, kk, lang) {
    const K = window.KaaSentence, M = window.KaaMorph, parse = lang === 'ru' ? K._parseRu : K._parseEn;
    const said = foldKey(kk).split(' ');
    // by the stem, the end changes (kitap → kitabım, ishiw → ishemen)
    const inKk = w => foldKey(w).split(' ').every(x => {
      const st = x.replace(/i?w$/, ''), cut = st.length > 3 ? st.slice(0, -1) : st;
      return said.some(s => s.startsWith(cut));
    });
    const inf = v => v.kk.replace(/\S+$/, st => M.infOf(st));   // satıp al → satıp alıw
    const word = x => {
      const all = x.t === 'have' || x.t === 'net' ? ['bar', 'joq'] : x.t === 'pron' ? [M.PRON[x.p].nom] : x.t === 'poss' && M.PRON[x.p] ? [M.PRON[x.p].gen]
        : x.cands ? x.cands.map(c => c.kk || (c.v && inf(c.v))) : [x.kk, window.KaaLexicon.LANG_NOUN[x.kk]];
      return all.find(k => k && (x.t === 'pron' || inKk(k)));
    };
    const took = i => {   // the word alone, else with the next one (my children, wake up), else as the end of a pair (up)
      const toks = j => K._tokenize(raw[j], lang).toks, first = it => it && it[0] && word(it[0]);
      const alone = toks(i).map(k => first(k.k === 'есть' ? [{ t: 'have' }] : parse([k]))).find(Boolean);
      if (alone) return alone;
      const pair = j => raw[j] && raw[j + 1] && parse([...toks(j), ...toks(j + 1)]), prev = pair(i - 1);
      return first(pair(i)) || (prev && prev.length === 1 && first(prev)) || '';
    };
    return parts.map((p, i) => {
      if (p.skip) return p;
      const m = (p.matches || []).find(w => inKk(w.kk)) || (PRONOUNS[lang].has(foldKey(p.raw)) && p.matches && p.matches[0]);
      if (m) return { ...p, matches: [m] };
      let w = '';
      try { w = took(i); } catch (e) {}
      return { raw: p.raw, src: lang, matches: w ? [{ kk: capWord(w) }] : [], note: 'tr.inGrammar' };
    });
  }

  // ORDER (v134): template → a whole phrase (2+ words) → a wrapper → the dictionary as before
  // (a 1-word query: the dictionary first, a phrase with the same words under it) → a
  // 1-word phrase the dictionary does not know → [v135: a Russian / English sentence the
  // engine builds] → word by word → "did you mean".
  // A phrase result: { type: 'phrasebook', src, items: [phrase…], words: [dictionary entries] }
  function translateQuery(raw, depth = 0) {
    const lang = detectLang(raw);
    const key = foldKey(raw);
    if (!key) return null;
    const tpl = matchTemplate(raw);
    if (tpl) return { type: 'phrasebook', src: tpl.src, items: [tpl], words: [] };
    const pkey = phraseFold(raw);
    const oneWord = !pkey.includes(' ');
    if (!oneWord) {
      const ph = lookupPhrases(pkey, lang);
      if (ph) {
        // the dictionary's own entry for the same words stays under the phrases, so nothing
        // that was found before v134 disappears ("excuse me" → Keshirińiz!, then Keshiriń)
        const items = ph.phrases.slice(0, PHRASE_MAX);
        const words = [];
        for (const w of lookupExact(key, lang).matches) {
          if (items.length + words.length >= PHRASE_MAX) break;
          if (!sameKk(items, w.kk) && !sameKk(words, w.kk)) words.push(w);
        }
        return { type: 'phrasebook', src: ph.src, items, words };
      }
      if (depth < 2) {
        const rest = unwrap(raw);
        const res = rest && translateQuery(rest, depth + 1);
        if (res) return res;
      }
    }
    const ph1 = oneWord ? lookupPhrases(pkey, lang) : null;
    const exact = lookupExact(key, lang);
    if (exact.matches.length) {
      const matches = exact.matches.slice(0, 4);
      return { type: 'exact', src: exact.src, matches, phrases: ph1 ? morePhrases(matches, ph1.phrases) : [] };
    }
    // not in the dictionary as typed — maybe a form of a word that is ("go", "люблю", "тебя")
    const form = lookupForm(key, lang);
    if (form) {
      const matches = form.matches.slice(0, 4);
      return { type: 'exact', src: form.src, matches, lemma: form.lemma, phrases: ph1 ? morePhrases(matches, ph1.phrases) : [] };
    }
    if (ph1) return { type: 'phrasebook', src: ph1.src, items: ph1.phrases.slice(0, PHRASE_MAX), words: [] };
    const rawTokens = raw.split(/\s+/).filter(t => foldKey(t));
    if (rawTokens.length > 1) {
      const parts = phraseParts(rawTokens, lang);
      // v135: a Russian / English sentence the engine can build (never a Karakalpak one) — the
      // sentence big with «бета», the words one by one under it
      const sLang = lang === 'ru' ? 'ru' : !lang && latinIsEnglish(rawTokens.map(foldKey), true) ? 'en' : null;
      const sent = sLang && sentenceEngine(raw, sLang);
      if (sent) return { type: 'sentence', src: sLang, kk: sent.kk, parts: sentenceParts(parts, rawTokens, sent.kk, sLang) };
      if (sLang && sentPending()) return { type: 'wait', src: sLang };
      if (parts.some(p => p.matches && p.matches.length)) return { type: 'phrase', parts };
    }
    return { type: 'suggest', lang, suggestions: suggestWords(key, lang) };
  }


  // "Hello! (polite)" → "Hello!", "Excuse me / Sorry" → "Excuse me" — clean text for the output pane
  function primaryText(s) {
    const t = String(s || '').replace(/\([^)]*\)/g, '').split(/[\/;]/)[0].trim();
    return t || String(s || '');
  }

  // ⇄ (v133): for a WORD the translation goes into the field and is translated back (Sálem →
  // «Привет» → ⇄ → «Привет» → Sálem); the languages in the bar follow by themselves. A sentence
  // (not translated as a whole), a word that was not found and an empty field leave it off —
  // aria-disabled, not disabled, so its title still shows on hover and a tap can explain why.
  function trSetSwap(mode, text) {
    const b = $('#trSwap');
    if (!b) return;
    b.dataset.mode = mode;
    b.dataset.q = text || '';
    const key = { word: 'tr.swap', sentence: 'tr.swapSentence', none: 'tr.swapNone' }[mode] || 'tr.swapEmpty';
    b.setAttribute('aria-disabled', mode === 'word' ? 'false' : 'true');
    b.setAttribute('aria-label', t(key));
    b.title = t(key);
  }

  // THE PAIR ⇄ holds on to: "At" is both a horse and a name, so a word put into the field by ⇄ is not looked up
  // afresh: it stays the entry it came from, and ⇄ again gives back the text that was typed ("name" → At → "name").
  // trShown = the answer on screen {type, m, src, to}; trPair = the swapped one, valid while the field holds q.
  let trShown = null, trPair = null;
  function trPinned(res) {
    const p = trPair, r = res || {};
    const words = (r.type === 'exact' ? r.matches : r.words) || [], phrases = (r.type === 'exact' ? r.phrases : r.items) || [];
    return p.type === 'exact'
      ? { type: 'exact', src: p.src, matches: [p.m, ...words.filter(w => w !== p.m)].slice(0, 4), lemma: words.includes(p.m) ? r.lemma : '', phrases }
      : { type: 'phrasebook', src: p.src, items: [p.m, ...phrases.filter(x => x.kk !== p.m.kk)].slice(0, PHRASE_MAX), words };
  }
  // the entry's meanings, the language the learner came from first
  const trMeanings = m => { const ms = meanings(m); return trPair && ms[1][1] === trPair.backSrc ? [ms[1], ms[0]] : ms; };

  function trSetLangs(src) {
    const srcEl = $('#trLangSrc');
    const dstEl = $('#trLangDst');
    if (!srcEl || !dstEl) return;
    // the language typed in → what it is translated into (a Karakalpak word into both others).
    // "Русский · Английский": the part after the dot is its own span — a narrow phone in Russian
    // shows only the first language (the one of the big line), see .tr-lang-also
    srcEl.textContent = src ? t('tr.lang.' + src) : t('tr.detect');
    const [dst, also] = (src ? t(src === 'kk' ? 'tr.to.kk' : 'tr.lang.kk') : t('tr.translation')).split(' · ');
    dstEl.innerHTML = escapeHtml(dst) + (also ? `<span class="tr-lang-also"> · ${escapeHtml(also)}</span>` : '');
  }

  function trMatchHtml(w) {
    const [[m1, l1], [m2, l2]] = meanings(w);   // the main meaning first (Russian in RU)
    return `
      <div class="tr-match" style="--accent:${categoryColor(w.category)}">
        <span class="tr-match-icon">${bigIcon(categoryIcon(w.category))}</span>
        <div class="tr-match-text">
          <span class="tr-match-kk">${escapeHtml(w.kk)}</span>
          <span class="tr-match-main" lang="${l1}">${escapeHtml(m1)}</span>
          <span class="tr-match-second" lang="${l2}">${escapeHtml(m2)}</span>
        </div>
        <div class="tr-match-side">
          <span class="tr-cat">${escapeHtml(catLabel(w.category))}</span>
          <button class="tr-find" data-id="${escapeAttr(wordId(w))}">${escapeHtml(t('tr.find'))}</button>
        </div>
      </div>`;
  }

  // a phrase under "More matches" (v134): like a word, with «Из разговорника» instead of a
  // category and no "Find in dictionary" (phrases are not dictionary entries)
  function trPhraseMatchHtml(p) {
    const [[m1, l1], [m2, l2]] = meanings(p);
    return `
      <div class="tr-match tr-match-phrase" style="--accent:${categoryColor('Basic Phrases')}">
        <span class="tr-match-icon">${bigIcon('chat-circle-dots')}</span>
        <div class="tr-match-text">
          <span class="tr-match-kk">${escapeHtml(p.kk)}</span>
          <span class="tr-match-main" lang="${l1}">${escapeHtml(m1)}</span>
          <span class="tr-match-second" lang="${l2}">${escapeHtml(m2)}</span>
        </div>
        <div class="tr-match-side">
          <span class="tr-cat">${escapeHtml(t('tr.phrasebook'))}</span>
        </div>
      </div>`;
  }

  // the dictionary word a form was found by: "люблю → Súyiw (любить)"
  const lemmaHtml = lemma => lemma ? ` <span class="tr-lemma">(${escapeHtml(lemma)})</span>` : '';

  function trPhraseRowHtml(part) {
    const m = part.matches[0];
    const target = !m
      ? `<span class="tr-note">${escapeHtml(t(part.note || 'tr.notFound'))}</span>`
      : part.src === 'kk'
        ? meanings(m).map(([text, lang], i) => `<span class="${i ? 'tr-phrase-second' : 'tr-phrase-main'}" lang="${lang}">${escapeHtml(text)}</span>`).join('')
        : `<span class="tr-phrase-kk">${escapeHtml(m.kk)}${lemmaHtml(part.lemma)}</span>`;
    return `
      <div class="tr-phrase-row${m ? '' : ' is-missing'}">
        <span class="tr-phrase-token">${escapeHtml(part.raw)}</span>
        <span class="tr-phrase-arrow">→</span>
        <div class="tr-phrase-target">${target}</div>
      </div>`;
  }

  const trOutputHint = () => `<span class="tr-output-hint" data-i18n="tr.hint">${t('tr.hint')}</span>`;

  function renderTranslation(raw) {
    const results = $('#translatorResults');
    const out = $('#translatorOutput');
    if (trPair && trPair.q !== raw) trPair = null;   // typed over: a new question
    const res = trPair ? trPinned(translateQuery(raw)) : translateQuery(raw);
    if (!res || (res.type !== 'exact' && res.type !== 'phrasebook' && res.type !== 'sentence')) renderTranslation.last = null;
    if (!res) {
      results.hidden = true; results.innerHTML = '';
      out.innerHTML = trOutputHint();
      trSetLangs(null);
      trSetSwap('empty');
      return;
    }

    let html = '';

    if (res.type === 'wait') {   // the sentence engine is still on its way (loadSentenceEngine runs this again)
      trSetLangs(res.src);
      trSetSwap('sentence');
      out.innerHTML = '<span class="tr-output-hint" role="status">…</span>';
    } else if (res.type === 'exact') {
      const m = res.matches[0];
      trSetLangs(res.src);
      // a Karakalpak word → its main meaning big (English; Russian in the RU interface), the
      // other one under it. An English or Russian word → the Karakalpak word big, under it the
      // meaning in the third language.
      const [main, second] = trMeanings(m);
      const big = res.src === 'kk' ? primaryText(main[0]) : m.kk;
      trShown = { type: 'exact', m, src: res.src, to: res.src === 'kk' ? main[1] : 'kk' };
      const sub = res.src === 'kk' ? second[0] : (res.src === 'ru' ? primaryText(m.en) : m.ru);
      // a NEW translation rises in; typing on while the answer stays the same moves nothing
      trSetSwap('word', big);
      const isNew = MOTION_OK && big !== renderTranslation.last;
      renderTranslation.last = big;
      out.innerHTML = `
        <div class="tr-output-main${isNew ? ' tr-new' : ''}">
          <span class="tr-output-big">${escapeHtml(big)}${lemmaHtml(res.lemma)}</span>
          <span class="tr-output-sub">${escapeHtml(sub)}</span>
          <div class="tr-output-meta">
            <span class="tr-cat">${escapeHtml(catLabel(m.category))}</span>
            <button class="tr-find" data-id="${escapeAttr(wordId(m))}">${escapeHtml(t('tr.find'))}</button>
          </div>
        </div>`;
      // under the words: a phrase with the same words («пожалуйста» → Marhamat, then Iltimas.)
      const rest = res.matches.slice(1).map(trMatchHtml).concat((res.phrases || []).map(trPhraseMatchHtml));
      html = rest.length ? `<p class="tr-note">${escapeHtml(t('tr.more'))}</p>` + rest.join('') : '';
    } else if (res.type === 'phrasebook') {
      // a whole phrase (or a template): Russian / English typed → the Karakalpak phrase big;
      // Karakalpak typed → its Russian (RU interface) or English big. Small: the other texts
      // (main language first) and «Из разговорника». ⇄ works as for a word.
      const p = res.items[0];
      trSetLangs(res.src);
      const [main, second] = trMeanings(p);
      const big = res.src === 'kk' ? main[0] : p.kk;
      trShown = { type: 'phrasebook', m: p, src: res.src, to: res.src === 'kk' ? main[1] : 'kk' };
      const subs = res.src === 'kk' ? [second] : [main, second];
      trSetSwap('word', big);
      const isNew = MOTION_OK && big !== renderTranslation.last;
      renderTranslation.last = big;
      out.innerHTML = `
        <div class="tr-output-main tr-output-phrase${isNew ? ' tr-new' : ''}">
          <span class="tr-output-big">${escapeHtml(big)}</span>
          <span class="tr-output-sub">${subs.map(([text, l]) => `<span lang="${l}">${escapeHtml(text)}</span>`).join('<span class="tr-sub-dot" aria-hidden="true"> · </span>')}</span>
          <div class="tr-output-meta">
            <span class="tr-cat">${escapeHtml(t('tr.phrasebook'))}</span>
          </div>
        </div>`;
      const rest = res.items.slice(1).map(trPhraseMatchHtml).concat(res.words.map(trMatchHtml));
      html = rest.length ? `<p class="tr-note">${escapeHtml(t('tr.more'))}</p>` + rest.join('') : '';
    } else if (res.type === 'sentence') {
      // v135 beta: the sentence built by the engine, a small «бета» next to it and one line of
      // warning; under it the same word-by-word rows as for a sentence the engine cannot build.
      // ⇄ stays off, as for every sentence.
      trSetLangs(res.src);
      trSetSwap('sentence');
      const isNew = MOTION_OK && res.kk !== renderTranslation.last;
      renderTranslation.last = res.kk;
      out.innerHTML = `
        <div class="tr-output-main${isNew ? ' tr-new' : ''}">
          <div class="tr-sent-line">
            <span class="tr-output-big tr-output-sent">${escapeHtml(res.kk)}</span>
            <span class="tr-beta">${escapeHtml(t('tr.beta'))}</span>
          </div>
          <span class="tr-sent-note">${escapeHtml(t('tr.betaNote'))}</span>
        </div>`;
      html = `<p class="tr-note">${escapeHtml(t('tr.byWord'))}</p>
        <div class="tr-phrase">${res.parts.filter(p => !p.skip).map(trPhraseRowHtml).join('')}</div>`;
    } else if (res.type === 'phrase') {
      // Musa, 2026-10-10: a row of looked-up words in big type ("Men want to go home") read
      // like a translation and was not one. Now the big line says so plainly, the words come
      // below one by one, and the report button hands the WHOLE sentence to the form.
      const firstFound = res.parts.find(p => p.matches && p.matches.length);
      trSetLangs(firstFound ? firstFound.src : null);
      trSetSwap('sentence');
      out.innerHTML = `
        <div class="tr-output-main">
          <span class="tr-output-big tr-output-note">${escapeHtml(t('tr.sentence'))}</span>
          <span class="tr-output-sub">${escapeHtml(t('tr.sentenceSub'))}</span>
        </div>`;
      html = `<div class="tr-phrase">${res.parts.filter(p => !p.skip).map(trPhraseRowHtml).join('')}</div>
        <button class="tr-report" data-q="${escapeAttr(raw)}">${escapeHtml(t('tr.report'))}</button>`;
    } else {
      trSetLangs(res.lang);
      trSetSwap('none');
      out.innerHTML = `<span class="tr-output-hint">${escapeHtml(t('tr.noMatch', { n: fmtNum(WORDS.length) }))}</span>
        <button class="tr-report" data-q="${escapeAttr(raw)}">${escapeHtml(t('tr.report'))}</button>`;
      if (res.suggestions.length) {
        const chips = res.suggestions.map(w => {
          // a Russian query, or a Karakalpak / English one in the RU interface → the Russian meaning
          const label = res.lang === 'ru' || (LANG === 'ru' && res.lang !== 'en') ? `${w.kk} · ${w.ru}` : `${w.kk} · ${w.en}`;
          return `<button class="pill tr-sugg" data-q="${escapeAttr(w.kk)}">${escapeHtml(label)}</button>`;
        }).join('');
        html = `<p class="tr-note">${escapeHtml(t('tr.didYouMean'))}</p><div class="tr-suggest">${chips}</div>`;
      }
    }

    results.hidden = !html;
    results.innerHTML = html;
  }

  // ===== MISSED-QUERY LOG (built v130, ON since v131) =====
  // What the translator could not find AS A WHOLE (a sentence, or a word without an exact
  // match) is sent anonymously to a form, so we know which words to add. A word found through
  // one of its forms ("goes" → Barıw) counts as found and is not sent.
  // The form (the advisor's, 2026-10-10): its answers go to a Google Sheet, e-mail
  // notifications are OFF on purpose. MISS_LOG = null switches the whole log off again.
  // Only on the live site (never from localhost or a preview address); a query only when it
  // is finished (2.5 s after the last key, or when the field is left); the same query once per
  // visit and at most 20 per visit (sessionStorage); never under 2 letters, only digits, or
  // anything that looks like an e-mail or a phone number (an @, or 5+ digits in a row).
  const MISS_LOG = {
    action: 'https://docs.google.com/forms/d/e/1FAIpQLSeFMNd7KdXRvZ1EalWhCRxBoyc63-urAaoovGYNI3OYRvTa4A/formResponse',
    query: 'entry.1022915083',   // the text typed
    lang: 'entry.845932220',     // kk / en / ru
    page: 'entry.1134312259',    // index / dictionary
  };
  const MISS = { idleMs: 2500, perVisit: 20, maxLen: 200, store: 'qaraqalpaq_miss_sent', host: 'qaraqalpaq.vercel.app' };
  function missLogOn() { return !!(MISS_LOG && MISS_LOG.action && location.hostname === MISS.host); }
  function missWorthSending(q) {
    if ((q.match(/\p{L}/gu) || []).length < 2) return false;      // "x", "12", "?!"
    if (/^[\d\s.,:;+\-()/]*$/.test(q)) return false;               // only digits
    if (q.includes('@') || /\d{5,}/.test(q)) return false;          // an e-mail or a phone number
    return true;
  }
  // kk / en / ru: Cyrillic → ru, á ǵ ı ń ó ú → kk; plain Latin → whichever has more of its words
  function missLang(raw) {
    const lang = detectLang(raw);
    if (lang) return lang;
    const keys = raw.split(/\s+/).map(foldKey).filter(Boolean);
    const kk = keys.filter(k => TRANS_INDEX.kk.has(k)).length;
    const en = keys.filter(k => EN_SKIP.has(k) || PRONOUNS.en.has(k) || TRANS_INDEX.en.has(k) || enVerbLookup(k)).length;
    return kk > en ? 'kk' : 'en';
  }
  function missFlush(raw) {
    if (!missLogOn()) return;
    const q = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!q || !missWorthSending(q)) return;
    if (!TRANS_INDEX) buildTranslatorIndex();
    const res = translateQuery(q);
    if (!res || res.type === 'exact' || res.type === 'phrasebook' || res.type === 'sentence' || res.type === 'wait') return;   // found (also by its form, as a phrase — v134, or built by the engine — v135)
    let sent;
    try { sent = JSON.parse(sessionStorage.getItem(MISS.store) || '[]'); } catch (e) { return; }   // no storage → no log (it could not be kept to 20)
    const key = q.toLowerCase();
    if (sent.includes(key) || sent.length >= MISS.perVisit) return;
    sent.push(key);
    try { sessionStorage.setItem(MISS.store, JSON.stringify(sent)); } catch (e) { return; }
    const body = new URLSearchParams();
    body.append(MISS_LOG.query, q.slice(0, MISS.maxLen));
    body.append(MISS_LOG.lang, missLang(q));
    body.append(MISS_LOG.page, /dictionary/.test(location.pathname) ? 'dictionary' : 'index');
    fetch(MISS_LOG.action, { method: 'POST', mode: 'no-cors', body }).catch(() => {});
  }

  function initTranslator() {
    const input = $('#translatorInput');
    if (!input) return;
    const results = $('#translatorResults');
    const out = $('#translatorOutput');
    const clearBtn = $('#translatorClear');
    let timer;

    const run = () => {
      const raw = input.value.trim();
      clearBtn.hidden = raw === '';
      if (!raw) {
        results.hidden = true; results.innerHTML = '';
        out.innerHTML = trOutputHint();
        trSetLangs(null);
        trSetSwap('empty');
        urlSet({}, { tr: '', trPair: null });
        return;
      }
      if (!TRANS_INDEX) buildTranslatorIndex();
      renderTranslation(raw);
      urlSet({}, { tr: raw, trPair });
    };

    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 160); });
    const keys = $('#trKeys');
    letterKeys(keys, input, true);
    // a phone's keyboard opens over the page: the browser shows the field, this also shows the letters under it
    if (window.visualViewport) visualViewport.addEventListener('resize', () => {
      const hidden = keys.getBoundingClientRect().bottom + 10 - visualViewport.offsetTop - visualViewport.height;
      if (document.activeElement === input && hidden > 0) window.scrollBy({ top: hidden, behavior: 'instant' });
    });
    input.addEventListener('focus', loadSentenceEngine, { once: true });
    // the missed-query log: a query counts as finished 2.5 s after the last key, or when the field is left
    if (missLogOn()) {
      let missTimer;
      input.addEventListener('input', () => { clearTimeout(missTimer); missTimer = setTimeout(() => missFlush(input.value), MISS.idleMs); });
      input.addEventListener('blur', () => { clearTimeout(missTimer); missFlush(input.value); });
      results.insertAdjacentHTML('afterend', `<p class="tr-miss-note" data-i18n="tr.missNote">${escapeHtml(t('tr.missNote'))}</p>`);
    }
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); run(); } });
    clearBtn.addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    LANG_REDRAW.push(run);
    // the phrasebook came after the words (v134): a query already typed is answered again
    onPhrases = () => { if (input.value.trim()) run(); };

    // ⇄: a word swaps; otherwise a small note under the button says why not (a tap on a phone
    // has no hover title). The icon turns 180° per swap (transform only).
    let turns = 0, tipTimer = 0;
    const swapTip = document.createElement('span');
    swapTip.className = 'tr-swap-tip';
    swapTip.setAttribute('role', 'status');
    const bar = $('#translator .tr-langbar');
    if (bar && $('#trSwap')) bar.appendChild(swapTip);
    const swapWord = btn => {
      if (btn.dataset.mode !== 'word') {
        swapTip.textContent = btn.title;
        swapTip.classList.add('is-on');
        clearTimeout(tipTimer);
        tipTimer = setTimeout(() => swapTip.classList.remove('is-on'), 2600);
        return;
      }
      swapTip.classList.remove('is-on');
      btn.style.setProperty('--turn', ++turns);
      const back = input.value.trim(), q = (trPair && trPair.q === back ? trPair.back : btn.dataset.q).trim();
      trPair = { q, type: trShown.type, m: trShown.m, src: trShown.to, back, backSrc: trShown.src };
      input.value = q;
      clearTimeout(timer);
      run();
    };

    // One listener on the whole card: "Find in dictionary" now also lives in the output pane
    $('#translator').addEventListener('click', e => {
      const swapBtn = e.target.closest('.tr-swap');
      if (swapBtn) { swapWord(swapBtn); return; }
      const sugg = e.target.closest('.tr-sugg');
      if (sugg) { input.value = sugg.dataset.q; run(); return; }
      const find = e.target.closest('.tr-find');
      if (find) {
        // Home page has no word grid — hand the query over to the dictionary page
        const w = WORDS.find(x => wordId(x) === find.dataset.id);
        if (!$('#searchInput')) location.href = dictHref(w);
        else findInDictionary(w);
      }
    });

    // dictionary.html?q=word (from the home-page translator and from the Sózle result):
    // the home page has no grid, there the word goes into the translator.
    // On the dictionary page the grid takes it — see initDictionaryPage.
    const q = new URLSearchParams(location.search).get('q'), st = history.state || {};
    if (st.tr !== undefined) {   // Back or a reload: the text and the swapped word are still here
      input.value = st.tr;
      trPair = st.trPair;
      if (trPair && trPair.type === 'exact') trPair.m = WORDS.find(w => wordId(w) === wordId(trPair.m)) || trPair.m;
      run();
    } else if (q && !$('#searchInput')) {
      input.value = q;
      run();
      $('#translator').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // "Find in dictionary": the word goes into the grid's own search, the grid is filtered
  // (this very word first — see searchRank) and scrolled into view. A link from another
  // page (dictHref) gives the same result.
  function findInDictionary(w) {
    $('#searchInput').value = state.search = w.kk;
    state.pick = wordId(w);
    // The word may sit in a different category than the one being filtered —
    // without this reset the grid answered "0 results" for a word that exists
    setActiveCategory('All');
    const pillsRow = $('#categoryPills');
    if (pillsRow) pillsRow.scrollLeft = 0;
    renderDictionary();
    $('.search-wrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
