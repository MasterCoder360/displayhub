/**
 * Finds surahs from spoken or typed names, numbers and common aliases.
 * Pure functions only, so the same logic powers voice and typed input.
 */

export const SURAH_ALIASES = {
  1: ['fatiha', 'fatihah', 'faatiha', 'fathea', 'opening', 'alhamd', 'hamd'],
  2: ['baqara', 'baqarah', 'bakara', 'bakarah', 'baqra', 'bakrah', 'cow'],
  3: ['aal imran', 'al imran', 'imran', 'imraan', 'family of imran', 'family imran'],
  4: ['nisa', 'nisaa', 'nissa', 'women'],
  5: ['maida', 'maidah', 'maaida', 'mayda', 'table', 'table spread'],
  6: ['anam', 'anaam', 'an am', 'cattle', 'livestock'],
  7: ['araf', 'araaf', 'heights', 'purgatory'],
  8: ['anfal', 'anfaal', 'spoils', 'spoils of war'],
  9: ['tawba', 'tawbah', 'tauba', 'repentance'],
  10: ['yunus', 'younus', 'younes', 'yunas', 'jonah'],
  11: ['hud', 'hood'],
  12: ['yusuf', 'yousuf', 'yousaf', 'yusaf', 'yosef', 'joseph'],
  13: ['rad', 'raad', 'thunder'],
  14: ['ibrahim', 'ibraheem', 'abraham'],
  15: ['hijr', 'hijar', 'hejr', 'stone land', 'rocky tract'],
  16: ['nahl', 'nahal', 'bee', 'bees'],
  17: ['isra', 'israa', 'night journey', 'children of israel', 'bani israil'],
  18: [
    'kahf', 'kahaf', 'kahif', 'cave', 'alcaf', 'al caf', 'al calf', 'al cough',
    'alcoff', 'alcof', 'al kaff', 'al kaf', 'alkaf', 'alkahf', 'alkahaf',
    'cough', 'calf', 'caf',
  ],
  19: ['maryam', 'mariam', 'maryum', 'mary'],
  20: ['taha', 'ta ha', 'taa haa', 'tahaa'],
  21: ['anbiya', 'ambiya', 'anbiyaa', 'prophets'],
  22: ['hajj', 'haj', 'pilgrimage'],
  23: ['muminun', 'muminoon', 'mumineen', 'mominun', 'believers'],
  24: ['nur', 'noor', 'light'],
  25: ['furqan', 'furqaan', 'furkaan', 'criterion', 'discrimination'],
  26: ['shuara', 'shuaraa', 'poets'],
  27: ['naml', 'namal', 'ant', 'ants'],
  28: ['qasas', 'qisas', 'kisas', 'stories', 'narration'],
  29: ['ankabut', 'ankaboot', 'spider', 'spiders'],
  30: ['rum', 'room', 'romans', 'byzantines', 'rome'],
  31: ['luqman', 'luqmaan', 'lokman'],
  32: ['sajda', 'sajdah', 'prostration'],
  33: ['ahzab', 'ahzaab', 'confederates', 'coalition', 'clans'],
  34: ['saba', 'sabah', 'sabaa', 'sheba'],
  35: ['fatir', 'faatir', 'originator', 'creator', 'angels'],
  36: ['yaseen', 'yasin', 'ya seen', 'yaa seen', 'ya sin', 'yasen'],
  37: ['saffat', 'saaffaat', 'safat', 'those who set the ranks', 'ranged in rows'],
  38: ['sad', 'saad', 'swad'],
  39: ['zumar', 'zomer', 'zomar', 'troops', 'groups', 'crowds'],
  40: ['ghafir', 'gaffir', 'ghaafir', 'forgiver', 'believer'],
  41: ['fussilat', 'fusilat', 'explained in detail', 'clearly explained'],
  42: ['shura', 'shoora', 'shuraa', 'consultation'],
  43: ['zukhruf', 'zukhroof', 'gold', 'ornaments of gold', 'luxury'],
  44: ['dukhan', 'dukhaan', 'smoke'],
  45: ['jathiya', 'jaathiya', 'jasiya', 'crouching', 'kneeling'],
  46: ['ahqaf', 'ahqaaf', 'sand dunes', 'dunes'],
  47: ['muhammad', 'mohammad', 'mohammed', 'mohamed', 'muhammed'],
  48: ['fath', 'victory', 'conquest'],
  49: ['hujurat', 'hujuraat', 'hujraat', 'rooms', 'chambers', 'apartments'],
  50: ['qaf', 'qaaf', 'qaff', 'kauf', 'quaff'],
  51: ['dhariyat', 'dhaariyat', 'dhariyaat', 'zariyat', 'winds that scatter', 'scattering winds'],
  52: ['tur', 'toor', 'mount', 'mount sinai'],
  53: ['najm', 'najam', 'star'],
  54: ['qamar', 'kamar', 'qamr', 'moon'],
  55: ['rahman', 'rahmaan', 'rehman', 'rehmaan', 'most merciful', 'most gracious', 'most beneficent'],
  56: ['waqia', 'waqiah', 'waqiya', 'wakiya', 'event', 'inevitable'],
  57: ['hadid', 'hadeed', 'iron'],
  58: ['mujadila', 'mujadilah', 'mujaadila', 'dispute', 'pleading', 'woman who pleads'],
  59: ['hashr', 'hashar', 'exile', 'banishment', 'gathering'],
  60: ['mumtahana', 'mumtahanah', 'mumtahina', 'examined', 'tested', 'woman to be examined'],
  61: ['saff', 'saf', 'ranks', 'battle array'],
  62: ['jumuah', 'jumua', 'juma', 'jumma', 'friday', 'congregation'],
  63: ['munafiqun', 'munafiqoon', 'munafiqeen', 'hypocrites'],
  64: ['taghabun', 'taghaabun', 'mutual loss', 'mutual disillusion', 'mutual neglect'],
  65: ['talaq', 'talaaq', 'divorce'],
  66: ['tahrim', 'tahreem', 'prohibition', 'banning'],
  67: ['mulk', 'mulq', 'kingdom', 'dominion', 'sovereignty', 'tabarak', 'tabaaraka'],
  68: ['qalam', 'kalam', 'qalm', 'pen'],
  69: ['haqqa', 'haqqah', 'haqa', 'hagga', 'reality', 'inevitable reality'],
  70: ['maarij', 'marij', 'ways of ascent', 'ascending stairways', 'stairways'],
  71: ['nuh', 'nooh', 'noah'],
  72: ['jinn', 'jin', 'jinns'],
  73: ['muzzammil', 'muzammil', 'muzamil', 'enwrapped', 'wrapped in garments'],
  74: ['muddathir', 'muddaththir', 'mudassir', 'mudasir', 'enveloped', 'cloaked'],
  75: ['qiyama', 'qiyamah', 'qiyaama', 'resurrection'],
  76: ['insan', 'insaan', 'dahr', 'man', 'human'],
  77: ['mursalat', 'mursalaat', 'those sent forth', 'emissaries', 'sent forth'],
  78: ['naba', 'nabaa', 'news', 'tidings', 'great news'],
  79: ['naziat', 'naaziaat', 'naziyaat', 'those who drag forth', 'pluckers'],
  80: ['abasa', 'abas', 'he frowned', 'frowned'],
  81: ['takwir', 'takweer', 'folding up', 'overthrowing', 'winding up'],
  82: ['infitar', 'infitaar', 'cleaving', 'breaking apart', 'bursting open'],
  83: ['mutaffifin', 'mutaffifeen', 'mutaffifun', 'defrauding', 'those who give less', 'giving short measure'],
  84: ['inshiqaq', 'inshiqaaq', 'splitting open', 'splitting', 'tearing apart'],
  85: ['buruj', 'burooj', 'buroj', 'constellations', 'great constellations', 'towers'],
  86: ['tariq', 'taariq', 'night comer', 'night visitor', 'piercing star', 'morning star'],
  87: ['ala', 'aala', 'most high', 'the highest'],
  88: ['ghashiya', 'ghaashiya', 'ghashiyah', 'overwhelming', 'covering', 'calamity'],
  89: ['fajr', 'fajar', 'dawn', 'daybreak'],
  90: ['balad', 'city', 'land', 'country'],
  91: ['shams', 'sun'],
  92: ['layl', 'lail', 'night'],
  93: ['duha', 'duhaa', 'morning brightness', 'morning hours', 'forenoon'],
  94: ['sharh', 'inshirah', 'expand', 'relief', 'expansion', 'opening up'],
  95: ['tin', 'teen', 'fig', 'figs'],
  96: ['alaq', 'clot', 'clots', 'clinging form'],
  97: ['qadr', 'kadr', 'qadar', 'power', 'decree', 'night of decree', 'night of power'],
  98: ['bayyina', 'bayyinah', 'baiyina', 'bayenah', 'clear proof', 'evidence', 'clear evidence'],
  99: ['zalzala', 'zalzalah', 'zilzal', 'earthquake', 'quaking'],
  100: ['adiyat', 'aadiyaat', 'adiyaat', 'steeds', 'chargers', 'horses', 'running horses'],
  101: ['qaria', 'qariah', 'kaaria', 'qareah', 'calamity', 'striking calamity', 'great calamity'],
  102: ['takathur', 'takaathur', 'takasur', 'rivalry', 'competition', 'abundance', 'rivalry in wealth'],
  103: ['asr', 'asar', 'time', 'declining day', 'passage of time', 'afternoon'],
  104: ['humaza', 'humazah', 'slanderer', 'traducer', 'backbiter', 'scandal monger'],
  105: ['fil', 'feel', 'elephant'],
  106: ['quraysh', 'quraish', 'kuraish', 'quresh', 'qureish'],
  107: ['maun', 'maoon', 'small kindnesses', 'assistance', 'neighborly needs', 'small aid'],
  108: ['kawthar', 'kauther', 'kausar', 'kawser', 'abundance', 'river in paradise'],
  109: ['kafirun', 'kaafiroon', 'kafiroon', 'kafiroon', 'disbelievers', 'unbelievers'],
  110: ['nasr', 'victory', 'divine support', 'help'],
  111: ['masad', 'lahab', 'palm fiber', 'flame', 'fibre', 'thorny rope'],
  112: ['ikhlas', 'ikhlaas', 'sincerity', 'purity', 'oneness', 'tawheed', 'tawhid'],
  113: ['falaq', 'falak', 'daybreak', 'dawn', 'split'],
  114: ['nas', 'naas', 'nass', 'mankind', 'people', 'humankind'],
};

