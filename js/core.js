// Qaraqalpaq Tili — what every page needs: interface strings (EN + RU), progress + streak, icons, data loading,
// header + tab bar, word requests, rating, usage stats, accounts, guide, UI layer, and the helpers several pages share.
// HOW THE FILES FIT (NEXT_MESSAGE_19; before it everything was one app.js — old comments still say "app.js"):
// plain deferred scripts in this order: config.js → core.js → translator.js (Home, Dictionary) → pages/<page>.js.
// Top-level names are shared between the files, so a name may exist only once in all of them. A page's file only
// defines things; init() (LOAD DATA) starts the page once every script has run (domReady). The core may use a page's
// names only from init() or later.
'use strict';

  const PAGE_SIZE = 48;
  let WORDS = [];
  let CATEGORIES = [];
  let PHRASES = [];   // public/data/phrases.json (v134): whole phrases for the translator, see PHRASEBOOK

  const state = {
    search: '',
    category: 'All',
    page: 1,
    pick: '',   // dictionary: the word id that was asked for, shown first (At = horse / name)
    flash: { category: 'All', list: [], index: 0, flipped: false },
    quiz: { category: 'All', lang: 'en', pool: [], current: null, score: 0, streak: 0, answered: 0, locked: false },
  };

  let appReady = false; // true once words.json has arrived and init() has built the page

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // ===== INTERFACE LANGUAGE — EN / RU =====
  // Every interface string lives HERE, in STRINGS — the static ones of the five pages AND the
  // ones app.js builds itself (messages, counters, tour captions, Sózle, the feedback card).
  // Russian is complete since v131 (four portions approved by Musa, 2026-10-09 … 10).
  // The html keeps the English text (what shows without JS, and what search engines read)
  // and names its key:
  //   data-i18n="key"                       → the element's text
  //   data-i18n-html="key"                  → its inner HTML (strings with <strong>, <kbd>…)
  //   data-i18n-attr="placeholder:key; …"   → attributes (placeholder, aria-label, title, alt)
  //   data-i18n-cat="Animal World"          → a category name, shown through catLabel()
  // In code: t('key') or t('key', { answer: 'Tie' }) for "{answer}" in the string.
  // CATEGORY NAMES ARE KEYS: words.json, the dictionary filter (data-cat), the quiz and
  // flashcards selects (option value) and wordId() all use the English name. Only what is
  // SHOWN goes through catLabel(cat) — never put a translated name into a value, a data-*
  // attribute, a filter or localStorage.
  // <title> and the meta description stay English on purpose (Musa, 2026-10-08).
  // A NEW STRING goes into BOTH lists (test t41_keys.js fails otherwise). A key missing in
  // Russian would show the English text (t() falls back to it).
  // Plurals: plural(n, 'base') picks base.one / .few / .many; numbers: fmtNum(n) (1,305 / 1 305).
  const LANG_KEY = 'qaraqalpaq_lang';
  const STRINGS_EN = {
    // nav and footer (every page)
    'ttl.home': 'Qaraqalpaq Tili — Learn Karakalpak Online', 'ttl.dictionary': 'Dictionary — Qaraqalpaq Tili', 'ttl.flashcards': 'Flashcards — Qaraqalpaq Tili', 'ttl.quiz': 'Quiz — Qaraqalpaq Tili', 'ttl.game': 'Sózle — The Karakalpak Word Game | Qaraqalpaq Tili', 'ttl.top': 'Leaderboard — Qaraqalpaq Tili', 'ttl.duel': 'Duel — Qaraqalpaq Tili', 'ttl.profile': 'My profile — Qaraqalpaq Tili', 'ttl.privacy': 'Privacy — Qaraqalpaq Tili', 'ttl.404': 'Page not found — Qaraqalpaq Tili',   // the browser tab
    'nav.home': 'Home', 'nav.dictionary': 'Dictionary', 'nav.flashcards': 'Flashcards', 'nav.quiz': 'Quiz', 'nav.top': 'Top', 'nav.duel': 'Duel', 'nav.learn': 'Learn', 'nav.me': 'Me',
    'a11y.logo': 'Qaraqalpaq Tili logo', 'a11y.help': 'How to use this site', 'a11y.tabs': 'Main menu',
    'a11y.skip': 'Skip to content', 'a11y.trInput': 'Text to translate', 'a11y.reqWord': 'The missing word', 'a11y.reqNote': 'Details (optional)', 'a11y.fbComment': 'Your comment',
    'a11y.toRu': 'Switch to Russian', 'a11y.toEn': 'Switch to English',
    'a11y.toLight': 'Switch to the light theme', 'a11y.toDark': 'Switch to the dark theme',   // redesign: the sun / moon button
    'footer.tagline': 'Keeping the Karakalpak language alive, one word at a time.', 'footer.questions': 'Questions?',
    'footer.guide': 'Guide', 'footer.guideTitle': 'A quick tour of this page',
    // home
    // v133 (the advisor): "Tili" alone means nothing — the full name. Two nowrap parts, so a narrow
    // phone breaks the line only after the name
    'hero.tag': '<span class="ht-tag">Qaraqalpaq Tili</span> <span class="ht-tag">— your gateway to Karakalpak</span>',
    'hero.title': '<span class="ht-l">Learn</span> <span class="hero-accent ht-l">Qaraqalpaq</span> <span class="ht-l">the modern way.</span>',
    'hero.sub': 'An instant translator, dictionary, flashcards and quizzes built for a new generation of learners — fast, bold, and actually fun.',
    'hero.try': 'Try the Translator', 'cta.exploreDict': 'Explore the Dictionary',
    'stat.words': 'Words', 'stat.categories': 'Categories', 'stat.languages': 'Languages',
    'home.exploreAll': 'Explore all 1,308 words in the dictionary →',
    'home.sozle': "<strong>New — Sózle:</strong> the Karakalpak word game. Guess today's word in 6 tries →",
    'proof.caption': 'Just launched — be among the <strong>first learners</strong> of Qaraqalpaq online',
    'proof.words': 'Real words, checked by a native speaker', 'proof.tell': 'Tell us what you think —',
    // the rating (v133): "★ 4.8" + "12 ratings", or "Rate the site" while there is none
    'proof.rate': 'Rate the site', 'proof.ratingCount': '{n} {ratings}', 'proof.ratings.one': 'rating', 'proof.ratings.many': 'ratings',
    'show.title': 'See it in action', 'show.sub': 'A quick look at the dictionary, flashcards and quiz.',
    'show.dictTitle': 'Dictionary & Translator', 'show.dictSub': '1,308 words — instant translation both ways',
    'show.flashTitle': 'Flashcards', 'show.flashSub': 'Flip to memorize faster', 'show.quizTitle': 'Quiz', 'show.quizSub': 'Test yourself instantly',
    'phone.flashTitle': 'Master words with smart Flashcards',
    'phone.flashText': 'Flip through real Karakalpak vocabulary and build recall with instant English & Russian translations.',
    'phone.quizTitle': 'Test yourself with instant Quiz',
    'phone.quizText': 'Four options, one right answer. Track your streak and score as you grow from beginner to fluent.',
    'feat.title': 'Everything you need to learn Qaraqalpaq', 'feat.sub': 'One simple toolkit, built for fast progress.',
    'feat.translator': 'Instant Translator', 'feat.translatorText': 'Auto-detects Qaraqalpaq, English or Russian.',
    'feat.words': '1,308 Words', 'feat.wordsText': 'Karakalpak, English and Russian in one place.',
    'feat.flash': 'Smart Flashcards', 'feat.flashText': 'Flip cards to memorize faster.',
    'feat.quiz': 'Quick Quiz', 'feat.quizText': 'Test your knowledge instantly.',
    'cta.title': 'Ready to start learning?',
    // the little mock-ups on the home page (their English words are part of the picture)
    'mock.hello': 'Hello', 'mock.heart': 'Heart', 'mock.whatIs': 'What is <strong>Suw</strong>?',
    'mock.water': 'Water', 'mock.fire': 'Fire', 'mock.earth': 'Earth', 'mock.air': 'Air',
    'mock.search': 'Search a word…', 'mock.all': 'All', 'mock.animals': 'Animals', 'mock.food': 'Food',
    // the flashcard mock-up (Júrek): its back is the real card's back — main meaning big,
    // the other one small; in Russian the two lines swap like on the real card (v131)
    'mock.heartSub': 'Сердце',
    'mock.sky': 'sky', 'mock.flower': 'flower', 'mock.sun': 'Sun', 'mock.moon': 'Moon', 'mock.star': 'Star', 'mock.skyCap': 'Sky',
    // translator (home + dictionary)
    'tr.title': 'Instant Translator',
    'tr.sub': 'Type any word in Qaraqalpaq, English or Russian — it detects the language and translates instantly, right in your browser.',
    'tr.detect': 'Detect language', 'tr.translation': 'Translation', 'tr.hint': 'Translation appears here',
    'tr.placeholder': 'Type in Qaraqalpaq, English or Russian…', 'a11y.clear': 'Clear',
    // a whole sentence was typed (v128): an honest note instead of a word salad
    'tr.sentence': 'We can\u2019t translate this sentence yet.', 'tr.sentenceSub': 'Here are the words we found:',
    'tr.notFound': 'not found', 'tr.inGrammar': 'part of the grammar', 'tr.report': 'Missing a word? Tell us →',
    'tr.missNote': "Words we can't find are saved anonymously, so we know what to add.",   // shown only while MISS_LOG is on
    // word request (home + dictionary)
    'req.title': 'Missing a word? Spotted a mistake?', 'req.text': 'Tell us the word — we read every message and keep the dictionary growing.',
    'req.word': 'Word or phrase in any language', 'req.note': 'Correct spelling, meaning or context (optional)', 'req.send': 'Send it in',
    // dictionary
    'dict.title': 'Explore the Dictionary', 'dict.sub': 'Search across Karakalpak, English and Russian — instantly.',
    'dc.kicker': 'Karakalpak · English · Russian', 'dc.searchLabel': 'Search the dictionary', 'dc.topics': 'Topics', 'dc.pages': 'Pages',
    'dc.trSub': 'A word or a short phrase — Karakalpak, English or Russian.',
    'dc.progOf': 'of {total} words learned', 'dc.prog0': 'No words learned yet — tick the check on a card you already know.',
    'dc.noneH': 'No words here', 'dc.noneQ': 'Nothing for “{q}” yet', 'dc.noneP': 'The dictionary is still growing. Ask for this word — we read every request.',
    'dc.noneIn': 'No “{q}” in {t}', 'dc.noneInP': 'Other topics have it: {n}.', 'dc.inAll': 'Search all topics',
    'dc.request': 'Request this word', 'dc.showAll': 'Show all words', 'dc.failH': 'The words didn’t load', 'dc.retry': 'Try again',
    'dc.flipTo': '{w} — show the meaning', 'dc.more': 'Tap for more', 'dc.learn': 'Mark “{w}” as learned', 'dc.unlearn': '“{w}” is learned — press to undo',
    'dc.page': 'Page {n}', 'dc.prev': 'Previous page', 'dc.next': 'Next page',
    'fc.sub': 'Flip the card, then say if you knew it. The words you know count as learned.',
    'fc.controls': 'Card controls', 'fc.prev': 'Prev', 'fc.flip': 'Flip', 'fc.next': 'Next', 'fc.know': 'I know it',
    'fc.keys': '<kbd>Space</kbd> flip · <kbd>←</kbd> <kbd>→</kbd> move · <kbd>K</kbd> I know it',
    'fc.endH': 'You know {k} of {n}', 'fc.endSome': 'Go through the rest once more, then try the quiz.', 'fc.endAll': 'Every word in this topic is yours.',
    'fc.practise': 'Practise the {n} you didn’t know', 'fc.quiz': 'Quiz this topic', 'fc.nextTopic': 'Next topic: {t}', 'fc.restart': 'Start again',
    'dict.search': 'Search a word in any language...', 'dict.empty': 'No words found. Try a different search or category.',
    'a11y.scrollLeft': 'scroll left', 'a11y.scrollRight': 'scroll right',
    'cats.all': 'All Categories', 'cats.allPill': 'All', 'fc.allWords': 'All words',
    // word cards and flashcards
    'ex.h': 'Example:', 'ex.draft': 'Draft', 'card.tapReveal': 'Tap to reveal', 'card.tapBack': 'Tap to go back', 'btn.markLearned': 'Mark as Learned', 'btn.learned': 'Learned',
    'flash.title': 'Flashcard Mode', 'flash.sub': 'Tap the card to flip. Swipe through and lock in new words.',
    'flash.shuffle': 'Shuffle', 'flash.flip': 'Flip Card', 'a11y.prev': 'previous', 'a11y.next': 'next',
    // quiz
    'quiz.title': 'Quiz Mode', 'quiz.sub': 'Pick the right translation. Four options, one correct answer.',
    'a11y.quizLang': 'Quiz answer language', 'quiz.ansEn': 'English', 'quiz.ansRu': 'Русский',
    'quiz.score': 'Score', 'quiz.streak': 'Streak', 'quiz.answered': 'Answered', 'quiz.start': 'Start Quiz',
    'quiz.whatMean': 'What does this mean?', 'quiz.next': 'Next Question',
    'quiz.correct': 'Correct!', 'quiz.wrong': 'Not quite — the answer is {answer}',
    // quiz rounds (v133)
    'quiz.question': 'Question', 'quiz.toResult': 'See the results',
    'quiz.result': '{n} of {total}',
    'quiz.perfect': 'Perfect round — every answer right!', 'quiz.good': 'Great round!',
    'quiz.low': 'Every round makes the words stick — one more?',
    'quiz.best': 'Best round: {n} of {total}', 'quiz.newBest': 'New record!',
    'quiz.again': 'One more round', 'quiz.other': 'Another category',
    // my profile (D4, 2026-12-11)
    'pf.title': 'My profile', 'pf.yourProgress': 'Your progress', 'pf.since': 'Learning since {date}', 'pf.guestName': 'Guest', 'pf.guestTag': 'Guest',
    'pf.ratingH': 'Rating', 'pf.openTop': 'Open Top', 'pf.sample': 'Sample rating — the real board opens soon.', 'pf.best': 'Best: {n}',
    'pf.prev': 'Previous month', 'pf.next': 'Next month',
    'pf.ratedL': 'Rated answers · {p}% right', 'pf.ratedL0': 'Rated answers', 'pf.firstRated': 'Play a rated quiz',
    'pf.sozleL': 'Sózle wins · {p} played · best run {s}', 'pf.firstSozle': 'Play your first Sózle',
    'pf.duelsL': 'Duels won · {l} lost', 'pf.firstDuel': 'Play your first duel',
    'pf.firstH': 'Your first steps', 'pf.step1': 'Learn your first words with flashcards', 'pf.step2': 'Play a quiz round', 'pf.step3': 'Try a duel with the bot',
    'pf.mistakesH': 'My mistakes', 'pf.mistakesP': '{words} to review from the last two weeks', 'pf.review': 'Review them', 'pf.noMistakes': 'No mistakes to review — nice.',
    'pf.duelsH': 'Duels', 'pf.wld': 'won {w} · lost {l} · draws {d}', 'pf.wl': 'won {w} · lost {l}', 'pf.lg.active': 'Practised', 'pf.lg.perfect': 'Whole plan', 'pf.lg.rest': 'Rest day', 'pf.lg.missed': 'Missed', 'pf.lg.now': 'Today', 'pf.botLevel': 'bot level {n}', 'pf.noDuels': 'No duels yet.',
    'pf.duelWords': 'Words to review from duels ({n})',
    'pf.settingsH': 'Settings', 'pf.goal': 'Daily goal', 'pf.ansLang': 'Quiz answers in', 'pf.theme': 'Theme', 'pf.dark': 'Dark', 'pf.light': 'Light', 'pf.uiLang': 'Interface',
    'pf.accountH': 'Account', 'pf.rename': 'Change name',
    'pf.guestH': 'Create an account to keep this on every device', 'pf.guestP': 'Your progress lives only in this browser for now. With an account you also get a rating and a place on Top.',
    'pf.loading': 'Loading your account…', 'pf.errorH': 'Couldn’t load your account.', 'pf.errorP': 'Your progress on this device is below.',
    'tip.pf.streak': 'Your streak and every day you practised this month.', 'tip.pf.tiles': 'Your numbers — tap one to go and practise.', 'tip.pf.settings': 'Daily goal, answer language, theme and interface language.',
    // the duel (D3, 2026-12-07)
    'duel.h': 'Duel', 'duel.sub': 'Same 10 words. First right answer takes the point.',
    'duel.friend': 'Challenge a friend', 'duel.friendP': 'Send a link — play now or later.',
    'duel.bot': 'Quick match: play a bot now', 'duel.botP': 'No account needed. The bot plays at a learner’s pace.',
    'duel.nick': 'Your nickname', 'duel.nickHint': '2–20 letters, digits, spaces or _', 'duel.nickBad': 'Use 2–20 letters, digits, spaces or _.',
    'duel.recent': 'Recent duels', 'duel.rematch': 'Rematch', 'duel.won': 'Won', 'duel.lost': 'Lost', 'duel.draw': 'Draw',
    'duel.inviteH': 'Your duel link', 'duel.copy': 'Copy', 'duel.copied': 'Copied', 'duel.share': 'Share',
    'duel.shareText': 'Duel me in Karakalpak words — the same 10 words, the first right answer takes the point.',
    'duel.waiting': 'Waiting for {name}…', 'duel.waitingFriend': 'Waiting for your friend…', 'duel.cancel': 'Cancel',
    'duel.botInstead': 'Play a bot while you wait', 'duel.linkKeeps': 'The link works for 14 days — your friend can also play later.',
    'duel.friendName': 'Your friend', 'duel.join': 'Join the duel', 'duel.joinP': 'Your friend challenged you: the same 10 words, first right answer wins.',
    'duel.ready': 'Get ready', 'duel.of': '{n} / {total}', 'duel.you': 'You', 'duel.botTag': 'bot',
    'duel.got': '{name} got it', 'duel.missed': '{name} missed', 'duel.out': 'Wrong — you’re out of this word',
    'duel.timeUp': 'Time’s up', 'duel.nobodyGot': 'Nobody got it', 'duel.plusYou': '+1 You', 'duel.plusThem': '+1 {name}', 'duel.nobody': 'Nobody',
    'duel.exit': 'Leave the duel', 'duel.winH': 'You win!', 'duel.drawH': 'Draw', 'duel.oppWins': '{name} wins',
    'duel.soClose': 'So close — just one word in it.', 'duel.levelDrop': 'Rematch: the bot’s level drops to {n}.', 'duel.levelUp': 'The bot moves up to level {n}.',
    'duel.review': 'Review the words you missed ({n})', 'duel.clean': 'Clean sweep. Nothing to review.',
    'duel.level': 'Level {n}', 'duel.botRecord': 'you won {w} of {g}', 'duel.botFirst': 'your first game', 'duel.play': 'Play',
    'duel.howH': 'How a duel works', 'duel.how1': 'The same 10 words for both of you', 'duel.how2': 'The first right answer takes the word', 'duel.how3': 'A wrong answer locks you out of that word only',
    'duel.nickH': 'Pick a nickname', 'duel.nickP': 'Your opponent will see it.', 'duel.continue': 'Continue', 'duel.missedTag': 'missed',
    'duel.words': 'The 10 words', 'duel.backTop': 'Back to Top',
    'duel.leftH': '{name} left the duel', 'duel.leftWin': '{name} left — you win.', 'duel.finishBot': 'Finish against the bot', 'duel.backDuel': 'Back to Duel', 'duel.botName': 'Bot',
    'duel.leaveQ': 'Leave the duel?', 'duel.leaveYes': 'Yes, leave', 'duel.stay': 'Stay',
    'duel.offlineH': 'Connection lost.', 'duel.offlineP': 'Reconnecting… your answers are kept.',
    'duel.expiredH': 'This invite has expired', 'duel.expiredP': 'Duel links work for 14 days. Start a new one.',
    'duel.usedH': 'This duel already has two players', 'duel.usedP': 'Someone else took this link. Start your own duel.',
    'duel.netErr': 'Couldn’t reach the duel server. Try again soon — or play the bot.', 'duel.busy': 'Lots of duels right now. Try again in a few minutes.',
    'duel.loading': 'Opening the duel…', 'duel.making': 'Making your link…', 'duel.joined': '{name} is here!', 'duel.start': 'Start the duel',
    'duel.ans.en': 'The answers are in English.', 'duel.ans.ru': 'The answers are in Russian.',
    'duel.joinFrom': '{name} challenged you: the same 10 words, first right answer wins.', 'duel.waitHost': 'Waiting for {name} to start…',
    'duel.playNow': 'Play now — {name} plays later', 'duel.playNowFriend': 'Play now — your friend plays later', 'duel.playWords': 'Play my 10 words',
    'duel.asyncP': 'Play your 10 words now. {name} gets the same words; the result comes when you both have played.',
    'duel.doneWait': 'Done: {n} right. Now it’s {name}’s turn — open this link again later for the result.',
    'duel.tabH': 'You’re already in a duel in another tab', 'duel.tabP': 'Finish it there — or play here instead.',
    'duel.playHere': 'Play here', 'duel.newDuel': 'New duel',
    'tip.duel.modes': 'Challenge a friend: send a link, then play together or each in your own time.',
    'tip.duel.bot': 'A bot at your level: it gets harder when you win, easier when you lose.',
    'tip.duel.recent': 'Your last duels — play a rematch.',
    // the leaderboard (D2, 2026-12-07)
    'lb.h': 'Leaderboard', 'lb.tabRating': 'Rating', 'lb.tabWeek': 'This week',
    'lb.subRating': 'Every quiz answer is a match against the word. Win to climb.',
    'lb.subWeek': 'Right rated answers since Monday 00:00 (Tashkent). A fresh start every week.',
    'lb.sample': 'Sample data — made-up players, to show the design.',
    'lb.players': 'Players', 'lb.top3': 'Top 3', 'lb.place': 'Place {n}', 'lb.you': 'You', 'lb.duel': 'Duel',
    'lb.pts.one': 'point', 'lb.pts.many': 'points', 'lb.streak': 'Streak: {n}',
    'lb.myPlace': 'My place', 'lb.of': 'of {n}', 'lb.ratingL': 'Rating', 'lb.weekL': 'This week',
    'lb.noPlace': 'Not on the board yet — answer a quiz round while signed in.',
    'lb.signH': 'Sign in to get on the board', 'lb.signP': 'Your quiz answers will count towards your rating.',
    'lb.emptyH': 'Be one of the first on the board', 'lb.emptyP': 'Sign in and play a rated quiz — your name goes up here.',
    'lb.emptyPin': 'Play a rated quiz — your name goes up here.', 'lb.firstH': 'You’re one of the first here', 'lb.firstP': 'Play another rated quiz to raise your rating.',
    'lb.offline': 'The board is offline right now. Your progress is safe on this device.',
    'qz.rateOff': 'The rating server isn’t answering — this round counts on this device.',
    'pf.nameMany': 'That’s 5 name changes today. Try again tomorrow.', 'pf.nameSave': 'Save',
    'pf.nameRules': '3–20 characters: letters (á ǵ ı ń ó ú and Cyrillic too), digits or _.',
    'name.short': 'At least 3 characters', 'name.long': 'At most 20 characters',
    'name.char': '“{c}” isn’t allowed. Use letters, digits or _', 'name.spaces': 'Spaces become _',
    'qz.rateL': 'Rating', 'qz.rateTop': '#{n} on Top', 'qz.rateSign': 'Sign in to get a rating',
    'lb.playQuiz': 'Play a quiz round',
    'lb.errorH': 'The board didn’t load', 'lb.errorP': 'Check the connection and try again.', 'lb.retry': 'Try again',
    'lb.loading': 'Loading the board…', 'lb.chipStreak': 'My streak: {n}', 'lb.chipRating': 'My rating: {n}',
    'lb.ans.one': 'answer', 'lb.ans.many': 'answers', 'lb.answersN': '{n} {answers}', 'lb.thisWeek': 'this week',
    'lb.toPass': '{n} {pts} to pass {name} (#{place})', 'lb.onTop': 'You’re on top, {n} {pts} ahead of {name}',
    'lb.provMore': 'provisional: {n} more {answers}', 'lb.play': 'Play a rated quiz', 'lb.showMore': 'Show more',
    'lb.howH': 'How the rating works', 'lb.how1': 'Words have a rating too — harder words win you more.',
    'lb.how2': 'Your first 20 answers count more (a rating with “?”).', 'lb.how3': 'The same word counts once a day.',
    'lb.resets': 'Resets Monday 00:00 Tashkent — in {t}', 'lb.dh': '{d}d {h}h', 'lb.hm': '{h}h {m}m',
    'lb.get1': 'A rating that grows with every right answer', 'lb.get2': 'A place in the weekly race', 'lb.get3': 'Duels with friends',
    'lb.toPlace': '{n} to #{place}', 'lb.onTopShort': 'On top', 'lb.duelWith': 'Duel with {name}',
    'tip.lb.tabs': 'Rating — everyone by their rating. This week — right answers since Monday.',
    'tip.lb.podium': 'The top three of the board.',
    'tip.lb.me': 'Your place — or how to get on the board.',
    // the redesigned quiz page (D1, 2026-12-07)
    'qz.topic': 'Topic', 'qz.answers': 'Answers in',
    'qz.cont': 'Continue the round', 'qz.open': 'Unfinished round: {a} of {b}',
    'qz.review': 'Review my mistakes ({n})', 'qz.bestL': 'Best round', 'qz.exit': 'End the round',
    'qz.keys': 'Keys 1–4 pick an answer · Enter = next', 'qz.auto': 'Auto-next', 'qz.wrongH': 'Not quite',
    'qz.words': 'This round’s words', 'qz.rating': 'Rating',
    'qz.rateGuest': 'Sign in — and your answers will count towards your rating',
    // Sózle
    'game.how': "Guess the Karakalpak word in 6 tries. Green = right spot, yellow = wrong spot. New word every day — and you learn its meaning when you're done.",
    'sozle.hint': 'Hint', 'sozle.random': 'Random word', 'a11y.board': 'Game board', 'a11y.keyboard': 'Keyboard',
    'game.letters': "Letters á, ǵ, ı, ń, ó, ú are on the keyboard above — that's what makes it Qaraqalpaq",
    'game.kbd': "You can type on your own keyboard too, in any layout. For á ǵ ı ń ó ú type the letter, then <kbd>'</kbd> — <kbd>a</kbd><kbd>'</kbd> gives á.",
    // ---- PORTION 3 (v131): the strings app.js builds itself ----
    // translator
    'tr.lang.kk': 'Qaraqalpaq', 'tr.lang.en': 'English', 'tr.lang.ru': 'Русский',
    'tr.to.kk': 'English · Русский',   // what a Karakalpak word is translated into
    'tr.find': 'Find in dictionary →', 'tr.more': 'More matches:', 'tr.didYouMean': 'Did you mean:',
    // ⇄ (v133)
    'tr.swap': 'Swap the languages', 'tr.swapSentence': "Whole sentences can't be swapped yet",
    'tr.swapEmpty': 'Type a word first', 'tr.swapNone': 'Nothing to swap — this word is not in the dictionary',
    'tr.noMatch': "No exact match — this word isn't in the dictionary yet ({n} words and growing).",
    // the phrasebook in the translator (v134). tpl.* are NOT interface text: they are the
    // English sentence of a template and are read from STRINGS_EN whatever the interface
    // language is (the Russian one from STRINGS_RU) — see matchTemplate()
    'tr.phrasebook': 'From the phrasebook',
    // a sentence built by the sentence engine (v135, beta)
    'tr.beta': 'beta', 'tr.betaNote': 'Built from grammar rules — may contain mistakes', 'tr.byWord': 'Word by word',
    'tpl.name': 'My name is {x}.', 'tpl.age': "I'm {n} {years} old.", 'tpl.years.one': 'year', 'tpl.years.many': 'years',
    // dictionary, progress, flashcards, quiz
    'dict.count': 'Showing {n} of {total} {words}', 'dict.words.one': 'word', 'dict.words.many': 'words',
    'dict.none': '0 results found', 'data.failed': 'Could not load dictionary data.',
    'wotd.label': 'Word of the Day',
    'progress.bar': '{n} / {total} words learned',
    'pw.today': 'Learned Today', 'pw.total': 'Total Learned', 'pw.streak': 'Day Streak', 'pw.quizBest': 'Quiz Best',
    // the streak badge in the header (v136)
    'streak.days.one': '{n} day in a row', 'streak.days.many': '{n} days in a row',
    'streak.zero': 'No streak yet',
    // real numbers in the home social proof, shown only above 50 learners (v137)
    'proof.real': '{n} {people} have practised Karakalpak here · came back on another day: {r}',
    'proof.people.one': 'learner', 'proof.people.many': 'learners',
    // accounts (v137, Part 3b)
    'auth.signIn': 'Sign in', 'auth.create': 'Create an account',
    'auth.tabSignIn': 'Sign in', 'auth.tabCreate': 'Create account',
    'auth.why': 'Keep your progress, streak and rating on every device.',
    'auth.optional': 'You can learn and play without an account. You need one for a rating and a place in Top.',
    'auth.username': 'Name on the leaderboard', 'auth.usernameHint': '3–20 letters, digits or _ · no real name needed',
    'auth.email': 'E-mail', 'auth.password': 'Password', 'auth.passwordHint': 'At least 8 characters',
    'auth.submitIn': 'Sign in', 'auth.submitCreate': 'Create account', 'auth.close': 'Close', 'auth.busy': 'One moment…',
    'auth.checkMail': 'Almost done: open the link in the e-mail we sent to {email}.',
    'auth.err.invalid': 'Wrong e-mail or password.', 'auth.err.exists': 'There is already an account with this e-mail — sign in instead.',
    'auth.err.taken': 'This name is taken — try another one.', 'auth.err.nameFormat': 'The name needs 3–20 letters, digits or _.',
    'auth.err.email': 'Check the e-mail address', 'auth.err.password': 'At least 8 characters',
    'auth.err.rate': 'Too many tries. Wait a minute and try again.', 'auth.err.network': 'No connection. Try again.',
    'auth.err.generic': 'Something went wrong. Try again.',
    'a11y.profile': 'Your profile: {name}',
    'profile.rating': 'Rating', 'profile.provisional': 'Provisional: settles after 20 rated answers',
    'profile.signOut': 'Sign out', 'profile.delete': 'Delete account',
    'profile.deleteConfirm': 'Delete the account and all its data? This cannot be undone.',
    'profile.deleteYes': 'Yes, delete', 'profile.cancel': 'Cancel',
    'streak.signHint': 'Sign in so your streak isn’t lost on another device',
    'footer.privacy': 'Privacy',
    // the privacy page (v137)
    'priv.title': 'Privacy', 'priv.toc': 'On this page',
    'priv.lead': 'Qaraqalpaq Tili is a free, non-commercial project. Here is exactly what it keeps — and what it doesn\'t.',
    'priv.storeH': 'What is stored',
    'priv.store': '<li><strong>Your e-mail and password</strong> — only if you create an account. The password is kept by Supabase, our database host, as a one-way hash: nobody can read it.</li><li><strong>Your name on the leaderboard</strong> — the one you choose. A real name is not needed.</li><li><strong>Your progress</strong> — learned words, quiz results (each rated answer too) and the words you got wrong (to review them), your daily goal, rating, streak and Sózle stats, so they follow you to other devices. Without an account they stay only in this browser. An unfinished quiz round is also kept only in this browser.</li><li><strong>Duels with friends</strong> — the nickname you type (or your account name), your answers and the score. Both players and anyone with the duel link can see the names and the score. Duels are deleted after 90 days. Duels with the bot stay in this browser.</li><li><strong>Anonymous visit counters</strong> — a random device number and, for each day, how many pages, quiz answers, Sózle games and learned words. This shows how many people come back. If you are signed in, the day is linked to your account.</li><li><strong>Words the translator could not find</strong> — saved without anything about you, so we know which words to add.</li><li><strong>What you send in the feedback and “missing word” forms</strong> — it goes to Google Forms.</li>',
    'priv.notH': 'What is not stored',
    'priv.not': 'Our database keeps no IP addresses, no browser details, no location and no contacts. There are no ads and no advertising cookies, and no data is sold or shared. Our hosts (Vercel and Supabase) see IP addresses in short-lived technical logs, as every website host does. If your browser sends “Do Not Track” or Global Privacy Control, no visit counters are sent at all.',
    'priv.deleteH': 'How to delete your account',
    'priv.delete': 'Sign in, press your avatar in the top right corner → <strong>Delete account</strong> → <strong>Yes, delete</strong>. The account, your name, your saved progress and your rating are deleted at once and for good. The anonymous day counters stay, but no longer point to you. Finished duels keep the name you played under until they are deleted after 90 days. Progress saved in this browser stays until you clear the site\'s data.',
    'priv.contactH': 'Questions',
    'priv.contact': 'Write to',
    'priv.updated': 'Last updated: 20 December 2026',
    'streak.how': 'Every day: a word, a quiz or Sózle',
    'streak.todayDone': 'Today is done',
    'streak.todayNot': 'Not yet today',
    'streak.week': 'This week',
    'streak.wd': 'Mo,Tu,We,Th,Fr,Sa,Su',
    'a11y.streak': 'Day streak: {n}. Show this week',
    'tip.index.streak': 'Your day streak. Learn a word, answer a quiz or play Sózle every day to keep it burning.',
    'flash.none': 'No words in this category',
    // Sózle
    'sozle.played': '{n} played', 'sozle.won': '{n} won', 'sozle.streak': '{n} streak',
    'sozle.enter': 'ENTER', 'a11y.backspace': 'Backspace', 'sozle.short': 'Not enough letters', 'sozle.practice': 'practice',
    'sozle.means': 'It means: {en} · {ru}',
    // the cheer after 1, 2, … 6 guesses (Ájayıp is Karakalpak on purpose, in both languages)
    'sozle.cheer1': 'Genius!', 'sozle.cheer2': 'Ájayıp!', 'sozle.cheer3': 'Great!', 'sozle.cheer4': 'Nice!', 'sozle.cheer5': 'Good!', 'sozle.cheer6': 'Phew!',
    'sozle.wordWas': 'The word was:', 'sozle.learned': 'You just learned a Karakalpak word',
    'sozle.copy': 'Copy result', 'sozle.copied': 'Copied', 'sozle.tg': 'Share on Telegram',
    'sozle.sharePractice': '(practice)',   // in the copied result instead of "#123"
    'sz.correct': 'right spot', 'sz.present': 'wrong spot', 'sz.absent': 'not in the word',   // a guessed letter's state, in words
    'sz.kicker': 'Word game', 'sz.exit': 'Leave the game', 'sz.played': 'Played', 'sz.won': 'Won', 'sz.streak': 'Streak',
    'sz.solved': 'Solved in {n} of 6', 'sz.lost': 'Not this time', 'sz.flash': 'Practise in flashcards', 'sz.next': 'Next word in', 'sz.another': 'Play another word', 'sz.todayWon': "Today's word: solved in {n}/6", 'sz.todayLost': "Today's word: not solved", 'sz.nextIn': 'next word in',
    // word request
    'req.empty': 'Please type the word first.', 'req.thanks': "Raxmet! Got it — we'll review this word soon.",
    // feedback card
    'fb.title': 'Enjoying Qaraqalpaq Tili?', 'fb.sub': 'Rate the site — it takes 5 seconds and helps a lot.',
    'a11y.close': 'Close', 'a11y.rating': 'Rating', 'fb.star': '{n} {stars}', 'fb.stars.one': 'star', 'fb.stars.many': 'stars',
    'fb.placeholder': 'What should we improve? (optional)', 'fb.send': 'Send',
    'fb.thanks': 'Raxmet! Thank you', 'fb.thanksSub': 'Your feedback helps Qaraqalpaq Tili grow.',
    'fb.raxmet': 'Raxmet!', 'fb.youRated': 'You rated {n}★', 'fb.change': 'change', 'fb.addComment': 'Add a comment',
    // guide: buttons, the note under "?", the captions (html: <kbd>, the colour swatches)
    'tour.next': 'Next', 'tour.skip': 'Skip', 'tour.done': 'Done',
    'tour.askTitle': 'Need a quick tour?', 'tour.askSub': 'Three quick tips · 15 seconds', 'tour.askYes': 'Show me', 'tour.askNo': 'No thanks',
    'a11y.tour': 'How to use this page', 'a11y.tourAsk': 'Page tour',
    'tip.index.tr': 'Type any word — the language is detected automatically.',
    'tip.index.game': 'A new Karakalpak word to guess every day.',
    'tip.index.req': 'Missing a word or spotted a mistake? Tell us here.',
    // HOME (redesign 2026-12-01): the new home page; {n} = counted from the data, never typed in
    'h.mine': '{n} {words} learned · {d} {days} this month', 'h.days.one': 'day', 'h.days.many': 'days', 'td.sub': 'Here’s your plan for today.',
    'req.link': 'Missing a word or spotted a mistake?', 'footer.about': 'About',
    // ABOUT (home, #about). about.story = 2–3 sentences by Musa; about.kk = one line in Karakalpak (the same in EN and RU), about.kkTr = its translation
    'about.h': 'Who made this, and why', 'about.story': 'Hi, I’m Musa. I built Qaraqalpaq Tili because I couldn’t find a simple, modern way to learn Karakalpak online, so I made one. It’s free, and I keep adding words and new ways to practice. If a word is missing or wrong, write to me on Telegram.', 'about.kk': 'Xosh keldińiz!', 'about.kkTr': 'Welcome!',
    'about.checked': 'Every word is checked by a native speaker from Nukus.',
    'about.phrases.one': 'phrase', 'about.phrases.many': 'phrases', 'about.topics.one': 'topic', 'about.topics.many': 'topics',
    'h.letters': 'Karakalpak letters — tap to type', 'h.lettersAria': 'Type {l} into the translator', 'dc.lettersAria': 'Type {l} into the search',
    'h.wotd': 'Word of the day', 'h.learnIt': 'Learn it', 'h.inDict': 'In the dictionary', 'h.weekWords': "This week's words",
    'h.pos.verb': 'verb', 'h.pos.adjective': 'adjective', 'h.pos.numeral': 'numeral', 'h.pos.phrase': 'phrase',
    'h.total': 'Words learned', 'h.today': 'Learned today', 'h.best': 'Quiz record',
    'h.firstWord': 'Learn your first word', 'h.startToday': 'Start with one word today', 'h.firstRecord': 'Set your first record',
    'h.streakN.one': 'day streak', 'h.streakN.many': 'day streak',
    'h.streakStart': 'Start your streak today', 'h.streakSub': 'A word, a quiz or a Sózle game a day keeps it alive',
    'h.days30': 'Days practised in 30 days', 'h.weekLearned': 'Words learned this week',
    'h.cont': 'Continue learning', 'h.ofWords': '{a} of {b} words learned', 'h.nextWords': 'Next words', 'h.go': 'Continue',
    'h.phrase': 'Phrase of the day', 'h.tryIt': 'Try it in the translator',
    'h.practice': 'Practice',
    'h.m.dictP': '{n} words in three languages',
    'h.m.flashP': 'Flip, remember, repeat',
    'h.m.quizP': 'Four options, one right answer',
    'h.m.sozleP': 'Guess the word of the day',
    'h.steps': 'First steps',
    'h.s1': 'Learn your first 10 words', 'h.s3': 'Finish a quiz round', 'h.s4': 'Play a game of Sózle',
   
    'h.words.one': 'word', 'h.words.many': 'words', 'h.wordsN': '{n} {words}',
    'h.topics': 'Pick a topic', 'h.allTopics': 'All {n} topics', 'h.upNext': 'Up next', 'h.learnedLw': 'learned',
    // the "Today" card: today's plan + the streak (Part 3, 2026-12-07)
    'td.plan': 'Today’s plan',
    'td.goal': 'Goal: {n} {words} a day', 'td.change': 'Change', 'td.goalAria': 'Change the daily goal',
    'td.pickH': 'Pick your daily goal', 'td.pickP': 'How many new words a day? You can change it any time.',
    'td.g.casual': 'Casual', 'td.g.regular': 'Regular', 'td.g.serious': 'Serious', 'td.gN': '{n} {words} a day',
    'td.t1.one': 'Learn {n} new word', 'td.t1.many': 'Learn {n} new words', 'td.topic': 'Topic: {cat}',
    'td.t2r': 'Review your mistakes', 'td.t2rP.one': '{n} word to put right', 'td.t2rP.many': '{n} words to put right',
    'td.t2q': 'Finish a quiz round', 'td.t3': 'Play today’s Sózle', 'td.t3P': 'One word a day, six tries',
    'td.done': 'Done', 'td.ringOf': '{a} of {b}', 'td.ringL': 'tasks done',
    'td.perfect': 'Perfect day!', 'td.perfectP': 'The whole plan is done. Come back tomorrow for a new one.',
    'td.keep': 'Any one task keeps your streak alive. The whole plan makes a perfect day.',
    'td.rest': 'One free rest day a week: miss a day and your streak survives.',
    'td.restUsed': 'This week’s rest day is used. Don’t miss another day.',
    'tw.perfect': 'perfect day', 'tw.active': 'streak kept', 'tw.rest': 'rest day', 'tw.missed': 'missed', 'tw.today': 'today', 'tw.future': 'not yet', 'tw.before': 'before your first day',
    'tip.index.today': 'Your plan for today. Any one task keeps the streak; all three make a perfect day.',
    'tip.index.keys': 'The six Karakalpak letters English has no key for — tap one to type it into the translator.',
    'tip.dict.search': 'Search in any of the 3 languages — plain letters work too: salem finds Sálem.',
    'tip.dict.card': 'Click a card to see the translation.', 'tip.dict.cardTouch': 'Tap a card to see the translation.',
    'tip.learn': 'Mark the words you know — your progress is saved on this device.',
    'tip.flash.card': 'Click the card or press <kbd>Space</kbd> to flip it.', 'tip.flash.cardTouch': 'Tap the card to flip it.',
    'tip.flash.next': 'Next word: this arrow, or <kbd>←</kbd> <kbd>→</kbd> on your keyboard.',
    'tip.flash.swipe': 'Swipe right if you know the word, left to see it again.',
    'tip.flash.know': 'Knew it? Press <kbd>K</kbd> or this button — the word counts as learned and the next one comes.',
    'tip.quiz.lang': 'Choose the language of the answers: English or Русский.',
    'tip.quiz.cat': 'Pick one topic — or keep all categories.',
    'tip.quiz.start': 'A round is 10 questions with 4 options each — one of them is right.',
    'tip.quiz.options': 'Pick the right translation — one of the 4 is correct.',
    'tip.quiz.top': 'Which question of the round this is, your score and your streak of right answers.',
    'tip.quiz.result': 'Play one more round — or pick another category.',
    'tip.game.board': 'Six tries to guess the 5-letter word: <i class="tour-swatch is-correct"></i> right spot, <i class="tour-swatch is-present"></i> wrong spot.',
    'tip.game.keys': "Type on your own keyboard, in any layout — for á ǵ ı ń ó ú press the letter, then <kbd>'</kbd>.",
    'tip.game.keysTouch': 'Tap the letters — á ǵ ı ń ó ú have their own keys — then ENTER.',
    'tip.game.hint': 'Stuck? The hint shows what the word means.',
    'tip.game.free': 'Done for today? Play a random word — it does not change your stats.',
    // 404.html (v132)
    'nf.title': 'This page wandered off', 'nf.kicker': 'Error 404', 'nf.search': 'Search', 'nf.links': 'Pages', 'nf.text': 'The link may be old or mistyped — but all the words are still here.', 'nf.home': 'Back to the home page',
  };
  // Russian, built in portion by portion after Musa's "ок" (tone «ты», gender-neutral wording).
  const STRINGS_RU = {
    'ttl.home': 'Qaraqalpaq Tili — каракалпакский язык онлайн', 'ttl.dictionary': 'Словарь — Qaraqalpaq Tili', 'ttl.flashcards': 'Карточки — Qaraqalpaq Tili', 'ttl.quiz': 'Квиз — Qaraqalpaq Tili', 'ttl.game': 'Sózle — каракалпакская игра в слова | Qaraqalpaq Tili', 'ttl.top': 'Топ — Qaraqalpaq Tili', 'ttl.duel': 'Дуэль — Qaraqalpaq Tili', 'ttl.profile': 'Мой профиль — Qaraqalpaq Tili', 'ttl.privacy': 'Приватность — Qaraqalpaq Tili', 'ttl.404': 'Страница не найдена — Qaraqalpaq Tili',   // the browser tab
    'nav.home': 'Главная',
    'nav.dictionary': 'Словарь',
    'nav.flashcards': 'Карточки',
    'nav.quiz': 'Квиз', 'nav.top': 'Топ', 'nav.duel': 'Дуэль', 'nav.learn': 'Учёба', 'nav.me': 'Я',
    'a11y.logo': 'Логотип Qaraqalpaq Tili',
    'a11y.help': 'Как пользоваться сайтом',
    'a11y.tabs': 'Главное меню',
    'a11y.skip': 'К содержимому', 'a11y.trInput': 'Текст для перевода', 'a11y.reqWord': 'Слово, которого нет', 'a11y.reqNote': 'Подробности (необязательно)', 'a11y.fbComment': 'Твой комментарий',
    'a11y.toRu': 'Переключить на русский',
    'a11y.toLight': 'Включить светлую тему', 'a11y.toDark': 'Включить тёмную тему',
    'a11y.toEn': 'Переключить на английский',
    'footer.tagline': 'Помогаем каракалпакскому языку жить — слово за словом.',
    'footer.questions': 'Есть вопросы?',
    'footer.guide': 'Подсказки',
    'footer.guideTitle': 'Короткая экскурсия по странице',
    'hero.tag': '<span class="ht-tag">Qaraqalpaq Tili</span> <span class="ht-tag">— твой путь в каракалпакский</span>',   // v133
    'hero.title': '<span class="ht-l">Учи</span> <span class="hero-accent ht-l">каракалпакский</span> <span class="ht-l">по-новому.</span>',
    'hero.sub': 'Мгновенный переводчик, словарь, карточки и квизы для нового поколения — быстро, ярко и по-настоящему весело.',
    'hero.try': 'Попробуй переводчик',
    'cta.exploreDict': 'Открой словарь',
    'stat.words': 'Слова',
    'stat.categories': 'Категории',
    'stat.languages': 'Языки',
    'home.exploreAll': 'Открой все 1 308 слов в словаре →',
    'home.sozle': '<strong>Новое — Sózle:</strong> игра в каракалпакские слова. Угадай слово дня за 6 попыток →',
    'proof.caption': 'Мы только запустились — будь среди <strong>первых</strong>, кто учит каракалпакский онлайн',
    'proof.words': 'Настоящие слова, проверенные носителем языка',
    'proof.rate': 'Оцени сайт',                 // v133: the rating instead of «0/5 · Ждём твою оценку»
    'proof.ratingCount': '{n} {ratings}',
    'proof.ratings.one': 'оценка',
    'proof.ratings.few': 'оценки',
    'proof.ratings.many': 'оценок',
    'proof.tell': 'Расскажи, что думаешь —',
    'show.title': 'Посмотри в деле',
    'show.sub': 'Коротко: словарь, карточки и квиз.',
    'show.dictTitle': 'Словарь и переводчик',
    'show.dictSub': '1 308 слов — мгновенный перевод в обе стороны',
    'show.flashTitle': 'Карточки',
    'show.flashSub': 'Переворачивай и запоминай быстрее',
    'show.quizTitle': 'Квиз',
    'show.quizSub': 'Проверь себя за минуту',
    'phone.flashTitle': 'Запоминай слова с умными карточками',
    'phone.flashText': 'Листай настоящие каракалпакские слова и тренируй память — с переводом на английский и русский.',
    'phone.quizTitle': 'Проверь себя в квизе',
    'phone.quizText': 'Четыре варианта, один верный. Следи за серией и счётом — и расти от новичка до знатока.',
    'feat.title': 'Всё, чтобы выучить каракалпакский',
    'feat.sub': 'Простой набор — для быстрого прогресса.',
    'feat.translator': 'Мгновенный переводчик',
    'feat.translatorText': 'Сам узнаёт каракалпакский, английский и русский.',
    'feat.words': '1 308 слов',
    'feat.wordsText': 'Каракалпакский, английский и русский в одном месте.',
    'feat.flash': 'Умные карточки',
    'feat.flashText': 'Переворачивай карточки и запоминай быстрее.',
    'feat.quiz': 'Быстрый квиз',
    'feat.quizText': 'Проверь знания за пару минут.',
    'cta.title': 'Ну что, начнём?',
    'tr.title': 'Мгновенный переводчик',
    'tr.sub': 'Напиши любое слово на каракалпакском, английском или русском — язык определится сам, а перевод появится сразу, прямо в браузере.',
    'tr.detect': 'Язык: авто',
    'tr.translation': 'Перевод',
    'tr.hint': 'Здесь появится перевод',
    'tr.placeholder': 'Пиши на каракалпакском, английском или русском…',
    'a11y.clear': 'Очистить',
    'req.title': 'Нет нужного слова? Нашлась ошибка?',
    'req.text': 'Напиши слово — мы читаем каждое сообщение и пополняем словарь.',
    'req.word': 'Слово или фраза на любом языке',
    'req.note': 'Правильное написание, значение или пример (по желанию)',
    'req.send': 'Отправить',
    'mock.whatIs': 'Что значит <strong>Suw</strong>?',
    'quiz.correct': 'Верно!',
    'mock.search': 'Найди слово…',
    'mock.all': 'Все',
    'mock.animals': 'Животные',
    'mock.food': 'Еда',
    'ex.h': 'Пример:', 'ex.draft': 'Черновик',
    'card.tapReveal': 'Нажми, чтобы открыть',
    'quiz.whatMean': 'Что это значит?',
    'mock.hello': 'Привет',
    'mock.water': 'Вода',
    'mock.fire': 'Огонь',
    'mock.earth': 'Земля',
    'mock.air': 'Воздух',
    'mock.sky': 'небо',
    'mock.flower': 'цветок',
    'mock.sun': 'Солнце',
    'mock.moon': 'Луна',
    'mock.star': 'Звезда',
    'mock.skyCap': 'Небо',
    'mock.heart': 'Сердце',      // v131: Russian first, as on the real flashcard in RU …
    'mock.heartSub': 'Heart',    // … and the English meaning under it
    // PORTION 2 (dictionary, flashcards, quiz, Sózle), approved by Musa 2026-10-10 with two edits (№20, №27)
    'dict.title': 'Загляни в словарь',
    'dc.kicker': 'Каракалпакский · английский · русский', 'dc.searchLabel': 'Поиск по словарю', 'dc.topics': 'Темы', 'dc.pages': 'Страницы',
    'dc.trSub': 'Слово или короткая фраза — по-каракалпакски, по-английски или по-русски.',
    'dc.progOf': 'из {total} слов выучено', 'dc.prog0': 'Пока ни одного выученного слова — отметь галочкой карточку, которую уже знаешь.',
    'dc.noneH': 'Здесь пусто', 'dc.noneQ': 'По запросу «{q}» пока ничего', 'dc.noneP': 'Словарь ещё растёт. Попроси добавить это слово — мы читаем каждую заявку.',
    'dc.noneIn': 'В теме {t} нет «{q}»', 'dc.noneInP': 'Зато есть в других темах: {n}.', 'dc.inAll': 'Искать во всех темах',
    'dc.request': 'Попросить это слово', 'dc.showAll': 'Показать все слова', 'dc.failH': 'Слова не загрузились', 'dc.retry': 'Попробовать снова',
    'dc.flipTo': '{w} — показать перевод', 'dc.more': 'Подробнее', 'dc.learn': 'Отметить «{w}» как выученное', 'dc.unlearn': '«{w}» выучено — нажми, чтобы отменить',
    'dc.page': 'Страница {n}', 'dc.prev': 'Предыдущая страница', 'dc.next': 'Следующая страница',
    'fc.sub': 'Переверни карточку и скажи, знаешь ли слово. Знакомые слова идут в выученные.',
    'fc.controls': 'Управление карточкой', 'fc.prev': 'Назад', 'fc.flip': 'Перевернуть', 'fc.next': 'Дальше', 'fc.know': 'Знаю',
    'fc.keys': '<kbd>Пробел</kbd> перевернуть · <kbd>←</kbd> <kbd>→</kbd> листать · <kbd>K</kbd> знаю',
    'fc.endH': 'Ты знаешь {k} из {n}', 'fc.endSome': 'Пройди оставшиеся ещё раз, а потом попробуй квиз.', 'fc.endAll': 'Все слова этой темы — твои.',
    'fc.practise': 'Повторить незнакомые: {n}', 'fc.quiz': 'Квиз по этой теме', 'fc.nextTopic': 'Следующая тема: {t}', 'fc.restart': 'Начать заново',
    'dict.sub': 'Ищи по-каракалпакски, по-английски и по-русски — мгновенно.',
    'dict.empty': 'Ничего не нашлось. Попробуй другое слово или категорию.',
    'dict.search': 'Найди слово на любом языке…',
    'a11y.scrollLeft': 'Прокрутить влево',
    'a11y.scrollRight': 'Прокрутить вправо',
    'flash.title': 'Учи по карточкам',
    'flash.sub': 'Нажми на карточку — она перевернётся. Листай и закрепляй новые слова.',
    'flash.shuffle': 'Перемешать',
    'flash.flip': 'Перевернуть',
    'btn.markLearned': 'Я это знаю',
    'a11y.prev': 'Предыдущая карточка',
    'a11y.next': 'Следующая карточка',
    'quiz.title': 'Проверь себя',
    'quiz.sub': 'Выбери правильный перевод. Четыре варианта — один верный.',
    'quiz.ansEn': 'Английский',
    'quiz.ansRu': 'Русский',
    'quiz.score': 'Счёт',
    'quiz.streak': 'Серия',
    'quiz.answered': 'Всего',
    'quiz.start': 'Начать квиз',
    'quiz.next': 'Следующий вопрос',
    'a11y.quizLang': 'Язык ответов',
    'game.how': 'Угадай каракалпакское слово за 6 попыток. Зелёный — буква на своём месте, жёлтый — буква есть, но не там. Каждый день новое слово, а в конце узнаешь, что оно значит.',
    'sozle.hint': 'Подсказка',
    'sozle.random': 'Ещё слово',
    'game.letters': 'Буквы á, ǵ, ı, ń, ó, ú есть на клавиатуре выше — в них вся каракалпакская фишка',
    'game.kbd': "Можно печатать и на своей клавиатуре, в любой раскладке. Для á ǵ ı ń ó ú набери букву, а потом <kbd>'</kbd> (в русской раскладке — клавиша Э): <kbd>a</kbd><kbd>'</kbd> даёт á.",
    'a11y.board': 'Игровое поле',
    'a11y.keyboard': 'Клавиатура',
    'cats.all': 'Все категории', 'fc.allWords': 'Все слова',
    'cats.allPill': 'Все',
    'card.tapBack': 'Нажми, чтобы вернуться',
    'btn.learned': 'Выучено',
    'quiz.wrong': 'Не совсем — правильный ответ: {answer}',
    // раунды квиза (v133)
    'quiz.question': 'Вопрос',
    'quiz.toResult': 'Итоги раунда',
    'quiz.result': '{n} из {total}',
    'quiz.perfect': 'Идеальный раунд — все ответы верные!',
    'quiz.good': 'Отличный раунд!',
    'quiz.low': 'С каждым раундом слова запоминаются лучше — ещё один?',
    'quiz.best': 'Лучший раунд: {n} из {total}',
    'quiz.newBest': 'Новый рекорд!',
    'quiz.again': 'Ещё раунд',
    'quiz.other': 'Другая категория',
    // мой профиль (D4, 2026-12-11)
    'pf.title': 'Мой профиль', 'pf.yourProgress': 'Твой прогресс', 'pf.since': 'Учишь с {date}', 'pf.guestName': 'Гость', 'pf.guestTag': 'Гость',
    'pf.ratingH': 'Рейтинг', 'pf.openTop': 'Открыть Топ', 'pf.sample': 'Пример рейтинга — настоящая таблица скоро.', 'pf.best': 'Рекорд: {n}',
    'pf.prev': 'Предыдущий месяц', 'pf.next': 'Следующий месяц',
    'pf.ratedL': 'Рейтинговых ответов · {p}% верно', 'pf.ratedL0': 'Рейтинговых ответов', 'pf.firstRated': 'Сыграй рейтинговый квиз',
    'pf.sozleL': 'Побед в Sózle · сыграно {p} · лучшая серия {s}', 'pf.firstSozle': 'Сыграй первый Sózle',
    'pf.duelsL': 'Побед в дуэлях · поражений {l}', 'pf.firstDuel': 'Сыграй первую дуэль',
    'pf.firstH': 'Первые шаги', 'pf.step1': 'Выучи первые слова на карточках', 'pf.step2': 'Сыграй раунд квиза', 'pf.step3': 'Попробуй дуэль с ботом',
    'pf.mistakesH': 'Мои ошибки', 'pf.mistakesP': '{words} на повторение за две недели', 'pf.review': 'Повторить', 'pf.noMistakes': 'Ошибок для повторения нет — отлично.',
    'pf.duelsH': 'Дуэли', 'pf.wld': 'побед {w} · поражений {l} · ничьих {d}', 'pf.wl': 'побед {w} · поражений {l}', 'pf.lg.active': 'Практика', 'pf.lg.perfect': 'Весь план', 'pf.lg.rest': 'Выходной', 'pf.lg.missed': 'Пропуск', 'pf.lg.now': 'Сегодня', 'pf.botLevel': 'уровень бота {n}', 'pf.noDuels': 'Дуэлей пока не было.',
    'pf.duelWords': 'Слова из дуэлей на повторение ({n})',
    'pf.settingsH': 'Настройки', 'pf.goal': 'Цель на день', 'pf.ansLang': 'Ответы в квизе на', 'pf.theme': 'Тема', 'pf.dark': 'Тёмная', 'pf.light': 'Светлая', 'pf.uiLang': 'Интерфейс',
    'pf.accountH': 'Аккаунт', 'pf.rename': 'Сменить имя',
    'pf.guestH': 'Создай аккаунт — и всё это будет с тобой на любом устройстве', 'pf.guestP': 'Пока прогресс хранится только в этом браузере. С аккаунтом у тебя будет ещё рейтинг и место в Топе.',
    'pf.loading': 'Загружаем аккаунт…', 'pf.errorH': 'Не удалось загрузить аккаунт.', 'pf.errorP': 'Ниже — прогресс на этом устройстве.',
    'tip.pf.streak': 'Твоя серия и все дни занятий в этом месяце.', 'tip.pf.tiles': 'Твои цифры — нажми, чтобы пойти позаниматься.', 'tip.pf.settings': 'Цель на день, язык ответов, тема и язык интерфейса.',
    // дуэль (D3, 2026-12-07)
    'duel.h': 'Дуэль', 'duel.sub': 'Одни и те же 10 слов. Кто первым ответит верно — тот берёт очко.',
    'duel.friend': 'Вызвать друга', 'duel.friendP': 'Отправь ссылку — играйте сейчас или позже.',
    'duel.bot': 'Быстрая игра: сразись с ботом', 'duel.botP': 'Без аккаунта. Бот играет в темпе обычного ученика.',
    'duel.nick': 'Твой ник', 'duel.nickHint': '2–20 букв, цифр, пробелов или _', 'duel.nickBad': 'Нужно 2–20 букв, цифр, пробелов или _.',
    'duel.recent': 'Недавние дуэли', 'duel.rematch': 'Реванш', 'duel.won': 'Победа', 'duel.lost': 'Поражение', 'duel.draw': 'Ничья',
    'duel.inviteH': 'Ссылка на дуэль', 'duel.copy': 'Копировать', 'duel.copied': 'Скопировано', 'duel.share': 'Поделиться',
    'duel.shareText': 'Сразимся в каракалпакских словах — 10 одинаковых слов, кто первым ответит верно, берёт очко.',
    'duel.waiting': 'Ждём: {name}…', 'duel.waitingFriend': 'Ждём твоего друга…', 'duel.cancel': 'Отмена',
    'duel.botInstead': 'Сыграть с ботом, пока ждёшь', 'duel.linkKeeps': 'Ссылка работает 14 дней — друг может сыграть и позже.',
    'duel.friendName': 'Твой друг', 'duel.join': 'Принять вызов', 'duel.joinP': 'Тебя вызвали на дуэль: 10 одинаковых слов, кто первым ответит верно — побеждает.',
    'duel.ready': 'Приготовься', 'duel.of': '{n} / {total}', 'duel.you': 'Ты', 'duel.botTag': 'бот',
    'duel.got': '{name} — верно!', 'duel.missed': '{name} — мимо', 'duel.out': 'Мимо — это слово уже не твоё',
    'duel.timeUp': 'Время вышло', 'duel.nobodyGot': 'Никто не угадал', 'duel.plusYou': '+1 тебе', 'duel.plusThem': '+1 — {name}', 'duel.nobody': 'Никто',
    'duel.exit': 'Выйти из дуэли', 'duel.winH': 'Победа!', 'duel.drawH': 'Ничья', 'duel.oppWins': 'Победа: {name}',
    'duel.soClose': 'Совсем чуть-чуть — всего одно слово.', 'duel.levelDrop': 'Реванш: бот опустится до уровня {n}.', 'duel.levelUp': 'Бот поднимается до уровня {n}.',
    'duel.review': 'Повторить пропущенные слова ({n})', 'duel.clean': 'Чисто! Повторять нечего.',
    'duel.level': 'Уровень {n}', 'duel.botRecord': 'побед: {w} из {g}', 'duel.botFirst': 'первая игра', 'duel.play': 'Играть',
    'duel.howH': 'Как проходит дуэль', 'duel.how1': 'Вам обоим — одни и те же 10 слов', 'duel.how2': 'Кто первым ответит верно — берёт слово', 'duel.how3': 'Ошибка закрывает только это слово',
    'duel.nickH': 'Выбери ник', 'duel.nickP': 'Его увидит соперник.', 'duel.continue': 'Дальше', 'duel.missedTag': 'мимо',
    'duel.words': '10 слов', 'duel.backTop': 'К таблице лидеров',
    'duel.leftH': '{name} покидает дуэль', 'duel.leftWin': '{name} не доигрывает — победа твоя.', 'duel.finishBot': 'Доиграть с ботом', 'duel.backDuel': 'К дуэлям', 'duel.botName': 'Бот',
    'duel.leaveQ': 'Выйти из дуэли?', 'duel.leaveYes': 'Да, выйти', 'duel.stay': 'Остаться',
    'duel.offlineH': 'Нет связи.', 'duel.offlineP': 'Переподключаемся… ответы сохранятся.',
    'duel.expiredH': 'Срок приглашения истёк', 'duel.expiredP': 'Ссылки на дуэль работают 14 дней. Начни новую.',
    'duel.usedH': 'В этой дуэли уже двое', 'duel.usedP': 'Эту ссылку уже занял кто-то другой. Начни свою дуэль.',
    'duel.netErr': 'Сервер дуэлей не отвечает. Попробуй чуть позже — или сыграй с ботом.', 'duel.busy': 'Сейчас очень много дуэлей. Попробуй через пару минут.',
    'duel.loading': 'Открываем дуэль…', 'duel.making': 'Создаём ссылку…', 'duel.joined': '{name} на месте!', 'duel.start': 'Начать дуэль',
    'duel.ans.en': 'Ответы — на английском.', 'duel.ans.ru': 'Ответы — на русском.',
    'duel.joinFrom': '{name} вызывает тебя на дуэль: 10 одинаковых слов, кто первым ответит верно — побеждает.', 'duel.waitHost': 'Ждём, пока {name} начнёт…',
    'duel.playNow': 'Сыграть сейчас — {name} сыграет позже', 'duel.playNowFriend': 'Сыграть сейчас — друг сыграет позже', 'duel.playWords': 'Сыграть мои 10 слов',
    'duel.asyncP': 'Сыграй свои 10 слов сейчас. У {name} будут те же слова; результат появится, когда сыграете оба.',
    'duel.doneWait': 'Готово: верно {n}. Теперь ход за {name} — открой эту ссылку позже, чтобы увидеть результат.',
    'duel.tabH': 'Ты уже в дуэли в другой вкладке', 'duel.tabP': 'Доиграй там — или продолжи здесь.',
    'duel.playHere': 'Играть здесь', 'duel.newDuel': 'Новая дуэль',
    'tip.duel.modes': 'Дуэль с другом: отправь ссылку — играйте вместе или каждый в своё время.',
    'tip.duel.bot': 'Бот твоего уровня: выигрываешь — он усиливается, проигрываешь — слабеет.',
    'tip.duel.recent': 'Твои последние дуэли — сыграй реванш.',
    // таблица лидеров (D2, 2026-12-07)
    'lb.h': 'Таблица лидеров', 'lb.tabRating': 'Рейтинг', 'lb.tabWeek': 'Эта неделя',
    'lb.subRating': 'Каждый ответ в квизе — матч со словом. Побеждай и поднимайся.',
    'lb.subWeek': 'Верные рейтинговые ответы с понедельника, 00:00 (Ташкент). Каждую неделю — с нуля.',
    'lb.sample': 'Пример данных — выдуманные игроки, чтобы показать дизайн.',
    'lb.players': 'Игроки', 'lb.top3': 'Тройка лидеров', 'lb.place': 'Место {n}', 'lb.you': 'Ты', 'lb.duel': 'Дуэль',
    'lb.pts.one': 'очко', 'lb.pts.few': 'очка', 'lb.pts.many': 'очков', 'lb.streak': 'Серия: {n}',
    'lb.myPlace': 'Моё место', 'lb.of': 'из {n}', 'lb.ratingL': 'Рейтинг', 'lb.weekL': 'Эта неделя',
    'lb.noPlace': 'Тебя пока нет в таблице — сыграй раунд квиза, войдя в аккаунт.',
    'lb.signH': 'Войди, чтобы попасть в таблицу', 'lb.signP': 'Ответы в квизе будут влиять на твой рейтинг.',
    'lb.emptyH': 'Стань одним из первых в таблице', 'lb.emptyP': 'Войди и сыграй квиз на рейтинг — твоё имя появится здесь.',
    'lb.emptyPin': 'Сыграй квиз на рейтинг — твоё имя появится здесь.', 'lb.firstH': 'Ты среди первых в таблице', 'lb.firstP': 'Сыграй ещё один рейтинговый квиз, чтобы поднять рейтинг.',
    'lb.offline': 'Таблица сейчас недоступна. Твой прогресс сохранён на этом устройстве.',
    'qz.rateOff': 'Сервер рейтинга не отвечает — этот раунд засчитан на этом устройстве.',
    'pf.nameMany': 'Сегодня имя менялось уже 5 раз. Попробуй завтра.', 'pf.nameSave': 'Сохранить',
    'pf.nameRules': '3–20 символов: буквы (á ǵ ı ń ó ú и кириллица тоже), цифры или _.',
    'name.short': 'Минимум 3 символа', 'name.long': 'Максимум 20 символов',
    'name.char': '«{c}» нельзя. Используй буквы, цифры или _', 'name.spaces': 'Пробел заменяется на _',
    'qz.rateL': 'Рейтинг', 'qz.rateTop': '#{n} в топе', 'qz.rateSign': 'Войди, чтобы получить рейтинг',
    'lb.playQuiz': 'Сыграть раунд квиза',
    'lb.errorH': 'Таблица не загрузилась', 'lb.errorP': 'Проверь интернет и попробуй ещё раз.', 'lb.retry': 'Ещё раз',
    'lb.loading': 'Загружаем таблицу…', 'lb.chipStreak': 'Моя серия: {n}', 'lb.chipRating': 'Мой рейтинг: {n}',
    'lb.ans.one': 'ответ', 'lb.ans.few': 'ответа', 'lb.ans.many': 'ответов', 'lb.answersN': '{n} {answers}', 'lb.thisWeek': 'за неделю',
    'lb.toPass': '{n} {pts} — и ты обгонишь {name} (№{place})', 'lb.onTop': 'Ты на вершине: на {n} {pts} впереди {name}',
    'lb.provMore': 'временный: ещё {n} {answers}', 'lb.play': 'Сыграть рейтинговый квиз', 'lb.showMore': 'Показать ещё',
    'lb.howH': 'Как работает рейтинг', 'lb.how1': 'У слов тоже есть рейтинг — сложные слова дают больше.',
    'lb.how2': 'Первые 20 ответов весят больше (рейтинг с «?»).', 'lb.how3': 'Одно и то же слово засчитывается раз в день.',
    'lb.resets': 'Обнулится в понедельник в 00:00 по Ташкенту — через {t}', 'lb.dh': '{d} д {h} ч', 'lb.hm': '{h} ч {m} мин',
    'lb.get1': 'Рейтинг, который растёт с каждым верным ответом', 'lb.get2': 'Место в недельной гонке', 'lb.get3': 'Дуэли с друзьями',
    'lb.toPlace': '{n} до №{place}', 'lb.onTopShort': 'На вершине', 'lb.duelWith': 'Дуэль с {name}',
    'tip.lb.tabs': 'Рейтинг — все по рейтингу. Эта неделя — верные ответы с понедельника.',
    'tip.lb.podium': 'Тройка лидеров таблицы.',
    'tip.lb.me': 'Твоё место — или как попасть в таблицу.',
    // новая страница квиза (D1, 2026-12-07)
    'qz.topic': 'Тема', 'qz.answers': 'Ответы на языке',
    'qz.cont': 'Продолжить раунд', 'qz.open': 'Незаконченный раунд: {a} из {b}',
    'qz.review': 'Повторить мои ошибки ({n})', 'qz.bestL': 'Лучший раунд', 'qz.exit': 'Закончить раунд',
    'qz.keys': 'Клавиши 1–4 — ответ · Enter — дальше', 'qz.auto': 'Автопереход', 'qz.wrongH': 'Не совсем',
    'qz.words': 'Слова этого раунда', 'qz.rating': 'Рейтинг',
    'qz.rateGuest': 'Войди — и ответы будут влиять на твой рейтинг',
    // PORTION 3 (strings app.js builds), approved by Musa 2026-10-10 with edits (№6, №29, №47, №49, №51, №58, №66)
    'tr.lang.kk': 'Каракалпакский',
    'tr.lang.en': 'Английский',
    'tr.lang.ru': 'Русский',
    'tr.to.kk': 'Русский · Английский',
    'tr.find': 'Найти в словаре →',
    'tr.swap': 'Поменять языки местами',                                   // ⇄ (v133)
    'tr.swapSentence': 'Целые предложения поменять местами пока нельзя',
    'tr.swapEmpty': 'Сначала напиши слово',
    'tr.swapNone': 'Менять нечего — этого слова нет в словаре',
    'tr.more': 'Ещё варианты:',
    'tr.didYouMean': 'Может, имелось в виду:',
    'tr.noMatch': 'Этого слова в словаре пока нет — мы его постоянно пополняем.',   // №6: no number on purpose
    'tr.sentence': 'Это предложение мы пока не можем перевести.',
    'tr.sentenceSub': 'Вот слова, которые нашлись:',
    'tr.notFound': 'не нашлось',
    'tr.inGrammar': 'часть грамматики',
    'tr.report': 'Нет нужного слова? Напиши нам →',
    'tr.missNote': 'Слова, которых нет в словаре, сохраняются анонимно — так мы знаем, что добавить.',
    'tr.phrasebook': 'Из разговорника',                                    // v134
    'tr.beta': 'бета',                                                     // v135: предложение от движка
    'tr.betaNote': 'Собрано по правилам грамматики, возможны ошибки',
    'tr.byWord': 'По словам',
    // the Russian sentence of a template, also in the English interface (see STRINGS_EN)
    'tpl.name': 'Меня зовут {x}.',
    'tpl.age': 'Мне {n} {years}.',
    'tpl.years.one': 'год',
    'tpl.years.few': 'года',
    'tpl.years.many': 'лет',
    // "из 1 / 21 / 101 слова", "из 2 / 5 / 11 / 12 / 14 слов" (после «из» — родительный падеж)
    'dict.count': 'Показано {n} из {total} {words}',
    'dict.words.one': 'слова',
    'dict.words.few': 'слов',
    'dict.words.many': 'слов',
    'dict.none': 'Ничего не нашлось',
    'data.failed': 'Не удалось загрузить словарь.',
    'wotd.label': 'Слово дня',
    'progress.bar': 'Выучено: {n} из {total}',
    'pw.today': 'Выучено сегодня',
    'pw.total': 'Выучено всего',
    'pw.streak': 'Дней подряд',
    'pw.quizBest': 'Рекорд квиза',
    'streak.days.one': '{n} день подряд', 'streak.days.few': '{n} дня подряд', 'streak.days.many': '{n} дней подряд',
    'streak.zero': 'Стрика пока нет',
    'proof.real': 'Здесь уже учили каракалпакский {n} {people} · вернулись в другой день: {r}',
    'proof.people.one': 'человек', 'proof.people.few': 'человека', 'proof.people.many': 'человек',
    'auth.signIn': 'Войти', 'auth.create': 'Создать аккаунт',
    'auth.tabSignIn': 'Вход', 'auth.tabCreate': 'Новый аккаунт',
    'auth.why': 'Прогресс, стрик и рейтинг — на любом устройстве.',
    'auth.optional': 'Учиться и играть можно и без аккаунта. Он нужен для рейтинга и места в Топе.',
    'auth.username': 'Имя в таблице лидеров', 'auth.usernameHint': '3–20 букв, цифр или _ · настоящее имя не нужно',
    'auth.email': 'E-mail', 'auth.password': 'Пароль', 'auth.passwordHint': 'Минимум 8 символов',
    'auth.submitIn': 'Войти', 'auth.submitCreate': 'Создать аккаунт', 'auth.close': 'Закрыть', 'auth.busy': 'Секунду…',
    'auth.checkMail': 'Почти готово: открой ссылку из письма на {email}.',
    'auth.err.invalid': 'Неверный e-mail или пароль.', 'auth.err.exists': 'Аккаунт с этим e-mail уже есть — просто войди.',
    'auth.err.taken': 'Это имя уже занято — попробуй другое.', 'auth.err.nameFormat': 'В имени нужно 3–20 букв, цифр или _.',
    'auth.err.email': 'Проверь адрес e-mail', 'auth.err.password': 'Минимум 8 символов',
    'auth.err.rate': 'Слишком много попыток. Подожди минуту и попробуй снова.', 'auth.err.network': 'Нет связи. Попробуй ещё раз.',
    'auth.err.generic': 'Что-то пошло не так. Попробуй ещё раз.',
    'a11y.profile': 'Твой профиль: {name}',
    'profile.rating': 'Рейтинг', 'profile.provisional': 'Временный: уточнится после 20 ответов на рейтинг',
    'profile.signOut': 'Выйти', 'profile.delete': 'Удалить аккаунт',
    'profile.deleteConfirm': 'Удалить аккаунт и все его данные? Это нельзя отменить.',
    'profile.deleteYes': 'Да, удалить', 'profile.cancel': 'Отмена',
    'streak.signHint': 'Войди, чтобы стрик не потерялся на другом устройстве',
    'footer.privacy': 'Приватность',
    'priv.title': 'Приватность', 'priv.toc': 'На этой странице',
    'priv.lead': 'Qaraqalpaq Tili — бесплатный некоммерческий проект. Вот что именно он хранит, а что нет.',
    'priv.storeH': 'Что хранится',
    'priv.store': '<li><strong>Твой e-mail и пароль</strong> — только если ты создаёшь аккаунт. Пароль хранит Supabase (наша база данных) в виде необратимого хэша: прочитать его не может никто.</li><li><strong>Имя в таблице лидеров</strong> — то, которое ты выберешь. Настоящее имя не нужно.</li><li><strong>Твой прогресс</strong> — выученные слова, результаты квиза (и каждый ответ на рейтинг) и слова с ошибками (чтобы их повторить), цель на день, рейтинг, стрик и статистика Sózle, чтобы они были с тобой на любом устройстве. Без аккаунта всё это остаётся только в этом браузере. Незаконченный раунд квиза тоже хранится только в этом браузере.</li><li><strong>Дуэли с друзьями</strong> — ник, который ты вводишь (или имя аккаунта), твои ответы и счёт. Имена и счёт видят оба игрока и все, у кого есть ссылка на дуэль. Дуэли удаляются через 90 дней. Дуэли с ботом остаются в этом браузере.</li><li><strong>Анонимные счётчики посещений</strong> — случайный номер устройства и за каждый день: сколько страниц, ответов в квизе, игр Sózle и выученных слов. Так видно, сколько людей возвращается. Если ты в аккаунте, день привязывается к нему.</li><li><strong>Слова, которые не нашёл переводчик</strong> — сохраняются без каких-либо данных о тебе, чтобы мы знали, что добавить.</li><li><strong>То, что ты отправляешь в формах отзыва и «нет слова»</strong> — уходит в Google Forms.</li>',
    'priv.notH': 'Что не хранится',
    'priv.not': 'Наша база не хранит IP-адреса, данные о браузере, местоположение и контакты. Здесь нет рекламы и рекламных cookie, данные никому не продаются и не передаются. Хостинги (Vercel и Supabase) видят IP-адреса в коротких технических журналах — как у любого сайта. Если браузер отправляет «Do Not Track» или Global Privacy Control, счётчики посещений не отправляются вовсе.',
    'priv.deleteH': 'Как удалить аккаунт',
    'priv.delete': 'Войди, нажми на аватар справа вверху → <strong>Удалить аккаунт</strong> → <strong>Да, удалить</strong>. Аккаунт, имя, сохранённый прогресс и рейтинг удаляются сразу и навсегда. Анонимные дневные счётчики остаются, но больше не указывают на тебя. Сыгранные дуэли хранят имя, под которым ты играешь, пока не удалятся через 90 дней. Прогресс в этом браузере остаётся, пока ты не очистишь данные сайта.',
    'priv.contactH': 'Вопросы',
    'priv.contact': 'Пиши',
    'priv.updated': 'Обновлено: 20 декабря 2026',
    'streak.how': 'Каждый день: слово, квиз или Sózle',
    'streak.todayDone': 'Сегодня уже засчитано',
    'streak.todayNot': 'Сегодня ещё нет',
    'streak.week': 'Эта неделя',
    'streak.wd': 'Пн,Вт,Ср,Чт,Пт,Сб,Вс',
    'a11y.streak': 'Дней подряд: {n}. Показать неделю',
    'tip.index.streak': 'Твой стрик. Учи слово, отвечай в квизе или играй в Sózle каждый день — и огонёк не погаснет.',
    'flash.none': 'В этой категории пока нет слов',
    'sozle.played': 'Игр: {n}',
    'sozle.won': 'Побед: {n}',
    'sozle.streak': 'Серия: {n}',
    'sozle.enter': 'ВВОД',
    'a11y.backspace': 'Стереть букву',
    'sozle.short': 'Нужно 5 букв',   // v132, Musa (was «Не хватает букв»)
    'sozle.practice': 'тренировка',
    'sozle.means': 'Перевод: {en} · {ru}',   // №29
    'sozle.cheer1': 'Гениально!',
    'sozle.cheer2': 'Ájayıp!',
    'sozle.cheer3': 'Отлично!',
    'sozle.cheer4': 'Здорово!',
    'sozle.cheer5': 'Хорошо!',
    'sozle.cheer6': 'Фух, получилось!',
    'sozle.wordWas': 'Загаданное слово:',
    'sozle.learned': 'Теперь ты знаешь ещё одно каракалпакское слово',
    'sozle.copy': 'Скопировать результат',
    'sozle.copied': 'Скопировано',
    'sozle.tg': 'Поделиться в Telegram',
    'sozle.sharePractice': '(тренировка)',
    'sz.correct': 'на своём месте', 'sz.present': 'не на своём месте', 'sz.absent': 'нет в слове',
    'sz.kicker': 'Игра в слова', 'sz.exit': 'Выйти из игры', 'sz.played': 'Сыграно', 'sz.won': 'Побед', 'sz.streak': 'Серия',
    'sz.solved': 'Угадано за {n} из 6', 'sz.lost': 'В этот раз не вышло', 'sz.flash': 'Учить в карточках', 'sz.next': 'Новое слово через', 'sz.another': 'Сыграть ещё слово', 'sz.todayWon': 'Слово дня: угадано за {n}/6', 'sz.todayLost': 'Слово дня: не угадано', 'sz.nextIn': 'новое через',
    'req.empty': 'Сначала напиши слово.',
    'req.thanks': 'Raxmet! Получили — скоро посмотрим это слово.',
    'fb.title': 'Нравится Qaraqalpaq Tili?',
    'fb.sub': 'Оцени сайт — это 5 секунд, а нам очень поможет.',
    'a11y.close': 'Закрыть',
    'a11y.rating': 'Оценка',
    'fb.star': '{n} {stars}',
    'fb.stars.one': 'звезда',
    'fb.stars.few': 'звезды',
    'fb.stars.many': 'звёзд',
    'fb.placeholder': 'Что нам улучшить? (по желанию)',
    'fb.send': 'Отправить',
    'fb.thanks': 'Raxmet! Спасибо',
    'fb.thanksSub': 'Твой отзыв помогает Qaraqalpaq Tili расти.',
    'fb.raxmet': 'Raxmet!', 'fb.youRated': 'Твоя оценка: {n}★', 'fb.change': 'изменить', 'fb.addComment': 'Добавить комментарий',
    'tour.next': 'Дальше',
    'tour.skip': 'Пропустить',
    'tour.done': 'Готово',
    'tour.askTitle': 'Быстрый тур по странице?',   // №47
    'tour.askSub': 'Три подсказки · 15 секунд',     // №47
    'tour.askYes': 'Покажи',
    'tour.askNo': 'Не сейчас',
    'a11y.tour': 'Как пользоваться страницей',      // №49
    'a11y.tourAsk': 'Тур по странице',              // №49
    'tip.index.tr': 'Напиши любое слово — язык определится сам.',
    'tip.index.game': 'Каждый день новое слово — угадай его.',   // №51
    'tip.index.req': 'Нет нужного слова или нашлась ошибка? Напиши здесь.',
    // HOME (redesign 2026-12-01)
    'h.mine': '{n} {words} выучено · {d} {days} практики в этом месяце', 'h.days.one': 'день', 'h.days.few': 'дня', 'h.days.many': 'дней', 'td.sub': 'Вот план на сегодня.',
    'req.link': 'Нет нужного слова или нашлась ошибка?', 'footer.about': 'О сайте',
    'about.h': 'Кто это сделал и зачем', 'about.story': 'Привет, я Муса. Я сделал Qaraqalpaq Tili, потому что не нашёл простого и современного способа учить каракалпакский онлайн, и решил сделать его сам. Сайт бесплатный, и я продолжаю добавлять слова и новые режимы. Если какого-то слова нет или в нём ошибка, напиши мне в Telegram.', 'about.kk': 'Xosh keldińiz!', 'about.kkTr': 'Добро пожаловать!',
    'about.checked': 'Каждое слово проверил носитель языка из Нукуса.',
    'about.phrases.one': 'фраза', 'about.phrases.few': 'фразы', 'about.phrases.many': 'фраз', 'about.topics.one': 'тема', 'about.topics.few': 'темы', 'about.topics.many': 'тем',
    'h.letters': 'Каракалпакские буквы — нажми, чтобы напечатать', 'h.lettersAria': 'Напечатать {l} в переводчике', 'dc.lettersAria': 'Напечатать {l} в поиске',
    'h.wotd': 'Слово дня', 'h.learnIt': 'Учить', 'h.inDict': 'В словаре', 'h.weekWords': 'Слова этой недели',
    'h.pos.verb': 'глагол', 'h.pos.adjective': 'прилагательное', 'h.pos.numeral': 'числительное', 'h.pos.phrase': 'фраза',
    'h.total': 'Выучено слов', 'h.today': 'Выучено сегодня', 'h.best': 'Рекорд квиза',
    'h.firstWord': 'Выучи первое слово', 'h.startToday': 'Начни сегодня с одного слова', 'h.firstRecord': 'Поставь первый рекорд',
    'h.streakN.one': 'день подряд', 'h.streakN.few': 'дня подряд', 'h.streakN.many': 'дней подряд',
    'h.streakStart': 'Начни серию сегодня', 'h.streakSub': 'Слово, квиз или Sózle в день — и серия живёт',
    'h.days30': 'Дней практики за 30 дней', 'h.weekLearned': 'Выучено за неделю',
    'h.cont': 'Продолжай учить', 'h.ofWords': 'Выучено {a} из {b}', 'h.nextWords': 'Следующие слова', 'h.go': 'Продолжить',
    'h.phrase': 'Фраза дня', 'h.tryIt': 'Попробуй в переводчике',
    'h.practice': 'Практика',
    'h.m.dictP': '{n} {words} на трёх языках',
    'h.m.flashP': 'Переверни, запомни, повтори',
    'h.m.quizP': 'Четыре варианта, один верный',
    'h.m.sozleP': 'Угадай слово дня',
    'h.steps': 'Первые шаги',
    'h.s1': 'Выучи первые 10 слов', 'h.s3': 'Пройди раунд квиза', 'h.s4': 'Сыграй в Sózle',
   
    'h.words.one': 'слово', 'h.words.few': 'слова', 'h.words.many': 'слов', 'h.wordsN': '{n} {words}',
    'h.topics': 'Выбери тему', 'h.allTopics': 'Все темы ({n})', 'h.upNext': 'Дальше', 'h.learnedLw': 'выучено',
    'td.plan': 'План на сегодня',
    'td.goal': 'Цель: {n} {words} в день', 'td.change': 'Изменить', 'td.goalAria': 'Изменить цель на день',
    'td.pickH': 'Выбери цель на день', 'td.pickP': 'Сколько новых слов в день? Поменять можно в любой момент.',
    'td.g.casual': 'Легко', 'td.g.regular': 'Обычно', 'td.g.serious': 'Серьёзно', 'td.gN': '{n} {words} в день',
    'td.t1.one': 'Выучи {n} новое слово', 'td.t1.few': 'Выучи {n} новых слова', 'td.t1.many': 'Выучи {n} новых слов', 'td.topic': 'Тема: {cat}',
    'td.t2r': 'Повтори свои ошибки', 'td.t2rP.one': '{n} слово, которое стоит исправить', 'td.t2rP.few': '{n} слова, которые стоит исправить', 'td.t2rP.many': '{n} слов, которые стоит исправить',
    'td.t2q': 'Пройди раунд квиза', 'td.t3': 'Сыграй в Sózle дня', 'td.t3P': 'Одно слово в день, шесть попыток',
    'td.done': 'Готово', 'td.ringOf': '{a} из {b}', 'td.ringL': 'задач готово',
    'td.perfect': 'Идеальный день!', 'td.perfectP': 'Весь план выполнен. Завтра будет новый.',
    'td.keep': 'Любая задача сохраняет серию. Весь план — идеальный день.',
    'td.rest': 'Один выходной в неделю: пропустишь день — серия не сгорит.',
    'td.restUsed': 'Выходной на этой неделе уже был. Не пропускай больше.',
    'tw.perfect': 'идеальный день', 'tw.active': 'серия сохранена', 'tw.rest': 'выходной', 'tw.missed': 'пропуск', 'tw.today': 'сегодня', 'tw.future': 'ещё впереди', 'tw.before': 'до твоего первого дня',
    'tip.index.today': 'Твой план на сегодня. Любая задача сохраняет серию, все три — идеальный день.',
    'tip.index.keys': 'Шесть каракалпакских букв, которых нет на английской клавиатуре: нажми — и буква появится в переводчике.',
    'tip.dict.search': 'Ищи на любом из 3 языков — можно и простыми буквами: salem найдёт Sálem.',
    'tip.dict.card': 'Кликни по карточке — увидишь перевод.',
    'tip.dict.cardTouch': 'Нажми на карточку — увидишь перевод.',
    'tip.learn': 'Отмечай слова, которые знаешь, — прогресс сохраняется на этом устройстве.',
    'tip.flash.card': 'Кликни по карточке или нажми <kbd>Пробел</kbd>, чтобы её перевернуть.',
    'tip.flash.cardTouch': 'Нажми на карточку, чтобы её перевернуть.',
    'tip.flash.next': 'Следующее слово — эта стрелка или <kbd>←</kbd> <kbd>→</kbd> на клавиатуре.',
    'tip.flash.swipe': 'Смахни вправо, если знаешь слово, влево — чтобы повторить его ещё раз.',   // №58
    'tip.flash.know': 'Знаешь слово? Нажми <kbd>K</kbd> или эту кнопку — слово попадёт в выученные, и придёт следующее.',
    'tip.quiz.lang': 'Выбери язык ответов: английский или русский.',
    'tip.quiz.cat': 'Выбери одну тему — или оставь все категории.',
    'tip.quiz.start': 'Раунд — 10 вопросов, в каждом 4 варианта, верный — один.',   // v133
    'tip.quiz.options': 'Выбери правильный перевод — верный только один из 4.',
    'tip.quiz.top': 'Номер вопроса в раунде, твой счёт и серия верных ответов подряд.',   // v133
    'tip.quiz.result': 'Сыграй ещё раунд — или выбери другую категорию.',
    'tip.game.board': 'Шесть попыток, чтобы угадать слово из 5 букв: <i class="tour-swatch is-correct"></i> буква на своём месте, <i class="tour-swatch is-present"></i> не на своём.',
    'tip.game.keys': "Печатай на своей клавиатуре, в любой раскладке: для á ǵ ı ń ó ú нажми букву, а потом <kbd>'</kbd> (в русской раскладке — Э).",   // v132, Musa
    'tip.game.keysTouch': 'Нажимай на буквы (у á ǵ ı ń ó ú свои клавиши), потом ВВОД.',   // №66
    'tip.game.hint': 'Не получается? Подсказка покажет, что значит слово.',
    'tip.game.free': 'На сегодня всё? Сыграй со случайным словом — на статистику это не влияет.',
    // 404.html (v132)
    'nf.title': 'Эта страница куда-то ушла', 'nf.kicker': 'Ошибка 404', 'nf.search': 'Найти', 'nf.links': 'Страницы',
    'nf.text': 'Ссылка устарела или в ней опечатка — но все слова на месте.',
    'nf.home': 'На главную',
  };
  const STRINGS = { en: STRINGS_EN, ru: STRINGS_RU };
  // display names of the 48 categories, by their English key (PORTION 4, the advisor's
  // names, 2026-10-10). English shows the key itself. A long name is cut with "…" where it
  // has no room (the word-card badge) and the full name is in its title.
  const CATEGORY_NAMES = { en: {}, ru: {
    'Basic Phrases': 'Базовые фразы',
    'People & Family': 'Люди и семья',
    'Education & IT': 'Учёба и IT',
    'Surrounding World': 'Мир вокруг',
    'Verbs': 'Глаголы',
    'Business & Analytics': 'Бизнес и аналитика',
    'Home & Household': 'Дом и быт',
    'Food & Drinks': 'Еда и напитки',
    'Adjectives': 'Прилагательные',
    'Anatomy & Health': 'Тело и здоровье',
    'Nature & Animals': 'Природа и животные',
    'Family, People & Professions': 'Семья, люди и профессии',
    'City & Transport': 'Город и транспорт',
    'Numbers': 'Числа',
    'Calendar & Time': 'Календарь и время',
    'Clothing & Footwear': 'Одежда и обувь',
    'Everyday Verbs': 'Глаголы на каждый день',
    'Directions & Places': 'Направления и места',
    'Adjectives (Colors & Shapes)': 'Цвета и формы',
    'Fruits, Vegetables & Produce': 'Фрукты, овощи и продукты',
    'Home, Furniture & Household Items': 'Дом, мебель и вещи',
    'Anatomy & Human Body': 'Тело человека',
    'Nature, Weather & Geography': 'Природа, погода и география',
    'Animal World': 'Мир животных',
    'City, Buildings & Transport': 'Город, здания и транспорт',
    'Study & Stationery': 'Учёба и канцелярия',
    'Basic Verbs': 'Базовые глаголы',
    'Descriptive Adjectives': 'Описательные прилагательные',
    'Time, Seasons & Measurements': 'Время, сезоны и меры',
    'Abstract Concepts & Feelings': 'Понятия и чувства',
    'Materials & Minerals': 'Материалы и минералы',
    'Tools & Household': 'Инструменты и хозяйство',
    'Nature & Agriculture': 'Природа и сельское хозяйство',
    'Medicine & Health': 'Медицина и здоровье',
    'Culture & Entertainment': 'Культура и развлечения',
    'Society & Government': 'Общество и государство',
    'Advanced Verbs': 'Продвинутые глаголы',
    'Places & Locations': 'Места',
    'Anatomy': 'Анатомия',
    'Space & Science': 'Космос и наука',
    'Clothing & Details': 'Одежда и детали',
    'Tech & Gadgets': 'Техника и гаджеты',
    'Family & Relationships': 'Семья и отношения',
    'Furniture & Decor': 'Мебель и декор',
    'Weather & Elements': 'Погода и стихии',
    'Economy & Money': 'Экономика и деньги',
    'Analytics Tools': 'Инструменты аналитики',
    'Everyday Objects': 'Повседневные вещи',
  } };
  // THE EN / RU BUTTON IS ON FOR EVERYBODY since v131 (all four portions of Russian are in,
  // the check of every page and state in RU came out clean — test t40_ru_audit.js).
  // It was hidden v126–v130 (Musa, 2026-10-09: "[RU] Home" on the live site looked broken).
  // I18N_READY = false hides it again (the site is then English for everybody); the preview
  // ?i18n=1 (remembered in this browser, ?i18n=0 forgets) still shows it then.
  const I18N_READY = true;
  let I18N_ON = I18N_READY;
  try {
    const q = new URLSearchParams(location.search).get('i18n');
    if (q === '1') localStorage.setItem('qaraqalpaq_i18n_preview', '1');
    if (q === '0') localStorage.removeItem('qaraqalpaq_i18n_preview');
    if (localStorage.getItem('qaraqalpaq_i18n_preview') === '1') I18N_ON = true;
  } catch (e) {}
  document.documentElement.classList.toggle('i18n-on', I18N_ON);   // shows the switch (CSS)
  let LANG = 'en';
  if (I18N_ON) try { const v = localStorage.getItem(LANG_KEY); if (STRINGS[v]) LANG = v; } catch (e) {}

  function t(key, vars) { return tIn(LANG, key, vars); }
  // the same in a given language — for the template sentences of the translator (v134), which
  // are shown in English AND Russian whatever the interface language is
  function tIn(lang, key, vars) {
    let s = (STRINGS[lang] || STRINGS.en)[key] ?? STRINGS.en[key] ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    return s;
  }
  // the same, for innerHTML with bits of markup put in: the string itself is escaped, the
  // {vars} go in as they are (they must be safe html already — a <strong>, an icon)
  function tHtml(key, vars) {
    return t(key).split(/(\{\w+\})/).map(part => {
      const m = /^\{(\w+)\}$/.exec(part);
      return m && vars && m[1] in vars ? vars[m[1]] : escapeHtml(part);
    }).join('');
  }
  // the form of a word after a number, from the keys base.one / base.few / base.many:
  // English 1 → one, else many; Russian 1, 21, 101 → one · 2–4, 22–24 → few · 0, 5–20, 25… → many
  function plural(n, base, lang = LANG) {
    let form = n === 1 ? 'one' : 'many';
    if (lang === 'ru') {
      const d = n % 10, h = n % 100;
      form = d === 1 && h !== 11 ? 'one' : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'few' : 'many';
    }
    return tIn(lang, base + '.' + form);
  }
  // numbers as the interface language writes them: 1,305 · 1 305 (no-break space)
  const fmtNum = n => Number(n).toLocaleString(LANG === 'ru' ? 'ru-RU' : 'en-US');
  function catLabel(cat) {
    const names = CATEGORY_NAMES[LANG];
    return (names && names[cat]) || cat;
  }
  // the categories for pills and selects: in Russian sorted by the shown name (А…Я);
  // English keeps the order it always had (by the key)
  const catsByLabel = () => LANG === 'ru' ? CATEGORIES.slice().sort((a, b) => catLabel(a).localeCompare(catLabel(b), 'ru')) : CATEGORIES;
  // the two meanings of a word, the main one first (v131): Russian in the RU interface,
  // English otherwise → [[text, 'ru'], [text, 'en']]
  const meanings = w => LANG === 'ru' ? [[w.ru, 'ru'], [w.en, 'en']] : [[w.en, 'en'], [w.ru, 'ru']];
  // write the strings into the static markup (all of it, or one part of the page)
  function applyStrings(root = document) {
    $$('[data-i18n]', root).forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-html]', root).forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    $$('[data-i18n-cat]', root).forEach(el => { el.textContent = catLabel(el.dataset.i18nCat); });
    $$('[data-i18n-attr]', root).forEach(el => {
      el.dataset.i18nAttr.split(';').forEach(pair => {
        const [attr, key] = pair.split(':').map(s => s.trim());
        if (attr && key) el.setAttribute(attr, t(key));
      });
    });
    document.documentElement.lang = LANG;   // also moves the light of the EN / RU switch (CSS)
    $$('.ui-lang').forEach(sw => sw.setAttribute('aria-label', t(LANG === 'en' ? 'a11y.toRu' : 'a11y.toEn')));   // two: the header's, the phone sheet's
  }
  // the parts of a page that app.js draws itself register here and are redrawn on a switch
  const LANG_REDRAW = [];
  // the parts that show progress (streak, learned words, Sózle stats): redrawn when a cloud sync really
  // changed it (applyBundle) — never the whole LANG_REDRAW list (NEXT_MESSAGE_15 §3)
  const PROGRESS_REDRAW = [];
  // renders are idempotent: the same HTML again leaves the DOM (and its entry animations) alone
  function setHTML(el, html) {
    if (!el || (el.__html === html && el.firstChild)) return false;
    const there = el.__html === undefined && el.firstChild && el.innerHTML === html;   // already in the page's own HTML (Top's empty podium)
    el.__html = html;
    if (there) return false;
    el.innerHTML = html;
    return true;
  }
  function setLang(lang) {
    if (!I18N_ON || !STRINGS[lang] || lang === LANG) return;
    LANG = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    applyStrings();
    LANG_REDRAW.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  }
  // the EN / RU switch: a click anywhere on it (Enter / Space too — it is a button) flips the
  // language; ← and → pick a side
  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('.ui-lang')) setLang(LANG === 'en' ? 'ru' : 'en');
  });
  document.addEventListener('keydown', e => {
    if (!e.target.closest || !e.target.closest('.ui-lang')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setLang('en'); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setLang('ru'); }
  });
  // first thing on every page, before words.json arrives, so a Russian page does not
  // stay English for a moment (for English it rewrites the same text and lights "EN")
  applyStrings();

  // ===== SMALL MOTIONS (Musa, 2026-10-09) =====
  // Each one tells something: a block arrived, a number went up, a guess was too short.
  // Only transform and opacity, 150–400 ms, nothing waits for them, and none at all under
  // prefers-reduced-motion. The CSS is block "MOTION" in styles.css (all inside one media
  // query); MOTION_OK only spares app.js the work of adding classes nobody would see.
  const MOTION_OK = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // start a one-shot animation class again, even if it is still on the element
  function replay(el, cls) {
    if (!el || !MOTION_OK) return;
    el.classList.remove(cls);
    void el.offsetWidth; // a style flush in between, or the browser sees no change
    el.classList.add(cls);
  }
  // one-shot classes leave again when their animation ends (keyed by keyframes name, so a
  // button's sheen ending never cuts a pop short) — keep in step with the mo- names in the CSS
  const ONE_SHOT = { 'mo-bump': 'bump', 'mo-pop': 'pop', 'mo-badge': 'pop', 'mo-q-in': 'q-in', 'mo-opt-in': 'opt-in', 'mo-card-in': 'card-in', 'mo-in-next': 'in-next', 'mo-in-prev': 'in-prev', 'mo-shuffle': 'shuffled', 'mo-typed': 'just-typed', 'mo-shake': 'shake', 'mo-msg-in': 'msg-in', 'mo-panel-in': 'panel-in', 'mo-tr-new': 'tr-new', 'mo-spring': 'spring', 'mo-delta': 'is-flash' };
  document.addEventListener('animationend', e => {
    const cls = ONE_SHOT[e.animationName];
    if (cls && !e.pseudoElement && e.target.classList) e.target.classList.remove(cls);
  });
  // iOS Safari shows :active (the press on pills, quiz answers, Sózle keys) only when the
  // page listens to touchstart
  document.addEventListener('touchstart', () => {}, { passive: true });

  function norm(s) {
    return (s || '').toLowerCase();
  }

  // ===== LEARNING PROGRESS SYSTEM =====
  const PROGRESS_KEY = 'qaraqalpaq_progress';

  function defaultProgress() {
    // quizBestRound {score, size} (v133) replaced quizBestScore (the best score of the old endless quiz, no longer read)
    // practiceDays (v136): the LOCAL dates with practice, oldest first, the last PRACTICE_DAYS_MAX
    // TODAY'S PLAN (Part 3, 2026-12-07): goal = words a day (5 / 10 / 20; null = not picked yet,
    // the plan uses 10), mistakes = {wordId: time of the last wrong quiz answer} (a right answer
    // removes it), restDays / perfectDays = local dates (the last PRACTICE_DAYS_MAX), dayLog =
    // {d: local date, rounds: quiz rounds finished that day, reviews: how many of them were on mistakes}
    return { learned: {}, quizCorrect: {}, quizBestRound: null, streak: 0, lastPracticeDate: null, practiceDays: [], goal: null, mistakes: {}, restDays: [], perfectDays: [], dayLog: null };
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (!raw) return defaultProgress();
      const saved = JSON.parse(raw);
      const p = Object.assign(defaultProgress(), saved);
      // progress saved before v136 has no practiceDays: a stored streak of N ending on
      // lastPracticeDate means exactly those N days in a row, so they are filled in once
      if (!Array.isArray(saved.practiceDays)) p.practiceDays = seedPracticeDays(p.lastPracticeDate, p.streak);
      return p;
    } catch (e) {
      return defaultProgress();
    }
  }
  const PRACTICE_DAYS_MAX = 60;
  function seedPracticeDays(last, streak) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(last || '');
    if (!m) return [];
    const days = [];
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    for (let i = 0; i < Math.min(Math.max(streak || 1, 1), PRACTICE_DAYS_MAX); i++) {
      days.unshift(localDateStr(d));
      d.setDate(d.getDate() - 1);
    }
    return days;
  }

  let PROGRESS = loadProgress();

  // DICTIONARY CLEANUP v132: 33 words got a new spelling, and a word's id is
  // "category::kk" — so "learned" and the quiz counts of the old spelling move to the new one,
  // once (idempotent: an old id that is no longer there is simply not found).
  const WORD_ID_RENAMES = {
    "People & Family::Mugallim": "People & Family::Muǵallim",
    "Home, Furniture & Household Items::Tarak": "Home, Furniture & Household Items::Taraq",
    "Home & Household::Shanshıq": "Home & Household::Shanıshqı",
    "Anatomy & Health::Den-sawlıq": "Anatomy & Health::Densawlıq",
    "Calendar & Time::Dúyshenbi": "Calendar & Time::Dúyshembi",
    "Calendar & Time::Siyshenbi": "Calendar & Time::Siyshembi",
    "Calendar & Time::Sárshenbi": "Calendar & Time::Sárshembi",
    "Calendar & Time::Piyshenbi": "Calendar & Time::Piyshembi",
    "Calendar & Time::Shenbi": "Calendar & Time::Shembi",
    "Calendar & Time::Ekshenbi": "Calendar & Time::Ekshembi",
    "Anatomy & Human Body::Kókrek": "Anatomy & Human Body::Kókirek",
    "Animal World::Jılbarıs": "Animal World::Jolbarıs",
    "City, Buildings & Transport::Kitaphana": "City, Buildings & Transport::Kitapxana",
    "Study & Stationery::Oquwshı": "Study & Stationery::Oqıwshı",
    "Education & IT::Sızgısh": "Education & IT::Sızǵısh",
    "Animal World::Shıgırshıq": "Animal World::Shıǵırshıq",
    "Animal World::Jalmauız": "Animal World::Jalmawız",
    "Animal World::Arslan": "Animal World::Arıslan",
    "Family, People & Professions::Baslık": "Family, People & Professions::Baslıq",
    "Family, People & Professions::Prezdent": "Family, People & Professions::Prezident",
    "Clothing & Footwear::Paltó": "Clothing & Footwear::Palto",
    "Business & Analytics::Tájribe": "Business & Analytics::Tájiriybe",
    "Business & Analytics::Shartnama": "Business & Analytics::Shártnama",
    "Anatomy & Human Body::Jawrın": "Anatomy & Human Body::Jawırın",
    "Anatomy & Human Body::Alqan": "Anatomy & Human Body::Alaqan",
    "Anatomy & Human Body::Kındik": "Anatomy & Human Body::Kindik",
    "Business & Analytics::Progres": "Business & Analytics::Progress",
    "Calendar & Time::Sekunt": "Calendar & Time::Sekund",
    "Time, Seasons & Measurements::Gram": "Time, Seasons & Measurements::Gramm",
    "Time, Seasons & Measurements::Kilogram": "Time, Seasons & Measurements::Kilogramm",
    "Adjectives::Issı": "Adjectives::Íssı",
    "Adjectives::Iǵal": "Adjectives::Íǵal",
    "Fruits, Vegetables & Produce::Írimshik": "Fruits, Vegetables & Produce::Irimshik",
    // v133 (the advisor, by the Karakalpak Wikipedia)
    "Adjectives::Álsiz": "Adjectives::Hálsiz",
    "City & Transport::Emxana": "City & Transport::Emlewxana",
    // v135 (advisor: corpus + Musa's book, KARAKALPAK_GRAMMAR.md §23, §27)
    "Basic Verbs::Kırısıw": "Basic Verbs::Kiriw",
    "Basic Verbs::Seniw": "Basic Verbs::Iseniw",
    "Basic Verbs::Joqatıw": "Basic Verbs::Joǵaltıw",
    "Advanced Verbs::Pısıriw": "Advanced Verbs::Pisiriw",
    "Advanced Verbs::Qaldiriw": "Advanced Verbs::Qaldırıw",
    "Advanced Verbs::Erıw": "Advanced Verbs::Eriw",
    "Advanced Verbs::Orayıw": "Advanced Verbs::Oraw",
    "Verbs::Jetisw": "Verbs::Jetisiw",
    "Advanced Verbs::Iteklew": "Advanced Verbs::Iyteriw",
    "Basic Verbs::Kúlimlew": "Basic Verbs::Kúlimsirew",
    "Advanced Verbs::Shógıw": "Advanced Verbs::Shógiw",
    "Basic Verbs::Apariw": "Basic Verbs::Aparıw",
    "Verbs::Shadıw": "Verbs::Shadlanıw",
    "Numbers::Alı": "Numbers::Altı",
    "Numbers::Jıyırma": "Numbers::Jigirma",
    "People & Family::Jeti": "People & Family::Ata-babalar",
    "Surrounding World::Jańbır": "Surrounding World::Jawın",
    "City & Transport::Dúken": "City & Transport::Dúkan",
    "Surrounding World::Saát": "Surrounding World::Saat",
    "Home, Furniture & Household Items::Jastıq": "Home, Furniture & Household Items::Dastıq",
    "Home, Furniture & Household Items::Parde": "Home, Furniture & Household Items::Perde",
    "Tools & Household::Pej": "Tools & Household::Pech",
    "Anatomy & Human Body::Tıs": "Anatomy & Human Body::Tis",
    "Home, Furniture & Household Items::Tıs shotkası": "Home, Furniture & Household Items::Tis shotkası",
    "Home, Furniture & Household Items::Tıs pastası": "Home, Furniture & Household Items::Tis pastası",
    "Medicine & Health::Tıs awırıwı": "Medicine & Health::Tis awırıwı",
  };
  (function migrateIds() {
    let moved = 0;
    for (const store of [PROGRESS.learned, PROGRESS.quizCorrect]) {
      if (!store) continue;
      for (const [from, to] of Object.entries(WORD_ID_RENAMES)) {
        if (!(from in store)) continue;
        if (!(to in store)) store[to] = store[from];
        delete store[from];
        moved++;
      }
    }
    if (moved) saveProgress();
  })();
  // ids of the words that exist now (filled when words.json has arrived): a learned word that
  // was later DELETED from the dictionary stays in storage but is never counted, so
  // "learned" can never be more than the words there are
  let WORD_IDS = null;
  const countsAsWord = id => !WORD_IDS || WORD_IDS.has(id);

  function saveProgress() {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(PROGRESS)); } catch (e) {}
    try { cloudTouch(); } catch (e) {}   // + the account's cloud copy (v137); not ready yet during start-up (migrateIds)
  }

  // Days are LOCAL calendar days (same as Sózle). toISOString() is UTC: it moved
  // "today" at 05:00 in Nukus and in the middle of the afternoon in the US.
  function localDateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function todayStr() { return localDateStr(new Date()); }
  function yesterdayStr() {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    return localDateStr(y);
  }

  // REST DAYS (Part 3, 2026-12-07): one free rest day per week (Mon–Sun). A day missed between
  // the last practice and today is covered by its week's rest day, if that week has not used it
  // yet; the streak then survives (it does not grow on a rest day). restCover() returns the
  // missed days it covers, or null if some missed day cannot be covered (the streak is over).
  // The rest days are written down (restDays) on the next practice; until then they are shown
  // as "pending" from this same function.
  const parseDay = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  function mondayOf(s) {
    const d = parseDay(s);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return localDateStr(d);
  }
  function restCover(p, today) {
    const d = parseDay(p.lastPracticeDate);
    if (!d) return null;
    const rest = new Set(p.restDays || []);
    const usedWeeks = new Set([...rest].map(mondayOf));
    const out = [];
    for (d.setDate(d.getDate() + 1); localDateStr(d) < today; d.setDate(d.getDate() + 1)) {
      const s = localDateStr(d);
      if (rest.has(s)) continue;   // already written down (another device, a sync)
      const wk = mondayOf(s);
      if (usedWeeks.has(wk) || out.length >= 2) return null;   // two missed days in a row can only both be covered across a week boundary
      usedWeeks.add(wk);
      out.push(s);
    }
    return out;
  }
  // the streak of a progress copy as it stands today: alive if the last practice was today or
  // yesterday, or the days in between are rest days
  function liveStreak(p) {
    const last = p && p.lastPracticeDate;
    if (!last) return 0;
    if (last >= yesterdayStr()) return p.streak || 0;
    return restCover(p, todayStr()) ? (p.streak || 0) : 0;
  }
  // The streak shown on screen. The stored number itself is reset by recordPractice() on the next practice.
  function currentStreak() { return liveStreak(PROGRESS); }

  function wordId(w) { return `${w.category}::${w.kk}`; }

  function isLearned(id) { return !!PROGRESS.learned[id]; }

  function recordPractice() {
    const today = todayStr();
    lastMark = null;
    let lit = false;
    if (PROGRESS.lastPracticeDate !== today) {
      lit = true;   // the first practice of the day: the streak grows (or starts again at 1)
      const cover = PROGRESS.lastPracticeDate && PROGRESS.lastPracticeDate !== yesterdayStr() ? restCover(PROGRESS, today) : null;
      if (cover && cover.length) PROGRESS.restDays = trimDays([...(PROGRESS.restDays || []), ...cover]);
      PROGRESS.streak = PROGRESS.lastPracticeDate === yesterdayStr() || cover ? (PROGRESS.streak || 0) + 1 : 1;
      PROGRESS.lastPracticeDate = today;
    }
    const days = Array.isArray(PROGRESS.practiceDays) ? PROGRESS.practiceDays : (PROGRESS.practiceDays = []);
    if (days[days.length - 1] !== today) {
      if (!days.includes(today)) days.push(today);
      days.sort();
      if (days.length > PRACTICE_DAYS_MAX) days.splice(0, days.length - PRACTICE_DAYS_MAX);
    }
    planCheck();
    saveProgress();
    if (lit) streakLit();
  }
  const trimDays = arr => Array.from(new Set(arr)).sort().slice(-PRACTICE_DAYS_MAX);

  // ---- TODAY'S PLAN (Part 3) ----
  // Up to three tasks a day, from the learner's own data: (1) learn GOAL new words (the topic
  // they are on), (2) a round on their recent mistakes, or with none from before today any quiz round, (3) play
  // today's Sózle. The streak rule does not change (any practice keeps it); the whole plan done =
  // a "perfect day" (perfectDays, blue in the week row).
  const PLAN_GOALS = { casual: 5, regular: 10, serious: 20 };
  const MISTAKE_DAYS = 14, MISTAKES_MAX = 60;
  const planGoal = () => (Object.values(PLAN_GOALS).includes(PROGRESS.goal) ? PROGRESS.goal : PLAN_GOALS.regular);
  function recentMistakes() {
    const since = Date.now() - MISTAKE_DAYS * 86400000;
    return Object.entries(PROGRESS.mistakes || {}).filter(([id, at]) => at >= since && countsAsWord(id)).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }
  const dayCount = k => { const l = PROGRESS.dayLog; return l && l.d === todayStr() ? l[k] || 0 : 0; };   // k: rounds | reviews
  function sozleDoneToday() {
    try { return loadSozleStats().lastPlayedNum === sozleDayNum(); } catch (e) { return false; }
  }
  function planStatus() {
    const goal = planGoal();
    const learned = wordsLearnedToday(), soz = sozleDoneToday(), reviews = dayCount('reviews');
    // "Review your mistakes" is ticked by a review round only. Mistakes made TODAY wait for tomorrow's plan:
    // a finished quiz round must not turn into an open review
    const review = reviews > 0 || recentMistakes().some(id => localDateStr(new Date(PROGRESS.mistakes[id])) < todayStr());
    const tasks = [
      { id: 'learn', have: Math.min(learned, goal), need: goal },
      { id: 'quiz', have: Math.min(review ? reviews : dayCount('rounds'), 1), need: 1, review },
      { id: 'sozle', have: soz ? 1 : 0, need: 1 },
    ];
    tasks.forEach(x => { x.done = x.have >= x.need; });
    const done = tasks.filter(x => x.done).length;
    return { goal, tasks, done, frac: tasks.reduce((s, x) => s + x.have / x.need, 0) / tasks.length, perfect: done === tasks.length };
  }
  // writes today down as perfect once the plan is done (the caller saves)
  function planCheck() {
    const today = todayStr();
    if ((PROGRESS.perfectDays || []).includes(today) || !planStatus().perfect) return false;
    PROGRESS.perfectDays = trimDays([...(PROGRESS.perfectDays || []), today]);
    return true;
  }
  function planRoundDone(review) {
    PROGRESS.dayLog = { d: todayStr(), rounds: dayCount('rounds') + 1, reviews: dayCount('reviews') + (review ? 1 : 0) };
    planCheck();
    saveProgress();
  }

  // AN UNFINISHED QUIZ ROUND, kept on this device after every answer (js/pages/quiz.js writes it): quiz.html and
  // today's plan offer to continue it. A finished round is forgotten. log = 1 / 0 for each answered word of ids
  const QUIZ_ROUND_KEY = 'qaraqalpaq_quiz_round';
  function savedRound() {
    try {
      const r = JSON.parse(localStorage.getItem(QUIZ_ROUND_KEY));
      return r && r.log.length && r.log.length <= r.ids.length && r.ids.every(id => WORD_IDS.has(id)) ? r : null;
    } catch (e) { return null; }
  }
  const savedRoundText = r => t('qz.open', { a: fmtNum(r.log.length), b: fmtNum(r.ids.length) });

  // ---- the week row (Mon–Sun): the home "Today" card and the streak pop-up draw the same ----
  // perfect ✓ · active • (streak kept, plan not finished) · rest zz · missed = an empty outline · today =
  // a ring that fills with the plan · future / before the first practice = an empty circle
  function weekStates() {
    const now = new Date(), today = todayStr();
    const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    const practiced = new Set(PROGRESS.practiceDays || []), perfect = new Set(PROGRESS.perfectDays || []);
    const rest = new Set([...(PROGRESS.restDays || []), ...(liveStreak(PROGRESS) && PROGRESS.lastPracticeDate < yesterdayStr() ? restCover(PROGRESS, today) || [] : [])]);
    const first = (PROGRESS.practiceDays || []).reduce((m, s) => (s < m ? s : m), today);   // the first practice day we know of
    const out = [];
    for (let i = 0; i < 7; i++) {
      const s = localDateStr(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i));
      const st = s > today ? 'future' : perfect.has(s) ? 'perfect' : s === today ? 'today' : practiced.has(s) ? 'active' : rest.has(s) ? 'rest' : s > first ? 'missed' : 'before';
      out.push({ s, st, today: s === today });
    }
    return out;
  }
  // the little ring of today (r = 15 in a 36 × 36 box)
  const ringSvg = (frac, r = 15, box = 36, cls = 'tw-ring') => {
    const c = 2 * Math.PI * r;
    return `<svg class="${cls}" viewBox="0 0 ${box} ${box}" aria-hidden="true" focusable="false"><circle class="tw-ring-bg" cx="${box / 2}" cy="${box / 2}" r="${r}"/><circle class="tw-ring-fg" cx="${box / 2}" cy="${box / 2}" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - Math.max(0, Math.min(1, frac)))).toFixed(2)}" transform="rotate(-90 ${box / 2} ${box / 2})"/></svg>`;
  };
  // the mark inside a day circle — ONE component for the week row (home Today card, streak pop-up) and the
  // profile calendar. Calm states (NEXT_MESSAGE_11 / 13): perfect ✓ · active • · rest zz · a missed day is an
  // empty outlined circle, never a "!"
  function dayMark(st, cls) {
    return st === 'perfect' ? icon('check', cls) : st === 'active' ? `<i class="${cls}"></i>` : st === 'rest' ? `<i class="${cls}">zz</i>` : '';
  }
  function weekRowHtml(extraCls) {
    const names = t('streak.wd').split(','), frac = planStatus().frac;
    return `<ol class="tw-week${extraCls ? ' ' + extraCls : ''}" aria-label="${escapeAttr(t('streak.week'))}">${weekStates().map((d, i) => {
      const glyph = d.st === 'today' ? ringSvg(frac) : dayMark(d.st, 'tw-m');
      return `<li class="tw-day is-${d.st}${d.today ? ' is-now' : ''}" aria-label="${escapeAttr((names[i] || '') + ': ' + t('tw.' + d.st))}"><span class="tw-dot" aria-hidden="true">${glyph}</span><span class="tw-wd" aria-hidden="true">${escapeHtml(names[i] || '')}</span></li>`;
    }).join('')}</ol>`;
  }

  // a "learned" mark taken straight back (a mis-tap) also takes back the practice day it started: only while
  // nothing else was practised or synced since (the day fields are still as the mark left them)
  const dayFields = () => { const { streak, lastPracticeDate, practiceDays, restDays, perfectDays } = PROGRESS; return JSON.stringify({ streak, lastPracticeDate, practiceDays, restDays, perfectDays }); };
  let lastMark = null;
  function setLearned(id, learned) {
    if (learned) {
      const before = dayFields(), isNew = !PROGRESS.learned[id];
      if (isNew) { PROGRESS.learned[id] = { at: Date.now() }; usageAdd('learned'); }
      recordPractice();
      lastMark = isNew ? { id, before, after: dayFields() } : null;
    } else {
      delete PROGRESS.learned[id];
      if (lastMark && lastMark.id === id && lastMark.after === dayFields()) Object.assign(PROGRESS, JSON.parse(lastMark.before));
      lastMark = null;
      saveProgress();
      renderStreakBadge();
    }
  }

  function toggleLearned(id) {
    setLearned(id, !isLearned(id));
  }

  function recordQuizAnswer(id, correct) {
    if (correct) {
      PROGRESS.quizCorrect[id] = (PROGRESS.quizCorrect[id] || 0) + 1;
      if (PROGRESS.quizCorrect[id] >= 3 && !PROGRESS.learned[id]) {
        PROGRESS.learned[id] = { at: Date.now() };
        usageAdd('learned');
      }
      if (PROGRESS.mistakes) delete PROGRESS.mistakes[id];   // put right: no longer to review
    } else {
      const m = PROGRESS.mistakes || (PROGRESS.mistakes = {});
      m[id] = Date.now();
      const ids = Object.keys(m);
      if (ids.length > MISTAKES_MAX) ids.sort((a, b) => m[a] - m[b]).slice(0, ids.length - MISTAKES_MAX).forEach(k => delete m[k]);
    }
    usageAdd('quiz');
    recordPractice();
  }

  function wordsLearnedToday() {
    const today = todayStr();
    return Object.entries(PROGRESS.learned)
      .filter(([id, e]) => countsAsWord(id) && localDateStr(new Date(e.at)) === today).length;
  }

  function totalWordsLearned() { return Object.keys(PROGRESS.learned).filter(countsAsWord).length; }

  function renderProgressBar() {
    const el = $('#progressBarWrap');
    if (!el) return;
    const total = WORDS.length;
    const learned = totalWordsLearned();
    const frac = total ? Math.min(1, learned / total) : 0;
    // redesigned pages (dictionary): a compact strip — the number, a blue bar, a first-time invitation
    if (el.classList.contains('dc-prog')) {
      el.innerHTML = learned
        ? `<p class="dc-prog-t"><b>${fmtNum(learned)}</b> ${escapeHtml(t('dc.progOf', { total: fmtNum(total) }))}</p><div class="ui-bar is-blue"><i style="--f:${frac}"></i></div>`
        : `<p class="dc-prog-t">${escapeHtml(t('dc.prog0'))}</p>`;
      return;
    }
    // built once; after that only the label and the fill change. The fill is scaled
    // (transform), so a newly learned word slides it forward instead of redrawing the bar
    if (!el.querySelector('.progress-bar-fill')) {
      el.innerHTML = `<div class="progress-bar-label"></div><div class="progress-bar-track"><div class="progress-bar-fill"></div></div>`;
    }
    el.querySelector('.progress-bar-label').textContent = t('progress.bar', { n: fmtNum(learned), total: fmtNum(total) });
    el.querySelector('.progress-bar-fill').style.transform = `scaleX(${frac})`;
  }

  // ===== CATEGORY ICONS & ACCENT COLORS =====
  // ===== ICONS — one set for the whole site =====
  // Tabler Icons 3.49 (https://tabler.io/icons), outline style, MIT licence. The paths are
  // copied from that set unchanged; nothing is loaded from the network (the site has no
  // build step and must work without outside requests).
  // Every icon is an inline <svg> drawn in currentColor, so it takes the colour of the
  // text around it — or the accent colour of its category on a word card.
  // Sizes and the line thickness live in the stylesheet (block "ICONS").
  // The icons that sit in the html files are the same svgs pasted into the markup.
  // EMOJI ARE KEPT IN ONE PLACE ONLY: the Sózle result that is copied as text
  // (sozleShareText) — a chat message cannot carry an svg.
  const ICON_PATHS = {
    'sparkles': '<path d="M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6"/>',
    'flame': '<path d="M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235"/>',
    'bulb': '<path d="M3 12h1m8 -9v1m8 8h1m-15.4 -6.4l.7 .7m12.1 -.7l-.7 .7"/><path d="M9 16a5 5 0 1 1 6 0a3.5 3.5 0 0 0 -1 3a2 2 0 0 1 -4 0a3.5 3.5 0 0 0 -1 -3"/><path d="M9.7 17l4.6 0"/>',
    'heart': '<path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572"/>',
    'north-star': '<path d="M3 12h18"/><path d="M12 21v-18"/><path d="M7.5 7.5l9 9"/><path d="M7.5 16.5l9 -9"/>',
    'arrows-exchange': '<path d="M7 10h14l-4 -4"/><path d="M17 14h-14l4 4"/>',
    'search': '<path d="M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M21 21l-6 -6"/>',
    'dice-5': '<path d="M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14"/><path d="M8 8.5a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0" fill="currentColor"/><path d="M15 8.5a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0" fill="currentColor"/><path d="M15 15.5a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0" fill="currentColor"/><path d="M8 15.5a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0" fill="currentColor"/><path d="M11.5 12a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0" fill="currentColor"/>',
    'keyboard': '<path d="M2 8a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2l0 -8"/><path d="M6 10l0 .01"/><path d="M10 10l0 .01"/><path d="M14 10l0 .01"/><path d="M18 10l0 .01"/><path d="M6 14l0 .01"/><path d="M18 14l0 .01"/><path d="M10 14l4 .01"/>',
    'confetti': '<path d="M4 5h2"/><path d="M5 4v2"/><path d="M11.5 4l-.5 2"/><path d="M18 5h2"/><path d="M19 4v2"/><path d="M15 9l-1 1"/><path d="M18 13l2 -.5"/><path d="M18 19h2"/><path d="M19 18v2"/><path d="M14 16.518l-6.518 -6.518l-4.39 9.58a1 1 0 0 0 1.329 1.329l9.579 -4.39"/>',
    'thumb-up': '<path d="M7 11v8a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1v-7a1 1 0 0 1 1 -1h3a4 4 0 0 0 4 -4v-1a2 2 0 0 1 4 0v5h3a2 2 0 0 1 2 2l-1 5a2 3 0 0 1 -2 2h-7a3 3 0 0 1 -3 -3"/>',
    'mood-smile': '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M9 10l.01 0"/><path d="M15 10l.01 0"/><path d="M9.5 15a3.5 3.5 0 0 0 5 0"/>',
    'mood-crazy-happy': '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M7 8.5l3 3"/><path d="M7 11.5l3 -3"/><path d="M14 8.5l3 3"/><path d="M14 11.5l3 -3"/><path d="M9.5 15a3.5 3.5 0 0 0 5 0"/>',
    'mood-nervous': '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M9 10h.01"/><path d="M15 10h.01"/><path d="M8 16l2 -2l2 2l2 -2l2 2"/>',
    'school': '<path d="M22 9l-10 -4l-10 4l10 4l10 -4v6"/><path d="M6 10.6v5.4a6 3 0 0 0 12 0v-5.4"/>',
    'arrows-shuffle': '<path d="M18 4l3 3l-3 3"/><path d="M18 20l3 -3l-3 -3"/><path d="M3 7h3a5 5 0 0 1 5 5a5 5 0 0 0 5 5h5"/><path d="M21 7h-5a4.978 4.978 0 0 0 -3 1m-4 8a4.984 4.984 0 0 1 -3 1h-3"/>',
    'backspace': '<path d="M20 6a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-11l-5 -5a1.5 1.5 0 0 1 0 -2l5 -5l11 0"/><path d="M12 10l4 4m0 -4l-4 4"/>',
    'x': '<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>',
    'chevron-left': '<path d="M15 6l-6 6l6 6"/>',
    'chevron-right': '<path d="M9 6l6 6l-6 6"/>',
    'check': '<path d="M5 12l5 5l10 -10"/>',
    'star': '<path d="M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873l-6.158 -3.245"/>',
    'rotate-clockwise': '<path d="M4.05 11a8 8 0 1 1 .5 4m-.5 5v-5h5"/>',
    'rotate': '<path d="M19.95 11a8 8 0 1 0 -.5 4m.5 5v-5h-5"/>',
    'arrow-right': '<path d="M5 12l14 0"/><path d="M13 18l6 -6"/><path d="M13 6l6 6"/>',   // redesign: the round arrow buttons
    'rosette': '<path d="M10.5 3h3v3h3v3h3v6h-3v3h-3v3h-3v-3h-3v-3h-3v-6h3v-3h3z"/><path d="M12 9.5l2.5 2.5l-2.5 2.5l-2.5 -2.5z"/>',   // the rating mark: our stepped rosette (the logo's small motif)
    'users-s': '<path d="M9 7m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/><path d="M21 21v-2a4 4 0 0 0 -3 -3.85"/>',   // duels (two people)
    'link': '<path d="M9 15l6 -6"/><path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464"/><path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463"/>',   // the duel invite link
    'robot': '<path d="M6 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z"/><path d="M12 2v2"/><path d="M9 12v9"/><path d="M15 12v9"/><path d="M5 16l4 -2"/><path d="M15 14l4 2"/><path d="M9 18h6"/><path d="M10 8v.01"/><path d="M14 8v.01"/>',   // practice with a bot
    'clock': '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M12 7v5l3 3"/>',
    'bolt': '<path d="M13 3l0 7l6 0l-8 11l0 -7l-6 0l8 -11"/>',   // the duel: first right answer
    'lock': '<path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6z"/><path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0"/><path d="M8 11v-4a4 4 0 1 1 8 0v4"/>',   // the duel: a wrong answer locks
    'copy-s': '<path d="M7 7m0 2.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z"/><path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1"/>',   // the duel: the same 10 words
    'trophy-s': '<path d="M8 21l8 0"/><path d="M12 17l0 4"/><path d="M7 4l10 0"/><path d="M17 4v8a5 5 0 0 1 -10 0v-8"/><path d="M5 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M19 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/>',   // the leaderboard's rating chip
    'book-open': '<path d="M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6l0 13"/><path d="M12 6l0 13"/><path d="M21 6l0 13"/>',   // the ghost CTA's icon (.fx-cta)
  };
  const ICON_ATTRS = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
  function icon(name, cls) {
    return `<svg class="ico${cls ? ' ' + cls : ''}" ${ICON_ATTRS}>${ICON_PATHS[name] || ''}</svg>`;
  }
  // ===== BIG ICONS — Phosphor Icons 2.1 (MIT, phosphoricons.com), weight "duotone" =====
  // Where the icon IS the picture of a place — the progress tiles, the home counters and
  // features, Word of the Day, the category icon on a card or a translator match — it is a
  // coloured shape: Phosphor duotone — the outline over a 35% tint of the same shape. Grid 256, fill = currentColor.
  // Small icons inside buttons and text stay Tabler outline (ICON_PATHS above).
  const PH = {
    'bank': '<path d="M232,96H24L128,32Z" class="ph-tint"/><path d="M24,104H48v64H32a8,8,0,0,0,0,16H224a8,8,0,0,0,0-16H208V104h24a8,8,0,0,0,4.19-14.81l-104-64a8,8,0,0,0-8.38,0l-104,64A8,8,0,0,0,24,104Zm40,0H96v64H64Zm80,0v64H112V104Zm48,64H160V104h32ZM128,41.39,203.74,88H52.26ZM248,208a8,8,0,0,1-8,8H16a8,8,0,0,1,0-16H240A8,8,0,0,1,248,208Z"/>',
    'book': '<path d="M208,32V192H72a24,24,0,0,0-24,24V56A24,24,0,0,1,72,32Z" class="ph-tint"/><path d="M208,24H72A32,32,0,0,0,40,56V224a8,8,0,0,0,8,8H192a8,8,0,0,0,0-16H56a16,16,0,0,1,16-16H208a8,8,0,0,0,8-8V32A8,8,0,0,0,208,24Zm-8,160H72a31.82,31.82,0,0,0-16,4.29V56A16,16,0,0,1,72,40H200Z"/>',
    'books': '<path d="M48,72h64V184H48ZM190.64,38.39a8,8,0,0,0-9.5-6.21l-46.81,10a8.07,8.07,0,0,0-6.15,9.57L139.79,107l62.46-13.42Z" class="ph-tint"/><path d="M231.65,194.55,198.46,36.75a16,16,0,0,0-19-12.39L132.65,34.42a16.08,16.08,0,0,0-12.3,19l33.19,157.8A16,16,0,0,0,169.16,224a16.25,16.25,0,0,0,3.38-.36l46.81-10.06A16.09,16.09,0,0,0,231.65,194.55ZM136,50.15c0-.06,0-.09,0-.09l46.8-10,3.33,15.87L139.33,66Zm6.62,31.47,46.82-10.05,3.34,15.9L146,97.53Zm6.64,31.57,46.82-10.06,13.3,63.24-46.82,10.06ZM216,197.94l-46.8,10-3.33-15.87L212.67,182,216,197.85C216,197.91,216,197.94,216,197.94ZM104,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V48A16,16,0,0,0,104,32ZM56,48h48V64H56Zm0,32h48v96H56Zm48,128H56V192h48v16Z"/>',
    'buildings': '<path d="M136,32V216H40V85.35a8,8,0,0,1,3.56-6.66l80-53.33A8,8,0,0,1,136,32Z" class="ph-tint"/><path d="M240,208H224V96a16,16,0,0,0-16-16H144V32a16,16,0,0,0-24.88-13.32L39.12,72A16,16,0,0,0,32,85.34V208H16a8,8,0,0,0,0,16H240a8,8,0,0,0,0-16ZM208,96V208H144V96ZM48,85.34,128,32V208H48ZM112,112v16a8,8,0,0,1-16,0V112a8,8,0,1,1,16,0Zm-32,0v16a8,8,0,0,1-16,0V112a8,8,0,1,1,16,0Zm0,56v16a8,8,0,0,1-16,0V168a8,8,0,0,1,16,0Zm32,0v16a8,8,0,0,1-16,0V168a8,8,0,0,1,16,0Z"/>',
    'chat-circle-dots': '<path d="M224,128A96,96,0,0,1,79.93,211.11h0L42.54,223.58a8,8,0,0,1-10.12-10.12l12.47-37.39h0A96,96,0,1,1,224,128Z" class="ph-tint"/><path d="M128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24Zm0,192a87.87,87.87,0,0,1-44.06-11.81,8,8,0,0,0-4-1.08,7.85,7.85,0,0,0-2.53.42L40,216,52.47,178.6a8,8,0,0,0-.66-6.54A88,88,0,1,1,128,216Zm12-88a12,12,0,1,1-12-12A12,12,0,0,1,140,128Zm-44,0a12,12,0,1,1-12-12A12,12,0,0,1,96,128Zm88,0a12,12,0,1,1-12-12A12,12,0,0,1,184,128Z"/>',
    'clock': '<path d="M224,128a96,96,0,1,1-96-96A96,96,0,0,1,224,128Z" class="ph-tint"/><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm64-88a8,8,0,0,1-8,8H128a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v48h48A8,8,0,0,1,192,128Z"/>',
    'cloud-sun': '<path d="M139.84,84.41v0a68.22,68.22,0,0,0-41.65,46v-.11a44.08,44.08,0,0,0-38.54,5h0a48,48,0,1,1,80.19-50.94Z" class="ph-tint"/><path d="M164,72a76.2,76.2,0,0,0-20.26,2.73,55.63,55.63,0,0,0-9.41-11.54l9.51-13.57a8,8,0,1,0-13.11-9.18L121.22,54A55.9,55.9,0,0,0,96,48c-.58,0-1.16,0-1.74,0L91.37,31.71a8,8,0,1,0-15.75,2.77L78.5,50.82A56.1,56.1,0,0,0,55.23,65.67L41.61,56.14a8,8,0,1,0-9.17,13.11L46,78.77A55.55,55.55,0,0,0,40,104c0,.57,0,1.15,0,1.72L23.71,108.6a8,8,0,0,0,1.38,15.88,8.24,8.24,0,0,0,1.39-.12l16.32-2.88a55.74,55.74,0,0,0,5.86,12.42A52,52,0,0,0,84,224h80a76,76,0,0,0,0-152ZM56,104a40,40,0,0,1,72.54-23.24,76.26,76.26,0,0,0-35.62,40,52.14,52.14,0,0,0-31,4.17A40,40,0,0,1,56,104ZM164,208H84a36,36,0,1,1,4.78-71.69c-.37,2.37-.63,4.79-.77,7.23a8,8,0,0,0,16,.92,58.91,58.91,0,0,1,1.88-11.81c0-.16.09-.32.12-.48A60.06,60.06,0,1,1,164,208Z"/>',
    'folders': '<path d="M232,80v88.89a7.11,7.11,0,0,1-7.11,7.11H200V112a8,8,0,0,0-8-8H120L90.13,81.6a8,8,0,0,0-4.8-1.6H64V56a8,8,0,0,1,8-8h45.33a8,8,0,0,1,4.8,1.6L152,72h72A8,8,0,0,1,232,80Z" class="ph-tint"/><path d="M224,64H154.67L126.93,43.2a16.12,16.12,0,0,0-9.6-3.2H72A16,16,0,0,0,56,56V72H40A16,16,0,0,0,24,88V200a16,16,0,0,0,16,16H192.89A15.13,15.13,0,0,0,208,200.89V184h16.89A15.13,15.13,0,0,0,240,168.89V80A16,16,0,0,0,224,64ZM192,200H40V88H85.33l29.87,22.4A8,8,0,0,0,120,112h72Zm32-32H208V112a16,16,0,0,0-16-16H122.67L94.93,75.2a16.12,16.12,0,0,0-9.6-3.2H72V56h45.33L147.2,78.4A8,8,0,0,0,152,80h72Z"/>',
    'globe-hemisphere-west': '<path d="M213.09,172.48a96,96,0,0,1-80.41,51.41l3.17-16.44a8,8,0,0,0-2-6.95l-19.74-20.33a8,8,0,0,1-1.44-8.69l13.7-30.74a8,8,0,0,1,8.38-4.67l22.82,3.08a8.11,8.11,0,0,1,3.12,1.11ZM116.71,95,129,88.24a7.46,7.46,0,0,0,1.5-1.07l26.91-24.33A8,8,0,0,0,159,53l-10.5-18.81A96.62,96.62,0,0,0,128,32,95.61,95.61,0,0,0,67.78,53.23L56,81.08A8,8,0,0,0,55.88,87l11.5,30.67a8,8,0,0,0,5.81,5l2.69.58L89.2,100a8,8,0,0,1,6.94-4h16.71A7.9,7.9,0,0,0,116.71,95Z" class="ph-tint"/><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm88,104a87.62,87.62,0,0,1-6.4,32.94l-44.7-27.49a15.92,15.92,0,0,0-6.24-2.23l-22.82-3.08a16.11,16.11,0,0,0-16,7.86h-8.72l-3.8-7.86a15.91,15.91,0,0,0-11-8.67l-8-1.73L96.14,104h16.71a16.06,16.06,0,0,0,7.73-2l12.25-6.76a16.62,16.62,0,0,0,3-2.14l26.91-24.34A15.93,15.93,0,0,0,166,49.1l-.36-.65A88.11,88.11,0,0,1,216,128ZM143.31,41.34,152,56.9,125.09,81.24,112.85,88H96.14a16,16,0,0,0-13.88,8l-8.73,15.23L63.38,84.19,74.32,58.32a87.87,87.87,0,0,1,69-17ZM40,128a87.53,87.53,0,0,1,8.54-37.8l11.34,30.27a16,16,0,0,0,11.62,10l21.43,4.61L96.74,143a16.09,16.09,0,0,0,14.4,9h1.48l-7.23,16.23a16,16,0,0,0,2.86,17.37l.14.14L128,205.94l-1.94,10A88.11,88.11,0,0,1,40,128Zm102.58,86.78,1.13-5.81a16.09,16.09,0,0,0-4-13.9,1.85,1.85,0,0,1-.14-.14L120,174.74,133.7,144l22.82,3.08,45.72,28.12A88.18,88.18,0,0,1,142.58,214.78Z"/>',
    'house': '<path d="M216,120v96H152V152H104v64H40V120a8,8,0,0,1,2.34-5.66l80-80a8,8,0,0,1,11.32,0l80,80A8,8,0,0,1,216,120Z" class="ph-tint"/><path d="M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z"/>',
    'laptop': '<path d="M216,72V176H40V72A16,16,0,0,1,56,56H200A16,16,0,0,1,216,72Z" class="ph-tint"/><path d="M232,168h-8V72a24,24,0,0,0-24-24H56A24,24,0,0,0,32,72v96H24a8,8,0,0,0-8,8v16a24,24,0,0,0,24,24H216a24,24,0,0,0,24-24V176A8,8,0,0,0,232,168ZM48,72a8,8,0,0,1,8-8H200a8,8,0,0,1,8,8v96H48ZM224,192a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8v-8H224ZM152,88a8,8,0,0,1-8,8H112a8,8,0,0,1,0-16h32A8,8,0,0,1,152,88Z"/>',
    'lightbulb': '<path d="M208,104a79.86,79.86,0,0,1-30.59,62.92A24.29,24.29,0,0,0,168,186v6a8,8,0,0,1-8,8H96a8,8,0,0,1-8-8v-6a24.11,24.11,0,0,0-9.3-19A79.87,79.87,0,0,1,48,104.45C47.76,61.09,82.72,25,126.07,24A80,80,0,0,1,208,104Z" class="ph-tint"/><path d="M176,232a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,232Zm40-128a87.55,87.55,0,0,1-33.64,69.21A16.24,16.24,0,0,0,176,186v6a16,16,0,0,1-16,16H96a16,16,0,0,1-16-16v-6a16,16,0,0,0-6.23-12.66A87.59,87.59,0,0,1,40,104.49C39.74,56.83,78.26,17.14,125.88,16A88,88,0,0,1,216,104Zm-16,0a72,72,0,0,0-73.74-72c-39,.92-70.47,33.39-70.26,72.39a71.65,71.65,0,0,0,27.64,56.3A32,32,0,0,1,96,186v6h64v-6a32.15,32.15,0,0,1,12.47-25.35A71.65,71.65,0,0,0,200,104Zm-16.11-9.34a57.6,57.6,0,0,0-46.56-46.55,8,8,0,0,0-2.66,15.78c16.57,2.79,30.63,16.85,33.44,33.45A8,8,0,0,0,176,104a9,9,0,0,0,1.35-.11A8,8,0,0,0,183.89,94.66Z"/>',
    'list-numbers': '<path d="M216,64V192H104V64Z" class="ph-tint"/><path d="M224,128a8,8,0,0,1-8,8H104a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM104,72H216a8,8,0,0,0,0-16H104a8,8,0,0,0,0,16ZM216,184H104a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16ZM43.58,55.16,48,52.94V104a8,8,0,0,0,16,0V40a8,8,0,0,0-11.58-7.16l-16,8a8,8,0,0,0,7.16,14.32ZM79.77,156.72a23.73,23.73,0,0,0-9.6-15.95,24.86,24.86,0,0,0-34.11,4.7,23.63,23.63,0,0,0-3.57,6.46,8,8,0,1,0,15,5.47,7.84,7.84,0,0,1,1.18-2.13,8.76,8.76,0,0,1,12-1.59A7.91,7.91,0,0,1,63.93,159a7.64,7.64,0,0,1-1.57,5.78,1,1,0,0,0-.08.11L33.59,203.21A8,8,0,0,0,40,216H72a8,8,0,0,0,0-16H56l19.08-25.53A23.47,23.47,0,0,0,79.77,156.72Z"/>',
    'mask-happy': '<path d="M216,48v55.77C216,174.6,176.6,232,128,232S40,174.6,40,103.79V48a8,8,0,0,1,10.89-7.47C66,46.41,95.11,55.71,128,55.71s62-9.3,77.11-15.16A8,8,0,0,1,216,48Z" class="ph-tint"/><path d="M217,34.8a15.94,15.94,0,0,0-14.82-1.71C188.15,38.55,159.82,47.71,128,47.71S67.84,38.55,53.79,33.09A16,16,0,0,0,32,48v55.77c0,35.84,9.65,69.65,27.18,95.18,18.16,26.46,42.6,41,68.82,41s50.66-14.57,68.82-41C214.35,173.44,224,139.63,224,103.79V48A16,16,0,0,0,217,34.8Zm-9,69c0,32.64-8.66,63.23-24.37,86.13C168.54,211.9,148.79,224,128,224s-40.54-12.1-55.63-34.08C56.66,167,48,136.43,48,103.79V48c15.11,5.87,45.58,15.71,80,15.71S192.9,53.87,208,48v55.81Zm-18,18.87A8,8,0,1,1,178,133.33c-2.68-3-8.85-5.33-14-5.33s-11.36,2.34-14,5.33A8,8,0,1,1,138,122.66c5.71-6.38,16.14-10.66,26-10.66S184.25,116.28,190,122.66ZM92,128c-5.19,0-11.36,2.34-14,5.33A8,8,0,1,1,66,122.66C71.75,116.28,82.18,112,92,112s20.25,4.28,26,10.66A8,8,0,1,1,106,133.33C103.36,130.34,97.19,128,92,128Zm76.45,45.19a52.9,52.9,0,0,1-80.9,0A8,8,0,1,1,99.72,162.8a36.89,36.89,0,0,0,56.56,0,8,8,0,0,1,12.17,10.39Z"/>',
    'orange': '<path d="M208,152a80,80,0,1,1-80-80A80,80,0,0,1,208,152Z" class="ph-tint"/><path d="M165.87,72.58A64.06,64.06,0,0,0,200,16a8,8,0,0,0-8-8h-8a64,64,0,0,0-56,33.06A64,64,0,0,0,72,8H64a8,8,0,0,0,0,16h8a48.08,48.08,0,0,1,47.4,40.42,88,88,0,1,0,46.47,8.16ZM183.33,24a48.09,48.09,0,0,1-46.66,40A48.09,48.09,0,0,1,183.33,24ZM128,224a72,72,0,1,1,72-72A72.08,72.08,0,0,1,128,224Zm55.89-62.68a57.5,57.5,0,0,1-46.57,46.57A8.52,8.52,0,0,1,136,208a8,8,0,0,1-1.31-15.89,41.29,41.29,0,0,0,33.43-33.43,8,8,0,0,1,15.78,2.64Z"/>',
    'palette': '<path d="M224,127.17a96.48,96.48,0,0,1-2.39,22.18A24,24,0,0,1,198.21,168H152a24,24,0,0,0-24,24,24,24,0,0,1-32,22.61C58.73,201.44,32,169.81,32,128a96,96,0,0,1,95-96C179.84,31.47,223.55,74.35,224,127.17Z" class="ph-tint"/><path d="M200.77,53.89A103.27,103.27,0,0,0,128,24h-1.07A104,104,0,0,0,24,128c0,43,26.58,79.06,69.36,94.17A32,32,0,0,0,136,192a16,16,0,0,1,16-16h46.21a31.81,31.81,0,0,0,31.2-24.88,104.43,104.43,0,0,0,2.59-24A103.28,103.28,0,0,0,200.77,53.89Zm13,93.71A15.89,15.89,0,0,1,198.21,160H152a32,32,0,0,0-32,32,16,16,0,0,1-21.31,15.07C62.49,194.3,40,164,40,128a88,88,0,0,1,87.09-88h.9a88.35,88.35,0,0,1,88,87.25A88.86,88.86,0,0,1,213.81,147.6ZM140,76a12,12,0,1,1-12-12A12,12,0,0,1,140,76ZM96,100A12,12,0,1,1,84,88,12,12,0,0,1,96,100Zm0,56a12,12,0,1,1-12-12A12,12,0,0,1,96,156Zm88-56a12,12,0,1,1-12-12A12,12,0,0,1,184,100Z"/>',
    'paw-print': '<path d="M232,108a20,20,0,1,1-20-20A20,20,0,0,1,232,108ZM64,108a20,20,0,1,0-20,20A20,20,0,0,0,64,108ZM92,80A20,20,0,1,0,72,60,20,20,0,0,0,92,80Zm72,0a20,20,0,1,0-20-20A20,20,0,0,0,164,80Zm19.24,75.85A43.46,43.46,0,0,1,162.57,130a36,36,0,0,0-69.14,0,43.49,43.49,0,0,1-20.67,25.9,32,32,0,0,0,27.73,57.62,72.49,72.49,0,0,1,55,0,32,32,0,0,0,27.73-57.62Z" class="ph-tint"/><path d="M212,80a28,28,0,1,0,28,28A28,28,0,0,0,212,80Zm0,40a12,12,0,1,1,12-12A12,12,0,0,1,212,120ZM72,108a28,28,0,1,0-28,28A28,28,0,0,0,72,108ZM44,120a12,12,0,1,1,12-12A12,12,0,0,1,44,120ZM92,88A28,28,0,1,0,64,60,28,28,0,0,0,92,88Zm0-40A12,12,0,1,1,80,60,12,12,0,0,1,92,48Zm72,40a28,28,0,1,0-28-28A28,28,0,0,0,164,88Zm0-40a12,12,0,1,1-12,12A12,12,0,0,1,164,48Zm23.12,100.86a35.3,35.3,0,0,1-16.87-21.14,44,44,0,0,0-84.5,0A35.25,35.25,0,0,1,69,148.82,40,40,0,0,0,88,224a39.48,39.48,0,0,0,15.52-3.13,64.09,64.09,0,0,1,48.87,0,40,40,0,0,0,34.73-72ZM168,208a24,24,0,0,1-9.45-1.93,80.14,80.14,0,0,0-61.19,0,24,24,0,0,1-20.71-43.26,51.22,51.22,0,0,0,24.46-30.67,28,28,0,0,1,53.78,0,51.27,51.27,0,0,0,24.53,30.71A24,24,0,0,1,168,208Z"/>',
    'person-simple-run': '<path d="M176,56a24,24,0,1,1-24-24A24,24,0,0,1,176,56Z" class="ph-tint"/><path d="M152,88a32,32,0,1,0-32-32A32,32,0,0,0,152,88Zm0-48a16,16,0,1,1-16,16A16,16,0,0,1,152,40Zm67.31,100.68c-.61.28-7.49,3.28-19.67,3.28-13.85,0-34.55-3.88-60.69-20a169.31,169.31,0,0,1-15.41,32.34,104.29,104.29,0,0,1,31.31,15.81C173.92,186.65,184,207.35,184,232a8,8,0,0,1-16,0c0-41.7-34.69-56.71-54.14-61.85-.55.7-1.12,1.41-1.69,2.1-19.64,23.8-44.25,36.18-71.63,36.18A92.29,92.29,0,0,1,31.2,208,8,8,0,0,1,32.8,192c25.92,2.59,48.47-7.49,67-30,12.49-15.14,21-33.61,25.25-47C86.13,92.34,61.27,111.63,61,111.84A8,8,0,1,1,51,99.36c1.5-1.2,37.22-29,89.51,6.57,45.47,30.91,71.93,20.31,72.18,20.19a8,8,0,1,1,6.63,14.56Z"/>',
    'rocket': '<path d="M94.81,192,65.36,214.24a8,8,0,0,1-12.81-4.51L40.19,154.1a8,8,0,0,1,1.66-6.86l30.31-36.33C71,134.25,76.7,161.43,94.81,192Zm119.34-44.76-30.31-36.33c1.21,23.34-4.54,50.52-22.65,81.09l29.45,22.24a8,8,0,0,0,12.81-4.51l12.36-55.63A8,8,0,0,0,214.15,147.24Z" class="ph-tint"/><path d="M152,224a8,8,0,0,1-8,8H112a8,8,0,0,1,0-16h32A8,8,0,0,1,152,224ZM128,112a12,12,0,1,0-12-12A12,12,0,0,0,128,112Zm95.62,43.83-12.36,55.63a16,16,0,0,1-25.51,9.11L158.51,200h-61L70.25,220.57a16,16,0,0,1-25.51-9.11L32.38,155.83a16.09,16.09,0,0,1,3.32-13.71l28.56-34.26a123.07,123.07,0,0,1,8.57-36.67c12.9-32.34,36-52.63,45.37-59.85a16,16,0,0,1,19.6,0c9.34,7.22,32.47,27.51,45.37,59.85a123.07,123.07,0,0,1,8.57,36.67l28.56,34.26A16.09,16.09,0,0,1,223.62,155.83ZM99.43,184h57.14c21.12-37.54,25.07-73.48,11.74-106.88C156.55,47.64,134.49,29,128,24c-6.51,5-28.57,23.64-40.33,53.12C74.36,110.52,78.31,146.46,99.43,184Zm-15,5.85Q68.28,160.5,64.83,132.16L48,152.36,60.36,208l.18-.13ZM208,152.36l-16.83-20.2q-3.42,28.28-19.56,57.69l23.85,18,.18.13Z"/>',
    'sparkle': '<path d="M194.82,151.43l-55.09,20.3-20.3,55.09a7.92,7.92,0,0,1-14.86,0l-20.3-55.09-55.09-20.3a7.92,7.92,0,0,1,0-14.86l55.09-20.3,20.3-55.09a7.92,7.92,0,0,1,14.86,0l20.3,55.09,55.09,20.3A7.92,7.92,0,0,1,194.82,151.43Z" class="ph-tint"/><path d="M197.58,129.06,146,110l-19-51.62a15.92,15.92,0,0,0-29.88,0L78,110l-51.62,19a15.92,15.92,0,0,0,0,29.88L78,178l19,51.62a15.92,15.92,0,0,0,29.88,0L146,178l51.62-19a15.92,15.92,0,0,0,0-29.88ZM137,164.22a8,8,0,0,0-4.74,4.74L112,223.85,91.78,169A8,8,0,0,0,87,164.22L32.15,144,87,123.78A8,8,0,0,0,91.78,119L112,64.15,132.22,119a8,8,0,0,0,4.74,4.74L191.85,144ZM144,40a8,8,0,0,1,8-8h16V16a8,8,0,0,1,16,0V32h16a8,8,0,0,1,0,16H184V64a8,8,0,0,1-16,0V48H152A8,8,0,0,1,144,40ZM248,88a8,8,0,0,1-8,8h-8v8a8,8,0,0,1-16,0V96h-8a8,8,0,0,1,0-16h8V72a8,8,0,0,1,16,0v8h8A8,8,0,0,1,248,88Z"/>',
    'stethoscope': '<path d="M240,160a32,32,0,1,1-32-32A32,32,0,0,1,240,160Z" class="ph-tint"/><path d="M220,160a12,12,0,1,1-12-12A12,12,0,0,1,220,160Zm-4.55,39.29A48.08,48.08,0,0,1,168,240H144a48.05,48.05,0,0,1-48-48V151.49A64,64,0,0,1,40,88V40a8,8,0,0,1,8-8H72a8,8,0,0,1,0,16H56V88a48,48,0,0,0,48.64,48c26.11-.34,47.36-22.25,47.36-48.83V48H136a8,8,0,0,1,0-16h24a8,8,0,0,1,8,8V87.17c0,32.84-24.53,60.29-56,64.31V192a32,32,0,0,0,32,32h24a32.06,32.06,0,0,0,31.22-25,40,40,0,1,1,16.23.27ZM232,160a24,24,0,1,0-24,24A24,24,0,0,0,232,160Z"/>',
    't-shirt': '<path d="M247.11,78.77l-19.27,36.81a8.44,8.44,0,0,1-7.5,4.42H192V40l51.78,28.25A7.81,7.81,0,0,1,247.11,78.77Zm-238.22,0,19.27,36.81a8.44,8.44,0,0,0,7.5,4.42H64V40L12.22,68.25A7.81,7.81,0,0,0,8.89,78.77Z" class="ph-tint"/><path d="M247.59,61.22,195.83,33A8,8,0,0,0,192,32H160a8,8,0,0,0-8,8,24,24,0,0,1-48,0,8,8,0,0,0-8-8H64a8,8,0,0,0-3.84,1L8.41,61.22A15.76,15.76,0,0,0,1.82,82.48l19.27,36.81A16.37,16.37,0,0,0,35.67,128H56v80a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V128h20.34a16.37,16.37,0,0,0,14.58-8.71l19.27-36.81A15.76,15.76,0,0,0,247.59,61.22ZM35.67,112a.62.62,0,0,1-.41-.13L16.09,75.26,56,53.48V112ZM184,208H72V48h16.8a40,40,0,0,0,78.38,0H184Zm36.75-96.14a.55.55,0,0,1-.41.14H200V53.48l39.92,21.78Z"/>',
    'text-aa': '<path d="M232,164c0,15.46-14.33,28-32,28s-32-12.54-32-28,14.33-28,32-28S232,148.54,232,164ZM34.82,152h90.36L80,56Z" class="ph-tint"/><path d="M87.24,52.59a8,8,0,0,0-14.48,0l-64,136a8,8,0,1,0,14.48,6.81L39.9,160h80.2l16.66,35.4a8,8,0,1,0,14.48-6.81ZM47.43,144,80,74.79,112.57,144ZM200,96c-12.76,0-22.73,3.47-29.63,10.32a8,8,0,0,0,11.26,11.36c3.8-3.77,10-5.68,18.37-5.68,13.23,0,24,9,24,20v3.22A42.76,42.76,0,0,0,200,128c-22.06,0-40,16.15-40,36s17.94,36,40,36a42.73,42.73,0,0,0,24-7.25,8,8,0,0,0,16-.75V132C240,112.15,222.06,96,200,96Zm0,88c-13.23,0-24-9-24-20s10.77-20,24-20,24,9,24,20S213.23,184,200,184Z"/>',
    'users': '<path d="M136,108A52,52,0,1,1,84,56,52,52,0,0,1,136,108Z" class="ph-tint"/><path d="M117.25,157.92a60,60,0,1,0-66.5,0A95.83,95.83,0,0,0,3.53,195.63a8,8,0,1,0,13.4,8.74,80,80,0,0,1,134.14,0,8,8,0,0,0,13.4-8.74A95.83,95.83,0,0,0,117.25,157.92ZM40,108a44,44,0,1,1,44,44A44.05,44.05,0,0,1,40,108Zm210.14,98.7a8,8,0,0,1-11.07-2.33A79.83,79.83,0,0,0,172,168a8,8,0,0,1,0-16,44,44,0,1,0-16.34-84.87,8,8,0,1,1-5.94-14.85,60,60,0,0,1,55.53,105.64,95.83,95.83,0,0,1,47.22,37.71A8,8,0,0,1,250.14,206.7Z"/>',
    'flame': '<path class="ph-tint" d="M208,144a80,80,0,0,1-160,0c0-30.57,14.42-58.26,31-80l33,32,26.27-72C159.86,41.92,208,88.15,208,144Z"/><path d="M216,144a88,88,0,0,1-176,0c0-27.92,11-56.47,32.66-84.85a8,8,0,0,1,11.93-.89l24.12,23.41,22-60.41a8,8,0,0,1,12.63-3.41C165.21,36,216,84.55,216,144Zm-16,0c0-46.09-35.79-85.92-58.21-106.33L119.52,98.74a8,8,0,0,1-13.09,3L80.06,76.16C64.09,99.21,56,122,56,144a72,72,0,0,0,144,0Z"/>',   // the same flame as the streak badge (SB_FLAME)
    'trophy': '<path d="M200,48v63.1c0,39.7-31.75,72.6-71.45,72.9A72,72,0,0,1,56,112V48Z" class="ph-tint"/><path d="M232,64H208V48a8,8,0,0,0-8-8H56a8,8,0,0,0-8,8V64H24A16,16,0,0,0,8,80V96a40,40,0,0,0,40,40h3.65A80.13,80.13,0,0,0,120,191.61V216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V191.58c31.94-3.23,58.44-25.64,68.08-55.58H208a40,40,0,0,0,40-40V80A16,16,0,0,0,232,64ZM48,120A24,24,0,0,1,24,96V80H48v32q0,4,.39,8Zm144-8.9c0,35.52-29,64.64-64,64.9a64,64,0,0,1-64-64V56H192ZM232,96a24,24,0,0,1-24,24h-.5a81.81,81.81,0,0,0,.5-8.9V80h24Z"/>',   // TILE_ICONS.trophy without its hover layers
    'wrench': '<path d="M224,96a64,64,0,0,1-94.94,56L73,217A24,24,0,0,1,39,183L104,126.94a64,64,0,0,1,80-90.29L144,80l5.66,26.34L176,112l43.35-40A63.8,63.8,0,0,1,224,96Z" class="ph-tint"/><path d="M226.76,69a8,8,0,0,0-12.84-2.88l-40.3,37.19-17.23-3.7-3.7-17.23,37.19-40.3A8,8,0,0,0,187,29.24,72,72,0,0,0,88,96,72.34,72.34,0,0,0,94,124.94L33.79,177c-.15.12-.29.26-.43.39a32,32,0,0,0,45.26,45.26c.13-.13.27-.28.39-.42L131.06,162A72,72,0,0,0,232,96,71.56,71.56,0,0,0,226.76,69ZM160,152a56.14,56.14,0,0,1-27.07-7,8,8,0,0,0-9.92,1.77L67.11,211.51a16,16,0,0,1-22.62-22.62L109.18,133a8,8,0,0,0,1.77-9.93,56,56,0,0,1,58.36-82.31l-31.2,33.81a8,8,0,0,0-1.94,7.1L141.83,108a8,8,0,0,0,6.14,6.14l26.35,5.66a8,8,0,0,0,7.1-1.94l33.81-31.2A56.06,56.06,0,0,1,160,152Z"/>',
  };
  function bigIcon(name, cls) {
    return `<svg class="ph${cls ? ' ' + cls : ''}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">${PH[name] || ''}</svg>`;
  }
  // The four progress tiles: the same Phosphor icons plus the layers their hover show needs
  // (all invisible at rest: the ring, the core of the flame, the glint on the cup).
  // The show itself is CSS (styles.css, "progress tiles: each icon has its own little show").
  const TILE_SVG = inner => `<svg class="ph" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">${inner}</svg>`;
  const TILE_ICONS = {
    check: TILE_SVG('<circle class="ph-tint" cx="128" cy="128" r="96"/><path d="M232,128A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z"/><circle class="tk-ripple" cx="128" cy="128" r="104"/><path class="tk-mark" d="M88 136l24 24 56-56" pathLength="1"/>'),
    brain: TILE_SVG('<path d="M240,124a48,48,0,0,1-32,45.27h0V176a40,40,0,0,1-80,0,40,40,0,0,1-80,0v-6.73h0a48,48,0,0,1,0-90.54V72a40,40,0,0,1,80,0,40,40,0,0,1,80,0v6.73A48,48,0,0,1,240,124Z" class="ph-tint"/><path d="M248,124a56.11,56.11,0,0,0-32-50.61V72a48,48,0,0,0-88-26.49A48,48,0,0,0,40,72v1.39a56,56,0,0,0,0,101.2V176a48,48,0,0,0,88,26.49A48,48,0,0,0,216,176v-1.41A56.09,56.09,0,0,0,248,124ZM88,208a32,32,0,0,1-31.81-28.56A55.87,55.87,0,0,0,64,180h8a8,8,0,0,0,0-16H64A40,40,0,0,1,50.67,86.27,8,8,0,0,0,56,78.73V72a32,32,0,0,1,64,0v68.26A47.8,47.8,0,0,0,88,128a8,8,0,0,0,0,16,32,32,0,0,1,0,64Zm104-44h-8a8,8,0,0,0,0,16h8a55.87,55.87,0,0,0,7.81-.56A32,32,0,1,1,168,144a8,8,0,0,0,0-16,47.8,47.8,0,0,0-32,12.26V72a32,32,0,0,1,64,0v6.73a8,8,0,0,0,5.33,7.54A40,40,0,0,1,192,164Zm16-52a8,8,0,0,1-8,8h-4a36,36,0,0,1-36-36V80a8,8,0,0,1,16,0v4a20,20,0,0,0,20,20h4A8,8,0,0,1,208,112ZM60,120H56a8,8,0,0,1,0-16h4A20,20,0,0,0,80,84V80a8,8,0,0,1,16,0v4A36,36,0,0,1,60,120Z"/>'),
    flame: TILE_SVG('<g class="fl-sway"><g class="fl-flick"><path class="ph-tint" d="M208,144a80,80,0,0,1-160,0c0-30.57,14.42-58.26,31-80l33,32,26.27-72C159.86,41.92,208,88.15,208,144Z"/><path d="M216,144a88,88,0,0,1-176,0c0-27.92,11-56.47,32.66-84.85a8,8,0,0,1,11.93-.89l24.12,23.41,22-60.41a8,8,0,0,1,12.63-3.41C165.21,36,216,84.55,216,144Zm-16,0c0-46.09-35.79-85.92-58.21-106.33L119.52,98.74a8,8,0,0,1-13.09,3L80.06,76.16C64.09,99.21,56,122,56,144a72,72,0,0,0,144,0Z"/><path d="M183.89,153.34a57.6,57.6,0,0,1-46.56,46.55A8.75,8.75,0,0,1,136,200a8,8,0,0,1-1.32-15.89c16.57-2.79,30.63-16.85,33.44-33.45a8,8,0,0,1,15.78,2.68Z"/></g><g class="fl-core"><path transform="translate(64 112) scale(0.5)" d="M208,144a80,80,0,0,1-160,0c0-30.57,14.42-58.26,31-80l33,32,26.27-72C159.86,41.92,208,88.15,208,144Z"/></g></g>'),
    trophy: TILE_SVG('<path d="M200,48v63.1c0,39.7-31.75,72.6-71.45,72.9A72,72,0,0,1,56,112V48Z" class="ph-tint"/><path d="M232,64H208V48a8,8,0,0,0-8-8H56a8,8,0,0,0-8,8V64H24A16,16,0,0,0,8,80V96a40,40,0,0,0,40,40h3.65A80.13,80.13,0,0,0,120,191.61V216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V191.58c31.94-3.23,58.44-25.64,68.08-55.58H208a40,40,0,0,0,40-40V80A16,16,0,0,0,232,64ZM48,120A24,24,0,0,1,24,96V80H48v32q0,4,.39,8Zm144-8.9c0,35.52-29,64.64-64,64.9a64,64,0,0,1-64-64V56H192ZM232,96a24,24,0,0,1-24,24h-.5a81.81,81.81,0,0,0,.5-8.9V80h24Z"/><defs><clipPath id="pwCupClip"><path d="M200,48v63.1c0,39.7-31.75,72.6-71.45,72.9A72,72,0,0,1,56,112V48Z"/></clipPath><linearGradient id="pwShine"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#pwCupClip)"><rect class="tq-shine" x="-30" y="0" width="64" height="256" fill="url(#pwShine)"/></g>'),
  };
  // The show runs only where its numbers can ease (CSS @property); it restarts from the
  // beginning each time the mouse comes onto a tile. Nothing here for touch or reduced motion:
  // the CSS media query keeps those still.
  if (window.CSS && CSS.registerProperty) {
    document.documentElement.classList.add('tiles-motion');
    document.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse' || !e.target.closest) return;
      const tile = e.target.closest('.pw-stat');
      if (!tile || (e.relatedTarget && tile.contains(e.relatedTarget))) return;
      tile.getAnimations({ subtree: true }).forEach(a => { if (a.animationName) a.currentTime = 0; });
    });
  }

  // category name → icon name (a key of PH below — Phosphor). First match wins.
  const ICON_RULES = [
    [/phrase/i, 'chat-circle-dots'],
    [/verb/i, 'person-simple-run'],
    [/adjective/i, 'palette'],
    [/anatomy|health|medicine|body/i, 'stethoscope'],
    [/animal/i, 'paw-print'],
    [/food|drink|fruit|vegetable/i, 'orange'],
    [/family|people|relationship|profession/i, 'users'],
    [/number/i, 'list-numbers'],
    [/time|calendar|season|measurement/i, 'clock'],
    [/weather|nature|geography|agriculture/i, 'cloud-sun'],
    [/city|transport|place|direction|location/i, 'buildings'],
    [/clothing|footwear/i, 't-shirt'],
    [/home|furniture|household|decor/i, 'house'],
    [/tech|gadget|\bit\b|analytics|business|economy|money/i, 'laptop'],
    [/tool|material|mineral|stationery|object/i, 'wrench'],
    [/space|science/i, 'rocket'],
    [/society|government/i, 'bank'],
    [/culture|entertainment/i, 'mask-happy'],
    [/abstract|feeling|concept/i, 'lightbulb'],
    [/basic/i, 'book'],
    [/world/i, 'globe-hemisphere-west'],
  ];
  const FALLBACK_ICONS = ['books', 'sparkle', 'text-aa', 'folders'];
  const ACCENT_PALETTE = ['#2dd4bf', '#8b7af2', '#5b9df0', '#f472b6', '#fbbf24', '#34d399', '#f97316', '#60a5fa', '#c084fc', '#f87171'];

  function hashStr(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }
  // → the NAME of the icon; draw it with bigIcon(categoryIcon(cat))
  function categoryIcon(cat) {
    for (const [re, icon] of ICON_RULES) if (re.test(cat)) return icon;
    return FALLBACK_ICONS[hashStr(cat) % FALLBACK_ICONS.length];
  }
  function categoryColor(cat) {
    return ACCENT_PALETTE[hashStr(cat) % ACCENT_PALETTE.length];
  }

  // ===== LOAD DATA =====
  // The phrasebook (v134) is requested at the same moment as the words, but nothing waits
  // for it: the page and the translator start as soon as words.json is here, and when the
  // phrases arrive an open query is translated again (onPhrases). If the file is missing or
  // broken there are simply no phrases — the dictionary works as before.
  // NEXT_MESSAGE_13 §3: the data loads only where it is used — phrases only with a translator; the words
  // nowhere on Top / privacy / 404 (init() runs at once there); words.json is kept in localStorage under the
  // page's ?v= so a repeat visit starts without the network (the fresh copy is saved for the next visit)
  const HAS_TR = !!document.getElementById('translatorInput');
  const NO_WORDS = /\bpage-(leaderboard|privacy|404)\b/.test(document.body.className);
  const DATA_V = ((document.querySelector('link[href*="ui.css"]') || {}).href || '').split('v=')[1] || '0';
  const WORDS_KEY = 'qaraqalpaq_words';
  function wordsFromCache() {
    try { const c = JSON.parse(localStorage.getItem(WORDS_KEY) || 'null'); return c && c.v === DATA_V && Array.isArray(c.words) ? c.words : null; } catch (e) { return null; }
  }
  function wordsToCache(text) {
    try { const old = localStorage.getItem(WORDS_KEY); const next = `{"v":${JSON.stringify(DATA_V)},"words":${text}}`; if (old !== next) localStorage.setItem(WORDS_KEY, next); } catch (e) {}   // full storage: just no cache
  }
  function wordsFetch() {
    return fetch('/public/data/words.json').then(r => { if (!r.ok) throw new Error('words.json ' + r.status); return r.text(); })
      .then(text => { const data = JSON.parse(text); wordsToCache(text); return data; });
  }
  const idle = f => (window.requestIdleCallback || (g => setTimeout(g, 1)))(f, { timeout: 1000 });
  // the page's own files come after this one: nothing below starts before every deferred script has run
  const domReady = new Promise(done => document.addEventListener('DOMContentLoaded', done, { once: true }));
  const phrasesReady = !HAS_TR ? Promise.resolve() : domReady.then(() => fetch('/public/data/phrases.json', { priority: 'low' }))
    .then(r => (r.ok ? r.json() : []))
    .then(list => { PHRASES = Array.isArray(list) ? list.filter(p => p && p.kk && p.ru && p.en) : []; })
    .catch(() => { PHRASES = []; })
    .then(() => { PHRASE_INDEX = null; if (onPhrases) onPhrases(); });
  const cachedWords = NO_WORDS ? null : wordsFromCache();
  if (cachedWords) setTimeout(() => wordsFetch().catch(() => {}), 4000);   // refresh the cache quietly for the next visit
  (NO_WORDS ? Promise.resolve([]) : cachedWords ? Promise.resolve(cachedWords) : wordsFetch())   // from the root: 404.html can be shown at any depth (v132)
    .then(data => domReady.then(() => data))
    .then(data => {
      WORDS = data;
      CATEGORIES = Array.from(new Set(WORDS.map(w => w.category))).sort();
      if (!NO_WORDS) WORD_IDS = new Set(WORDS.map(wordId));   // learned words that were deleted do not count (v132)
      init();
      // the sentence engine (v135, 108 KB) comes when the page has loaded and the browser is idle, or as soon as
      // the translator gets the focus (initTranslator). Dictionary: only on that focus or a first sentence, its own search does not use it
      if (HAS_TR && !/\bpage-dictionary\b/.test(document.body.className)) { if (document.readyState === 'complete') idle(loadSentenceEngine); else addEventListener('load', () => idle(loadSentenceEngine), { once: true }); }
    })
    .catch(err => {
      console.error('Failed to load dictionary data', err);
      const grid = $('#wordGrid'), st = $('#emptyState');
      if (grid && st && st.classList.contains('dc-state')) {   // the redesigned dictionary: a card with "Try again"
        grid.removeAttribute('aria-busy'); grid.innerHTML = '';
        st.hidden = false;
        st.innerHTML = `<h2 class="dc-state-h">${escapeHtml(t('dc.failH'))}</h2><p class="dc-state-p">${escapeHtml(t('data.failed'))}</p><div class="dc-state-act"><button type="button" class="ui-btn ui-btn--primary fx-press" id="dcRetry">${icon('rotate-clockwise')} ${escapeHtml(t('dc.retry'))}</button></div>`;
        $('#dcRetry').addEventListener('click', () => location.reload());
      } else if ($('#fcEnd')) {   // the redesigned flashcards: the same card in place of the play area
        const end = $('#fcEnd');
        $('#fcPlay').hidden = true; end.hidden = false;
        end.innerHTML = `<h2 class="fc-end-h">${escapeHtml(t('dc.failH'))}</h2><p class="fc-end-p">${escapeHtml(t('data.failed'))}</p><div class="fc-end-act"><button type="button" class="ui-btn ui-btn--primary fx-press" id="dcRetry">${icon('rotate-clockwise')} ${escapeHtml(t('dc.retry'))}</button></div>`;
        $('#dcRetry').addEventListener('click', () => location.reload());
      } else if (grid) grid.innerHTML = `<p style="text-align:center;color:#8A93A0;">${escapeHtml(t('data.failed'))}</p>`;
    });

  function init() {
    setupNavActive();
    setupTabBar();
    if ($('#translatorInput')) initTranslator(); // dictionary page AND home page
    if ($('#homeWotd')) initHome();              // the redesigned home page (2026-12-01)
    if ($('#wordGrid')) initDictionaryPage();
    if ($('#flashcard')) initFlashcardsPage();
    if ($('#quizIntro')) initQuizPage();
    if ($('#lbPage')) initLeaderboardPage();
    if ($('#duelPage')) initDuelPage();
    if ($('#pfPage')) initProfilePage();
    if ($('#sozleBoard')) initSozle();
    initWordRequest();
    initFeedbackWidget();
    initRating();
    // dictionary.html?q=word ("Find in dictionary" pressed on another page): the grid has searched for it
    // (initDictionaryPage), here it comes into view. Last on purpose — everything above the grid has its final
    // height by now, so the scroll lands on the search field.
    if (state.search && navNew()) $('.search-wrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
    setupReveal();
    appReady = true;
  }

  // ===== REVEAL ON SCROLL =====
  // Blocks below the first screen rise in once as they scroll into view (IntersectionObserver,
  // no scroll handler). They are hidden ONLY from here on — data-reveal on each block and
  // html.reveal-on, set by this function: if app.js fails to load or stops before this point,
  // nothing is ever hidden (Musa's condition). Blocks already on screen are left alone.
  const REVEAL_SEL = '.fx-rv, .section-head';
  function setupReveal() {
    if (!MOTION_OK || !('IntersectionObserver' in window)) return;
    const fold = innerHeight * 0.92;
    const els = $$(REVEAL_SEL).filter(el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top > fold; });
    if (!els.length) return;
    const io = new IntersectionObserver(entries => {
      // blocks that come in together follow one another by 40 ms (at most 3 steps)
      entries.filter(e => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
        .forEach((e, i) => {
          io.unobserve(e.target);
          e.target.style.setProperty('--d', Math.min(i, 3) * 40 + 'ms');
          e.target.classList.add('is-in');
        });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    els.forEach(el => { el.setAttribute('data-reveal', ''); io.observe(el); });
    document.documentElement.classList.add('reveal-on');
  }

  // The five letter tiles of the home Sózle banner turn over once, the first time the
  // banner is fully on screen — the game's own reveal, in small

  // ===== NAV =====
  function setupNavActive() {
    const file = location.pathname.split('/').pop() || 'index.html';
    const page = file.replace('.html', '') || 'index';
    $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === page));
  }

  // ===== TAB BAR (phones, NEXT_MESSAGE_18 §1) =====
  // The bar is static markup in every page (no flash on a page change) and CSS alone hides it during a quiz
  // round, a Sózle game and a duel. Here: the "Learn" sheet, and stepping aside for the on-screen keyboard.
  // The streak number = renderStreakBadge, "Me" for a guest = initAccounts.
  function setupTabBar() {
    const bar = $('#tabBar'), btn = $('#tbLearn');
    if (!bar) return;
    const root = document.documentElement;
    const isOpen = () => root.classList.contains('tb-open');
    const set = open => { root.classList.toggle('tb-open', open); btn.setAttribute('aria-expanded', String(open)); };
    const veil = document.createElement('div');
    veil.className = 'tb-veil';
    bar.before(veil);
    btn.addEventListener('click', () => set(!isOpen()));
    document.addEventListener('click', e => { if (isOpen() && !bar.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { set(false); btn.focus(); } });
    window.addEventListener('pageshow', e => { if (e.persisted) set(false); });   // Back to a page left through the sheet
    // the keyboard is open = a field has focus and the visible height fell by a quarter (the height alone also
    // changes with the browser's own bars, the focus alone stays after Android's Back closes the keyboard)
    const vv = window.visualViewport;
    if (!vv) return;
    let w = 0, h = 0;
    const kb = () => {
      const now = vv.height * vv.scale, a = document.activeElement;
      if (innerWidth !== w) { w = innerWidth; h = 0; }   // the phone was turned
      h = Math.max(h, now);
      root.classList.toggle('kb-open', now < h * 0.75 && !!a && a.matches('input, textarea'));
    };
    kb();
    vv.addEventListener('resize', kb);
    document.addEventListener('focusin', kb);
    document.addEventListener('focusout', () => setTimeout(kb, 0));
  }

  // Fold text into a diacritics-insensitive, punctuation-free key so that
  // "salemetsiz" finds "Sálemetsiz be!" and "привет" finds "Привет!".
  function foldKey(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/ı/g, 'i')                           // dotless ı has no combining mark
      .normalize('NFD').replace(/[̀-ͯ]/g, '')  // á ǵ ń ó ú → a g n o u
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')                 // strip punctuation
      .replace(/\s+/g, ' ')
      .trim();
  }

  // "Excuse me / Sorry" and "Hello! (polite)" should match "sorry" and "hello".
  function textVariants(s) {
    const base = String(s || '');
    const noParen = base.replace(/\([^)]*\)/g, ' ');
    const out = new Set();
    [base, noParen, ...noParen.split(/[\/,;]/)].forEach(p => {
      const k = foldKey(p);
      if (k) out.add(k);
    });
    return [...out];
  }
  // a loanword answers itself ("Supermarket" = "Supermarket", "Tekst" ~ "Text", "Gazeta" = "Газета"): never asked as a
  // question, still fine as a wrong option. The same rule for duels: qq_giveaway() in 04c_duel_loanwords.sql
  const RU_LATIN = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya' };
  const ruLatin = s => String(s || '').toLowerCase().replace(/[а-яё]/g, c => RU_LATIN[c]);
  function near1(a, b) {   // equal, or one letter added, dropped or changed
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  }
  // Per answer language (advisor, 12 Dec): "Avtobus" gives itself away only when the answers are in Russian
  // ("Автобус"), not in English ("Bus"); 165 of the 214 were Russian-only giveaways. No lang = either.
  function isGiveaway(w, lang) {
    const k = foldKey(w.kk);
    const kx = k.replace(/ks/g, 'x');   // "Tekst" ~ "Text", "Taksi" = "Taxi"
    // one inside the other, the shorter at least 4 letters: "Fortepiano" / "Piano", "Tramvay" / "Tram" (English only)
    const inside = (a, b) => Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a));
    const en = () => textVariants(w.en).some(v => [k, kx].some(x => near1(x, v) || inside(x, v)));
    const ru = () => textVariants(w.ru).includes(k) || textVariants(ruLatin(w.ru)).includes(k);
    return lang === 'en' ? en() : lang === 'ru' ? ru() : en() || ru();
  }
