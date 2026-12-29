// useSignalingSocket.js — Single Socket.IO connection manager (Phase 2)
// Unifies Room.jsx + MeetRoom.jsx connection boilerplate so fixes apply once.
// Owns: connect, connected flag, reconnect backoff state, cleanup.
// Does NOT own room/meet join logic — callers attach their own listeners.

import { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';

const DEFAULT_TRANSPORTS = ['websocket', 'polling'];

export function useSignalingSocket(
  url,
  options = {}
) {
  const {
    transports = DEFAULT_TRANSPORTS,
    reconnection = true,
    reconnectionDelay = 1000,
    reconnectionAttempts = 15,
    onReconnectFailedMessage = 'Could not reconnect. Please refresh.',
    onReconnectFailed = null,
    room = null, // sent as ?room= so the load balancer can pin a room to one node
  } = options;

  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const socketRef = useRef(null);
  const failedCbRef = useRef(onReconnectFailed);
  failedCbRef.current = onReconnectFailed;
  // Keep latest callbacks in refs so the socket effect doesn't re-run per render
  const onReconnectFailedMessageRef = useRef(onReconnectFailedMessage);
  useEffect(() => {
    onReconnectFailedMessageRef.current = onReconnectFailedMessage;
  }, [onReconnectFailedMessage]);
  const transportsKey = Array.isArray(transports) ? transports.join(',') : String(transports);

  useEffect(() => {
    if (!url) return undefined;

    const s = io(url, {
      reconnection,
      reconnectionDelay,
      reconnectionAttempts,
      ...(room ? { query: { room } } : {}),
      transports: transportsKey ? transportsKey.split(',') : DEFAULT_TRANSPORTS,
    });
    socketRef.current = s;
    setSocket(s);

    const handleConnect = () => {
      setConnected(true);
      setReconnecting(false);
      setReconnectAttempt(0);
    };
    const handleDisconnect = () => setConnected(false);
    const handleAttempt = (attempt) => {
      setReconnecting(true);
      setReconnectAttempt(attempt);
    };
    const handleReconnect = () => {
      setReconnecting(false);
      setReconnectAttempt(0);
    };
    const handleFailed = () => {
      setReconnecting(false);
      if (failedCbRef.current) failedCbRef.current(onReconnectFailedMessageRef.current);
    };
    s.on('connect', handleConnect);
    s.on('disconnect', handleDisconnect);
    // socket.io v3+ emits these on the manager (socket.io), not on the socket
    s.io.on('reconnect_attempt', handleAttempt);
    s.io.on('reconnect', handleReconnect);
    s.io.on('reconnect_failed', handleFailed);

    // Phones: an unlocked screen or a switch between Wi-Fi and mobile data should reconnect now, not after a timeout
    const reconnectNow = () => {
      s.disconnect(); // connect() alone does nothing while socket.io waits between two tries
      s.connect();
    };
    const wake = () => {
      if (document.visibilityState === 'visible' && !s.connected) reconnectNow();
    };
    const handleOnline = () => {
      if (s.connected) s.io.engine?.close(); // this connection belonged to the previous network
      else reconnectNow();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', handleOnline);
      s.off('connect', handleConnect);
      s.off('disconnect', handleDisconnect);
      s.io.off('reconnect_attempt', handleAttempt);
      s.io.off('reconnect', handleReconnect);
      s.io.off('reconnect_failed', handleFailed);
      s.disconnect();
      socketRef.current = null;
      setSocket(null);
    };
  }, [url, reconnection, reconnectionDelay, reconnectionAttempts, transportsKey, room]);

  const disconnect = useCallback(() => {
    const s = socketRef.current;
    if (s) s.disconnect();
  }, []);

  return {
    socket,
    socketRef,
    connected,
    reconnecting,
    reconnectAttempt,
    setReconnecting,
    setReconnectAttempt,
    disconnect,
  };
}
