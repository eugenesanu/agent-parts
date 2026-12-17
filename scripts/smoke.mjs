#!/usr/bin/env node
// Opens every page of the site and presses every state of every part, the way a visitor would, and fails on what
// a visitor would see break: an uncaught error, an error in the console, or a stage left empty. It also reads the
// file behind every part's install line, and draws every state still to measure its words (scripts/readability.mjs).
// Node 22 and Google Chrome, no packages.
//
//   node scripts/smoke.mjs                      against the dev server on :3470
//   node scripts/smoke.mjs --base https://…     against another copy of the site
//   node scripts/smoke.mjs --only undo-window,prompt-box  only these parts, by the name in their address
//
// Exits 1 with a list of what broke and where, 0 when every page and state held up.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DEVICE_SCALE, readStill } from './readability.mjs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PAGES = ['/', '/parts/', '/about/', '/introduction/', '/installation/', '/skill/'];
// Long enough for a state's first motion to start and for anything it throws to surface.
const SETTLE_MS = 900;
const STATE_MS = 700;

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const BASE = opt('base', 'http://localhost:3470').replace(/\/$/, '');
const ONLY = opt('only', '').split(',').filter(Boolean);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// On the dev server every recompile can tell the open pages to reload or swap their code, which would wipe a state
// mid-check. The page keeps its line to the server, which it needs to start, but no longer hears those messages.
const KEEP_STILL = `(() => {
  const Socket = window.WebSocket;
  const heard = (listener) => (event) => {
    if (typeof event.data === 'string' && /^\\{"type":"(reloadPage|turbopack-message)"/.test(event.data)) return;
    return typeof listener === 'function' ? listener(event) : listener.handleEvent(event);
  };
  window.WebSocket = new Proxy(Socket, {
    construct(target, args) {
      const socket = new target(...args);
      if (!/\\/_next\\/(webpack-)?hmr/.test(String(args[0]))) return socket;
      const add = socket.addEventListener.bind(socket);
      socket.addEventListener = (type, listener, options) => add(type, type === 'message' && listener ? heard(listener) : listener, options);
      let onmessage = null;
      add('message', (event) => onmessage && heard(onmessage)(event));
      Object.defineProperty(socket, 'onmessage', { get: () => onmessage, set: (listener) => (onmessage = listener) });
      return socket;
    },
  });
})()`;

// --- Chrome, over its DevTools protocol. It picks its own free port and writes it into the profile.

