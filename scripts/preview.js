const { createServer } = require('node:http');
const { existsSync, readFileSync, realpathSync, statSync } = require('node:fs');
const { extname, join, relative, resolve } = require('node:path');

const projectRoot = realpathSync(resolve(__dirname, '..'));
const host = '127.0.0.1';
const port = Number(process.argv[2] || 4174);

const MIME = {
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav'
};

const htmlPage = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>魔法绘本营地 v2.0 · 白盒本地预览</title>
<style>
  html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: #f6f1e3; }
  canvas { display: block; width: 100%; height: 100%; touch-action: none; user-select: none; }
  #journal-modal { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.65); z-index: 99; }
  #journal-modal img { max-height: 90vh; max-width: 90vw; border-radius: 12px; box-shadow: 0 12px 40px rgba(0,0,0,0.4); }
</style>
<canvas id="game"></canvas>
<div id="journal-modal"><img id="journal-img" alt="今日营地手账"></div>
<script src="/adapter.js"></script>
<script type="module" src="/game.js"></script>
`;

function installAdapter() {
  if (window.location.search.includes('reset=1')) {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  }
  const canvas = document.querySelector('#game');
  const modal = document.querySelector('#journal-modal');
  const modalImg = document.querySelector('#journal-img');
  modal.addEventListener('click', () => { modal.style.display = 'none'; });

  const handlers = { start: [], move: [], end: [], cancel: [] };
  const pointers = new Map();
  let mainCanvasUsed = false;

  const dispatch = (type, event) => {
    const touch = { identifier: event.pointerId, clientX: event.clientX, clientY: event.clientY };
    if (type === 'end' || type === 'cancel') pointers.delete(event.pointerId);
    else pointers.set(event.pointerId, touch);
    const payload = { touches: [...pointers.values()], changedTouches: [touch] };
    handlers[type].forEach(fn => fn(payload));
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    dispatch('start', e);
  });
  canvas.addEventListener('pointermove', (e) => { if (pointers.has(e.pointerId)) dispatch('move', e); });
  canvas.addEventListener('pointerup', (e) => { if (pointers.has(e.pointerId)) dispatch('end', e); });
  canvas.addEventListener('pointercancel', (e) => { if (pointers.has(e.pointerId)) dispatch('cancel', e); });

  function createAudio() {
    const a = new Audio();
    const ended = new Set();
    const stopped = new Set();
    const errored = new Set();
    a.addEventListener('ended', () => ended.forEach(fn => fn()));
    a.addEventListener('error', () => errored.forEach(fn => fn()));
    return {
      get src() { return a.src; },
      set src(v) { a.src = v; },
      get loop() { return a.loop; },
      set loop(v) { a.loop = v; },
      get volume() { return a.volume; },
      set volume(v) { a.volume = v; },
      get paused() { return a.paused; },
      obeyMuteSwitch: false,
      play() { a.play().catch(() => errored.forEach(fn => fn())); },
      stop() { a.pause(); a.currentTime = 0; stopped.forEach(fn => fn()); },
      onEnded(fn) { ended.add(fn); },
      offEnded(fn) { ended.delete(fn); },
      onStop(fn) { stopped.add(fn); },
      onError(fn) { errored.add(fn); },
      offError(fn) { errored.delete(fn); },
      destroy() { a.pause(); }
    };
  }

  window.wx = {
    createCanvas() {
      if (!mainCanvasUsed) { mainCanvasUsed = true; return canvas; }
      const off = document.createElement('canvas');
      off.toTempFilePath = ({ success }) => { if (success) success({ tempFilePath: off.toDataURL('image/png') }); };
      return off;
    },
    createImage() { return new Image(); },
    createInnerAudioContext() { return createAudio(); },
    getWindowInfo() {
      return { windowWidth: window.innerWidth, windowHeight: window.innerHeight, pixelRatio: window.devicePixelRatio || 1 };
    },
    getSystemInfoSync() {
      return { windowWidth: window.innerWidth, windowHeight: window.innerHeight, pixelRatio: window.devicePixelRatio || 1 };
    },
    onTouchStart(fn) { handlers.start.push(fn); },
    onTouchMove(fn) { handlers.move.push(fn); },
    onTouchEnd(fn) { handlers.end.push(fn); },
    onTouchCancel(fn) { handlers.cancel.push(fn); },
    onShow(fn) { document.addEventListener('visibilitychange', () => { if (!document.hidden) fn(); }); },
    onHide(fn) { document.addEventListener('visibilitychange', () => { if (document.hidden) fn(); }); },
    getStorageSync(k) {
      const v = localStorage.getItem('mpbc_v2:' + k);
      return v ? JSON.parse(v) : '';
    },
    setStorageSync(k, v) { localStorage.setItem('mpbc_v2:' + k, JSON.stringify(v)); },
    loadSubpackage({ success }) { if (success) setTimeout(success, 10); },
    previewImage({ urls }) {
      if (urls && urls[0]) {
        modalImg.src = urls[0];
        modal.style.display = 'flex';
      }
    }
  };
}

function resolveSafePath(urlPath) {
  let clean = decodeURIComponent(urlPath.split('?')[0]);
  if (clean.startsWith('/')) clean = clean.slice(1);
  let target = resolve(projectRoot, clean);
  if (!existsSync(target) && existsSync(target + '.js')) target += '.js';
  const rel = relative(projectRoot, target);
  if (rel.startsWith('..') || !existsSync(target) || !statSync(target).isFile()) return null;
  return target;
}

const server = createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(htmlPage);
    return;
  }
  if (urlPath === '/adapter.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(`(${installAdapter.toString()})();`);
    return;
  }

  const filePath = resolveSafePath(urlPath);
  if (!filePath) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = extname(filePath).toLowerCase();
  const isModuleRequest = req.headers['sec-fetch-dest'] === 'script';
  if (ext === '.json' && isModuleRequest) {
    const raw = readFileSync(filePath, 'utf-8');
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(`export default ${raw};`);
    return;
  }

  if (ext === '.js') {
    let code = readFileSync(filePath, 'utf-8');
    code = code.replace(/(from\s+['"])(\.\.?\/[^'"]+)(['"])/g, (m, p1, spec, p3) => {
      if (/\.(js|json)$/.test(spec)) return m;
      return `${p1}${spec}.js${p3}`;
    });
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(code);
    return;
  }

  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(filePath));
});

server.listen(port, host, () => {
  console.log(`魔法绘本营地 v2.0 白盒预览已启动：http://${host}:${port}/`);
});
