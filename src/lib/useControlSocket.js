import { useCallback, useEffect, useRef, useState } from 'react';

const ROOM_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

function websocketUrl() {
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${window.location.host}/ws`;
}

export function normalizeRoomCode(value) {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Connection for the phone / computer control panel.
 * joinRoom(code) asks the server to attach to the display's room.
 */
export function useControlSocket() {
  const [wsStatus, setWsStatus] = useState('connecting');
  const [pairedRoom, setPairedRoom] = useState('');
  const [displayOnline, setDisplayOnline] = useState(false);
  const [controlsOnline, setControlsOnline] = useState(0);
  const [state, setState] = useState(null);
  const [roomError, setRoomError] = useState(null);
  const [joining, setJoining] = useState(false);

  const wsRef = useRef(null);
  const retryRef = useRef(0);
  const timerRef = useRef(null);
  const closedRef = useRef(false);
  const wantedRoomRef = useRef('');
  const joinedRef = useRef(false);

  const sendJoin = useCallback((code) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !code) return false;
    try {
      ws.send(JSON.stringify({ type: 'control:join', room: code }));
      return true;
    } catch {
      return false;
    }
  }, []);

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
      setWsStatus((prev) => (prev === 'online' ? prev : 'connecting'));
      let ws;
      try {
        ws = new WebSocket(websocketUrl());
      } catch {
        setWsStatus('offline');
        scheduleReconnect();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (closedRef.current || wsRef.current !== ws) return;
        retryRef.current = 0;
        setWsStatus('online');
        const code = wantedRoomRef.current;
        if (code) sendJoin(code);
      };

      ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'room:joined') {
          joinedRef.current = true;
          wantedRoomRef.current = msg.room;
          setPairedRoom(msg.room);
          setDisplayOnline(Boolean(msg.displayOnline));
          setControlsOnline(Number(msg.controlsOnline) || 0);
          setState(msg.state || null);
          setRoomError(null);
          setJoining(false);
        } else if (msg.type === 'state') {
          setState(msg.state || null);
        } else if (msg.type === 'peers') {
          setDisplayOnline(Boolean(msg.displayOnline));
          setControlsOnline(Number(msg.controlsOnline) || 0);
        } else if (msg.type === 'room:notfound') {
          const failedCode = msg.room || wantedRoomRef.current;
          joinedRef.current = false;
          wantedRoomRef.current = '';
          setPairedRoom('');
          setJoining(false);
          setState(null);
          setDisplayOnline(false);
          setRoomError({
            code: failedCode,
            message: `No display is using the code ${failedCode}. Check the code on the display and try again.`,
          });
        }
      };

      ws.onclose = () => {
        if (wsRef.current !== ws) return;
        wsRef.current = null;
        if (closedRef.current) return;
        setWsStatus('offline');
        setDisplayOnline(false);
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
  }, [sendJoin]);

  const joinRoom = useCallback(
    (rawCode) => {
      const code = normalizeRoomCode(rawCode);
      if (!ROOM_PATTERN.test(code)) {
        setRoomError({
          code,
          message: 'Enter the 6-character pairing code shown on the display.',
        });
        return false;
      }
      setRoomError(null);
      setJoining(true);
      wantedRoomRef.current = code;
      if (!sendJoin(code)) {
        // The socket is still connecting or reconnecting; onopen will send the join.
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          setJoining(false);
          setRoomError({
            code,
            message: 'Could not send the pairing request. Please try again.',
          });
          return false;
        }
      }
      return true;
    },
    [sendJoin]
  );

  const leaveRoom = useCallback(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && joinedRef.current) {
      try {
        ws.send(JSON.stringify({ type: 'control:leave' }));
      } catch {
        /* ignore */
      }
    }
    joinedRef.current = false;
    wantedRoomRef.current = '';
    setPairedRoom('');
    setState(null);
    setRoomError(null);
    setJoining(false);
    setDisplayOnline(false);
    setControlsOnline(0);
  }, []);

  const clearRoomError = useCallback(() => {
    setRoomError(null);
  }, []);

  const sendCommand = useCallback((command) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !joinedRef.current) return false;
    try {
      ws.send(JSON.stringify({ type: 'control:command', command }));
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    wsStatus,
    pairedRoom,
    displayOnline,
    controlsOnline,
    state,
    roomError,
    joining,
    joinRoom,
    leaveRoom,
    clearRoomError,
    sendCommand,
  };
}