const SOZLE_KEY = 'qaraqalpaq_sozle';
  const SOZLE_EPOCH = Date.UTC(2026, 6, 22); // puzzle #1 = 22 July 2026

  function sozleDayNum() {
    const now = new Date();
    const local = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.floor((local - SOZLE_EPOCH) / 86400000) + 1;
  }

  function sozleDefaultStats() {
    // lastGame = today's finished game; current = today's game still in progress
    return { played: 0, won: 0, streak: 0, maxStreak: 0, lastWonNum: 0, lastPlayedNum: 0, dist: [0, 0, 0, 0, 0, 0], lastGame: null, current: null };
  }
  function loadSozleStats() {
    try { return Object.assign(sozleDefaultStats(), JSON.parse(localStorage.getItem(SOZLE_KEY) || '{}')); }
    catch (e) { return sozleDefaultStats(); }
  }
  function saveSozleStatsRaw(s) { try { localStorage.setItem(SOZLE_KEY, JSON.stringify(s)); } catch (e) {} }

  // topic colours: the six home topics keep their jewel; every other topic takes the next jewel in
  // the (English, stable) category order, so neighbours differ
  const JEWELS = ['carnelian', 'amber', 'coral', 'lapis', 'turquoise', 'jade'];
  function catJewel(cat) {
    const h = HOME_CATS.find(c => c[0] === cat);
    return h ? h[1] : JEWELS[Math.max(0, CATEGORIES.indexOf(cat)) % JEWELS.length];
  }

  // the meaning side follows the quiz's "Answers in" choice (else the interface language)
  function dcMeanings(w) {
    const lang = quizLangPicked() || LANG;
    return lang === 'ru' ? [[w.ru, 'ru'], [w.en, 'en']] : [[w.en, 'en'], [w.ru, 'ru']];
  }
