import { useCallback, useEffect, useRef, useState } from 'react';

const ROOM_KEY = 'displayhub.room';

function websocketUrl() {
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${window.location.host}/ws`;
}

function readSavedRoom() {
  try {
    return window.localStorage.getItem(ROOM_KEY) || '';
  } catch {
    return '';
  }
}

/**
 * Keeps the display connected to the relay server.
 * The server gives this display a room code; controls use that code to send commands.
 */
export function useDisplaySocket({ getState, onCommand }) {
  const [status, setStatus] = useState('connecting');
  const [room, setRoom] = useState(readSavedRoom);

  const wsRef = useRef(null);
  const retryRef = useRef(0);
  const closedRef = useRef(false);
  const timerRef = useRef(null);
  const getStateRef = useRef(getState);
  const onCommandRef = useRef(onCommand);

  getStateRef.current = getState;
  onCommandRef.current = onCommand;

  useEffect(() => {
    closedRef.current = false;

    const scheduleReconnect = () => {
      if (closedRef.current) return;
      const delay = Math.min(5000, 700 * Math.pow(1.6, retryRef.current));
      retryRef.current += 1;
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(connect, delay);
    };

    const connect = () => {
      if (closedRef.current) return;
      let ws;
      try {
        ws = new WebSocket(websocketUrl());
      } catch {
        setStatus('offline');
        scheduleReconnect();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (closedRef.current || wsRef.current !== ws) return;
        let state = null;
        try {
          state = getStateRef.current();
        } catch {
          state = null;
        }
        const saved = readSavedRoom();
        try {
          ws.send(JSON.stringify({ type: 'display:join', room: saved || undefined, state }));
        } catch {
          /* socket closed before send */
        }
      };

      ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;
        if (msg.type === 'room:ready') {
          retryRef.current = 0;
          setStatus('online');
          if (msg.room) {
            setRoom(msg.room);
            try {
              window.localStorage.setItem(ROOM_KEY, msg.room);
            } catch {
              /* storage can be blocked on old browsers */
            }
          }
        } else if (msg.type === 'command') {
          if (msg.command && onCommandRef.current) onCommandRef.current(msg.command);
        }
      };

      ws.onclose = () => {
        if (wsRef.current !== ws) return;
        wsRef.current = null;
        if (closedRef.current) return;
        setStatus('offline');
        scheduleReconnect();
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          /* ignore */
        }
      };
    };

    connect();

    return () => {
      closedRef.current = true;
      window.clearTimeout(timerRef.current);
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws) {
        try {
          ws.close();
        } catch {
          /* ignore */
        }
      }
    };
  }, []);

  const sendState = useCallback((state) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify({ type: 'display:state', state }));
    } catch {
      /* socket is closing */
    }
  }, []);

  return { room, status, sendState };
}
