// One person's network blocks the media server: they must still see and be seen, in a watch room and in a call.
// Needs the app running with LiveKit and VITE_MEET_SFU=true. APP=<client url>; LK=<host:port of LiveKit>.
const { chromium } = require('playwright-core');
const APP = process.env.APP || 'http://localhost:5173';
const LK = process.env.LK || 'localhost:7880';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok) => { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'} [blocked] ${name}`); };
async function until(fn, ms = 60000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(300)) if (await fn().catch(() => false)) return true;
  return false;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--auto-select-desktop-capture-source=Entire screen'] });
  const open = async (blocked) => {
    const p = await (await browser.newContext({ permissions: ['camera', 'microphone'], viewport: { width: 900, height: 700 } })).newPage();
    await p.addInitScript(() => { navigator.mediaDevices.getDisplayMedia = (c) => navigator.mediaDevices.getUserMedia({ video: true, audio: !!c?.audio }); });
    if (blocked) {
      await p.routeWebSocket((u) => u.host === LK, (ws) => ws.close());
      await p.route((u) => u.host === LK, (r) => r.abort());
    }
    return p;
  };
  const moving = (p, sel) => p.evaluate(async (s) => {
    const v = document.querySelector(s); const a = v.getVideoPlaybackQuality().totalVideoFrames;
    await new Promise((r) => setTimeout(r, 700));
    return v.videoWidth > 0 && v.getVideoPlaybackQuality().totalVideoFrames > a;
  }, sel);

  const room = async () => {
    const [host, free, stuck] = await Promise.all([open(), open(), open(true)]);
    const enter = async (p, url, name) => { await p.goto(url); await p.fill('#display-name', name); await p.click('#join-btn'); };
    await host.goto(APP); await host.click('#create-room-submit-btn'); await host.fill('#display-name', 'Host'); await host.click('#join-btn');
    await host.click('#share-screen-btn'); await host.locator('#stop-share-btn').waitFor({ timeout: 60000 });
    await enter(free, host.url(), 'Free'); await enter(stuck, host.url(), 'Stuck');
    check('watch room: a normal viewer sees the film', await until(() => moving(free, '#main-video')));
    check('watch room: the blocked viewer sees it too', await until(() => moving(stuck, '#main-video')));
    await host.click('#stop-share-btn');
    check('watch room: stopping clears both screens', await until(async () => !(await free.locator('#main-video').isVisible()) && !(await stuck.locator('#main-video').isVisible()), 10000));
    await host.click('#share-screen-btn');
    check('watch room: sharing again reaches the blocked viewer', await until(() => moving(stuck, '#main-video')));
  };

  const call = async () => {
    const id = `b${Date.now().toString(36)}`;
    const people = [];
    for (const blocked of [false, true, false]) {
      const p = await open(blocked); people.push(p);
      await p.goto(`${APP}/meet/${id}`); await p.getByLabel('Your display name').fill(`P${people.length}`); await p.getByRole('button', { name: 'Join now' }).click(); await p.locator('.meet-controlbar').waitFor();
    }
    const live = (p) => p.evaluate(() => [...document.querySelectorAll('.meet-tile video')].filter((v) => v.videoWidth > 0 && v.srcObject?.active).length);
    for (const [i, p] of people.entries()) check(`call: ${i === 1 ? 'the blocked person' : `person ${i + 1}`} sees all three`, await until(async () => (await live(p)) === 3));
  };

  const guard = (name, fn) => fn().catch((e) => { console.log(e.message.split('\n')[0]); check(`${name} finished`, false); });
  await Promise.all([guard('watch room', room), guard('call', call)]);
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();
