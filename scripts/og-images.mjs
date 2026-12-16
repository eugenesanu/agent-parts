#!/usr/bin/env node
// Draws the share pictures: the card a link to the site gets on X, LinkedIn, Slack or in a message.
// Each one is made from the site itself: a part's own card from the Parts page, with the logo and the part's
// name beside it. Node 22 and Google Chrome, no packages.
//
//   node scripts/og-images.mjs                      every picture, from the dev server on :3470
//   node scripts/og-images.mjs --base https://…     from another copy of the site
//   node scripts/og-images.mjs --only undo-window   some of them (part slugs, a flow's slug, or home)
//
// Writes public/og/<slug>.jpg and src/site/share.json, which the pages read for their titles, descriptions
// and pictures. Run it again after adding or changing a part.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'public/og');
const MANIFEST = path.join(ROOT, 'src/site/share.json');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9471;

// A card is laid out at 1200x630, the size every network asks for, and saved at twice that, so it stays
// sharp where a feed draws it at 600 wide on a dense screen. JPEG, because not every network reads WebP.
const WIDE = 1200;
const TALL = 630;
const DENSITY = 2;
const QUALITY = 90;

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const BASE = opt('base', 'http://localhost:3470').replace(/\/$/, '');
const ONLY = opt('only', '').split(',').filter(Boolean);
const wanted = (slug) => !ONLY.length || ONLY.includes(slug);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const MARK = readFileSync(path.join(ROOT, 'brand/agent-parts-mark-white.svg'), 'utf8');
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// A card says one thing: the logo, the name, and the part itself as large as the card allows.
const SHEET = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@600&family=Inter:wght@500&display=block">
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${WIDE}px; height: ${TALL}px; overflow: hidden; background: #121212; color: #fff; }
  body { position: relative; font-family: Inter, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
  .lockup { display: flex; align-items: center; gap: 12px; font: 600 24px/30px 'Funnel Display', sans-serif; }
  .lockup svg { display: block; width: 30px; height: 30px; }
  .lockup span { position: relative; top: -1px; }
  .name { font: 500 64px/66px Inter; letter-spacing: -0.035em; text-wrap: balance; }

  .part .lockup { position: absolute; left: 64px; top: 58px; }
  .part .name { position: absolute; left: 64px; bottom: 56px; width: 372px; }
  .part .tile { position: absolute; right: 24px; top: 38px; width: 740px; height: 555px; }

  .flow { position: absolute; inset: 0; background: #0c0c0c; }
  .flow .lockup { position: absolute; left: 64px; top: 56px; }
  .flow .kind { position: absolute; right: 64px; top: 56px; font: 500 20px/30px Inter; color: rgba(255, 255, 255, 0.42); }
  .flow .name { position: absolute; left: 64px; top: 116px; font-size: 56px; line-height: 60px; }
  .flow .shot { position: absolute; left: 64px; top: 220px; width: 1072px; height: 410px; overflow: hidden; border-radius: 14px 14px 0 0; background: #141414; box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 -24px 80px rgba(0, 0, 0, 0.5); }
  .flow .shot img { display: block; width: 100%; }
  .flow .fade { position: absolute; left: 0; right: 0; bottom: 0; height: 72px; background: linear-gradient(to top, #0c0c0c, rgba(12, 12, 12, 0)); }

  .home .back { position: absolute; inset: 0; width: ${WIDE}px; height: ${TALL}px; }
  .home .words { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .home .lockup { gap: 14px; font-size: 28px; line-height: 34px; }
  .home .lockup svg { width: 34px; height: 34px; }
  .home .name { margin-top: 44px; font-size: 80px; line-height: 84px; letter-spacing: -0.04em; }
</style></head><body></body></html>`;

// A flow's card shows its app on one telling step, shot on the flow's own page without the strips round it. A new
// flow needs a line here.
const FLOW_SHOTS = {
  'onboarding-that-fills-itself': { step: 'answer', window: '.of-window' },
  'plan-check-beside-the-drawing': { step: 'review', window: '.pc-window' },
  'hire-an-agent': { step: 'limits', window: '.hi-window' },
};
const FLOW_VIEW = { width: 1280, height: 800 };

const lockup = `<div class="lockup">${MARK}<span>Agent Parts</span></div>`;

const partCard = ({ name, tile }) =>
  `<div class="part">${lockup}<div class="name">${escape(name)}</div><img class="tile" src="${tile}" alt=""></div>`;

const flowCard = ({ name, tile }) =>
  `<div class="flow">${lockup}<div class="kind">Flow</div><div class="name">${escape(name)}</div><div class="shot"><img src="${tile}" alt=""></div><div class="fade"></div></div>`;

const homeCard = ({ title, back }) =>
  `<div class="home"><img class="back" src="${back}" alt=""><div class="words">${lockup}<div class="name">${title}</div></div></div>`;

// --- Chrome, over its DevTools protocol.

const profile = mkdtempSync(path.join(tmpdir(), 'agent-parts-og-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--mute-audio',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let version;
for (let tries = 0; tries < 100 && !version; tries++) {
  try {
    version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
  } catch {
    await sleep(100);
  }
}
if (!version) throw new Error('Chrome did not start');

const socket = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((open) => socket.addEventListener('open', open));
let count = 0;
const waiting = new Map();
let loaded = () => {};
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.method === 'Page.loadEventFired') return loaded();
  const call = waiting.get(message.id);
  if (!call) return;
  waiting.delete(message.id);
  if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`));
  else call.resolve(message.result);
});
const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const id = ++count;
    waiting.set(id, { resolve, reject, method });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const tab = (method, params) => send(method, params, sessionId);
await tab('Page.enable');
await tab('Runtime.enable');
// A tab behind another gets no animation frames, and a wave or an open menu is never drawn.
await tab('Page.bringToFront');
await tab('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });

const size = (width, height, deviceScaleFactor) =>
  tab('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
const run = async (expression) => {
  const answer = await tab('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (answer.exceptionDetails)
    throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
  return answer.result.value;
};
const open = async (url) => {
  const done = new Promise((resolve) => (loaded = resolve));
  await tab('Page.navigate', { url });
  await done;
  await run('document.fonts.ready.then(() => true)');
  await sleep(1500);
};
const shoot = async (format, clip) => {
  const shot = await tab('Page.captureScreenshot', {
    format,
    ...(format === 'jpeg' ? { quality: QUALITY } : {}),
    ...(clip ? { clip: { ...clip, scale: 1 } } : {}),
  });
  return shot.data;
};

try {
  // 1. The cards on the Parts page: the picture of each part, with its name and shelf.
  await size(1440, 1100, 4);
  await open(`${BASE}/parts/`);
  // On the dev server the page's own script takes seconds to start, and draws the waves and the open menus.
  await sleep(8000);
  const cards =
    await run(`[...document.querySelectorAll('article')].filter((card) => card.querySelector('h2 a')).map((card, index) => {
    const link = card.querySelector('h2 a');
    const href = link.getAttribute('href');
    return { index, href, slug: href.split('/').filter(Boolean).pop(), flow: href.startsWith('/flows/'), name: link.textContent.trim(), shelf: card.querySelector('h2 + span')?.textContent.trim() ?? '' };
  })`);
  // A part stands on the card itself here, not in the box it has on the Parts page: the box's fill and edge go,
  // and the fade at its foot runs into the card's own colour.
  await run(`(() => {
    const style = document.createElement('style');
    const part = 'article:not(:has(a[href^="/flows/"])) > div:first-child';
    style.textContent = part + ' { background: #121212 !important; box-shadow: none !important; } ' +
      part + ' > .bg-gradient-to-t { background-image: linear-gradient(to top, #121212, rgba(18, 18, 18, 0)) !important; }';
    document.head.append(style);
  })()`);
  await sleep(300);
  const picked = cards.filter((card) => wanted(card.slug));
  for (const card of picked.filter((card) => !card.flow)) {
    const box = await run(`(() => {
      const frame = [...document.querySelectorAll('article')].filter((card) => card.querySelector('h2 a'))[${card.index}].firstElementChild;
      frame.scrollIntoView({ block: 'center', behavior: 'instant' });
      const at = frame.getBoundingClientRect();
      // A clip is measured from the top of the page, not of the window.
      return { x: at.left + scrollX, y: at.top + scrollY, width: at.width, height: at.height };
    })()`);
    // A corner glow is drawn only once its card is in view, and the first one on the page takes longest. Each then gets
    // a moment for its first wave to rise.
    const glows = await run(`(async () => {
      const card = [...document.querySelectorAll('article')].filter((card) => card.querySelector('h2 a'))[${card.index}];
      const glow = card.querySelector('.kit-corner-glow');
      if (!glow) return false;
      const drawn = () => glow.getContext('2d').getImageData(0, 0, glow.width, glow.height).data.some((value) => value > 0);
      for (let tries = 0; tries < 100 && !drawn(); tries++) await new Promise((done) => setTimeout(done, 100));
      return drawn();
    })()`);
    await sleep(glows ? 1200 : 150);
    card.tile = `data:image/png;base64,${await shoot('png', box)}`;
    card.ratio = box.height / box.width;
  }

  // A flow's app, from its own page: the window alone, square-cornered and with no ring, as the card draws its own.
  for (const card of picked.filter((card) => card.flow)) {
    const shot = FLOW_SHOTS[card.slug];
    if (!shot) throw new Error(`no step set for the flow ${card.slug} in FLOW_SHOTS`);
    await size(FLOW_VIEW.width, FLOW_VIEW.height, DENSITY);
    await open(`${BASE}${card.href}?step=${shot.step}`);
    const box = await run(`(() => {
      const frame = document.querySelector(${JSON.stringify(shot.window)});
      frame.style.setProperty('border-radius', '0', 'important');
      frame.style.setProperty('box-shadow', 'none', 'important');
      const at = frame.getBoundingClientRect();
      return { x: at.left + scrollX, y: at.top + scrollY, width: at.width, height: at.height };
    })()`);
    await sleep(300);
    card.tile = `data:image/png;base64,${await shoot('png', box)}`;
  }

  // 2. Each part's one-line description, from its own page.
  const blurbs =
    await run(`Promise.all(${JSON.stringify(picked.filter((card) => !card.flow).map((card) => card.href))}.map(async (href) => {
    const page = new DOMParser().parseFromString(await (await fetch(href)).text(), 'text/html');
    return [href, page.querySelector('h1 + p')?.textContent.trim() ?? ''];
  }))`);
  for (const [href, blurb] of blurbs) picked.find((card) => card.href === href).blurb = blurb;
  const bare = picked.filter((card) => !card.flow && !card.blurb).map((card) => card.slug);
  if (bare.length) throw new Error(`no description found on the page of: ${bare.join(', ')}`);

  // 3. The home page's knobs without its words, as the backdrop of the site's own card.
  let home;
  if (wanted('home')) {
    await size(WIDE, TALL, DENSITY);
    await open(`${BASE}/`);
    home = await run(`(() => {
      const hero = document.querySelector('main section');
      const title = hero.querySelector('h1').innerHTML;
            const style = document.createElement('style');
      style.textContent = 'header, main section { visibility: hidden !important; } main section { height: ${TALL - 64}px; padding: 0 !important; }';
      document.head.append(style);
      window.scrollTo(0, 0);
      return { title };
    })()`);
    await sleep(900);
    home.back = `data:image/png;base64,${await shoot('png', { x: 0, y: 0, width: WIDE, height: TALL })}`;
  }

  // 4. Lay each card out and save it.
  await size(WIDE, TALL, DENSITY);
  await tab('Page.navigate', { url: 'about:blank' });
  await sleep(300);
  const { frameTree } = await tab('Page.getFrameTree');
  await tab('Page.setDocumentContent', { frameId: frameTree.frame.id, html: SHEET });
  const fonts = await run(`(async () => {
    for (let tries = 0; tries < 100 && document.styleSheets.length < 2; tries++) await new Promise((done) => setTimeout(done, 100));
    const faces = ["600 24px 'Funnel Display'", '500 64px Inter'];
    await Promise.all(faces.map((face) => document.fonts.load(face)));
    return faces.every((face) => document.fonts.check(face));
  })()`);
  if (!fonts) throw new Error('the fonts did not load');

  mkdirSync(OUT, { recursive: true });
  const save = async (slug, html) => {
    await run(`(async () => {
      document.body.innerHTML = ${JSON.stringify(html)};
      await Promise.all([...document.images].map((image) => image.decode()));
      return true;
    })()`);
    await sleep(80);
    const file = path.join(OUT, `${slug}.jpg`);
    writeFileSync(file, Buffer.from(await shoot('jpeg'), 'base64'));
    console.log(path.relative(ROOT, file));
  };

  const share = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
  for (const card of picked) {
    await save(card.slug, card.flow ? flowCard(card) : partCard(card));
    share[card.slug] = card.flow ? { name: card.name } : { name: card.name, blurb: card.blurb };
  }
  if (home) await save('home', homeCard(home));

  // Only what the Parts page still shows keeps its line, so a part that was taken out leaves the list.
  const live = new Set(cards.map((card) => card.slug));
  const sorted = Object.fromEntries(
    Object.keys(share)
      .filter((slug) => live.has(slug))
      .sort()
      .map((slug) => [slug, share[slug]]),
  );
  writeFileSync(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
  console.log(path.relative(ROOT, MANIFEST));
} finally {
  try {
    await send('Browser.close');
  } catch {}
  await sleep(200);
  chrome.kill('SIGKILL');
  rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
}
