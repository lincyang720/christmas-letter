import './style.css';
import { sanitizeLetter, decodeLetter, buildShareUrl, readRoute, giftHash } from './codec.js';
import { ParticleTree } from './tree.js';
import { unlockAudio, playChime } from './audio.js';

const app = document.getElementById('app');

const DEFAULT = sanitizeLetter({
  to: '亲爱的你',
  title: '圣诞快乐',
  body: '这一年辛苦了。\n愿下一站仍有光，有热汤，有人等你回家。\n平安，喜乐。',
  from: '想对你说的人',
  date: new Date().toLocaleDateString('zh-CN'),
});

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderCardHtml(letter, { dissolving = false } = {}) {
  const L = sanitizeLetter(letter);
  return `
    <div class="card-stage">
      <article class="card${dissolving ? ' dissolving' : ''}">
        <div class="to">致 ${escapeHtml(L.to)}</div>
        <h3 class="title">${escapeHtml(L.title)}</h3>
        <div class="body">${escapeHtml(L.body)}</div>
        <div class="meta">
          <span>${escapeHtml(L.date)}</span>
          <span class="from">${escapeHtml(L.from)}</span>
        </div>
      </article>
    </div>
  `;
}

function mountEditor() {
  const state = { ...DEFAULT };
  app.innerHTML = '';
  const root = el(`
    <div class="shell">
      <header class="hero">
        <h1>圣诞来信 <span class="badge">MVP</span></h1>
        <p>写一封文字来信 → 生成可分享链接 → 对方拆火漆、读贺卡、看粒子树</p>
      </header>
      <div class="layout">
        <section class="panel" id="form-panel">
          <h2>写信</h2>
          <div class="field"><label for="to">送给</label><input id="to" maxlength="40" /></div>
          <div class="field"><label for="title">标题</label><input id="title" maxlength="60" /></div>
          <div class="field"><label for="body">正文</label><textarea id="body" maxlength="1200"></textarea></div>
          <div class="row">
            <div class="field"><label for="from">落款</label><input id="from" maxlength="40" /></div>
            <div class="field"><label for="date">日期</label><input id="date" maxlength="32" /></div>
          </div>
          <div class="actions">
            <button class="btn btn-secondary" type="button" id="btn-preview">预览仪式</button>
            <button class="btn btn-primary" type="button" id="btn-share">生成分享链接</button>
          </div>
          <div class="share-box" id="share-box"></div>
          <p class="hint">
            当前为<strong>免费可分享</strong>。支付「解锁分享」接驳下一步（Lemon / Stripe 占位）。
            链接把文字编码进 URL hash，无需账号。微信内请自行实测打开。
          </p>
        </section>
        <section>
          <div class="preview-stage" id="mini-preview"></div>
          <p class="footer-note">
            自研产品 · 未使用 dear-you 的 PolyForm 非商用素材 · 代码 MIT<br/>
            独立于 adventwall.com 的免费日历承诺
          </p>
        </section>
      </div>
    </div>
  `);
  app.appendChild(root);

  const fields = ['to', 'title', 'body', 'from', 'date'];
  for (const k of fields) {
    const input = root.querySelector(`#${k}`);
    input.value = state[k];
    input.addEventListener('input', () => {
      state[k] = input.value;
      paintMini();
    });
  }

  const mini = root.querySelector('#mini-preview');
  function paintMini() {
    mini.innerHTML = `
      <div class="envelope-wrap" aria-hidden="true">
        <div class="envelope">
          <div class="flap"></div>
          <div class="pocket"></div>
          <div class="seal">❄</div>
        </div>
      </div>
      <div style="position:absolute;inset:auto 12px 12px;left:12px;right:12px;opacity:.9;transform:scale(.86);transform-origin:bottom center;pointer-events:none">
        ${renderCardHtml(state)}
      </div>
    `;
  }
  paintMini();

  root.querySelector('#btn-preview').addEventListener('click', async () => {
    unlockAudio();
    const token = (await buildShareUrl(state)).split('#')[1];
    location.hash = token.startsWith('g/') ? token : `g/${token}`;
    // hashchange will remount; force if same
    boot();
  });

  const shareBox = root.querySelector('#share-box');
  root.querySelector('#btn-share').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = '生成中…';
    try {
      unlockAudio(); // non-blocking; audio may stay muted until gesture
      const url = await buildShareUrl(state);
      shareBox.classList.add('show');
      shareBox.innerHTML = `
        <div style="margin-bottom:8px"><strong>分享链接已生成</strong>（支付接驳下一步 · 现可直接复制）</div>
        <div id="share-url">${escapeHtml(url)}</div>
        <div class="actions" style="margin-top:10px">
          <button class="btn btn-primary" type="button" id="btn-copy">复制链接</button>
          <button class="btn btn-secondary" type="button" id="btn-open">打开收礼页</button>
        </div>
      `;
      shareBox.querySelector('#btn-copy').onclick = async () => {
        try {
          await navigator.clipboard.writeText(url);
          shareBox.querySelector('#btn-copy').textContent = '已复制';
        } catch {
          prompt('复制此链接：', url);
        }
      };
      shareBox.querySelector('#btn-open').onclick = () => {
        location.href = url;
        boot();
      };
    } finally {
      btn.disabled = false;
      btn.textContent = '生成分享链接';
    }
  });
}