export const ARABIC_ALIASES = {
  1: ['الفاتحه', 'الحمد', 'ام الكتاب', 'السبع المثاني'],
  3: ['ال عمران', 'عمران'],
  9: ['التوبه', 'براءه'],
  18: ['الكهف'],
  20: ['طه'],
  36: ['يس', 'يسين'],
  38: ['ص'],
  50: ['ق'],
  56: ['الواقعه'],
  67: ['الملك', 'تبارك'],
  68: ['القلم', 'نون'],
  76: ['الانسان', 'الدهر'],
  78: ['النبأ', 'عم', 'عم يتساءلون'],
  87: ['الاعلي', 'سبح'],
  93: ['الضحي'],
  94: ['الشرح', 'الانشراح', 'الم نشرح'],
  96: ['العلق', 'علق'],
  107: ['الماعون', 'الدين', 'ارايت'],
  109: ['الكافرون', 'الكافرين', 'قل يا ايها الكافرون'],
  110: ['النصر', 'اذا جاء نصر الله'],
  111: ['المسد', 'اللهب', 'تبت', 'تبت يدا'],
  112: ['الاخلاص', 'قل هو الله احد', 'التوحيد'],
  113: ['الفلق', 'قل اعوذ برب الفلق'],
  114: ['الناس', 'قل اعوذ برب الناس', 'المعوذتين'],
};

