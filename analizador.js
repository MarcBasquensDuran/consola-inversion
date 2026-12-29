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
  const est = f => f && f.estado ? `<span class="an-e ${f.estado[1]}">${esc(f.estado[0])}</span>` : '';
  const visto = f => !f || !f.cierre ? '' : `Cuentas a ${U.fecha(f.cierre)} · ${f.precio_fecha ? 'precio del ' + U.fecha(f.precio_fecha) : 'sin precio'}`;
  function fila(a) {
    const f = F[a.id], n = f && nota(f), L = (f && f.falta) || [];
    return `<div class="an-f"><div class="an-q"><button class="an-n" data-an-abre="${a.id}">${esc(U.nombreDe(a))}</button><small>${esc(a.ticker)} · ${a.estado === 'cartera' ? 'cartera' : 'vigilancia'}</small></div>
      <div class="an-r">${pill(f)}${n !== null && n !== undefined ? `<b class="num an-nota">${n}</b><small>de 100</small>` : ''}</div>
      ${f && typeof f.solida === 'number' ? `<div class="an-p"><span><b class="num">${de100(f.solida)}</b> siguen sólidas</span><span><b class="num">${de100(f.mitad)}</b> caen a la mitad</span><span><b class="num">${de100(f.diluye)}</b> emiten acciones</span></div>` : ''}
      <div class="an-d">${est(f)}<small>${esc(visto(f))}</small></div>
      ${L.length ? `<details class="an-l"><summary>${L.length === 1 ? 'Falta 1 cosa' : `Faltan ${L.length} cosas`}</summary><ul>${L.map(x => `<li>${esc(x.t)}</li>`).join('')}</ul></details>` : ''}
      <div class="an-b">${f && f.cierre ? `<button class="btn mini" data-an-abre="${a.id}">Ver análisis</button>` : ''}${L.length ? `<button class="btn mini" data-an-pide="${a.id}">Pedir datos</button>` : ''}</div></div>`;
  }
  const esEmp = a => a.tipo === 'accion' || a.tipo === 'reit';
  function pinta() {
    const c = $('#an-mias'); if (!c || !$('[data-panel="analizador"]').classList.contains('on')) return;
    const L = mias(), ord = a => (a.estado === 'cartera' ? 0 : 1), fs = L.map(a => F[a.id]).filter(Boolean), cu = k => fs.filter(f => f.estado && f.estado[0] === k).length, faltan = L.filter(a => { const f = F[a.id]; return !f || urge(f); }).length;
    const otras = claves().filter(k => !Store.activos().some(a => claveTk(a.ticker) === k));
    c.innerHTML = `<div class="card"><div class="card-b">
        <p class="soft" style="margin-bottom:12px;max-width:68ch">El analizador compara cada empresa con miles de casos del pasado. Aquí ves el resultado de las tuyas y qué datos les faltan. Si sale «Evitar», el semáforo te avisa. Las cifras que cargues también pueden encender otras reglas tuyas, como la de la deuda.</p>
        <div class="toolbar"><button class="btn pri" id="an-pedir">Pedir datos a Claude${faltan ? ` (${faltan})` : ''}</button><button class="btn" id="an-cargar">Cargar la respuesta</button><button class="btn" id="an-pegar">Pegarla</button></div>
        ${fallo ? `<p class="aviso" style="margin:12px 0 0">${esc(fallo)}</p>` : !api ? '<p class="small mut" style="margin-top:12px" role="status">Abriendo el analizador…</p>' : ''}
        ${L.length ? `<p class="small mut" style="margin-top:12px">${L.length} ${L.length === 1 ? 'empresa' : 'empresas'}${cu('Sin informe') ? ` · ${cu('Sin informe')} sin informe` : ''}${cu('Solo cuentas') ? ` · ${cu('Solo cuentas')} solo con cuentas` : ''}${cu('Cuentas nuevas') ? ` · ${cu('Cuentas nuevas')} con cuentas nuevas` : ''}${nube.error ? ` · Drive: ${esc(nube.error)}` : ''}</p>` : ''}${baseVieja() ? `<p class="aviso" style="margin:12px 0 0">Las cuentas de la base de EE. UU. son del ${U.fecha(api.fechaBase())}. Pide en el chat: «Actualiza la base del analizador».</p>` : ''}</div></div>
      ${foto()}
      ${L.length ? `<div class="card an-t">${[...L].sort((a, b) => ord(a) - ord(b) || U.nombreDe(a).localeCompare(U.nombreDe(b))).map(fila).join('')}</div>` : '<div class="vacio"><b>No tienes empresas todavía</b>Añádelas en Cartera o en vigilancia. Los fondos, ETF y criptomonedas no se analizan aquí.</div>'}
      ${otras.length ? `<div class="card"><div class="card-h"><h3>Analizadas que no están en tu consola</h3></div><div class="card-b">${otras.map(k => { const e = (M.get('inf.v-' + k) || {}).empresa || {}; return `<div class="kv"><span><button class="an-n" data-an-clave="${esc(k)}">${esc(e.nombre || k)}</button></span><span class="toolbar"><button class="btn mini" data-an-vigila="${esc(k)}">Añadir a vigilancia</button><button class="btn mini" data-an-borra="${esc(k)}" aria-label="Borrar el informe de ${esc(e.nombre || k)}">×</button></span></div>`; }).join('')}</div></div>` : ''}`;
    $('#an-pedir').onclick = () => Pedir.abrir(); $('#an-cargar').onclick = cargar; $('#an-pegar').onclick = pegar;
  }
  const URGE = ['todo', 'precio', 'cuentas', 'cifras', 'anos', 'repasa', 'caida', 'vigilar'];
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
      ${f && f.veredicto ? `<div class="an-r" style="margin-bottom:8px">${pill(f)}${n !== null && n !== undefined ? `<b class="num an-nota">${n}</b><small>de 100</small>` : ''}${est(f)}</div>${typeof f.solida === 'number' ? `<p class="small soft">De cada 100 como esta, ${de100(f.solida)} siguen sólidas 3 años, ${de100(f.mitad)} caen a la mitad en un año y ${de100(f.diluye)} emiten muchas acciones.</p>` : ''}` : `<p class="small soft">${f ? 'Todavía no hay informe.' : 'Abre la pestaña «Analizador» una vez para calcularlo.'}</p>`}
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
    const H = histo(), k = claveTk(a.ticker), L = H[k] = H[k] || [], u = L[L.length - 1], hoy = U.hoy(), x = { f: hoy, v: f.veredicto, n: nota(f), s: f.solida, m: f.mitad, d: f.diluye, p: f.precio, c: f.cierre, mo: f.moneda, b: f.base ? 1 : 0, ver: f.version };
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
      ${Object.keys(H).length ? `<div class="card"><div class="card-h"><h3>Resultados guardados</h3><div class="sub">El cambio de precio es hasta hoy, sin dividendos ni divisiones de acciones</div></div><div class="card-b tight">${Object.keys(H).sort((p, q) => NM[p].localeCompare(NM[q])).map(k => { const L = E.filter(e => e.k === k).reverse(); return `<details class="an-h"><summary><b>${esc(NM[k])}</b><span class="an-v ${TONO[L[0].x.v] || ''}">${esc(L[0].x.v)}</span><small>${L.length} ${L.length === 1 ? 'resultado' : 'resultados'}</small></summary><div class="tbl-wrap"><table><thead><tr><th>Fecha</th><th>Veredicto</th><th class="r">Nota</th><th class="r">Precio</th><th class="r">Cambio</th><th class="r">Caer a la mitad</th></tr></thead><tbody>${L.map(({ x, cam }) => `<tr><td class="nowrap">${U.fecha(x.f)}</td><td>${esc(x.v)}</td><td class="r num">${x.n ?? '–'}</td><td class="r num">${U.num(x.p)} ${esc(x.mo || '')}</td><td class="r num">${pc(cam)}</td><td class="r num">${de100(x.m)} de 100</td></tr>`).join('')}</tbody></table></div></details>`; }).join('')}</div></div>` : ''}`;
  }

  /* ---- La cartera entera ---- */
  function foto() {
    let c; try { c = Calc.cartera(); } catch (e) { return ''; } const L = Store.activos().filter(a => a.estado === 'cartera' && Calc.posicion(a.id).abierta).map(a => ({ a, w: c.pesoDe(a.id), f: esEmp(a) ? F[a.id] : null })); if (!L.length) return '';
    const g = { 'Empresa sólida': 0, 'Normal': 0, 'Evitar': 0, 'Sin veredicto': 0, 'Sin analizar': 0, 'Fondos y otros': 0 }; L.forEach(x => { const k = !esEmp(x.a) ? 'Fondos y otros' : !x.f || !x.f.veredicto || x.f.veredicto === 'Faltan datos' ? 'Sin analizar' : x.f.veredicto; g[k] = (g[k] || 0) + x.w; });
    const con = L.filter(x => x.f && typeof x.f.mitad === 'number'), W = con.reduce((s, x) => s + x.w, 0), cl = L.filter(x => x.f && x.f.ciclos), wc = cl.reduce((s, x) => s + x.w, 0), alto = cl.filter(x => x.f.ciclo_alto), em = con.reduce((s, x) => s + x.f.mitad, 0), nt = W ? con.reduce((s, x) => s + (nota(x.f) || 0) * x.w, 0) / W : null;
    const tp = {}; L.filter(x => x.f && x.f.tipo_n).forEach(x => { tp[x.f.tipo_n] = (tp[x.f.tipo_n] || 0) + x.w; }); const top = Object.entries(tp).sort((x, y) => y[1] - x[1])[0], CLS = { 'Empresa sólida': 'c-sol', 'Normal': 'c-nor', 'Evitar': 'c-evi', 'Sin veredicto': 'c-sin', 'Sin analizar': 'c-sin', 'Fondos y otros': 'c-otr' }, V = Object.entries(g).filter(([, w]) => w > .05), ev = L.filter(x => x.f && x.f.veredicto === 'Evitar');
    return `<div class="card"><div class="card-h"><h3>Tu cartera entera</h3><div class="sub">Se calcula aquí, no se envía a ningún sitio</div></div><div class="card-b">
      <div class="an-pila" role="img" aria-label="${V.map(([k, w]) => `${k}: ${U.num(w, 0)} por ciento`).join(', ')}">${V.map(([k, w]) => `<i class="${CLS[k]}" style="width:${w}%"></i>`).join('')}</div>
      <ul class="an-ley">${V.map(([k, w]) => `<li><i class="${CLS[k]}"></i>${k} <b class="num">${U.num(w, 0)} %</b></li>`).join('')}</ul>
      ${con.length ? `<ul class="an-fo">${ev.length ? `<li>En «Evitar»: ${ev.map(x => esc(U.nombreDe(x.a))).join(', ')}.</li>` : ''}${con.length > 1 ? `<li>De tus ${con.length} empresas analizadas, lo esperable es que ${em < .5 ? 'ninguna caiga' : em < 1.5 ? 'una caiga' : `unas ${Math.round(em)} caigan`} a la mitad en un año (${U.num(em, 1)} de media). En un año malo son más, y suelen caer a la vez.</li>` : ''}${nt !== null ? `<li>Nota media, según lo que pesa cada una: ${Math.round(nt)} de 100.</li>` : ''}${wc > .5 ? `<li>El ${U.num(wc, 0)} % está en sectores de ciclos (años muy buenos y años malos)${alto.length ? `. En su mejor momento y con precio bajo, que suele acabar mal: ${alto.map(x => esc(U.nombreDe(x.a))).join(', ')}` : ''}.</li>` : ''}${top && top[1] > 25 ? `<li>El ${U.num(top[1], 0)} % es del mismo tipo: ${esc(top[0].toLowerCase())}.</li>` : ''}</ul>` : ''}</div></div>`;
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
    if (!ab) { c.innerHTML = `<div class="card-h"><h3>Buscar en la base del analizador</h3><div class="sub">Miles de empresas de EE. UU. ya calculadas, por tamaño, veredicto y nota</div><button class="btn pri" id="bb-abre">Buscar</button></div>`; $('#bb-abre').onclick = () => { c.dataset.abierto = '1'; pintaBusca(); }; return; }
    c.innerHTML = `<div class="card-h"><h3>Buscar en la base del analizador</h3><div class="sub" id="bb-sub">Abriendo…</div><button class="btn" id="bb-cierra">Cerrar</button></div><div class="card-b">
      <div class="form-grid"><div class="field"><label for="bb-min">Vale desde (millones de $)</label><input id="bb-min" inputmode="numeric" value="${g.min || ''}"></div><div class="field"><label for="bb-max">Hasta</label><input id="bb-max" inputmode="numeric" value="${g.max || ''}" placeholder="sin límite"></div>
      <div class="field"><label for="bb-ver">Veredicto</label><select id="bb-ver"><option value="">Cualquiera</option>${VER3.map(v => `<option ${g.ver === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="field"><label for="bb-nota">Nota mínima</label><input id="bb-nota" inputmode="numeric" value="${g.nota || ''}" placeholder="0"></div>
      <div class="field"><label for="bb-tipo">Tipo de empresa</label><select id="bb-tipo"><option value="">Todos</option></select></div></div>
      <label class="chk" style="margin:10px 0"><input type="checkbox" id="bb-cic" ${g.sinCiclos ? 'checked' : ''}> Quitar los sectores de ciclos</label>
      <p class="small mut" style="max-width:70ch">Es un primer filtro, solo con sus cuentas: sin el precio de hoy ni lectura de noticias. El valor es el último que declaró cada empresa, sin contar las acciones de los dueños, y puede tener meses.</p></div><div class="card-b tight tbl-wrap" id="bb-tabla"></div><div class="card-b" id="bb-pie" style="padding-top:12px"></div>`;
    $('#bb-cierra').onclick = () => { c.dataset.abierto = ''; pintaBusca(); };
    const lee = () => { const q = { min: U.n($('#bb-min').value), max: U.n($('#bb-max').value), ver: $('#bb-ver').value, nota: U.n($('#bb-nota').value), tipo: $('#bb-tipo').value, sinCiclos: $('#bb-cic').checked }; Store.ajustes().buscaBase = q; Store.guardar(); return q; };
    const tabla = () => {
      const tengo = new Set(Store.activos().map(a => a.ticker.toUpperCase())); $('#bb-sub').textContent = `${hallado.length} ${hallado.length === 1 ? 'empresa' : 'empresas'} · base del ${U.fecha(api.fechaBase())}`;
      $('#bb-tabla').innerHTML = hallado.length ? `<table class="bb-t"><thead><tr><th>Empresa</th><th>Veredicto</th><th class="r">Nota</th><th class="r">Siguen sólidas</th><th class="r">Caen a la mitad</th><th class="r">Valor, M$</th><th class="r">Rent. del capital</th><th class="r">Margen</th><th class="r">Crece al año</th><th class="r">Deuda/EBITDA</th><th>Tipo</th><th></th></tr></thead><tbody>${hallado.slice(0, verN).map(x => `<tr><td><b>${esc(x.nombre)}</b><small class="mut" style="display:block">${esc(x.siglas)}</small></td><td><span class="an-v ${TONO[x.veredicto] || ''}">${esc(x.veredicto)}</span></td><td class="r num" data-l="Nota">${x.nota ?? '–'}</td><td class="r num" data-l="Siguen sólidas">${x.solida ?? '–'}</td><td class="r num" data-l="Caen a la mitad">${x.mitad ?? '–'}</td><td class="r num" data-l="Valor, M$">${x.valor ? U.num(x.valor, 0) : '–'}</td>${[[x.roic, ' %', 'Rent. del capital'], [x.margen, ' %', 'Margen'], [x.crece, ' %', 'Crece al año'], [x.deuda, '', 'Deuda/EBITDA']].map(([v, u, l]) => `<td class="r num" data-l="${l}">${v === null || v === undefined ? '–' : U.num(v, 1) + u}</td>`).join('')}<td class="small">${esc(x.tipo)}</td><td>${tengo.has(x.siglas.toUpperCase()) ? '<span class="small mut">Ya la tienes</span>' : `<button class="btn mini" data-bb-mas="${esc(x.siglas)}">Vigilar</button>`}</td></tr>`).join('')}</tbody></table>` : '<div class="vacio"><b>Ninguna cumple todo</b>Amplía el tamaño o baja la nota.</div>';
      $('#bb-pie').innerHTML = `<div class="toolbar">${hallado.length > verN ? '<button class="btn" id="bb-mas">Ver 25 más</button>' : ''}${hallado.length ? `<button class="btn" id="bb-criba">Pasar ${Math.min(150, hallado.length)} a tus estrategias</button>` : ''}</div>${hallado.length > 150 ? '<p class="small mut" style="margin-top:8px">A las estrategias pasan como mucho las 150 de mejor nota, para no llenar la memoria del móvil.</p>' : ''}`;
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
          lineas.push({ tipo: 'Analizador', activo: a ? U.nombreDe(a) : y.empresa.nombre, clase: base ? 'cambia' : 'nuevo', texto: `${base ? 'Informe puesto al día' : 'Informe nuevo'}: ${cam ? `pasa de «${antes.veredicto}» a «${f.veredicto}»` : `«${f.veredicto}»`}${nt !== null ? `, nota ${nt} de 100` : ''}. Cuentas a ${U.fecha(f.cierre)}.${a ? '' : ' No está en tu consola: se queda solo en el analizador.'}` });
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
    pintaBusca();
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
