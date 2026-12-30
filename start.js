// Schloss vor der App. Auf GitHub liegt alles nur verschluesselt, geoeffnet wird es erst hier auf dem Geraet.
// Der Schluessel liegt nicht auslesbar in der Datenbank des Browsers. Wer ihn hat, sieht dieses Schloss nie.
{
  const C = crypto.subtle, V = document.currentScript.dataset.v, bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), warte = ms => new Promise(r => setTimeout(r, ms));
  const idb = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('jarvis', 1); o.onupgradeneeded = () => o.result.createObjectStore('k'); o.onerror = () => no(o.error); o.onsuccess = () => { const r = fn(o.result.transaction('k', mode).objectStore('k')); r.onsuccess = () => { ok(r.result); o.result.close(); }; r.onerror = () => no(r.error); }; });
  const lesen = async () => { // Die Datenbank ist auf dem iPhone beim Kaltstart manchmal noch nicht wach: mehrmals fragen, bevor das Schloss erscheint
    for (const ms of [1500, 2500, 4000]) try { return await Promise.race([idb('readonly', s => s.get('key')), warte(ms).then(() => { throw 0; })]); } catch { await warte(150); } return null;
  };
  const auf = async (key, x) => { const aes = await C.importKey('raw', await C.decrypt({ name: 'RSA-OAEP' }, key, bin(x.k)), 'AES-GCM', false, ['decrypt']); return C.decrypt({ name: 'AES-GCM', iv: bin(x.iv) }, aes, bin(x.d)); };
  const freigeben = async code => {
    const p = (await (await fetch('schluessel.json')).json()).privat;
    const base = await C.importKey('raw', new TextEncoder().encode(code.toLowerCase().replace(/[^a-z0-9]/g, '')), 'PBKDF2', false, ['deriveKey']);
    const kek = await C.deriveKey({ name: 'PBKDF2', salt: bin(p.salt), iterations: p.runden, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let raw; try { raw = await C.decrypt({ name: 'AES-GCM', iv: bin(p.iv) }, kek, bin(p.d)); } catch { throw new Error('falsch'); }
    return C.importKey('pkcs8', raw, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
  };
  const paket = async () => { for (let i = 0; ; i++) try { const r = await fetch('app.json?v=' + V); if (!r.ok) throw 0; return await r.json(); } catch (e) { if (i > 2) throw new Error('netz'); await warte(700 * (i + 1)); } };
  const holen = paket(); holen.catch(() => {});

  const zeigen = async key => {
    const a = JSON.parse(new TextDecoder().decode(await auf(key, await holen)));
    window.SCHLOSS = { key, auf }; const st = document.createElement('style'); st.textContent = a.css; document.head.append(st); document.body.className = 'flug'; document.body.innerHTML = a.html;
    for (const t of a.js) { const s = document.createElement('script'); s.async = false; s.src = URL.createObjectURL(new Blob([t], { type: 'text/javascript' })); document.body.append(s); }
  };
  const schloss = hinweis => new Promise(fertig => {
    const el = document.createElement('div'); el.id = 'lock';
    el.innerHTML = '<form><h1>Privat</h1><p>Dieses Gerät ist noch nicht freigegeben. Den Code brauchst du nur ein einziges Mal.</p><input type="text" name="username" value="Jarvis" autocomplete="username" hidden><input class="feld" type="password" name="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Code" aria-label="Code" required><button>Freigeben</button><p role="alert"></p></form>';
    document.body.append(el); const f = el.firstChild, b = f.querySelector('button'), msg = f.querySelector('[role=alert]'); if (hinweis) msg.textContent = hinweis;
    f.addEventListener('submit', async e => {
      e.preventDefault(); b.disabled = true; msg.textContent = 'Einen Moment …';
      try { const k = await freigeben(f.password.value); try { await idb('readwrite', s => s.put(k, 'key')); } catch {} f.password.value = ''; el.classList.add('weg'); await warte(420); el.remove(); fertig(k); }
      catch (x) { b.disabled = false; msg.textContent = x.message === 'falsch' ? 'Der Code stimmt nicht. Schau noch mal genau hin.' : 'Keine Verbindung. Versuch es noch mal.'; }
    });
  });
  (async () => {
    let key = await lesen(), da = !!key; key ||= await schloss();
    try { await zeigen(key); } catch (e) {
      if (e?.message === 'netz') { document.body.innerHTML = '<div id="lock"><form><h1>Keine Verbindung</h1><p>Sobald du wieder Netz hast, geht es weiter.</p><button>Noch mal versuchen</button></form></div>'; document.querySelector('form').addEventListener('submit', x => { x.preventDefault(); location.reload(); }); return; }
      console.error(e); if (da) await zeigen(await schloss('Der gespeicherte Schlüssel passt nicht mehr.'));
    }
    try { navigator.storage?.persist?.(); } catch {} // das Geraet soll den Schluessel dauerhaft behalten
  })();
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  // Gibt es eine neue Fassung der App, kommt sie beim naechsten Zurueckkehren von selbst
  let weg = 0; document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { weg = Date.now(); return; } if (!weg || Date.now() - weg < 12e4) return;
    try { const t = await (await fetch('./?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' })).text(), n = /data-v="([a-z0-9]+)"/.exec(t)?.[1]; if (n && n !== V && !document.querySelector('#sheet:not([hidden])')) location.reload(); } catch {}
  });
}