function buildSelectOptions(select, allLast) {   // allLast: flashcards ("All words" last: 1,308 cards is not a learning step)
    const keep = select.value;
    select.innerHTML = (allLast ? [...catsByLabel(), 'All Categories'] : ['All Categories', ...catsByLabel()])
      .map(cat => `<option value="${escapeAttr(cat === 'All Categories' ? 'All' : cat)}">${escapeHtml(cat === 'All Categories' ? t(allLast ? 'fc.allWords' : 'cats.all') : catLabel(cat))}</option>`)
      .join('');
    if (keep) select.value = keep;
  }

  // flashcards.html?cat=<category key> (home "Continue learning", the topic cards, today's plan):
  // opens that topic at its first word not learned yet
  const urlCat = () => { try { const c = new URLSearchParams(location.search).get('cat'); return c && CATEGORIES.includes(c) ? c : null; } catch (e) { return null; } };

  const navNew = () => { const n = performance.getEntriesByType('navigation')[0]; return !n || n.type === 'navigate'; };   // a link was followed (not a reload, not Back)
  const flashHref = (cat, kk) => `flashcards.html?cat=${encodeURIComponent(cat)}` + (kk ? `&w=${encodeURIComponent(kk)}` : '');
  const dictHref = w => `dictionary.html?q=${encodeURIComponent(w.kk)}&w=${encodeURIComponent(wordId(w))}`;   // this very entry first

  // the address (o) and history.state (st) keep what is on screen: a reload and Back return to it. Typed text goes to st
  function urlSet(o, st) {
    const u = new URL(location.href);
    Object.entries(o).forEach(([k, v]) => { if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); });
    try { history.replaceState({ ...history.state, ...st }, '', u); } catch (e) {}   // Safari allows 100 per 30 s
  }

  // EXAMPLES (public/data/examples.json, by word id): a sentence + a short note for the everyday words (DC_FIRST).
  // ok: true = Musa has confirmed the Karakalpak. The others are drafts: seen on localhost only, never on the live site
  const EX_DRAFTS = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  let EXAMPLES = {};
  const loadExamples = () => fetch('/public/data/examples.json', { priority: 'low' }).then(r => (r.ok ? r.json() : {})).then(x => { EXAMPLES = x; }).catch(() => {});   // no file: just no examples
  function exampleHtml(id) {
    const x = EXAMPLES[id], ru = LANG === 'ru';
    if (!x || !(x.ok || EX_DRAFTS)) return '';
    return `<span class="ui-ex"><span class="sr-only">${escapeHtml(t('ex.h'))} </span><span class="ui-ex-kk" lang="kaa">${klHtml(x.kk)}</span><span class="ui-ex-tr">${escapeHtml(ru ? x.ru : x.en)}</span>
      <span class="ui-ex-note">${x.ok ? '' : `<b>${escapeHtml(t('ex.draft'))}</b> `}${escapeHtml(ru ? x.noteRu : x.noteEn)}</span></span>`;
  }

  // The language of the ANSWERS (not of the interface). Musa, 2026-10-09: with the Russian
  // interface the answers are Russian too, unless the person picked English (or Russian)
  // themselves — that pick is remembered (qaraqalpaq_quiz_lang) and always wins.
  const QUIZ_LANG_KEY = 'qaraqalpaq_quiz_lang';
  function quizLangPicked() { try { const v = localStorage.getItem(QUIZ_LANG_KEY); return v === 'en' || v === 'ru' ? v : null; } catch (e) { return null; } }
