#!/usr/bin/env node
// Opens every page of the site and presses every state of every part, the way a visitor would, and fails on what
// a visitor would see break: an uncaught error, an error in the console, or a stage left empty. It also reads the
// file behind every part's install line. Node 22 and Google Chrome, no packages.
//
//   node scripts/smoke.mjs                      against the dev server on :3470
//   node scripts/smoke.mjs --base https://…     against another copy of the site
//
// Exits 1 with a list of what broke and where, 0 when every page and state held up.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PAGES = ['/', '/parts/', '/about/', '/introduction/', '/installation/'];
// Long enough for a state's first motion to start and for anything it throws to surface.
const SETTLE_MS = 900;
const STATE_MS = 700;

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const BASE = opt('base', 'http://localhost:3470').replace(/\/$/, '');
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
  const open = async (url, ready) => {
    where = url.slice(BASE.length) || '/';
    await tab('Page.navigate', { url });
    const check = `location.href === ${JSON.stringify(url)} && document.readyState === 'complete' && Boolean(${ready})`;
    let fine = false;
    for (let tries = 0; tries < 300 && !fine; tries++) {
      await sleep(100);
      fine = await run(check).catch(() => false);
    }
    await run('document.fonts.ready.then(() => true)');
    await sleep(SETTLE_MS);
    pages += 1;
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

  // The film on the home page: its key opens the player, the file it plays is there, and the cross closes it.
  const FILM = `document.querySelector('dialog:has(video)')`;
  const checkFilm = async () => {
    await run(`document.querySelector('button[aria-haspopup="dialog"]')?.click()`);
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

  // 1. Every part and flow, as the Parts page lists them.
  await open(`${BASE}/parts/`, `document.querySelector('article h2 a')`);
  const links = await run(
    `[...new Set([...document.querySelectorAll('article h2 a')].map((link) => link.getAttribute('href')))]`,
  );
  if (!links.length) throw new Error('no parts found on /parts/');
  const flows = links.filter((href) => href.startsWith('/flows/'));
  const parts = links.filter((href) => !href.startsWith('/flows/'));

  // 2. The site's own pages and each flow: they open without an error and draw something.
  for (const page of [...PAGES, ...flows]) {
    if (!(await open(`${BASE}${page}`, `document.querySelector('main')?.innerText.trim()`))) {
      problems.push(`${where}: empty page`);
    }
    if (page === '/') await checkFilm();
  }

  // 3. Each part, and each of its states pressed in turn.
  for (const href of parts) {
    if (!(await open(`${BASE}${href}`, `${STATES}.length`))) {
      problems.push(`${where}: no state buttons`);
      continue;
    }
    await checkStage('');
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
    installs += 1;
  }
  for (const file of asked) {
    const item = await readJson(file);
    if (item && !item.files?.every((entry) => entry.target && entry.content?.trim())) {
      problems.push(`${file}: a file in it is empty`);
    }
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
  `\n${pages} pages, ${states} states, ${installs} install files: ${problems.length ? 'FAILED' : 'all fine'}`,
);
process.exit(problems.length ? 1 : 0);
