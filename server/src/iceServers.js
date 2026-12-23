// iceServers.js — short-lived TURN credentials (coturn `use-auth-secret` / TURN REST scheme).
// Only the server knows TURN_SECRET; a copied credential stops working after the TTL.
const crypto = require('crypto');

const TTL_S = 12 * 3600; // longer than a film night: the credential must still be valid if the network changes mid-call

function iceServersFor(id, now = Date.now()) {
  const urls = (process.env.TURN_URLS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!urls.length || !process.env.TURN_SECRET) return undefined;
  const username = `${Math.floor(now / 1000) + TTL_S}:${id}`;
  const credential = crypto.createHmac('sha1', process.env.TURN_SECRET).update(username).digest('base64');
  return [{ urls, username, credential }];
}

module.exports = { iceServersFor };
