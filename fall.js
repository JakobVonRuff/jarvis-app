// Niederschlag vor dem Himmel: Regen, Schnee und Blitze. Tropfen prallen an der Oberkante der beigen Flaeche ab, Schnee bleibt dort liegen.
{
  const cv = document.getElementById('fall'), c = cv.getContext('2d'), R = Math.random;
  const SLANT = -0.09, LAYERS = [ // Anzahl, Laenge, Breite, Deckkraft, Tempo, trifft Kanten
    [95, 17, .8, .2, 720, 0], [70, 34, 1.1, .3, 1080, 1], [24, 66, 1.7, .4, 1550, 1]
  ];
  let W = 0, H = 0, k = 1, drops = [], flakes = [], bits = [], tops = [], caps = new Map(), amt = { rain: 0, snow: 0 }, last = 0, seen = 0, idle = false, bolt = null, nextBolt = 0;

  const sprite = (w, h, draw) => { const s = document.createElement('canvas'); s.width = Math.ceil(w); s.height = Math.ceil(h); draw(s.getContext('2d'), s.width, s.height); return s; };
  let streaks = [], soft;
  const build = () => {
    streaks = LAYERS.map(([, len, wd]) => sprite(wd * k + 2, len * k, (g, w, h) => {
      const l = g.createLinearGradient(0, 0, 0, h);
      l.addColorStop(0, 'rgba(214,228,250,0)'); l.addColorStop(.7, 'rgba(214,228,250,.55)'); l.addColorStop(1, 'rgba(240,247,255,1)');
      g.fillStyle = l; g.beginPath(); g.roundRect ? g.roundRect(1, 0, w - 2, h, w / 2) : g.rect(1, 0, w - 2, h); g.fill();
    }));
    soft = sprite(32, 32, g => { const l = g.createRadialGradient(16, 16, 0, 16, 16, 16); l.addColorStop(0, '#fff'); l.addColorStop(.35, 'rgba(255,255,255,.85)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 32, 32); });
  };
  const newDrop = (l, any) => ({ l, x: R() * (W + H * .1), y: any ? R() * H : -R() * 220 - 60, v: LAYERS[l][4] * (.85 + R() * .3) });
  const newFlake = any => { const z = R(); return { z, x: R() * W, y: any ? R() * H : -12, r: 1.2 + z * z * 4.2, v: 26 + z * 62, p: R() * 7, w: .5 + R() * 1.1 }; };
  const size = () => {
    k = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * k; cv.height = H * k; build(); caps.clear();
    const f = Math.min(2.2, W / 390);
    drops = LAYERS.flatMap(([n], l) => Array.from({ length: Math.round(n * f) }, () => newDrop(l, 1)));
    flakes = Array.from({ length: Math.round(120 * f) }, () => newFlake(1));
  };
  const fallRo = new ResizeObserver(size); fallRo.observe(cv);

  // Kanten, auf die etwas fallen kann. Lage in Dokumentkoordinaten, damit Scrollen nichts kostet.
  const scan = () => {
    tops = [...document.querySelectorAll('#v-heute .panel,#v-heute .acts .pill')].map(e => { const r = e.getBoundingClientRect(); return { id: e.className, x: r.left, y: r.top + scrollY, w: r.width, r: Math.min(r.height / 2, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0), snow: e.classList.contains('panel') }; });
  };
  const edge = (t, x) => { const d = Math.min(x - t.x, t.x + t.w - x); if (d < 0) return null; const y = t.y - scrollY; return d >= t.r ? y : y + t.r - Math.sqrt(t.r * t.r - (t.r - d) ** 2); };

  const splash = (x, y, l) => { for (let i = 0, n = l + 1 + (R() < .4); i < n && bits.length < 260; i++) bits.push({ x, y: y - 1, vx: (R() - .5) * 130, vy: -50 - R() * 125, r: .6 + R() * .8, a: 1 }); };
  const makeBolt = () => {
    const x0 = W * (.2 + R() * .6), lines = [], go = (x, y, end, w) => { const p = [[x, y]]; while (y < end) { x += (R() - .5) * 34; y += 9 + R() * 17; p.push([x, y]); if (w > 1.2 && R() < .13) go(x, y, y + 50 + R() * 80, w * .45); } lines.push([p, w]); };
    go(x0, -10, H * (.3 + R() * .12), 2.4);
    return { x: x0, lines, t: 0 };
  };

  const frame = ms => {
    requestAnimationFrame(frame);
    const raw = (ms - last) / 1000, dt = Math.min(.05, raw); last = ms;
    if (document.hidden || !W) return;
    const kind = Sky.kind, off = document.body.classList.contains('deep'), pw = Sky.power ?? 1;
    const want = { rain: off ? 0 : kind === 'rain' ? .75 * pw : kind === 'storm' ? 1 : 0, snow: off || kind !== 'snow' ? 0 : pw };
    for (const n in amt) amt[n] += (want[n] - amt[n]) * (1 - Math.exp(-Math.min(.5, raw) * 1.6));
    const busy = amt.rain > .01 || amt.snow > .01 || bits.length || (kind === 'storm' && !off);
    if (off || !busy) { if (!idle) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); idle = true; caps.clear(); } return; }
    idle = false;
    if (ms - seen > 400) { seen = ms; scan(); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, cv.width, cv.height);

    if (kind === 'storm' && !Sky.calm) {
      if (!nextBolt) nextBolt = ms + 1600;
      if (ms > nextBolt) { bolt = makeBolt(); nextBolt = ms + 6000 + R() * 8000; Sky.flash = 1; Sky.flashX = bolt.x / W; }
    } else { nextBolt = 0; bolt = null; }
    if (bolt) {
      bolt.t += dt; const a = Math.max(0, 1 - bolt.t / .34);
      if (!a) bolt = null; else {
        c.setTransform(k, 0, 0, k, 0, 0); c.lineCap = c.lineJoin = 'round';
        for (const [p, w] of bolt.lines) for (const [lw, col, al] of [[w * 7, '#9db8ff', .12], [w * 2.6, '#c9d8ff', .35], [w, '#fff', 1]]) { c.globalAlpha = a * al; c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke(); }
      }
    }

    if (amt.rain > .01) {
      // Geschertes Koordinatensystem: Tropfen fallen senkrecht, zu sehen ist der leichte Wind
      c.setTransform(1, 0, SLANT, 1, 0, 0);
      drops.forEach((d, i) => {
        const [, len, , al, , hits] = LAYERS[d.l], y0 = d.y; d.y += d.v * dt;
        if ((i * .618) % 1 > amt.rain) { if (d.y > H) Object.assign(d, newDrop(d.l)); return; }
        if (hits) for (const t of tops) {
          const x = d.x + SLANT * d.y, y = edge(t, x);
          if (y != null && y > 0 && y0 <= y && d.y >= y) { if (y < H) splash(x, y, d.l); Object.assign(d, newDrop(d.l)); return; }
        }
        if (d.y - len > H) { Object.assign(d, newDrop(d.l)); return; }
        c.globalAlpha = al * Math.min(1, amt.rain * 1.6); c.drawImage(streaks[d.l], d.x * k, (d.y - len) * k);
      });
    }

    c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#e9f1ff';
    bits = bits.filter(b => {
      b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a -= dt * 2.6;
      if (b.a <= 0) return false;
      c.globalAlpha = b.a * .75; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); return true;
    });

    if (amt.snow > .01) {
      const s = ms / 1000;
      flakes.forEach((f, i) => {
        const y0 = f.y; f.y += f.v * dt; f.x += (Math.sin(s * f.w + f.p) * 13 - 6) * dt * (1 + f.z);
        if (f.x < -10) f.x = W + 8;
        if (f.z > .35) for (const t of tops) { const y = t.snow ? edge(t, f.x) : null; if (y != null && y0 <= y && f.y >= y) { Object.assign(f, newFlake()); return; } }
        if (f.y > H + 10) { Object.assign(f, newFlake()); return; }
        if ((i * .618) % 1 > amt.snow) return;
        c.globalAlpha = (.35 + f.z * .55) * Math.min(1, amt.snow * 1.5); c.drawImage(soft, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      });
      // Schneedecke auf der Kante, waechst langsam
      for (const t of tops) {
        const y = t.y - scrollY; if (!t.snow || y > H || y < -20) continue;
        const g = Math.min(1, (caps.get(t.id) ?? .3) + dt / 90); caps.set(t.id, g);
        c.globalAlpha = Math.min(1, amt.snow * 1.4); c.fillStyle = '#f7f9ff'; c.beginPath();
        for (let x = t.x + 3; x <= t.x + t.w - 3; x += 4) {
          const u = Math.min(1, Math.min(x - t.x, t.x + t.w - x) / 46), e = edge(t, x), n = 5 + Math.sin(x * .031) * 2 + Math.sin(x * .083 + 2) * 1.3 + Math.sin(x * .19) * .5;
          c[x === t.x + 3 ? 'moveTo' : 'lineTo'](x, e - n * 1.7 * g * u);
        }
        for (let x = t.x + t.w - 3; x >= t.x + 3; x -= 4) c.lineTo(x, edge(t, x) + 5);
        c.fill();
      }
    }
  };
  requestAnimationFrame(frame);
}
