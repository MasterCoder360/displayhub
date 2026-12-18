import express from 'express';
import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const PORT = Number(process.env.PORT) || 3001;

const QURAN_API = 'https://api.alquran.cloud/v1';
const RECITER = {
  id: 'ar.alafasy',
  name: 'Mishary Rashid Alafasy',
  arabicName: 'مشاري راشد العفاسي',
};
const TRANSLATION_NAME = 'Saheeh International';
const TOTAL_SURAHS = 114;
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const ROOM_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_PENDING_COMMANDS = 12;
const BISMILLAH_ARABIC = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

/* ------------------------------------------------------------------ */
/* Quran API                                                           */
/* ------------------------------------------------------------------ */

const cache = new Map();
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

function getCached(key) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;
  if (hit) cache.delete(key);
  return null;
}

function setCached(key, value) {
  cache.set(key, { value, at: Date.now() });
  return value;
}

async function fetchQuran(pathname, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${QURAN_API}${pathname}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Quran API returned HTTP ${res.status}`);
    const body = await res.json();
    if (!body || body.code !== 200) throw new Error('Quran API returned an error');
    return body.data;
  } finally {
    clearTimeout(timer);
  }
}

function cleanText(value) {
  return String(value ?? '').replace(/^\uFEFF/, '').trim();
}

function mapSurahSummary(raw) {
  return {
    number: raw.number,
    name: raw.name,
    englishName: raw.englishName,
    englishNameTranslation: raw.englishNameTranslation,
    numberOfAyahs: raw.numberOfAyahs,
    revelationType: raw.revelationType,
  };
}

async function getSurahList() {
  const cached = getCached('surahs');
  if (cached) return cached;
  const data = await fetchQuran('/surah');
  if (!Array.isArray(data) || data.length !== TOTAL_SURAHS) {
    throw new Error('Quran API returned an unexpected surah list');
  }
  return setCached('surahs', data.map(mapSurahSummary));
}

function splitBismillah(text, surahNumber) {
  if (surahNumber === 1 || surahNumber === 9) return { text, bismillah: false };
  const words = text.split(/\s+/);
  if (words.length > 4 && words[0].startsWith('بِسْمِ')) {
    return { text: words.slice(4).join(' '), bismillah: true };
  }
  return { text, bismillah: false };
}

async function getSurahDetail(number) {
  const key = `surah:${number}`;
  const cached = getCached(key);
  if (cached) return cached;

  const editions = await fetchQuran(
    `/surah/${number}/editions/quran-uthmani,en.sahih,${RECITER.id}`
  );
  if (!Array.isArray(editions)) throw new Error('Quran API returned an unexpected surah');

  const arabic = editions.find((e) => e.edition?.identifier === 'quran-uthmani');
  const translation =
    editions.find((e) => e.edition?.identifier === 'en.sahih') ||
    editions.find((e) => e.edition?.type === 'translation');
  const audio =
    editions.find((e) => e.edition?.identifier === RECITER.id) ||
    editions.find(
      (e) => e.edition?.type === 'audio' || e.edition?.type === 'versebyverse'
    );
  if (!arabic || !Array.isArray(arabic.ayahs) || !audio || !Array.isArray(audio.ayahs)) {
    throw new Error('Quran API did not return complete surah data');
  }

  const translationByAyah = new Map(
    (translation?.ayahs || []).map((a) => [a.numberInSurah, cleanText(a.text)])
  );
  const audioByAyah = new Map(audio.ayahs.map((a) => [a.numberInSurah, a]));

  const ayahs = arabic.ayahs.map((ayah, index) => {
    const audioAyah = audioByAyah.get(ayah.numberInSurah) || audio.ayahs[index] || {};
    const primary = audioAyah.audio || '';
    const fallback =
      audioAyah.audioSecondary?.[0] || primary.replace('/audio/128/', '/audio/64/');
    let text = cleanText(ayah.text);
    if (index === 0) text = splitBismillah(text, number).text;
    return {
      numberInSurah: ayah.numberInSurah,
      text,
      translation: translationByAyah.get(ayah.numberInSurah) || '',
      audio: primary,
      audioFallback: fallback && fallback !== primary ? fallback : null,
    };
  });

  if (!ayahs.length || ayahs.some((a) => !a.audio)) {
    throw new Error('Quran API returned incomplete audio data');
  }

  const firstAyah = splitBismillah(cleanText(arabic.ayahs[0]?.text), number);
  const detail = {
    number,
    name: arabic.name,
    englishName: arabic.englishName,
    englishNameTranslation: arabic.englishNameTranslation,
    numberOfAyahs: ayahs.length,
    revelationType: arabic.revelationType,
    bismillah: firstAyah.bismillah,
    bismillahText: firstAyah.bismillah ? BISMILLAH_ARABIC : '',
    reciter: RECITER,
    translationName: TRANSLATION_NAME,
    ayahs,
  };
  return setCached(key, detail);
}

/* ------------------------------------------------------------------ */
/* HTTP API                                                            */
/* ------------------------------------------------------------------ */

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '16kb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'displayhub' });
});

app.get('/api/surahs', async (req, res) => {
  try {
    const surahs = await getSurahList();
    res.set('Cache-Control', 'public, max-age=1800');
    res.json(surahs);
  } catch (error) {
    console.error('[api] surah list failed:', error.message);
    res.status(502).json({
      error: 'The Quran service is not reachable right now. Please try again.',
    });
  }
});

app.get('/api/surahs/:number', async (req, res) => {
  const number = Number(req.params.number);
  if (!Number.isInteger(number) || number < 1 || number > TOTAL_SURAHS) {
    res.status(400).json({ error: 'Surah number must be between 1 and 114.' });
    return;
  }
  try {
    const surah = await getSurahDetail(number);
    res.set('Cache-Control', 'public, max-age=3600');
    res.json(surah);
  } catch (error) {
    console.error(`[api] surah ${number} failed:`, error.message);
    res.status(502).json({
      error: 'Could not load this surah from the Quran service. Please try again.',
    });
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

if (existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      index: false,
      maxAge: '7d',
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
      },
    })
  );
  app.get('*', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('*', (req, res) => {
    res
      .status(503)
      .type('text/plain')
      .send('DisplayHub is not built yet. Run "npm run build" first, then start the server again.');
  });
}

/* ------------------------------------------------------------------ */
/* Live rooms (display <-> control panel)                              */
/* ------------------------------------------------------------------ */

/** @type {Map<string, {code:string, display:WebSocket|null, controls:Set<WebSocket>, state:object|null, pending:object[], createdAt:number, updatedAt:number}>} */
const rooms = new Map();

function isDisplayOnline(room) {
  return Boolean(room.display && room.display.readyState === WebSocket.OPEN);
}

function generateRoomCode() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) code += ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
  throw new Error('Could not create a room code');
}

function createRoom(code) {
  const room = {
    code,
    display: null,
    controls: new Set(),
    state: null,
    pending: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  rooms.set(code, room);
  return room;
}

function normalizeRoom(value) {
  if (typeof value !== 'string') return '';
  const code = value.trim().toUpperCase();
  return ROOM_PATTERN.test(code) ? code : '';
}

function send(ws, message) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(message));
  } catch {
    /* socket is closing */
  }
}

function sendPeers(room) {
  const message = {
    type: 'peers',
    displayOnline: isDisplayOnline(room),
    controlsOnline: room.controls.size,
  };
  send(room.display, message);
  for (const control of room.controls) send(control, message);
}

function sendStateToControls(room) {
  for (const control of room.controls) {
    send(control, { type: 'state', state: room.state });
  }
}

function asFinite(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(value, min, max, fallback) {
  const n = asFinite(value, fallback);
  return Math.min(max, Math.max(min, n));
}

function shortText(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const allowedStatus = ['idle', 'loading', 'playing', 'paused', 'error'];
  const status = allowedStatus.includes(raw.status) ? raw.status : 'idle';

  let surah = null;
  if (raw.surah && typeof raw.surah === 'object') {
    const number = Number(raw.surah.number);
    if (Number.isInteger(number) && number >= 1 && number <= TOTAL_SURAHS) {
      surah = {
        number,
        name: shortText(raw.surah.name, 80),
        englishName: shortText(raw.surah.englishName, 80),
        englishNameTranslation: shortText(raw.surah.englishNameTranslation, 120),
        numberOfAyahs: Math.round(clamp(raw.surah.numberOfAyahs, 1, 286, 1)),
        revelationType: raw.surah.revelationType === 'Medinan' ? 'Medinan' : 'Meccan',
      };
    }
  }

  return {
    status,
    surah,
    ayah: Math.round(clamp(raw.ayah, 1, 286, 1)),
    ayahCount: Math.round(clamp(raw.ayahCount, 0, 286, surah ? surah.numberOfAyahs : 0)),
    volume: clamp(raw.volume, 0, 1, 0.9),
    duration: Math.max(0, asFinite(raw.duration, 0)),
    position: Math.max(0, asFinite(raw.position, 0)),
    needsTap: Boolean(raw.needsTap),
    error: raw.error ? shortText(String(raw.error), 200) : null,
    updatedAt: Date.now(),
  };
}

function sanitizeCommand(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { action } = raw;
  switch (action) {
    case 'playSurah': {
      const surahNumber = Number(raw.surahNumber);
      if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > TOTAL_SURAHS) {
        return null;
      }
      const ayah = Number(raw.ayah);
      return {
        action,
        surahNumber,
        ayah: Number.isInteger(ayah) && ayah >= 1 ? Math.min(ayah, 286) : 1,
      };
    }
    case 'seekAyah': {
      const ayah = Number(raw.ayah);
      if (!Number.isInteger(ayah) || ayah < 1) return null;
      return { action, ayah: Math.min(ayah, 286) };
    }
    case 'setVolume':
      return { action, volume: clamp(raw.volume, 0, 1, 0.9) };
    case 'toggle':
    case 'pause':
    case 'resume':
    case 'stop':
    case 'nextAyah':
    case 'prevAyah':
      return { action };
    default:
      return null;
  }
}

function leaveRoom(ws, notify = true) {
  const meta = ws.meta;
  ws.meta = null;
  if (!meta) return;
  const room = rooms.get(meta.room);
  if (!room) return;
  room.updatedAt = Date.now();
  if (meta.role === 'display') {
    if (room.display === ws) {
      room.display = null;
      if (notify) sendPeers(room);
    }
  } else if (meta.role === 'control') {
    room.controls.delete(ws);
    if (notify) sendPeers(room);
  }
}

function handleDisplayJoin(ws, msg) {
  leaveRoom(ws, false);
  const requested = normalizeRoom(msg.room);
  let code;

  if (requested) {
    const existing = rooms.get(requested);
    if (!existing) {
      code = requested;
    } else if (!isDisplayOnline(existing) || existing.display === ws) {
      code = requested;
    } else {
      code = generateRoomCode();
    }
  } else {
    code = generateRoomCode();
  }

  const room = rooms.has(code) ? rooms.get(code) : createRoom(code);
  room.display = ws;
  room.updatedAt = Date.now();
  ws.meta = { role: 'display', room: code };

  const state = sanitizeState(msg.state);
  if (state) room.state = state;

  send(ws, { type: 'room:ready', room: code, state: room.state });

  // Commands sent while the display was away are delivered now.
  const pending = room.pending.splice(0);
  for (const command of pending) send(ws, { type: 'command', command });

  sendStateToControls(room);
  sendPeers(room);
}

function handleControlJoin(ws, msg) {
  const code = normalizeRoom(msg.room);
  const room = code ? rooms.get(code) : null;
  if (!room) {
    send(ws, { type: 'room:notfound', room: code });
    return;
  }
  if (ws.meta?.role === 'control' && ws.meta.room === code) {
    send(ws, {
      type: 'room:joined',
      room: code,
      state: room.state,
      displayOnline: isDisplayOnline(room),
      controlsOnline: room.controls.size,
    });
    return;
  }
  leaveRoom(ws, false);
  room.controls.add(ws);
  room.updatedAt = Date.now();
  ws.meta = { role: 'control', room: code };
  send(ws, {
    type: 'room:joined',
    room: code,
    state: room.state,
    displayOnline: isDisplayOnline(room),
    controlsOnline: room.controls.size,
  });
  sendPeers(room);
}

function handleMessage(ws, msg) {
  switch (msg.type) {
    case 'display:join':
      handleDisplayJoin(ws, msg);
      break;

    case 'display:state': {
      if (ws.meta?.role !== 'display') return;
      const room = rooms.get(ws.meta.room);
      if (!room || room.display !== ws) return;
      const state = sanitizeState(msg.state);
      if (!state) return;
      room.state = state;
      room.updatedAt = Date.now();
      sendStateToControls(room);
      break;
    }

    case 'control:join':
      handleControlJoin(ws, msg);
      break;

    case 'control:command': {
      if (ws.meta?.role !== 'control') return;
      const room = rooms.get(ws.meta.room);
      if (!room || !room.controls.has(ws)) return;
      const command = sanitizeCommand(msg.command);
      if (!command) return;
      if (isDisplayOnline(room)) {
        send(room.display, { type: 'command', command });
      } else {
        // Only the latest queued surah matters, so drop older ones first.
        if (command.action === 'playSurah') {
          room.pending = room.pending.filter((item) => item.action !== 'playSurah');
        }
        room.pending.push(command);
        if (room.pending.length > MAX_PENDING_COMMANDS) {
          room.pending.splice(0, room.pending.length - MAX_PENDING_COMMANDS);
        }
        room.updatedAt = Date.now();
        send(ws, { type: 'queued' });
      }
      break;
    }

    case 'control:leave': {
      if (ws.meta?.role !== 'control') return;
      leaveRoom(ws, true);
      break;
    }

    case 'ping':
      send(ws, { type: 'pong' });
      break;

    default:
      break;
  }
}

const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.meta = null;
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;
    try {
      handleMessage(ws, msg);
    } catch (error) {
      console.error('[ws] message failed:', error.message);
      send(ws, { type: 'error', message: 'Something went wrong. Please try again.' });
    }
  });
  ws.on('close', () => leaveRoom(ws, true));
  ws.on('error', () => {});
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {
      /* ignore */
    }
  }
  const cutoff = Date.now() - ROOM_TTL_MS;
  for (const [code, room] of rooms) {
    if (!isDisplayOnline(room) && room.controls.size === 0 && room.updatedAt < cutoff) {
      rooms.delete(code);
    }
  }
}, 30000);
heartbeat.unref?.();

wss.on('close', () => clearInterval(heartbeat));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`DisplayHub is running at http://localhost:${PORT}`);
  getSurahList()
    .then((list) => console.log(`[quran] Cached ${list.length} surahs from AlQuran Cloud`))
    .catch((error) => console.warn('[quran] Could not warm the surah cache:', error.message));
});

function shutdown() {
  clearInterval(heartbeat);
  wss.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
