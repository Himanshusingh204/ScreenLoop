// Clicks every room and Meet control with real Chrome tabs and checks the effect on the OTHER side, not just the button.
// APP=<client url>; MODE=sfu|p2p only labels the output (the server decides: LIVEKIT_URL set or not).
const { chromium } = require('playwright-core');
const APP = process.env.APP || 'http://localhost:5173';
const MODE = process.env.MODE || 'sfu';
const ARGS = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, extra = '') => { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'} [${MODE}] ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
async function until(fn, ms = 12000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => false);
    if (v) return v;
    if (Date.now() > end) return false;
    await sleep(200);
  }
}
const FAKE_SCREEN = () => {
  navigator.mediaDevices.getDisplayMedia = async (c) => {
    window.__ask = c;
    const cv = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
    const g = cv.getContext('2d'); let t = 0;
    setInterval(() => { t += 1; g.fillStyle = `hsl(${(t * 5) % 360},70%,45%)`; g.fillRect(0, 0, 1280, 720); }, 66); // 15 fps keeps several encoders affordable on one laptop
    const s = cv.captureStream(30);
    const ac = new AudioContext(); const o = ac.createOscillator(); const d = ac.createMediaStreamDestination();
    o.connect(d); o.start(); s.addTrack(d.stream.getAudioTracks()[0]);
    window.__screen = s;
    return s;
  };
};
const video = (p) => p.evaluate(() => { const v = document.querySelector('#main-video'); return { w: v.videoWidth, paused: v.paused, muted: v.muted, vol: v.volume, f: v.getVideoPlaybackQuality().totalVideoFrames, audio: v.srcObject?.getAudioTracks().length || 0, shown: getComputedStyle(v).display !== 'none', on: v.srcObject?.getVideoTracks()[0]?.enabled }; });
const playing = async (p) => { const a = await video(p); await sleep(500); const b = await video(p); return b.shown && b.w > 0 && b.f > a.f; };
const ink = (p) => p.evaluate(() => { const c = document.querySelector('.annotation-canvas'); return c ? c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((x) => x) : false; });
const menu = async (p, name) => { await p.getByRole('button', { name: 'More controls' }).click(); await p.locator('.ctrl-popup-panel').getByRole('button', { name }).click(); await p.keyboard.press('Escape'); };

async function newPage(browser, name, errors, opts = {}) {
  const ctx = await browser.newContext({ permissions: opts.denied ? [] : ['camera', 'microphone', 'clipboard-read', 'clipboard-write'], acceptDownloads: true, viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => { if (/falling back|using P2P fallback/.test(m.text())) p.fellBack = true; if (m.type() === 'error') errors.push(`${name}: ${(/same key/.test(m.text()) ? m.text() : m.text().slice(0, 160))}`); });
  p.on('dialog', (d) => (/Also block/.test(d.message()) ? d.dismiss() : d.accept()));
  p.lines = [];
  await p.routeWebSocket(/\/socket\.io\//, (ws) => { ws.connectToServer(); p.lines.push(ws); }); // so a test can cut the line
  await p.addInitScript(FAKE_SCREEN);
  if (opts.denied) await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; });
  return p;
}
const cutLine = (p) => p.lines.at(-1).close({ code: 4000 });
async function enter(p, url, name, pin) {
  await p.goto(url);
  await p.fill('#display-name', name);
  if (pin) await p.fill('#room-pin', pin);
  await p.click('#join-btn');
}

