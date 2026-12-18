import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  X,
  Search,
  Keyboard,
  Loader2,
  BookOpen,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { matchSurah, suggestSurahs } from '../lib/surahMatch.js';
import { stripSurahPrefix } from '../lib/format.js';

function getRecognitionClass() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const COPY = {
  en: {
    isAr: false,
    title: 'Ask for a Surah',
    listening: 'Listening…',
    prompt: 'Say the name of a surah',
    hint: "Try “Al-Kahf”, “Surah Yaseen” or “Surah eighteen”.",
    listeningNote: 'Voice input works best in Chrome, Edge and Safari.',
    cancel: 'Cancel',
    typeInstead: 'Type instead',
    speakInstead: 'Speak instead',
    tryAgain: 'Try again',
    typeLabel: 'Or type the surah name',
    placeholder: 'e.g. Al-Kahf, Yaseen, 18',
    play: 'Play',
    choose: 'Did you mean one of these?',
    heard: 'I heard',
    noMatchTitle: "I couldn't find that surah",
    unsupported:
      "Voice input is not supported in this browser. Type a surah name below, or pick a popular surah.",
    popular: 'Popular surahs',
    notLoaded: 'The surah list is still loading. Type a name or pick a surah below.',
  },
  ar: {
    isAr: true,
    title: 'اطلب سورة',
    listening: 'أستمع…',
    prompt: 'قل اسم السورة',
    hint: 'جرّب «الكهف» أو «سورة يس» أو «الملك».',
    listeningNote: 'يعمل الإدخال الصوتي بشكل أفضل في Chrome وEdge وSafari.',
    cancel: 'إلغاء',
    typeInstead: 'اكتب بدلاً من ذلك',
    speakInstead: 'تحدّث بدلاً من ذلك',
    tryAgain: 'حاول مرة أخرى',
    typeLabel: 'أو اكتب اسم السورة',
    placeholder: 'مثال: الكهف، يس، 18',
    play: 'تشغيل',
    choose: 'هل تقصد إحدى هذه السور؟',
    heard: 'سمعت',
    noMatchTitle: 'لم أجد هذه السورة',
    unsupported:
      'الإدخال الصوتي غير مدعوم في هذا المتصفح. اكتب اسم السورة أدناه أو اختر سورة شائعة.',
    popular: 'سور شائعة',
    notLoaded: 'قائمة السور ما زالت تُحمَّل. اكتب الاسم أو اختر سورة أدناه.',
  },
};

function voiceErrorMessage(error, copy) {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return copy.isAr
        ? 'إذن الميكروفون مرفوض. اسمح باستخدام الميكروفون في المتصفح، أو اكتب اسم السورة أدناه.'
        : 'Microphone access is blocked. Allow microphone access in your browser, or type the surah name below.';
    case 'audio-capture':
      return copy.isAr
        ? 'لم يتم العثور على ميكروفون. اكتب اسم السورة أدناه.'
        : 'No microphone was found. Type the surah name below.';
    case 'network':
      return copy.isAr
        ? 'التعرّف الصوتي يحتاج إلى اتصال بالإنترنت. تحقق من الاتصال أو اكتب اسم السورة أدناه.'
        : 'Voice recognition needs an internet connection. Check your connection, or type the surah name below.';
    case 'no-speech':
      return copy.isAr
        ? 'لم أسمع شيئاً. اضغط على الميكروفون للمحاولة مرة أخرى، أو اكتب اسم السورة أدناه.'
        : "I didn't hear anything. Tap the microphone to try again, or type the surah name below.";
    case 'language-not-supported':
      return copy.isAr
        ? 'الإدخال الصوتي غير متاح لهذه اللغة. جرّب الإنجليزية أو اكتب اسم السورة أدناه.'
        : 'Voice input is not available for this language. Try English, or type the surah name below.';
    default:
      return copy.isAr
        ? 'توقّف الإدخال الصوتي. اضغط على الميكروفون للمحاولة مرة أخرى، أو اكتب اسم السورة أدناه.'
        : 'Voice input stopped. Tap the microphone to try again, or type the surah name below.';
  }
}

const POPULAR = [18, 36, 55, 67];

