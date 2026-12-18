import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  Search,
  X,
  Wifi,
  WifiOff,
  Loader2,
  AlertCircle,
  ArrowRight,
  BookOpen,
  Unplug,
  RotateCcw,
  Info,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import PatternBg from '../components/PatternBg.jsx';
import { getSurahs } from '../lib/api.js';
import { useControlSocket, normalizeRoomCode } from '../lib/useControlSocket.js';
import { filterSurahs } from '../lib/surahMatch.js';
import { clamp, formatTime, stripSurahPrefix } from '../lib/format.js';

function initialRoomFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    return normalizeRoomCode(params.get('room') || '').slice(0, 6);
  } catch {
    return '';
  }
}

function statusCopy(status, displayOnline, loaded) {
  if (!displayOnline) return { text: 'Display offline', tone: 'offline' };
  if (status === 'playing') return { text: 'Now playing', tone: 'playing' };
  if (status === 'loading') return { text: 'Opening surah…', tone: 'loading' };
  if (status === 'paused') return { text: 'Paused', tone: 'paused' };
  if (status === 'error') return { text: 'Needs attention', tone: 'error' };
  return { text: loaded ? 'Idle' : 'Waiting for display…', tone: 'idle' };
}

export default function Control() {
  const socket = useControlSocket();
  const {
    wsStatus,
    pairedRoom,
    displayOnline,
    state,
    roomError,
    joining,
    joinRoom,
    leaveRoom,
    clearRoomError,
    sendCommand,
  } = socket;

  const initialRoom = useMemo(initialRoomFromUrl, []);
  const [code, setCode] = useState(initialRoom);
  const [query, setQuery] = useState('');
  const [volumeDraft, setVolumeDraft] = useState(null);
  const [surahs, setSurahs] = useState([]);
  const [surahsError, setSurahsError] = useState(null);
  const [surahsLoading, setSurahsLoading] = useState(true);
  const autoTriedRef = useRef(false);
  const codeInputRef = useRef(null);

  /* Load the surah list for the picker. */
  const loadSurahs = useCallback(() => {
    setSurahsLoading(true);
    setSurahsError(null);
    getSurahs()
      .then((list) => {
        if (!Array.isArray(list) || !list.length) throw new Error('The surah list is empty.');
        setSurahs(list);
        setSurahsLoading(false);
      })
      .catch((error) => {
        setSurahsError((error && error.message) || 'Could not load the surah list.');
        setSurahsLoading(false);
      });
  }, []);

  useEffect(() => {
    loadSurahs();
  }, [loadSurahs]);

  /* Join automatically when the link already contains a room code (QR code / shared link). */
  useEffect(() => {
    if (autoTriedRef.current) return;
    autoTriedRef.current = true;
    if (initialRoom) joinRoom(initialRoom);
  }, [initialRoom, joinRoom]);

  /* Keep the room code in the address bar so a reload stays paired. */
  useEffect(() => {
    if (!pairedRoom) return;
    try {
      window.history.replaceState(null, '', `${window.location.pathname}?room=${pairedRoom}`);
    } catch {
      /* ignore */
    }
  }, [pairedRoom]);

  useEffect(() => {
    if (!roomError) return;
    try {
      if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
    } catch {
      /* ignore */
    }
  }, [roomError]);

  useEffect(() => {
    setQuery('');
  }, [pairedRoom]);

  /* Focus the code field whenever the pairing screen is shown. */
  useEffect(() => {
    if (pairedRoom) return undefined;
    const timer = window.setTimeout(() => {
      if (codeInputRef.current && document.activeElement !== codeInputRef.current) {
        codeInputRef.current.focus();
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [pairedRoom]);

  /* Keep the volume thumb responsive while the display catches up. */
  useEffect(() => {
    if (volumeDraft == null) return undefined;
    const timer = window.setTimeout(() => setVolumeDraft(null), 900);
    return () => window.clearTimeout(timer);
  }, [volumeDraft]);

  const filtered = useMemo(() => filterSurahs(surahs, query), [surahs, query]);

  function handleCodeChange(event) {
    const next = normalizeRoomCode(event.target.value).slice(0, 6);
    setCode(next);
    if (roomError) clearRoomError();
  }

  function handleConnect(event) {
    event.preventDefault();
    joinRoom(code);
  }

  function handleUnpair() {
    leaveRoom();
    setCode('');
    setQuery('');
    setVolumeDraft(null);
    try {
      if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
    } catch {
      /* ignore */
    }
  }

  /* ---------------------------------------------------------------- */
  /* Pairing screen                                                    */
  /* ---------------------------------------------------------------- */

  if (!pairedRoom) {
    return (
      <div className="control-page control-pairing">
        <PatternBg variant="light" />
        <header className="control-top pairing-top">
          <Logo subtitle="Control panel" />
        </header>

        <main className="pairing-main">
          <section className="pairing-card" aria-labelledby="pairing-title">
            <span className="eyebrow dark">Remote control</span>
            <h1 id="pairing-title">Your display, in your pocket.</h1>
            <p className="pairing-lead">
              Enter the 6-character pairing code shown on your DisplayHub screen.
            </p>

            <form className="code-form" onSubmit={handleConnect} noValidate>
              <label htmlFor="pair-code" className="sr-only">
                Pairing code
              </label>
              <input
                id="pair-code"
                ref={codeInputRef}
                className={`code-input ${roomError ? 'has-error' : ''}`}
                type="text"
                value={code}
                onChange={handleCodeChange}
                placeholder="······"
                maxLength={6}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck="false"
                inputMode="text"
                aria-invalid={Boolean(roomError)}
                aria-describedby={roomError ? 'pair-error' : 'pair-hint'}
                autoFocus={!initialRoom}
              />
              <p id="pair-hint" className="code-hint">
                Letters and numbers only. No spaces or dashes.
              </p>

              {roomError && (
                <div id="pair-error" className="form-error" role="alert">
                  <AlertCircle size={18} />
                  <span>{roomError.message}</span>
                </div>
              )}

              {wsStatus === 'offline' && !roomError && (
                <div className="form-error" role="alert">
                  <WifiOff size={18} />
                  <span>Cannot reach the DisplayHub server. Retrying automatically…</span>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary code-submit"
                disabled={joining || !code}
              >
                {joining ? (
                  <>
                    <Loader2 className="spin" size={19} />
                    Connecting…
                  </>
                ) : (
                  <>
                    Connect to display
                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            </form>

            <div className="pairing-help">
              <h2>Where do I find the code?</h2>
              <p>
                Open DisplayHub on the device you want to use as a display. The pairing code is at the bottom
                of that screen. You can also tap <strong>Pair remote</strong> there and scan the QR code with
                your phone camera.
              </p>
            </div>
          </section>

          <aside className="pairing-quote">
            <svg className="quote-star" viewBox="0 0 56 56" aria-hidden="true" focusable="false">
              <rect x="14" y="14" width="28" height="28" rx="6" transform="rotate(45 28 28)" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <rect x="14" y="14" width="28" height="28" rx="6" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="28" cy="28" r="3.5" fill="currentColor" />
            </svg>
            <p className="quote-ar" lang="ar" dir="rtl">
              وَرَتِّلِ ٱلْقُرْآنَ تَرْتِيلًا
            </p>
            <p className="quote-en">“And recite the Qur’an with measured recitation.”</p>
            <p className="quote-ref">Al-Muzzammil · 73:4</p>
            <ul className="quote-list">
              <li>Play any of the 114 surahs</li>
              <li>Pause, resume and move between ayahs</li>
              <li>Change the volume from your phone</li>
            </ul>
          </aside>
        </main>

        <footer className="control-foot">
          Qur’an text and audio from AlQuran Cloud · Recitation by Mishary Rashid Alafasy
        </footer>
      </div>
    );
  }

  /* ---------------------------------------------------------------- */
  /* Paired control panel                                              */
  /* ---------------------------------------------------------------- */

  const current = state || null;
  const status = current ? current.status : 'idle';
  const currentSurah = current ? current.surah : null;
  const ayah = current ? current.ayah || 1 : 1;
  const ayahCount = (current && current.ayahCount) || (currentSurah && currentSurah.numberOfAyahs) || 0;
  const isPlaying = status === 'playing';
  const isPaused = status === 'paused';
  const isLoading = status === 'loading';
  const isError = status === 'error';
  const loaded = Boolean(current);
  const pill = statusCopy(loaded ? status : 'idle', displayOnline, loaded);
  const canTransport = wsStatus === 'online' && displayOnline;
  const canPick = wsStatus === 'online';

  const ayahFraction = current && current.duration > 0 ? clamp((current.position || 0) / current.duration, 0, 1) : 0;
  const overallPercent =
    currentSurah && ayahCount > 0 ? clamp(((ayah - 1 + ayahFraction) / ayahCount) * 100, 0, 100) : 0;

  const serverVolumePct = Math.round(clamp(current && current.volume != null ? current.volume : 0.9, 0, 1) * 100);
  const volumePct = volumeDraft != null ? volumeDraft : serverVolumePct;
  const volumeStep = (value) => {
    if (!canTransport) return;
    const next = Math.round(clamp(Number(value), 0, 100));
    if (!Number.isFinite(next)) return;
    setVolumeDraft(next);
    sendCommand({ action: 'setVolume', volume: next / 100 });
  };

  function selectSurah(surah) {
    if (!canPick) return;
    sendCommand({ action: 'playSurah', surahNumber: surah.number, ayah: 1 });
  }

  function mainAction() {
    if (!currentSurah || !canTransport) return;
    if (isError) {
      retryPlayback();
      return;
    }
    if (isPlaying || isPaused) sendCommand({ action: 'toggle' });
  }

  function retryPlayback() {
    if (!currentSurah || !canTransport) return;
    sendCommand({ action: 'playSurah', surahNumber: currentSurah.number, ayah: ayah || 1 });
  }

  const mainLabel = isPlaying ? 'Pause' : isError ? 'Try again' : 'Play';

  return (
    <div className="control-page control-panel">
      <header className="control-top panel-top">
        <Logo subtitle="Control panel" />
        <div className="control-top-right">
          <span className="room-chip" title="Pairing code">
            <span className="room-chip-label">Code</span>
            <strong>{pairedRoom}</strong>
          </span>
          <button type="button" className="unpair-btn" onClick={handleUnpair} title="Unpair this device">
            <Unplug size={16} />
            <span>Unpair</span>
          </button>
        </div>
      </header>

      <main className="control-main">
        {wsStatus !== 'online' && (
          <div className="banner banner-reconnect" role="status">
            <Loader2 className="spin" size={18} />
            <span>Reconnecting to DisplayHub… Your controls will return in a moment.</span>
          </div>
        )}

        {wsStatus === 'online' && !displayOnline && (
          <div className="banner banner-offline" role="status">
            <WifiOff size={18} />
            <span>
              The display is offline. You can still choose a surah below. It will play when the display
              reconnects.
            </span>
          </div>
        )}

        <section className={`now-card ${!displayOnline ? 'is-offline' : ''}`} aria-label="Now playing">
          <div className="now-top">
            <span className={`status-pill tone-${pill.tone}`}>
              <span className="status-dot" />
              {pill.text}
            </span>
            <span className="display-link-state">
              {displayOnline ? (
                <>
                  <Wifi size={14} /> Display connected
                </>
              ) : (
                <>
                  <WifiOff size={14} /> Display offline
                </>
              )}
            </span>
          </div>

          {currentSurah ? (
            <>
              <div className="now-surah">
                <div className="now-ar" lang="ar" dir="rtl">
                  {stripSurahPrefix(currentSurah.name)}
                </div>
                <div className="now-titles">
                  <h1>{currentSurah.englishName}</h1>
                  <p>
                    {currentSurah.englishNameTranslation}
                    {currentSurah.revelationType ? ` · ${currentSurah.revelationType}` : ''}
                    {currentSurah.numberOfAyahs ? ` · ${currentSurah.numberOfAyahs} ayahs` : ''}
                  </p>
                </div>
              </div>

              <div className="now-progress">
                <div className="now-progress-meta">
                  <span>
                    <strong>Ayah {ayah}</strong> of {ayahCount || currentSurah.numberOfAyahs || '—'}
                  </span>
                  <span className="now-time">
                    {formatTime(current.position)} <i>/</i> {formatTime(current.duration)}
                  </span>
                </div>
                <div
                  className="now-track"
                  role="progressbar"
                  aria-label="Surah progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(overallPercent)}
                >
                  <div className="now-fill" style={{ width: `${overallPercent}%` }} />
                </div>
              </div>

              {isError && (
                <div className="now-note now-note-error" role="alert">
                  <AlertCircle size={18} />
                  <span>{current.error || 'Playback stopped on the display.'}</span>
                  {canTransport && (
                    <button type="button" onClick={retryPlayback}>
                      Try again
                    </button>
                  )}
                </div>
              )}

              {current.needsTap && !isError && (
                <div className="now-note" role="status">
                  <Info size={18} />
                  <span>
                    This display needs one tap before it can play sound. Press the play button on the display
                    screen once.
                  </span>
                </div>
              )}

              {isPaused && !current.needsTap && !isError && (
                <p className="now-hint">Paused. Press play to continue on the display.</p>
              )}

              <div className="now-controls">
                <button
                  type="button"
                  className="np-btn"
                  onClick={() => sendCommand({ action: 'prevAyah' })}
                  disabled={!canTransport || isLoading || isError || ayah <= 1}
                  aria-label="Previous ayah"
                  title="Previous ayah"
                >
                  <SkipBack size={23} />
                </button>

                <button
                  type="button"
                  className="np-btn np-main"
                  onClick={mainAction}
                  disabled={!canTransport || isLoading}
                  aria-label={mainLabel}
                  title={mainLabel}
                >
                  {isLoading ? (
                    <Loader2 className="spin" size={27} />
                  ) : isError ? (
                    <RotateCcw size={25} />
                  ) : isPlaying ? (
                    <Pause size={28} />
                  ) : (
                    <Play size={28} fill="currentColor" />
                  )}
                </button>

                <button
                  type="button"
                  className="np-btn"
                  onClick={() => sendCommand({ action: 'nextAyah' })}
                  disabled={!canTransport || isLoading || isError || ayah >= ayahCount}
                  aria-label="Next ayah"
                  title="Next ayah"
                >
                  <SkipForward size={23} />
                </button>

                <span className="np-gap" aria-hidden="true" />

                <button
                  type="button"
                  className="np-stop"
                  onClick={() => sendCommand({ action: 'stop' })}
                  disabled={!canTransport || isLoading}
                  aria-label="Stop"
                  title="Stop"
                >
                  <Square size={16} fill="currentColor" />
                </button>
              </div>
            </>
          ) : (
            <div className="now-empty">
              <span className="empty-icon">
                <BookOpen size={30} />
              </span>
              <h2>{isLoading ? 'Opening a surah…' : 'The display is quiet.'}</h2>
              <p>
                {displayOnline
                  ? 'Choose a surah below. It will start playing on the display right away.'
                  : 'Choose a surah below. It will play when the display reconnects.'}
              </p>
            </div>
          )}

          <div className="volume-row">
            <span className="volume-icon" aria-hidden="true">
              {volumePct === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </span>
            <input
              type="range"
              className="volume-slider"
              min="0"
              max="100"
              step="1"
              value={volumePct}
              onChange={(event) => volumeStep(event.target.value)}
              disabled={!canTransport}
              aria-label="Display volume"
              aria-valuetext={`${volumePct}%`}
            />
            <span className="volume-value">{volumePct}%</span>
          </div>
        </section>

        <section className="picker-card" aria-labelledby="picker-title">
          <div className="picker-head">
            <div>
              <span className="eyebrow dark">Surah library</span>
              <h2 id="picker-title">Choose a Surah</h2>
            </div>
            <span className="picker-count" aria-live="polite">
              {query.trim() ? `${filtered.length} of ${surahs.length || 114}` : '114 surahs'}
            </span>
          </div>

          <div className="search-box">
            <Search size={19} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, meaning, or number"
              aria-label="Search surahs"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
              enterKeyHint="search"
            />
            {query && (
              <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="Clear search">
                <X size={18} />
              </button>
            )}
          </div>

          {surahsLoading && (
            <div className="picker-state" role="status">
              <Loader2 className="spin" size={26} />
              <p>Loading the 114 surahs…</p>
            </div>
          )}

          {!surahsLoading && surahsError && (
            <div className="picker-state picker-error" role="alert">
              <AlertCircle size={26} />
              <p>{surahsError}</p>
              <button type="button" className="btn btn-soft-dark" onClick={loadSurahs}>
                <RotateCcw size={16} />
                Try again
              </button>
            </div>
          )}

          {!surahsLoading && !surahsError && filtered.length === 0 && (
            <div className="picker-state">
              <Search size={26} />
              <p>No surah matches “{query.trim()}”. Try another spelling or the surah number.</p>
              <button type="button" className="btn btn-soft-dark" onClick={() => setQuery('')}>
                Clear search
              </button>
            </div>
          )}

          {!surahsLoading && !surahsError && filtered.length > 0 && (
            <div className="surah-list">
              {filtered.map((surah) => {
                const active = currentSurah && currentSurah.number === surah.number;
                return (
                  <button
                    type="button"
                    key={surah.number}
                    className={`surah-row ${active ? 'is-active' : ''}`}
                    onClick={() => selectSurah(surah)}
                    disabled={!canPick}
                    aria-label={`Play ${surah.englishName}, surah ${surah.number}${active ? ', current surah' : ''}`}
                  >
                    <span className="surah-num">{surah.number}</span>
                    <span className="surah-info">
                      <strong>{surah.englishName}</strong>
                      <small>
                        {surah.englishNameTranslation} · {surah.numberOfAyahs} ayahs
                      </small>
                    </span>
                    <span className="surah-ar" lang="ar" dir="rtl">
                      {stripSurahPrefix(surah.name)}
                    </span>
                    <span className="surah-action" aria-hidden="true">
                      {active && isPlaying && displayOnline ? (
                        <span className="eq" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        <Play size={16} fill="currentColor" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <footer className="control-foot">
          Qur’an text and audio from AlQuran Cloud · Recitation by Mishary Rashid Alafasy
        </footer>
      </main>
    </div>
  );
}
