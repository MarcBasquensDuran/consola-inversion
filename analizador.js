/* La tabla de solidez, palanca, probabilidad y total. Es la misma que lleva dentro analizador.html: si cambias una, cambia la otra */
const Tabla = (() => {
  const ok = x => typeof x === 'number' && isFinite(x), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), nf = (x, d = 0) => x.toLocaleString('es-ES', { maximumFractionDigits: d }), pc = x => `${nf(x * 100)}%`;
  const fe = f => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(f || ''); return m ? `${+m[3]} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][m[2] - 1]} ${m[1]}` : ''; };
  const sg = v => !ok(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
  /* Cinco tonos, de desastre a gran oportunidad. La solidez se corta donde cambió lo que pasó en el examen */
  const c100 = v => !ok(v) ? 'pn' : v >= 75 ? 'p5' : v >= 65 ? 'p4' : v >= 50 ? 'p3' : v >= 35 ? 'p2' : 'p1';
  const cL = v => !ok(v) ? 'pn' : v >= 70 ? 'p5' : v >= 20 ? 'p4' : v > -20 ? 'p3' : v > -60 ? 'p2' : 'p1';
  const cP = p => !p || !ok(p.ventaja) ? 'pn' : p.ventaja >= .1 ? 'p5' : p.ventaja >= .03 ? 'p4' : p.ventaja >= -.03 ? 'p3' : p.ventaja >= -.25 ? 'p2' : 'p1';
  const prob = p => !p || !p.prob ? '–' : Math.round(p.prob.min * 100) === Math.round(p.prob.max * 100) ? pc(p.prob.min) : `${nf(p.prob.min * 100)}-${nf(p.prob.max * 100)}%`;
  const COL = [['nombre', 'Empresa'], ['S', 'Solidez'], ['L', 'Palanca'], ['p', 'Prob.'], ['total', 'Total']];
  const FIL = [['s', 'Solidez de 65 o más', r => r.S >= 65], ['l', 'Palanca positiva', r => r.P0 && r.P0.palanca > 0], ['v', 'Con ventaja', r => r.P0 && r.P0.cuenta && r.P0.ventaja > 0], ['e', 'Sin «Evitar»', r => r.ver !== 'Evitar']];
  const val = (r, k) => k === 'L' ? (r.P0 ? r.P0.palanca : NaN) : k === 'p' ? (r.P0 && r.P0.prob ? r.P0.prob.min : NaN) : r[k];
  const CSS = `.pt-w{--p5:light-dark(#1b7a4b,#43b97c);--p5t:light-dark(#fff,#04180d);--p4:light-dark(#cfe9d8,#1c4730);--p4t:light-dark(#0f4428,#b5ebcb);--p3:light-dark(#f6e8b4,#4a3e15);--p3t:light-dark(#5c4500,#f3de8e);--p2:light-dark(#f9d3cc,#53231d);--p2t:light-dark(#7d1a10,#ffc1b8);--p1:light-dark(#b3261e,#ef6f63);--p1t:light-dark(#fff,#230503);--pn:rgba(128,140,138,.16)}
[data-theme=dark] .pt-w{color-scheme:dark}[data-theme=light] .pt-w{color-scheme:light}
.pt-w .pt-f{display:flex;gap:8px;margin:0 0 10px;overflow-x:auto;scrollbar-width:none;padding:2px}.pt-w .pt-f button{flex:none;font-size:14px;min-height:44px;padding:6px 12px;border:1px solid currentColor;border-radius:8px;background:none;color:inherit;cursor:pointer;opacity:.85}.pt-w .pt-f button[aria-pressed=true]{background:var(--p5);color:var(--p5t);border-color:transparent;opacity:1}
.pt-w table.pt{width:100%;min-width:0;border-collapse:separate;border-spacing:0 4px;table-layout:fixed;font-size:14px}.pt-w .pt col:first-child{width:29%}.pt-w .pt th{padding:0;border:0;background:none;text-transform:none;letter-spacing:0;position:static}.pt-w .pt thead button{width:100%;min-height:44px;border:0;background:none;color:inherit;font:inherit;font-size:13px;padding:4px 0;cursor:pointer}.pt-w .pt thead th:first-child button{text-align:left}.pt-w .pt thead th[aria-sort] button{font-weight:700}
.pt-w .pt td{padding:0 2px;border:0;vertical-align:middle;background:none}.pt-w .pt td:first-child{padding-left:0}.pt-w .pt-n{display:block;width:100%;min-height:44px;text-align:left;background:none;border:0;padding:2px 4px 2px 0;font:inherit;font-weight:600;line-height:1.2;color:inherit;cursor:pointer;overflow-wrap:anywhere}.pt-w .pt-n small{display:block;font-weight:400;font-size:12px;opacity:.75}
.pt-w .pc{display:flex;align-items:center;justify-content:center;width:100%;min-height:44px;border:0;border-radius:8px;font:inherit;font-size:16px;font-weight:700;padding:0;font-variant-numeric:tabular-nums;line-height:1.1;text-align:center}.pt-w .pc.pp{font-size:clamp(11.5px,3.3vw,13px);letter-spacing:-.02em;white-space:nowrap}.pt-w button.pc{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;cursor:pointer}.pt-w .p5{background:var(--p5);color:var(--p5t)}.pt-w .p4{background:var(--p4);color:var(--p4t)}.pt-w .p3{background:var(--p3);color:var(--p3t)}.pt-w .p2{background:var(--p2);color:var(--p2t)}.pt-w .p1{background:var(--p1);color:var(--p1t)}.pt-w .pn{background:var(--pn)}.pt-w .pc.nc{outline:1px dashed currentColor;outline-offset:-4px}
.pt-w .pd{border:1px solid rgba(128,140,138,.4);border-radius:12px;padding:12px;margin:2px 0 8px;font-size:14px;font-weight:400;line-height:1.45}.pt-w .pd table{width:100%;min-width:0;border-collapse:collapse;table-layout:auto}.pt-w .pd td,.pt-w .pd th{padding:6px 0 6px 8px;border-bottom:1px solid rgba(128,140,138,.3);text-align:right;font-size:14px;font-weight:400}.pt-w .pd td:first-child,.pt-w .pd th:first-child{text-align:left;padding-left:0}.pt-w .pd p{margin:8px 0 0}.pt-w .pd em{font-style:normal;font-weight:700;padding:2px 8px;border-radius:6px;display:inline-block;margin:0;white-space:nowrap}.pt-w .pd td:not(:first-child){white-space:nowrap}.pt-w .pd>table,.pt-w .pd>p{max-width:640px}.pt-w .pd h4{margin:0 0 4px;font-size:15px}.pt-w .pd h4:not(:first-child){margin-top:14px}.pt-w .pd ul{margin:6px 0 0;padding-left:18px}.pt-w .pt-p{font-size:13px;opacity:.8;margin:6px 0 0}
@media(min-width:760px){.pt-w table.pt{font-size:15px}.pt-w .pc.pp{font-size:15px}}`;
  function detS(r) {
    if (!(r.A || []).length) return '<p>Faltan datos para desglosarla.</p>';
    return `<table><thead><tr><th>Aspecto</th><th>Nota</th><th>Peso</th><th>Suma</th></tr></thead><tbody>${r.A.map(([n, w, v, f]) => `<tr><td>${esc(n)}${f ? ' <small>(sin datos: media del resto)</small>' : ''}</td><td><em class="${c100(v)}">${Math.round(v)}</em></td><td>${w}%</td><td>${nf(v * w / 100, 1)}</td></tr>`).join('')}<tr><td><b>${r.leido ? 'Por las cuentas' : 'Solidez'}</b></td><td></td><td>100%</td><td><b>${nf(r.A.reduce((s, a) => s + a[1] * a[2] / 100, 0), 1)}</b></td></tr>${r.leido ? `<tr><td>Por lo leído</td><td><em class="${c100(r.leido.v)}">${Math.round(r.leido.v)}</em></td><td>${nf(r.leido.w * 100)}%</td><td></td></tr><tr><td><b>Solidez</b></td><td></td><td></td><td><b>${r.S}</b></td></tr>` : ''}</tbody></table>`;
  }
  const EST = { resuelta: 'Ya resuelta', caducada: 'Caducada: hay que ponerla al día', 'sin precio': 'Falta el precio', 'sin finales': 'Faltan los finales', 'sin probabilidad': 'Sin casos parecidos' };
  function detP(p) {
    return `<h4>${esc(p.titulo)}</h4>${ok(p.palanca) ? `<table><tbody><tr><td>${p.amenaza ? 'Si no ocurre' : 'Si ocurre'}</td><td>+${pc(p.gana)}</td></tr><tr><td>${p.amenaza ? 'Si ocurre' : 'Si no ocurre'}</td><td>−${pc(p.pierde)}</td></tr><tr><td>Palanca</td><td><em class="${cL(p.palanca)}">${sg(p.palanca)}</em></td></tr><tr><td>Probabilidad necesaria de que salga bien</td><td>${nf(p.necesaria * 100)}%</td></tr><tr><td>Probabilidad estimada de que salga bien</td><td><em class="${cP(p)}">${prob(p)}</em></td></tr>${p.hito ? `<tr><td>${esc(p.hito)}</td><td>${fe(p.hitof)}</td></tr>` : ''}</tbody></table>` : ''}<p>${p.estado && p.estado !== 'viva' ? `<b>${EST[p.estado] || esc(p.estado)}.</b> ` : p.prob ? `<b>${p.ventaja > 0 ? 'Hay ventaja' : 'No hay ventaja'}${p.cuenta ? '' : ', pero no cuenta en el total'}.</b> ` : ''}${(p.avisos || []).map(esc).join(' ')}</p>`;
  }
  function detT(r) {
    const c = r.PAL.filter(p => p.cuenta); return `<table><tbody><tr><td>Solidez</td><td>${ok(r.S) ? r.S : '–'}</td></tr>${c.map(p => `<tr><td>${esc(p.titulo)}: de media ${p.espera >= 0 ? 'gana' : 'pierde'} ${pc(Math.abs(p.espera))}</td><td>${sg(Math.round(p.espera * 50))}</td></tr>`).join('')}${c.length && Math.round(c.reduce((a, p) => a + p.espera * 50, 0)) !== r.mueve ? `<tr><td>Con el límite (+20 o −40)</td><td>${sg(r.mueve)}</td></tr>` : ''}${r.tope ? '<tr><td>Tope por salir «Evitar»</td><td>30</td></tr>' : ''}<tr><td><b>Total</b></td><td><b>${ok(r.total) ? r.total : '–'}</b></td></tr></tbody></table><p>${!ok(r.S) ? 'A este tipo de empresa no se le puede poner nota.' : c.length ? 'La solidez está examinada con años pasados. Lo que suma o resta la palanca está en pruebas.' : r.PAL.length ? 'Ninguna de sus palancas cuenta todavía.' : 'Sin palancas conocidas: el total es la solidez.'}</p>`;
  }
  function filas(R, st) {
    for (const r of R) { r.PAL = r.PAL || []; r.P0 = r.PAL.filter(p => ok(p.palanca) && p.estado !== 'resuelta').sort((a, b) => (b.cuenta ? 1 : 0) - (a.cuenta ? 1 : 0) || (b.prob ? 1 : 0) - (a.prob ? 1 : 0) || Math.abs(b.espera || 0) - Math.abs(a.espera || 0))[0] || null; }
    const k = st.ord, d = st.dir; return R.filter(r => FIL.every(([f, , t]) => !st.f[f] || t(r))).sort((a, b) => { if (k === 'nombre') return a.nombre.localeCompare(b.nombre) * d; const x = val(a, k), y = val(b, k); return !ok(x) && !ok(y) ? a.nombre.localeCompare(b.nombre) : !ok(x) ? 1 : !ok(y) ? -1 : (x - y) * d || a.nombre.localeCompare(b.nombre); });
  }
  const nuevo = () => ({ ord: 'total', dir: -1, f: {}, ab: '', n: 30 });
  function html(R, st, op = {}) {
    const L = filas(R, st), V = L.slice(0, st.n), cel = (r, k, c, t, et, ex = '') => `<button class="pc ${c} ${ex}" data-pt-d="${esc(r.id)}|${k}" aria-expanded="${st.ab === r.id + '|' + k}" aria-label="${esc(et)}: ${esc(t)}. Ver de dónde sale">${t}</button>`;
    return `<div class="pt-f">${FIL.map(([f, n]) => `<button data-pt-f="${f}" aria-pressed="${!!st.f[f]}">${n}</button>`).join('')}</div>
      <table class="pt"><colgroup><col><col><col><col><col></colgroup><thead><tr>${COL.map(([k, n]) => `<th scope="col"${st.ord === k ? ` aria-sort="${st.dir < 0 ? 'descending' : 'ascending'}"` : ''}><button data-pt-o="${k}">${n}${st.ord === k ? (st.dir < 0 ? ' ↓' : ' ↑') : ''}</button></th>`).join('')}</tr></thead><tbody>${V.map(r => { const p = r.P0, n = r.PAL.length, q = st.ab.startsWith(r.id + '|') ? st.ab.slice(r.id.length + 1) : ''; return `<tr><td><button class="pt-n" data-pt-a="${esc(r.id)}">${esc(r.nombre)}<small>${esc(r.sub || r.ver || '')}</small></button></td><td>${ok(r.S) ? cel(r, 's', c100(r.S), r.S, 'Solidez') : '<span class="pc pn">–</span>'}</td><td>${n ? cel(r, 'l', p ? cL(p.palanca) : 'pn', p ? sg(p.palanca) : '?', 'Palanca', p && p.cuenta ? '' : 'nc') : '<span class="pc pn">–</span>'}</td><td>${p ? cel(r, 'l', cP(p), prob(p), 'Probabilidad', 'pp' + (p.cuenta ? '' : ' nc')) : '<span class="pc pn">–</span>'}</td><td>${ok(r.total) ? cel(r, 't', c100(r.total), r.total, 'Total') : '<span class="pc pn">–</span>'}</td></tr>${q ? `<tr><td colspan="5"><div class="pd">${q === 's' ? detS(r) : q === 't' ? detT(r) : r.PAL.map(detP).join('')}${op.pie ? op.pie(r, q) : ''}</div></td></tr>` : ''}`; }).join('')}</tbody></table>
      ${L.length > st.n ? `<button class="btn b3" data-pt-m="1">Ver ${Math.min(30, L.length - st.n)} más</button>` : ''}<p class="pt-p" aria-live="polite">${L.length} de ${R.length} ${R.length === 1 ? 'empresa' : 'empresas'}. Toca un número para ver de dónde sale. Con borde de puntos: todavía no cuenta en el total.</p>`;
  }
  /* Devuelve true si el toque era para la tabla y hay que volver a pintarla */
  function toca(t, st) {
    const d = t.dataset, w = t.closest('.pt-w'), f = w && w.querySelector('.pt-f'); if (f) t._sx = f.scrollLeft; if (d.ptO) { if (st.ord === d.ptO) st.dir = -st.dir; else { st.ord = d.ptO; st.dir = d.ptO === 'nombre' ? 1 : -1; } } else if (d.ptF) st.f[d.ptF] = !st.f[d.ptF]; else if (d.ptD) st.ab = st.ab === d.ptD ? '' : d.ptD; else if (d.ptM) st.n += 30; else return false; return true;
  }
  /* Tras pintar, el foco vuelve al botón tocado */
  function foco(c, t) { const f = c.querySelector('.pt-f'); if (f && t._sx) f.scrollLeft = t._sx; const d = t.dataset, k = d.ptO ? ['pt-o', d.ptO] : d.ptF ? ['pt-f', d.ptF] : d.ptD ? ['pt-d', d.ptD] : null; if (!k) return; const b = [...c.querySelectorAll(`[data-${k[0]}]`)].find(x => x.getAttribute('data-' + k[0]) === k[1]); if (b) b.focus({ preventScroll: true }); }
  return { html, toca, foco, nuevo, CSS, c100, cL, cP, sg, prob, detP };
})();

