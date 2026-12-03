(function () {
  const T = window.THREE;
  const $ = s => document.querySelector(s);
  const NATIVE = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.cat);
  const send = msg => { if (NATIVE) window.webkit.messageHandlers.cat.postMessage(msg); };
  if (!NATIVE) document.body.classList.add('preview');

  // ---------------- tweens ----------------
  const tickers = new Set();   // cat motion (cleared when you pick her up)
  const fxTickers = new Set(); // visual effects (always finish)
  const ease = {
    linear: p => p,
    inOut: p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2,
    out: p => 1 - Math.pow(1 - p, 3),
  };
  function tween(dur, fn, e = ease.inOut, set = tickers) {
    return new Promise(res => {
      let el = 0;
      const tk = dt => {
        el += dt; const p = Math.min(1, el / dur);
        fn(e(p), dt);
        if (p >= 1) { set.delete(tk); res(); }
      };
      set.add(tk); fn(0, 0);
    });
  }
  const wait = s => tween(s, () => {});
  const fxTween = (dur, fn, e = ease.linear) => tween(dur, fn, e, fxTickers);

  // ---------------- scene ----------------
  const canvas = $('#stage');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  let W = innerWidth, H = innerHeight;
  const camera = new T.OrthographicCamera(0, W, H, 0, -2000, 2000);
  camera.position.z = 1000;
  scene.add(new T.HemisphereLight(0xfff1e0, 0x2a1a10, 1.4));
  const key = new T.DirectionalLight(0xffffff, 2.4); key.position.set(-300, 700, 900); scene.add(key);
  const rim = new T.DirectionalLight(0xffc080, 1.2); rim.position.set(400, 300, -600); scene.add(rim);

  const cat = new window.Cat(scene);
  const shadow = new T.Mesh(new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.position.z = -300; scene.add(shadow);

  // ---------------- layout ----------------
  const bar = $('#bar'), dock = $('#dock'), catHit = $('#catHit'), bubble = $('#bubble'), menu = $('#menu');
  let groundY = 72, minX = 80, maxX = W - 80, homeX = 86;
  function layout() {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    camera.right = W; camera.top = H; camera.updateProjectionMatrix();
    const r = bar.getBoundingClientRect();
    groundY = H - r.top - 1;
    minX = r.left + 60; maxX = r.right - 60;
    const g = $('#grass').getBoundingClientRect();
    homeX = Math.max(minX, g.left + Math.min(110, g.width / 2));
    cat.ground = groundY;
  }
  addEventListener('resize', layout);

  // ---------------- icons + dock ----------------
  const iconSrc = {};
  function iconHTML(k) {
    const ic = window.ICONS[k] || { emoji: '⭐' };
    return iconSrc[k] ? `<img src="${iconSrc[k]}" alt="">` : ic.emoji;
  }
  const dockEls = {};
  function makeDockIcon(k, temp) {
    const el = document.createElement('div');
    el.className = 'dicon' + (temp ? ' temp' : '');
    el.innerHTML = iconHTML(k) + `<span class="tip">${(window.ICONS[k] || {}).label || k}</span>`;
    el.dataset.key = k;
    if (!temp) el.addEventListener('click', () => enqueue([taskForIcon(k)]));
    return el;
  }
  function renderDock() {
    dock.innerHTML = '';
    window.DOCK.forEach(k => { const el = makeDockIcon(k, false); dockEls[k] = el; dock.appendChild(el); });
  }
  function taskForIcon(k) {
    for (const g of window.CATALOG) for (const t of g.tasks) if (t.icon === k) return t;
    const ic = window.ICONS[k];
    return { id: 'dock-' + k, icon: k, label: 'Open ' + ic.label, action: { type: 'app', name: ic.app } };
  }

  // ---------------- menu ----------------
  const selected = new Map(); // id -> task, in click order
  const allTasks = window.CATALOG.flatMap(g => g.tasks);
  window.__allTasks = allTasks;
  function renderMenu() {
    const list = $('#mlist'); list.innerHTML = '';
    window.CATALOG.forEach(g => {
      const div = document.createElement('div'); div.className = 'group'; div.dataset.g = g.id;
      div.innerHTML = `
        <div class="grow-row"><span class="caret">▶</span><input type="checkbox" class="gbox">
          <span class="gemoji">${g.emoji}</span><span class="glabel">${g.label}</span><span class="count"></span></div>
        <div class="children">${g.tasks.map(t => `
          <label class="trow"><input type="checkbox" data-t="${t.id}">
            <span class="ticon">${t.icon ? iconHTML(t.icon) : t.emoji}</span>
            <span>${t.label}${t.desc ? ` <span class="tdesc">· ${t.desc}</span>` : ''}</span></label>`).join('')}
        </div>`;
      const row = div.querySelector('.grow-row');
      row.addEventListener('click', e => { if (!e.target.matches('input')) div.classList.toggle('open'); });
      div.querySelector('.gbox').addEventListener('change', e => {
        g.tasks.forEach(t => e.target.checked ? selected.set(t.id, t) : selected.delete(t.id));
        syncMenu();
      });
      div.querySelectorAll('input[data-t]').forEach(cb => cb.addEventListener('change', () => {
        const t = allTasks.find(x => x.id === cb.dataset.t);
        cb.checked ? selected.set(t.id, t) : selected.delete(t.id);
        syncMenu();
      }));
      list.appendChild(div);
    });
    syncMenu();
  }
  function syncMenu() {
    window.CATALOG.forEach(g => {
      const div = menu.querySelector(`.group[data-g="${g.id}"]`);
      const n = g.tasks.filter(t => selected.has(t.id)).length;
      const gb = div.querySelector('.gbox');
      gb.checked = n === g.tasks.length; gb.indeterminate = n > 0 && n < g.tasks.length;
      const c = div.querySelector('.count'); c.textContent = `${n}/${g.tasks.length}`; c.classList.toggle('on', n > 0);
      div.querySelectorAll('input[data-t]').forEach(cb => { cb.checked = selected.has(cb.dataset.t); });
    });
    const run = $('#run'); run.disabled = selected.size === 0;
    run.textContent = selected.size ? `Run ${selected.size} task${selected.size > 1 ? 's' : ''} ▶` : 'Run ▶';
  }
  function openMenu() {
    menu.classList.remove('hidden');
    const left = Math.max(10, Math.min(W - 340, cat.x - 70));
    menu.style.left = left + 'px';
    if (H - groundY - 100 > 380) { menu.style.top = ''; menu.style.bottom = (groundY + 100) + 'px'; }
    else { menu.style.bottom = ''; menu.style.top = (bar.getBoundingClientRect().bottom + 10) + 'px'; }
    say('What should I do? 😺', 1.5);
  }
  const closeMenu = () => menu.classList.add('hidden');
  // press = maybe a click (menu) or a lift (drag by the scruff)
  let press = null, lifting = false, liftVX = 0, lastLiftX = 0;
  catHit.addEventListener('pointerdown', e => { press = { x: e.clientX, y: e.clientY }; e.preventDefault(); });
  addEventListener('pointermove', e => {
    if (!press || lifting) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) {
      if (running) { say('Let me finish! 😾', 1.2); press = null; return; }
      startLift(e);
    }
  });
  addEventListener('pointerup', () => {
    if (lifting) { dropCat(); press = null; return; }
    if (!press) return;
    press = null;
    if (!running) tween(0.28, p => { cat.jumpY = 16 * 4 * p * (1 - p); }, ease.linear);
    menu.classList.contains('hidden') ? openMenu() : closeMenu();
  });
  function startLift(e) {
    lifting = true; closeMenu();
    tickers.clear(); idleP = null; idleFor = -999;           // drop whatever idle thing she was doing
    fx.querySelectorAll('.bfly').forEach(el => el.remove()); $('#nip').classList.remove('shake');
    cat.walking = false; cat.napping = false; cat.sitTarget = 0; cat.groomTarget = 0; cat.purr = 0;
    cat.spin.rotation.x = 0; cat.spin.scale.set(1, 1, 1); cat.spin.position.x = 22; cat.head.rotation.set(0, 0, 0);
    cat.parts.position.y = -40; cat.eyeBig = 1; cat.tailSpeed = 2.5;
    cat.lifted = true; lastLiftX = e.clientX; liftVX = 0;
    say(['Mrrp?! 🙀', 'Hey! Put me down!', 'Wheee?', 'Mrow…'][Math.floor(Math.random() * 4)], 1.6);
    reportRects();
  }
  function followLift(dt) {
    // swing from how fast the hand moves
    const vx = dt > 0 ? (mouse.x - lastLiftX) / dt : 0; lastLiftX = mouse.x;
    liftVX += (vx - liftVX) * Math.min(1, dt * 8);
    const target = Math.max(-0.7, Math.min(0.7, -liftVX * 0.0016 * cat.dir));
    cat.swing += (target - cat.swing) * Math.min(1, dt * 7) + Math.sin(performance.now() / 160) * 0.004;
    // keep the scruff pinned under the cursor
    const sc = cat.scruffScreen(H);
    cat.x += mouse.x - sc.x;
    cat.jumpY += sc.y - mouse.y;
  }
  async function dropCat() {
    lifting = false; cat.lifted = false; cat.tailSpeed = 1;
    reportRects();
    let v = 0;
    const fallFrom = cat.jumpY;
    cat.x = clampX(cat.x);
    await new Promise(res => {
      const tk = dt => {
        v += 2600 * dt; cat.jumpY -= v * dt; cat.swing *= 0.85;
        if (cat.jumpY <= 0) { cat.jumpY = 0; tickers.delete(tk); res(); }
      };
      tickers.add(tk);
    });
    cat.swing = 0; cat.spin.rotation.z = 0;
    poof(cat.x, H - groundY - 6);
    await tween(0.3, p => { const k = Math.sin(p * Math.PI); cat.spin.scale.set(1 + 0.22 * k, 1 - 0.3 * k, 1); });
    say(fallFrom > 250 ? 'Landed it. 😼' : (Math.random() < 0.5 ? 'Hmph.' : 'Again! Again!'), 1.4);
    idleFor = 0;
  }
  let lastPurr = 0;
  catHit.addEventListener('mouseenter', () => {
    if (running || idleP || performance.now() - lastPurr < 2500) return;
    lastPurr = performance.now();
    cat.purr = 1; hearts(2); if (bubbleT <= 0) say('purrr~ 😻', 1.4);
    setTimeout(() => { cat.purr = 0; }, 1500);
  });
  $('#grass').addEventListener('click', () => enqueue([{ id: 'grass', label: 'Lie in the grass', action: { type: 'trick', name: 'grass' } }]));
  $('#nip').addEventListener('click', () => enqueue([{ id: 'catnip', label: 'Catnip time!', action: { type: 'trick', name: 'catnip' } }]));
  addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  $('#selAll').onclick = () => { allTasks.forEach(t => selected.set(t.id, t)); syncMenu(); };
  $('#selNone').onclick = () => { selected.clear(); syncMenu(); };
  $('#run').onclick = () => { const list = [...selected.values()]; selected.clear(); syncMenu(); closeMenu(); enqueue(list); };
  async function switchOff() {
    closeMenu(); queue.length = 0;
    cat.faceFront(); say('Bye bye! 👋', 2);
    await tween(0.9, p => { cat.head.rotation.x = Math.sin(p * Math.PI * 4) * 0.3; }, ease.linear);
    await tween(0.35, p => { cat.jumpY = 30 * 4 * p * (1 - p); cat.root.scale.setScalar(1 - p); }, ease.linear);
    if (NATIVE) send({ type: 'quit' });
    else { toast('Preview: the cat would switch off now'); cat.root.scale.setScalar(1); }
  }
  $('#power').onclick = switchOff;
  if (NATIVE) { $('#quit').classList.remove('hidden'); $('#quit').onclick = switchOff; }

  // ---------------- drag the bar up / down ----------------
  const grip = $('#grip');
  let dragging = false, dragOff = 0;
  try {
    const saved = parseFloat(localStorage.getItem('deskcat.barBottom'));
    if (!isNaN(saved)) bar.style.bottom = saved + 'px';
  } catch (e) {}
  grip.addEventListener('pointerdown', e => {
    dragging = true; document.body.classList.add('dragging'); closeMenu();
    dragOff = e.clientY - bar.getBoundingClientRect().top;
    e.preventDefault(); reportRects();
  });
  addEventListener('pointermove', e => {
    if (!dragging) return;
    const top = Math.max(130, Math.min(H - bar.offsetHeight - 4, e.clientY - dragOff));
    bar.style.bottom = Math.round(H - top - bar.offsetHeight) + 'px';
    layout();
  });
  addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false; document.body.classList.remove('dragging');
    try { localStorage.setItem('deskcat.barBottom', parseFloat(bar.style.bottom)); } catch (e) {}
    say('Comfy here 😺', 1.2);
  });
  grip.addEventListener('dblclick', () => {
    bar.style.bottom = ''; try { localStorage.removeItem('deskcat.barBottom'); } catch (e) {}
    layout();
  });

  // ---------------- speech bubble + toast ----------------
  let bubbleT = 0;
  function say(text, secs = 2) { bubble.textContent = text; bubble.classList.remove('hidden'); bubbleT = secs; }
  let toastTimer;
  function toast(text) {
    const t = $('#toast'); t.textContent = text; t.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2200);
  }

  // ---------------- effects ----------------
  const fx = $('#fx');
  function poof(x, y) {
    const ring = document.createElement('div'); ring.className = 'ring'; fx.appendChild(ring);
    ring.style.left = x + 'px'; ring.style.top = y + 'px';
    fxTween(0.55, p => { ring.style.transform = `scale(${1 + p * 9})`; ring.style.opacity = 1 - p; }, ease.out)
      .then(() => ring.remove());
    const colors = ['#ff7a00', '#141414', '#ffd166', '#ffffff', '#ff7a00'];
    for (let i = 0; i < 18; i++) {
      const s = document.createElement('div'); s.className = 'spark'; fx.appendChild(s);
      s.style.background = colors[i % colors.length];
      const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 220;
      const vx = Math.cos(a) * v, vy = Math.sin(a) * v - 120;
      fxTween(0.8, p => {
        const t = p * 0.8;
        s.style.left = (x + vx * t) + 'px'; s.style.top = (y + vy * t + 420 * t * t) + 'px';
        s.style.opacity = 1 - p; s.style.transform = `scale(${1.4 - p})`;
      }, ease.linear).then(() => s.remove());
    }
  }
  function hearts(n = 3, x0 = null) {
    for (let i = 0; i < n; i++) setTimeout(() => {
      const h = document.createElement('div'); h.className = 'zz'; h.textContent = i % 2 ? '🧡' : '❤️'; fx.appendChild(h);
      const sx = (x0 ?? cat.x) + (Math.random() - 0.5) * 40, sy = H - groundY - cat.jumpY - 90;
      fxTween(1.4, p => {
        h.style.left = (sx + Math.sin(p * 7 + i) * 10) + 'px'; h.style.top = (sy - p * 70) + 'px';
        h.style.fontSize = (12 + p * 8) + 'px'; h.style.opacity = 1 - p * p;
      }, ease.linear).then(() => h.remove());
    }, i * 260);
  }
  function trail(x, y) {
    const s = document.createElement('div'); s.className = 'spark'; fx.appendChild(s);
    s.style.background = Math.random() < 0.5 ? '#ff7a00' : '#ffd166';
    s.style.left = x + 'px'; s.style.top = y + 'px';
    fxTween(0.45, p => { s.style.opacity = 1 - p; s.style.transform = `scale(${1 - p})`; }, ease.linear).then(() => s.remove());
  }
  function zz() {
    const z = document.createElement('div'); z.className = 'zz'; z.textContent = 'z'; fx.appendChild(z);
    const x0 = cat.x + (cat.dir > 0 ? 30 : -30), y0 = H - groundY - 60;
    fxTween(1.6, p => {
      z.style.left = (x0 + Math.sin(p * 6) * 8 + p * 20) + 'px'; z.style.top = (y0 - p * 60) + 'px';
      z.style.fontSize = (12 + p * 14) + 'px'; z.style.opacity = 1 - p;
    }, ease.linear).then(() => z.remove());
  }

  // ---------------- cat moves ----------------
  const clampX = x => Math.max(minX, Math.min(maxX, x));
  async function walkTo(x, speed) {
    x = clampX(x);
    const d = x - cat.x;
    if (Math.abs(d) < 3) return;
    if (speed == null) speed = Math.abs(d) > 380 ? 330 : 190; // run when it's far
    if (cat.sitAmt > 0.3) { cat.sitTarget = 0; cat.groomTarget = 0; await wait(0.3); }
    cat.face(Math.sign(d)); await wait(0.15);
    cat.walkSpeed = speed; cat.walking = true;
    const x0 = cat.x;
    await tween(Math.abs(d) / speed, p => { cat.x = x0 + d * p; }, ease.linear);
    cat.walking = false;
  }

  let carrying = null; // .fly element following the cat's mouth
  function placeFly(el, x, y, rot, sc) {
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.style.transform = `rotate(${rot}deg) scale(${sc})`;
  }

  async function fetchAndThrow(task) {
    let el = dockEls[task.icon], temp = false;
    if (!el) { el = makeDockIcon(task.icon, true); dock.appendChild(el); temp = true; await wait(0.4); }
    const r = el.getBoundingClientRect();
    const ix = r.left + r.width / 2, iy = r.top + r.height / 2;

    // walk up so the mouth lands over the icon
    const dir = ix >= cat.x ? 1 : -1;
    await walkTo(ix - dir * 44);
    cat.face(dir); await wait(0.2);

    // dip down and bite
    await tween(0.22, p => { cat.spin.rotation.z = -0.34 * p; cat.head.rotation.z = -0.5 * p; });
    const fly = document.createElement('div'); fly.className = 'fly'; fly.innerHTML = iconHTML(task.icon);
    fx.appendChild(fly); el.classList.add('taken');
    await tween(0.16, p => { const m = cat.mouthScreen(H); placeFly(fly, ix + (m.x - ix) * p, iy + (m.y - iy) * p, 0, 1 - 0.25 * p); });
    carrying = fly;
    await tween(0.22, p => { cat.spin.rotation.z = -0.34 * (1 - p); cat.head.rotation.z = -0.5 * (1 - p); });

    // turn toward the middle of the screen, rear back, fling
    const cx = W / 2, cy = H * 0.42;
    cat.face(cx >= cat.x ? 1 : -1); await wait(0.28);
    await tween(0.34, p => { cat.spin.rotation.z = 0.45 * p; cat.head.rotation.z = 0.4 * p; cat.jumpY = 6 * p; }, ease.out);
    await tween(0.09, p => { cat.spin.rotation.z = 0.45 - 0.65 * p; cat.head.rotation.z = 0.4 - 0.6 * p; cat.jumpY = 6 * (1 - p); }, ease.linear);
    carrying = null;
    const s = cat.mouthScreen(H), spinDir = cat.dir;
    tween(0.35, p => { cat.spin.rotation.z = -0.2 * (1 - p); cat.head.rotation.z = -0.2 * (1 - p); });
    const arc = Math.min(220, H * 0.25);
    await tween(0.85, p => {
      const x = s.x + (cx - s.x) * p;
      const y = s.y + (cy - s.y) * p - arc * 4 * p * (1 - p);
      placeFly(fly, x, y, spinDir * 900 * p, 0.75 + 1.85 * p);
      if (Math.random() < 0.6) trail(x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 16);
    }, ease.linear);

    // land: poof, open the thing
    poof(cx, cy);
    runAction(task);
    tween(0.3, p => { placeFly(fly, cx, cy, spinDir * 900, 2.6 + p * 1.2); fly.style.opacity = 1 - p; }, ease.out)
      .then(() => fly.remove());
    say(['Here you go!', 'Yeet! 🧡', 'Opened it ✨', 'Done, human.'][Math.floor(Math.random() * 4)], 1.4);
    await wait(0.35);
    if (temp) { await tween(0.2, p => { el.style.transform = `scale(${1 - p})`; }); el.remove(); }
    else { el.classList.remove('taken'); el.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.3,1.6,.5,1)' }); }
    // little happy hop
    await tween(0.3, p => { cat.jumpY = 18 * 4 * p * (1 - p); }, ease.linear);
  }

  let lastThrown = { name: '', at: 0 };
  function runAction(task) {
    const a = task.action;
    lastThrown = { name: a.name || '', at: performance.now() };
    if (NATIVE) send({ type: 'run', action: a });
    else toast(`Preview: would open ${a.name || a.url || a.path}`);
  }

  // ---------------- tricks ----------------
  const mouse = { x: W / 2, y: H / 2 };
  addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  window.__mouse = (x, y) => { mouse.x = x; mouse.y = y; };

  const tricks = {
    async backflip() {
      say('Watch this!', 1.2);
      await tween(0.18, p => { cat.spin.scale.set(1 + 0.12 * p, 1 - 0.18 * p, 1); });
      cat.spin.scale.set(1, 1, 1);
      await tween(0.8, p => { cat.jumpY = 150 * 4 * p * (1 - p); cat.spin.rotation.z = p * Math.PI * 2; }, ease.linear);
      cat.spin.rotation.z = 0; cat.jumpY = 0;
      await tween(0.25, p => { const k = Math.sin(p * Math.PI); cat.spin.scale.set(1 + 0.15 * k, 1 - 0.2 * k, 1); });
      say('Ta-da! 🎉', 1.3);
    },
    async dance() {
      say('♪ ♫ ♪', 3.2); cat.faceFront(); cat.tailSpeed = 3;
      await tween(3.2, p => {
        const t = p * 3.2 * 6;
        cat.targetYaw = -Math.PI / 2 + Math.sin(t) * 0.7;
        cat.jumpY = Math.abs(Math.sin(t)) * 16;
        cat.spin.rotation.z = Math.sin(t + 1) * 0.15;
        cat.head.rotation.x = Math.sin(t * 2) * 0.25;
      }, ease.linear);
      cat.jumpY = 0; cat.spin.rotation.z = 0; cat.head.rotation.x = 0; cat.tailSpeed = 1;
    },
    async chase() {
      say('Gonna get it!', 2);
      await tween(7, (p, dt) => {
        const target = clampX(mouse.x), d = target - cat.x;
        if (Math.abs(d) > 10) {
          cat.face(Math.sign(d)); cat.walking = true; cat.walkSpeed = 300;
          cat.x += Math.sign(d) * Math.min(Math.abs(d), 300 * dt);
        } else { cat.walking = false; cat.faceFront(); }
      }, ease.linear);
      cat.walking = false;
      say('Gotcha! 🐭', 1.5);
      await tween(0.35, p => { cat.jumpY = 40 * 4 * p * (1 - p); }, ease.linear);
    },
    async nap(t) {
      if (!(t && t.here)) await walkTo(homeX, 150);
      cat.faceFront(); await wait(0.3); cat.face(1);
      cat.napping = true;
      await tween(0.6, p => {
        cat.legs.forEach(l => { l.hip.rotation.z = (l.front ? 1.35 : -1.35) * p; });
        cat.parts.position.y = -40 - 17 * p; cat.head.rotation.z = -0.22 * p;
      });
      for (let i = 0; i < 8; i++) { zz(); await wait(0.6); }
      await tween(0.5, p => {
        cat.legs.forEach(l => { l.hip.rotation.z = (l.front ? 1.35 : -1.35) * (1 - p); });
        cat.parts.position.y = -57 + 17 * p; cat.head.rotation.z = -0.22 * (1 - p);
      });
      cat.napping = false;
      // big stretch
      await tween(0.6, p => { const k = Math.sin(p * Math.PI); cat.spin.rotation.z = 0.25 * k; cat.head.rotation.z = 0.3 * k; });
      say('*yawn* 😸', 1.4);
    },
    async butterfly() {
      const b = document.createElement('div'); b.className = 'zz bfly'; b.textContent = '🦋'; b.style.fontSize = '24px'; fx.appendChild(b);
      const top = () => H - groundY - 70;
      let bx = cat.x + (cat.x < W / 2 ? 260 : -260), by = top() - 40;
      const place = () => { b.style.left = bx + 'px'; b.style.top = by + 'px'; };
      // it flutters in, the cat stalks it
      say('👀', 1.5);
      await tween(1.2, (p, dt) => { by = top() - 40 + Math.sin(p * 12) * 14; place(); }, ease.linear);
      cat.face(bx > cat.x ? 1 : -1);
      await tween(0.4, p => { cat.spin.rotation.z = -0.15 * p; cat.head.rotation.z = 0.2 * p; });
      await tween(0.9, p => { cat.spin.position.x = 22 + Math.sin(p * 30) * 2; by = top() - 40 + Math.sin(p * 9) * 12; place(); }, ease.linear); // butt wiggle
      cat.spin.position.x = 22;
      await walkTo(bx - cat.dir * 120, 240);
      // pounce!
      const x0 = cat.x, dx = (bx - cat.x) * 0.9;
      fxTween(0.9, p => { bx += cat.dir * 4; by -= 6; place(); b.style.opacity = 1 - p; }).then(() => b.remove());
      await tween(0.55, p => {
        cat.x = clampX(x0 + dx * p); cat.jumpY = 90 * 4 * p * (1 - p);
        cat.spin.rotation.z = 0.35 * (1 - 2 * p); cat.head.rotation.z = 0.2 * (1 - p);
      }, ease.linear);
      cat.spin.rotation.z = 0; cat.jumpY = 0;
      await tween(0.2, p => { const k = Math.sin(p * Math.PI); cat.spin.scale.set(1 + 0.12 * k, 1 - 0.16 * k, 1); });
      say(Math.random() < 0.5 ? 'So close! 😾' : 'Next time…', 1.6);
    },
    async catnip() {
      const nip = $('#nip'), r = nip.getBoundingClientRect(), nx = r.left + r.width / 2;
      const dir = nx >= cat.x ? 1 : -1;
      await walkTo(nx - dir * 46); cat.face(dir); await wait(0.2);
      // sniff sniff
      nip.classList.add('shake');
      await tween(1.1, p => {
        const k = Math.sin(p * Math.PI);
        cat.spin.rotation.z = -0.24 * k; cat.head.rotation.z = -0.32 * k + Math.sin(p * 45) * 0.05 * k;
      }, ease.linear);
      nip.classList.remove('shake');
      // the catnip kicks in: huge eyes, zoomies, a roll, hearts
      say('✨ C A T N I P ✨', 2.4); cat.tailSpeed = 3;
      await tween(0.3, p => { cat.eyeBig = 1 + 0.5 * p; });
      for (let i = 0; i < 3; i++) {
        const far = i % 2 === 0 ? cat.x + 260 : cat.x - 260;
        await walkTo(far, 440);
        await tween(0.3, p => { cat.jumpY = 26 * 4 * p * (1 - p); }, ease.linear);
      }
      await tween(0.9, p => { cat.spin.rotation.x = p * Math.PI * 2; cat.jumpY = 10 * Math.sin(p * Math.PI); }, ease.inOut);
      cat.spin.rotation.x = 0; cat.jumpY = 0;
      hearts(5); say('mrrrrow 😻', 1.6);
      cat.purr = 1; await wait(1.4); cat.purr = 0;
      await tween(0.4, p => { cat.eyeBig = 1.5 - 0.5 * p; });
      cat.tailSpeed = 1;
    },
    async grass() {
      const g = $('#grass').getBoundingClientRect();
      await walkTo(g.left + 60 + Math.random() * Math.max(10, g.width - 120), 150);
      // flop over and roll in the grass
      await tween(0.9, p => { cat.spin.rotation.x = p * Math.PI * 2; }, ease.inOut);
      cat.spin.rotation.x = 0;
      hearts(2);
      await tricks.nap({ here: true });
    },
    async groom() {
      cat.face(1); cat.sitTarget = 1; await wait(0.6);
      cat.groomTarget = 1; await wait(2.6); cat.groomTarget = 0; await wait(0.4);
      say('✨ fresh', 1.2); await wait(0.8); cat.sitTarget = 0; await wait(0.4);
    },
    // an app's icon is jumping: go sit by it, stare and purr
    async stare(t) {
      const ev = t.event;
      let el = Object.values(dockEls).find(e => (window.ICONS[e.dataset.key] || {}).app === ev.name), temp = false;
      if (!el) {
        el = document.createElement('div'); el.className = 'dicon temp';
        el.innerHTML = (ev.icon ? `<img src="${ev.icon}" alt="">` : '✨') + `<span class="tip">${ev.name}</span>`;
        dock.appendChild(el); temp = true; await wait(0.3);
      }
      const jump = el.animate([
        { transform: 'translateY(0)' }, { transform: 'translateY(-26px)', offset: 0.35 },
        { transform: 'translateY(0)', offset: 0.7 }, { transform: 'translateY(-6px)', offset: 0.85 }, { transform: 'translateY(0)' },
      ], { duration: 650, iterations: Infinity, easing: 'ease-out' });
      const ix = el.getBoundingClientRect().left + 23;
      const dir = ix >= cat.x ? 1 : -1;
      await walkTo(ix - dir * 95);
      cat.face(dir); await wait(0.2);
      cat.sitTarget = 1; await wait(0.5);
      say(`😻 ${ev.name}! purrrr…`, 3.2);
      cat.purr = 1; cat.tailSpeed = 0.5;
      const stareT = 3.2;
      await tween(stareT, p => { cat.look.rotation.z += 0; }, ease.linear).then(() => {});
      hearts(3);
      await wait(1.2);
      cat.purr = 0; cat.tailSpeed = 1;
      jump.cancel();
      if (temp) { await tween(0.2, p => { el.style.transform = `scale(${1 - p})`; }); el.remove(); }
      cat.sitTarget = 0; await wait(0.4);
    },
  };

  // ---------------- queue ----------------
  const queue = []; let running = false, idleFor = 0;
  function enqueue(list) {
    if (!list.length) return;
    queue.push(...list);
    if (!running) runQueue();
  }
  async function runQueue() {
    running = true;
    if (idleP) await idleP; // let an idle stroll finish first
    cat.sitTarget = 0; cat.groomTarget = 0; cat.lookTarget = 0;
    let i = 0;
    while (queue.length) {
      const t = queue.shift(); i++;
      if (!t.silent) say(`${t.label}${queue.length ? `  (${queue.length} more)` : ''}`, 2.2); else i--;
      try {
        if (t.action.type === 'trick') await tricks[t.action.name](t);
        else await fetchAndThrow(t);
      } catch (e) { console.error(e); }
      await wait(0.25);
    }
    if (i > 1) say('All done! 😺', 1.8);
    running = false; idleFor = 0;
  }

  // idle life: wander along the bar, sometimes look at the human
  let nextIdle = 6, idleP = null;
  async function idleStep() {
    const r = Math.random();
    if (r < 0.25) await walkTo(minX + Math.random() * (maxX - minX), 90);
    else if (r < 0.40) { cat.faceFront(); cat.sitTarget = 1; await wait(3.5); cat.sitTarget = 0; await wait(0.4); cat.face(cat.x < W / 2 ? 1 : -1); }
    else if (r < 0.55) await tricks.groom();
    else if (r < 0.68) await tricks.butterfly();
    else if (r < 0.80) { await walkTo(homeX + Math.random() * 120, 110); await tween(0.9, p => { cat.spin.rotation.x = p * Math.PI * 2; }); cat.spin.rotation.x = 0; hearts(2); }
    else if (r < 0.88) await tricks.catnip();
    else await walkTo(homeX, 110);
  }

  // ---------------- native bridge ----------------
  window.__setIcons = map => {
    Object.assign(iconSrc, map);
    const missing = k => { const ic = window.ICONS[k]; return ic && (ic.app || ic.path) && !iconSrc[k]; };
    window.DOCK = window.DOCK.filter(k => !missing(k));
    window.CATALOG.forEach(g => { g.tasks = g.tasks.filter(t => !(t.icon && missing(t.icon))); });
    window.CATALOG = window.CATALOG.filter(g => g.tasks.length);
    allTasks.length = 0; allTasks.push(...window.CATALOG.flatMap(g => g.tasks));
    renderDock(); renderMenu(); layout();
  };
  // an app is launching (its icon is jumping): stare and purr, unless the cat just threw it
  window.__appLaunch = ev => {
    if (performance.now() - lastThrown.at < 6000 && ev.name === lastThrown.name) return;
    if (queue.some(q => q.silent && q.event.name === ev.name)) return;
    enqueue([{ id: 'stare-' + ev.name, silent: true, label: ev.name, event: ev, action: { type: 'trick', name: 'stare' } }]);
  };
  let lastRects = '';
  function reportRects() {
    const rs = (dragging || lifting) ? [[0, 0, W, H]] : [bar, catHit, menu].filter(el => !el.classList.contains('hidden')).map(el => {
      const r = el.getBoundingClientRect();
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
    });
    const s = JSON.stringify(rs);
    if (s !== lastRects) { lastRects = s; send({ type: 'rects', rects: rs }); }
  }

  // ---------------- clock ----------------
  const clock = $('#clock');
  const tickClock = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
  tickClock(); setInterval(tickClock, 1000 * 15);

  // ---------------- main loop ----------------
  renderDock(); renderMenu(); layout();
  cat.x = homeX;
  cat.jumpY = H; running = true;
  (async () => {
    await tween(0.9, p => { cat.jumpY = H * (1 - p * p); cat.spin.rotation.z = -0.3 * p; }, ease.linear);
    cat.jumpY = 0; cat.spin.rotation.z = 0; poof(cat.x, H - groundY - 10);
    await tween(0.3, p => { const k = Math.sin(p * Math.PI); cat.spin.scale.set(1 + 0.2 * k, 1 - 0.28 * k, 1); });
    running = false; idleFor = 0;
  })();
  send({ type: 'ready', icons: Object.entries(window.ICONS).filter(([, v]) => v.app || v.path).map(([k, v]) => ({ key: k, app: v.app, path: v.path })) });

  let last = performance.now(), rectT = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    tickers.forEach(tk => tk(dt));
    fxTickers.forEach(tk => tk(dt));
    cat.update(dt);
    if (lifting) followLift(dt);
    if (carrying) { const m = cat.mouthScreen(H); placeFly(carrying, m.x, m.y, 0, 0.75); }
    // watch the cursor when it's nearby and she's idle
    const near = Math.abs(mouse.x - cat.x) < 320 && mouse.y > H - groundY - 380 && mouse.y < H;
    cat.lookTarget = (!running && !idleP && !cat.napping && near) ? 1 : 0;
    cat.lookUp = Math.max(-0.2, Math.min(0.5, ((H - groundY - 70) - mouse.y) / 400));
    // shadow + hit box + bubble follow the cat
    const k = 1 - Math.min(0.6, cat.jumpY / 200);
    shadow.position.set(cat.x - 4, groundY + 1, -300); shadow.scale.set(52 * k, 7 * k, 1);
    catHit.style.left = (cat.x - 55) + 'px';
    catHit.style.top = (H - groundY - cat.jumpY - 96) + 'px';
    if (bubbleT > 0) {
      bubbleT -= dt;
      bubble.style.left = cat.x + 'px';
      bubble.style.top = (H - groundY - cat.jumpY - 128) + 'px';
      if (bubbleT <= 0) bubble.classList.add('hidden');
    }
    if (!running && menu.classList.contains('hidden')) {
      idleFor += dt;
      if (idleFor > nextIdle) {
        idleFor = -999;
        idleP = idleStep().then(() => { idleP = null; idleFor = 0; nextIdle = 7 + Math.random() * 10; });
      }
    }
    rectT -= dt; if (rectT <= 0) { rectT = 0.1; reportRects(); }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  setTimeout(() => say('Meow! Click me 🧡', 2.5), 1300);
  setTimeout(() => send({ type: 'log', text: `ok: webgl=${!!renderer.getContext()} view=${W}x${H} ground=${groundY | 0} cat.x=${cat.x | 0} dock=${dock.children.length} icons` }), 1500);
})();
