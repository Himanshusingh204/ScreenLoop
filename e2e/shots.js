// Regenerates the pictures on the website (client/public/images), the README ones (docs/images) and the share preview.
// Needs the app running. Chrome only.
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const APP = process.env.APP || 'http://localhost:5173';
const SITE = path.join(__dirname, '../client/public/images');
const DOCS = path.join(__dirname, '../docs/images');
fs.mkdirSync(SITE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The "film": a night scene drawn in code, so no copyrighted footage is needed
const FILM = () => {
  navigator.mediaDevices.getDisplayMedia = async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
    const g = c.getContext('2d'); let t = 0;
    const rnd = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
    const ridge = (base, amp, seed, color) => {
      g.fillStyle = color; g.beginPath(); g.moveTo(0, 720);
      for (let x = 0; x <= 1280; x += 8) g.lineTo(x, base - amp * (Math.sin(x / 170 + seed) * 0.5 + Math.sin(x / 67 + seed * 2.3) * 0.28 + Math.sin(x / 29 + seed * 5) * 0.09));
      g.lineTo(1280, 720); g.fill();
    };
    setInterval(() => {
      t += 1;
      const sky = g.createLinearGradient(0, 0, 0, 720);
      sky.addColorStop(0, '#0b1033'); sky.addColorStop(0.5, '#4b2a6b'); sky.addColorStop(0.78, '#e0705a'); sky.addColorStop(1, '#ffc27a');
      g.fillStyle = sky; g.fillRect(0, 0, 1280, 720);
      for (let i = 0; i < 150; i += 1) { g.globalAlpha = 0.35 + 0.6 * rnd(i + 900) * Math.abs(Math.sin(t / 40 + i)); g.fillStyle = '#fff'; g.fillRect(rnd(i) * 1280, rnd(i + 300) * 330, 2, 2); }
      g.globalAlpha = 1; g.shadowColor = '#ffe9c4'; g.shadowBlur = 70; g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(910, 210, 58, 0, 7); g.fill(); g.shadowBlur = 0;
      ridge(470, 110, 1.2, '#6b3a6e'); ridge(550, 90, 4.1, '#3b2354'); ridge(640, 70, 7.7, '#170f2e');
    }, 66);
    return c.captureStream(15);
  };
};

(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-fake-ui-for-media-stream'] });
  const open = async (viewport, scale = 1.5, mobile = false) => {
    const p = await (await b.newContext({ viewport, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' })).newPage();
    await p.addInitScript(FILM);
    await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('', 'NotAllowedError'); }; });
    return p;
  };
  const shot = async (p, name, alsoAs) => {
    const file = path.join(SITE, `${name}.jpg`);
    await p.screenshot({ path: file, type: 'jpeg', quality: 80 });
    if (alsoAs) fs.copyFileSync(file, path.join(DOCS, `${alsoAs}.jpg`));
  };
  const join = async (p, url, name) => { await p.goto(url); await p.fill('#display-name', name); await p.click('#join-btn'); await p.locator('.controlbar').waitFor(); };
  const say = async (p, text) => { await p.fill('#chat-input', text); await p.keyboard.press('Enter'); await sleep(500); };

  const DESKTOP = { width: 1360, height: 800 };
  const PHONE = { width: 390, height: 844 };
  const only = process.argv[2]; // `node shots.js room`, `meet` or `home` takes just that part
  if (!only || only === 'room') {
  const host = await open(DESKTOP, 1);
  await host.goto(APP);
  await host.click('#create-room-submit-btn'); await host.fill('#display-name', 'Maya'); await host.click('#join-btn');
  await host.locator('#share-screen-btn').click(); await sleep(1500);
  await host.click('#share-modal-btn'); await sleep(600);
  const link = await host.inputValue('#share-full-link');
  await sleep(3000); // the toast leaves; then show the public address, not localhost
  await host.$eval('#share-full-link', (el) => { el.value = 'https://screen-loop.vercel.app/room/' + el.value.split('/room/')[1]; });
  await shot(host, 'invite');
  await host.keyboard.press('Escape');

  const leo = await open(DESKTOP, 1); await join(leo, link, 'Leo');
  const zoe = await open(PHONE, 2, true); await join(zoe, link, 'Zoe');
  await sleep(4000);
  await say(host, 'Everyone can see it?'); await say(leo, 'Yes, picture and sound are perfect'); await say(host, 'Great, starting now'); await say(zoe, 'That sky!');
  await zoe.evaluate(() => document.activeElement.blur());
  await sleep(4500); // let the toasts leave
  await shot(host, 'room-host'); await shot(leo, 'room', 'watch-room'); await shot(zoe, 'room-phone', 'watch-room-phone');
  await leo.setViewportSize({ width: 1200, height: 630 }); await sleep(800);
  await leo.screenshot({ path: path.join(__dirname, '../client/public/og-image.png'), scale: 'css' });

  await Promise.all([host, leo, zoe].map((p) => p.context().close())); // six live videos at once is too much for one browser
  }

  if (!only || only === 'meet') {
  const id = `demo-${Date.now().toString(36).slice(-5)}`; const meet = [];
  for (const n of ['Maya', 'Leo', 'Zoe', 'Sam']) {
    const p = await open(DESKTOP, 1); meet.push(p);
    await p.goto(`${APP}/meet/${id}`); await p.getByLabel('Your display name').fill(n); await p.getByRole('button', { name: 'Join now' }).click(); await p.locator('.meet-controlbar').waitFor();
  }
  await meet[1].getByLabel('Share screen').click(); await meet[2].getByLabel('Raise hand').click(); await sleep(6000);
  await shot(meet[0], 'meet', 'meet');

  await Promise.all(meet.map((p) => p.context().close()));
  }

  if (only && only !== 'home') return b.close();
  // Last: the home page shows the pictures above
  const home = await open(DESKTOP, 1); await home.goto(APP); await sleep(3500);
  await home.screenshot({ path: path.join(DOCS, 'home.jpg'), type: 'jpeg', quality: 86 });
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