const LB_SAMPLE = (() => { try { return new URLSearchParams(location.search).has('lb'); } catch (e) { return false; } })();
  const LB_LIMIT = 50, LB_PAGE = 20;
  const lb = { tab: 'rating', status: 'loading', data: null, shown: LB_PAGE, entered: false, tick: 0 };
  const lbHat = () => { try { return new URLSearchParams(location.search).get('lbhat') !== '0'; } catch (e) { return true; } };

  // 25 made-up learners (names they might pick), MY row at #14 — clearly labelled as sample data
  const LB_PEOPLE = [
    // name, rating, answers, streak, week points, rating change this week
    ['Azamat', 1748, 1840, 120, 96, 31], ['Aruzhan', 1730, 1212, 47, 132, 46], ['Dilnoza K.', 1672, 960, 12, 88, 18],
    ['nukus_dev', 1655, 702, 3, 41, -12], ['Gulnara', 1655, 655, 0, 0, 0], ['Jasur', 1598, 540, 1, 57, 9],
    ['Áliya', 1561, 498, 12, 104, 37], ['Madina', 1540, 430, 47, 73, 22], ['Nurlan B.', 1502, 401, 0, 12, -8],
    ['qyzyl_qum', 1477, 388, 3, 66, 14], ['Kamila', 1450, 350, 12, 29, -3], ['Ǵayrat', 1431, 312, 1, 118, 52],
    ['Bakhtiyar', 1398, 290, 0, 8, -15], [null, 1371, 233, 7, 64, 21], ['Zarina', 1356, 214, 12, 47, 6],
    ['aral_wind', 1340, 198, 1, 91, 28], ['Rustam', 1302, 176, 0, 0, 0], ['Ómirbek', 1288, 9, 3, 9, 88],
    ['Aygul', 1251, 141, 47, 35, -4], ['Timur_07', 1212, 14, 1, 14, 61], ['Daniyar', 1190, 118, 0, 22, -19],
    ['ulpan', 1163, 97, 12, 51, 11], ['Sardor', 1120, 6, 0, 6, 74], ['Shakhzoda', 1094, 82, 3, 18, -6],
    ['Mira', 1032, 61, 1, 27, 5],
  ];
  function lbMyName() { return accName() || t('lb.you'); }
  function lbSample(variant) {
    const meName = lbMyName();
    let people = LB_PEOPLE.map(([name, rating, answers, streak, points, change]) => ({
      id: name ? 'u_' + name : 'u_me', username: name || meName, rating, rated_count: answers, provisional: answers < 20,
      streak, points, week_change: change, is_me: !name,
    }));
    if (variant === 'guest') people = people.filter(p => !p.is_me);
    if (variant === 'empty') people = [];
    if (variant === 'few') people = people.slice(0, 2);
    if (variant === 'me-out') {
      people = people.filter(p => !p.is_me);
      people.push({ id: 'u_me', username: meName, rating: 942, rated_count: 31, provisional: false, streak: 7, points: 6, week_change: -9, is_me: true, outPlace: 61, outWeek: 44 });
    }
    const rank = (list, key) => list.map(p => ({ ...p, place: p.outPlace && key === 'rating' ? p.outPlace : p.outWeek && key === 'points' ? p.outWeek : 1 + list.filter(q => !q.outPlace && q[key] > p[key]).length }))
      .sort((a, b) => a.place - b.place || a.username.localeCompare(b.username));
    const rating = rank(people, 'rating'), week = rank(people.filter(p => p.points > 0 || p.is_me), 'points');
    const me = people.find(p => p.is_me);
    const myRank = me ? {
      place: rating.find(p => p.is_me).place, players: variant === 'me-out' ? 85 : rating.length, rating: me.rating, rated_count: me.rated_count, provisional: me.provisional, accuracy: 71,
      week_place: (week.find(p => p.is_me) || {}).place || null, week_points: me.points, week_players: variant === 'me-out' ? 52 : week.length,
    } : null;
    return { rating, week, myRank };
  }

  const lbKey = () => lb.tab === 'week' ? 'points' : 'rating';

  // the player just above me (the one to pass) and just below me, in the current tab's order
  function lbNeighbours(rows, me) {
    if (!me) return {};
    const k = lbKey(), above = rows.filter(r => !r.is_me && r[k] > me[k]).sort((a, b) => a[k] - b[k])[0] || null;
    const below = rows.filter(r => !r.is_me && r[k] <= me[k]).sort((a, b) => b[k] - a[k])[0] || null;
    return { above, below, k };
  }
  function lbBarFrac(rows, me) {
    const { above, below, k } = lbNeighbours(rows, me);
    if (!above) return 1;
    const lo = below ? below[k] : Math.max(0, me[k] - (above[k] - me[k]));
    return Math.max(0.04, Math.min(1, (me[k] - lo) / Math.max(1, above[k] - lo))).toFixed(3);
  }
  const DUEL_NICK = 'qaraqalpaq_duel_nick', DUEL_HIST = 'qaraqalpaq_duels', DUEL_BOT = 'qaraqalpaq_duel_bot', DUEL_REVIEW = 'qaraqalpaq_duel_review';
  // THE ADAPTIVE BOT (NEXT_MESSAGE_10): level 1–5 (starts at 2), +1 after a win, −1 after a loss by 3+.
  // [answers after (ms) from, to, accuracy]; harder (longer) words: slower and less accurate at every level.
  const DUEL_LEVELS = { 1: [5000, 9000, 0.55], 2: [3500, 7000, 0.65], 3: [2500, 5500, 0.75], 4: [2000, 4500, 0.8], 5: [1800, 4000, 0.88] };
  function duBot() { try { const b = JSON.parse(localStorage.getItem(DUEL_BOT) || 'null'); if (b && DUEL_LEVELS[b.level]) return { level: b.level }; } catch (e) {} return { level: 2 }; }
  const duRes = h => (h.walk || h.my > h.their ? 'won' : h.my < h.their ? 'lost' : 'draw');   // walk = they left: mine whatever the score
  function duRecord() {
    let all = []; try { all = JSON.parse(localStorage.getItem(DUEL_HIST) || '[]'); } catch (e) {}
    if (!Array.isArray(all)) all = [];
    all = all.filter(h => h && typeof h.opp === 'string' && Number.isFinite(h.my) && Number.isFinite(h.their));
    const r = { all, recent: all.slice(0, 5), games: all.length, won: 0, lost: 0, draw: 0, botGames: 0, botWins: 0 };
    all.forEach(h => {
      const res = duRes(h);
      r[res]++;
      if (h.bot) { r.botGames++; if (res === 'won') r.botWins++; }
    });
    return r;
  }

  // ===== WORD REQUESTS & CORRECTIONS (own Google Form, no backend) =====
  const WORDREQ = {
    action: 'https://docs.google.com/forms/d/e/1FAIpQLSeYM-zDv2jb9djAaMwqs7YMeqAOQ_71NeFMYM46kajxce9FUQ/formResponse',
    wordField: 'entry.1570439197',
    noteField: 'entry.355778381',
  };

  // the window (home + dictionary, NEXT_MESSAGE_17): built on the first press of a [data-req] link, the
  // translator's "Tell us" or the dictionary's "Request this word". A native <dialog>: Esc, the focus kept
  // inside and given back to the button are the browser's
  let reqDlg = null;
  function buildWordReq() {
    const d = document.createElement('dialog');
    d.className = 'rq'; d.id = 'wordReq';
    d.setAttribute('aria-labelledby', 'wordReqH');
    d.innerHTML = `<button type="button" class="auth-x rq-x" data-i18n-attr="aria-label:a11y.close">${icon('x')}</button>
      <h2 class="rq-h" id="wordReqH" data-i18n="req.title"></h2><p class="rq-p" data-i18n="req.text"></p>
      <form class="wordreq-form" id="wordReqForm" novalidate>
        <input type="text" id="wordReqWord" data-i18n-attr="placeholder:req.word; aria-label:a11y.reqWord" autocomplete="off">
        <textarea id="wordReqNote" rows="3" data-i18n-attr="placeholder:req.note; aria-label:a11y.reqNote"></textarea>
        <button type="submit" class="ui-btn ui-btn--primary fx-press"><span data-i18n="req.send"></span></button>
      </form>
      <p class="wordreq-msg" id="wordReqMsg" role="status" hidden></p>`;
    applyStrings(d);
    document.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.rq-x')) d.close(); });   // the backdrop counts as the dialog
    d.addEventListener('close', () => document.documentElement.classList.remove('auth-open'));
    const word = $('#wordReqWord', d), note = $('#wordReqNote', d), msg = $('#wordReqMsg', d);
    const say = (text, ok, tail) => { // tail: an icon after the text
      msg.hidden = false;
      msg.textContent = text;
      if (tail) msg.insertAdjacentHTML('beforeend', ' ' + tail);
      replay(msg, 'msg-in');
      msg.classList.toggle('is-ok', !!ok);
      msg.classList.toggle('is-warn', !ok);
    };
    $('form', d).addEventListener('submit', e => {
      e.preventDefault();
      const w = word.value.trim();
      if (!w) { say(t('req.empty'), false); word.focus(); return; }

      const body = new URLSearchParams();
      body.append(WORDREQ.wordField, w);
      const n = note.value.trim();
      if (n) body.append(WORDREQ.noteField, n);
      // Google Forms rejects CORS reads, so fire-and-forget: the POST still lands
      fetch(WORDREQ.action, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      }).catch(() => {});

      e.target.reset();
      say(t('req.thanks'), true, icon('heart', 'ico-love'));
    });
    return d;
  }
  function openWordReq(q) {
    reqDlg = reqDlg || buildWordReq();
    $('#wordReqWord').value = q || '';
    $('#wordReqMsg').hidden = true;
    document.documentElement.classList.add('auth-open');
    reqDlg.showModal();
    $(q ? '#wordReqNote' : '#wordReqWord').focus();
  }
  function initWordRequest() {
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-req], .tr-report');   // .tr-report = "Missing a word? Tell us" inside the translator
      if (b) openWordReq(b.dataset.q);
    });
  }

  // ===== FEEDBACK WIDGET (submits to Google Form, no backend needed) =====
  const FEEDBACK = {
    action: 'https://docs.google.com/forms/d/e/1FAIpQLSerHvwfsAVGPyPhC8fC5JLWscpDIeo-Ub-wsbLGD7sN2eMyVw/formResponse',
    ratingField: 'entry.1122276316',
    commentField: 'entry.2033114747',
    showAfterSeconds: 120, // cumulative time on site before the card appears
    afterGameMs: 15000,    // on the Sózle page: pause between the end of a game and the card
    storageKey: 'qaraqalpaq_feedback',
  };
  // ONE TAP = ONE RATING SENT (NEXT_MESSAGE_15 §7), on the home card and in the pop-up alike; fb.rating remembers
  // it. A changed rating and a later comment are new form answers, marked in the comment field
  // ("[changed from 4]", "[comment]") so the summary can count one rating per person.
  const fbRead = () => { try { return JSON.parse(localStorage.getItem(FEEDBACK.storageKey)) || {}; } catch (e) { return {}; } };
  const fbWrite = fb => { try { localStorage.setItem(FEEDBACK.storageKey, JSON.stringify(fb)); } catch (e) {} };
  function fbPost(rating, comment) {
    const body = new URLSearchParams();
    body.append(FEEDBACK.ratingField, String(rating));
    if (comment) body.append(FEEDBACK.commentField, comment);
    fetch(FEEDBACK.action, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() }).catch(() => {});
  }
  function fbRate(n) {
    const fb = fbRead(), was = fb.rating;
    if (was === n) return;
    fbPost(n, was ? `[changed from ${was}]` : fb.done ? '[rated again]' : '');
    fb.done = true; fb.rating = n;
    fbWrite(fb);
  }
  function fbComment(text) {
    const fb = fbRead();
    if (text.trim() && fb.rating) fbPost(fb.rating, '[comment] ' + text.trim());
  }
  const fbStarsHtml = on => `<div class="feedback-stars" role="group" aria-label="${escapeAttr(t('a11y.rating'))}">${[1, 2, 3, 4, 5].map(n =>
    `<button type="button" class="feedback-star${n <= on ? ' is-on' : ''}" data-rate="${n}" aria-pressed="${n === on}" aria-label="${escapeAttr(t('fb.star', { n, stars: plural(n, 'fb.stars') }))}">${icon('star')}</button>`).join('')}</div>`;
  const fbCommentHtml = () => `<div class="feedback-extra"><textarea class="feedback-comment" rows="2" placeholder="${escapeAttr(t('fb.placeholder'))}" aria-label="${escapeAttr(t('a11y.fbComment'))}"></textarea><button type="button" class="feedback-send" data-fb-send>${escapeHtml(t('fb.send'))}</button></div>`;

  // ===== THE SITE'S RATING ON THE HOME PAGE (v133) =====
  // The advisor publishes a summary of the feedback form's answers as CSV — ONE line,
  // "average,count" (e.g. 4.8,12; a header line above it and "4,8" in quotes are fine too) —
  // and sends its address: put it here. Until then RATING_CSV = null.
  // Shown: "★ 4.8" and "12 ratings" (RU: оценка / оценки / оценок). With no address, count 0,
  // a network error (also a blocked cross-site read), 5 s without an answer or anything that is
  // not two numbers: the star and "Rate the site", which opens the feedback card. Never "0/5".
  const RATING_CSV = null;
  let RATING = null;   // { avg, count } once loaded
  function parseRatingCsv(text) {
    const lines = String(text || '').split(/\r?\n/).filter(l => l.trim());
    for (let i = lines.length - 1; i >= 0; i--) {          // the last line that is two numbers
      const cells = []; let cur = '', quoted = false;
      for (const ch of lines[i]) {
        if (ch === '"') quoted = !quoted;
        else if (!quoted && (ch === ',' || ch === ';' || ch === '\t')) { cells.push(cur); cur = ''; }
        else cur += ch;
      }
      cells.push(cur);
      const avg = parseFloat(String(cells[0]).trim().replace(',', '.')), count = Number(String(cells[1]).trim());
      if (cells.length >= 2 && avg >= 1 && avg <= 5 && Number.isInteger(count) && count >= 0) return { avg, count };
    }
    return null;
  }
  function renderRating() {
    const box = $('#proofRating');
    if (!box) return;
    box.classList.remove('is-loading');
    const has = RATING && RATING.count > 0;
    box.classList.toggle('has-rating', !!has);
    $('#proofRatingNum').textContent = has ? RATING.avg.toFixed(1) : '';
    if (has) { $('#proofRatingLabel').innerHTML = escapeHtml(t('proof.ratingCount', { n: fmtNum(RATING.count), ratings: plural(RATING.count, 'proof.ratings') })); return; }
    // no public number yet: the 5 stars right here, one tap sends (§7)
    const mine = fbRead().rating || 0, st = homeRate.state;
    const line = st === 'sent' ? escapeHtml(t('fb.raxmet'))
      : st === 'rated' ? `${escapeHtml(t('fb.raxmet'))} · <button type="button" class="ui-link" data-fb-comment>${escapeHtml(t('fb.addComment'))}</button>`
      : mine ? `${escapeHtml(t('fb.youRated', { n: fmtNum(mine) }))} · <button type="button" class="ui-link" data-fb-change>${escapeHtml(t('fb.change'))}</button>`
      : escapeHtml(t('proof.rate'));
    $('#proofRatingLabel').innerHTML = `${fbStarsHtml(mine)}<span class="h-rate-t" aria-live="polite">${line}</span>${st === 'comment' ? fbCommentHtml() : ''}`;
  }
  const homeRate = { state: '' };   // '' | 'rated' (just now) | 'comment' (box open) | 'sent'
  function initRating() {
    const box = $('#proofRating');
    if (!box) return;
    box.addEventListener('click', e => {
      const star = e.target.closest('[data-rate]');
      if (star) { fbRate(+star.dataset.rate); homeRate.state = 'rated'; renderRating(); const b = $(`#proofRatingLabel [data-rate="${star.dataset.rate}"]`); if (b) b.focus(); return; }
      if (e.target.closest('[data-fb-change]')) { const b = $('#proofRatingLabel [data-rate]'); if (b) b.focus(); return; }
      if (e.target.closest('[data-fb-comment]')) { homeRate.state = 'comment'; renderRating(); $('#proofRatingLabel .feedback-comment').focus(); return; }
      if (e.target.closest('[data-fb-send]')) { fbComment($('#proofRatingLabel .feedback-comment').value); homeRate.state = 'sent'; renderRating(); }
    });
    LANG_REDRAW.push(renderRating);
    if (!RATING_CSV) { renderRating(); return; }
    box.classList.add('is-loading');   // the star only, until the answer (no "Rate the site" flashing first)
    const ctrl = 'AbortController' in window ? new AbortController() : null;
    const late = setTimeout(() => { if (ctrl) ctrl.abort(); }, 5000);
    fetch(RATING_CSV, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(r => (r.ok ? r.text() : Promise.reject(r.status)))
      .then(text => { RATING = parseRatingCsv(text); })
      .catch(() => { RATING = null; })
      .finally(() => { clearTimeout(late); renderRating(); });
  }

  let feedbackMoment = () => {};   // a finished activity: the rating card may come now (initFeedbackWidget)
  function initFeedbackWidget() {
    const save = fb => fbWrite(fb);
    let current = null;   // the card on screen, if any
    if (fbRead().done || fbRead().dismissed) return;   // the card never comes by itself again

    // WHEN it may come by itself (NEXT_MESSAGE_10): only right AFTER a finished activity — a quiz
    // round, a duel, a Sózle game (feedbackMoment() is called there) — once the learner has spent
    // FEEDBACK.showAfterSeconds on the site; never on the first visit to a page, never while the
    // tour note / the tour is on screen (one pop-up at a time: the tour goes first), never during a
    // duel countdown or round. Time is counted across visits, paused while the tab is hidden.
    // The stored state is read fresh each time: the home stars write to it too.
    const page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
    const fb0 = fbRead(), seenBefore = !!(fb0.pages && fb0.pages[page]);
    fb0.pages = Object.assign({}, fb0.pages, { [page]: 1 });
    save(fb0);
    const tick = 5;
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const fb = fbRead();
      if (fb.done || fb.dismissed || (current && current.isConnected)) { clearInterval(timer); return; }
      fb.seconds = (fb.seconds || 0) + tick;
      save(fb);
    }, tick * 1000);
    const busy = () => !!($('.tour-ask') || $('.nav.tour-on')
      || ($('#duelPage') && /^(countdown|round)$/.test($('#duelPage').dataset.screen || '')));
    const closed = () => { const fb = fbRead(); return fb.done || fb.dismissed; };
    feedbackMoment = (delay = 2200) => {
      if (closed() || !seenBefore || (fbRead().seconds || 0) < FEEDBACK.showAfterSeconds) return;
      setTimeout(() => {
        if (closed() || (current && current.isConnected) || busy()) return;
        showFeedbackCard();
      }, delay);
    };

    // the same one-tap stars as the home card: a tap sends; then "Raxmet!" and an optional comment
    function showFeedbackCard() {
      const card = document.createElement('div');
      current = card;
      card.className = 'feedback-card';
      let state = '', hideT = 0;
      const draw = () => {
        const mine = fbRead().rating || 0;
        card.innerHTML = `
        <button type="button" class="feedback-close" aria-label="${escapeAttr(t('a11y.close'))}">${icon('x')}</button>
        <p class="feedback-title">${state ? `${escapeHtml(t('fb.thanks'))} ${icon('heart', 'ico-love')}` : escapeHtml(t('fb.title'))}</p>
        <p class="feedback-sub" aria-live="polite">${state === 'rated' ? `<button type="button" class="ui-link" data-fb-comment>${escapeHtml(t('fb.addComment'))}</button>` : escapeHtml(t(state ? 'fb.thanksSub' : 'fb.sub'))}</p>
        ${state === 'sent' ? '' : fbStarsHtml(mine)}${state === 'comment' ? fbCommentHtml() : ''}`;
      };
      draw();
      document.body.appendChild(card);
      requestAnimationFrame(() => card.classList.add('is-visible'));
      LANG_REDRAW.push(() => { if (card.isConnected && state !== 'comment') draw(); });   // a language switch while it is up
      const hide = () => { clearTimeout(hideT); card.classList.remove('is-visible'); setTimeout(() => card.remove(), 400); };
      card.addEventListener('click', e => {
        const star = e.target.closest('[data-rate]');
        if (star) {
          fbRate(+star.dataset.rate); state = 'rated'; draw();
          const b = $(`[data-rate="${star.dataset.rate}"]`, card); if (b) b.focus();
          clearTimeout(hideT); hideT = setTimeout(hide, 5000);   // no comment wanted: it leaves by itself
          return;
        }
        if (e.target.closest('[data-fb-comment]')) { clearTimeout(hideT); state = 'comment'; draw(); $('.feedback-comment', card).focus(); return; }
        if (e.target.closest('[data-fb-send]')) { fbComment($('.feedback-comment', card).value); state = 'sent'; draw(); hideT = setTimeout(hide, 2000); return; }
        if (e.target.closest('.feedback-close')) {
          if (!state) { const fb = fbRead(); fb.dismissed = true; save(fb); }
          hide();
        }
      });
    }
  }

  // ===== USAGE STATS (v137, Part 3a) =====
  // Anonymous retention numbers in our own Supabase table (supabase/01_stats.sql): one row
  // per device per local day + counters (page views, quiz answers, Sózle games, learned
  // words). The device id is a random UUID in localStorage (qaraqalpaq_device) — not tied to
  // a person. Nothing about the visitor is sent: no IP or user agent is stored by our
  // function, no e-mail, no words they typed.
  // Plain fetch to the RPC endpoint — the supabase-js library is NEVER loaded for this
  // (guests on slow phones download nothing extra).
  // Sent ONLY from the live host (QQ_CONFIG.statsHost), never from localhost or a Vercel
  // preview, and not at all when the browser asks not to be tracked (GPC / Do Not Track).
  // Counters wait in localStorage (qaraqalpaq_usage) and go out in one batch: 4 s after the
  // last change, when the tab is hidden, and on the next load if a send failed.
  const QQ = window.QQ_CONFIG || {};
  const USAGE_KEY = 'qaraqalpaq_usage';
  const DEVICE_KEY = 'qaraqalpaq_device';
  const USAGE_PAGE = document.querySelector('.nf-main') ? '404'
    : ((location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index');
  const USAGE_ON = (() => {
    if (!QQ.supabaseUrl || !QQ.supabaseKey || location.hostname !== QQ.statsHost) return false;
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1') return false;
    try { localStorage.setItem(USAGE_KEY + '_t', '1'); localStorage.removeItem(USAGE_KEY + '_t'); } catch (e) { return false; }
    return true;
  })();
  function deviceId() {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!/^[0-9a-f-]{36}$/i.test(id || '')) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
          const r = (crypto.getRandomValues(new Uint8Array(1))[0] & 15);
          return (c === 'x' ? r : (r & 3) | 8).toString(16);
        });
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  }
  const usageLoad = () => { try { return JSON.parse(localStorage.getItem(USAGE_KEY)) || {}; } catch (e) { return {}; } };
  const usageSave = p => { try { localStorage.setItem(USAGE_KEY, JSON.stringify(p)); } catch (e) {} };
  let usageTimer = 0;
  // kind: 'view' | 'quiz' | 'sozle' | 'learned'
  function usageAdd(kind) {
    if (!USAGE_ON) return;
    const p = usageLoad();
    const day = todayStr();
    const e = p[day] || (p[day] = { page: USAGE_PAGE, view: 0, quiz: 0, sozle: 0, learned: 0 });
    e[kind] = (e[kind] || 0) + 1;
    usageSave(p);
    clearTimeout(usageTimer);
    usageTimer = setTimeout(() => usageFlush(false), 4000);
  }
  function usageFlush(leaving) {
    if (!USAGE_ON) return;
    clearTimeout(usageTimer);
    const p = usageLoad();
    const days = Object.keys(p);
    if (!days.length) return;
    usageSave({});   // taken out now; a failed send puts its day back
    const oldest = yesterdayStr();
    days.forEach(day => {
      if (day < oldest) return;   // the server would refuse it anyway
      const e = p[day];
      fetch(QQ.supabaseUrl + '/rest/v1/rpc/log_day', {
        method: 'POST',
        keepalive: !!leaving,
        // signed in (Part 3b): the row is linked to the account
        headers: Object.assign({ apikey: QQ.supabaseKey, 'Content-Type': 'application/json' },
          storedAccessToken() ? { Authorization: 'Bearer ' + storedAccessToken() } : {}),
        body: JSON.stringify({
          p_device_id: deviceId(), p_day: day, p_page: e.page, p_kind: e.view ? 'view' : 'batch',
          p_quiz: e.quiz || 0, p_sozle: e.sozle || 0, p_learned: e.learned || 0,
        }),
      }).then(r => { if (!r.ok) throw new Error(r.status); }).catch(() => {
        const q = usageLoad();
        const back = q[day] || (q[day] = { page: e.page, view: 0, quiz: 0, sozle: 0, learned: 0 });
        ['view', 'quiz', 'sozle', 'learned'].forEach(k => { back[k] = (back[k] || 0) + (e[k] || 0); });
        usageSave(q);
      });
    });
  }
  if (USAGE_ON) {
    usageAdd('view');
    document.addEventListener('visibilitychange', () => { if (document.hidden) usageFlush(true); });
    window.addEventListener('pagehide', () => usageFlush(true));
  }

  // The home page's social proof shows REAL numbers once more than 50 devices have
  // practised (public_stats(), aggregates only). Until then "Just launched…" stays.
  // Read on any host (it changes nothing), cached for 6 hours.
  const PUBSTATS_KEY = 'qaraqalpaq_pubstats';
  const PROOF_MIN = 50;
  function initRealProof() {
    const cap = $('.avatar-caption');
    if (!cap || !QQ.supabaseUrl) return;
    let stats = null;
    const draw = () => {
      if (!stats || !(stats.learners > PROOF_MIN)) return;
      cap.hidden = false;
      cap.innerHTML = tHtml('proof.real', {
        n: `<strong>${fmtNum(stats.learners)}</strong>`,
        people: escapeHtml(plural(stats.learners, 'proof.people')),
        r: `<strong>${fmtNum(stats.returning)}</strong>`,
      });
    };
    try {
      const c = JSON.parse(localStorage.getItem(PUBSTATS_KEY));
      if (c && Date.now() - c.t < 6 * 3600e3) { stats = c.data; draw(); LANG_REDRAW.push(draw); return; }
    } catch (e) {}
    fetch(QQ.supabaseUrl + '/rest/v1/rpc/public_stats', {
      method: 'POST', headers: { apikey: QQ.supabaseKey, 'Content-Type': 'application/json' }, body: '{}',
    }).then(r => (r.ok ? r.json() : null)).then(data => {
      if (!data || typeof data.learners !== 'number') return;
      stats = data;
      try { localStorage.setItem(PUBSTATS_KEY, JSON.stringify({ t: Date.now(), data })); } catch (e) {}
      draw();
      LANG_REDRAW.push(draw);
    }).catch(() => {});
  }
  initRealProof();

  // ===== ACCOUNTS (v137, Part 3b) =====
  // Learning and games work without an account (a rating and a place in Top need one). "Sign in" (#authBtn, top right) opens the
  // sign-in / create-account window ONLY when pressed — nothing ever pops up by itself.
  // supabase-js is loaded lazily (exact version + SRI) and ONLY when: a session is already
  // stored, the person pressed "Sign in", or a page needs it (the leaderboard, Part 4).
  // Server side: supabase/02_accounts.sql (profiles, progress, RLS, RPCs).
  // PROGRESS SYNC: the cloud copy is the main one, localStorage stays a cache.
  //   - first sign-in on a device: local and cloud are MERGED (learned words united, the
  //     bigger streak with its date, Sózle stats by maximum) and saved to both;
  //   - every local change marks the copy dirty and is pushed 5 s later;
  //   - on a later load: a dirty local copy (changes made offline) is merged and pushed,
  //     otherwise the cloud copy replaces the local one (so un-marking a word sticks).
  const SB_LIB = {
    src: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
    integrity: 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV',
  };
  const SB_STORE = QQ.supabaseUrl ? 'sb-' + new URL(QQ.supabaseUrl).hostname.split('.')[0] + '-auth-token' : '';
  const PROFILE_CACHE = 'qaraqalpaq_profile';   // {username, rating, rated_count} — draws the avatar before the library arrives
  const SYNC_KEY = 'qaraqalpaq_sync';           // {uid, dirty, at}
  const USERNAME_RE = /^[A-Za-zÁáǴǵÍıŃńÓóÚúА-Яа-яЁё0-9_]{3,20}$/;
  // ?fakeauth=1, localhost only (NEXT_MESSAGE_15 / 17): replays a signed-in load: a stored session + cached profile,
  // sign-in resolved after 1.5 s. Its library client has its own empty storage, so a real session is never touched.
  // 2 = the cloud copy has one more learned word (tests PROGRESS_REDRAW)
  const FAKE_AUTH = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^[12]$/.test(new URLSearchParams(location.search).get('fakeauth') || '') ? new URLSearchParams(location.search).get('fakeauth') : '';
  const FAKE_MS = 1500;
  const hasStoredSession = () => { if (FAKE_AUTH) return true; try { return !!localStorage.getItem(SB_STORE); } catch (e) { return false; } };
  // the stored access token, for plain fetches (usage stats) — only while it is valid
  function storedAccessToken() {
    try {
      const s = JSON.parse(localStorage.getItem(SB_STORE));
      return s && s.access_token && s.expires_at * 1000 > Date.now() + 30e3 ? s.access_token : null;
    } catch (e) { return null; }
  }
  let sbClient = null, sbLoading = null;
  // a Supabase call that never hangs: it fails after ms (no endless spinner when the server is unreachable)
  function sbWithin(p, ms = 10000) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); }
  function loadSupabase() {
    if (sbClient) return Promise.resolve(sbClient);
    if (sbLoading) return sbLoading;
    sbLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SB_LIB.src; s.integrity = SB_LIB.integrity; s.crossOrigin = 'anonymous'; s.async = true;
      s.onload = () => {
        try {
          sbClient = window.supabase.createClient(QQ.supabaseUrl, QQ.supabaseKey, {
            auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: FAKE_AUTH ? 'sb-fakeauth' : SB_STORE },
          });
          resolve(sbClient);
        } catch (e) { reject(e); }
      };
      s.onerror = () => { sbLoading = null; s.remove(); reject(new Error('network')); };
      document.head.appendChild(s);
    });
    return sbLoading;
  }

  // known = sign-in is resolved (a guest: at once; a stored session: once the server answered). Pages that need
  // to know WHO is here wait for accountReady; until then they show the cached name (accName()), never "You".
  const ACCOUNT = { user: null, profile: null, known: false };
  let accountResolve; const accountReady = new Promise(r => { accountResolve = r; });
  const cachedProfile = () => FAKE_AUTH ? { username: 'Test_M' } : hasStoredSession() ? readJSON(PROFILE_CACHE, null) : null;
  const accName = () => ((ACCOUNT.profile || cachedProfile() || {}).username) || '';
  const accUid = () => (ACCOUNT.user ? ACCOUNT.user.id : '');
  const ACCOUNT_REDRAW = [];   // pages that show account data: run ONCE when sign-in resolves, then only on a real change
  // THE LETTER AVATAR (NEXT_MESSAGE_9): one helper for every place a person is shown (navbar,
  // leaderboard, profile, duel), so they look the same everywhere. A stable hash of the id picks
  // one of 6 muted disc tones (ui.css 5c); the letter is the Karakalpak capital (Í for ı) with the
  // usual .kl highlight. size = px (0 = from the CSS), cls = 'is-me' / 'is-first'.
  function avatarHTML(user, size, cls) {
    const name = (user && user.name) || '?', id = (user && user.id) || name;
    let h = 0;
    for (const c of id) h = (h * 31 + c.codePointAt(0)) >>> 0;
    const letter = name === '?' ? '?' : klHtml(upKaa(Array.from(name)[0]));
    const tone = cls && /(^|\s)is-me(\s|$)/.test(cls) ? 0 : h % 6;   // me = always the blue disc (blue = me in the duel)
    return `<span class="ui-av${cls ? ' ' + cls : ''}" data-tone="${tone}"${size ? ` style="--s:${size}px"` : ''} aria-hidden="true">${letter}</span>`;
  }
  const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  // ---- merging two copies of the progress ----
  const effStreak = liveStreak;   // rest days included (Part 3)
  function mergeProgress(a, b) {
    a = Object.assign(defaultProgress(), a || {}); b = Object.assign(defaultProgress(), b || {});
    const out = defaultProgress();
    out.learned = Object.assign({}, b.learned);
    for (const [id, e] of Object.entries(a.learned || {})) {
      const o = out.learned[id];
      out.learned[id] = o && o.at && e && e.at ? { at: Math.min(o.at, e.at) } : (o || e);
    }
    out.quizCorrect = Object.assign({}, b.quizCorrect);
    for (const [id, n] of Object.entries(a.quizCorrect || {})) out.quizCorrect[id] = Math.max(out.quizCorrect[id] || 0, n || 0);
    const ra = a.quizBestRound, rb = b.quizBestRound;
    out.quizBestRound = !ra ? rb : !rb ? ra : (ra.score >= rb.score ? ra : rb);
    // the bigger streak, together with its date (a streak that already ended counts as 0)
    const ea = effStreak(a), eb = effStreak(b);
    const win = ea > eb || (ea === eb && (a.lastPracticeDate || '') >= (b.lastPracticeDate || '')) ? a : b;
    out.streak = win.streak || 0; out.lastPracticeDate = win.lastPracticeDate || null;
    out.practiceDays = Array.from(new Set([...(a.practiceDays || []), ...(b.practiceDays || [])])).sort().slice(-PRACTICE_DAYS_MAX);
    // today's plan (Part 3): the goal this device picked (else the other's), mistakes by the
    // latest time, rest / perfect days united, the day log of the later day (same day: more rounds)
    out.goal = a.goal || b.goal || null;
    out.mistakes = Object.assign({}, b.mistakes);
    for (const [id, at] of Object.entries(a.mistakes || {})) out.mistakes[id] = Math.max(out.mistakes[id] || 0, at || 0);
    out.restDays = trimDays([...(a.restDays || []), ...(b.restDays || [])]);
    out.perfectDays = trimDays([...(a.perfectDays || []), ...(b.perfectDays || [])]);
    const la = a.dayLog, lb = b.dayLog;
    out.dayLog = !la ? lb : !lb ? la : la.d !== lb.d ? (la.d > lb.d ? la : lb) : { d: la.d, rounds: Math.max(la.rounds || 0, lb.rounds || 0), reviews: Math.max(la.reviews || 0, lb.reviews || 0) };
    return out;
  }
  function mergeSozle(a, b) {
    a = Object.assign(sozleDefaultStats(), a || {}); b = Object.assign(sozleDefaultStats(), b || {});
    const out = Object.assign({}, a);
    ['played', 'won', 'maxStreak', 'lastPlayedNum'].forEach(k => { out[k] = Math.max(a[k] || 0, b[k] || 0); });
    out.dist = (a.dist || []).map((n, i) => Math.max(n || 0, (b.dist || [])[i] || 0));
    const w = (a.lastWonNum || 0) >= (b.lastWonNum || 0) ? a : b;   // the current streak belongs to its last win
    out.lastWonNum = w.lastWonNum; out.streak = w.streak;
    out.lastGame = (a.lastPlayedNum || 0) >= (b.lastPlayedNum || 0) ? a.lastGame : b.lastGame;
    out.current = a.current;   // a game in progress stays on this device
    return out;
  }
  const localBundle = () => ({ progress: PROGRESS, sozle: loadSozleStats() });
  // key order does not matter when two copies are compared
  const canonJSON = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, k2) => { o[k2] = x[k2]; return o; }, {}) : x);
  const bundleSig = () => canonJSON({ p: PROGRESS, s: Object.assign({}, loadSozleStats(), { current: null }) });
  function applyBundle(d) {
    const was = bundleSig();
    const p = Object.assign(defaultProgress(), d.progress || {});
    Object.keys(PROGRESS).forEach(k => delete PROGRESS[k]);
    Object.assign(PROGRESS, p);
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(PROGRESS)); } catch (e) {}
    if (d.sozle) { const cur = loadSozleStats().current; saveSozleStatsRaw(Object.assign(sozleDefaultStats(), d.sozle, { current: cur })); }
    if (bundleSig() === was) return;   // the cloud had the same progress: nothing to redraw
    renderStreakBadge();
    PROGRESS_REDRAW.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
    if ($('#progressBarWrap')) renderProgressBar();
  }

  // ---- sync ----
  let syncTimer = 0, syncBusy = false;
  function cloudTouch() {   // called by saveProgress / saveSozleStats
    if (!ACCOUNT.user) {
      if (!hasStoredSession()) return;
      const st = readJSON(SYNC_KEY, {}); st.dirty = true; writeJSON(SYNC_KEY, st);   // signed in, library not here yet
      return;
    }
    const st = readJSON(SYNC_KEY, {}); st.dirty = true; st.uid = ACCOUNT.user.id; writeJSON(SYNC_KEY, st);
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushProgress, 5000);
  }
  async function pushProgress() {
    if (!ACCOUNT.user || !sbClient || syncBusy) return;
    syncBusy = true;
    try {
      const { data, error } = await sbClient.rpc('save_progress', { p_data: localBundle() });
      if (error) throw error;
      writeJSON(SYNC_KEY, { uid: ACCOUNT.user.id, dirty: false, at: data });
    } catch (e) { /* stays dirty; tried again on the next change or load */ }
    syncBusy = false;
  }
  async function pullProgress(firstOnThisDevice) {
    const { data, error } = await sbClient.rpc('get_progress');
    if (error) throw error;
    const cloud = data && data.data && Object.keys(data.data).length ? data.data : null;
    const st = readJSON(SYNC_KEY, {});
    const local = localBundle();
    if (!cloud) { await pushProgress(); return; }
    if (firstOnThisDevice || st.dirty || st.uid !== ACCOUNT.user.id) {
      const merged = { progress: mergeProgress(local.progress, cloud.progress), sozle: mergeSozle(local.sozle, cloud.sozle) };
      applyBundle(merged);
      await pushProgress();
    } else if (JSON.stringify(cloud.progress) !== JSON.stringify(local.progress) || JSON.stringify(Object.assign({}, cloud.sozle, { current: null })) !== JSON.stringify(Object.assign({}, local.sozle, { current: null }))) {
      applyBundle(cloud);
      writeJSON(SYNC_KEY, { uid: ACCOUNT.user.id, dirty: false, at: data.updated_at });
    }
  }
  async function loadProfile() {
    const { data, error } = await sbWithin(sbClient.rpc('my_profile'));
    if (error) throw error;
    if (data) { ACCOUNT.profile = data; writeJSON(PROFILE_CACHE, data); }
    renderAuthBtn();
  }
  async function onSignedIn(user, firstOnThisDevice) {
    ACCOUNT.user = user;
    try { await loadProfile(); } catch (e) {}
    accountKnown();
    try { await pullProgress(firstOnThisDevice); } catch (e) {}
    renderStreakPop();
  }
  function onSignedOut() {
    ACCOUNT.user = null; ACCOUNT.profile = null;
    try { localStorage.removeItem(PROFILE_CACHE); localStorage.removeItem(SYNC_KEY); } catch (e) {}
    accountKnown();
    renderStreakPop();
  }

  // ---- the button in the header ----
  let authKey = null;   // who the pages were last drawn for
  // the one place the pages hear about the account: once when sign-in goes from unknown to known, later
  // only when the person or the name really changes
  function accountKnown() {
    ACCOUNT.known = true;
    renderAuthBtn();
    accountResolve();
  }
  function renderAuthBtn() {
    const b = $('#authBtn');
    if (!b) return;
    const prof = ACCOUNT.profile || cachedProfile();
    if (prof && prof.username) {
      const letter = Array.from(prof.username)[0].toLocaleUpperCase(LANG === 'ru' ? 'ru' : 'en').replace('I', prof.username[0] === 'ı' ? 'Í' : 'I');
      b.className = 'auth-btn is-user is-ready';
      b.innerHTML = document.documentElement.classList.contains('ui') ? avatarHTML({ name: prof.username, id: 'u_' + prof.username }, 0, 'is-me') : `<span class="auth-ava" aria-hidden="true">${escapeHtml(letter)}</span>`;
      b.setAttribute('aria-label', t('a11y.profile', { name: prof.username }));
    } else {
      b.className = 'auth-btn is-ready';
      b.textContent = t('auth.signIn');
      b.removeAttribute('aria-label');
    }
    const key = accUid() + '|' + accName();
    if (!ACCOUNT.known || key === authKey) return;
    authKey = key;
    ACCOUNT_REDRAW.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  }

  // ---- the sign-in / create-account window ----
  let authModal = null, authLastFocus = null;
  function authError(e) {
    const m = String((e && (e.message || e.code)) || e || '').toLowerCase();
    if (/invalid login|invalid_credentials/.test(m)) return t('auth.err.invalid');
    if (/already registered|user_already_exists|already been registered/.test(m)) return t('auth.err.exists');
    if (/username_taken|database error saving new user/.test(m)) return t('auth.err.taken');
    if (/bad_name/.test(m)) return t('auth.err.nameFormat');
    if (/too_many_changes/.test(m)) return t('pf.nameMany');
    if (/rate|too many|over_email_send_rate/.test(m)) return t('auth.err.rate');
    if (/password/.test(m)) return t('auth.err.password');
    if (/email/.test(m) && /invalid|valid/.test(m)) return t('auth.err.email');
    if (/network|fetch|failed to fetch|load failed/.test(m)) return t('auth.err.network');
    return t('auth.err.generic');
  }
  // ---- a field's own error (the sign-in window, Profile → Change name): the text stands right under its field,
  // never at the bottom of the form: there a wrong name read as a wrong password (NEXT_MESSAGE_24) ----
  // markup: <input id="X"> + <small id="XHint"> (optional) + <p class="field-err">, siblings; '' = the field is fine
  function fieldError(input, text) {
    const p = input.parentNode.querySelector('.field-err');
    p.textContent = text;
    p.hidden = !text;
    if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  // what exactly is wrong with a name ('' = nothing). The rule itself is USERNAME_RE only
  function nameProblem(name) {
    name = name.trim();   // the outer spaces go when the field is left (nameSpaces)
    const bad = Array.from(name).find(c => !USERNAME_RE.test(c.repeat(3)));
    if (bad) return t('name.char', { c: bad });
    return USERNAME_RE.test(name) ? '' : t(name.length < 3 ? 'name.short' : 'name.long');
  }
  // spaces BETWEEN two characters become one "_" (the caret stays, the hint under the field says so); outer ones
  // never do (Android adds a space after a suggested word) and go with done = the field is left or sent.
  // nameRaw = the same text with our "_" still as spaces, so a "_" the person typed is never taken for ours
  function nameSpaces(input, done) {
    const now = input.value, old = input.nameShown || '', was = input.nameRaw || '', max = Math.min(now.length, old.length);
    let a = 0, z = 0;   // the unchanged start and end
    while (a < max && now[a] === old[a]) a++;
    while (z < max - a && now[now.length - 1 - z] === old[old.length - 1 - z]) z++;
    let raw = (was.slice(0, a) + now.slice(a, now.length - z) + was.slice(was.length - z)).replace(/(\S)\s+(?=\S)/g, '$1 ');
    if (done) raw = raw.trim();
    const shown = raw.replace(/(\S)\s(?=\S)/g, '$1_'), spaced = shown !== raw;
    input.nameRaw = raw; input.nameShown = shown;
    if (shown !== now) {
      const at = input.selectionStart - (now.length - shown.length);
      input.value = shown;
      if (!done) input.setSelectionRange(at, at);
    }
    if (spaced) $(`#${input.id}Hint`).textContent = t('name.spaces');
    return spaced;
  }
  function authProblem(input) {
    const v = input.value;
    if (input.name === 'username') return nameProblem(v);
    if (input.name === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : t('auth.err.email');
    return v.length < 8 ? t('auth.err.password') : '';
  }
  // while typing: an error shows only in a field that was left once (or after submit) and goes as soon as it is fixed
  function onAuthInput(e) {
    const f = e.target;
    if (f.name === 'username') nameSpaces(f);
    fieldError(f, f.dataset.left ? authProblem(f) : '');
  }
  function onAuthLeave(e) {
    const f = e.target;
    if (f.name === 'username') nameSpaces(f, true);
    // leaving for a button (submit, a tab, ×): an error now would move the button away from under the pointer
    if (f.tagName !== 'INPUT' || !f.value || (e.relatedTarget && e.relatedTarget.closest('button'))) return;
    f.dataset.left = '1';
    const text = authProblem(f);
    if (text) fieldError(f, text);   // never cleared here: "this name is taken" stays until the name changes
  }
  function buildAuthModal() {
    const wrap = document.createElement('div');
    wrap.className = 'auth-modal';
    wrap.id = 'authModal';
    wrap.hidden = true;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-auth-close]')) closeAuth(); });
    wrap.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); closeAuth(); }
      if (e.key === 'Tab') {   // keep the focus inside the window
        const f = $$('button:not([disabled]), input, a[href]', wrap).filter(el => el.offsetParent);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    wrap.addEventListener('submit', onAuthSubmit);
    wrap.addEventListener('input', onAuthInput);
    wrap.addEventListener('focusout', onAuthLeave);
    wrap.addEventListener('click', e => {
      const tab = e.target.closest('[data-auth-tab]');
      if (tab) drawAuth(tab.dataset.authTab);
    });
    return wrap;
  }
  function drawAuth(mode, msg) {
    authModal.dataset.mode = mode;
    const create = mode === 'create';
    // <label> outside the messages, so a screen reader hears the name, then the hint and the error as the description
    const field = (id, label, attrs, hint) => `<div class="auth-field"><label for="${id}"><span>${escapeHtml(label)}</span></label>
            <input id="${id}" ${attrs} required aria-describedby="${hint ? id + 'Hint ' : ''}${id}Err">
            ${hint ? `<small id="${id}Hint">${escapeHtml(hint)}</small>` : ''}<p class="field-err" id="${id}Err" role="alert" hidden></p></div>`;
    authModal.innerHTML = `
      <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="authTitle">
        <button type="button" class="auth-x" data-auth-close aria-label="${escapeHtml(t('auth.close'))}">${icon('x')}</button>
        <h2 class="auth-title" id="authTitle">${escapeHtml(t(create ? 'auth.create' : 'auth.signIn'))}</h2>
        <p class="auth-why">${escapeHtml(t('auth.why'))}</p>
        <div class="auth-tabs" role="tablist">
          <button type="button" role="tab" data-auth-tab="in" aria-selected="${!create}" class="${create ? '' : 'on'}">${escapeHtml(t('auth.tabSignIn'))}</button>
          <button type="button" role="tab" data-auth-tab="create" aria-selected="${create}" class="${create ? 'on' : ''}">${escapeHtml(t('auth.tabCreate'))}</button>
        </div>
        <form class="auth-form" novalidate>
          ${create ? field('auName', t('auth.username'), 'name="username" autocomplete="username" spellcheck="false" autocapitalize="off"', t('auth.usernameHint')) : ''}
          ${field('auMail', t('auth.email'), 'name="email" type="email" autocomplete="email" spellcheck="false" autocapitalize="off"')}
          ${field('auPass', t('auth.password'), `name="password" type="password" autocomplete="${create ? 'new-password' : 'current-password'}"`, create && t('auth.passwordHint'))}
          <p class="auth-msg${msg && msg.ok ? ' is-ok' : ''}" role="status" aria-live="polite">${msg ? escapeHtml(msg.text) : ''}</p>
          <button type="submit" class="btn btn-primary auth-submit">${escapeHtml(t(create ? 'auth.submitCreate' : 'auth.submitIn'))}</button>
        </form>
        <p class="auth-note">${escapeHtml(t('auth.optional'))} <a href="/privacy.html">${escapeHtml(t('footer.privacy'))}</a></p>
      </div>`;
    const first = authModal.querySelector('input');
    if (first) first.focus();
  }
  function openAuth(mode) {
    if (!QQ.supabaseUrl) return;
    if (!authModal) authModal = buildAuthModal();
    authLastFocus = document.activeElement;
    const sp = $('#streakPop');
    if (sp && !sp.hidden) { $('#streakBadge').click(); authLastFocus = $('#streakBadge'); }   // the streak panel closes under the window
    drawAuth(mode || 'in');
    authModal.hidden = false;
    document.documentElement.classList.add('auth-open');
    void authModal.offsetWidth;
    authModal.classList.add('is-open');
    authModal.querySelector('input').focus();
    loadSupabase().catch(() => {});   // start downloading while the person types
  }
  function closeAuth() {
    if (!authModal || authModal.hidden) return;
    authModal.classList.remove('is-open');
    document.documentElement.classList.remove('auth-open');
    setTimeout(() => { authModal.hidden = true; }, MOTION_OK ? 160 : 0);
    if (authLastFocus && authLastFocus.focus) authLastFocus.focus();
  }
  async function onAuthSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const create = authModal.dataset.mode === 'create';
    const msg = form.querySelector('.auth-msg');
    const btn = form.querySelector('.auth-submit');
    const say = (text, ok) => { msg.textContent = text; msg.classList.toggle('is-ok', !!ok); };
    if (create) nameSpaces(form.username, true);   // Enter sends without leaving the field; the browser fills in without an input event
    const wrong = $$('input', form).filter(f => { f.dataset.left = '1'; const text = authProblem(f); fieldError(f, text); return text; });
    if (wrong.length) { say(''); wrong[0].focus(); return; }
    const email = form.email.value.trim(), password = form.password.value;
    const username = create ? form.username.value : '';
    const sayAt = (name, text) => { say(''); fieldError(form[name], text); form[name].focus(); };
    btn.disabled = true; say(t('auth.busy'), true);
    try {
      const sb = await loadSupabase();
      if (create) {
        const free = await sb.rpc('username_available', { p_name: username });
        if (free.error) throw free.error;
        if (!free.data) { btn.disabled = false; sayAt('username', t('auth.err.taken')); return; }
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { username } } });
        if (error) throw error;
        if (!data.session) {   // "Confirm email" is still on in Supabase
          say(t('auth.checkMail', { email }), true); btn.disabled = false; return;
        }
        closeAuth();
        await onSignedIn(data.user, true);
      } else {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        closeAuth();
        await onSignedIn(data.user, true);
      }
    } catch (err) {
      btn.disabled = false;
      // the server may refuse one field too: that also goes under the field, everything else to the bottom
      const text = authError(err);
      const at = Object.entries({ username: ['auth.err.taken', 'auth.err.nameFormat'], email: ['auth.err.email'], password: ['auth.err.password'] }).find(([, keys]) => keys.some(k => t(k) === text));
      if (at && form[at[0]]) sayAt(at[0], text); else say(text);
    }
  }

  // ---- the profile menu (avatar) ----
  let profilePop = null;
  function drawProfilePop(confirming) {
    const p = ACCOUNT.profile || cachedProfile() || {};
    const provisional = (p.rated_count || 0) < 20;
    profilePop.innerHTML = `
      <a class="pp-profile" href="profile.html">${icon('users-s')}<span>${escapeHtml(t('pf.title'))}</span>${icon('arrow-right', 'pp-go')}</a>
      <p class="pp-name">${escapeHtml(p.username || '')}</p>
      <div class="pp-stats">
        <div><b>${fmtNum(p.rating || 1000)}${provisional ? '<span class="pp-q" title="' + escapeHtml(t('profile.provisional')) + '">?</span>' : ''}</b><span>${escapeHtml(t('profile.rating'))}</span></div>
        <div><b>${fmtNum(currentStreak())}</b><span>${escapeHtml(t('pw.streak'))}</span></div>
      </div>
      ${confirming ? `
        <p class="pp-warn">${escapeHtml(t('profile.deleteConfirm'))}</p>
        <div class="pp-row"><button type="button" class="pp-btn pp-danger" data-pp="delete-yes">${escapeHtml(t('profile.deleteYes'))}</button>
          <button type="button" class="pp-btn" data-pp="cancel">${escapeHtml(t('profile.cancel'))}</button></div>` : `
        <button type="button" class="pp-btn" data-pp="signout">${escapeHtml(t('profile.signOut'))}</button>
        <button type="button" class="pp-link" data-pp="delete">${escapeHtml(t('profile.delete'))}</button>`}`;
  }
  function placeProfilePop() {
    const r = $('#authBtn').getBoundingClientRect();
    const w = profilePop.offsetWidth;
    profilePop.style.left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12)) + 'px';
    profilePop.style.top = (r.bottom + 10) + 'px';
  }
  function toggleProfilePop(show) {
    if (!profilePop) {
      profilePop = document.createElement('div');
      profilePop.className = 'profile-pop';
      profilePop.id = 'profilePop';
      profilePop.setAttribute('role', 'dialog');
      profilePop.hidden = true;
      document.body.appendChild(profilePop);
      profilePop.addEventListener('click', onProfileClick);
    }
    const open = show ?? profilePop.hidden;
    if (open) {
      drawProfilePop(false);
      profilePop.hidden = false; placeProfilePop();
      void profilePop.offsetWidth; profilePop.classList.add('is-open');
    } else {
      profilePop.classList.remove('is-open'); profilePop.hidden = true;
    }
    $('#authBtn').setAttribute('aria-expanded', String(open));
  }
  async function onProfileClick(e) {
    const a = e.target.closest('[data-pp]');
    if (!a) return;
    const act = a.dataset.pp;
    if (act === 'delete') { drawProfilePop(true); return; }
    if (act === 'cancel') { drawProfilePop(false); return; }
    a.disabled = true;
    try {
      const sb = await loadSupabase();
      if (act === 'delete-yes') {
        const { error } = await sb.rpc('delete_account');
        if (error) throw error;
      }
      await sb.auth.signOut({ scope: 'local' });
    } catch (err) {
      a.disabled = false;
      if (act === 'delete-yes') { a.textContent = authError(err); return; }
      try { localStorage.removeItem(SB_STORE); } catch (e2) {}   // sign out locally whatever the network says
    }
    toggleProfilePop(false);
    onSignedOut();
  }

  function initAccounts() {
    const b = $('#authBtn');
    if (!b || !QQ.supabaseUrl) { if (b) b.remove(); return; }
    if (FAKE_AUTH) {
      setTimeout(() => { ACCOUNT.user = { id: 'fake-uid' }; ACCOUNT.profile = { username: 'Test_M', rating: 1000, rated_count: 0 }; accountKnown(); }, FAKE_MS);
      setTimeout(() => {
        const b = JSON.parse(JSON.stringify(localBundle()));
        if (FAKE_AUTH === '2' && WORDS.length) b.progress.learned[wordId(WORDS[0])] = { at: Date.now() };
        applyBundle(b);
      }, FAKE_MS + 350);
    }
    if (!hasStoredSession()) accountKnown();   // a guest: known at once
    renderAuthBtn();
    LANG_REDRAW.push(renderAuthBtn);
    b.addEventListener('click', () => (ACCOUNT.user || cachedProfile() ? toggleProfilePop() : openAuth('in')));
    document.addEventListener('click', e => {
      // composedPath, not contains(): the menu redraws itself on "Delete account", so the
      // pressed button is already detached when this runs — it must not count as "outside"
      const path = e.composedPath ? e.composedPath() : [e.target];
      if (profilePop && !profilePop.hidden && !path.includes(profilePop) && !path.includes(b)) toggleProfilePop(false);
      const hint = e.target.closest && e.target.closest('[data-open-auth]');
      if (hint) { e.preventDefault(); openAuth(hint.dataset.openAuth || 'in'); }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && profilePop && !profilePop.hidden) { toggleProfilePop(false); b.focus(); } });
    window.addEventListener('resize', () => { if (profilePop && !profilePop.hidden) placeProfilePop(); });
    // already signed in on this device: load the library and sync quietly
    if (hasStoredSession() && !FAKE_AUTH) {
      const start = () => loadSupabase().then(async sb => {
        const { data, error } = await sb.auth.getSession();
        if (error) throw error;   // the token could not be refreshed (network): not signed out
        if (data && data.session) await onSignedIn(data.session.user, false);
        else onSignedOut();
        sb.auth.onAuthStateChange((ev, session) => { if (ev === 'SIGNED_OUT') onSignedOut(); else if (session) ACCOUNT.user = session.user; });
      });
      start().catch(() => new Promise(r => setTimeout(r, 1500)).then(start))   // once more by itself
        .catch(() => accountKnown());   // the server can't be reached: the cached name stays, pages show their "try again"
    }
    // leave with unsent changes: try once more
    document.addEventListener('visibilitychange', () => { if (document.hidden && ACCOUNT.user && readJSON(SYNC_KEY, {}).dirty) pushProgress(); });
  }
  initAccounts();

  // ===== STREAK BADGE (v136) =====
  // A flame + the day streak in the top right corner of every page (#streakBadge in the
  // html: in the header on a computer, in the top bar on a phone). Grey until the first
  // practice of the day, orange after it. That first practice (recordPractice → streakLit)
  // lights it: a spark, the flame grows and trembles twice, the number rolls up to the new
  // one, "+1" floats above — about 1.2 s, transform and opacity only, nothing blocks the
  // page. recordPractice lights it only when the date changes, so once a day per device.
  // Reduced motion: only the colour and the number change.
  // A click opens a small panel: "N days in a row", the seven days of this week (from
  // PROGRESS.practiceDays), how to keep it. The Sózle streak is separate and not shown here.
  const SB_FLAME = '<path class="ph-tint" d="M208,144a80,80,0,0,1-160,0c0-30.57,14.42-58.26,31-80l33,32,26.27-72C159.86,41.92,208,88.15,208,144Z"/><path d="M216,144a88,88,0,0,1-176,0c0-27.92,11-56.47,32.66-84.85a8,8,0,0,1,11.93-.89l24.12,23.41,22-60.41a8,8,0,0,1,12.63-3.41C165.21,36,216,84.55,216,144Zm-16,0c0-46.09-35.79-85.92-58.21-106.33L119.52,98.74a8,8,0,0,1-13.09,3L80.06,76.16C64.09,99.21,56,122,56,144a72,72,0,0,0,144,0Z"/>';
  const sbSvg = cls => `<svg class="ph ${cls}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">${SB_FLAME}</svg>`;
  const streakDoneToday = () => PROGRESS.lastPracticeDate === todayStr();
  function streakDaysText(n) {
    return n ? plural(n, 'streak.days').replace('{n}', fmtNum(n)) : t('streak.zero');
  }

  function renderStreakBadge() {
    const b = $('#streakBadge');
    if (!b) return;
    const n = currentStreak();
    if (!b.querySelector('.sb-icon')) {
      b.innerHTML = `<span class="sb-icon" aria-hidden="true"><span class="sb-spark"></span>${sbSvg('sb-off')}${sbSvg('sb-on')}</span>` +
        `<span class="sb-num" aria-hidden="true"><span class="sb-n"></span></span><span class="sb-plus" aria-hidden="true">+1</span>`;
    }
    if (!b.classList.contains('is-igniting')) {
      b.querySelector('.sb-num').innerHTML = `<span class="sb-n">${fmtNum(n)}</span>`;
      b.classList.toggle('is-lit', streakDoneToday());
    }
    b.dataset.n = n;
    const tb = $('#tbStreak');
    if (tb) tb.textContent = n ? fmtNum(n) : '';   // the phone tab bar, on Home (empty = hidden)
    b.setAttribute('aria-label', t('a11y.streak', { n: fmtNum(n) }));
    b.classList.add('is-ready');
    renderStreakPop();
  }

  // the first practice of the day
  function streakLit() {
    const b = $('#streakBadge');
    if (!b || !b.querySelector('.sb-icon')) { renderStreakBadge(); return; }
    const from = +b.dataset.n || 0;
    const to = currentStreak();
    if (!MOTION_OK) { renderStreakBadge(); return; }
    clearTimeout(streakLit.timer);
    b.classList.remove('is-igniting', 'is-lit');
    b.querySelector('.sb-num').innerHTML = `<span class="sb-n sb-n-old">${fmtNum(from)}</span><span class="sb-n sb-n-new">${fmtNum(to)}</span>`;
    void b.offsetWidth;   // restart the keyframes
    b.classList.add('is-igniting', 'is-lit');
    b.dataset.n = to;
    b.setAttribute('aria-label', t('a11y.streak', { n: fmtNum(to) }));
    renderStreakPop();
    streakLit.timer = setTimeout(() => { b.classList.remove('is-igniting'); renderStreakBadge(); }, 1500);
  }

  // ---- the panel ----
  function renderStreakPop() {
    const pop = $('#streakPop');
    if (!pop) return;
    const n = currentStreak();
    const lit = streakDoneToday();
    pop.setAttribute('aria-label', t('pw.streak'));
    // the same week row as the home "Today" card (Part 3): perfect / active / rest / missed / today
    pop.innerHTML = `
      <div class="sp-head${lit ? ' is-lit' : ''}">${sbSvg('sp-fire')}<span class="sp-days">${escapeHtml(streakDaysText(n))}</span></div>
      <p class="sp-today${lit ? ' is-lit' : ''}">${escapeHtml(t(lit ? 'streak.todayDone' : 'streak.todayNot'))}</p>
      ${weekRowHtml('sp-week')}
      <p class="sp-how">${escapeHtml(t('streak.how'))}</p>
      <a class="sp-progress" href="profile.html">${escapeHtml(t('pf.yourProgress'))} ${icon('arrow-right')}</a>${QQ.supabaseUrl && !ACCOUNT.user && !hasStoredSession() ? `
      <button type="button" class="sp-auth" data-open-auth="create">${escapeHtml(t('streak.signHint'))}</button>` : ''}`;
  }
  function initStreakBadge() {
    const b = $('#streakBadge');
    if (!b) return;
    const pop = document.createElement('div');
    pop.className = 'streak-pop';
    pop.id = 'streakPop';
    pop.setAttribute('role', 'dialog');
    pop.hidden = true;
    document.body.appendChild(pop);
    b.setAttribute('aria-controls', 'streakPop');
    b.setAttribute('aria-expanded', 'false');
    renderStreakBadge();

    let open = false, hideTimer = 0, raf = 0;
    const place = () => {
      const r = b.getBoundingClientRect();
      const w = pop.offsetWidth;
      const left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12));
      pop.style.left = left + 'px';
      pop.style.top = (r.bottom + 10) + 'px';
      pop.style.setProperty('--sp-arrow', Math.max(16, Math.min(w - 16, r.left + r.width / 2 - left)) + 'px');
    };
    const follow = () => { if (!open) return; place(); raf = requestAnimationFrame(follow); };
    function show() {
      if (open) return;
      open = true;
      clearTimeout(hideTimer);
      renderStreakPop();
      pop.hidden = false;
      place();
      void pop.offsetWidth;
      pop.classList.add('is-open');
      b.setAttribute('aria-expanded', 'true');
      raf = requestAnimationFrame(follow);   // the nav pill shrinks / grows under it while scrolling
    }
    function hide(focusBack) {
      if (!open) return;
      open = false;
      cancelAnimationFrame(raf);
      pop.classList.remove('is-open');
      b.setAttribute('aria-expanded', 'false');
      hideTimer = setTimeout(() => { pop.hidden = true; }, MOTION_OK ? 160 : 0);
      if (focusBack) b.focus();
    }
    b.addEventListener('click', () => (open ? hide() : show()));
    document.addEventListener('click', e => {
      if (open && !b.contains(e.target) && !pop.contains(e.target)) hide();
    });
    document.addEventListener('keydown', e => { if (open && e.key === 'Escape') hide(true); });
    window.addEventListener('resize', () => hide());
    // a day may have passed while the tab was in the background
    document.addEventListener('visibilitychange', () => { if (!document.hidden) renderStreakBadge(); });
    LANG_REDRAW.push(renderStreakBadge);
  }
  initStreakBadge();

  // ===== GUIDE — a spotlight tour of the page =====
  // The page dims and ONE real element at a time is lit, with a short caption next to
  // it and Next / Skip. THE TOUR NEVER STARTS BY ITSELF — on any page. (It did once, on
  // the very first visit: the page dimmed and scrolled away under a visitor who had not
  // asked for anything. Musa, 2026-10-07: "no auto-start at all".) What starts it:
  //   - the first visit to each page: a small note under "?" asks "Need a quick tour?"
  //     — shown ONCE per page, whatever the visitor does with it; the tour starts only
  //     on "Show me";
  //   - "?" in the nav and "Guide" in the footer: any time.
  // When the tours of all five pages have been opened, "?" leaves the nav for good
  // (the footer link stays).
  // Started right away (not in init), so "?" works before words.json has loaded.
  //
  // MEMORY, one localStorage key per page — qaraqalpaq_guide_<page>:
  //   (nothing) never offered here · 'asked' the note was shown · 'seen' the tour was opened
  // The same five page names are listed in the small <script> in the <head> of every
  // html file (it hides "?" before the first paint) — keep the two lists the same.
  const GUIDE_PAGES = ['index', 'dictionary', 'flashcards', 'quiz', 'game', 'leaderboard', 'duel', 'profile'];
  const HELP_MAX_STEPS = 3;
  // The words of the guide are in STRINGS (keys tour.* for the buttons and the note, tip.*
  // for the captions); they are read when the tour opens, so they follow the language.
  // One step = [selector of the element to light up, key of the caption for a mouse and
  //             keyboard, key of the caption for a touch screen].
  // - no third item: the same caption on both;  null: no such step for that input.
  // - a step whose element is missing or hidden is skipped silently, and only the first
  //   HELP_MAX_STEPS of what is left are shown. So a page may list the steps of several
  //   of its states (quiz: start screen / a question; Sózle: playing / finished).
  const HELP_TIPS = {
    profile: [
      ['.pf-streak', 'tip.pf.streak'],
      ['.pf-tiles', 'tip.pf.tiles'],
      ['.pf-settings', 'tip.pf.settings'],
    ],
    duel: [
      ['.du-modes', 'tip.duel.modes'],
      ['.du-main', 'tip.duel.bot'],
      ['.du-recent', 'tip.duel.recent'],
    ],
    leaderboard: [
      ['.lb-seg', 'tip.lb.tabs'],
      ['#lbPodium', 'tip.lb.podium'],
      ['#lbMe', 'tip.lb.me'],
    ],
    index: [
      ['#translator .tr-pane-src', 'tip.index.tr'],
      ['#homeToday .td-card', 'tip.index.today'],   // Part 3: the plan + the streak in one card
      ['.h-keys', 'tip.index.keys'],   // redesign 2026-12-01: the Sózle banner is gone
      ['#streakBadge', 'tip.index.streak'],   // v136 (4th: shown only if a step above is missing)
      ['.h-req', 'tip.index.req'],
    ],
    dictionary: [
      ['.dc-search', 'tip.dict.search'],
      ['#wordGrid .dc-card', 'tip.dict.card', 'tip.dict.cardTouch'],
      ['#wordGrid .dc-learn', 'tip.learn'],
    ],
    flashcards: [
      ['#flashcard', 'tip.flash.card', 'tip.flash.cardTouch'],
      ['#flashKnow', 'tip.flash.know', null],
      ['.flash-stage', null, 'tip.flash.swipe'],
      ['#flashLearnBtn', 'tip.learn'],
    ],
    quiz: [
      ['#quizLangToggle', 'tip.quiz.lang'],
      ['#quizCategory', 'tip.quiz.cat'],
      ['#quizStart', 'tip.quiz.start'],
      ['#quizOptions', 'tip.quiz.options'],
      ['.qz-top', 'tip.quiz.top'],
      ['#quizResult .qz-actions', 'tip.quiz.result'],   // the end of a round (v133)
    ],
    game: [
      ['#sozleBoard', 'tip.game.board'],
      ['#sozleKeys', 'tip.game.keys', 'tip.game.keysTouch'],
      ['#sozleHint', 'tip.game.hint'],
      ['#sozleFree', 'tip.game.free'],
    ],
  };

  function initHelp() {
    const btn = $('#navHelp');
    if (!btn) return;
    const page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
    const root = document.documentElement;
    const nav = $('.nav');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const ms = n => calm.matches ? 0 : n; // every wait below shrinks to nothing for "reduce motion"
    const PAD = 6;    // air between the element and the edge of the light
    const GAP = 12;   // between the light and the caption
    const EDGE = 12;  // the caption never comes closer to the side of the screen
    // The three phases every change is made of. They match the transition times in the
    // stylesheet (block "GUIDE"); a little is added so a phase is really over.
    const T_VEIL = 240, T_OFF = 170;

    // ---------- memory ----------
    const key = p => 'qaraqalpaq_guide_' + p;
    let canRemember = true;
    try {
      localStorage.setItem('qaraqalpaq_guide_test', '1');
      localStorage.removeItem('qaraqalpaq_guide_test');
      localStorage.removeItem('qaraqalpaq_help_seen'); // key of the first version of the guide
    } catch (e) { canRemember = false; }
    const recall = p => { try { return localStorage.getItem(key(p)); } catch (e) { return null; } };
    const remember = (p, v) => { try { localStorage.setItem(key(p), v); } catch (e) {} };
    const allSeen = () => canRemember && GUIDE_PAGES.every(p => recall(p) === 'seen');
    if (allSeen()) root.classList.add('guide-done'); // normally set by the script in <head>

    // ---------- the tour ----------
    let ui = null;            // the layers, built on first use
    let steps = [], at = 0;   // steps = [{ el, html }], at = the one on screen
    let mode = '';            // where the caption sits: below / above / over the element
    let goalY = 0;            // the scroll position this step was laid out for
    let drawn = null;         // where the light was last drawn — to notice the element moving
    let active = false;       // open() … close()
    let busy = false;         // between two steps: clicks on Next wait
    let seq = 0;              // every open / step / close gets a number; a late timer of an older one does nothing
    let raf = 0, lastW = 0, byKeyboard = false, opener = null;
    const isOpen = () => active;
    const later = (fn, t) => { const mine = seq; setTimeout(() => { if (mine === seq) fn(); }, ms(t)); };

    // On screen right now? (exists, not display:none / [hidden], has a size, not visibility:hidden)
    function visible(el) {
      if (!el || !el.getClientRects().length) return false;
      const r = el.getBoundingClientRect();
      return r.width >= 2 && r.height >= 2 && getComputedStyle(el).visibility !== 'hidden';
    }

    function collect() {
      const touch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
      const out = [];
      for (const [sel, mouse, finger = mouse] of (HELP_TIPS[page] || [])) {
        const tip = touch ? finger : mouse;
        if (!tip) continue;
        const el = $$(sel).find(visible);
        if (el) out.push({ el, html: t(tip) });
        if (out.length === HELP_MAX_STEPS) break;
      }
      return out;
    }

    // The layers, bottom to top:
    //   catcher  invisible, over the whole screen: takes every click outside the caption
    //   veil     the same dark colour over the whole screen — only while the tour fades
    //            in or out
    //   hole     lies over the lit element; its huge box-shadow dims the rest of the page.
    //            Inside it: shade (the same dark colour again — "the light is off") and
    //            ring (the bright edge).
    //   card     the caption
    // ONLY opacity and transform are ever animated (veil, shade, ring, card). The hole
    // never animates: it is moved in one go while the shade covers it, so the move
    // cannot be seen — and nothing has to be laid out again frame after frame.
    function build() {
      const mk = (cls, parent) => { const d = document.createElement('div'); d.className = cls; (parent || document.body).appendChild(d); return d; };
      const catcher = mk('tour-catch'), veil = mk('tour-veil'), hole = mk('tour-hole');
      const shade = mk('tour-shade', hole), ring = mk('tour-ring', hole);
      const card = mk('tour-card');
      card.id = 'tourCard';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');
      card.innerHTML = `
        <p class="tour-text" aria-live="polite"></p>
        <div class="tour-row">
          <span class="tour-count"></span>
          <button class="tour-skip" type="button"></button>
          <button class="tour-next" type="button"></button>
        </div>`;
      catcher.hidden = veil.hidden = hole.hidden = card.hidden = true;
      ui = { catcher, veil, hole, shade, ring, card, text: $('.tour-text', card), count: $('.tour-count', card), skip: $('.tour-skip', card), next: $('.tour-next', card) };
      catcher.addEventListener('click', e => { // a click anywhere outside the caption
        const el = steps[at].el, field = el.matches('input, textarea') ? el : $('input, textarea', el);
        close();
        const r = field && field.getBoundingClientRect(); // on the lit field itself: start typing
        if (r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) field.focus();
      });
      ui.skip.addEventListener('click', close);
      ui.next.addEventListener('click', () => go(1));
    }

    function scrollPage(y) {
      if (!calm.matches) { window.scrollTo({ top: y, behavior: 'smooth' }); return; }
      const was = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto'; // <html> is scroll-behavior: smooth in the stylesheet
      window.scrollTo(0, y);
      root.style.scrollBehavior = was;
    }

    // Puts the hole over the current element and the caption next to it.
    // Everything is in DOCUMENT coordinates (position: absolute), so the browser moves
    // both with the page while it scrolls — nothing to keep in sync from a scroll event,
    // which on phones always runs a frame behind the finger.
    // rescroll = bring the element into view (a new step); false = only follow it.
    function place(rescroll) {
      const el = steps[at].el;
      const { hole, card } = ui;
      const vw = root.clientWidth, vh = window.innerHeight; // clientWidth: without the scrollbar
      const sx = window.pageXOffset, sy = window.pageYOffset;
      const docH = Math.max(root.scrollHeight, vh);
      const r = el.getBoundingClientRect();

      const left = Math.max(4, r.left - PAD), right = Math.min(vw - 4, r.right + PAD);
      const top = r.top + sy - PAD, height = r.height + PAD * 2, bottom = top + height;
      // corner rounding: the element's own, or that of a child that fills it
      // (the flashcard's rounding is on its faces, not on the card)
      let radius = 0;
      for (let n = el, i = 0; n && i < 3; n = n.firstElementChild, i++) {
        const nr = n.getBoundingClientRect();
        if (Math.abs(nr.width - r.width) > 2 || Math.abs(nr.height - r.height) > 2) break;
        radius = Math.max(radius, parseFloat(getComputedStyle(n).borderTopLeftRadius) || 0);
      }
      const w = Math.round(right - left), h = Math.round(height);
      hole.style.left = Math.round(left + sx) + 'px';
      hole.style.top = Math.round(top) + 'px';
      hole.style.width = w + 'px';
      hole.style.height = h + 'px';
      hole.style.borderRadius = Math.max(10, Math.min(radius + PAD, height / 2, (right - left) / 2)) + 'px';
      // the shadow that dims the page has to reach its far ends from wherever the light is
      hole.style.setProperty('--tour-spread', Math.ceil(Math.max(docH, vw)) + 'px');
      // the ring settles onto the element from 7px outside it, whatever the element's size
      hole.style.setProperty('--tour-rx', (1 + 14 / w).toFixed(4));
      hole.style.setProperty('--tour-ry', (1 + 14 / h).toFixed(4));
      drawn = { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height, docH };

      const cw = card.offsetWidth, ch = card.offsetHeight;
      const navH = nav && /sticky|fixed/.test(getComputedStyle(nav).position) ? nav.offsetHeight : 0;
      const bandTop = navH + 10, bandBot = vh - 10; // the part of the screen that is free
      const maxScroll = Math.max(0, docH - vh);
      // Scroll position at which a block (the light + the caption) is fully on screen, or
      // null if it cannot be. Already on screen — stay where we are; otherwise centre it
      // (centred, the next step is usually on screen too, so the page jumps less often).
      const fit = (a, b) => {
        const spare = (bandBot - bandTop) - (b - a);
        if (spare < 0) return null;
        let y = sy;
        if (a < sy + bandTop || b > sy + bandBot) y = a - bandTop - spare / 2;
        y = Math.min(maxScroll, Math.max(0, Math.round(y)));
        return a >= y + bandTop - 1 && b <= y + bandBot + 1 ? y : null;
      };
      if (rescroll || !mode) {
        let y = sy;
        // The caption goes under the element; above it only when that spares a scroll
        // (or when there is no room under it at all).
        const below = fit(top, bottom + GAP + ch), above = fit(top - GAP - ch, bottom);
        if (below !== null && (below === sy || above !== sy)) { mode = 'below'; y = below; }
        else if (above !== null) { mode = 'above'; y = above; }
        else {
          // the element is too tall to share the screen with the caption:
          // the caption goes over its lower edge
          mode = 'over';
          const own = fit(top, bottom);
          y = own !== null ? own : Math.min(maxScroll, Math.max(0, Math.round(top - bandTop)));
        }
        goalY = y;
      }
      let cTop;
      if (mode === 'below') cTop = bottom + GAP;
      else if (mode === 'above') cTop = top - GAP - ch;
      else cTop = Math.max(top + 8, Math.min(bottom - ch - 8, goalY + bandBot - ch));
      const mid = r.left + r.width / 2;
      const cLeft = Math.min(Math.max(EDGE, vw - EDGE - cw), Math.max(EDGE, mid - cw / 2));
      card.style.left = Math.round(cLeft + sx) + 'px';
      card.style.top = Math.round(cTop) + 'px';
      card.style.setProperty('--tour-caret', Math.round(Math.min(cw - 24, Math.max(24, mid - cLeft))) + 'px');
      card.classList.toggle('is-below', mode === 'below');
      card.classList.toggle('is-above', mode === 'above');
      if (rescroll && goalY !== sy) scrollPage(goalY);
    }

    // Caption text and the place of everything for the current step. Always done while
    // the light is off (the shade covers the hole), so the move itself is never seen.
    function lay() {
      const last = at === steps.length - 1;
      ui.text.innerHTML = steps[at].html;
      ui.count.textContent = steps.length > 1 ? `${at + 1} / ${steps.length}` : '';
      ui.next.innerHTML = last ? escapeHtml(t('tour.done')) : `${escapeHtml(t('tour.next'))} <span aria-hidden="true">→</span>`;
      ui.skip.textContent = t('tour.skip');
      ui.card.setAttribute('aria-label', t('a11y.tour'));
      ui.skip.hidden = last; // nothing left to skip
      mode = '';
      place(true);
    }
    // Light on, caption in.
    function light() {
      void ui.card.offsetWidth; // commit "off" first, so "on" is a transition (no rAF: it never fires in a hidden tab)
      ui.hole.classList.add('is-lit');
      ui.card.classList.add('is-in');
      ui.next.focus({ preventScroll: true });
    }

    // dir = +1 / -1. Elements that have gone since the tour was opened are stepped over.
    function go(dir) {
      if (!active || busy) return;
      let i = at + dir;
      while (i >= 0 && i < steps.length && !visible(steps[i].el)) i += dir;
      if (i >= steps.length) { close(); return; }
      if (i < 0) return;
      // light off + caption out → move → light on + caption in
      busy = true;
      seq++;
      ui.hole.classList.remove('is-lit');
      ui.card.classList.remove('is-in');
      later(() => { at = i; busy = false; lay(); light(); }, T_OFF);
    }

    // While the tour is open: has the lit element moved (fonts or words arriving, a card
    // re-rendering) or gone? One measurement per frame; nothing runs when it is closed.
    function follow() {
      if (!active) return;
      raf = requestAnimationFrame(follow);
      if (busy || ui.hole.hidden) return;
      const el = steps[at].el;
      if (!visible(el)) { go(1); return; }
      const r = el.getBoundingClientRect();
      const x = r.left + window.pageXOffset, y = r.top + window.pageYOffset;
      if (Math.abs(x - drawn.x) > 1 || Math.abs(y - drawn.y) > 1 || Math.abs(r.width - drawn.w) > 1 ||
          Math.abs(r.height - drawn.h) > 1 || Math.max(root.scrollHeight, window.innerHeight) !== drawn.docH) place(false);
    }

    function open(viaKeyboard, from) {
      if (active) return;
      hideAsk();
      steps = collect();
      if (!steps.length) return;
      if (!ui) build();
      seq++; // also cancels what is left of a close that is still fading out
      active = true; busy = true;
      byKeyboard = !!viaKeyboard;
      opener = from || btn;
      at = 0;
      lastW = root.clientWidth;
      remember(page, 'seen');
      // 1. the whole page dims evenly (and already scrolls to the first element)
      const dimmed = !ui.hole.hidden; // reopened before the last tour had faded out: it is dark already
      ui.catcher.hidden = ui.veil.hidden = ui.card.hidden = false;
      ui.hole.classList.remove('is-lit');
      ui.card.classList.remove('is-in');
      ui.card.classList.toggle('by-keys', byKeyboard); // focus rings only for keyboard users
      ui.veil.classList.toggle('is-cut', dimmed);
      if (dimmed) ui.veil.classList.add('is-on');
      ui.hole.hidden = true;
      if (nav) nav.classList.add('tour-on'); // lifts the nav above the tour and fades its links (see the stylesheet)
      btn.setAttribute('aria-expanded', 'true');
      lay();
      void ui.veil.offsetWidth;
      ui.veil.classList.remove('is-cut');
      ui.veil.classList.add('is-on');
      // 2. the veil is swapped for the hole with its shade down — the very same picture —
      //    and the light comes on
      later(() => {
        ui.veil.classList.add('is-cut');
        ui.veil.classList.remove('is-on');
        ui.hole.hidden = false;
        busy = false;
        light();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(follow);
      }, dimmed ? 0 : T_VEIL);
    }

    function close() {
      if (!active) return;
      seq++;
      active = false; busy = false;
      cancelAnimationFrame(raf);
      const hadFocus = ui.card.contains(document.activeElement);
      ui.catcher.hidden = true; // the page can be used again at once
      btn.setAttribute('aria-expanded', 'false');
      // Keyboard users go back to where they started. After a mouse or a finger nothing
      // keeps the focus — on the Sózle page the next Enter must check the guess, not
      // reopen the guide.
      if (byKeyboard && opener && visible(opener)) opener.focus({ preventScroll: true });
      else if (hadFocus && document.activeElement) document.activeElement.blur();
      // 1. light off, caption out   2. hole swapped for the veil   3. the veil fades away
      const fadeOut = () => {
        ui.veil.classList.remove('is-cut');
        ui.veil.classList.remove('is-on');
        if (nav) nav.classList.remove('tour-on');
        later(() => {
          ui.veil.hidden = ui.card.hidden = true;
          // Every page's tour has been opened: "?" has done its job. It fades where it
          // stands, so the links do not move under the visitor's eyes; from the next
          // page on it is not there at all (see .guide-done in the stylesheet).
          if (allSeen()) { btn.classList.add('is-done'); btn.tabIndex = -1; btn.setAttribute('aria-hidden', 'true'); }
        }, T_VEIL);
      };
      ui.hole.classList.remove('is-lit');
      ui.card.classList.remove('is-in');
      if (ui.hole.hidden) { fadeOut(); return; } // closed while it was still fading in
      later(() => {
        ui.veil.classList.add('is-cut', 'is-on');
        ui.hole.hidden = true;
        void ui.veil.offsetWidth;
        fadeOut();
      }, T_OFF);
    }

    // ---------- "Need a quick tour?" — the note under "?" ----------
    let ask = null, askTimer = 0, askRaf = 0;
    function placeAsk() {
      if (!ask) return;
      if (innerWidth <= 768) {   // phones: docked above the tab bar (ui.css), on screen only while no control is under it
        const free = askFree();
        ask.classList.toggle('is-in', free);
        ask.inert = !free;
        return;
      }
      const b = btn.getBoundingClientRect(), vw = root.clientWidth, w = ask.offsetWidth;
      const x = Math.round(Math.min(Math.max(EDGE, vw - EDGE - w), Math.max(EDGE, b.left - 10)));
      ask.style.transform = `translate3d(${x}px, ${Math.round(b.bottom + 12)}px, 0)`;
      ask.style.setProperty('--ask-caret', Math.round(Math.min(w - 20, Math.max(20, b.left + b.width / 2 - x))) + 'px');
    }
    // no link, button or field of the page (or of the Top bar) under the note
    function askFree() {
      const box = ask.getBoundingClientRect();
      return !$$('a, button, input, select, textarea, label').some(el => {
        if (ask.contains(el)) return false;
        const r = el.getBoundingClientRect();
        return r.bottom > box.top && r.top < box.bottom && r.right > box.left && r.left < box.right && visible(el);
      });
    }
    // a quiz round, a Sózle game, a duel (countdown + rounds): nothing pops up over it
    const inPlay = () => root.classList.contains('du-game')
      || !!$('#view-quiz.is-playing') && $('#quizResult').hidden
      || !!$('#sozlePanel') && $('#sozlePanel').hidden;
    // "?" slides sideways when the home / dictionary nav shrinks into its pill:
    // keep the note under it for the half second that takes
    function trackAsk() {
      if (!ask) return;
      const until = Date.now() + 500;
      cancelAnimationFrame(askRaf);
      (function tick() { placeAsk(); if (ask && Date.now() < until) askRaf = requestAnimationFrame(tick); })();
    }
    function showAsk() {
      ask = document.createElement('div');
      ask.className = 'tour-ask';
      ask.id = 'tourAsk';
      ask.setAttribute('role', 'region');
      ask.setAttribute('aria-label', t('a11y.tourAsk'));
      ask.innerHTML = `
        <div class="tour-ask-box">
          <p class="tour-ask-title">${escapeHtml(t('tour.askTitle'))}</p>
          <p class="tour-ask-sub">${escapeHtml(t('tour.askSub'))}</p>
          <div class="tour-ask-row">
            <button class="tour-ask-yes" type="button">${escapeHtml(t('tour.askYes'))}</button>
            <button class="tour-ask-no" type="button">${escapeHtml(t('tour.askNo'))}</button>
          </div>
        </div>`;
      document.body.appendChild(ask);
      if (innerWidth <= 768 && !askFree()) { ask.remove(); ask = null; return false; }   // a control is there: later
      remember('asked', '1');   // the one-time note is shown once on the whole site (NEXT_MESSAGE_13 §4)
      remember(page, 'asked'); // from this moment it never comes back on this page
      placeAsk();
      void ask.offsetWidth;
      ask.classList.add('is-in');
      $('.tour-ask-yes', ask).addEventListener('click', e => open(e.detail === 0));
      $('.tour-ask-no', ask).addEventListener('click', hideAsk);
      // it leaves by itself after a while — but not from under the pointer
      const arm = t => { clearTimeout(askTimer); askTimer = setTimeout(hideAsk, t); };
      ask.addEventListener('mouseenter', () => clearTimeout(askTimer));
      ask.addEventListener('mouseleave', () => arm(4000));
      arm(15000);
      return true;
    }
    function hideAsk() {
      if (!ask) return;
      const el = ask;
      ask = null;
      clearTimeout(askTimer);
      cancelAnimationFrame(askRaf);
      el.classList.remove('is-in');
      setTimeout(() => el.remove(), ms(220));
    }

    // Offered once the page has settled: after it has loaded, a good second later, and
    // only while somebody is looking at it.
    function whenSettled(run) {
      const go2 = () => setTimeout(function wait() {
        if (document.visibilityState === 'hidden') {
          document.addEventListener('visibilitychange', function back() {
            if (document.visibilityState === 'hidden') return;
            document.removeEventListener('visibilitychange', back);
            setTimeout(wait, 700);
          });
          return;
        }
        run();
      }, 1300);
      if (document.readyState === 'complete') { go2(); return; }
      let started = false;
      const start = () => { if (!started) { started = true; go2(); } };
      window.addEventListener('load', start, { once: true });
      setTimeout(start, 3000); // a slow image or font must not hold it back for ever
    }
    function offer(tries) {
      if (active || recall(page) || root.classList.contains('guide-done')) return; // "?" was pressed meanwhile
      if (!appReady) { if (tries > 0) setTimeout(() => offer(tries - 1), 250); return; } // words still loading
      if (root.classList.contains('tb-open')) return; // busy with the Learn sheet — next time
      // only ever the note: the tour itself waits for a yes. Not now (a game is on, no free spot on a phone) = look again in a second
      if (inPlay() || (visible(btn) && !showAsk())) setTimeout(() => offer(0), 1000);
    }
    const askedOnce = () => recall('asked') || GUIDE_PAGES.some(p => recall(p));   // any page's note or tour = asked
    if (canRemember && HELP_TIPS[page] && !askedOnce()) whenSettled(() => offer(24));

    // ---------- wiring ----------
    // A mouse press must not leave keyboard focus on "?" (same Sózle reason as in close)
    btn.addEventListener('mousedown', e => e.preventDefault());
    btn.addEventListener('click', e => active ? close() : open(e.detail === 0, btn));
    const foot = $('#footerGuide');
    if (foot) foot.addEventListener('click', e => open(e.detail === 0, foot));
    // The nav stays above the tour, so the sheet that catches clicks does not cover it:
    // a click on the nav (anywhere but "?") closes the tour too, and does nothing else.
    if (nav) nav.addEventListener('click', e => {
      if (!active || e.target.closest('#navHelp')) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    }, true);
    // The note goes away as soon as the visitor gets on with the page: a click or a tap
    // anywhere else, or typing. Scrolling does not count.
    document.addEventListener('click', e => {
      if (ask && !e.target.closest('#tourAsk, #navHelp')) hideAsk();
    }, true);
    // Capture phase + stopPropagation: while the tour is open the page under it
    // (Sózle typing, flashcard arrows and Space) must not react to the keyboard.
    document.addEventListener('keydown', e => {
      if (ask && !/^(Tab|Shift|Control|Alt|Meta)$/.test(e.key) && !(e.target.closest && e.target.closest('#tourAsk'))) hideAsk();
      if (!active) return;
      e.stopPropagation();
      if (/^(Tab|Arrow)/.test(e.key)) ui.card.classList.add('by-keys');
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'Tab') { // only two things to tab between
        e.preventDefault();
        (document.activeElement === ui.next && !ui.skip.hidden ? ui.skip : ui.next).focus({ preventScroll: true });
      }
    }, true);
    window.addEventListener('scroll', trackAsk, { passive: true });
    // A new width (rotation, window resize) can hide or reveal elements and changes where
    // everything is. A new height alone is the phone's address bar sliding — ignore it,
    // or the page would be scrolled back under the visitor's finger.
    window.addEventListener('resize', () => {
      trackAsk();
      if (!active || busy || root.clientWidth === lastW) return;
      lastW = root.clientWidth;
      const el = steps[at].el;
      steps = collect();
      if (!steps.length) { close(); return; }
      at = Math.max(0, steps.findIndex(s => s.el === el));
      ui.hole.classList.remove('is-lit');
      ui.card.classList.remove('is-in');
      lay();
      light();
    }, { passive: true });
  }
  initHelp();

  // ===== UI LAYER (redesign 2026-12-01) =====
  // Runs only on redesigned pages: <html class="ui"> + css/tokens.css + css/ui.css (rules:
  // design/MASTER.md). What it does — transform / opacity only, nothing when MOTION_OK is false
  // except the always-needed placing:
  //  - the navbar: a pill with a thin blue glow line glides between the hovered / focused links
  //    (.nv-ind, one element) and cross-fades with the current page's own pill;
  //    the bar turns into a floating island after 40px of scroll (.ui-nav.is-island);
  //  - cards (.fx-card): the cursor spotlight + border light and a <= 6° tilt (mouse only), a soft
  //    ripple under a finger (.fx-press), magnetic primary buttons (mouse only);
  //  - numbers that count up (data-to) and bars that fill (.ui-bar) when they scroll into view;
  //  - the swoosh under the hero word (uiMark).
  const UI_PAGE = document.documentElement.classList.contains('ui');
  // test switch for Musa's pick of the button motion (NEXT_MESSAGE_12 §2): ?cta=press|edge|sheen, press by default
  try { const c = new URLSearchParams(location.search).get('cta'); if (/^(edge|sheen)$/.test(c)) document.documentElement.dataset.cta = c; } catch (e) {}
  const FINE_POINTER = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let uiScanned = false, uiIO = null;

  function uiNavIndicator() {
    const links = $('#navLinks');
    if (!links) return;
    const ind = document.createElement('span');
    ind.className = 'nv-ind';
    ind.setAttribute('aria-hidden', 'true');
    links.insertBefore(ind, links.firstChild);
    // the current page's pill is CSS (.nav-link.active / .nv-cur, ui.css); this one fades in at the first
    // hovered / focused link, glides between links, and fades out when the pointer and the focus are gone
    let at = null;
    const place = (a, glide) => {
      at = a;
      ind.classList.toggle('is-gliding', glide);
      ind.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
      ind.style.width = a.offsetWidth + 'px';
      ind.style.height = a.offsetHeight + 'px';
      if (!glide) void ind.offsetWidth;
    };
    const show = a => {
      if (!a || !a.offsetWidth || a === at) return;
      place(a, !!at);
      ind.classList.add('is-on');
      links.classList.add('is-hovering');
    };
    const hide = () => { at = null; ind.classList.remove('is-on'); links.classList.remove('is-hovering'); };
    const settle = () => { const a = links.querySelector('.nav-link:hover') || links.querySelector('.nav-link:focus-visible'); a ? show(a) : hide(); };
    const measure = () => { if (at) at.offsetWidth ? place(at, false) : hide(); };
    const over = e => show(e.target.closest('.nav-link'));
    links.addEventListener('mouseover', over);
    links.addEventListener('focusin', over);
    links.addEventListener('mouseleave', settle);
    links.addEventListener('focusout', () => setTimeout(settle, 0));
    new ResizeObserver(measure).observe(links);   // the links change width with the window, the language and when the font arrives
  }

  function uiNavIsland() {
    const nav = $('.ui-nav');
    if (!nav) return;
    // a 1px marker 40px down the page: once it leaves the screen the bar becomes the island (no scroll listener)
    const mark = document.createElement('i');
    mark.setAttribute('aria-hidden', 'true');
    mark.style.cssText = 'position:absolute;top:40px;left:0;width:1px;height:1px;pointer-events:none;visibility:hidden';
    document.body.prepend(mark);
    if (!('IntersectionObserver' in window)) { nav.classList.toggle('is-island', scrollY > 40); return; }
    new IntersectionObserver(([e]) => nav.classList.toggle('is-island', !e.isIntersecting)).observe(mark);
  }

  // NEXT_MESSAGE_13 §3 — the page rests: every infinite animation pauses while its element is off-screen
  // (one shared IntersectionObserver; at most 2 floating 3D objects move at once) and all of them pause
  // in a hidden tab (ui.css: .anim-off, html.tab-hidden). New ones are picked up on animationstart.
  function uiAnimRest() {
    const d = document.documentElement;
    document.addEventListener('visibilitychange', () => d.classList.toggle('tab-hidden', document.hidden));
    if (!document.getAnimations || !('IntersectionObserver' in window)) return;
    const seen = new WeakSet(), shown = new Set(), all = new Set();
    const apply = () => {
      const floats = [...shown].filter(el => el.closest('.ui-obj')).sort((a, b) => a.compareDocumentPosition(b) & 2 ? 1 : -1);
      all.forEach(el => el.classList.toggle('anim-off', !shown.has(el) || floats.indexOf(el) > 1));
    };
    const io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? shown.add(e.target) : shown.delete(e.target)); apply(); });
    let raf = 0;
    const scan = () => {
      raf = 0;
      document.getAnimations().forEach(a => {
        const ef = a.effect, el = ef && ef.target;
        if (!el || seen.has(el) || ef.getTiming().iterations !== Infinity) return;
        seen.add(el); all.add(el); io.observe(el);
      });
    };
    document.addEventListener('animationstart', () => { if (!raf) raf = requestAnimationFrame(scan); }, true);
    scan();
  }

  // the cursor: spotlight + border light + tilt on the card under it, a pull on primary buttons
  function uiPointer() {
    let card = null, rect = null, ev = null, raf = 0;
    const leaveCard = () => { if (!card) return; card.classList.remove('fx-hot'); card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); card = null; };
    const frame = () => {
      raf = 0;
      const e = ev, c = e.target.closest && e.target.closest('.fx-card');
      if (c !== card) { leaveCard(); if (c) { card = c; rect = null; c.classList.add('fx-hot'); } }
      if (card) {
        if (!rect) rect = card.getBoundingClientRect();   // read here, never in the scroll handler
        const x = e.clientX - rect.left, y = e.clientY - rect.top;
        const max = card.classList.contains('fx-flat') ? 0 : rect.width > 520 ? 3 : 6;   // wide cards tilt less, fields not at all
        card.style.setProperty('--sx', x + 'px'); card.style.setProperty('--sy', y + 'px');
        card.style.setProperty('--rx', ((0.5 - y / rect.height) * 2 * max).toFixed(2) + 'deg');
        card.style.setProperty('--ry', ((x / rect.width - 0.5) * 2 * max).toFixed(2) + 'deg');
      }
    };   // buttons no longer follow the cursor (Musa, NEXT_MESSAGE_12): their motion is CSS only (ui.css 5b2)
    document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; ev = e; if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
    document.addEventListener('pointerleave', leaveCard);
    addEventListener('scroll', () => { rect = null; }, { passive: true });   // stale after a scroll: measured again on the next move
  }

  // a soft ripple from the finger (touch / pen); the press scale itself is CSS (:active)
  function uiRipple() {
    document.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      const el = e.target.closest('.fx-press');
      if (!el) return;
      const host = el.querySelector(':scope > .fx-clip') || el, r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
      const rp = document.createElement('i');
      rp.className = 'fx-ripple';
      rp.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
      host.appendChild(rp);
      rp.addEventListener('animationend', () => rp.remove());
    }, { passive: true });
  }

  function uiCountUp(el) {
    const to = +el.dataset.to, suf = el.dataset.suffix || '', t0 = performance.now(), dur = 900 + Math.min(600, to);
    if (!to) return;
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtNum(Math.round(to * e)) + suf; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  // numbers count up and bars fill when they scroll into view — once; a redraw (language switch,
  // cloud sync) shows the final values at once
  function uiScan() {
    if (!UI_PAGE || !MOTION_OK || !('IntersectionObserver' in window)) return;
    const els = $$('.ui-bar, [data-to]');
    if (uiScanned) { els.forEach(el => el.classList.add('is-in')); return; }
    uiScanned = true;
    $$('[data-to]').forEach(el => { if (+el.dataset.to) el.textContent = fmtNum(0) + (el.dataset.suffix || ''); });
    uiIO = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      uiIO.unobserve(en.target);
      en.target.classList.add('is-in');
      if (en.target.matches('[data-to]')) uiCountUp(en.target);
    }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => uiIO.observe(el));
  }

  // "Qaraqalpaq" in the hero gets a swoosh under it (NEXT_MESSAGE_21 §2, css/ui.css): it draws in
  // ~300 ms after the FIRST PAINT (a timer, never an animationend) on the studio light's visits
  // (html.light-play: first visit of a session, a reload; never with reduced motion); otherwise, and
  // after a language switch rewrote the headline, it is simply there
  function uiMark() {
    const a = $('.h-hero .hero-accent');
    if (!a || a.querySelector('.hl-swoosh')) return;
    a.insertAdjacentHTML('beforeend', `<svg class="hl-swoosh" viewBox="0 0 1000 24.5" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="hlInk"><stop offset="0"/><stop offset="1"/></linearGradient><mask id="hlDraw" maskUnits="userSpaceOnUse" x="-20" y="-20" width="1040" height="65"><path pathLength="1" d="M0 9C333 9 667 23 1000 6"/></mask></defs><path fill="url(#hlInk)" mask="url(#hlDraw)" d="M2.3 6.65C333 6.5 667 6.5 997.7 3.5Q1002 5.9 997.7 8.2C667 40.3 333 10.9 2.3 11.2Q-2 8.9 2.3 6.65Z"/></svg>`);
    if (uiMark.played || !document.documentElement.classList.contains('light-play')) return;
    uiMark.played = true;
    const fp = (performance.getEntriesByName('first-paint')[0] || {}).startTime;
    a.style.setProperty('--hl-delay', Math.round(Math.max(0, (fp == null ? performance.now() : fp) + 300 - performance.now())) + 'ms');
    a.classList.add('hl-play');
  }

  // the theme (sun / moon button, #uiTheme): the head script already set <html data-theme> before
  // the first paint; a click switches and REMEMBERS the choice (qaraqalpaq_theme); without a choice
  // the page follows the system setting live. A 200 ms colour change (html.theme-anim), none on load.
  function uiTheme() {
    const d = document.documentElement, btns = $$('.ui-theme');   // the header's, the phone sheet's
    const meta = $('meta[name="theme-color"]');
    const label = () => btns.forEach(b => b.setAttribute('aria-label', t(d.dataset.theme === 'light' ? 'a11y.toDark' : 'a11y.toLight')));
    const apply = (theme, animate) => {
      if (animate && MOTION_OK) { d.classList.add('theme-anim'); clearTimeout(apply.t); apply.t = setTimeout(() => d.classList.remove('theme-anim'), 260); }
      d.setAttribute('data-theme', theme);
      if (meta) meta.content = getComputedStyle(d).getPropertyValue('--bg').trim();   // = the theme's --bg (?bg=2 included)
      label();
    };
    label();
    LANG_REDRAW.push(label);
    btns.forEach(b => b.addEventListener('click', () => {
      const next = d.dataset.theme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem('qaraqalpaq_theme', next); } catch (e) {}
      apply(next, true);
    }));
    const sys = matchMedia('(prefers-color-scheme: light)');
    const follow = () => { let saved = null; try { saved = localStorage.getItem('qaraqalpaq_theme'); } catch (e) {} if (saved !== 'light' && saved !== 'dark') apply(sys.matches ? 'light' : 'dark', true); };
    if (sys.addEventListener) sys.addEventListener('change', follow);
  }

  // "Try the Translator" (data-cta="translator", css/ui.css 5b): a smooth scroll to the translator,
  // the input gets focus, ONE blue pulse on the panel's border; reduced motion: jump, focus, no pulse.
  function uiCta() {
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-cta="translator"]');
      const panel = $('#translator'), input = $('#translatorInput');
      if (!b || !panel || !input) return;
      e.preventDefault();
      input.focus({ preventScroll: true });
      const r = panel.getBoundingClientRect(), seen = r.top >= 64 && r.bottom <= innerHeight;
      if (!seen) panel.scrollIntoView({ behavior: MOTION_OK ? 'smooth' : 'instant', block: 'center' });
      if (!MOTION_OK) return;
      const box = panel;
      let done = false;
      const pulse = () => { if (done) return; done = true; box.classList.remove('is-pulse'); void box.offsetWidth; box.classList.add('is-pulse'); setTimeout(() => box.classList.remove('is-pulse'), 900); };
      if (seen) { pulse(); return; }
      if ('onscrollend' in window) addEventListener('scrollend', pulse, { once: true });
      setTimeout(pulse, 900);   // no scrollend (Safari) or nothing to scroll
    });
  }

  function initUiLayer() {
    uiTheme();
    uiCta();
    if (MOTION_OK) document.documentElement.classList.add('fx-on');
    uiNavIndicator();
    uiNavIsland();
    uiAnimRest();
    if (FINE_POINTER && MOTION_OK) uiPointer();
    if (MOTION_OK) uiRipple();
    uiMark();
    LANG_REDRAW.push(uiMark);   // the headline is rewritten on a language switch: the swoosh comes back drawn
  }
  if (UI_PAGE) initUiLayer();
