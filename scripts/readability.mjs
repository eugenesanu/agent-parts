// Measures every word a part draws against the pixels under it. scripts/smoke.mjs draws each state still and hands
// the page to readStill, which answers with the words that are too faint.
//
// The rule:
//   - 4.5 to 1 against what is under the words, 3 to 1 for large text (24px, or 18.66px and bold).
//   - 7 to 1 for words on a chip, a badge, a pill, a mark or a lit line: any painted shape up to 30px tall round them.
// The stage is shot twice, with its words and without, so a tint, a gradient or a backdrop under the words counts as
// it is drawn. Words drawn as a gradient (a shimmer) or lit by a highlight are read from their brightest ink.
//
// Not measured: words under something drawn over them (a card, a bar, a backdrop), words in a switched-off control,
// words no one can see (hidden, clipped, screen-reader only), punctuation alone, and the dims listed below.

// Text a part dims on purpose, to say it no longer counts. Each needs its reason; nothing else may sit under the rule.
export const DIMMED_ON_PURPOSE = [
  {
    selector: '.ev-pane[data-nowhere="true"] .ev-doc',
    why: 'Evidence pane: the rule rests on nothing in the document, so its pages step back',
  },
  {
    selector: '.ev[data-sent="true"] .ev-list, .ev[data-sent="true"] .ev-doc',
    why: 'Evidence pane: once sent, the review stays only as a record',
  },
  {
    selector: '.ah-side:not([data-holds="true"])',
    why: 'Agent handoff: the side that does not hold the work',
  },
  {
    selector: '.rr-photo:has(.rr-hole[data-on="true"]) .rr-picture',
    why: 'Read a receipt: a field is lit, so the photo goes dark round its words and the lens shows them',
  },
  {
    selector: '.gi-pic',
    why: 'Generated images: words painted inside a made picture are the picture (raster in real use), not the card’s words',
  },
];

const CHIP_HEIGHT = 30;
// The page is drawn at twice its size, so thin strokes keep their real ink.
export const DEVICE_SCALE = 2;

const needOf = (item) => (item.chip ? 7 : item.large ? 3 : 4.5);
const scoreOf = (item) => (item.gradient || item.marked ? item.ink : item.ratio);