async function room(browser, errors) {
  const host = await newPage(browser, 'host', errors);
  const ann = await newPage(browser, 'ann', errors);
  const ben = await newPage(browser, 'ben', errors);

  // Home: a PIN set there must protect the room
  await host.goto(APP);
  await host.fill('#create-pin-input', '4821');
  await host.click('#create-room-submit-btn');
  await host.fill('#display-name', 'Hana');
  await host.click('#join-btn');
  await host.locator('#share-screen-btn').waitFor();
  const link = await (async () => { await host.click('#share-modal-btn'); const v = await host.inputValue('#share-full-link'); await host.getByLabel('Copy full room invite link').click(); const c = await host.evaluate(() => navigator.clipboard.readText()); check('Invite: copied link matches and carries the key', c === v && /#.{40,}/.test(v), c); await host.keyboard.press('Escape'); return v; })();
  check('Invite modal closes on Escape', await until(async () => !(await host.locator('.share-modal-card').count()), 2000));
  await enter(ann, link, 'Ann');
  check('PIN from Home protects the room (join without it is refused)', await until(() => ann.getByText('Incorrect PIN').isVisible()));
  await ann.fill('#room-pin', '4821'); await ann.click('#join-btn');
  await ann.locator('.controlbar').waitFor();

  // Share
  await host.getByRole('button', { name: 'More controls' }).click(); await host.selectOption('#quality-select', '720p'); await host.keyboard.press('Escape');
  await host.click('#share-screen-btn');
  check('Share: the viewer sees moving picture', await until(() => playing(ann), 20000), JSON.stringify(await video(ann)));
  check('Share: the host sees their own preview, silent', (await until(() => playing(host))) && (await video(host)).muted);
  const asked = await host.evaluate(() => window.__ask.video.width?.ideal ?? window.__ask.video.width?.max ?? window.__ask.video.width);
  check('Quality choice reaches the capture (720p)', asked === 1280, String(asked));
  check('Film sound arrives in the same player', await until(async () => (await video(ann)).audio === 1), JSON.stringify(await video(ann)));
  await enter(ben, link, 'Ben', '4821');
  check('Late joiner gets the running stream', await until(() => playing(ben), 20000));

  // Volume
  await ann.click('#mute-btn'); check('Mute silences the film', (await video(ann)).muted);
  await ann.keyboard.press('m'); check('M un-mutes', !(await video(ann)).muted);
  await ann.locator('#volume-slider').fill('0.3'); check('Volume slider works', Math.abs((await video(ann)).vol - 0.3) < 0.02);
  await menu(ann, /Volume boost/); check('Boost takes over from the element (no double sound)', (await video(ann)).muted);
  await menu(ann, /Volume boost/); await menu(ann, /Volume boost/); check('Boost off returns to normal', !(await video(ann)).muted);

  if (process.env.WANT_SFU) check('Media really used the SFU, not the fallback', !host.fellBack && !ann.fellBack);
  // Playback
  await ann.click('#playback-btn');
  check('Pause works for the person pressing it and for others', await until(async () => (await video(ann)).paused && (await video(ben)).paused));
  await ann.click('#playback-btn');
  check('Resume works for everyone', await until(async () => !(await video(ann)).paused && !(await video(ben)).paused));
  await menu(host, /Only host can pause/);
  check('Host-only locks the viewers’ pause button', await until(() => ann.locator('#playback-btn').isDisabled()));
  await host.click('#playback-btn'); check('Host can still pause everyone', await until(async () => (await video(ann)).paused)); await host.click('#playback-btn');
  await menu(host, /Only host can pause/); await until(() => ann.locator('#playback-btn').isEnabled());

  // Draw, pointer, reactions
  const box = await host.locator('#main-video').boundingBox();
  await host.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  check('Laser pointer shows for viewers', await until(() => ann.locator('.shared-pointer').isVisible()));
  await host.getByRole('button', { name: 'Draw on the screen' }).click();
  await host.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await host.mouse.down(); await host.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2 + 40, { steps: 6 }); await host.mouse.up();
  check('Drawing appears for viewers', await until(() => ink(ann)));
  for (const t of ['Highlighter tool', 'Eraser tool', 'Pen tool']) { await host.getByLabel(t).click(); if ((await host.getByLabel(t).getAttribute('aria-pressed')) !== 'true') check(`${t} selects`, false); }
  await host.getByTitle('Clear all drawings').click(); check('Clear wipes the drawing for viewers', await until(async () => !(await ink(ann))));
  await host.getByTitle('Exit Draw Mode').click(); check('Draw toolbar closes', !(await host.locator('.annotation-toolbar').count()));
  await ann.getByRole('button', { name: 'Send a reaction' }).click(); await ann.getByLabel('Send 🍿 reaction').click();
  check('Reaction floats on the host’s screen', await until(() => host.locator('.floating-emoji').count(), 4000)); await ann.keyboard.press('Escape');

  // Chat, starting with a full-length message
  for (const p of [host, ann, ben]) await p.click('#tab-chat');
  const long = 'é'.repeat(500);
  await ann.fill('#chat-input', long); await ann.click('#chat-send-btn');
  check('500-character encrypted message arrives', await until(() => host.getByText(long).count()));
  await ann.fill('#chat-input', 'hello'); await ann.keyboard.press('Enter');
  check('Chat arrives decrypted; typing indicator shows', (await until(() => host.locator('.chat-message-text', { hasText: /^hello$/ }).count())) && (await host.locator('.chat-typing-indicator').count()));
  const mine = ann.locator('.chat-message', { hasText: /hello$/ });
  await mine.hover(); await mine.getByLabel('Edit message').click(); await ann.locator('.chat-edit-input').fill('hello there'); await ann.getByRole('button', { name: 'Save' }).click();
  check('Edit reaches others', await until(() => host.getByText('hello there').count()));
  for (let i = 1; i <= 8; i++) { await ann.fill('#chat-input', `line ${i}`); await ann.keyboard.press('Enter'); await sleep(350); } // the search box appears once there is something to search
  await ann.getByLabel('Search chat messages').fill('zzz'); check('Search filters', await until(() => ann.getByText('No messages match').isVisible())); await ann.getByLabel('Clear search').click();
  await ann.getByLabel('Choose an emoji').click(); await ann.getByLabel('Insert 🎬 emoji').click(); check('Emoji picker inserts', (await ann.inputValue('#chat-input')) === '🎬'); await ann.fill('#chat-input', '');
  await ann.locator('.chat-message', { hasText: 'hello there' }).getByLabel('Delete message').click();
  check('Delete reaches others', await until(async () => !(await host.getByText('hello there').count())));
  await host.click('#sidebar-toggle-btn'); check('Sidebar closes on desktop', !(await host.locator('.sidebar').isVisible()));
  await ann.fill('#chat-input', 'psst'); await ann.keyboard.press('Enter');
  check('Unread badge while the sidebar is closed', await until(() => host.locator('#sidebar-toggle-btn .chat-unread-badge').count())); await host.click('#sidebar-toggle-btn');

  // More menu
  await menu(ann, 'Audio only'); check('Audio only (viewer) covers the picture', (await ann.locator('.audio-only-cover').isVisible()) && !(await video(ann)).on); await menu(ann, 'Audio only');
  await menu(ann, 'Stream details'); check('Stream details show real numbers', await until(async () => { const t = await ann.locator('.stats-grid').innerText(); return !/\n0 kbps/.test(t) && /\d+×\d+/.test(t) && !/\n0 fps/.test(t); }, 12000), await ann.locator('.stats-grid').innerText()); await ann.getByLabel('Close stream details').click();
  await menu(host, /Record to this device/); await sleep(2500);
  const [dl] = await Promise.all([host.waitForEvent('download', { timeout: 8000 }).catch(() => null), host.getByLabel('Stop recording').click()]);
  check('Recording downloads a file with content', dl && require('fs').statSync(await dl.path()).size > 5000);
  if (MODE === 'sfu') {
    await menu(host, /Narrate/); await ann.waitForTimeout(1500); await menu(ann, /Hear described audio/);
    check('Described audio plays for a viewer who opts in', await until(() => ann.evaluate(() => document.getElementById('livekit-described-audio')?.muted === false))); await menu(host, /Narrate/);
  }
  await ann.evaluate(() => document.activeElement?.blur()); await ann.keyboard.press('p'); check('P opens picture in picture', await until(() => ann.evaluate(() => !!document.pictureInPictureElement), 3000)); await ann.keyboard.press('p');
  await ann.click('#fullscreen-btn'); check('Fullscreen enters', await until(() => ann.evaluate(() => !!document.fullscreenElement), 3000)); await ann.keyboard.press('f'); check('F leaves fullscreen', await until(() => ann.evaluate(() => !document.fullscreenElement), 3000));
  await ann.getByLabel('Toggle live captions').click(); check('Captions switch on', await until(() => ann.locator('[data-testid=captions]').count(), 5000), await ann.evaluate(() => JSON.stringify({ pressed: document.querySelector('[aria-label="Toggle live captions"]')?.getAttribute('aria-pressed'), audio: document.querySelector('#main-video').srcObject?.getAudioTracks().length }))); await ann.getByLabel('Toggle live captions').click();
  await ann.getByLabel('Switch to light theme').click(); check('Theme switches', (await ann.evaluate(() => document.documentElement.dataset.theme)) === 'light'); await ann.getByLabel('Switch to dark theme').click();

  // Browser's own "Stop sharing" bar
  await host.evaluate(() => { const t = window.__screen.getVideoTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
  check('Browser “Stop sharing” resets the host button', await until(() => host.locator('#share-screen-btn').isVisible()));
  check('…and clears the viewers’ screen', await until(async () => !(await video(ann)).shown));
  await host.click('#share-screen-btn'); check('Sharing again works', await until(() => playing(ann), 20000));
  await host.click('#stop-share-btn'); check('Stop Sharing clears the viewers’ screen', await until(async () => !(await video(ann)).shown));
  await host.click('#share-screen-btn'); await until(() => playing(ann), 20000);

  // Host refresh keeps the room, the role and the PIN
  await host.reload();
  check('Host refresh: still the host', await until(() => host.locator('#share-screen-btn').isVisible(), 15000));
  check('…nobody else kept the host role', await until(async () => !(await ann.locator('#share-screen-btn').count())));
  await host.click('#share-screen-btn'); check('…and can stream to the same viewers', await until(() => playing(ann), 20000));

  // Dropped connection
  await cutLine(ann);
  check('Dropped line: says so, then re-joins by itself', await until(() => ann.getByText('Reconnected').first().isVisible()));
  check('…and the picture is back', await until(() => playing(ann), 20000));

  // Kick, transfer, close
  await host.click('#tab-people').catch(() => {});
  await host.getByLabel('Kick Ben from the room').click(); check('Kick removes the viewer and says so', await until(() => ben.getByText('You were removed').isVisible())); await sleep(1500); check('…and the others keep their picture after the key change', await until(() => playing(ann)));
  await cutLine(ben); await sleep(4000); check('…and a dropped connection does not put Ben back', !(await host.getByLabel('Kick Ben from the room').count()));
  await host.getByLabel('Make Ann the new host').click(); check('Transfer: Ann can share', await until(() => ann.locator('#share-screen-btn').isVisible(), 15000)); check('…the old host cannot', !(await host.locator('#share-screen-btn').count()));
  await sleep(1500); await ann.click('#share-screen-btn'); check('New host’s stream reaches the old host', await until(() => playing(host), 25000));
  await ann.locator('.leave-room-btn').click(); await ann.locator('.modal-card, [role=dialog], [role=alertdialog]').getByRole('button', { name: 'End room' }).click();
  check('End room ends it for everyone', await until(() => host.getByText('The host has ended the room').first().isVisible()));
  await enter(ann, link, 'Ann'); check('A closed room cannot be re-entered', await until(() => ann.getByText(/Room not found/).first().isVisible()));
}

const tiles = (p) => p.evaluate(() => [...document.querySelectorAll('.meet-tile video')].filter((v) => v.videoWidth > 0 && v.srcObject?.active).length);
async function meet(browser, errors) {
  const id = `c${MODE}${Date.now().toString(36)}`;
  const cat = await newPage(browser, 'cat', errors); const dan = await newPage(browser, 'dan', errors); const eve = await newPage(browser, 'eve', errors, { denied: true });
  await cat.goto(`${APP}/meet`); await cat.locator('#meet-code').fill('not a code!!'); await cat.getByRole('button', { name: 'Join', exact: true }).click(); check('Meet: bad code is explained', await cat.getByText('does not look like').isVisible());
  await cat.locator('#meet-code').fill(`${APP}/meet/${id}?x=1`); await cat.getByRole('button', { name: 'Join', exact: true }).click(); await cat.getByLabel('Your display name').fill('Cat');
  await cat.getByRole('button', { name: /Test camera/ }).click();
  check('Lobby preview shows the camera', await until(() => cat.evaluate(() => { const v = document.querySelector('.meet-lobby-video video'); return v.videoWidth > 0 && getComputedStyle(v).visibility === 'visible'; })));
  await cat.getByLabel('Mute microphone').click(); await cat.getByRole('button', { name: 'Join now' }).click();
  check('Muted in the lobby stays muted in the call', await until(() => cat.getByLabel('Unmute microphone').isVisible()));
  check('Alone: invite button copies the link', await (async () => { await cat.getByRole('button', { name: 'Copy invite link' }).click(); return (await cat.evaluate(() => navigator.clipboard.readText())).endsWith(`/meet/${id}`); })());
  for (const [p, n] of [[dan, 'Dan'], [eve, 'Eve']]) { await p.goto(`${APP}/meet/${id}`); await p.getByLabel('Your display name').fill(n); await p.getByRole('button', { name: 'Join now' }).click(); await p.locator('.meet-controlbar').waitFor(); }
  check('Meet: everyone connects, including someone with no devices', await until(async () => (await tiles(cat)) >= 2 && (await tiles(dan)) >= 2 && (await tiles(eve)) >= 2, 20000), `${await tiles(cat)},${await tiles(dan)},${await tiles(eve)}`);
  const danTile = cat.locator('.meet-tile', { hasText: 'Dan' });
  await dan.getByLabel('Turn off camera').click(); check('Camera off shows the initial to others', await until(() => danTile.locator('.meet-tile-avatar-fallback').isVisible()));
  check('…while their voice stays attached', await danTile.locator('video').evaluate((v) => v.srcObject?.getAudioTracks().length === 1 && !v.muted));
  await dan.getByLabel('Turn on camera').click(); await until(async () => !(await danTile.locator('.meet-tile-avatar-fallback').count()));
  await dan.getByLabel('Mute microphone').click(); check('Mute badge shows to others', await until(() => danTile.getByLabel('Microphone off').isVisible())); await dan.getByLabel('Unmute microphone').click();
  await dan.getByLabel('Raise hand').click(); check('Raised hand shows to others and to me', (await until(() => danTile.locator('.meet-hand-badge').isVisible())) && (await dan.locator('.meet-hand-badge').count()) === 1); await dan.getByLabel('Lower hand').click();
  await dan.getByRole('button', { name: 'Reactions' }).click(); await dan.getByLabel('Celebrate').click(); check('Reaction floats for others', await until(() => cat.locator('.floating-emoji').count(), 4000));
  await eve.getByLabel('Share screen').click(); // no camera: hardest case
  const eveTile = cat.locator('.meet-tile', { hasText: 'Eve' });
  check('Screen share works without a camera', await until(() => eveTile.locator('video').evaluate((v) => v.videoWidth > 320 && getComputedStyle(v).visibility === 'visible'), 15000));
  await cat.getByRole('button', { name: 'Leave meeting' }).click(); await cat.goto(`${APP}/meet/${id}`); await cat.getByRole('button', { name: 'Join now' }).click();
  check('Joining mid-share shows the screen', await until(() => eveTile.locator('video').evaluate((v) => v.videoWidth > 320 && getComputedStyle(v).visibility === 'visible'), 20000));
  await cutLine(dan); await until(() => dan.getByText('Connection lost').isVisible(), 4000); await until(async () => !(await dan.getByText('Connection lost').count())); check('Dropped line in Meet: everyone sees each other again', await until(async () => (await cat.locator('.meet-tile').count()) === 3 && (await tiles(cat)) >= 2 && (await tiles(dan)) >= 2, 25000), `${await tiles(cat)},${await tiles(dan)}`);
  await eve.getByLabel('Stop sharing screen').click(); check('Screen share stops', await until(() => eveTile.locator('.meet-tile-avatar-fallback').isVisible()));
  await dan.getByLabel('Audio and Video Settings').click();
  const opts = await dan.locator('#device-audio option').evaluateAll((o) => o.map((x) => x.value)); const before = await dan.locator('#device-audio').inputValue(); const other = opts.find((o) => o && o !== before);
  await dan.selectOption('#device-audio', other); check('Settings really switch the microphone', await until(async () => (await dan.locator('#device-audio').inputValue()) === other), `${opts.length} mics`); await dan.getByRole('button', { name: 'Done' }).click();
  await dan.getByLabel('Chat', { exact: true }).click(); await dan.getByLabel('Chat message').fill('hi https://example.com'); await dan.getByLabel('Send message').click();
  check('Chat badge counts unread', await until(async () => (await cat.getByLabel('Chat', { exact: true }).locator('.badge').innerText()) === '1')); await cat.getByLabel('Chat', { exact: true }).click(); check('Meet chat arrives with a clickable link', await until(() => cat.locator('.meet-chat-msg-text a').count())); await cat.getByLabel('Close chat').click(); await dan.getByLabel('Close chat').click();
  await dan.getByLabel('People').click(); check('People lists all three', (await dan.locator('.meet-person').count()) === 3); await dan.getByLabel('Close people panel').click();
  await dan.getByLabel('Meeting info').click(); await dan.locator('.meet-link').click(); check('Meeting info copies the link', (await dan.evaluate(() => navigator.clipboard.readText())).endsWith(id)); await dan.getByRole('button', { name: 'Close', exact: true }).click();
  if (process.env.WANT_SFU) check('Media really used the SFU, not the fallback', !dan.fellBack && !cat.fellBack);
  await dan.getByRole('button', { name: 'Leave meeting' }).click(); check('Leave returns to Meet and removes the tile', (await until(async () => dan.url().endsWith('/meet'))) && (await until(async () => !(await danTile.count()))));
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ARGS });
  const errors = [];
  const guard = (name, fn) => fn(browser, errors).catch((e) => check(`${name} suite finished`, false, e.message.split('\n').slice(0, 4).join(' | ')));
  const only = process.env.ONLY; // room | meet, to split the run
  await Promise.all([only !== 'meet' && guard('room', room), only !== 'room' && guard('meet', meet)]);
  // Not page faults: this machine's sound device refusing many tabs at once, and LiveKit logging the kick and the key change that follows (the picture check covers that)
  const real = errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|WebSocket connection|audio device or the WebAudio renderer|InvalidKey: Decryption failed|could not determine track dimensions|already in CLOSING|User-Initiated Abort|data channel '.*' closed unexpectedly/.test(e));
  check('No page errors in any tab', !real.length, [...new Set(real)].join('\n   '));
  await browser.close();
  console.log(`${MODE}: ${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})();
