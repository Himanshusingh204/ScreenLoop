const crypto = require('crypto');
const { iceServersFor } = require('../src/iceServers');

afterEach(() => vi.unstubAllEnvs());

describe('iceServersFor', () => {
  it('issues an expiring credential coturn can verify, without the secret', () => {
    vi.stubEnv('TURN_URLS', 'turn:t.example:3478, turns:t.example:443');
    vi.stubEnv('TURN_SECRET', 'shh');
    const [s] = iceServersFor('sock1', 1_000_000);
    expect(s.urls).toEqual(['turn:t.example:3478', 'turns:t.example:443']);
    expect(s.username).toBe(`${1000 + 12 * 3600}:sock1`);
    expect(s.credential).toBe(crypto.createHmac('sha1', 'shh').update(s.username).digest('base64'));
    expect(JSON.stringify(s)).not.toContain('shh');
  });
  it('sends nothing unless both settings are present', () => {
    vi.stubEnv('TURN_URLS', 'turn:t.example:3478');
    vi.stubEnv('TURN_SECRET', '');
    expect(iceServersFor('x')).toBeUndefined();
  });
});