// In the page: every text in the stage, with its colour, size, the shape painted round it, and where it is drawn.
const COLLECT = (dimmed) => `(() => {
  const stage = document.querySelector('[role="tabpanel"]')?.lastElementChild?.previousElementSibling;
  if (!stage) return { error: 'no stage' };
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const rgba = (value) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const opacityOf = (el) => {
    let value = 1;
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) value *= parseFloat(getComputedStyle(node).opacity);
    return value;
  };
  const clipped = (el, rect) => {
    let box = { l: rect.left, t: rect.top, r: rect.right, b: rect.bottom };
    for (let node = el; node && node !== document.documentElement; node = node.parentElement) {
      const cs = getComputedStyle(node);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.clipPath !== 'none' || cs.contain.includes('paint')) {
        const edge = node.getBoundingClientRect();
        box = { l: Math.max(box.l, edge.left), t: Math.max(box.t, edge.top), r: Math.min(box.r, edge.right), b: Math.min(box.b, edge.bottom) };
      }
    }
    return box.r - box.l < 2 || box.b - box.t < 2 ? null : box;
  };
  const describe = (el) => {
    const names = [];
    for (let node = el; node && node !== stage && names.length < 3; node = node.parentElement) {
      const name = typeof node.className === 'string' ? node.className.trim().split(/\\s+/).filter(Boolean)[0] : '';
      names.unshift(node.tagName.toLowerCase() + (name ? '.' + name : ''));
    }
    return names.join(' > ');
  };
  // The nearest shape painted round the words: a fill on the element or one of its parents that holds them.
  const fillOf = (el, box) => {
    const x = (box.l + box.r) / 2, y = (box.t + box.b) / 2;
    for (let node = el; node && node !== stage; node = node.parentElement) {
      const cs = getComputedStyle(node);
      const image = cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('url(');
      if (rgba(cs.backgroundColor)[3] <= 0.02 && !image) continue;
      const edge = node.getBoundingClientRect();
      if (x < edge.left || x > edge.right || y < edge.top || y > edge.bottom) continue;
      return { height: edge.height, image };
    }
    return null;
  };
  const dimmed = ${JSON.stringify(dimmed)};
  const items = [];
  const els = [];
  const add = (el, rects, text, colorValue, extra = {}) => {
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible') return;
    if (el.closest(':disabled, [aria-disabled="true"], [inert]')) return;
    if (dimmed && el.closest(dimmed)) return;
    const opacity = opacityOf(el);
    if (opacity < 0.02) return;
    const boxes = [];
    for (const rect of rects) {
      if (rect.width < 2 || rect.height < 2) continue;
      const box = clipped(el, rect);
      if (box) boxes.push(box);
    }
    if (!boxes.length) return;
    const color = rgba(colorValue);
    const fill = fillOf(el, boxes[0]);
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10);
    els.push(el);
    items.push({
      text: text.replace(/\\s+/g, ' ').trim().slice(0, 40),
      where: describe(el),
      large: size >= 24 || (size >= 18.66 && weight >= 700),
      chip: Boolean(fill && !fill.image && fill.height <= ${CHIP_HEIGHT}),
      color,
      alpha: color[3] * opacity,
      boxes,
      ...extra,
    });
  };
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!/[\\p{L}\\p{N}]/u.test(node.textContent)) continue;
    const el = node.parentElement;
    if (!el || el.closest('script, style, noscript, title')) continue;
    const cs = getComputedStyle(el);
    const range = document.createRange();
    range.selectNodeContents(node);
    let colorValue = el instanceof SVGElement ? cs.fill : cs.webkitTextFillColor || cs.color;
    let gradient = false;
    if (!(el instanceof SVGElement) && rgba(colorValue)[3] === 0) {
      for (let up = el; up && up !== stage; up = up.parentElement) {
        const style = getComputedStyle(up);
        if (style.backgroundClip === 'text' || style.webkitBackgroundClip === 'text') {
          gradient = true;
          up.setAttribute('data-rd-gradient', '');
          break;
        }
      }
      if (!gradient) continue;
      colorValue = cs.color;
    }
    let marked = false;
    if (window.CSS?.highlights) for (const [, highlight] of CSS.highlights) for (const r of highlight) if (r.intersectsNode?.(node)) marked = true;
    if (getSelection()?.containsNode(node, true)) marked = true;
    add(el, [...range.getClientRects()], node.textContent, colorValue, { gradient, marked });
  }
  for (const field of stage.querySelectorAll('input, textarea')) {
    if (['checkbox', 'radio', 'range', 'hidden'].includes(field.type)) continue;
    const cs = getComputedStyle(field);
    const box = field.getBoundingClientRect();
    const left = parseFloat(cs.paddingLeft), top = parseFloat(cs.paddingTop);
    const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    const rect = new DOMRect(box.left + left, box.top + top, Math.min(box.width - left * 2, 220), Math.min(line, box.height - top * 2));
    if (field.value) add(field, [rect], field.value, cs.color);
    else if (field.placeholder) add(field, [rect], field.placeholder, getComputedStyle(field, '::placeholder').color);
  }
  window.__rd = { items, els, rgba };
  const edge = stage.getBoundingClientRect();
  return { x: edge.left + scrollX, y: edge.top + scrollY, width: edge.width, height: edge.height };
})()`;

const HIDE = `(() => {
  const style = document.createElement('style');
  style.id = '__rd-hide';
  style.textContent = '*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; transition: none !important; caret-color: transparent !important; } ::placeholder { color: transparent !important; } svg text { fill: transparent !important; } [data-rd-gradient] { background-image: none !important; }';
  document.head.appendChild(style);
  window.__rdHighlights = window.CSS?.highlights ? [...CSS.highlights] : [];
  CSS.highlights?.clear();
  const selection = getSelection();
  window.__rdRanges = selection && selection.rangeCount ? [...Array(selection.rangeCount)].map((_, i) => selection.getRangeAt(i)) : [];
  selection?.removeAllRanges();
  return true;
})()`;

const SHOW = `(() => {
  document.getElementById('__rd-hide')?.remove();
  for (const [name, highlight] of window.__rdHighlights || []) CSS.highlights.set(name, highlight);
  for (const range of window.__rdRanges || []) getSelection().addRange(range);
  return true;
})()`;

