// Authorization, host recovery and abuse limits added in the hardening pass.
const { registerHandlers } = require('../src/socketHandlers');
const { getRoom, touchRoom, sweepExpiredRooms } = require('../src/roomManager');

let ip = 0;
function setup(roomId, { pin } = {}) {
  const socks = new Map();
  const sent = [];
  const io = {
    to: (to) => ({ emit: (event, payload) => sent.push({ to, event, payload }) }),
    sockets: { sockets: socks, adapter: { rooms: new Map() } },
  };
  const make = (id, address = `10.77.${++ip % 250}.${id.length}`) => {
    const handlers = new Map();
    const conn = new Map();
    const s = {
      id, data: {}, handshake: { address }, emits: [], relayed: [], handlers, conn: { on: (e, f) => conn.set(e, f) }, beat: () => conn.get('heartbeat')(),
      on: (e, f) => handlers.set(e, f),
      use: (f) => { s.mw = f; },
      emit: (event, payload) => s.emits.push({ event, payload }),
      join() {}, leave() {},
      to: () => ({ emit: (event, payload) => s.relayed.push({ event, payload }) }),
    };
    socks.set(id, s);
    registerHandlers(s, io);
    return s;
  };
  const host = make(`${roomId}-host`);
  fire(host, 'room:create', { roomId, name: 'Host', pin });
  return { io, sent, make, host };
}
const fire = (s, e, p) => s.handlers.get(e)(p);
const got = (s, e) => s.emits.filter((x) => x.event === e).map((x) => x.payload);
const segment = { fromX: 0, fromY: 0, toX: 1, toY: 1, color: '#fff', width: 4, tool: 'pen' };

describe('host-only actions', () => {
  it.each([
    ['sync:pointer', { x: 0.5, y: 0.5 }],
    ['sync:draw', { stroke: segment }],
    ['sync:clear-draw', {}],
  ])('%s is relayed for the host and refused for a guest', (event, payload) => {
    const roomId = `ho-${event.replace(/\W/g, '')}`;
    const { make, host } = setup(roomId);
    const guest = make(`${roomId}-g`);
    fire(guest, 'room:join', { roomId, name: 'G' });
    guest.relayed.length = 0;
    fire(guest, event, { roomId, ...payload });
    expect(guest.relayed).toHaveLength(0);
    fire(host, event, { roomId, ...payload });
    expect(host.relayed.map((r) => r.event)).toEqual([event]);
  });

  it('a guest cannot stop the stream, close the room or inject an offer', () => {
    const { make, host, sent } = setup('ho-stop');
    const guest = make('ho-stop-g');
    fire(guest, 'room:join', { roomId: 'ho-stop', name: 'G' });
    sent.length = 0;
    fire(guest, 'webrtc:stop', { roomId: 'ho-stop' });
    fire(guest, 'room:close', { roomId: 'ho-stop' });
    fire(guest, 'webrtc:offer', { targetId: host.id, offer: { sdp: 'x' } });
    expect(sent).toHaveLength(0);
    expect(getRoom('ho-stop').participants.size).toBe(2);
    fire(host, 'webrtc:offer', { targetId: guest.id, offer: { sdp: 'x' } });
    expect(sent.map((s) => s.event)).toEqual(['webrtc:offer']);
  });

  it('a guest without the media server can ask the host, and only the host, for a direct stream', () => {
    const { make, host, sent } = setup('ho-direct');
    const guest = make('ho-direct-g');
    fire(guest, 'room:join', { roomId: 'ho-direct', name: 'G' });
    sent.length = 0;
    fire(guest, 'webrtc:need-offer', { roomId: 'another-room' });
    fire(host, 'webrtc:need-offer', { roomId: 'ho-direct' });
    expect(sent).toHaveLength(0);
    fire(guest, 'webrtc:need-offer', { roomId: 'ho-direct' });
    expect(sent.map((s) => s.event)).toEqual(['webrtc:need-offer']);
  });

  it.each([['sync:play', {}], ['sync:pause', {}], ['sync:seek', { time: 1 }]])('%s from a guest is refused once host-only is on', (event, extra) => {
    const roomId = `pc-${event.slice(5)}`;
    const { make, host } = setup(roomId);
    const guest = make(`${roomId}-g`);
    fire(guest, 'room:join', { roomId, name: 'G' });
    guest.relayed.length = 0;
    fire(guest, event, { roomId, ...extra });
    expect(guest.relayed).toHaveLength(1);
    fire(host, 'room:host-only-toggle', { roomId, enabled: true });
    fire(guest, event, { roomId, ...extra });
    expect(guest.relayed).toHaveLength(1);
    fire(host, event, { roomId, ...extra });
    expect(host.relayed).toHaveLength(1);
  });

  it('room:close tells everyone and deletes the room', () => {
    const { make, host } = setup('ho-close');
    let acked = false;
    const guest = make('ho-close-g');
    fire(guest, 'room:join', { roomId: 'ho-close', name: 'G' });
    host.handlers.get('room:close')({ roomId: 'ho-close' }, () => { acked = true; });
    expect(host.relayed.some((s) => s.event === 'room:closed')).toBe(true);
    expect(acked).toBe(true);
    expect(getRoom('ho-close')).toBeNull();
    expect(guest.data.roomId).toBeNull();
  });
});