function mountGift(letter) {
  app.innerHTML = '';
  const L = sanitizeLetter(letter);
  const root = el(`
    <div class="gift-root" id="gift">
      <div class="tree-layer" id="tree-layer"><canvas id="tree-canvas"></canvas></div>
      <div class="tree-caption" id="tree-caption">${escapeHtml(L.title)} · ${escapeHtml(L.from)}</div>
      <div id="gift-stage"></div>
      <div class="gift-ui">
        <button class="btn btn-ghost" type="button" id="btn-skip" style="display:none">跳过</button>
        <button class="btn btn-secondary" type="button" id="btn-edit">我也想写一封</button>
      </div>
    </div>
  `);
  app.appendChild(root);

  const stage = root.querySelector('#gift-stage');
  const treeLayer = root.querySelector('#tree-layer');
  const caption = root.querySelector('#tree-caption');
  let tree = null;
  let step = 'seal'; // seal -> card -> tree

  root.querySelector('#btn-edit').onclick = () => {
    location.hash = 'edit';
    boot();
  };

  function showEnvelope() {
    step = 'seal';
    stage.innerHTML = `
      <div class="envelope-wrap" id="env" role="button" tabindex="0" aria-label="点击拆开火漆信封">
        <div class="envelope">
          <div class="flap"></div>
          <div class="pocket"></div>
          <div class="seal" id="seal">❄</div>
        </div>
        <div class="tap-hint">轻触火漆，拆开信封</div>
      </div>
    `;
    const env = stage.querySelector('#env');
    const seal = stage.querySelector('#seal');
    const open = async () => {
      if (step !== 'seal') return;
      step = 'opening';
      await unlockAudio();
      playChime('seal');
      seal.classList.add('cracked');
      setTimeout(() => {
        env.classList.add('open');
        playChime('open');
        setTimeout(showCard, 650);
      }, 280);
    };
    env.addEventListener('click', open);
    env.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  }

  function showCard() {
    step = 'card';
    stage.innerHTML = renderCardHtml(L);
    const skip = root.querySelector('#btn-skip');
    skip.style.display = 'inline-flex';
    skip.onclick = () => goTree();

    // auto continue after reading pause, or tap card
    const card = stage.querySelector('.card');
    let armed = false;
    setTimeout(() => { armed = true; }, 900);
    const continueFlow = () => {
      if (!armed || step !== 'card') return;
      goTree();
    };
    card.addEventListener('click', continueFlow);
    // gentle prompt
    const hint = el(`<div class="tap-hint" style="position:static;margin-top:16px">轻触贺卡，化作光点</div>`);
    stage.appendChild(hint);
  }

  function goTree() {
    if (step === 'tree') return;
    step = 'tree';
    root.querySelector('#btn-skip').style.display = 'none';
    const cardEl = stage.querySelector('.card');
    const rect = cardEl ? cardEl.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    if (cardEl) cardEl.classList.add('dissolving');
    playChime('tree');

    const fromPoints = [];
    for (let i = 0; i < 40; i++) {
      fromPoints.push({
        x: rect.left + Math.random() * Math.max(rect.width, 1),
        y: rect.top + Math.random() * Math.max(rect.height, 1),
      });
    }

    setTimeout(() => {
      stage.innerHTML = '';
      treeLayer.classList.add('show');
      caption.classList.add('show');
      const canvas = root.querySelector('#tree-canvas');
      tree = new ParticleTree(canvas);
      tree.onDone = () => {
        /* keep looping snow */
      };
      tree.start({ fromPoints });
    }, 750);
  }

  showEnvelope();

  // cleanup on remount
  app._cleanup = () => {
    if (tree) tree.destroy();
  };
}

async function mountGiftFromToken(token) {
  try {
    const letter = await decodeLetter(token);
    mountGift(letter);
  } catch (err) {
    app.innerHTML = `
      <div class="shell">
        <div class="error-banner">这份来信打不开：${escapeHtml(err.message || '未知错误')}</div>
        <div style="text-align:center"><button class="btn btn-primary" id="go-edit">去写一封新的</button></div>
      </div>`;
    app.querySelector('#go-edit').onclick = () => {
      location.hash = 'edit';
      boot();
    };
  }
}

async function boot() {
  if (typeof app._cleanup === 'function') {
    app._cleanup();
    app._cleanup = null;
  }
  const route = readRoute();
  if (route.mode === 'gift') {
    await mountGiftFromToken(route.token);
  } else {
    mountEditor();
  }
}

window.addEventListener('hashchange', () => boot());
boot();