// In the page, with both pictures: each text's colour laid over the pixels under it, where nothing covers it.
const MEASURE = (bgUrl, fgUrl, clip) => `(async () => {
  const load = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = fail; img.src = src; });
  const pixels = async (src) => {
    const img = await load(src);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    return { w: canvas.width, h: canvas.height, d: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
  };
  const bg = await pixels(${JSON.stringify(bgUrl)});
  const fg = await pixels(${JSON.stringify(fgUrl)});
  const clip = ${JSON.stringify(clip)};
  const dpr = ${DEVICE_SCALE};
  const { items, els, rgba } = window.__rd;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
  const over = (c, a, b) => [0, 1, 2].map((k) => c[k] * a + b[k] * (1 - a));
  const at = (img, x, y) => { const i = (y * img.w + x) * 4; return [img.d[i], img.d[i + 1], img.d[i + 2]]; };
  // Something painted over the words at a point (a card, a bar, a backdrop) hides them there. Its ring and soft edge
  // reach past its box, so a point 2px from it counts as hidden too.
  const stacks = new Map();
  const paints = (node) => {
    const cs = getComputedStyle(node);
    return rgba(cs.backgroundColor)[3] >= 0.5 || (cs.backdropFilter || 'none') !== 'none';
  };
  const coveredAt = (el, x, y) => {
    const key = x + ',' + y;
    if (!stacks.has(key)) stacks.set(key, document.elementsFromPoint(x, y));
    const stack = stacks.get(key);
    const mine = stack.findIndex((node) => node === el || el.contains(node) || node.contains(el));
    return mine > 0 && stack.slice(0, mine).some(paints);
  };
  const covered = (el, x, y) =>
    [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => coveredAt(el, x + dx, y + dy));
  const out = [];
  items.forEach((item, index) => {
    const ratios = [];
    const inks = [];
    let seen = 0;
    for (const box of item.boxes) {
      const x0 = Math.max(0, Math.floor((box.l - clip.x + scrollX) * dpr)), x1 = Math.min(bg.w - 1, Math.ceil((box.r - clip.x + scrollX) * dpr));
      const y0 = Math.max(0, Math.floor((box.t - clip.y + scrollY) * dpr)), y1 = Math.min(bg.h - 1, Math.ceil((box.b - clip.y + scrollY) * dpr));
      const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 600)));
      for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
        seen += 1;
        if (covered(els[index], Math.floor(clip.x + x / dpr - scrollX), Math.floor(clip.y + y / dpr - scrollY))) continue;
        const under = at(bg, x, y);
        ratios.push(ratio(over(item.color, item.alpha, under), under));
        inks.push(ratio(at(fg, x, y), under));
      }
    }
    if (!ratios.length || ratios.length < seen / 4) return;
    ratios.sort((a, b) => a - b);
    inks.sort((a, b) => b - a);
    out.push({
      text: item.text,
      where: item.where,
      large: item.large,
      chip: item.chip,
      gradient: item.gradient,
      marked: item.marked,
      ratio: ratios[Math.floor(ratios.length * 0.1)],
      ink: inks[Math.floor(inks.length * 0.02)],
    });
  });
  return out;
})()`;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// Reads the still drawn on the open page. `run` evaluates in the page, `tab` sends to its DevTools session; the page
// must be drawn at DEVICE_SCALE. Answers the texts under the rule, each with its score and what it needs.
export async function readStill({ run, tab }) {
  const clip = await run(COLLECT(DIMMED_ON_PURPOSE.map((dim) => dim.selector).join(', ')));
  if (clip.error) return { error: clip.error };
  const area = {
    x: Math.floor(clip.x),
    y: Math.floor(clip.y),
    width: Math.ceil(clip.width),
    height: Math.ceil(clip.height),
    scale: 1,
  };
  const shoot = async () => (await tab('Page.captureScreenshot', { format: 'png', clip: area })).data;
  const fg = await shoot();
  await run(HIDE);
  await sleep(80);
  const bg = await shoot();
  await run(SHOW);
  const items = await run(MEASURE(`data:image/png;base64,${bg}`, `data:image/png;base64,${fg}`, area));
  const faint = items
    .map((item) => ({ ...item, score: scoreOf(item), need: needOf(item) }))
    .filter((item) => item.score < item.need);
  return { faint };
}
