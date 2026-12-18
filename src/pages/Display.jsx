import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  QrCode,
  Wifi,
  WifiOff,
  Loader2,
  AlertCircle,
  ArrowRight,
  Keyboard,
  Check,
  Volume2,
  RotateCcw,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import PatternBg from '../components/PatternBg.jsx';
import VoiceDialog from '../components/VoiceDialog.jsx';
import PairDialog from '../components/PairDialog.jsx';
import { getSurah, getSurahs } from '../lib/api.js';
import { useDisplaySocket } from '../lib/useDisplaySocket.js';
import { clamp, formatClock, formatDateLong, formatTime, stripSurahPrefix } from '../lib/format.js';

const VOLUME_KEY = 'displayhub.volume';
const BISMILLAH_FALLBACK = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const QUICK_SURAHS = [18, 36, 55, 67];

function readSavedVolume() {
  try {
    const raw = window.localStorage.getItem(VOLUME_KEY);
    if (raw === null || raw === '') return 0.9;
    const saved = Number(raw);
    if (Number.isFinite(saved) && saved >= 0 && saved <= 1) return saved;
  } catch {
    /* ignore */
  }
  return 0.9;
}

function briefFromSummary(s) {
  return {
    number: s.number,
    name: s.name,
    englishName: s.englishName,
    englishNameTranslation: s.englishNameTranslation,
    numberOfAyahs: s.numberOfAyahs,
    revelationType: s.revelationType,
  };
}

function briefFromData(data) {
  return {
    number: data.number,
    name: data.name,
    englishName: data.englishName,
    englishNameTranslation: data.englishNameTranslation,
    numberOfAyahs: data.numberOfAyahs,
    revelationType: data.revelationType,
  };
}

function snapshot(pb) {
  return {
    status: pb.status,
    surah: pb.surahMeta,
    surahData: pb.surahData,
    ayah: pb.ayah,
    volume: pb.volume,
    duration: pb.duration,
    position: pb.position,
    needsTap: pb.needsTap,
    error: pb.error,
  };
}

function arabicSizeClass(text) {
  const length = String(text || '').length;
  if (length > 760) return 'size-xl';
  if (length > 460) return 'size-lg';
  if (length > 260) return 'size-md';
  if (length > 150) return 'size-sm';
  return 'size-normal';
}

