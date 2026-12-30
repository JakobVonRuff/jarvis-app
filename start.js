// Schloss vor der App. Auf GitHub liegt alles nur verschluesselt, geoeffnet wird es erst hier auf dem Geraet.
// Der Schluessel liegt nicht auslesbar in der Datenbank des Browsers. Wer ihn hat, sieht dieses Schloss nie.
// Ein neues Geraet oder ein neu hinzugefuegtes Symbol bekommt ihn ueber einen Einrichtungslink: <adresse>#neu-<geheimnis>, siehe Web/einladung.mjs.
{
  const C = crypto.subtle, V = document.currentScript.dataset.v, bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), warte = ms => new Promise(r => setTimeout(r, ms));
  const ORT = new URL('./', location.href).pathname, APFEL = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const INSTALLIERT = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; // vom Home-Bildschirm gestartet
  // Am iPhone bewusst ohne Manifest: Sonst startet das neue Symbol immer die nackte Adresse, und der Einrichtungslink ginge verloren
  if (!APFEL) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l); }

  /* ---------- Schluessel ---------- */
  const idb = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('jarvis', 1); o.onupgradeneeded = () => o.result.createObjectStore('k'); o.onerror = () => no(o.error); o.onsuccess = () => { const r = fn(o.result.transaction('k', mode).objectStore('k')); r.onsuccess = () => { ok(r.result); o.result.close(); }; r.onerror = () => no(r.error); }; });
  const lesen = async () => { // Die Datenbank ist auf dem iPhone beim Kaltstart manchmal noch nicht wach: mehrmals fragen, bevor das Schloss erscheint
    for (const ms of [1500, 2500, 4000]) try { return await Promise.race([idb('readonly', s => s.get('key')), warte(ms).then(() => { throw 0; })]); } catch { await warte(150); } return null;
  };
  const merke = k => idb('readwrite', s => s.put(k, 'key')).catch(() => {});
  const auf = async (key, x) => { const aes = await C.importKey('raw', await C.decrypt({ name: 'RSA-OAEP' }, key, bin(x.k)), 'AES-GCM', false, ['decrypt']); return C.decrypt({ name: 'AES-GCM', iv: bin(x.iv) }, aes, bin(x.d)); };
  const laden = async (f, o) => { let r; try { r = await fetch(f, o); } catch { throw new Error('netz'); } if (r.status === 404) throw new Error('weg'); if (!r.ok) throw new Error('netz'); return r.json(); };
  const auspacken = async (p, geheim) => {
    const base = await C.importKey('raw', new TextEncoder().encode(geheim), 'PBKDF2', false, ['deriveKey']);
    const kek = await C.deriveKey({ name: 'PBKDF2', salt: bin(p.salt), iterations: p.runden, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let raw; try { raw = await C.decrypt({ name: 'AES-GCM', iv: bin(p.iv) }, kek, bin(p.d)); } catch { throw new Error('falsch'); }
    return C.importKey('pkcs8', raw, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
  };
  // Einladung: Das Geheimnis steht hinter dem # im Link. Safari gibt der neuen App ausserdem den Keks mit (seit iOS 17.2). Einer der beiden Wege reicht.
  const LINK = /#neu-([a-z2-7]{26})(?![a-z0-9])/i, einladung = () => (LINK.exec(location.hash) || /(?:^|; )neu=([a-z2-7]{26})/.exec(document.cookie))?.[1].toLowerCase();
  const keks = (t, sek) => { document.cookie = `neu=${t}; path=${ORT}; max-age=${sek}; SameSite=Strict${location.protocol === 'https:' ? '; Secure' : ''}`; };
  const einloesen = async t => { const e = await laden('einladung.json', { cache: 'no-store' }), bis = Date.parse(e.bis); if (!(bis > Date.now())) throw new Error('weg'); return [await auspacken(e, t), bis]; };
  const freigeben = async s => { const t = LINK.exec(s)?.[1].toLowerCase(); return t ? (await einloesen(t))[0] : auspacken((await laden('schluessel.json')).privat, s.toLowerCase().replace(/[^a-z0-9]/g, '')); };
  const SATZ = { weg: 'Dieser Link gilt nicht mehr. Lass dir einen neuen geben.', falsch: 'Dieser Link stimmt nicht. Öffne ihn noch mal direkt aus dem Chat.' };

  /* ---------- App ---------- */
  const paket = async () => { for (let i = 0; ; i++) try { const r = await fetch('app.json?v=' + V); if (!r.ok) throw 0; return await r.json(); } catch (e) { if (i > 2) throw new Error('netz'); await warte(700 * (i + 1)); } };
  const geheim = einladung(), zeigtWeg = !!geheim && !INSTALLIERT; let holen; const hole = () => { holen ||= paket(); holen.catch(() => {}); return holen; }; if (!zeigtWeg) hole();
  const zeigen = async key => {
    const a = JSON.parse(new TextDecoder().decode(await auf(key, await hole())));
    window.SCHLOSS = { key, auf }; const st = document.createElement('style'); st.textContent = a.css; document.head.append(st); document.body.className = 'flug'; document.body.innerHTML = a.html;
    for (const t of a.js) { const s = document.createElement('script'); s.async = false; s.src = URL.createObjectURL(new Blob([t], { type: 'text/javascript' })); document.body.append(s); }
  };

  /* ---------- Tafeln ---------- */
  const tafel = html => { const el = document.createElement('div'); el.id = 'lock'; el.innerHTML = `<form>${html}</form>`; document.body.append(el); return el; };
  const ohneNetz = () => new Promise(ok => { // geht von selbst weiter, sobald wieder Netz da ist
    const el = tafel('<h1>Keine Verbindung</h1><p>Sobald du wieder Netz hast, geht es weiter.</p><button>Noch mal versuchen</button>'), los = () => { removeEventListener('online', los); el.remove(); ok(); };
    addEventListener('online', los); el.firstChild.addEventListener('submit', e => { e.preventDefault(); los(); });
  });
  const schloss = hinweis => new Promise(fertig => {
    const el = tafel('<h1>Horizont</h1><p>Diese App ist privat. Füge einmal deinen Link oder Code ein, danach öffnet sie sich immer von selbst.</p><input type="text" name="username" value="Horizont" autocomplete="username" hidden><input class="feld" type="password" name="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Link oder Code" aria-label="Link oder Code" required><button>Freigeben</button><p role="alert"></p>');
    const f = el.firstChild, b = f.querySelector('button'), msg = f.querySelector('[role=alert]'); if (hinweis) msg.textContent = hinweis;
    f.addEventListener('submit', async e => {
      e.preventDefault(); b.disabled = true; msg.textContent = 'Einen Moment …';
      try { const k = await freigeben(f.password.value); await merke(k); f.password.value = ''; el.classList.add('weg'); await warte(420); el.remove(); fertig(k); }
      catch (x) { b.disabled = false; msg.textContent = { falsch: 'Das stimmt nicht. Schau noch mal genau hin.', weg: SATZ.weg }[x.message] || 'Keine Verbindung. Versuch es noch mal.'; }
    });
  });

  /* ---------- Seite hinter dem Einrichtungslink: das Symbol in gross. Aus den drei Lichtstreifen im Wasser werden die drei Schritte. ---------- */
  const wegweiser = () => {
    const st = document.createElement('style'), el = document.createElement('main'), sinn = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; el.id = 'neu';
    st.textContent = `html{background:#1e1711}#neu{position:fixed;inset:0;overflow:auto;display:flex;flex-direction:column;background:#1e1711;color:#2a2018;font:17px/1.35 -apple-system,system-ui,sans-serif;-webkit-text-size-adjust:100%}
#neu header{position:relative;flex:1 0 auto;box-sizing:border-box;min-height:44vh;padding:calc(env(safe-area-inset-top) + 30px) 28px 132px;overflow:hidden;text-align:center;background:linear-gradient(#b39d7d,#d3c1a4 60%,#e7d9c0)}
#neu h1{margin:0;font-size:36px;line-height:1.1;letter-spacing:-.03em}#neu p{margin:9px auto 0;max-width:290px;text-wrap:balance;position:relative;z-index:1}
#neu header i{position:absolute;left:50%;bottom:0;width:220px;height:110px;margin-left:-110px;border-radius:110px 110px 0 0;background:linear-gradient(#fffefb,#fff7e9);box-shadow:0 0 80px 26px rgba(255,246,230,.6);animation:neu-auf 1.5s cubic-bezier(.16,.84,.3,1) both}
@keyframes neu-auf{from{transform:translateY(112px)}}
#neu section{flex:1 0 auto;box-sizing:border-box;padding:18px 16px calc(env(safe-area-inset-bottom) + 26px);background:linear-gradient(#4d3d2f,#33281e 50%,#1e1711);color:#c9b89e;text-align:center}
#neu ol{list-style:none;margin:0 auto;padding:0;max-width:420px;display:grid;gap:10px;text-align:left}
#neu li{box-sizing:border-box;min-height:66px;display:grid;grid-template-columns:42px 1fr;align-items:center;gap:13px;padding:10px 20px 10px 14px;border-radius:33px;background:#fdeed5;color:#1e1711;clip-path:inset(28px var(--x) round 33px);transition:clip-path .75s cubic-bezier(.2,.9,.25,1) calc(var(--n)*.11s + .35s)}
#neu li>*{opacity:0;transition:opacity .4s calc(var(--n)*.11s + .7s)}#neu.da li{clip-path:inset(0 0 round 33px)}#neu.da li>*{opacity:1}
#neu li b{display:block;font-weight:650;letter-spacing:-.01em}#neu li small{display:block;font-size:14px;line-height:1.3;color:#6b5a45}
#neu li svg,#neu li img{width:42px;height:42px;border-radius:12px;display:block}#neu li svg{box-sizing:border-box;padding:8px;background:#33281e;fill:none;stroke:#fdeed5;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#neu footer{margin-top:16px;font-size:14px;min-height:1.35em}#neu button{border:0;border-radius:28px;min-height:56px;padding:0 28px;margin-top:22px;background:#fdeed5;color:#1e1711;font:inherit;font-weight:650}
@media (prefers-reduced-motion:reduce){#neu header i{animation:none}#neu li,#neu li>*{transition-duration:.01s;transition-delay:0s}}`;
    const zeile = (n, x, bild, b, s) => `<li style="--n:${n};--x:${x}">${bild}<div><b>${b}</b><small>${s}</small></div></li>`;
    el.innerHTML = `<header><h1>Horizont</h1><p></p><i></i></header><section><ol>${zeile(0, '18%', sinn('<path d="M8.5 9.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7.500a2 2 0 0 0-2-2h-1.500M12 15V3M8.500 6.300 12 3l3.500 3.300"/>'), 'Teilen', 'Nicht zu sehen? Tippe zuerst auf •••')}${zeile(1, '25%', sinn('<rect x="4" y="4" width="16" height="16" rx="4.500"/><path d="M12 8.500v7M8.500 12h7"/>'), 'Zum Home-Bildschirm', 'Steht in der Liste weiter unten')}${zeile(2, '35%', '<img src="symbol-180.png" alt="">', 'Hinzufügen', 'Dann Horizont von dort öffnen')}</ol><footer></footer></section>`;
    document.head.append(st); document.body.append(el); el.weg = () => { el.remove(); st.remove(); }; return el;
  };
  const startbild = () => { for (const quer of [false, true]) { // Beim Start der App erscheint sofort ihr dunkler Grund statt einer weissen Flaeche
    const c = document.createElement('canvas'), d = devicePixelRatio, m = [screen.width, screen.height].sort((a, b) => quer ? b - a : a - b), g = c.getContext('2d'), l = document.createElement('link');
    [c.width, c.height] = m.map(x => Math.round(x * d)); g.fillStyle = '#04060c'; g.fillRect(0, 0, c.width, c.height); l.rel = 'apple-touch-startup-image'; l.media = `screen and (orientation: ${quer ? 'landscape' : 'portrait'})`; l.href = c.toDataURL(); document.head.append(l); } };
  const einrichten = (el, t, bis) => new Promise(hier => { // Am iPhone endet es auf dieser Seite, die App geht erst vom Home-Bildschirm auf
    const p = el.querySelector('p');
    if (APFEL) {
      keks(t, Math.round((bis - Date.now()) / 1000)); history.replaceState(null, '', ORT + '#neu-' + t); document.querySelector('meta[name=theme-color]').content = '#b39d7d'; try { startbild(); } catch {}
      p.textContent = 'In drei Schritten auf deinem Home-Bildschirm. Ohne Passwort.'; el.querySelector('footer').textContent = 'Der Link ist nur für dich und gilt bis ' + new Date(bis).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + '.'; el.classList.add('da');
    } else {
      p.textContent = 'Öffne diesen Link auf deinem iPhone, dort siehst du die drei Schritte.'; const b = document.createElement('button'); b.textContent = 'Auf diesem Gerät öffnen'; el.querySelector('footer').append(b);
      b.addEventListener('click', () => { el.weg(); hier(); });
    }
  });

  /* ---------- Ablauf ---------- */
  (async () => {
    let key = await lesen(), satz = '';
    if (geheim && (zeigtWeg || !key)) {
      const seite = zeigtWeg && wegweiser(); let neu, moment = !seite && setTimeout(() => { moment = tafel('<h1>Einen Moment</h1><p>Horizont wird eingerichtet.</p>'); }, 900);
      while (!neu) try { neu = await einloesen(geheim); } catch (x) { satz = SATZ[x.message] || ''; if (satz) break; await ohneNetz(); }
      typeof moment === 'object' ? moment?.remove?.() : clearTimeout(moment);
      if (neu && seite) await einrichten(seite, geheim, neu[1]); else if (seite) seite.weg();
      if (neu && !key) await merke(key = neu[0]);
    }
    if (geheim) { keks('', 0); history.replaceState(null, '', location.pathname); }
    key ||= await schloss(satz);
    for (;;) try { await zeigen(key); break; } catch (e) {
      if (e?.message === 'netz') { await ohneNetz(); location.reload(); return; }
      console.error(e); key = await schloss('Der gespeicherte Schlüssel passt nicht mehr.');
    }
    try { navigator.storage?.persist?.(); } catch {} // das Geraet soll den Schluessel dauerhaft behalten
  })();
  if ('serviceWorker' in navigator && !zeigtWeg) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  // Gibt es eine neue Fassung der App, kommt sie beim naechsten Zurueckkehren von selbst
  let weg = 0; document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { weg = Date.now(); return; } if (zeigtWeg || !weg || Date.now() - weg < 12e4) return;
    try { const t = await (await fetch('./?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' })).text(), n = /data-v="([a-z0-9]+)"/.exec(t)?.[1]; if (n && n !== V && !document.querySelector('#sheet:not([hidden])')) location.reload(); } catch {}
  });
}
