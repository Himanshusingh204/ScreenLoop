// serverUrl.js — where the signaling server is, as seen from THIS device.
const isLoopback = (host) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]';

/**
 * A phone that opens http(s)://192.168.x.x:5173 must not be sent to "localhost": that is the phone itself.
 * There (and on https pages, where http would be blocked) use our own origin; Vite and nginx forward /socket.io.
 */
export function resolveServerUrl(configured, dev, page) {
  const url = configured || (dev ? 'http://localhost:4000' : page.origin);
  if (!isLoopback(new URL(url).hostname)) return url;
  return isLoopback(page.hostname) && page.protocol === 'http:' ? url : page.origin;
}

// VITE_SIGNALING_URL is the deprecated name, still honoured for existing deployments
export const SERVER_URL = resolveServerUrl(
  import.meta.env.VITE_SERVER_URL || import.meta.env.VITE_SIGNALING_URL,
  import.meta.env.DEV,
  window.location
);