describe('host recovery', () => {
  it('the returning host reclaims the room; a wrong token does not', () => {
    const { make, host, sent } = setup('rec');
    const token = got(host, 'room:joined')[0].hostToken;
    const guest = make('rec-g');
    fire(guest, 'room:join', { roomId: 'rec', name: 'G' });
    expect(got(guest, 'room:joined')[0].hostToken).toBeUndefined(); // guests never see it
    fire(host, 'disconnect', 'transport close');
    expect(getRoom('rec').hostId).toBe(guest.id);

    const thief = make('rec-thief');
    fire(thief, 'room:join', { roomId: 'rec', name: 'T', hostToken: 'guess' });
    expect(got(thief, 'room:joined')[0].isHost).toBe(false);

    const back = make('rec-back');
    fire(back, 'room:join', { roomId: 'rec', name: 'Host', hostToken: token });
    expect(got(back, 'room:joined')[0].isHost).toBe(true);
    expect(getRoom('rec').hostId).toBe(back.id);
    expect(sent.some((s) => s.to === guest.id && s.event === 'room:demoted')).toBe(true);
  });

  it('a deliberate transfer revokes the old host token', () => {
    const { make, host } = setup('rec2');
    const token = got(host, 'room:joined')[0].hostToken;
    const guest = make('rec2-g');
    fire(guest, 'room:join', { roomId: 'rec2', name: 'G' });
    fire(host, 'room:transfer-host', { roomId: 'rec2', newHostId: guest.id });
    fire(host, 'disconnect', 'x');
    const back = make('rec2-back');
    fire(back, 'room:join', { roomId: 'rec2', name: 'Host', hostToken: token });
    expect(getRoom('rec2').hostId).toBe(guest.id);
  });

  it('the token does not bypass the PIN', () => {
    const { make, host } = setup('rec3', { pin: '1234' });
    const token = got(host, 'room:joined')[0].hostToken;
    const s = make('rec3-s');
    fire(s, 'room:join', { roomId: 'rec3', name: 'X', pin: 'nope', hostToken: token });
    expect(got(s, 'room:joined')).toHaveLength(0);
  });
});

describe('abuse limits', () => {
  it('joining your own room does not reset PIN guesses against another', () => {
    const { make } = setup('pin-victim', { pin: '4821' });
    const addr = '10.99.0.1';
    for (let i = 0; i < 5; i++) {
      fire(make(`pin-a${i}`, addr), 'room:join', { roomId: 'pin-victim', name: 'A', pin: String(i) });
      const own = make(`pin-own${i}`, addr);
      const other = make(`pin-oth${i}`, addr);
      fire(own, 'room:create', { roomId: `pin-mine${i}`, name: 'A', pin: 'x' });
      fire(other, 'room:join', { roomId: `pin-mine${i}`, name: 'A', pin: 'x' });
    }
    const last = make('pin-last', addr);
    fire(last, 'room:join', { roomId: 'pin-victim', name: 'A', pin: '4821' });
    expect(got(last, 'room:error')[0].message).toMatch(/Too many failed PIN/);
  });

  it('drops events past the per-socket flood cap', () => {
    const { host } = setup('flood');
    let passed = 0;
    for (let i = 0; i < 1000; i++) host.mw(['sync:pointer'], () => { passed++; });
    expect(passed).toBeGreaterThanOrEqual(300);
    expect(passed).toBeLessThanOrEqual(600); // the loop may straddle two windows
  });

  it('a guest cannot delete a message the server has no record of; the host can', () => {
    const { make, host, sent } = setup('del');
    const guest = make('del-g');
    fire(guest, 'room:join', { roomId: 'del', name: 'G' });
    sent.length = 0;
    fire(guest, 'chat:delete', { roomId: 'del', msgId: 'unknown', msgTimestamp: Date.now() });
    expect(sent).toHaveLength(0);
    fire(host, 'chat:delete', { roomId: 'del', msgId: 'unknown', msgTimestamp: 1 });
    expect(sent.map((s) => s.event)).toEqual(['chat:deleted']);
  });

  it('accepts a fully encrypted 500-character message but not 2 KB of plain text', () => {
    const { host, sent } = setup('len');
    fire(host, 'chat:message', { roomId: 'len', text: 'x'.repeat(2038), enc: true });
    expect(sent.filter((s) => s.event === 'chat:message')).toHaveLength(1);
    fire(host, 'chat:message', { roomId: 'len', text: 'x'.repeat(501), enc: false });
    fire(host, 'chat:message', { roomId: 'len', text: 'x'.repeat(2049), enc: true });
    expect(sent.filter((s) => s.event === 'chat:message')).toHaveLength(1);
  });

  it('answers an invalid room link instead of leaving the user waiting', () => {
    const { make } = setup('badlink');
    const s = make('badlink-s');
    fire(s, 'room:join', { roomId: 'no spaces!', name: 'A' });
    expect(got(s, 'room:error')[0].message).toMatch(/not found/i);
  });
});

it('a silent audience keeps the room alive through the transport heartbeat', () => {
  const { host } = setup('movie');
  getRoom('movie').lastActivityAt = 1;
  host.beat();
  sweepExpiredRooms();
  expect(getRoom('movie')).not.toBeNull();
  getRoom('movie').lastActivityAt = 1;
  sweepExpiredRooms();
  expect(getRoom('movie')).toBeNull();
  touchRoom('movie'); // unknown id is safe
});

it('sfu:token fails fast when no media server is configured', async () => {
  const saved = process.env.LIVEKIT_URL;
  delete process.env.LIVEKIT_URL;
  const { host } = setup('nosfu');
  const res = await new Promise((r) => host.handlers.get('sfu:token')({ kind: 'watch', roomId: 'nosfu' }, r));
  if (saved !== undefined) process.env.LIVEKIT_URL = saved;
  expect(res).toEqual({ error: 'Media server not configured' });
});
