// 3D cat built from primitives with Three.js. Units are screen pixels:
// the orthographic camera maps world x -> px from the left, world y -> px from the bottom.
(function () {
  const T = window.THREE;

  const ORANGE = 0xff7a00, ORANGE_LIGHT = 0xffb04a, BLACK = 0x141414;

  function mat(color, extra) {
    return new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.5, metalness: 0.0 }, extra || {}));
  }

  // Tiger stripes for the body. The body sphere's poles point along the cat's length,
  // so horizontal bands in the texture become rings around the body.
  function bodyTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#ff7a00'; g.fillRect(0, 0, c.width, c.height);
    // lighter belly band (u around 0.5 ends up underneath after rotation)
    const grad = g.createLinearGradient(0, 0, c.width, 0);
    grad.addColorStop(0.0, 'rgba(255,190,110,0)');
    grad.addColorStop(0.5, 'rgba(255,190,110,0.55)');
    grad.addColorStop(1.0, 'rgba(255,190,110,0)');
    g.fillStyle = grad; g.fillRect(c.width * 0.25, 0, c.width * 0.5, c.height);
    g.fillStyle = '#141414';
    const rows = [0.22, 0.33, 0.44, 0.55, 0.66, 0.77];
    rows.forEach((r, k) => {
      const y0 = r * c.height;
      g.beginPath();
      for (let x = 0; x <= c.width; x += 4) {
        const u = x / c.width;
        // stripes are thick on the back, thin out toward the belly
        const back = Math.pow(Math.abs(Math.cos(u * Math.PI)), 0.8);
        const t = (3 + 9 * back) * (0.8 + 0.2 * Math.sin(u * 20 + k));
        const y = y0 + Math.sin(u * 12 + k * 1.7) * 4 - t / 2;
        x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      for (let x = c.width; x >= 0; x -= 4) {
        const u = x / c.width;
        const back = Math.pow(Math.abs(Math.cos(u * Math.PI)), 0.8);
        const t = (3 + 9 * back) * (0.8 + 0.2 * Math.sin(u * 20 + k));
        const y = y0 + Math.sin(u * 12 + k * 1.7) * 4 + t / 2;
        g.lineTo(x, y);
      }
      g.closePath(); g.fill();
    });
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    return tex;
  }

  // Forehead "M" stripes + cheek stripes. On a default sphere, u=0.5 faces +x (the face).
  function headTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#ff7a00'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#141414';
    const stripe = (x, y0, y1, w) => {
      g.beginPath(); g.moveTo(x - w, y0); g.quadraticCurveTo(x, y0 - 4, x + w, y0);
      g.lineTo(x + 1, y1); g.lineTo(x - 1, y1); g.closePath(); g.fill();
    };
    const cx = c.width * 0.5;
    stripe(cx, 18, 78, 9); stripe(cx - 34, 26, 70, 7); stripe(cx + 34, 26, 70, 7);
    // cheeks (sides of the face)
    [[0.31, -1], [0.69, 1]].forEach(([u, s]) => {
      for (let k = 0; k < 2; k++) {
        const x = u * c.width, y = 132 + k * 16;
        g.beginPath(); g.moveTo(x - 26 * s, y - 4); g.lineTo(x + 16 * s, y - 1);
        g.lineTo(x + 16 * s, y + 3); g.lineTo(x - 26 * s, y + 4); g.closePath(); g.fill();
      }
    });
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  class Cat {
    constructor(scene) {
      this.scene = scene;
      this.x = 120; this.ground = 72; this.jumpY = 0;
      this.yaw = -0.5; this.targetYaw = -0.5;
      this.walkAmt = 0; this.walking = false; this.walkSpeed = 170; this.phase = 0;
      this.t = 0; this.blinkIn = 2.5; this.napping = false; this.tailSpeed = 1;
      this.lookFront = false;
      this.sitAmt = 0; this.sitTarget = 0; this.groomAmt = 0; this.groomTarget = 0;
      this.lookAmt = 0; this.lookTarget = 0; this.lookUp = 0; this.purr = 0; this.eyeBig = 1; this.lifted = false; this.liftAmt = 0; this.swing = 0;
      this.earIn = 1.5; this.earT = -1; this.earIdx = 0;
      this.build();
    }

    build() {
      const orange = mat(ORANGE, { emissive: 0x401800, emissiveIntensity: 0.35 });
      const black = mat(BLACK, { roughness: 0.35 });
      const light = mat(ORANGE_LIGHT, { emissive: 0x402000, emissiveIntensity: 0.3 });
      this.mats = { orange, black, light };

      // root (screen position) -> tilt (see a bit of the top) -> yaw (facing) -> spin (lean/flip)
      this.root = new T.Group();
      this.tilt = new T.Group(); this.tilt.rotation.x = 0.28;
      this.yawG = new T.Group();
      this.sitG = new T.Group(); this.sitG.position.set(-22, 32, 0);
      this.spin = new T.Group(); this.spin.position.set(22, 8, 0);
      this.parts = new T.Group(); this.parts.position.y = -40;
      this.root.add(this.tilt); this.tilt.add(this.yawG); this.yawG.add(this.sitG); this.sitG.add(this.spin); this.spin.add(this.parts);
      this.scene.add(this.root);

      // body
      const bodyGeo = new T.SphereGeometry(1, 48, 32); bodyGeo.rotateZ(-Math.PI / 2);
      const body = new T.Mesh(bodyGeo, mat(0xffffff, { map: bodyTexture(), emissive: 0x401800, emissiveIntensity: 0.3 }));
      body.scale.set(36, 23, 22); body.position.set(-2, 40, 0);
      this.body = body; this.parts.add(body);
      // chest (fills the neck gap)
      const chest = new T.Mesh(new T.SphereGeometry(1, 24, 16), orange);
      chest.scale.set(17, 19, 18); chest.position.set(22, 46, 0); this.parts.add(chest);

      // head
      this.head = new T.Group(); this.head.position.set(36, 62, 0); this.parts.add(this.head);
      this.look = new T.Group(); this.head.add(this.look);
      const skull = new T.Mesh(new T.SphereGeometry(1, 40, 28),
        mat(0xffffff, { map: headTexture(), emissive: 0x401800, emissiveIntensity: 0.3 }));
      skull.scale.set(21, 19, 21); this.look.add(skull);
      // muzzle puffs + chin
      [-1, 1].forEach(s => {
        const puff = new T.Mesh(new T.SphereGeometry(6.2, 20, 14), light);
        puff.position.set(17, -7, 5 * s); this.look.add(puff);
      });
      const nose = new T.Mesh(new T.SphereGeometry(2.6, 14, 10), black);
      nose.scale.set(1, 0.75, 1.2); nose.position.set(22.5, -2.5, 0); this.look.add(nose);
      // eyes: big, glossy black with highlights
      this.eyes = [];
      [-1, 1].forEach(s => {
        const eg = new T.Group(); eg.position.set(16.5, 3.5, 8.6 * s);
        const eye = new T.Mesh(new T.SphereGeometry(4.4, 20, 14), mat(0x0a0a0a, { roughness: 0.15 }));
        eye.scale.set(0.7, 1.1, 1);
        const hl = new T.Mesh(new T.SphereGeometry(1.3, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff }));
        hl.position.set(2.6, 1.8, 1.0);
        eg.add(eye); eg.add(hl); this.look.add(eg); this.eyes.push(eg);
      });
      this.ears = [];
      // ears: orange with black tips and dark inside
      [-1, 1].forEach(s => {
        const ear = new T.Group(); ear.position.set(1, 15, 10 * s); ear.rotation.x = 0.38 * s;
        const outer = new T.Mesh(new T.ConeGeometry(7.5, 15, 20), orange);
        outer.position.y = 6;
        const tip = new T.Mesh(new T.ConeGeometry(3.4, 6.5, 16), black); tip.position.y = 11;
        const inner = new T.Mesh(new T.ConeGeometry(4.6, 10, 16), black);
        inner.position.set(2.6, 4.5, 0); inner.scale.z = 0.7;
        ear.add(outer); ear.add(tip); ear.add(inner); this.look.add(ear); this.ears.push(ear);
      });
      // whiskers
      const wg = new T.BufferGeometry(); const pts = [];
      [-1, 1].forEach(s => { [-2, 0, 2].forEach(k => {
        pts.push(19, -5 + k * 0.8, 6 * s, 31, -4 + k * 2.2, 15 * s);
      }); });
      wg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      this.look.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: 0x111111 })));

      this.scruff = new T.Object3D(); this.scruff.position.set(26, 72, 0); this.parts.add(this.scruff);

      // legs: hip pivot -> leg -> black paw
      this.legs = [];
      [[20, 1], [20, -1], [-22, 1], [-22, -1]].forEach(([x, s], i) => {
        const hip = new T.Group(); hip.position.set(x, 32, 11 * s);
        const leg = new T.Mesh(new T.CylinderGeometry(5.6, 4.8, 26, 16), orange); leg.position.y = -13;
        const band = new T.Mesh(new T.CylinderGeometry(5.3, 5.1, 4, 16), black); band.position.y = -10;
        const paw = new T.Mesh(new T.SphereGeometry(6.4, 16, 12), black);
        paw.scale.set(1.3, 0.72, 1.05); paw.position.set(2, -27, 0);
        hip.add(leg); hip.add(band); hip.add(paw); this.parts.add(hip);
        this.legs.push({ hip, front: i < 2, side: s, phase: (i === 0 || i === 3) ? 0 : Math.PI });
      });

      // tail: chain of spheres, black rings and a black tip
      this.tail = [];
      const N = 15;
      for (let i = 0; i < N; i++) {
        const r = 5.6 - i * 0.17;
        const isBlack = i >= N - 3 || i % 3 === 2;
        const m = new T.Mesh(new T.SphereGeometry(r, 14, 10), isBlack ? black : orange);
        this.parts.add(m); this.tail.push(m);
      }
    }

    // mouth position in screen px (top-left origin)
    mouthScreen(H) {
      const v = new T.Vector3(25, -7, 0);
      this.look.updateWorldMatrix(true, false);
      this.look.localToWorld(v);
      return { x: v.x, y: H - v.y };
    }

    scruffScreen(H) {
      const v = new T.Vector3();
      this.root.updateWorldMatrix(true, true);
      this.scruff.getWorldPosition(v);
      return { x: v.x, y: H - v.y };
    }

    face(dir) { this.lookFront = false; this.targetYaw = dir > 0 ? -0.5 : -Math.PI + 0.5; }
    faceFront() { this.lookFront = true; this.targetYaw = -Math.PI / 2; }
    get dir() { return Math.cos(this.yaw) >= 0 ? 1 : -1; }

    update(dt) {
      this.t += dt;
      const t = this.t;
      // turn smoothly
      this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 9);
      this.yawG.rotation.y = this.yaw;
      // walking cycle
      this.walkAmt += ((this.walking ? 1 : 0) - this.walkAmt) * Math.min(1, dt * 10);
      if (this.walking) this.phase += dt * this.walkSpeed / 11;
      if (!this.napping) {
        const st = this.sitAmt, g = this.groomAmt;
        this.legs.forEach(l => {
          let r = Math.sin(this.phase + l.phase) * (this.walkSpeed > 260 ? 0.85 : 0.62) * this.walkAmt;
          r += l.front ? -0.6 * st : 0.85 * st;
          if (l.front && l.side > 0) r += (1.9 + Math.sin(t * 9) * 0.18) * g;
          l.hip.rotation.z = r;
        });
        this.parts.position.y = -40 + Math.abs(Math.sin(this.phase)) * 2.4 * this.walkAmt;
        this.head.rotation.x = Math.sin(this.phase) * 0.05 * this.walkAmt;
      }
      // sit / groom / look-at-cursor / ear twitch
      const k = Math.min(1, dt * 6);
      this.sitAmt += (this.sitTarget - this.sitAmt) * k;
      this.groomAmt += (this.groomTarget - this.groomAmt) * k;
      this.lookAmt += (this.lookTarget - this.lookAmt) * Math.min(1, dt * 4);
      this.sitG.rotation.z = 0.6 * this.sitAmt;
      this.sitG.position.y = 32 - 18 * this.sitAmt;
      this.look.rotation.y = -0.75 * this.lookAmt + Math.sin(t * 9) * 0.06 * this.groomAmt;
      this.look.rotation.z = -0.45 * this.sitAmt - 0.4 * this.groomAmt + Math.sin(t * 9) * 0.08 * this.groomAmt
        + this.lookUp * this.lookAmt;
      this.earIn -= dt;
      if (this.earIn < 0) { this.earIn = 2 + Math.random() * 5; this.earT = 0; this.earIdx = Math.random() < 0.5 ? 0 : 1; }
      this.ears.forEach((e, i) => { e.rotation.z = 0; });
      if (this.earT >= 0) {
        this.earT += dt;
        const p = Math.min(1, this.earT / 0.28);
        this.ears[this.earIdx].rotation.z = Math.sin(p * Math.PI * 2) * 0.45;
        if (p >= 1) this.earT = -1;
      }
      // purring: a fine body tremble + slow happy tail
      this.spin.position.x = 22 + Math.sin(t * 70) * 0.7 * this.purr;
      this.body.scale.x = 36 * (1 + Math.sin(t * 55) * 0.012 * this.purr);
      // breathing
      const br = 1 + Math.sin(t * 2.4) * (this.napping ? 0.035 : 0.018);
      this.body.scale.y = 23 * br;
      // tail
      let px = -33, py = 44, ang = 2.35 + Math.sin(t * 1.6 * this.tailSpeed) * 0.15;
      const sway = this.napping ? 0.05 : 0.22;
      this.tail.forEach((m, i) => {
        m.position.set(px, py, Math.sin(t * 2.1 * this.tailSpeed + i * 0.35) * i * 0.55);
        ang -= 0.09 + Math.sin(t * 2.6 * this.tailSpeed + i * 0.45) * sway * 0.25;
        if (this.napping) ang = 3.1 + i * 0.02;
        px += Math.cos(ang) * 5.2; py += Math.sin(ang) * 5.2;
      });
      // blink
      this.blinkIn -= dt;
      let eyeY = 1;
      if (this.napping) eyeY = 0.12;
      else if (this.blinkIn < 0) { eyeY = 0.1; if (this.blinkIn < -0.12) this.blinkIn = 2 + Math.random() * 4; }
      this.eyes.forEach(e => { e.scale.y += (eyeY * this.eyeBig - e.scale.y) * Math.min(1, dt * 30); e.scale.x = e.scale.z = this.eyeBig; });

      // held by the scruff: body dangles, legs kick, tail droops
      this.liftAmt += ((this.lifted ? 1 : 0) - this.liftAmt) * Math.min(1, dt * 10);
      const L = this.liftAmt;
      if (L > 0.01) {
        this.sitG.rotation.z = (1 - L) * this.sitG.rotation.z;
        this.spin.rotation.z = 1.25 * L + this.swing;
        this.look.rotation.z += -0.95 * L;
        this.legs.forEach((l, i) => {
          l.hip.rotation.z = l.hip.rotation.z * (1 - L) + L * (-1.25 + Math.sin(t * 9 + i * 1.7) * 0.28);
        });
        this.tail.forEach((m, i) => { m.position.y -= L * i * i * 0.35; m.position.x += L * i * 1.2; });        this._wl = true;
      } else if (this._wl) { this._wl = false; this.spin.rotation.z = 0; this.swing = 0; }
      this.root.position.set(this.x, this.ground + this.jumpY, 0);
    }
  }

  window.Cat = Cat;
})();
