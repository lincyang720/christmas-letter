/** URL hash codec: letter payload <-> #g/<base64url> (optional deflate). */

const VERSION = 1;

function bytesToB64Url(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function b64UrlToBytes(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return { bytes, compressed: false };
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const buf = await new Response(stream).arrayBuffer();
  const compressed = new Uint8Array(buf);
  if (compressed.length >= bytes.length) return { bytes, compressed: false };
  return { bytes: compressed, compressed: true };
}

async function inflate(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('浏览器不支持解压');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function sanitizeLetter(input = {}) {
  const trim = (v, max) => String(v ?? '').trim().slice(0, max);
  return {
    to: trim(input.to, 40) || '亲爱的你',
    title: trim(input.title, 60) || '圣诞快乐',
    body: trim(input.body, 1200) || '愿你被温柔以待，平安喜乐。',
    from: trim(input.from, 40) || '想对你说',
    date: trim(input.date, 32) || new Date().toLocaleDateString('zh-CN'),
  };
}

export async function encodeLetter(letter) {
  const payload = { v: VERSION, ...sanitizeLetter(letter) };
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  const { bytes, compressed } = await deflate(raw);
  const flag = compressed ? 'z' : 'r';
  return `${flag}${bytesToB64Url(bytes)}`;
}

export async function decodeLetter(token) {
  if (!token || token.length < 2) throw new Error('链接无效');
  const flag = token[0];
  const data = token.slice(1);
  let bytes = b64UrlToBytes(data);
  if (flag === 'z') bytes = await inflate(bytes);
  else if (flag !== 'r') throw new Error('链接版本不支持');
  const json = JSON.parse(new TextDecoder().decode(bytes));
  if (!json || typeof json !== 'object') throw new Error('内容损坏');
  return sanitizeLetter(json);
}

export function readRoute() {
  const hash = location.hash.replace(/^#/, '');
  if (hash.startsWith('g/')) {
    return { mode: 'gift', token: hash.slice(2) };
  }
  if (hash.startsWith('edit') || hash === '' || hash === 'editor') {
    return { mode: 'edit', token: null };
  }
  // fallback: treat bare token as gift
  if (hash.length > 8) return { mode: 'gift', token: hash };
  return { mode: 'edit', token: null };
}

export function giftHash(token) {
  return `#g/${token}`;
}

export async function buildShareUrl(letter) {
  const token = await encodeLetter(letter);
  const url = new URL(location.href);
  url.hash = giftHash(token).slice(1);
  // drop query noise
  url.search = '';
  return url.toString();
}