const profile = mkdtempSync(path.join(tmpdir(), 'agent-parts-smoke-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--mute-audio',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

// A Chrome that cannot start (not installed at that path) reports it here, and the run below says so.
let failedToStart = null;
chrome.once('error', (error) => (failedToStart = error));
const exited = new Promise((done) => {
  chrome.once('exit', done);
  chrome.once('error', done);
});
// Chrome still writes its cache for a moment after it is told to go, so the profile goes once it has exited.
const removeProfile = () => {
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  } catch {}
};
const cleanUp = async () => {
  chrome.kill('SIGTERM');
  await Promise.race([exited, sleep(5000)]);
  chrome.kill('SIGKILL');
  removeProfile();
};
// A last resort for an exit the run below did not plan for, such as an error thrown outside it.
process.on('exit', () => {
  chrome.kill('SIGKILL');
  removeProfile();
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => cleanUp().then(() => process.exit(130)));

const problems = [];
let pages = 0;
let states = 0;
let stills = 0;
let installs = 0;

try {
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let tries = 0; tries < 150 && !existsSync(portFile) && !failedToStart; tries++) await sleep(100);
  if (!existsSync(portFile))
    throw new Error(`Chrome did not start${failedToStart ? `: ${failedToStart.message}` : ''}`);
  const [port, socketPath] = readFileSync(portFile, 'utf8').trim().split('\n');

  const socket = new WebSocket(`ws://127.0.0.1:${port}${socketPath}`);
  await new Promise((open, fail) => {
    socket.addEventListener('open', open);
    socket.addEventListener('error', fail);
  });
  let count = 0;
  const waiting = new Map();
  let where = '';
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      problems.push(`${where}: uncaught ${(details.exception?.description ?? details.text).split('\n')[0]}`);
      return;
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const text = message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' ');
      problems.push(`${where}: console error ${text.split('\n')[0].slice(0, 300)}`);
      return;
    }
    // The browser's own errors, such as a file or a fetch that failed, come through the Log domain.
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      const { text, url } = message.params.entry;
      problems.push(`${where}: console error ${`${text.split('\n')[0]}${url ? ` ${url}` : ''}`.slice(0, 300)}`);
      return;
    }
    const call = waiting.get(message.id);
    if (!call) return;
    waiting.delete(message.id);
    if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`));
    else call.resolve(message.result);
  });
  // A Chrome that dies mid-run would leave every call waiting forever: they fail instead, and the run reports it.
  socket.addEventListener('close', () => {
    for (const call of waiting.values()) call.reject(new Error('Chrome closed the connection'));
    waiting.clear();
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      if (socket.readyState !== WebSocket.OPEN) return reject(new Error('Chrome closed the connection'));
      const id = ++count;
      waiting.set(id, { resolve, reject, method });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const tab = (method, params) => send(method, params, sessionId);
  await tab('Page.enable');
  await tab('Runtime.enable');
  await tab('Log.enable');
  await tab('Page.addScriptToEvaluateOnNewDocument', { source: KEEP_STILL });
  await tab('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  const run = async (expression) => {
    const answer = await tab('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (answer.exceptionDetails)
      throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
    return answer.result.value;
  };
  // A page counts as open once it is the one asked for, has loaded, and shows what `ready` looks for: the dev
  // server may still be compiling it, so this waits rather than judging a page half drawn.
  const open = async (url, ready, { settle = SETTLE_MS, still = false } = {}) => {
    where = url.slice(BASE.length) || '/';
    await tab('Page.navigate', { url });
    const check = `location.href === ${JSON.stringify(url)} && document.readyState === 'complete' && Boolean(${ready})`;
    let fine = false;
    for (let tries = 0; tries < 300 && !fine; tries++) {
      await sleep(100);
      fine = await run(check).catch(() => false);
    }
    await run('document.fonts.ready.then(() => true)');
    await sleep(settle);
    if (!still) pages += 1;
    return fine;
  };

  // Under a part's stage sits a row of buttons: Replay, then one per state.
  const ROW = `document.querySelector('[role="tabpanel"]')?.lastElementChild`;
  const STATES = `[...(${ROW}?.querySelectorAll(':scope > button[aria-pressed]') ?? [])]`;

  // The stage is what stands above that row: empty means nothing in it has a size.
  const STAGE = `(() => {
    const stage = ${ROW}?.previousElementSibling;
    if (!stage) return 'no stage';
    const drawn = [...stage.querySelectorAll('*')].some((node) => {
      const box = node.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    });
    return drawn ? '' : 'empty stage';
  })()`;
  const checkStage = async (label) => {
    const fault = await run(STAGE);
    if (fault) problems.push(`${where}${label}: ${fault}`);
  };

  // The film on the Introduction page: its key in the page (the top bar's search key opens a window too) opens the player, the
  // file it plays is there, and the cross closes it.
  const FILM = `document.querySelector('dialog:has(video)')`;
  const checkFilm = async () => {
    await run(`document.querySelector('main button[aria-haspopup="dialog"]')?.click()`);
    if (!(await run(`Boolean(${FILM}?.open)`))) {
      problems.push(`${where}: the film did not open`);
      return;
    }
    const found = await run(
      `fetch(${FILM}.querySelector('video').src, { method: 'HEAD' }).then((answer) => answer.ok, () => false)`,
    );
    if (!found) problems.push(`${where}: the film's file is missing`);
    await run(`${FILM}.querySelector('button').click()`);
    let shut = false;
    for (let tries = 0; tries < 30 && !shut; tries++) {
      await sleep(100);
      shut = await run(`!${FILM}.open`);
    }
    if (!shut) problems.push(`${where}: the film did not close`);
  };

  // The phone's menu: opened half way down a page, the page's edge meets the drawer's; opened again on its way out it
  // stays; a line in it leads to its page, and the page is back in place with the keyboard on the menu's key.
  const checkMenu = async () => {
    await tab('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await run('window.scrollTo(0, 600)');
    await sleep(200);
    const key = `document.querySelector('.site-page .site-menu-key')`;
    const state = `(document.documentElement.dataset.menu ?? 'shut')`;
    const gap = `Math.abs(document.querySelector('.site-page').getBoundingClientRect().right - document.querySelector('.site-menu-panel').getBoundingClientRect().left)`;
    const expect = async (check, fault) => {
      if (!(await run(check))) problems.push(`${where}: the menu ${fault}`);
    };
    await run(`${key}.click()`);
    await sleep(1000);
    await expect(`${state} === 'open' && document.querySelector('.site-menu').open`, 'did not open');
    await expect(`${gap} < 1`, 'and the page do not meet');
    await expect('Math.round(window.scrollY) === 600', 'moved the page under it');
    await run(`document.querySelector('.site-menu').click()`);
    await sleep(200);
    await run(`${key}.click()`);
    await sleep(1000);
    await expect(`${state} === 'open'`, 'did not open again on its way out');
    await run(`document.querySelector('.site-menu-link[href="/about/"]').click()`);
    for (let tries = 0; tries < 100 && (await run(`location.pathname !== '/about/'`)); tries++) await sleep(100);
    await sleep(1000);
    await expect(`location.pathname === '/about/' && window.scrollY === 0`, 'did not lead to its page');
    await expect(`${state} === 'shut' && !document.querySelector('.site-page').style.clipPath`, 'did not shut');
    await expect(`document.activeElement === ${key}`, 'did not give the keyboard back');
    await tab('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  };

  // 1. Every part and flow, as the Parts page lists them.
  await open(`${BASE}/parts/`, `document.querySelector('article h2 a')`);
  const links = await run(
    `[...new Set([...document.querySelectorAll('article h2 a')].map((link) => link.getAttribute('href')))]`,
  );
  if (!links.length) throw new Error('no parts found on /parts/');
  const flows = links.filter((href) => href.startsWith('/flows/'));
  const parts = links.filter(
    (href) => !href.startsWith('/flows/') && (!ONLY.length || ONLY.includes(href.replace(/\//g, ''))),
  );
  const unknown = ONLY.filter((name) => !parts.includes(`/${name}/`));
  if (unknown.length) problems.push(`--only: no part at ${unknown.map((name) => `/${name}/`).join(', ')}`);

  // 2. The site's own pages and each flow: they open without an error and draw something.
  for (const page of ONLY.length ? [] : [...PAGES, ...flows]) {
    if (!(await open(`${BASE}${page}`, `document.querySelector('main')?.innerText.trim()`))) {
      problems.push(`${where}: empty page`);
    }
    if (page === '/') await checkMenu();
    if (page === '/introduction/') await checkFilm();
  }

  // 2b. The design system's pieces, from the keyboard alone: what a keyboard or screen reader user leans on.
  const KEYS = {
    Tab: { code: 'Tab', windowsVirtualKeyCode: 9 },
    Enter: { code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
    Escape: { code: 'Escape', windowsVirtualKeyCode: 27 },
    ArrowDown: { code: 'ArrowDown', windowsVirtualKeyCode: 40 },
    ArrowRight: { code: 'ArrowRight', windowsVirtualKeyCode: 39 },
  };
  const press = async (key) => {
    const { text, ...rest } = KEYS[key];
    await tab('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, text, ...rest });
    await tab('Input.dispatchKeyEvent', { type: 'keyUp', key, ...rest });
    await sleep(300);
  };
  // The words a screen reader reads as the focused element's name: its aria-labelledby, or its own words.
  const NAME = `((el) => el.getAttribute('aria-labelledby')?.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ') ?? el.textContent.trim())(document.activeElement)`;
  const focusKey = (selector, words) =>
    run(
      `(() => { const key = [...document.querySelectorAll(${JSON.stringify(selector)})].find((el) => el.textContent.trim() === ${JSON.stringify(words)}); key?.scrollIntoView({ block: 'center' }); key?.focus(); return Boolean(key); })()`,
    );
  const expect = async (what, expression) => {
    if (!(await run(expression).catch(() => false))) problems.push(`${where}: ${what}`);
  };
  if (!ONLY.length) {
    await open(`${BASE}/design-system/`, `document.querySelector('main')?.innerText.trim()`);
    await press('Tab');
    await expect(
      'Skip to content does not show on the first Tab',
      `document.activeElement.textContent === 'Skip to content' && document.activeElement.getBoundingClientRect().height >= 24`,
    );

    await focusKey('button[aria-haspopup="menu"]', 'Actions');
    await press('Enter');
    await expect(
      'Enter on a menu key does not focus its first action, named without its hint, in the top layer',
      `${NAME} === 'Edit rule' && document.querySelector('[role="menu"]')?.matches(':popover-open')`,
    );
    await press('ArrowDown');
    await expect('ArrowDown in a menu does not move to the next action', `${NAME} === 'Share'`);
    await press('Escape');
    await expect(
      'Escape in a menu does not close it and give the focus back to its key',
      `!document.querySelector('[role="menu"]') && document.activeElement.textContent.trim() === 'Actions'`,
    );

    await focusKey('button[aria-haspopup="dialog"]', 'Why this answer?');
    await press('Enter');
    await expect(
      'Enter on a popover key does not move the focus into its panel, in the top layer',
      `document.activeElement.closest('[role="dialog"]')?.matches(':popover-open')`,
    );
    await press('Escape');
    await expect(
      'Escape in a popover does not close it and give the focus back to its key',
      `!document.querySelector('[role="dialog"]') && document.activeElement.textContent.trim() === 'Why this answer?'`,
    );

    await run(`document.querySelector('.kit-tools [aria-label="Copy"]').focus()`);
    await press('Tab');
    await expect(
      'an icon key reached by Tab does not show its name',
      `getComputedStyle(document.activeElement, '::after').opacity === '1'`,
    );
    await press('Escape');
    await expect(
      'Escape does not hide an icon key’s name',
      `getComputedStyle(document.activeElement, '::after').visibility === 'hidden'`,
    );

    await focusKey('button', 'Send summary');
    await press('Enter');
    await expect(
      'a failed try does not move the focus to the control that is wrong',
      `document.activeElement.type === 'checkbox' && document.activeElement.getAttribute('aria-invalid') === 'true'`,
    );

    await run(`document.querySelector('[role="radiogroup"][aria-label="Time"] [aria-checked="true"]').focus()`);
    const before = await run(`document.activeElement.textContent`);
    await press('ArrowRight');
    await expect(
      'ArrowRight in a group of tiles does not move the pick',
      `document.activeElement.getAttribute('aria-checked') === 'true' && document.activeElement.textContent !== ${JSON.stringify(before)}`,
    );
  }

  // 3. Each part, and each of its states pressed in turn.
  const stateIds = new Map();
  for (const href of parts) {
    if (!(await open(`${BASE}${href}`, `${STATES}.length`))) {
      problems.push(`${where}: no state buttons`);
      continue;
    }
    await checkStage('');
    stateIds.set(href, await run(`${STATES}.map((button) => button.dataset.stateId)`));
    const labels = await run(`${STATES}.map((button) => button.textContent.trim())`);
    for (const [index, label] of labels.entries()) {
      await run(`${STATES}[${index}].click()`);
      await sleep(STATE_MS);
      // A page that never came alive still shows its server HTML, and a press there changes nothing.
      if (!(await run(`${STATES}[${index}]?.getAttribute('aria-pressed') === 'true'`))) {
        problems.push(`${where} [${label}]: the state button did not take`);
      }
      await checkStage(` [${label}]`);
      states += 1;
    }
  }

  // 4. The one-line install. scripts/registry.mjs writes a file for every part; the line on the part's Install tab
  // must point at it, and the file must read as JSON and carry the part's code and everything it asks for.
  const readJson = async (file) => {
    const answer = await fetch(`${BASE}${file}`).catch(() => null);
    if (!answer?.ok) {
      problems.push(`${file}: missing (npm run registry writes it)`);
      return null;
    }
    try {
      return await answer.json();
    } catch {
      problems.push(`${file}: does not read as JSON`);
      return null;
    }
  };
  const holdsCode = (item, ending) =>
    item.files?.some((file) => file.path?.endsWith(ending) && file.target && file.content?.trim());
  const registry = await readJson('/r/registry.json');
  const asked = new Set();
  for (const href of parts) {
    const slug = href.replace(/\//g, '');
    const file = `/r/${slug}.json`;
    const item = await readJson(file);
    if (!item) continue;
    if (item.name !== slug) problems.push(`${file}: named "${item.name}"`);
    if (!holdsCode(item, '.tsx') || !holdsCode(item, '.css'))
      problems.push(`${file}: its React or CSS file is missing`);
    if (registry && !registry.items?.some((entry) => entry.name === slug)) {
      problems.push(`/r/registry.json: does not list ${slug}`);
    }
    // What an item asks for is named by its full address on the live site: the same file is read from this copy.
    for (const address of item.registryDependencies ?? []) asked.add(new URL(address).pathname);

    await open(`${BASE}${href}`, `${STATES}.length`);
    await run(
      `[...document.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent.trim() === 'Install')?.click()`,
    );
    await sleep(150);
    const line = await run(`document.querySelector('[role="tabpanel"] pre')?.textContent ?? ''`);
    if (!line.endsWith(file)) problems.push(`${where}: the Install tab does not point at ${file}`);
    // src/site/site.ts reads the line from the part's React file, and gives none when it cannot find the part in it.
    const imports = await run(
      `document.querySelector('[role="tabpanel"] pre[aria-label="Import line"]')?.textContent ?? ''`,
    );
    if (!/^import \{ \w+(, \w+)* \} from '@\/components\/agent-parts\/[\w-]+';$/.test(imports)) {
      problems.push(`${where}: the Install tab has no import line`);
    }
    installs += 1;
  }
  for (const file of asked) {
    const item = await readJson(file);
    if (item && !item.files?.every((entry) => entry.target && entry.content?.trim())) {
      problems.push(`${file}: a file in it is empty`);
    }
  }

  // 5. Readability. Each state drawn still from its address, in each staging, and every word measured. One line
  // per kind of faint text, with the states it shows in.
  await tab('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 2400,
    deviceScaleFactor: DEVICE_SCALE,
    mobile: false,
  });
  const STAGINGS = `[...document.querySelectorAll('[role="tabpanel"] [aria-label="Staging"] button')]`;
  const faint = new Map();
  for (const [href, ids] of stateIds) {
    for (const id of ids) {
      const drawn = `${ROW}?.querySelector(':scope > button[data-state-id="${id}"]')?.getAttribute('aria-pressed') === 'true'`;
      if (!(await open(`${BASE}${href}?state=${id}`, drawn, { settle: 500, still: true }))) {
        problems.push(`${href} [${id}]: the still did not draw`);
        continue;
      }
      const stagings = await run(`${STAGINGS}.map((button) => button.textContent.trim())`);
      for (const [index, staging] of (stagings.length ? stagings : [null]).entries()) {
        if (staging) {
          await run(`${STAGINGS}[${index}].click()`);
          await sleep(500);
        }
        const read = await readStill({ run, tab });
        stills += 1;
        const label = staging ? `${id}, ${staging}` : id;
        if (read.error) {
          problems.push(`${href} [${label}]: ${read.error}`);
          continue;
        }
        for (const item of read.faint) {
          const key = `${href}|${item.where}|${item.need}`;
          if (!faint.has(key)) faint.set(key, { href, item, states: new Set(), texts: new Set(), score: Infinity });
          const group = faint.get(key);
          group.states.add(label);
          group.texts.add(item.text);
          group.score = Math.min(group.score, item.score);
        }
      }
    }
  }
  for (const { href, item, states: shown, texts, score } of faint.values()) {
    const words = [...texts]
      .slice(0, 3)
      .map((text) => `"${text}"`)
      .join(', ');
    problems.push(
      `${href} [${[...shown].join(', ')}]: ${words} (${item.where}) reads ${score.toFixed(2)} to 1, needs ${item.need}`,
    );
  }
} catch (error) {
  problems.push(`smoke test stopped: ${error.message}`);
} finally {
  await cleanUp();
}

if (problems.length) {
  console.log(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}:`);
  for (const problem of problems) console.log(`  ${problem}`);
}
console.log(
  `\n${pages} pages, ${states} states, ${stills} stills read, ${installs} install files: ${problems.length ? 'FAILED' : 'all fine'}`,
);
process.exit(problems.length ? 1 : 0);