const LATIN_ARTICLES = new Set([
  'al', 'an', 'ar', 'as', 'at', 'ash', 'adh', 'az', 'ath', 'ad', 'ass',
]);

const LATIN_STOPWORDS = new Set([
  'surah', 'sura', 'surat', 'surahs', 'chapter', 'play', 'start', 'open', 'read',
  'recite', 'put', 'on', 'please', 'now', 'for', 'me', 'i', 'id', 'want',
  'wanna', 'would', 'like', 'hear', 'listen', 'to', 'the', 'of', 'number', 'no',
  'holy', 'quran', 'koran', 'from', 'some', 'can', 'you', 'could', 'with', 'my',
  'device', 'display', 'audio', 'recitation', 'that', 'this', 'it', 'is',
  'called', 'named', 'lets', 'let', 'us', 'we', 'go', 'tell', 'about', 'whats',
  'thats', 'pls', 'plz',
]);

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g;

const ARABIC_STOPWORDS = new Set([
  'سوره', 'سورت', 'صوره', 'شغل', 'شغلي', 'اسمع', 'استمع', 'لي', 'لو', 'سمحت',
  'فضلك', 'رقم', 'القران', 'قران', 'الكريم', 'اريد', 'ابي', 'ابغي', 'عن', 'من',
  'اقرا',
]);