/* ═══════════════════════════════════════════════════════════════
   ANALIZADOR DE EMPRESAS

   El analizador es un programa aparte (analizador.html) que se abre
   dentro de su pestaña. Este archivo es el puente:
     · le pasa tus empresas y el precio que ya trae la consola
     · guarda sus informes, y los sincroniza con tu Drive
     · mira qué datos le faltan a cada una y escribe la petición
     · reparte la respuesta: al analizador lo suyo y a la consola lo suyo

   Los informes van en IndexedDB y en un archivo propio de Drive
   (consola-analizador.json), para no llenar el hueco de la cartera.
   ═══════════════════════════════════════════════════════════════ */
const Analizador = (() => {
  const KEY_F = 'ANALIZADOR_FICHAS', KEY_N = 'ANALIZADOR_NUBE', ARCHIVO = 'consola-analizador.json';
  const esc = Util.esc, U = Util;
  let haciendoH = false, api = null, marco = null, esperan = [], fallo = '', M = new Map(), sellos = {}, borrados = {};
  let F = {}, nube = { id: '', huella: '', error: '' }, vista = 'mias', haciendo = null, pendienteAbrir = null;
  try { F = JSON.parse(localStorage.getItem(KEY_F) || '{}') || {}; } catch (e) {}
  try { nube = Object.assign(nube, JSON.parse(localStorage.getItem(KEY_N) || '{}')); } catch (e) {}
  const guardaF = () => { try { localStorage.setItem(KEY_F, JSON.stringify(F)); } catch (e) {} };
  const guardaN = () => { try { localStorage.setItem(KEY_N, JSON.stringify(nube)); } catch (e) {} };

  /* ---- Almacén de los informes ---- */
  function bd() {
    return new Promise((ok, mal) => {
      const p = indexedDB.open('consola-analizador', 1);
      p.onupgradeneeded = () => p.result.createObjectStore('cosas');
      p.onsuccess = () => ok(p.result); p.onerror = () => mal(p.error);
    });
  }
  const escribe = f => bd().then(d => new Promise(ok => {
    const t = d.transaction('cosas', 'readwrite'); f(t.objectStore('cosas'));
    t.oncomplete = () => { d.close(); ok(true); }; t.onerror = t.onabort = () => { d.close(); ok(false); };
  })).catch(() => false);
  const listo = bd().then(d => new Promise(ok => {
    const s = d.transaction('cosas').objectStore('cosas'), k = s.getAllKeys(), v = s.getAll();
    v.onsuccess = () => { k.result.forEach((x, i) => M.set(x, v.result[i])); d.close(); ok(); };
    v.onerror = () => { d.close(); ok(); };
  })).catch(() => {}).then(() => { sellos = M.get('_sellos') || {}; borrados = M.get('_borrados') || {}; });

  const deInforme = k => k.startsWith('inf.v-');
  const copia = x => x === undefined || x === null ? null : JSON.parse(JSON.stringify(x));
  /* Abrir una empresa la vuelve a guardar con el precio de hoy: eso no es un informe nuevo */
  const cuerpo = x => { const y = copia(x) || {}; delete y.mercado; delete y.hoy; delete y.arreglos; return JSON.stringify(y); };
  function pon(k, v, ts) {
    if (!ts && deInforme(k) && M.has(k) && v && v.mercado && v.mercado.de === 'consola' && cuerpo(v) === cuerpo(M.get(k))) return true;
    const c = copia(v); M.set(k, c);
    if (deInforme(k)) { sellos[k] = ts || Date.now(); delete borrados[k]; M.set('_sellos', sellos); M.set('_borrados', borrados); if (!ts) avisaNube(); }
    escribe(s => { s.put(c, k); if (deInforme(k)) { s.put(copia(sellos), '_sellos'); s.put(copia(borrados), '_borrados'); } });
    return true;
  }
  function quita(k, ts) {
    if (!M.has(k)) return; M.delete(k);
    if (deInforme(k)) { delete sellos[k]; borrados[k] = ts || Date.now(); if (!ts) avisaNube(); }
    escribe(s => { s.delete(k); s.put(copia(sellos), '_sellos'); s.put(copia(borrados), '_borrados'); });
  }
  const claves = () => [...M.keys()].filter(deInforme).map(k => k.slice(6));
  const informe = clv => copia(M.get('inf.v-' + clv));

  /* ---- Qué informe es de qué empresa ---- */
  const claveTk = t => String(t || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 20).toUpperCase() || 'X';
  const mias = () => Store.activos().filter(a => (a.tipo === 'accion' || a.tipo === 'reit') && (a.estado === 'cartera' || a.estado === 'vigilancia'));
  const codigo = a => { try { return Enlaces.codigo(a) || ''; } catch (e) { return ''; } };
  const deEEUU = a => /^(NYSE|NASDAQ|NYSEAMERICAN|AMEX):/.test(codigo(a)) || String(a.isin || '').toUpperCase().startsWith('US') || (a.divisa === 'USD' && !a.isin);
  const siglasUS = a => { const c = codigo(a); return (/^(NYSE|NASDAQ|NYSEAMERICAN|AMEX):/.test(c) ? c.split(':')[1] : String(a.ticker || '')).toUpperCase(); };
  const raiz = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(x => x.length > 2 && !['the', 'inc', 'corp', 'corporation', 'company', 'group', 'holdings', 'holding', 'plc', 'ltd', 'sociedad', 'anonima'].includes(x));
  const seParece = (a, b) => { const x = raiz(a), y = raiz(b); return x.some(p => y.some(q => p === q || (p.length > 4 && q.length > 4 && (p.startsWith(q) || q.startsWith(p))))); };
  /* Todas las palabras del nombre corto están en el largo: «General Mills» no es «General Motors» */
  const mismoNombre = (a, b) => { const x = raiz(a), y = raiz(b), [c, l] = x.length <= y.length ? [x, y] : [y, x]; return c.length > 0 && c.every(p => l.includes(p)); };
  /* A quién de tu lista pertenece un informe que llega */
  function dueno(inf) {
    const e = inf.empresa || {}, L = Store.activos().filter(a => a.tipo === 'accion' || a.tipo === 'reit'), up = x => String(x || '').toUpperCase().trim();
    return (e.consola && L.find(a => up(a.ticker) === up(e.consola))) || (e.isin && L.find(a => up(a.isin) === up(e.isin))) ||
      (e.siglas && L.find(a => up(a.ticker).split('.')[0] === up(e.siglas).split('.')[0] && (!a.nombre || seParece(a.nombre, e.nombre)))) ||
      L.find(a => mismoNombre(a.nombre, e.nombre) && (a.divisa || 'EUR') === (e.moneda || 'USD')) || null;
  }
  const precioDe = a => ({ precio: U.n(a.cotizacion.precio), fecha: a.cotizacion.fecha || '', divisa: a.divisa || 'EUR', serie: (a.serie || []).filter(t => U.n(t.precio) > 0).map(t => [t.fecha, U.n(t.precio)]) });
  /* La consola trae sola el precio: entonces no hace falta pedírselo a Claude */
  const precioSolo = a => { const c = a.cotizacion || {}; return U.n(c.precio) > 0 && !!c.fecha && U.dias(c.fecha, U.hoy()) <= 7; };
  /* El informe de una empresa con el precio puesto al día. Si no hay, el de la base de EE. UU. */
  function informeDe(a) {
    let i = informe(claveTk(a.ticker));
    if (!i && api && deEEUU(a)) { i = api.deLaBase(siglasUS(a)); if (i && !seParece(a.nombre || a.ticker, i.empresa.nombre) && a.nombre && a.nombre.toUpperCase() !== a.ticker.toUpperCase()) i = null; if (i) i.empresa.consola = a.ticker; }
    return i && api ? api.conPrecio(i, precioDe(a)) : i;
  }

  /* ---- El marco con el programa ---- */
  const puente = {
    listo, claves: () => claves().map(k => 'v-' + k), mem: { lee: k => copia(M.get(k)), pon: (k, v) => pon(k, v), quita: k => quita(k) },
    tema: () => document.documentElement.dataset.theme || 'light',
    arrancado(x) { api = x; fallo = ''; try { api.tema(puente.tema()); } catch (e) {} esperan.splice(0).forEach(f => f(api)); },
    /* Los botones de dentro del analizador que piden datos */
    pide(inf) { Pedir.abrir(inf ? { inf, tam: 'normal' } : { quien: 'todas' }); },
    recibe(txt) { Datos.cargarTexto(txt, 'analizador'); }
  };
  window.PuenteAnalizador = puente;
  function arranca() {
    if (api) return Promise.resolve(api);
    return new Promise(ok => {
      esperan.push(ok);
      if (marco) return;
      marco = document.createElement('iframe');
      marco.id = 'an-marco'; marco.title = 'Analizador de empresas'; marco.src = './analizador.html';
      const c = $('#an-hueco'); c.innerHTML = ''; c.appendChild(marco);
      setTimeout(() => { if (!api) { fallo = 'No se ha abierto el analizador. Comprueba que has subido el archivo analizador.html junto a los demás y que hay conexión la primera vez.'; esperan.splice(0).forEach(f => f(null)); marco.remove(); marco = null; pinta(); } }, 45000);
    });
  }

  /* ---- Fichas: el resultado de cada empresa, guardado para no recalcular ---- */
  const sello = a => { const c = a.cotizacion || {}, k = 'inf.v-' + claveTk(a.ticker); return [sellos[k] || 0, c.precio || 0, c.fecha || '', api ? api.version() : (F[a.id] || {}).ver, U.hoy(), a.nombre].join('|'); };
  function calcula(a) {
    const i = informeDe(a), s = sello(a), solo = precioSolo(a);
    if (!i) { F[a.id] = { s, ver: api.version(), estado: ['Sin informe', 'mal'], falta: [{ k: 'todo', t: 'Informe completo.' }] }; return; }
    try { const f = api.ficha(i, claveTk(a.ticker), solo); F[a.id] = Object.assign(f, { s, ver: api.version() }); if (registra(a, f)) haciendoH = true; }
    catch (e) { console.error(e); F[a.id] = { s, ver: api.version(), estado: ['No se puede leer', 'mal'], falta: [{ k: 'todo', t: 'Informe completo.' }] }; }
  }
  /* De una en una, para que el móvil no se quede parado */
  function recalcula(todas) {
    return listo.then(arranca).then(x => {
      if (!x) return;
      const L = mias().filter(a => todas || !F[a.id] || F[a.id].s !== sello(a)), yo = haciendo = {}; let n = 0;
      return new Promise(fin => {
        const sigue = () => {
          if (haciendo !== yo) return fin();
          if (n >= L.length) { haciendo = null; if (haciendoH) { haciendoH = false; guardaH(); } const v = new Set(Store.activos().map(a => a.id)); for (const k in F) if (!v.has(k)) delete F[k]; guardaF(); pinta(); if (vista === 'hist') pintaH(); return fin(); }
          calcula(L[n++]); if (n % 4 === 0) pinta(); setTimeout(sigue, 0);
        };
        sigue();
      });
    });
  }

  /* ---- Lo que se ve ---- */
  const TONO = { 'Empresa sólida': 'sol', 'Evitar': 'evi' };
  const pill = f => f && f.veredicto ? `<span class="an-v ${TONO[f.veredicto] || ''}">${esc(f.veredicto)}</span>` : '';
  const de100 = x => typeof x !== 'number' ? '–' : x < .005 ? '<1' : Math.round(x * 100);
  const nota = f => { const v = f.conjunta ?? f.nota; return typeof v === 'number' ? Math.round(v) : null; };
  /* La tabla de cuatro números (tabla.js): solidez, palanca, probabilidad y total */
  const TB = { todas: Tabla.nuevo() };
  const filaT = a => { const f = F[a.id] || {}; return { id: a.id, nombre: U.nombreDe(a), ver: f.veredicto || '', sub: f.veredicto || (f.estado || ['Sin calcular'])[0], S: typeof f.S === 'number' ? f.S : null, A: f.A || [], leido: f.leido4 || null, PAL: f.PAL || [], total: typeof f.total === 'number' ? f.total : null, mueve: f.mueve || 0, tope: !!f.tope }; };
  const pieT = r => { const f = F[r.id] || {}; return `${typeof f.solida === 'number' ? `<p>De cada 100 como esta, ${de100(f.solida)} siguen sólidas 3 años, ${de100(f.mitad)} caen a la mitad en un año y ${de100(f.diluye)} emiten muchas acciones.</p>` : ''}<div class="toolbar" style="margin-top:10px">${f.cierre ? `<button class="btn mini" data-an-abre="${r.id}">Ver análisis</button>` : ''}</div>`; };
  const pintaT = (k, st) => { const a = k === 'todas' ? null : Store.activo(k); return a ? Tabla.html([filaT(a)], Object.assign({}, st, { f: {} }), { pie: pieT }).replace(/<div class="pt-f">[\s\S]*?<\/div>/, '').replace(/<p class="pt-p"[\s\S]*?<\/p>/, '') : Tabla.html(mias().map(filaT), st, { pie: pieT }); };
  const tablaDe = k => `<div class="pt-w" data-an-t="${k}">${pintaT(k, TB[k] = TB[k] || Tabla.nuevo())}</div>`;
  const est = f => f && f.estado ? `<span class="an-e ${f.estado[1]}">${esc(f.estado[0])}</span>` : '';
  const visto = f => !f || !f.cierre ? '' : `Cuentas a ${U.fecha(f.cierre)} · ${f.precio_fecha ? 'precio del ' + U.fecha(f.precio_fecha) : 'sin precio'}`;
  function fila(a) {
    const f = F[a.id], L = (f && f.falta) || [];
    return `<div class="an-f"><div class="an-q"><button class="an-n" data-an-abre="${a.id}">${esc(U.nombreDe(a))}</button><small>${esc(a.ticker)} · ${a.estado === 'cartera' ? 'cartera' : 'vigilancia'}</small></div>
      <div class="an-d">${est(f)}<small>${esc(visto(f))}</small></div>
      ${L.length ? `<details class="an-l"><summary>${L.length === 1 ? 'Falta 1 cosa' : `Faltan ${L.length} cosas`}</summary><ul>${L.map(x => `<li>${esc(x.t)}</li>`).join('')}</ul></details>` : ''}
      <div class="an-b">${L.length ? `<button class="btn mini" data-an-pide="${a.id}">Pedir datos</button>` : ''}</div></div>`;
  }
  const esEmp = a => a.tipo === 'accion' || a.tipo === 'reit';
  function pinta() {
    const c = $('#an-mias'); if (!c || !$('[data-panel="analizador"]').classList.contains('on')) return;
    const L = mias(), ord = a => (a.estado === 'cartera' ? 0 : 1), fs = L.map(a => F[a.id]).filter(Boolean), cu = k => fs.filter(f => f.estado && f.estado[0] === k).length, faltan = L.filter(a => { const f = F[a.id]; return !f || urge(f); }).length;
    const otras = claves().filter(k => !Store.activos().some(a => claveTk(a.ticker) === k));
    c.innerHTML = `${L.length ? `<div class="card"><div class="card-h"><h3>Solidez, palanca, probabilidad y total</h3><button class="btn mini" data-an-sit="1">Situaciones y sectores</button></div><div class="card-b">${tablaDe('todas')}</div></div>` : ''}
      <div class="card"><div class="card-b">
        <p class="soft" style="margin-bottom:12px;max-width:68ch">El analizador compara cada empresa con miles de casos del pasado. Si sale «Evitar», el semáforo te avisa. Las cifras que cargues también pueden encender otras reglas tuyas, como la de la deuda.</p>
        <div class="toolbar"><button class="btn pri" id="an-pedir">Pedir datos a Claude${faltan ? ` (${faltan})` : ''}</button><button class="btn" id="an-cargar">Cargar la respuesta</button><button class="btn" id="an-pegar">Pegarla</button></div>
        ${fallo ? `<p class="aviso" style="margin:12px 0 0">${esc(fallo)}</p>` : !api ? '<p class="small mut" style="margin-top:12px" role="status">Abriendo el analizador…</p>' : ''}
        ${L.length ? `<p class="small mut" style="margin-top:12px">${L.length} ${L.length === 1 ? 'empresa' : 'empresas'}${cu('Sin informe') ? ` · ${cu('Sin informe')} sin informe` : ''}${cu('Solo cuentas') ? ` · ${cu('Solo cuentas')} solo con cuentas` : ''}${cu('Cuentas nuevas') ? ` · ${cu('Cuentas nuevas')} con cuentas nuevas` : ''}${nube.error ? ` · Drive: ${esc(nube.error)}` : ''}</p>` : ''}${baseVieja() ? `<p class="aviso" style="margin:12px 0 0">Las cuentas de la base de EE. UU. son del ${U.fecha(api.fechaBase())}. Pide en el chat: «Actualiza la base del analizador».</p>` : ''}</div></div>
      ${foto()}
      ${L.length ? `<div class="card an-t"><div class="card-h"><h3>Datos de cada empresa</h3></div>${[...L].sort((a, b) => ord(a) - ord(b) || U.nombreDe(a).localeCompare(U.nombreDe(b))).map(fila).join('')}</div>` : '<div class="vacio"><b>No tienes empresas todavía</b>Añádelas en Cartera o en vigilancia. Los fondos, ETF y criptomonedas no se analizan aquí.</div>'}
      ${otras.length ? `<div class="card"><div class="card-h"><h3>Analizadas que no están en tu consola</h3></div><div class="card-b">${otras.map(k => { const e = (M.get('inf.v-' + k) || {}).empresa || {}; return `<div class="kv"><span><button class="an-n" data-an-clave="${esc(k)}">${esc(e.nombre || k)}</button></span><span class="toolbar"><button class="btn mini" data-an-vigila="${esc(k)}">Añadir a vigilancia</button><button class="btn mini" data-an-borra="${esc(k)}" aria-label="Borrar el informe de ${esc(e.nombre || k)}">×</button></span></div>`; }).join('')}</div></div>` : ''}`;
    $('#an-pedir').onclick = () => Pedir.abrir(); $('#an-cargar').onclick = cargar; $('#an-pegar').onclick = pegar;
  }
  const URGE = ['todo', 'precio', 'cuentas', 'cifras', 'anos', 'repasa', 'caida', 'vigilar', 'hitos'];
  const urge = f => (f.falta || []).some(x => URGE.includes(x.k));

  function ve(v) {
    vista = v; $('#an-mias').hidden = v !== 'mias'; $('#an-hist').hidden = v !== 'hist'; $('#an-hueco').hidden = v !== 'dentro';
    document.body.classList.toggle('an-dentro', v === 'dentro' && $('[data-panel="analizador"]').classList.contains('on'));
    $$('#an-sub button').forEach(b => { b.classList.toggle('on', b.dataset.anVe === v); b.setAttribute('aria-pressed', b.dataset.anVe === v); }); mide(); if (v === 'mias') pinta(); if (v === 'hist') pintaH();
  }
  function mide() { const m = $('#an-hueco'); if (!m || m.hidden) return; window.scrollTo(0, 0); const t = Math.max(0, m.getBoundingClientRect().top); m.style.height = Math.max(420, window.innerHeight - t) + 'px'; }
  function entra() { arranca().then(x => { if (x) recalcula(); }); ve(vista); setTimeout(mide, 320); }
  function sale() { document.body.classList.remove('an-dentro'); }
  function aPestana() { const t = $('[data-tab="analizador"]'); if (!t.classList.contains('on')) t.click(); }
  function abre(id) {
    const a = Store.activo(id); if (!a) return; if ($('#ov').classList.contains('open')) Modal.cerrar(); aPestana();
    listo.then(arranca).then(x => { if (!x) return; const i = informeDe(a); if (!i) { ve('mias'); U.toast('Todavía no hay informe de esta empresa. Pídelo primero.', 'err'); return Pedir.abrir({ ids: [id], tam: 'normal' }); } ve('dentro'); x.abre(i); });
  }

  /* Tarjeta para la ficha de cada empresa */
  function tarjeta(a) {
    if (a.tipo !== 'accion' && a.tipo !== 'reit') return ''; const f = F[a.id], n = f && nota(f);
    return `<div class="card"><div class="card-h"><h3>Analizador</h3><div class="sub">${f && f.cierre ? esc(visto(f)) : 'Compara la empresa con miles de casos del pasado'}</div></div><div class="card-b">
      ${f && f.veredicto ? `<div class="an-r" style="margin-bottom:8px">${pill(f)}${est(f)}</div>${n !== null && n !== undefined ? tablaDe(a.id) : ''}${typeof f.solida === 'number' ? `<p class="small soft">De cada 100 como esta, ${de100(f.solida)} siguen sólidas 3 años, ${de100(f.mitad)} caen a la mitad en un año y ${de100(f.diluye)} emiten muchas acciones.</p>` : ''}` : `<p class="small soft">${f ? 'Todavía no hay informe.' : 'Abre la pestaña «Analizador» una vez para calcularlo.'}</p>`}
      <div class="toolbar" style="margin-top:10px">${f && f.cierre ? `<button class="btn mini" data-an-abre="${a.id}">Ver análisis</button>` : ''}<button class="btn mini" data-an-pide="${a.id}">Pedir datos a Claude</button></div></div></div>`;
  }

  /* ---- Piezas para la petición (pedir.js) ---- */
  const prepara = () => listo.then(arranca);
  const falta = a => api ? api.falta(informeDe(a), precioSolo(a)) : (F[a.id] || {}).falta || [];
  const sinInforme = a => !informe(claveTk(a.ticker));
  function pieza(a, inf, tam) {
    if (inf) { const e = inf.empresa || {}; return { consola: e.consola || e.siglas || e.nombre, nombre: e.nombre, inf, L: api.falta(inf, false, tam), notas: [] }; }
    const i = informeDe(a); return { consola: a.ticker, nombre: a.nombre, isin: a.isin, codigo: codigo(a), pais: a.pais, inf: i, L: api.falta(i, precioSolo(a), tam), notas: [] };
  }

  /* ---- Historial: cada resultado con su fecha y el precio de ese día ---- */
  const VER3 = ['Empresa sólida', 'Normal', 'Evitar'];
  const histo = () => M.get('hist') || {};
  function registra(a, f) {
    if (!f || !VER3.includes(f.veredicto) || typeof f.precio !== 'number' || !f.precio_fecha) return false;
    const H = histo(), k = claveTk(a.ticker), L = H[k] = H[k] || [], u = L[L.length - 1], hoy = U.hoy(), x = { f: hoy, v: f.veredicto, n: nota(f), s: f.solida, m: f.mitad, d: f.diluye, p: f.precio, c: f.cierre, mo: f.moneda, b: f.base ? 1 : 0, ver: f.version, t: f.total };
    if (u && u.v === x.v && u.c === x.c && !!u.b === !!x.b && U.dias(u.f, hoy) < 30) return false;
    if (u && u.f === hoy) L[L.length - 1] = x; else L.push(x); M.set('hist', H); return true;
  }
  const guardaH = () => { escribe(s => s.put(copia(histo()), 'hist')); avisaNube(); };
  /* Precio de una empresa cerca de una fecha: de tu histórico o de los resultados guardados */
  function precioEn(a, fecha, margen) {
    const P = [...(a ? (a.serie || []).filter(t => U.n(t.precio) > 0).map(t => [t.fecha, U.n(t.precio)]) : []), ...(histo()[a ? claveTk(a.ticker) : ''] || []).map(x => [x.f, x.p])];
    const z = P.map(p => [Math.abs(U.dias(p[0], fecha)), p[1]]).sort((x, y) => x[0] - y[0])[0]; return z && z[0] <= margen ? z[1] : null;
  }
  const sumaDias = (f, n) => new Date(Date.parse(f) + n * 864e5).toISOString().slice(0, 10);
  function pintaH() {
    const c = $('#an-hist'); if (!c) return; const H = histo(), hoy = U.hoy(), E = [], NM = {}; let primera = hoy;
    for (const k in H) { const a = Store.activos().find(x => claveTk(x.ticker) === k), nom = a ? U.nombreDe(a) : ((M.get('inf.v-' + k) || {}).empresa || {}).nombre || k; NM[k] = nom; const pv = a && U.n(a.cotizacion.precio) > 0 ? U.n(a.cotizacion.precio) : null; H[k].forEach(x => { if (x.f < primera) primera = x.f; const d = U.dias(x.f, hoy), p1 = d >= 365 ? precioEn(a, sumaDias(x.f, 365), 25) : null; E.push({ k, x, d, cam: pv && x.p ? pv / x.p - 1 : null, a1: p1 && x.p ? p1 / x.p - 1 : null }); }); }
    /* De cada empresa y veredicto cuenta el primero de cada año: si no, una que se guarda cada mes pesaría doce veces */
    const ya = new Set(), An = E.filter(e => e.a1 !== null).sort((p, q) => p.x.f < q.x.f ? -1 : 1).filter(e => { const z = e.k + e.x.v + e.x.f.slice(0, 4); if (ya.has(z)) return false; ya.add(z); return true; });
    const med = v => { const s = v.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; }, pc = x => x === null ? '–' : `${x > 0 ? '+' : ''}${U.num(x * 100, 0)} %`;
    const fila = v => { const L = An.filter(e => e.x.v === v), m = L.length ? L.reduce((q, e) => q + (e.x.m || 0), 0) : 0; return `<tr><td><span class="an-v ${TONO[v] || ''}">${v}</span></td><td class="r num">${L.length}</td><td class="r num">${L.length ? U.num(m, 1) : '–'}</td><td class="r num">${L.length ? L.filter(e => e.a1 <= -.5).length : '–'}</td><td class="r num">${pc(med(L.map(e => e.a1)))}</td></tr>`; };
    c.innerHTML = `<div class="card"><div class="card-h"><h3>¿Acierta con tus empresas?</h3></div><div class="card-b">
        <p class="soft" style="max-width:68ch;margin-bottom:10px">La consola guarda cada resultado con el precio de ese día: cuando cambia algo y, si no, una vez al mes. Al cumplir un año se compara con lo que pasó. El estudio solo se probó con empresas de EE. UU., así que esta es la única prueba con las europeas.</p>
        ${An.length ? `<div class="tbl-wrap an-ac"><table><thead><tr><th>Veredicto</th><th class="r">Casos</th><th class="r">Caídas esperadas</th><th class="r">Caídas reales</th><th class="r">Cambio</th></tr></thead><tbody>${VER3.map(fila).join('')}</tbody></table></div><p class="small mut" style="margin-top:8px">«Caídas»: las que perdieron la mitad o más en un año. «Cambio»: el de la empresa de en medio de cada grupo.</p>${An.length < 20 ? `<p class="small mut" style="margin-top:4px">Son pocas todavía (${An.length}). Con menos de 20 no demuestra nada.</p>` : ''}` : `<p class="aviso" style="margin:0">Aún no hay ninguno con un año.${E.length ? ` El primero lo cumple el ${U.fecha(sumaDias(primera, 365))}.` : ' Se empieza a guardar en cuanto una empresa tenga resultado y precio.'}</p>`}</div></div>
      ${Object.keys(H).length ? `<div class="card"><div class="card-h"><h3>Resultados guardados</h3><div class="sub">El cambio de precio es hasta hoy, sin dividendos ni divisiones de acciones</div></div><div class="card-b tight">${Object.keys(H).sort((p, q) => NM[p].localeCompare(NM[q])).map(k => { const L = E.filter(e => e.k === k).reverse(); return `<details class="an-h"><summary><b>${esc(NM[k])}</b><span class="an-v ${TONO[L[0].x.v] || ''}">${esc(L[0].x.v)}</span><small>${L.length} ${L.length === 1 ? 'resultado' : 'resultados'}</small></summary><div class="tbl-wrap"><table><thead><tr><th>Fecha</th><th>Veredicto</th><th class="r">Nota</th><th class="r">Precio</th><th class="r">Cambio</th><th class="r">Caer a la mitad</th></tr></thead><tbody>${L.map(({ x, cam }) => `<tr><td class="nowrap">${U.fecha(x.f)}</td><td>${esc(x.v)}</td><td class="r num">${x.t ?? x.n ?? '–'}</td><td class="r num">${U.num(x.p)} ${esc(x.mo || '')}</td><td class="r num">${pc(cam)}</td><td class="r num">${de100(x.m)} de 100</td></tr>`).join('')}</tbody></table></div></details>`; }).join('')}</div></div>` : ''}`;
  }

  /* ---- La cartera entera ---- */
  /* Empresas cuyas palancas dependen del mismo hecho: si falla, fallan todas a la vez */
  function grupos(L) { const G = {}; L.forEach(x => ((x.f && x.f.PAL) || []).forEach(p => { if (p.grupo && p.estado !== 'resuelta') { const g = G[p.grupo] = G[p.grupo] || { t: p.titulo, n: new Set(), w: 0 }; if (!g.n.has(x.a.id)) { g.n.add(x.a.id); g.w += x.w; } } })); return Object.values(G).filter(g => g.n.size > 1).map(g => `<li>Dependen del mismo hecho («${esc(g.t)}»): ${[...g.n].map(id => esc(U.nombreDe(Store.activo(id)))).join(', ')}. Son el ${U.num(g.w, 0)} % de la cartera.</li>`).join(''); }
  function foto() {
    let c; try { c = Calc.cartera(); } catch (e) { return ''; } const L = Store.activos().filter(a => a.estado === 'cartera' && Calc.posicion(a.id).abierta).map(a => ({ a, w: c.pesoDe(a.id), f: esEmp(a) ? F[a.id] : null })); if (!L.length) return '';
    const g = { 'Empresa sólida': 0, 'Normal': 0, 'Evitar': 0, 'Sin veredicto': 0, 'Sin analizar': 0, 'Fondos y otros': 0 }; L.forEach(x => { const k = !esEmp(x.a) ? 'Fondos y otros' : !x.f || !x.f.veredicto || x.f.veredicto === 'Faltan datos' ? 'Sin analizar' : x.f.veredicto; g[k] = (g[k] || 0) + x.w; });
    const con = L.filter(x => x.f && typeof x.f.mitad === 'number'), W = con.reduce((s, x) => s + x.w, 0), cl = L.filter(x => x.f && x.f.ciclos), wc = cl.reduce((s, x) => s + x.w, 0), alto = cl.filter(x => x.f.ciclo_alto), em = con.reduce((s, x) => s + x.f.mitad, 0), nt = W ? con.reduce((s, x) => s + (nota(x.f) || 0) * x.w, 0) / W : null;
    const tp = {}; L.filter(x => x.f && x.f.tipo_n).forEach(x => { tp[x.f.tipo_n] = (tp[x.f.tipo_n] || 0) + x.w; }); const top = Object.entries(tp).sort((x, y) => y[1] - x[1])[0], CLS = { 'Empresa sólida': 'c-sol', 'Normal': 'c-nor', 'Evitar': 'c-evi', 'Sin veredicto': 'c-sin', 'Sin analizar': 'c-sin', 'Fondos y otros': 'c-otr' }, V = Object.entries(g).filter(([, w]) => w > .05), ev = L.filter(x => x.f && x.f.veredicto === 'Evitar');
    return `<div class="card"><div class="card-h"><h3>Tu cartera entera</h3><div class="sub">Se calcula aquí, no se envía a ningún sitio</div></div><div class="card-b">
      <div class="an-pila" role="img" aria-label="${V.map(([k, w]) => `${k}: ${U.num(w, 0)} por ciento`).join(', ')}">${V.map(([k, w]) => `<i class="${CLS[k]}" style="width:${w}%"></i>`).join('')}</div>
      <ul class="an-ley">${V.map(([k, w]) => `<li><i class="${CLS[k]}"></i>${k} <b class="num">${U.num(w, 0)} %</b></li>`).join('')}</ul>
      ${con.length ? `<ul class="an-fo">${ev.length ? `<li>En «Evitar»: ${ev.map(x => esc(U.nombreDe(x.a))).join(', ')}.</li>` : ''}${con.length > 1 ? `<li>De tus ${con.length} empresas analizadas, lo esperable es que ${em < .5 ? 'ninguna caiga' : em < 1.5 ? 'una caiga' : `unas ${Math.round(em)} caigan`} a la mitad en un año (${U.num(em, 1)} de media). En un año malo son más, y suelen caer a la vez.</li>` : ''}${nt !== null ? `<li>Solidez media, según lo que pesa cada una: ${Math.round(nt)} de 100.</li>` : ''}${wc > .5 ? `<li>El ${U.num(wc, 0)} % está en sectores de ciclos (años muy buenos y años malos)${alto.length ? `. En su mejor momento y con precio bajo, que suele acabar mal: ${alto.map(x => esc(U.nombreDe(x.a))).join(', ')}` : ''}.</li>` : ''}${grupos(L)}${top && top[1] > 25 ? `<li>El ${U.num(top[1], 0)} % es del mismo tipo: ${esc(top[0].toLowerCase())}.</li>` : ''}</ul>` : ''}</div></div>`;
  }

  /* ---- Fechas para el calendario ---- */
  function fechas() {
    const O = [], hoy = U.hoy(), S = {};
    mias().forEach(a => { const f = F[a.id]; if (!f || f.base) return; (f.vigila || []).forEach(v => { if (v.fecha >= hoy) O.push({ tipo: 'empresa', fecha: v.fecha, titulo: `${U.nombreDe(a)} · ${v.que.length > 60 ? v.que.slice(0, 60).trim() + '…' : v.que}`, detalle: `${a.nombre}\n\n${v.que}`, clave: a.id + '|' + v.que.slice(0, 40) }); });
      /* Las cuentas nuevas, juntas por semanas: un aviso y no diez */
      if (a.estado === 'cartera' && f.proximas && f.proximas >= hoy) { const d = new Date(f.proximas + 'T12:00:00'); d.setDate(d.getDate() + (8 - (d.getDay() || 7)) % 7); const k = d.toISOString().slice(0, 10); (S[k] = S[k] || []).push(U.nombreDe(a)); } });
    Object.entries(S).forEach(([k, L]) => O.push({ tipo: 'datos', fecha: k, titulo: `Pedir datos nuevos: ${L.length > 3 ? L.slice(0, 3).join(', ') + ` y ${L.length - 3} más` : L.join(', ')}`, detalle: `Ya deberían haber salido sus cuentas:\n${L.join('\n')}\n\nAbre la consola, pestaña Analizador, y pulsa «Pedir datos a Claude».`, clave: 'semana|' + k }));
    return O;
  }

  /* ---- Buscar en la base, desde Cribado ---- */
  let hallado = [], verN = 25;
  const sectorDe = t => t === 'Empresa general' ? '' : t.replace(/ \((cíclica|regulada)\)$/, '');
  const FB = () => Object.assign({ min: 300, max: 2000, ver: 'Empresa sólida', nota: 0, tipo: '', sinCiclos: false }, Store.ajustes().buscaBase || {});
  function pintaBusca() {
    const c = $('#cb-base'); if (!c) return; const g = FB(), ab = c.dataset.abierto === '1';
    if (!ab) { c.innerHTML = `<div class="card-h"><h3>Buscar en la base del analizador</h3><div class="sub">Miles de empresas de EE. UU. ya calculadas, por tamaño, veredicto y solidez</div><button class="btn pri" id="bb-abre">Buscar</button></div>`; $('#bb-abre').onclick = () => { c.dataset.abierto = '1'; pintaBusca(); }; return; }
    c.innerHTML = `<div class="card-h"><h3>Buscar en la base del analizador</h3><div class="sub" id="bb-sub">Abriendo…</div><button class="btn" id="bb-cierra">Cerrar</button></div><div class="card-b">
      <div class="form-grid"><div class="field"><label for="bb-min">Vale desde (millones de $)</label><input id="bb-min" inputmode="numeric" value="${g.min || ''}"></div><div class="field"><label for="bb-max">Hasta</label><input id="bb-max" inputmode="numeric" value="${g.max || ''}" placeholder="sin límite"></div>
      <div class="field"><label for="bb-ver">Veredicto</label><select id="bb-ver"><option value="">Cualquiera</option>${VER3.map(v => `<option ${g.ver === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="field"><label for="bb-nota">Solidez mínima</label><input id="bb-nota" inputmode="numeric" value="${g.nota || ''}" placeholder="0"></div>
      <div class="field"><label for="bb-tipo">Tipo de empresa</label><select id="bb-tipo"><option value="">Todos</option></select></div></div>
      <label class="chk" style="margin:10px 0"><input type="checkbox" id="bb-cic" ${g.sinCiclos ? 'checked' : ''}> Quitar los sectores de ciclos</label>
      <p class="small mut" style="max-width:70ch">Es un primer filtro, solo con sus cuentas: sin el precio de hoy ni lectura de noticias. El valor es el último que declaró cada empresa, sin contar las acciones de los dueños, y puede tener meses.</p></div><div class="card-b tight tbl-wrap" id="bb-tabla"></div><div class="card-b" id="bb-pie" style="padding-top:12px"></div>`;
    $('#bb-cierra').onclick = () => { c.dataset.abierto = ''; pintaBusca(); };
    const lee = () => { const q = { min: U.n($('#bb-min').value), max: U.n($('#bb-max').value), ver: $('#bb-ver').value, nota: U.n($('#bb-nota').value), tipo: $('#bb-tipo').value, sinCiclos: $('#bb-cic').checked }; Store.ajustes().buscaBase = q; Store.guardar(); return q; };
    const tabla = () => {
      const tengo = new Set(Store.activos().map(a => a.ticker.toUpperCase())); $('#bb-sub').textContent = `${hallado.length} ${hallado.length === 1 ? 'empresa' : 'empresas'} · base del ${U.fecha(api.fechaBase())}`;
      $('#bb-tabla').innerHTML = hallado.length ? `<table class="bb-t"><thead><tr><th>Empresa</th><th>Veredicto</th><th class="r">Solidez</th><th class="r">Siguen sólidas</th><th class="r">Caen a la mitad</th><th class="r">Valor, M$</th><th class="r">Rent. del capital</th><th class="r">Margen</th><th class="r">Crece al año</th><th class="r">Deuda/EBITDA</th><th>Tipo</th><th></th></tr></thead><tbody>${hallado.slice(0, verN).map(x => `<tr><td><b>${esc(x.nombre)}</b><small class="mut" style="display:block">${esc(x.siglas)}</small></td><td><span class="an-v ${TONO[x.veredicto] || ''}">${esc(x.veredicto)}</span></td><td class="r num pt-w" data-l="Solidez"><em class="bb-s ${Tabla.c100(x.nota)}">${x.nota ?? '–'}</em></td><td class="r num" data-l="Siguen sólidas">${x.solida ?? '–'}</td><td class="r num" data-l="Caen a la mitad">${x.mitad ?? '–'}</td><td class="r num" data-l="Valor, M$">${x.valor ? U.num(x.valor, 0) : '–'}</td>${[[x.roic, ' %', 'Rent. del capital'], [x.margen, ' %', 'Margen'], [x.crece, ' %', 'Crece al año'], [x.deuda, '', 'Deuda/EBITDA']].map(([v, u, l]) => `<td class="r num" data-l="${l}">${v === null || v === undefined ? '–' : U.num(v, 1) + u}</td>`).join('')}<td class="small">${esc(x.tipo)}</td><td>${tengo.has(x.siglas.toUpperCase()) ? '<span class="small mut">Ya la tienes</span>' : `<button class="btn mini" data-bb-mas="${esc(x.siglas)}">Vigilar</button>`}</td></tr>`).join('')}</tbody></table>` : '<div class="vacio"><b>Ninguna cumple todo</b>Amplía el tamaño o baja la solidez.</div>';
      $('#bb-pie').innerHTML = `<div class="toolbar">${hallado.length > verN ? '<button class="btn" id="bb-mas">Ver 25 más</button>' : ''}${hallado.length ? `<button class="btn" id="bb-criba">Pasar ${Math.min(150, hallado.length)} a tus estrategias</button>` : ''}</div>${hallado.length > 150 ? '<p class="small mut" style="margin-top:8px">A las estrategias pasan como mucho las 150 más sólidas, para no llenar la memoria del móvil.</p>' : ''}`;
      if ($('#bb-mas')) $('#bb-mas').onclick = () => { verN += 25; tabla(); };
      if ($('#bb-criba')) $('#bb-criba').onclick = () => { const L = hallado.slice(0, 150), uv = Store.universo(); Store.marcar('Empresas del analizador al cribado'); let n = 0; L.forEach(x => { const e = { ticker: x.siglas, nombre: x.nombre, sector: sectorDe(x.tipo), industria: x.tipo, pais: 'EE. UU.', mercado: x.bolsa, divisa: 'USD', fuente: 'Analizador' }, pon = (k, v) => { if (typeof v === 'number') e[k] = v; }; if (x.valor) e.capitalizacion = x.valor * 1e6; pon('roic', x.roic); pon('margen', x.margen); pon('crecVentas', x.crece); pon('deudaEbitda', x.deuda); const ex = uv.find(y => y.ticker === e.ticker); if (ex) Object.assign(ex, e, { id: ex.id }); else { uv.push(Object.assign({ id: U.uid('em') }, e)); n++; } }); Store.get().universo.actualizado = U.hoy(); Store.save(); U.toast(`${n} empresas nuevas en el cribado`); };
    };
    const busca = () => { hallado = api.busca(lee()); verN = 25; tabla(); };
    prepara().then(x => { if (!$('#bb-tipo')) return; if (!x) { $('#bb-sub').textContent = fallo; return; } $('#bb-tipo').innerHTML = '<option value="">Todos</option>' + x.tipos().map((t, i) => `<option value="${i}" ${String(g.tipo) === String(i) ? 'selected' : ''}>${esc(t)}</option>`).join(''); ['min', 'max', 'nota'].forEach(k => { let t; $('#bb-' + k).oninput = () => { clearTimeout(t); t = setTimeout(busca, 350); }; }); ['ver', 'tipo', 'cic'].forEach(k => { $('#bb-' + k).onchange = busca; }); busca(); });
  }
  function vigila(sig) {
    const x = hallado.find(y => y.siglas === sig); if (!x) return;
    Store.activos().push(Store.normalizar({ activos: [{ ticker: x.siglas, nombre: x.nombre, tipo: 'accion', estado: 'vigilancia', divisa: 'USD', pais: 'EE. UU.', mercado: /nasdaq/i.test(x.bolsa) ? 'Nasdaq' : /nyse/i.test(x.bolsa) ? 'NYSE' : x.bolsa, sector: sectorDe(x.tipo) }] }).activos[0]);
    Store.save(); U.toast(`${x.nombre}: en vigilancia`); const b = $(`[data-bb-mas="${sig}"]`); if (b) b.outerHTML = '<span class="small mut">En vigilancia</span>';
  }

  /* ---- La respuesta ---- */
  const trae = d => !!d && typeof d === 'object' && (d.formato === 'informe-analizador' || Array.isArray(d.analizador));
  /* Devuelve el paquete para la consola, las líneas que se enseñan antes de aceptar y qué hacer al aceptar */
  function recibe(d) {
    return listo.then(arranca).then(x => {
      if (!x) return { d, lineas: [], avisos: [fallo], alAceptar() {} };
      const solo = d.formato === 'informe-analizador', p = solo ? { fecha: d.generado } : Object.assign({}, d), lineas = [], avisos = [], buenos = []; delete p.analizador;
      const traia = ['datos', 'noticias', 'hipotesis', 'estudios', 'activos', 'operaciones', 'fundamentales'].some(k => Array.isArray(p[k]) && p[k].length);
      p.datos = [...(p.datos || [])]; p.fundamentales = [...(p.fundamentales || [])];
      for (const n of (solo ? [d] : d.analizador)) {
        const e = (n || {}).empresa || {}, nom = e.nombre || e.consola || 'Una empresa';
        try {
          const a = dueno(n), k = a ? claveTk(a.ticker) : x.clave({ siglas: e.consola || e.siglas, nombre: e.nombre }), v = informe(k);
          if (n.parcial && !v) { const b = a && informeDe(a); if (!b || b.base) { avisos.push(`${nom}: trae solo cambios y no hay informe anterior. Pide el informe completo.`); continue; } }
          const base = v || (n.parcial && a ? informeDe(a) : null), y = x.normaliza(x.junta(base, Object.assign({ formato: 'informe-analizador' }, n)));
          y.empresa.consola = a ? a.ticker : (e.consola || e.siglas || k); if (!y.empresa.nombre && a) y.empresa.nombre = a.nombre;
          const mal = x.revisa(y); if (mal) { avisos.push(`${nom}: ${mal}`); continue; }
          const antes = a && F[a.id], f = x.ficha(a ? x.conPrecio(y, precioDe(a)) : y, k, a ? precioSolo(a) : false), nt = nota(f), cam = antes && antes.veredicto && antes.veredicto !== f.veredicto;
          lineas.push({ tipo: 'Analizador', activo: a ? U.nombreDe(a) : y.empresa.nombre, clase: base ? 'cambia' : 'nuevo', texto: `${base ? 'Informe puesto al día' : 'Informe nuevo'}: ${cam ? `pasa de «${antes.veredicto}» a «${f.veredicto}»` : `«${f.veredicto}»`}${nt !== null ? `, solidez ${nt} y total ${f.total} de 100` : ''}${(f.PAL || []).length ? `, ${f.PAL.length} ${f.PAL.length === 1 ? 'palanca' : 'palancas'}` : ''}. Cuentas a ${U.fecha(f.cierre)}.${a ? '' : ' No está en tu consola: se queda solo en el analizador.'}` });
          buenos.push({ k, y });
          if (a) {
            const t = x.toma(y, a.divisa), tk = a.ticker;
            if (t.datos && !(a.serie || []).some(s => s.fecha === t.datos.fecha) && !p.datos.some(q => String(q.ticker).toUpperCase() === tk.toUpperCase() && q.fecha === t.datos.fecha)) p.datos.push(Object.assign({ ticker: tk }, t.datos));
            const hay = new Set([...(a.fundamentales || []).map(q => String(q.periodo)), ...p.fundamentales.filter(q => String(q.ticker).toUpperCase() === tk.toUpperCase()).map(q => String(q.periodo))]);
            if ((a.divisa || 'EUR') === (y.empresa.moneda || 'USD')) t.fundamentales.forEach(q => { if (!hay.has(q.periodo)) p.fundamentales.push(Object.assign({ ticker: tk }, q)); });
          }
        } catch (er) { console.error(er); avisos.push(`${nom}: no se entiende su informe.`); }
      }
      return { d: p, lineas, avisos, silencioso: !traia, alAceptar() { buenos.forEach(b => { pon('inf.v-' + b.k, b.y); try { x.pon(b.y); } catch (e) { console.error(e); } }); return recalcula().then(() => { if (buenos.length === 1) { const a = dueno(buenos[0].y); if (a && $('[data-panel="analizador"]').classList.contains('on')) abre(a.id); } }); } };
    });
  }
  /* Uno o varios archivos: si Claude te da uno por empresa, se juntan solos */
  function cargar() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,.txt,application/json,text/plain'; inp.multiple = true; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = () => Promise.all([...inp.files].map(f => f.text())).then(T => { inp.remove(); if (!T.length) return; let d; try { d = T.length === 1 ? suelto(T[0]) : une(T); } catch (e) { U.toast('Ese archivo no se entiende. Tiene que ser el JSON que te da Claude.', 'err'); return; } Datos.cargarTexto(JSON.stringify(d), T.length === 1 ? 'la respuesta' : T.length + ' archivos'); });
    inp.click();
  }
  const suelto = t => { t = String(t || '').trim(); const a = t.indexOf('{'), b = t.lastIndexOf('}'); return JSON.parse(a >= 0 ? t.slice(a, b + 1) : t); };
  function une(T) { const o = { analizador: [] }; T.forEach(t => { let d; try { d = suelto(t); } catch (e) { U.toast('Un archivo no se entiende y se ha saltado', 'err'); return; } if (d.formato === 'informe-analizador') o.analizador.push(d); else for (const k in d) { if (Array.isArray(d[k])) o[k] = (o[k] || []).concat(d[k]); else if (k === 'resumen') o.resumen = [o.resumen, d.resumen].filter(Boolean).join(' '); else if (o[k] === undefined) o[k] = d[k]; } }); return o; }
  function pegar() {
    Modal.abrir({ titulo: 'Pegar la respuesta de Claude', cuerpo: '<label for="ap-pega" class="small soft">Pega aquí el texto entero, desde la primera llave hasta la última.</label><textarea id="ap-pega" style="min-height:220px;margin-top:8px"></textarea>', pie: '<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ap-ya">Leer</button>',
      alAbrir: () => { $('#ap-ya').onclick = () => { const t = $('#ap-pega').value; if (!t.trim()) { U.toast('No has pegado nada', 'err'); return; } let d; try { d = suelto(t); } catch (e) { U.toast('No se entiende. Copia la respuesta entera.', 'err'); return; } Datos.cargarTexto(JSON.stringify(d), 'la respuesta'); }; } });
  }

  /* ---- Copia en Drive: un archivo aparte, gana el informe más nuevo de cada empresa ---- */
  let reloj = 0, subiendo = false;
  function avisaNube() { clearTimeout(reloj); reloj = setTimeout(() => sincroniza(), 6000); }
  const huellaMia = () => JSON.stringify([sellos, borrados, Object.entries(histo()).map(([k, L]) => k + L.length + (L.length ? L[L.length - 1].f : ''))]);
  function sincroniza() {
    if (subiendo || typeof Nube === 'undefined' || !Nube.piezas || !Nube.estado().conectado) return Promise.resolve();
    subiendo = true; const N = Nube.piezas;
    return listo.then(() => Nube.pedirToken(true)).then(si => { if (!si) throw new Error('sin sesión'); return N.asegurarCarpeta(); }).then(carpeta =>
      N.buscar(`name='${ARCHIVO}' and trashed=false`, 'id,md5Checksum,modifiedTime').then(fs => {
        const f = fs[0], arriba = q => N.subir({ v: 1, sellos, borrados, historial: histo(), informes: Object.fromEntries([...M].filter(([k]) => deInforme(k))) }, q, ARCHIVO, carpeta).then(r => { nube.id = r.id; nube.huella = r.md5Checksum || ''; nube.mia = huellaMia(); });
        if (!f) return claves().length || Object.keys(histo()).length ? arriba(null) : null;
        if (f.md5Checksum && f.md5Checksum === nube.huella) return nube.mia === huellaMia() ? null : arriba(f.id);
        return N.descargar(f.id).then(r => {
          const rs = r.sellos || {}, rb = r.borrados || {}; let cambia = false, mio = false;
          /* El historial solo crece: se juntan los dos, un resultado por empresa y día */
          const H = histo(), rh = r.historial || {}; let sumo = false; new Set([...Object.keys(H), ...Object.keys(rh)]).forEach(k => { const m = new Map([...(rh[k] || []), ...(H[k] || [])].map(x => [x.f, x])), L = [...m.values()].sort((x, y) => x.f < y.f ? -1 : 1); if (L.length > (H[k] || []).length) sumo = true; if (L.length > (rh[k] || []).length) mio = true; H[k] = L; }); if (sumo) { M.set('hist', H); escribe(s => s.put(copia(H), 'hist')); }
          new Set([...Object.keys(sellos), ...Object.keys(borrados), ...Object.keys(rs), ...Object.keys(rb)]).forEach(k => {
            const aqui = Math.max(sellos[k] || 0, borrados[k] || 0), alla = Math.max(rs[k] || 0, rb[k] || 0);
            if (alla > aqui) { cambia = true; if ((rs[k] || 0) >= (rb[k] || 0) && (r.informes || {})[k]) pon(k, r.informes[k], rs[k]); else quita(k, rb[k]); } else if (aqui > alla) mio = true;
          });
          nube.huella = f.md5Checksum || ''; nube.mia = huellaMia();
          if (cambia && api) recalcula(); if (mio) return arriba(f.id);
        });
      })).then(() => { nube.error = ''; }).catch(e => { nube.error = /sesión/.test(e.message) ? '' : e.message; }).then(() => { subiendo = false; guardaN(); });
  }

  /* ---- Copia en archivo ---- */
  const paraCopia = () => { const o = {}; [...M].forEach(([k, v]) => { if (deInforme(k)) o[k] = v; }); return Object.keys(o).length || Object.keys(histo()).length ? { sellos, informes: o, historial: histo() } : null; };
  function restaura(c) { if (!c || !c.informes) return; listo.then(() => { Object.entries(c.informes).forEach(([k, v]) => { if (deInforme(k) && !((sellos[k] || 0) > ((c.sellos || {})[k] || 0))) pon(k, v); }); if (c.historial) { const H = histo(); for (const k in c.historial) H[k] = [...new Map([...c.historial[k], ...(H[k] || [])].map(x => [x.f, x])).values()].sort((x, y) => x.f < y.f ? -1 : 1); M.set('hist', H); guardaH(); } F = {}; guardaF(); if (api) recalcula(); }); }

  function init() {
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: Tabla.CSS }));
    pintaBusca();
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-pt-o],[data-pt-f],[data-pt-d],[data-pt-m],[data-pt-a],[data-an-sit]'); if (!b) return; if (b.dataset.anSit) { arranca().then(x => { if (x) { ve('dentro'); x.ve('situaciones'); } }); return; }
      const w = b.closest('[data-an-t]'); if (!w) return; if (b.dataset.ptA) { abre(b.dataset.ptA); return; }
      const k = w.dataset.anT, st = TB[k] = TB[k] || Tabla.nuevo(); if (Tabla.toca(b, st)) { w.innerHTML = pintaT(k, st); Tabla.foco(w, b); }
    });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-an-abre],[data-an-pide],[data-an-ve],[data-an-clave],[data-an-vigila],[data-an-borra],[data-bb-mas]'); if (!b) return; const d = b.dataset;
      if (d.anAbre) abre(d.anAbre); else if (d.anPide) Pedir.abrir({ ids: [d.anPide] }); else if (d.bbMas) vigila(d.bbMas); else if (d.anVe) ve(d.anVe);
      else if (d.anClave) arranca().then(x => { if (x) { ve('dentro'); x.abre(informe(d.anClave)); } });
      else if (d.anVigila) { const e2 = (M.get('inf.v-' + d.anVigila) || {}).empresa || {}; Store.activos().push(Store.normalizar({ activos: [{ ticker: e2.consola || e2.siglas || d.anVigila, nombre: e2.nombre || d.anVigila, tipo: 'accion', estado: 'vigilancia', divisa: e2.moneda || 'USD', isin: e2.isin || '', pais: e2.pais || '', mercado: e2.bolsa || '' }] }).activos[0]); Store.save(); recalcula(); U.toast('Añadida a vigilancia'); }
      else if (d.anBorra) Modal.confirmar('Borrar el informe', 'Se borra el informe del analizador, aquí y en tus otros aparatos.', () => { quita('inf.v-' + d.anBorra); if (api) api.saca('v-' + d.anBorra); pinta(); }, 'Borrar');
    });
    window.addEventListener('resize', () => { clearTimeout(init.t); init.t = setTimeout(mide, 120); });
    new MutationObserver(() => { if (api) try { api.tema(puente.tema()); } catch (e) {} }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    $$('.tab').forEach(t => t.addEventListener('click', () => t.dataset.tab === 'analizador' ? entra() : sale()));
    /* Al rato de abrir, si algo ha cambiado (un precio, una empresa nueva), se recalcula por detrás: así el semáforo,
       el historial y el calendario están al día aunque no entres en esta pestaña */
    setTimeout(() => listo.then(() => { if (!api && !haciendo && mias().some(a => !F[a.id] || F[a.id].s !== sello(a))) recalcula().then(() => { const p = $('[data-panel="semaforo"]'); if (p && p.classList.contains('on') && !$('#ov').classList.contains('open')) Vistas.refrescar(); }); }), 5000);
  }
  /* La base de EE. UU. se queda vieja a los pocos meses */
  const baseVieja = () => api && U.dias(api.fechaBase(), U.hoy()) > 120;
  /* Tras un cambio en la consola (un precio, una empresa nueva), se repasan las fichas si la pestaña está abierta */
  function refresca() { const p = $('[data-panel="analizador"]'); if (p && p.classList.contains('on')) { pinta(); if (api && !haciendo) recalcula(); } }

  return { init, abre, tarjeta, trae, recibe, cargar, pegar, sincroniza, paraCopia, restaura, refresca, fechas, pintaBusca, prepara, pieza, falta, sinInforme, informeDe, dueno, codigo, fallo: () => fallo, api: () => api, ficha: a => F[a.id] };
})();