const HOME_CATS = [['Basic Phrases', 'carnelian'], ['Animal World', 'amber'], ['Food & Drinks', 'coral'], ['Numbers', 'lapis'], ['Nature, Weather & Geography', 'turquoise'], ['Anatomy & Human Body', 'jade']];
  const HOME_LETTERS = ['á', 'ǵ', 'ı', 'ń', 'ó', 'ú'];
  // a row of letter keys that type into a field at the caret (the dictionary's search, the translator). The field
  // keeps the focus, so a phone's keyboard stays open. capitals = a capital at the start of a sentence
  function letterKeys(row, input, capitals) {
    const draw = () => setHTML(row, HOME_LETTERS.map(l => `<button type="button" class="ui-key fx-press" data-letter="${l}" lang="kaa" aria-label="${escapeAttr(t(capitals ? 'h.lettersAria' : 'dc.lettersAria', { l }))}"><span class="chrome-t">${l}</span></button>`).join(''));
    draw();
    LANG_REDRAW.push(draw);
    row.addEventListener('mousedown', e => { if (e.target.closest('[data-letter]')) e.preventDefault(); });   // the focus stays in the field
    row.addEventListener('click', e => {
      const k = e.target.closest('[data-letter]');
      if (!k) return;
      const l = k.dataset.letter, start = capitals && /(^|[.!?…]\s|\n)\s*$/.test(input.value.slice(0, input.selectionStart));
      input.setRangeText(start ? upKaa(l) : l, input.selectionStart, input.selectionEnd, 'end');
      input.focus({ preventScroll: true });
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  // 3dicons.co "Premium" renders (CC0), trimmed to 300px WebP; css turns them black + silver
  const OBJ_SIZE = { bookmark: [200, 300], bulb: [300, 294], calendar: [254, 300], 'chat-bubble': [300, 272], 'chat-text': [300, 288], copy: [233, 300], fire: [231, 300], headphone: [292, 300], notebook: [272, 300], pencil: [155, 300], trophy: [229, 300], zoom: [220, 300] };
  const obj3d = (name, cls, eager) => `<span class="ui-obj${cls ? ' ' + cls : ''}" aria-hidden="true"><img src="public/3d/${name}.webp" width="${OBJ_SIZE[name][0]}" height="${OBJ_SIZE[name][1]}" alt="" decoding="async"${eager ? '' : ' loading="lazy"'}></span>`;
  const FX_LAYERS = '<span class="fx-clip" aria-hidden="true"><i class="fx-spot"></i><i class="fx-edge"><i></i></i></span>';
  const uiTile = (name, size, jewel) => `<span class="ui-tile"${jewel ? ` data-jewel="${jewel}"` : ''}${size ? ` style="--s:${size}px"` : ''} aria-hidden="true">${bigIcon(name)}</span>`;
  // the six Karakalpak letters in a word: ONLY their colour changes (css .kl)
  // function declarations (hoisted): avatarHTML calls them while app.js is still starting up — as const they
  // threw for every signed-in visitor (TDZ) and stopped the whole script
  function klHtml(s) { return escapeHtml(s).replace(/[áǵıńóúÁǴÍŃÓÚ]/g, m => `<span class="kl">${m}</span>`); }
  function upKaa(c) { return c === 'ı' ? 'Í' : c.toUpperCase(); }   // Karakalpak capital of ı is Í
  const posOf = c => (/verb/i.test(c) ? 'verb' : /adjective/i.test(c) ? 'adjective' : /^numbers$/i.test(c) ? 'numeral' : /phrase/i.test(c) ? 'phrase' : null);
  // counts per topic + the recommended topic ("the topic you are on"): started and unfinished
  // with the most learned; nothing started yet → Basic Phrases
  function homeTopics() {
    const learned = PROGRESS.learned || {};
    const count = {}, learnedIn = {}, samples = {}, byCat = {};
    WORDS.forEach(w => {
      count[w.category] = (count[w.category] || 0) + 1;
      (byCat[w.category] = byCat[w.category] || []).push(w);
      if (learned[wordId(w)]) learnedIn[w.category] = (learnedIn[w.category] || 0) + 1;
      const s = (samples[w.category] = samples[w.category] || []);
      if (s.length < 3 && w.kk.length <= 11 && !/[!?.,]/.test(w.kk)) s.push(w);
    });
    let rec = count['Basic Phrases'] ? 'Basic Phrases' : CATEGORIES[0], recL = 0;
    Object.keys(count).forEach(k => { const l = learnedIn[k] || 0; if (l > recL && l < count[k]) { rec = k; recL = l; } });
    return { count, learnedIn, samples, byCat, rec };
  }

  // ===== UTIL =====
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function escapeAttr(s) { return escapeHtml(s); }