const NUMBER_UNITS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};

const NUMBER_TENS = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90,
};

function stripLatinDiacritics(value) {
  let s = String(value).toLowerCase();
  try {
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  } catch {
    /* old engine without normalize */
  }
  return s;
}

function basicLatin(value) {
  return stripLatinDiacritics(value)
    .replace(/['’`´]/g, '')
    .replace(/[-–—_]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function foldToken(token) {
  return token
    .replace(/aa+/g, 'a')
    .replace(/ee+/g, 'i')
    .replace(/oo+/g, 'u')
    .replace(/ou/g, 'u');
}

function dedupeForms(forms) {
  const seen = new Set();
  const out = [];
  for (const form of forms) {
    const key = `${form.spaced}|${form.compact}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(form);
  }
  return out;
}

function addForm(out, tokens) {
  if (!tokens.length) return;
  const spaced = tokens.join(' ');
  out.push({ spaced, compact: spaced.replace(/\s+/g, ''), tokens });
}

function latinForms(value) {
  const base = basicLatin(value);
  if (!base) return [];
  const tokens = base.split(' ').filter((t) => t && !LATIN_STOPWORDS.has(t));
  if (!tokens.length) return [];

  const groups = [tokens];
  if (tokens.length > 1 && LATIN_ARTICLES.has(tokens[0])) {
    groups.push(tokens.slice(1));
  }

  const out = [];
  for (const group of groups) {
    addForm(out, group);
    const folded = group.map(foldToken);
    if (folded.join(' ') !== group.join(' ')) addForm(out, folded);
  }
  return dedupeForms(out);
}

function normalizeArabicTokens(value) {
  let s = String(value);
  s = s.replace(ARABIC_DIACRITICS, '');
  s = s
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ء/g, '');
  s = s.replace(/[^\u0600-\u06FF\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return [];
  return s.split(' ').filter((t) => t && !ARABIC_STOPWORDS.has(t));
}

function stripArabicArticle(token) {
  if (token.length > 3 && token.startsWith('ال')) return token.slice(2);
  return token;
}

function arabicForms(value) {
  const tokens = normalizeArabicTokens(value);
  if (!tokens.length) return [];
  const out = [];
  addForm(out, tokens);
  const withoutArticle = tokens.map(stripArabicArticle);
  if (withoutArticle.some((t, i) => t !== tokens[i])) addForm(out, withoutArticle);
  return dedupeForms(out);
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = new Array(b.length + 1);
  let current = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) previous[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    const swap = previous;
    previous = current;
    current = swap;
  }
  return previous[b.length];
}

function similarity(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

function fuzzyScore(sim) {
  if (sim >= 0.78) return 0.68 + (sim - 0.78) * 1.1;
  return sim * 0.82;
}

function scoreForms(queryForms, entryForms, minContains) {
  let best = 0;
  for (const q of queryForms) {
    for (const a of entryForms) {
      if (q.compact === a.compact) return 1;
      if (a.compact.length >= minContains && q.compact.includes(a.compact)) {
        best = Math.max(best, 0.96);
      }
      if (
        a.tokens.length >= 2 &&
        q.tokens.length >= a.tokens.length &&
        a.tokens.every((t) => q.tokens.includes(t))
      ) {
        best = Math.max(best, 0.94);
      }
      const whole = similarity(q.compact, a.compact);
      if (whole > 0.6) best = Math.max(best, fuzzyScore(whole));
      if (q.tokens.length > 1 && a.compact.length >= 3) {
        for (const token of q.tokens) {
          if (token.length < 3) continue;
          const single = similarity(token, a.compact);
          if (single > 0.6) best = Math.max(best, fuzzyScore(single));
        }
        for (let i = 0; i < q.tokens.length - 1; i += 1) {
          const pair = q.tokens[i] + q.tokens[i + 1];
          if (pair.length < 4) continue;
          const joined = similarity(pair, a.compact);
          if (joined > 0.6) best = Math.max(best, fuzzyScore(joined));
        }
      }
    }
  }
  return best;
}

const NUMBER_WORD_SET = new Set([
  ...Object.keys(NUMBER_UNITS),
  ...Object.keys(NUMBER_TENS),
  'hundred',
]);

function parseNumberFromTicket(value) {
  const text = String(value);
  const digits = text.match(/\d{1,3}/);
  if (digits) {
    const n = Number(digits[0]);
    if (n >= 1 && n <= 114) return n;
  }

  const hasCue = /\b(surah|sura|surat|surahs|chapter|number)\b/i.test(text);
  const tokens = basicLatin(text).split(' ').filter(Boolean);
  const isFiller = (token) => !token || LATIN_STOPWORDS.has(token) || LATIN_ARTICLES.has(token) || token === 'and';

  let i = 0;
  while (i < tokens.length) {
    if (!NUMBER_WORD_SET.has(tokens[i])) {
      i += 1;
      continue;
    }
    let j = i;
    let current = 0;
    while (j < tokens.length) {
      const token = tokens[j];
      if (Object.prototype.hasOwnProperty.call(NUMBER_UNITS, token)) {
        current += NUMBER_UNITS[token];
      } else if (Object.prototype.hasOwnProperty.call(NUMBER_TENS, token)) {
        current += NUMBER_TENS[token];
      } else if (token === 'hundred') {
        current = Math.max(1, current) * 100;
      } else if (token === 'and' && j > i) {
        j += 1;
        continue;
      } else {
        break;
      }
      j += 1;
    }
    if (current >= 1 && current <= 114) {
      const before = tokens.slice(0, i).filter((t) => !isFiller(t));
      const after = tokens.slice(j).filter((t) => !isFiller(t));
      // Reject stray hits such as "another one" or "give me one more".
      if (hasCue || before.length + after.length === 0) return current;
    }
    i = j > i ? j : i + 1;
  }
  return null;
}

const indexCache = new WeakMap();

function buildIndex(surahs) {
  return surahs.map((surah) => {
    const latinRaw = [
      surah.englishName,
      surah.englishNameTranslation,
      ...(SURAH_ALIASES[surah.number] || []),
    ];
    const arabicRaw = [surah.name, ...(ARABIC_ALIASES[surah.number] || [])];

    const latinAll = [];
    for (const raw of latinRaw) latinAll.push(...latinForms(raw));
    const arabicAll = [];
    for (const raw of arabicRaw) arabicAll.push(...arabicForms(raw));

    return {
      surah,
      latinForms: dedupeForms(latinAll),
      arabicForms: dedupeForms(arabicAll),
    };
  });
}

function getIndex(surahs) {
  if (!Array.isArray(surahs) || !surahs.length) return [];
  let index = indexCache.get(surahs);
  if (!index) {
    index = buildIndex(surahs);
    indexCache.set(surahs, index);
  }
  return index;
}

/**
 * Match a full transcript or typed text.
 * Returns { confident, best, candidates, number }.
 */
export function matchSurah(surahs, rawText) {
  const raw = String(rawText ?? '').trim();
  const empty = { confident: false, best: null, candidates: [], number: null };
  if (!raw || !Array.isArray(surahs) || !surahs.length) return empty;

  const number = parseNumberFromTicket(raw);
  const byNumber = number ? surahs.find((s) => s.number === number) || null : null;
  const latin = latinForms(raw);
  const arabic = arabicForms(raw);

  const scored = getIndex(surahs)
    .map((entry) => ({
      surah: entry.surah,
      score: Math.max(
        latin.length ? scoreForms(latin, entry.latinForms, 4) : 0,
        arabic.length ? scoreForms(arabic, entry.arabicForms, 3) : 0
      ),
    }))
    .filter((item) => item.score >= 0.45)
    .sort((a, b) => b.score - a.score || a.surah.number - b.surah.number);

  const top = scored[0] || null;
  const second = scored[1] || null;
  let confident = false;
  let best = null;

  if (top) {
    if (top.score >= 0.999) {
      confident = !second || second.score < 0.999;
    } else if (top.score >= 0.9) {
      confident = !second || second.score < 0.9 || top.score - second.score >= 0.045;
    } else if (top.score >= 0.68) {
      confident = !second || top.score - second.score >= 0.03;
    }
    if (confident) best = top.surah;
  }

  // A spoken or typed number wins over non-exact name guesses.
  // This avoids false positives such as "eighteen" matching "teen" (At-Tin).
  if (byNumber && (!top || top.score < 0.999)) {
    confident = true;
    best = byNumber;
  }

  let candidates = scored.slice(0, 5).map((item) => ({ surah: item.surah, score: item.score }));
  if (byNumber && !candidates.some((c) => c.surah.number === byNumber.number)) {
    candidates.push({ surah: byNumber, score: 0.65 });
  }
  if (best === byNumber && byNumber) {
    candidates = [
      { surah: byNumber, score: 1 },
      ...candidates.filter((c) => c.surah.number !== byNumber.number),
    ];
  }

  return { confident, best: confident ? best : null, candidates, number: byNumber };
}

/** Suggestions for typed input, from exact matches down to partial name matches. */
export function suggestSurahs(surahs, rawText, limit = 6) {
  const raw = String(rawText ?? '').trim();
  if (!raw || !Array.isArray(surahs) || !surahs.length) return [];

  const result = matchSurah(surahs, raw);
  const out = [];
  const add = (surah, score) => {
    if (surah && !out.some((item) => item.surah.number === surah.number)) {
      out.push({ surah, score });
    }
  };

  if (result.confident && result.best) add(result.best, 1);
  for (const candidate of result.candidates) add(candidate.surah, candidate.score);
  for (const surah of filterSurahs(surahs, raw)) add(surah, 0.4);

  return out.slice(0, limit);
}

/** Filter the full surah list for the control panel search box. */
export function filterSurahs(surahs, rawQuery) {
  const raw = String(rawQuery ?? '').trim();
  if (!raw) return surahs;
  if (!Array.isArray(surahs) || !surahs.length) return [];

  const latin = latinForms(raw).map((f) => f.compact);
  const arabic = arabicForms(raw).map((f) => f.compact);
  const purelyNumeric = /^\d{1,3}$/.test(raw);

  return getIndex(surahs)
    .filter((entry) => {
      if (purelyNumeric) return String(entry.surah.number).startsWith(raw);
      const latinHit =
        latin.length > 0 &&
        entry.latinForms.some((a) =>
          latin.some((q) => a.compact.includes(q) || (a.compact.length >= 4 && q.includes(a.compact)))
        );
      if (latinHit) return true;
      return (
        arabic.length > 0 &&
        entry.arabicForms.some((a) =>
          arabic.some((q) => a.compact.includes(q) || (a.compact.length >= 2 && q.includes(a.compact)))
        )
      );
    })
    .map((entry) => entry.surah);
}

/** Exported for tests and for the voice dialog's "I heard..." line. */
export function parseSpokenNumber(rawText) {
  return parseNumberFromTicket(rawText);
}