export default function Display() {
  const pbRef = useRef(null);
  if (!pbRef.current) {
    pbRef.current = {
      status: 'idle',
      surahMeta: null,
      surahData: null,
      ayah: 1,
      volume: readSavedVolume(),
      duration: 0,
      position: 0,
      needsTap: false,
      error: null,
    };
  }

  const [view, setView] = useState(() => snapshot(pbRef.current));
  const [now, setNow] = useState(() => new Date());
  const [surahs, setSurahs] = useState([]);
  const [surahsError, setSurahsError] = useState(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [pairOpen, setPairOpen] = useState(false);
  const [finishedName, setFinishedName] = useState('');

  const audioRef = useRef(null);
  const arabicScrollRef = useRef(null);
  const translationRef = useRef(null);
  const surahsRef = useRef(surahs);
  const sendStateRef = useRef(null);
  const loadTokenRef = useRef(0);
  const playTokenRef = useRef(0);
  const fallbackTriedRef = useRef(false);
  const finishedTimerRef = useRef(null);
  const lastTimePublishRef = useRef(0);
  const voiceResumeRef = useRef(false);
  const voicePickedRef = useRef(false);

  surahsRef.current = surahs;

  /* ---------------- view + live state ---------------- */

  function updateView() {
    setView(snapshot(pbRef.current));
  }

  function stateForWire() {
    const pb = pbRef.current;
    return {
      status: pb.status,
      surah: pb.surahMeta,
      ayah: pb.ayah,
      ayahCount: (pb.surahData && pb.surahData.numberOfAyahs) || (pb.surahMeta && pb.surahMeta.numberOfAyahs) || 0,
      volume: pb.volume,
      duration: pb.duration,
      position: pb.position,
      needsTap: pb.needsTap,
      error: pb.error,
    };
  }

  function publish() {
    if (sendStateRef.current) sendStateRef.current(stateForWire());
  }

  /* ---------------- playback engine ---------------- */

  function metaFor(number) {
    const found = (surahsRef.current || []).find((s) => s.number === number);
    if (found) return briefFromSummary(found);
    return {
      number,
      name: '',
      englishName: `Surah ${number}`,
      englishNameTranslation: '',
      numberOfAyahs: 0,
      revelationType: 'Meccan',
    };
  }

  function attemptPlay(token) {
    const audio = audioRef.current;
    const pb = pbRef.current;
    if (!audio || !pb.surahData) return;
    let result;
    try {
      result = audio.play();
    } catch (error) {
      handlePlayError(error, token);
      return;
    }
    if (result && typeof result.then === 'function') {
      result
        .then(() => {
          if (token !== playTokenRef.current) return;
          const current = pbRef.current;
          if (!current.surahData) return;
          if (current.status !== 'playing') {
            current.status = 'playing';
            current.needsTap = false;
            current.error = null;
            updateView();
            publish();
          }
        })
        .catch((error) => handlePlayError(error, token));
    }
  }

  function handlePlayError(error, token) {
    if (token !== playTokenRef.current) return;
    const pb = pbRef.current;
    const name = error && error.name;
    if (name === 'NotAllowedError') {
      // The device wants a direct tap before it will make sound.
      pb.status = 'paused';
      pb.needsTap = true;
      updateView();
      publish();
      return;
    }
    tryFallback(token);
  }

  function tryFallback(token) {
    if (token !== playTokenRef.current) return;
    const pb = pbRef.current;
    const audio = audioRef.current;
    const ayah = pb.surahData && pb.surahData.ayahs[pb.ayah - 1];
    if (!audio || !ayah) return;
    const shouldAutoPlay = pb.status === 'playing' || pb.status === 'loading';
    if (!fallbackTriedRef.current && ayah.audioFallback) {
      fallbackTriedRef.current = true;
      audio.src = ayah.audioFallback;
      audio.volume = pb.volume;
      try {
        audio.load();
      } catch {
        /* ignore */
      }
      if (shouldAutoPlay) attemptPlay(token);
      return;
    }
    pb.status = 'error';
    pb.error = 'Could not play the audio. Check the internet connection, then try again.';
    pb.needsTap = false;
    updateView();
    publish();
  }

  function startAyah(ayahNumber, autoplay) {
    const pb = pbRef.current;
    const data = pb.surahData;
    const audio = audioRef.current;
    if (!data || !audio) return;

    const count = data.ayahs.length;
    const next = Math.min(Math.max(1, Math.trunc(Number(ayahNumber)) || 1), count);
    const ayah = data.ayahs[next - 1];
    if (!ayah) return;

    const token = ++playTokenRef.current;
    fallbackTriedRef.current = false;

    pb.ayah = next;
    pb.position = 0;
    pb.duration = 0;
    pb.error = null;
    pb.needsTap = false;
    if (!autoplay) pb.status = 'paused';
    else if (pb.status === 'error') pb.status = 'loading';

    try {
      audio.pause();
    } catch {
      /* ignore */
    }
    audio.src = ayah.audio;
    audio.volume = pb.volume;
    try {
      audio.load();
    } catch {
      /* ignore */
    }
    lastTimePublishRef.current = Date.now();
    updateView();
    publish();

    if (autoplay) attemptPlay(token);
  }

  function loadSurah(number, startAt = 1) {
    const n = Number(number);
    if (!Number.isInteger(n) || n < 1 || n > 114) return;

    const token = ++loadTokenRef.current;
    playTokenRef.current += 1;
    fallbackTriedRef.current = false;
    window.clearTimeout(finishedTimerRef.current);
    setFinishedName('');

    const pb = pbRef.current;
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      } catch {
        /* ignore */
      }
    }

    pb.status = 'loading';
    pb.surahMeta = metaFor(n);
    pb.surahData = null;
    pb.ayah = Math.max(1, Math.trunc(Number(startAt)) || 1);
    pb.position = 0;
    pb.duration = 0;
    pb.needsTap = false;
    pb.error = null;
    updateView();
    publish();

    getSurah(n)
      .then((data) => {
        if (token !== loadTokenRef.current) return;
        if (!data || !Array.isArray(data.ayahs) || !data.ayahs.length) {
          throw new Error('The surah data is empty. Please try again.');
        }
        const current = pbRef.current;
        current.surahData = data;
        current.surahMeta = briefFromData(data);
        startAyah(current.ayah, true);
      })
      .catch((error) => {
        if (token !== loadTokenRef.current) return;
        const current = pbRef.current;
        current.status = 'error';
        current.surahData = null;
        current.needsTap = false;
        current.error = (error && error.message) || 'Could not load this surah. Please try again.';
        updateView();
        publish();
      });
  }

  function pause() {
    const pb = pbRef.current;
    const audio = audioRef.current;
    if (!audio || !pb.surahData) return;
    if (pb.status !== 'playing' && pb.status !== 'loading') return;
    if (pb.status === 'loading' && pb.surahData === null) return;
    playTokenRef.current += 1;
    try {
      audio.pause();
    } catch {
      /* ignore */
    }
    pb.position = audio.currentTime || 0;
    pb.status = 'paused';
    pb.needsTap = false;
    updateView();
    publish();
  }

  function resume() {
    const pb = pbRef.current;
    const audio = audioRef.current;
    if (!audio || pb.status !== 'paused' || !pb.surahData) return;
    if (!audio.getAttribute('src')) {
      startAyah(pb.ayah, true);
      return;
    }
    const token = ++playTokenRef.current;
    fallbackTriedRef.current = false;
    pb.needsTap = false;
    pb.error = null;
    attemptPlay(token);
  }

  function reattemptFromTap() {
    const pb = pbRef.current;
    if (pb.status === 'paused' && pb.surahData) {
      resume();
    } else if (pb.status === 'paused' && !pb.surahData && pb.surahMeta) {
      loadSurah(pb.surahMeta.number, pb.ayah);
    }
  }

  function finishPlayback(showNotice) {
    const pb = pbRef.current;
    const name =
      (pb.surahMeta && pb.surahMeta.englishName) ||
      (pb.surahData && pb.surahData.englishName) ||
      '';
    loadTokenRef.current += 1;
    playTokenRef.current += 1;
    fallbackTriedRef.current = false;
    window.clearTimeout(finishedTimerRef.current);
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      } catch {
        /* ignore */
      }
    }
    pb.status = 'idle';
    pb.surahMeta = null;
    pb.surahData = null;
    pb.ayah = 1;
    pb.position = 0;
    pb.duration = 0;
    pb.needsTap = false;
    pb.error = null;
    if (showNotice && name) {
      setFinishedName(name);
      finishedTimerRef.current = window.setTimeout(() => setFinishedName(''), 9000);
    } else {
      setFinishedName('');
    }
    updateView();
    publish();
  }

  function stopPlayback() {
    finishPlayback(false);
  }

  function toggle() {
    const pb = pbRef.current;
    if (pb.status === 'playing') pause();
    else if (pb.status === 'paused') resume();
  }

  function nextAyah() {
    const pb = pbRef.current;
    if (!pb.surahData) return;
    if (pb.ayah < pb.surahData.numberOfAyahs) {
      startAyah(pb.ayah + 1, pb.status !== 'paused');
    } else {
      finishPlayback(true);
    }
  }

  function prevAyah() {
    const pb = pbRef.current;
    if (!pb.surahData) return;
    startAyah(Math.max(1, pb.ayah - 1), pb.status !== 'paused');
  }

  function seekAyah(ayahNumber) {
    const pb = pbRef.current;
    if (!pb.surahData) return;
    const autoplay = pb.status === 'playing' || pb.status === 'loading';
    startAyah(clamp(ayahNumber, 1, pb.surahData.numberOfAyahs), autoplay);
  }

  function changeVolume(value) {
    const pb = pbRef.current;
    const next = clamp(value, 0, 1);
    pb.volume = next;
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.volume = next;
      } catch {
        /* iOS ignores volume changes */
      }
    }
    try {
      window.localStorage.setItem(VOLUME_KEY, String(next));
    } catch {
      /* ignore */
    }
    updateView();
    publish();
  }

  function retry() {
    const pb = pbRef.current;
    if (pb.status !== 'error') return;
    if (pb.surahData) {
      fallbackTriedRef.current = false;
      startAyah(pb.ayah, true);
    } else if (pb.surahMeta) {
      loadSurah(pb.surahMeta.number, pb.ayah);
    }
  }

  function applyCommand(command) {
    if (!command || typeof command !== 'object') return;
    switch (command.action) {
      case 'playSurah':
        loadSurah(command.surahNumber, command.ayah || 1);
        break;
      case 'toggle':
        toggle();
        break;
      case 'pause':
        pause();
        break;
      case 'resume':
        resume();
        break;
      case 'stop':
        stopPlayback();
        break;
      case 'nextAyah':
        nextAyah();
        break;
      case 'prevAyah':
        prevAyah();
        break;
      case 'seekAyah':
        seekAyah(command.ayah);
        break;
      case 'setVolume':
        changeVolume(command.volume);
        break;
      default:
        break;
    }
  }

  const { room, status: wsStatus, sendState } = useDisplaySocket({
    getState: stateForWire,
    onCommand: applyCommand,
  });
  sendStateRef.current = sendState;

  /* ---------------- surah list + clock ---------------- */

  const loadSurahs = useCallback(() => {
    setSurahsError(null);
    getSurahs()
      .then((list) => {
        if (!Array.isArray(list) || !list.length) throw new Error('The surah list is empty.');
        surahsRef.current = list;
        setSurahs(list);
      })
      .catch((error) => {
        setSurahsError((error && error.message) || 'Could not load the surah list.');
      });
  }, []);

  useEffect(() => {
    loadSurahs();
  }, [loadSurahs]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  /* ---------------- audio element listeners ---------------- */

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    try {
      audio.volume = pbRef.current.volume;
    } catch {
      /* ignore */
    }

    const onPlaying = () => {
      const pb = pbRef.current;
      if (!pb.surahData || audio.paused) return;
      pb.status = 'playing';
      pb.needsTap = false;
      pb.error = null;
      updateView();
      publish();
    };

    const onTimeUpdate = () => {
      const pb = pbRef.current;
      if (!pb.surahData) return;
      pb.position = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      if (Number.isFinite(audio.duration) && audio.duration > 0) pb.duration = audio.duration;
      updateView();
      const nowMs = Date.now();
      if (nowMs - lastTimePublishRef.current > 650) {
        lastTimePublishRef.current = nowMs;
        publish();
      }
    };

    const onDuration = () => {
      const pb = pbRef.current;
      if (!pb.surahData) return;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        pb.duration = audio.duration;
        updateView();
      }
    };

    const onEnded = () => {
      const pb = pbRef.current;
      if (!pb.surahData) return;
      if (pb.ayah < pb.surahData.numberOfAyahs) {
        startAyah(pb.ayah + 1, true);
      } else {
        finishPlayback(true);
      }
    };

    const onError = () => {
      const pb = pbRef.current;
      if (!pb.surahData) return;
      if (!audio.getAttribute('src')) return;
      if (pb.status === 'paused' && pb.needsTap) return;
      tryFallback(playTokenRef.current);
    };

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDuration);
    audio.addEventListener('loadedmetadata', onDuration);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDuration);
      audio.removeEventListener('loadedmetadata', onDuration);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      loadTokenRef.current += 1;
      playTokenRef.current += 1;
      window.clearTimeout(finishedTimerRef.current);
      const audio = audioRef.current;
      if (audio) {
        try {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        } catch {
          /* ignore */
        }
      }
    },
    []
  );

  /* ---------------- local UI actions ---------------- */

  function openVoice() {
    const pb = pbRef.current;
    if (pb.status === 'playing' && pb.surahData) {
      voiceResumeRef.current = true;
      pause();
    } else {
      voiceResumeRef.current = false;
    }
    voicePickedRef.current = false;
    if (surahsError || !surahsRef.current.length) loadSurahs();
    setVoiceOpen(true);
  }

  function handleVoicePlay(number) {
    voicePickedRef.current = true;
    loadSurah(number, 1);
  }

  function handleVoiceClose() {
    const shouldResume = voiceResumeRef.current && !voicePickedRef.current;
    voiceResumeRef.current = false;
    voicePickedRef.current = false;
    setVoiceOpen(false);
    const pb = pbRef.current;
    if (shouldResume && pb.status === 'paused' && pb.surahData && !pb.needsTap) {
      resume();
    }
  }

  function quickPlay(number) {
    window.clearTimeout(finishedTimerRef.current);
    setFinishedName('');
    loadSurah(number, 1);
  }

  /* ---------------- render ---------------- */

  const { status, surah, surahData, ayah, duration, position, needsTap, error } = view;
  const ayahData = surahData && surahData.ayahs[ayah - 1];
  const ayahCount = (surahData && surahData.numberOfAyahs) || (surah && surah.numberOfAyahs) || 0;
  const clock = formatClock(now);
  const dateLine = formatDateLong(now);
  const isIdle = status === 'idle';
  const progressPercent = duration > 0 ? clamp((position / duration) * 100, 0, 100) : 0;
  const statusLabel =
    status === 'playing'
      ? 'Now playing'
      : status === 'paused'
        ? 'Paused'
        : status === 'loading'
          ? 'Loading'
          : status === 'error'
            ? 'Playback issue'
            : 'Ready';

  useEffect(() => {
    if (isIdle) return;
    const ratio = duration > 0 ? clamp(position / duration, 0, 1) : 0;
    const scrollers = [arabicScrollRef.current, translationRef.current];
    for (const el of scrollers) {
      if (!el) continue;
      const max = el.scrollHeight - el.clientHeight;
      if (max > 4) el.scrollTop = max * ratio;
    }
  }, [ayah, position, duration, surahData, isIdle]);

  const quickList = QUICK_SURAHS.map((n) => surahs.find((s) => s.number === n)).filter(Boolean);

  return (
    <div className={isIdle ? 'display-page display-idle' : 'display-page display-player'}>
      <PatternBg variant={isIdle ? 'light' : 'dark'} />
      <audio ref={audioRef} preload="auto" />

      {isIdle ? (
        <>
          <header className="display-top">
            <Logo />
            <div className="top-actions">
              <span className={`conn-pill ${wsStatus}`}>
                {wsStatus === 'online' ? <Wifi size={15} /> : <WifiOff size={15} />}
                {wsStatus === 'online' ? 'Live' : wsStatus === 'connecting' ? 'Connecting…' : 'Offline'}
              </span>
              <button type="button" className="ghost-btn" onClick={() => setPairOpen(true)}>
                <QrCode size={18} />
                Pair remote
              </button>
            </div>
          </header>

          <main className="idle-main">
            <section className="idle-clock" aria-label="Clock and date">
              <p className="idle-date">{dateLine}</p>
              <div className="idle-time">
                <span className="time-digits">{clock.time}</span>
                <span className="time-suffix">{clock.suffix}</span>
              </div>
              <p className="idle-tagline">A quiet place for Qur’an, right on your wall.</p>
              {finishedName && (
                <div className="finish-note" role="status">
                  <span className="finish-mark">
                    <Check size={18} />
                  </span>
                  <div>
                    <strong>Surah {finishedName} completed</strong>
                    <small>May it bring peace to your home.</small>
                  </div>
                </div>
              )}
            </section>

            <section className="ask-card" aria-labelledby="ask-title">
              <span className="ask-ar" lang="ar" dir="rtl">
                ٱلسَّلَامُ عَلَيْكُمْ
              </span>
              <h1 id="ask-title">Which surah would you like to hear?</h1>
              <p className="ask-copy">
                Tap the button and say the name of a surah. DisplayHub finds it and plays it on this screen.
              </p>

              <button type="button" className="ask-btn" onClick={openVoice}>
                <span className="ask-btn-icon">
                  <Mic size={30} />
                </span>
                <span className="ask-btn-text">
                  <strong>Ask for a Surah</strong>
                  <small>Tap, then speak the name</small>
                </span>
                <span className="ask-btn-go" aria-hidden="true">
                  <ArrowRight size={22} />
                </span>
              </button>

              {quickList.length > 0 && (
                <div className="quick-row">
                  <span className="quick-label">Quick play</span>
                  <div className="quick-chips">
                    {quickList.map((item) => (
                      <button
                        type="button"
                        key={item.number}
                        className="quick-chip"
                        onClick={() => quickPlay(item.number)}
                      >
                        <Play size={13} fill="currentColor" />
                        {item.englishName}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <p className="ask-footnote">
                <Keyboard size={15} />
                No microphone? Tap “Ask for a Surah” and type the name instead.
              </p>
            </section>
          </main>

          <footer className="idle-foot">
            <span className="source-note">
              Qur’an text and audio from{' '}
              <a href="https://alquran.cloud" target="_blank" rel="noreferrer">
                AlQuran Cloud
              </a>{' '}
              · Recitation by Mishary Rashid Alafasy
            </span>
            <button type="button" className="pair-pill" onClick={() => setPairOpen(true)} disabled={!room}>
              <span className="pair-pill-label">Remote code</span>
              <strong className="pair-pill-code">{room || '······'}</strong>
              <QrCode size={18} />
            </button>
          </footer>
        </>
      ) : (
        <>
          <header className="display-top on-dark">
            <Logo tone="cream" />
            <div className="top-actions">
              <span className={`now-pill now-${status}`}>
                <span className="now-dot" />
                {statusLabel}
              </span>
              <span className="clock-mini">
                {clock.time} {clock.suffix}
              </span>
              <button type="button" className="ghost-btn on-dark" onClick={() => setPairOpen(true)}>
                <QrCode size={18} />
                Pair
              </button>
            </div>
          </header>

          <main className="player-main">
            <div className="player-heading">
              <div className="player-ar-name" lang="ar" dir="rtl">
                {surah && surah.name ? stripSurahPrefix(surah.name) : ''}
              </div>
              <div className="player-title-wrap">
                <h1 className="player-title">{surah ? surah.englishName : 'Surah'}</h1>
                <p className="player-sub">
                  {surah && surah.englishNameTranslation ? `${surah.englishNameTranslation} · ` : ''}
                  {surah && surah.revelationType ? surah.revelationType : ''}
                  {ayahCount ? ` · ${ayahCount} ayahs` : ''}
                </p>
              </div>
            </div>

            <section className="verse-stage">
              {ayahData ? (
                <>
                  {surahData.bismillah && ayah === 1 && (
                    <div className="bismillah" lang="ar" dir="rtl">
                      {surahData.bismillahText || BISMILLAH_FALLBACK}
                    </div>
                  )}
                  <div className="arabic-scroll" ref={arabicScrollRef}>
                    <div className="arabic-inner">
                      <p className={`ayah-arabic ${arabicSizeClass(ayahData.text)}`} lang="ar" dir="rtl">
                        {ayahData.text}
                      </p>
                    </div>
                  </div>
                  <div className="verse-divider" aria-hidden="true">
                    <span />
                    <i />
                    <span />
                  </div>
                  <p className="ayah-translation" ref={translationRef}>
                    {ayahData.translation}
                  </p>
                </>
              ) : (
                <div className="verse-placeholder" />
              )}
            </section>
          </main>

          {ayahData && !needsTap && status !== 'error' && status !== 'loading' && (
            <footer className="player-foot">
              <div className="progress-block">
                <div className="progress-meta">
                  <span className="ayah-label">
                    <strong>Ayah {ayah}</strong> of {ayahCount}
                  </span>
                  <span className="reciter-label">Mishary Rashid Alafasy</span>
                  <span className="time-label">
                    {formatTime(position)} <i>/</i> {formatTime(duration)}
                  </span>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label="Ayah progress"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration || 0)}
                  aria-valuenow={Math.round(position || 0)}
                >
                  <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                </div>
              </div>

              <div className="player-controls">
                <button type="button" className="ctrl-btn" onClick={prevAyah} aria-label="Previous ayah" title="Previous ayah">
                  <SkipBack size={22} />
                </button>
                <button
                  type="button"
                  className="ctrl-btn ctrl-main"
                  onClick={toggle}
                  aria-label={status === 'playing' ? 'Pause' : 'Play'}
                  title={status === 'playing' ? 'Pause' : 'Play'}
                >
                  {status === 'playing' ? <Pause size={26} /> : <Play size={26} fill="currentColor" />}
                </button>
                <button
                  type="button"
                  className="ctrl-btn"
                  onClick={nextAyah}
                  aria-label="Next ayah"
                  title="Next ayah"
                >
                  <SkipForward size={22} />
                </button>
                <span className="ctrl-sep" aria-hidden="true" />
                <button type="button" className="ctrl-btn ctrl-stop" onClick={stopPlayback} aria-label="Stop" title="Stop">
                  <Square size={17} fill="currentColor" />
                  <span>Stop</span>
                </button>
                <button type="button" className="ctrl-ask" onClick={openVoice}>
                  <Mic size={18} />
                  Ask for a Surah
                </button>
              </div>
            </footer>
          )}

          {status === 'loading' && (
            <div className="player-overlay" role="status" aria-live="polite">
              <div className="overlay-card">
                <Loader2 className="spin" size={38} />
                <h2>{ayahData ? 'Loading audio…' : `Opening ${surah ? surah.englishName : 'surah'}…`}</h2>
                <p>
                  {ayahData
                    ? 'Getting the recitation ready.'
                    : 'Loading the Arabic text, translation and recitation.'}
                </p>
                <button type="button" className="overlay-link" onClick={stopPlayback}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {needsTap && (
            <div className="player-overlay" role="dialog" aria-modal="true" aria-label="Start audio">
              <div className="overlay-card">
                <span className="overlay-icon">
                  <Volume2 size={34} />
                </span>
                <h2>One tap to start the audio</h2>
                <p>This device needs a tap on the screen before it can play sound.</p>
                <button type="button" className="overlay-btn primary" onClick={reattemptFromTap}>
                  <Play size={20} fill="currentColor" />
                  Tap to Play
                </button>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="player-overlay" role="alertdialog" aria-modal="true" aria-label="Playback problem">
              <div className="overlay-card">
                <span className="overlay-icon error">
                  <AlertCircle size={34} />
                </span>
                <h2>We could not play this</h2>
                <p>{error || 'Something went wrong. Check your connection and try again.'}</p>
                <div className="overlay-actions">
                  <button type="button" className="overlay-btn primary" onClick={retry}>
                    <RotateCcw size={19} />
                    Try again
                  </button>
                  <button type="button" className="overlay-btn secondary" onClick={openVoice}>
                    <Mic size={19} />
                    Ask for a Surah
                  </button>
                </div>
                <button type="button" className="overlay-link" onClick={stopPlayback}>
                  Back to clock
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {voiceOpen && (
        <VoiceDialog
          surahs={surahs}
          surahsError={surahsError}
          onPlay={handleVoicePlay}
          onClose={handleVoiceClose}
        />
      )}
      {pairOpen && <PairDialog room={room} wsStatus={wsStatus} onClose={() => setPairOpen(false)} />}
    </div>
  );
}
