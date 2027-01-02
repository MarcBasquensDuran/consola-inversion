/* ═══════════════════════════════════════════════════════════════
   PEDIR DATOS A CLAUDE

   Un solo sitio para pedirlo todo. Sustituye a los tres encargos que
   había (estudio, seguimiento y analizador). El programa no puede
   llamar a nadie: escribe la petición exacta, con lo que le falta a
   cada empresa y con TUS hipótesis, y la respuesta se carga entera de
   una vez: analizador, indicadores, cifras, hipótesis, novedades y
   estudios.
   ═══════════════════════════════════════════════════════════════ */
const Pedir = (() => {
  const U = Util, esc = Util.esc, A = () => (typeof Analizador !== 'undefined' ? Analizador : null);
  const TAMANOS = [
    ['rapido', 'Rápido', 'Precio, cuentas nuevas y novedades.'],
    ['normal', 'Normal', 'Todo lo que falta, tus hipótesis y las novedades.'],
    ['fondo', 'A fondo', 'Lo anterior, más un estudio escrito y volver a leer todos los temas.']
  ];
  const QUIENES = [
    ['faltan', 'Lo que necesita datos'], ['cartera', 'Mi cartera'], ['todas', 'Cartera y vigilancia'],
    ['semaforo', 'Lo que el semáforo marca'], ['vencidas', 'Lo que tiene la revisión vencida'], ['manual', 'Elijo yo']
  ];
  /* Cuánto cabe en una respuesta: a fondo, menos empresas por tanda */
  const CABE = { rapido: 12, normal: 4, fondo: 3 };
  const URGE = ['todo', 'precio', 'cuentas', 'cifras', 'anos', 'repasa', 'caida', 'vigilar'];
  const RAPIDO = ['precio', 'cuentas', 'cifras', 'repasa', 'caida', 'vigilar', 'hitos'];
  const esEmpresa = a => a.tipo === 'accion' || a.tipo === 'reit';
  const lista = () => Store.activos().filter(a => a.estado === 'cartera' || a.estado === 'vigilancia');
  const guardado = () => Object.assign({ tam: 'normal', quien: 'faltan', extra: '' }, Store.ajustes().peticion || {});
  const viejo = a => { const c = a.cotizacion || {}; return !c.fecha || U.dias(c.fecha, U.hoy()) > 30; };

  function elegidas(q) {
    const hoy = U.hoy(), c = Calc.cartera();
    return new Set(lista().filter(a => {
      if (q === 'cartera') return a.estado === 'cartera';
      if (q === 'todas') return true;
      if (q === 'semaforo') return Motor.evaluar(a, c).accion !== 'mantener';
      if (q === 'vencidas') { const p = a.seguimiento && a.seguimiento.proximaRevision; return p && p <= hoy; }
      if (q === 'faltan') return esEmpresa(a) ? A().falta(a).some(x => URGE.includes(x.k)) : a.estado === 'cartera' && viejo(a);
      return false;
    }).map(a => a.id));
  }

  /* Lo que sé de cada una y quiero que se compruebe */
  function notas(a, tam) {
    const N = [], t = a.tesis || {}, n = Store.noticias().filter(x => x.activoId === a.id).map(x => x.fecha).sort().pop(), h = (t.hipotesis || []).filter(x => x.estado !== 'rota');
    if (Privacidad.nivel() !== 'empresa') N.push('Situación: ' + Privacidad.situacion(a));
    if (h.length && tam !== 'rapido') {
      N.push('Hipótesis mías que quiero que compruebes, en «hipotesis»:');
      h.forEach((x, i) => N.push(`  ${i + 1}. [${ESTADOS_HIPO[x.estado]}] ${x.texto} · Se mide con: ${x.metrica || 'sin anotar'} · Espero: ${x.esperado || 'sin anotar'} · Plazo: ${x.plazo ? U.fecha(x.plazo) : 'sin plazo'}${x.evidencia ? ` · Lo último que sé: ${x.evidencia}` : ''}`));
    }
    if (tam === 'fondo') {
      if ((t.riesgos || []).length) N.push('Riesgos que vigilo: ' + t.riesgos.map(r => r.texto).join(' '));
      if (t.premortem) N.push('Lo que escribí que podría salir mal: ' + t.premortem);
      const e = (a.estudios || [])[0]; N.push(e ? `Un estudio escrito, en «estudios». El último es del ${U.fecha(e.fecha)}: «${e.titular}».` : 'Un estudio escrito, en «estudios». Es el primero que pido.');
    }
    N.push(`Novedades que afecten al negocio desde el ${U.fecha(n || new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10))}, en «noticias».`);
    return N;
  }

  /* Fondos, ETF, cripto y bonos: solo una toma de indicadores */
  const CAMPOS_DE = { etf: ['precio', 'ter', 'divYield', 'per', 'max52', 'min52'], fondo: ['precio', 'ter', 'max52', 'min52'], cripto: ['precio', 'capitalizacion', 'max52', 'min52'], bono: ['precio'] };
  function otros(L) {
    return L.map(a => { const c = a.cotizacion || {}, cod = A().codigo(a); return `── [${a.ticker}] ${a.nombre || ''} · ${TIPOS[a.tipo]}${a.isin ? ' · ISIN ' + a.isin : ''}${cod ? ' · ' + cod : ''}\n   En «datos»: ${(CAMPOS_DE[a.tipo] || ['precio']).join(', ')}, en ${a.divisa || 'EUR'}.${c.fecha ? ` Lo último que tengo es del ${U.fecha(c.fecha)}.` : ''}${Privacidad.nivel() !== 'empresa' ? '\n   Situación: ' + Privacidad.situacion(a) : ''}`; }).join('\n\n');
  }

  function esquema(tam, hayOtros, empresas) {
    const L = [];
    const usados = METRICAS.filter(m => hayOtros.some(a => (CAMPOS_DE[a.tipo] || ['precio']).includes(m.k)));
    if (hayOtros.length) L.push(`"datos":[{"ticker":"la clave entre corchetes","fecha":"AAAA-MM-DD","fuente":"de dónde sale",${usados.map(m => `"${m.k}":0`).join(',')}}]`);
    if (tam !== 'rapido' && empresas) L.push('"hipotesis":[{"ticker":"la clave","texto":"las primeras palabras de mi hipótesis, para identificarla","evidencia":"El dato nuevo, con su cifra y su fecha","estadoSugerido":"cumpliendo | vigilar | rota | pendiente","fecha":"AAAA-MM-DD"}]');
    if (empresas) L.push('"noticias":[{"ticker":"la clave","fecha":"AAAA-MM-DD","titular":"","resumen":"El hecho, sin adjetivos","fuente":"","url":"","impacto":"alto | medio | bajo","tipo":"resultados | regulatorio | operativo | mercado | otro","efecto":"refuerza | debilita | incierto"}]');
    if (tam === 'fondo' && empresas) L.push('"estudios":[{"ticker":"la clave","fecha":"AAAA-MM-DD","titular":"Lo más importante en una frase","veredicto":"mantener | revisar | reducir | vender","resumen":"Tres o cuatro frases","secciones":[{"titulo":"Qué ha pasado desde el último estudio","texto":""},{"titulo":"Las cifras","texto":""},{"titulo":"Expectativas de la empresa","texto":""},{"titulo":"Dirección, accionistas y consejo","texto":""},{"titulo":"Sector, competencia y regulación","texto":""},{"titulo":"Qué le pasa a cada hipótesis","texto":""},{"titulo":"Qué vigilar hasta el próximo","texto":""}],"fuentes":[{"titulo":"","url":"https://...","fecha":"AAAA-MM-DD"}]}]');
    const b = Store.get().benchmark || {}; if (tam !== 'rapido' && b.nombre) L.push(`"benchmark":[{"nombre":"${b.nombre}","fecha":"AAAA-MM-DD","valor":0}]`);
    return L.map(x => ',\n' + x).join('');
  }

  function tandas(L, tam) {
    const T = [[]]; let s = 0;
    L.forEach(x => { const p = !esEmpresa(x.a) ? .1 : x.p.L.some(y => y.k === 'todo') ? 1 : tam === 'fondo' ? .8 : tam === 'rapido' ? 1 : .34; if (s + p > CABE[tam] + .01 && T[T.length - 1].length) { T.push([]); s = 0; } T[T.length - 1].push(x); s += p; });
    return T;
  }

  function texto(tanda, tam, extra) {
    const api = A().api(), E = tanda.filter(x => esEmpresa(x.a)), O = tanda.filter(x => !esEmpresa(x.a)).map(x => x.a), aj = Store.ajustes();
    const reglas = [];
    if (tam !== 'rapido' && E.some(x => x.p.notas.some(n => n.startsWith('Hipótesis')))) reglas.push('De cada hipótesis dime si hay evidencia nueva, cuál es, y si sigue cumpliéndose, hay que vigilarla o está rota. Es una sugerencia: la decido yo.');
    if (tam === 'fondo') reglas.push('El titular del estudio dice lo más importante en una frase, porque es lo único que veré sin abrirlo. Separa siempre el hecho de tu interpretación.');
    if (O.length) reglas.push('Los datos de fondos, ETF y criptomonedas, siempre de la misma fuente: ' + (aj.fuentes || 'la ficha del emisor').replace(/\s*\n\s*/g, ' '));
    if (tam !== 'rapido' && (Store.get().benchmark || {}).nombre) reglas.push(`Añade en «benchmark» el valor de hoy de ${Store.get().benchmark.nombre}.`);
    if (extra) reglas.push('Además: ' + extra);
    return api.pide(E.map(x => x.p), { extra: esquema(tam, O, E.length), reglas, priv: Privacidad.nivel() === 'empresa' ? '' : Privacidad.aviso(),
      otros: O.length ? (O.length === 1 ? 'un fondo, ETF u otro activo' : O.length + ' fondos, ETF u otros activos') : '', mas: O.length ? '═══ FONDOS, ETF Y OTROS ═══\n\n' + otros(O) : '' }).texto;
  }

  function abrir(op) {
    op = op || {}; const g = guardado(), todas = lista(); let suelta = null, sel = null;
    if (op.inf) { const d = A().dueno(op.inf); if (d) op.ids = [d.id]; else suelta = op.inf; }
    if (!todas.length && !suelta) { U.toast('Añade antes algún activo', 'err'); return; }
    Modal.abrir({
      titulo: 'Pedir datos a Claude', ancho: true,
      cuerpo: `<ol class="an-pasos"><li>Copia la petición y pégala en un chat de Claude.</li><li>Descarga el archivo que te dé.</li><li>Vuelve y pulsa «Cargar la respuesta».</li></ol>
        ${suelta ? '' : `<div class="pd-tam" role="group" aria-label="Cuánto quieres pedir">${TAMANOS.map(([k, n, d]) => `<button data-pd-tam="${k}" aria-pressed="false"><b>${n}</b><span>${d}</span></button>`).join('')}</div>
        <div class="field" style="margin-top:12px"><label for="ap-quien">Para quién</label><select id="ap-quien">${QUIENES.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></div>
        <details class="mas-datos" id="ap-det"><summary>Elegir uno a uno <span id="ap-cuenta" class="mut"></span></summary><div class="chips" id="ap-lista" style="margin-top:8px"></div></details>
        <details class="mas-datos"><summary>Más opciones</summary>${Privacidad.selector('ap-priv')}
          <div class="field" style="margin-top:10px"><label for="ap-extra">Algo más que quiera pedir esta vez</label><textarea id="ap-extra" style="min-height:52px" placeholder="Por ejemplo: mira si han publicado el plan estratégico">${esc(op.extra || '')}</textarea></div></details>`}
        <div id="ap-tandas"></div>
        <label for="ap-out" class="bloque-t">La petición</label>
        <textarea id="ap-out" readonly style="min-height:190px;font-family:ui-monospace,Menlo,monospace;font-size:12px">Mirando qué datos faltan…</textarea>
        <p class="small mut" id="ap-nota" style="margin-top:8px"></p>`,
      pie: `<button class="btn" id="ap-dl">Guardar como archivo</button><button class="btn" id="ap-cp">Copiar</button><button class="btn pri" id="ap-ir">Copiar y abrir Claude</button>`,
      alAbrir: () => {
        let T = [[]], n = 0, tam = op.tam || g.tam; const q = s => document.querySelector(s), qq = s => [...document.querySelectorAll(s)];
        const copiaYa = () => { const ta = q('#ap-out'); ta.select(); return navigator.clipboard ? navigator.clipboard.writeText(ta.value).then(() => true, () => document.execCommand('copy')) : Promise.resolve(document.execCommand('copy')); };
        q('#ap-cp').onclick = () => copiaYa().then(() => U.toast('Petición copiada'));
        q('#ap-ir').onclick = () => { const w = window.open('about:blank', '_blank'); copiaYa().then(() => { U.toast('Petición copiada: pégala en el chat'); if (w) { w.opener = null; w.location.href = 'https://claude.ai/new'; } }); };
        q('#ap-dl').onclick = () => U.bajar(`peticion_${U.hoy()}${T.length > 1 ? '_' + (n + 1) : ''}.txt`, q('#ap-out').value, 'text/plain');
        const botones = si => ['#ap-cp', '#ap-ir', '#ap-dl'].forEach(b => q(b).disabled = !si); botones(false);
        const escribe = () => {
          const P = T[n] || [], si = P.length > 0; q('#ap-out').value = si ? texto(P, tam, q('#ap-extra') ? q('#ap-extra').value.trim() : '') : 'Está todo al día: no hay nada que pedir.'; botones(si);
          q('#ap-nota').textContent = !si ? '' : Privacidad.nivel() === 'empresa' ? 'No lleva cantidades, importes ni pesos de tu cartera.' : 'Lleva datos de tus posiciones, porque así lo has elegido en «Más opciones».';
          q('#ap-tandas').innerHTML = T.length > 1 ? `<p class="small soft" style="margin:12px 0 8px">Son demasiados para una sola vez. Mejor en ${T.length} tandas: pide una, carga la respuesta y sigue con la otra.</p><div class="toolbar">${T.map((t, i) => `<button class="btn mini${i === n ? ' pri' : ''}" data-ap-t="${i}" aria-pressed="${i === n}">Tanda ${i + 1} · ${t.length}</button>`).join('')}</div>` : '';
          qq('[data-ap-t]').forEach(b => b.onclick = () => { n = +b.dataset.apT; escribe(); });
        };
        const monta = () => {
          if (suelta) { const p = A().pieza(null, suelta, 'normal'); T = [p.L.length ? [{ a: { tipo: 'accion' }, p }] : []]; return escribe(); }
          qq('[data-pd-tam]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pdTam === tam));
          const L = todas.filter(a => sel.has(a.id)).map(a => { if (!esEmpresa(a)) return { a }; const p = A().pieza(a, null, tam); if (tam === 'rapido') p.L = p.L.filter(x => RAPIDO.includes(x.k)); p.notas = notas(a, tam); return { a, p }; });
          T = tandas(L, tam); n = 0; escribe(); q('#ap-cuenta').textContent = `· ${sel.size} de ${todas.length}`;
          const sin = tam === 'rapido' ? L.filter(x => x.p && A().sinInforme(x.a)).length : 0; if (sin) q('#ap-nota').textContent += ` ${sin === 1 ? 'Una empresa no tiene' : sin + ' empresas no tienen'} informe: para tenerlo, elige «Normal».`;
          q('#ap-lista').innerHTML = todas.map(a => `<label class="chip ${sel.has(a.id) ? 'on' : ''}" style="--col:${a.estado === 'cartera' ? 'var(--g1)' : 'var(--g3)'}"><input type="checkbox" data-ap="${a.id}" ${sel.has(a.id) ? 'checked' : ''} style="width:auto;margin:0"><span>${esc(U.nombreDe(a))}</span><span class="n">${esc(esEmpresa(a) ? ((A().ficha(a) || {}).estado || [''])[0] : TIPOS[a.tipo])}</span></label>`).join('');
          qq('[data-ap]').forEach(i => i.onchange = () => { i.checked ? sel.add(i.dataset.ap) : sel.delete(i.dataset.ap); q('#ap-quien').value = 'manual'; monta(); });
          if (!op.ids) { Store.ajustes().peticion = { tam, quien: q('#ap-quien').value === 'manual' ? 'faltan' : q('#ap-quien').value }; Store.guardar(); }
        };
        A().prepara().then(x => {
          if (!q('#ap-out')) return; if (!x) { q('#ap-out').value = A().fallo(); return; }
          if (suelta) return monta();
          if (op.ids) { sel = new Set(op.ids); q('#ap-quien').value = 'manual'; } else { const w = op.quien || g.quien; q('#ap-quien').value = w; sel = elegidas(w); }
          q('#ap-quien').onchange = () => { const w = q('#ap-quien').value; if (w !== 'manual') sel = elegidas(w); else q('#ap-det').open = true; monta(); };
          qq('[data-pd-tam]').forEach(b => b.onclick = () => { tam = b.dataset.pdTam; monta(); });
          q('#ap-priv').onchange = () => { Privacidad.poner(q('#ap-priv').value); monta(); }; q('#ap-extra').oninput = escribe; monta();
        });
      }
    });
  }
  return { abrir };
})();