export default function VoiceDialog({ surahs, surahsError, onPlay, onClose }) {
  const Recognition = useMemo(() => getRecognitionClass(), []);
  const [lang, setLang] = useState('en-US');
  const [phase, setPhase] = useState(Recognition ? 'listening' : 'unsupported');
  const [interim, setInterim] = useState('');
  const [heard, setHeard] = useState('');
  const [message, setMessage] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [showTyping, setShowTyping] = useState(!Recognition);
  const [typed, setTyped] = useState('');

  const langRef = useRef('en-US');
  const recRef = useRef(null);
  const handledRef = useRef(false);
  const liveTextRef = useRef('');
  const mountedRef = useRef(true);
  const surahsRef = useRef(surahs);
  const surahsErrorRef = useRef(surahsError);
  const onPlayRef = useRef(onPlay);
  const onCloseRef = useRef(onClose);
  const inputRef = useRef(null);
  const dialogRef = useRef(null);

  surahsRef.current = surahs;
  surahsErrorRef.current = surahsError;
  onPlayRef.current = onPlay;
  onCloseRef.current = onClose;

  const isAr = lang.startsWith('ar');
  const copy = COPY[isAr ? 'ar' : 'en'];
  const copyRef = useRef(copy);
  copyRef.current = copy;

  const typedQuery = typed.trim();
  const typedSuggestions = useMemo(
    () => (typedQuery ? suggestSurahs(surahs || [], typedQuery, 5) : []),
    [surahs, typedQuery]
  );

  const popularSurahs = useMemo(() => {
    if (!Array.isArray(surahs)) return [];
    return POPULAR.map((n) => surahs.find((s) => s.number === n)).filter(Boolean);
  }, [surahs]);

  function abortRecognition() {
    const rec = recRef.current;
    if (!rec) return;
    try {
      rec.abort();
    } catch {
      /* ignore */
    }
  }

  function finishWithSurah(surah) {
    if (!surah) return;
    handledRef.current = true;
    abortRecognition();
    try {
      onPlayRef.current?.(surah.number);
    } finally {
      onCloseRef.current?.();
    }
  }

  function showError(text, typing = true) {
    handledRef.current = true;
    setPhase('error');
    setMessage(text);
    if (typing) setShowTyping(true);
  }

  function handleHeard(text, alternatives) {
    if (handledRef.current) return;
    handledRef.current = true;
    const heardText = String(text || '').trim();
    const rec = recRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    }
    setInterim('');
    setHeard(heardText);
    setPhase('thinking');

    const list = Array.isArray(surahsRef.current) ? surahsRef.current : [];
    if (!list.length) {
      showError(
        surahsErrorRef.current
          ? `The surah list could not load (${surahsErrorRef.current}). Check your internet connection, then type a name or try again.`
          : copyRef.current.notLoaded,
        true
      );
      return;
    }

    const pool = Array.from(new Set([heardText, ...(alternatives || [])].filter(Boolean)));
    for (const option of pool) {
      const result = matchSurah(list, option);
      if (result.confident && result.best) {
        finishWithSurah(result.best);
        return;
      }
    }

    const result = matchSurah(list, heardText);
    const options = result.candidates.slice(0, 4).map((c) => c.surah);
    setCandidates(options);
    setShowTyping(options.length === 0);
    setPhase(options.length ? 'choice' : 'nomatch');
    if (!options.length) {
      setMessage(
        langRef.current.startsWith('ar')
          ? 'لم أتعرّف على اسم سورة من كلامك. اكتب الاسم أدناه أو اضغط «حاول مرة أخرى».'
          : "I couldn't match that name to a surah. Type it below, or tap Try again."
      );
    }
  }

  function startListening(nextLang) {
    if (!Recognition) {
      setPhase('unsupported');
      setShowTyping(true);
      return;
    }
    abortRecognition();
    handledRef.current = false;
    liveTextRef.current = '';
    langRef.current = nextLang;
    setLang(nextLang);
    setInterim('');
    setHeard('');
    setMessage('');
    setCandidates([]);
    setTyped('');
    setShowTyping(false);
    setPhase('listening');

    let rec;
    try {
      rec = new Recognition();
    } catch {
      showError(voiceErrorMessage('default', COPY[nextLang.startsWith('ar') ? 'ar' : 'en']), true);
      return;
    }
    rec.lang = nextLang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    recRef.current = rec;

    rec.onresult = (event) => {
      if (recRef.current !== rec || handledRef.current) return;
      let finalText = '';
      let interimText = '';
      const alternatives = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result) continue;
        if (result.isFinal) {
          const top = result[0]?.transcript || '';
          finalText += `${top} `;
          for (let j = 0; j < result.length; j += 1) {
            const alt = result[j]?.transcript;
            if (alt) alternatives.push(alt);
          }
        } else {
          interimText += `${result[0]?.transcript || ''} `;
        }
      }
      finalText = finalText.trim();
      interimText = interimText.trim();
      liveTextRef.current = interimText;
      if (finalText) {
        handleHeard(finalText, alternatives);
      } else if (interimText) {
        setInterim(interimText);
      }
    };

    rec.onerror = (event) => {
      if (recRef.current !== rec || handledRef.current) return;
      const error = event?.error || 'unknown';
      if (error === 'aborted') return;
      const activeCopy = COPY[nextLang.startsWith('ar') ? 'ar' : 'en'];
      showError(voiceErrorMessage(error, { isAr: nextLang.startsWith('ar'), ...activeCopy }), true);
    };

    rec.onend = () => {
      if (recRef.current !== rec || handledRef.current) return;
      const pending = liveTextRef.current.trim();
      if (pending) {
        handleHeard(pending, []);
      } else {
        const activeCopy = COPY[nextLang.startsWith('ar') ? 'ar' : 'en'];
        showError(voiceErrorMessage('no-speech', { isAr: nextLang.startsWith('ar'), ...activeCopy }), true);
      }
    };

    try {
      rec.start();
    } catch {
      const activeCopy = COPY[nextLang.startsWith('ar') ? 'ar' : 'en'];
      showError(voiceErrorMessage('default', { isAr: nextLang.startsWith('ar'), ...activeCopy }), true);
    }
  }

  useEffect(() => {
    mountedRef.current = true;
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 30);
    let startTimer = null;
    if (Recognition) {
      startTimer = window.setTimeout(() => {
        if (mountedRef.current) startListening(langRef.current);
      }, 260);
    } else {
      window.setTimeout(() => inputRef.current?.focus(), 80);
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      mountedRef.current = false;
      handledRef.current = true;
      window.clearTimeout(focusTimer);
      window.clearTimeout(startTimer);
      window.removeEventListener('keydown', onKeyDown);
      const rec = recRef.current;
      recRef.current = null;
      if (rec) {
        try {
          rec.abort();
        } catch {
          /* ignore */
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (showTyping) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 50);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [showTyping]);

  function switchLanguage(nextLang) {
    if (nextLang === langRef.current && phase === 'listening') return;
    setTyped('');
    startListening(nextLang);
  }

  function openTyping() {
    handledRef.current = true;
    abortRecognition();
    setPhase('typing');
    setShowTyping(true);
    setCandidates([]);
    setMessage('');
    setInterim('');
  }

  function submitTyped(explicitValue) {
    const raw = String(explicitValue ?? typed).trim();
    if (!raw) return;
    if (!Array.isArray(surahs) || !surahs.length) {
      setMessage(
        surahsError
          ? `The surah list could not load (${surahsError}). Check your internet connection and try again.`
          : copy.notLoaded
      );
      return;
    }
    const result = matchSurah(surahs, raw);
    if (result.confident && result.best) {
      finishWithSurah(result.best);
      return;
    }
    setHeard(raw);
    const options = result.candidates.slice(0, 4).map((c) => c.surah);
    setCandidates(options);
    if (options.length) {
      setPhase('choice');
      setMessage('');
    } else {
      setPhase('typing');
      setMessage(
        isAr
          ? `لم أجد سورة بهذا الاسم: «${raw}». جرّب الاسم بالإنجليزية أو العربية أو رقم السورة.`
          : `I couldn't find a surah called “${raw}”. Try the English name, the Arabic name, or the surah number.`
      );
    }
  }

  const onTypingChange = (value) => {
    setTyped(value);
    if (message) setMessage('');
  };

  const listening = phase === 'listening';
  const showSpinner = phase === 'thinking';
  const transcript = interim || '';
  const showTypeBox = showTyping || phase === 'typing' || phase === 'unsupported' || phase === 'nomatch';

  return (
    <div
      className="overlay voice-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`voice-dialog ${isAr ? 'is-ar' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-title"
        tabIndex={-1}
        ref={dialogRef}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="voice-top">
          <div className="voice-lang" role="group" aria-label="Voice language">
            <button
              type="button"
              className={!isAr ? 'active' : ''}
              onClick={() => switchLanguage('en-US')}
              disabled={!Recognition}
            >
              English
            </button>
            <button
              type="button"
              className={isAr ? 'active' : ''}
              onClick={() => switchLanguage('ar-SA')}
              disabled={!Recognition}
            >
              العربية
            </button>
          </div>
          <button type="button" className="icon-btn voice-close" onClick={onClose} aria-label={copy.cancel}>
            <X size={22} />
          </button>
        </div>

        <div className="voice-body">
          <h2 id="voice-title" className="voice-title">
            {copy.title}
          </h2>

          {listening && (
            <>
              <div className="mic-stage" aria-hidden="true">
                <span className="mic-ring ring-one" />
                <span className="mic-ring ring-two" />
                <span className="mic-core">
                  <Mic size={34} />
                </span>
              </div>
              <p className="voice-status" role="status" aria-live="polite">
                {copy.listening}
              </p>
              <p className="voice-prompt">{copy.prompt}</p>
              <div className="voice-transcript" dir="auto">
                {transcript ? <span className="interim">{transcript}</span> : <span className="placeholder">{copy.hint}</span>}
              </div>
              <div className="voice-actions">
                <button type="button" className="btn btn-ghost-dark" onClick={onClose}>
                  {copy.cancel}
                </button>
                <button type="button" className="btn btn-soft" onClick={openTyping}>
                  <Keyboard size={17} />
                  {copy.typeInstead}
                </button>
              </div>
              <p className="voice-note">{copy.listeningNote}</p>
            </>
          )}

          {showSpinner && (
            <div className="voice-thinking" role="status" aria-live="polite">
              <Loader2 className="spin" size={28} />
              <span>{copy.title}…</span>
            </div>
          )}

          {!listening && !showSpinner && (
            <>
              {heard && (
                <div className="heard-box" dir="auto">
                  <span className="heard-label">{copy.heard}</span>
                  <span className="heard-text">“{heard}”</span>
                </div>
              )}

              {phase === 'error' && message && (
                <div className="voice-message error" role="alert">
                  <AlertCircle size={20} />
                  <p>{message}</p>
                </div>
              )}

              {candidates.length > 0 && (
                <div className="voice-choices">
                  <p className="choices-label">
                    {phase === 'nomatch' || phase === 'typing' ? copy.noMatchTitle : copy.choose}
                  </p>
                  <div className="choice-list">
                    {candidates.map((surah) => (
                      <button
                        type="button"
                        key={surah.number}
                        className="choice-btn"
                        onClick={() => finishWithSurah(surah)}
                      >
                        <span className="choice-num">{surah.number}</span>
                        <span className="choice-info">
                          <strong>{surah.englishName}</strong>
                          <small>{surah.englishNameTranslation}</small>
                        </span>
                        <span className="choice-ar" lang="ar" dir="rtl">
                          {stripSurahPrefix(surah.name)}
                        </span>
                        <span className="choice-play">
                          {copy.play}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showTypeBox && (
                <div className="type-box">
                  <label htmlFor="voice-type-input" className="type-label">
                    {copy.typeLabel}
                  </label>
                  <form
                    className="type-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      submitTyped();
                    }}
                  >
                    <Search size={18} className="type-search-icon" aria-hidden="true" />
                    <input
                      id="voice-type-input"
                      ref={inputRef}
                      type="text"
                      value={typed}
                      onChange={(event) => onTypingChange(event.target.value)}
                      placeholder={copy.placeholder}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck="false"
                      dir="auto"
                      inputMode="text"
                    />
                    <button type="submit" className="type-submit" disabled={!typed.trim()}>
                      {copy.play}
                    </button>
                  </form>
                  {meaningfulMessage(phase, message) && (
                    <p className="type-message" role="alert">{message}</p>
                  )}
                  {typedSuggestions.length > 0 && (
                    <div className="type-suggestions">
                      {typedSuggestions.map(({ surah }) => (
                        <button
                          type="button"
                          key={surah.number}
                          className="type-suggestion"
                          onClick={() => finishWithSurah(surah)}
                        >
                          <span className="choice-num small">{surah.number}</span>
                          {isAr ? (
                            <>
                              <span className="suggestion-name" lang="ar">{stripSurahPrefix(surah.name)}</span>
                              <span className="suggestion-meaning">{surah.englishName}</span>
                            </>
                          ) : (
                            <>
                              <span className="suggestion-name">{surah.englishName}</span>
                              <span className="suggestion-meaning">{surah.englishNameTranslation}</span>
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="voice-actions">
                {Recognition && !showTyping && (
                  <>
                    <button type="button" className="btn btn-primary-voice" onClick={() => startListening(langRef.current)}>
                      <RotateCcw size={17} />
                      {copy.tryAgain}
                    </button>
                    <button type="button" className="btn btn-soft" onClick={openTyping}>
                      <Keyboard size={17} />
                      {copy.typeInstead}
                    </button>
                  </>
                )}
                {Recognition && showTyping && (
                  <button type="button" className="btn btn-soft" onClick={() => startListening(langRef.current)}>
                    <Mic size={17} />
                    {copy.speakInstead}
                  </button>
                )}
              </div>

              {phase === 'unsupported' && (
                <div className="voice-message" role="status">
                  <MicOff size={20} />
                  <p>{copy.unsupported}</p>
                </div>
              )}

              {popularSurahs.length > 0 && (
                <div className="voice-popular">
                  <span className="popular-label">
                    <BookOpen size={15} />
                    {copy.popular}
                  </span>
                  <div className="popular-chips">
                    {popularSurahs.map((surah) => (
                      <button
                        type="button"
                        key={surah.number}
                        className="popular-chip"
                        onClick={() => finishWithSurah(surah)}
                      >
                        {surah.englishName}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function meaningfulMessage(phase, message) {
  return Boolean(message) && (phase === 'typing' || phase === 'nomatch');
}
