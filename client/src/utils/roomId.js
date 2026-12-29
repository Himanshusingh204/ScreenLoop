// roomId.js — Generate and validate room IDs
// Uses crypto.getRandomValues() for secure randomness.

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const ROOM_ID_LENGTH = 10;

/**
 * Generate a cryptographically secure 10-char alphanumeric room ID.
 * Uses crypto.getRandomValues() instead of Math.random().
 */
export function generateRoomId() {
  const bytes = new Uint8Array(ROOM_ID_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CHARS[b % CHARS.length]).join('');
}

/**
 * Build the full room invite link from a room ID and optional key.
 */
export function buildRoomLink(roomId, roomKey) {
  const url = `${window.location.origin}/room/${roomId}`;
  return roomKey ? `${url}#${roomKey}` : url;
}

/**
 * Turn what someone pasted (full link, path or bare code) into a path on this site, or null if it is neither.
 * Only the path and key are used, so a pasted link can never lead to another site.
 */
export function parseInvite(input, kind = 'room') {
  const text = input.trim();
  let path = `/${kind}/${text}`;
  if (/^(https?:\/\/|\/|[\w.-]+\.[a-z]+\/)/i.test(text)) {
    try {
      const url = new URL(/^[\w.-]+\.[a-z]+\//i.test(text) ? `https://${text}` : text, window.location.origin);
      path = url.pathname + url.hash;
    } catch {
      return null;
    }
  }
  return /^\/(room|meet)\/[A-Za-z0-9_-]{1,20}\/?(#.*)?$/.test(path) ? path : null;
}
