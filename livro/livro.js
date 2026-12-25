'use strict';
// Livro para folhear. O conteudo esta em #posts; aqui ele e dividido em folhas pelas colunas do CSS.
(() => {
  const $ = (s, e = document) => e.querySelector(s);
  const raiz = document.documentElement, mesa = $('#mesa'), livro = $('#livro');
  const esq = $('.lado.esq'), dir = $('.lado.dir'), viva = $('.viva'), frente = $('.frente'), verso = $('.verso');
  const artigos = [...document.querySelectorAll('#posts article')];
  const LH = 26, VAO = 60;
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

  let duas = true;       // duas paginas lado a lado, ou uma so em telas estreitas
  let medidas = {};
  let moldes = [];       // conteudo de cada post, ja preparado
  let paginas = [];      // { tipo, a, parte }
  let primeira = [];     // primeira pagina de cada post
  let pos = 0;           // abertura atual (duas paginas) ou pagina atual (uma)
  let giro = null;       // virada em andamento
  const prontas = new Map();

  // ---------- preparo do conteudo ----------
  const vazio = n => n.nodeType === 3 ? !n.data.replace(/\u00a0/g, ' ').trim()
    : n.nodeType !== 1 || (!n.matches('img,video,a') && !$('img,video,a', n) && !n.textContent.replace(/\u00a0/g, ' ').trim());

  function aparar(no, lado) {
    let f;
    while ((f = no[lado])) {
      if (vazio(f)) f.remove();
      else { if (f.nodeType === 1 && !f.matches('.foto,.video')) aparar(f, lado); return; }
    }
  }
  // no maximo uma linha em branco entre blocos (o editor do Blogger deixava varias)
  function enxugar(no) {
    let n = 0;
    const visita = e => {
      for (const f of [...e.childNodes]) {
        if (f.nodeType === 3) { if (!vazio(f)) n = 0; }
        else if (f.nodeType !== 1) continue;
        else if (f.matches('.foto,.video')) n = 1;
        else if (f.tagName === 'BR') { if (++n > 2) f.remove(); }
        else if (f.tagName === 'DIV' && vazio(f)) { if (++n > 2) f.remove(); }
        else visita(f);
      }
    };
    visita(no);
  }
  function preparar(artigo, i, compacta) {
    const f = document.createElement('div');
    f.className = 'fluxo';
    f.append(...[...artigo.children].map(c => c.cloneNode(true)));
    const texto = $('.texto', f);
    aparar(texto, 'firstChild'); aparar(texto, 'lastChild'); enxugar(texto);
    const enc = compacta ? .7 : 1, larg = medidas.cw;
    f.querySelectorAll('.foto').forEach((foto, k) => {
      const img = $('img', foto), w = +img.getAttribute('width'), h = +img.getAttribute('height');
      const flutua = foto.matches('.esq,.dir') && larg >= 440;
      if (!flutua) foto.classList.remove('esq', 'dir');
      const cartaz = w >= 600;
      const mw = Math.min(larg - 24, flutua ? 230 : w / h > 1.8 ? 440 : 320) * enc;
      const mh = cartaz ? Math.min(560, medidas.ch - 4 * LH) : (flutua ? 250 : 290) * enc;
      const e = Math.min(mw / w, mh / h, cartaz ? 9 : 1.2);
      const lw = Math.round(w * e), lh = Math.round(h * e);
      img.width = lw; img.height = lh; img.style.boxSizing = 'content-box';
      img.removeAttribute('loading'); img.draggable = false;
      const g = [-3, 2.2, -1.8, 3, -2.4, 1.6][(i + k) % 6];
      foto.style.setProperty('--giro', (cartaz ? g / 3 : g) + 'deg');
      foto.style.height = Math.min(medidas.ch, Math.ceil((lh + 14 + 16) / LH) * LH) + 'px';
      if (flutua) foto.style.width = lw + 24 + 'px';
    });
    f.querySelectorAll('.video').forEach(v => { v.style.height = Math.ceil(Math.min(400, larg) * 9 / 16 / LH) * LH + 'px'; });
    return f;
  }

  // ---------- divisao em paginas ----------
  function medir() {
    const L = mesa.clientWidth, A = mesa.clientHeight;
    duas = L >= 900 && A >= 460;
    let pw, ph, px, pt, linhas;
    if (duas) { pw = 600; px = 44; pt = 44; linhas = 27; ph = pt + linhas * LH + 46; }
    else {
      pw = Math.min(L - 12, 560); px = pw < 420 ? 20 : 36; pt = 22;
      linhas = Math.max(8, Math.floor((A - 12 - pt - 36) / LH)); ph = pt + linhas * LH + 36;
    }
    medidas = { L, A, pw, ph, cw: pw - 2 * px, ch: linhas * LH };
    const v = { '--pw': pw + 'px', '--ph': ph + 'px', '--px': px + 'px', '--pt': pt + 'px', '--cw': medidas.cw + 'px', '--ch': medidas.ch + 'px', '--lados': duas ? 2 : 1 };
    for (const k in v) raiz.style.setProperty(k, v[k]);
    livro.classList.toggle('uma', !duas);
    escalar();
  }
  function escalar() {
    const e = duas ? Math.min((mesa.clientWidth - 32) / 1200, (mesa.clientHeight - 28) / medidas.ph, 1.35) : 1;
    raiz.style.setProperty('--escala', e);
    raiz.style.setProperty('--traco', Math.max(1, 1.4 / e) + 'px');  // a pauta nunca fica mais fina que 1 px na tela
    medidas.escala = e;
  }
  function contar(fluxos) {
    const caixa = document.createElement('div');
    caixa.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden';
    caixa.append(...fluxos);
    document.body.append(caixa);
    const n = fluxos.map(f => Math.max(1, Math.round((f.scrollWidth + VAO) / (medidas.cw + VAO))));
    caixa.remove();
    return n;
  }
  function paginar() {
    medir();
    prontas.clear();
    moldes = artigos.map((a, i) => preparar(a, i, false));
    const n = contar(moldes);
    // quando poupa uma folha: primeiro tira as linhas em branco do titulo e dos marcadores, depois reduz as fotos
    for (const [menor, junto] of [[false, true], [true, false], [true, true]]) {
      const longos = n.flatMap((q, i) => q > 1 ? [i] : []);
      const novos = longos.map(i => { const f = preparar(artigos[i], i, menor); f.classList.toggle('junto', junto); return f; });
      contar(novos).forEach((q, k) => { const i = longos[k]; if (q < n[i]) { n[i] = q; moldes[i] = novos[k]; } });
    }
    paginas = [{ tipo: 'capa' }, { tipo: 'rosto' }];
    primeira = [];
    n.forEach((q, a) => { primeira[a] = paginas.length; for (let parte = 0; parte < q; parte++) paginas.push({ tipo: 'post', a, parte }); });
    if (paginas.length % 2 === 0) paginas.push({ tipo: 'branca' });
    paginas.push({ tipo: 'contracapa' });
    $('#posicao').max = total() - 1;
  }

  const total = () => duas ? paginas.length / 2 + 1 : paginas.length;
  const posDe = p => duas ? Math.ceil(p / 2) : p;
  const ladoEsq = p => { const i = duas ? 2 * p - 1 : -1; return i >= 0 && i < paginas.length ? i : null; };
  const ladoDir = p => { const i = duas ? 2 * p : p; return i < paginas.length ? i : null; };
  const visiveis = p => [ladoEsq(p), ladoDir(p)].filter(i => i !== null);

  function folha(i) {
    if (i === null) return [];
    if (prontas.has(i)) return [prontas.get(i)];
    const p = paginas[i], el = document.createElement('div');
    el.className = 'pagina ' + (duas && i % 2 ? 'par' : 'impar');
    if (p.tipo === 'capa') { el.classList.add('dura'); el.append($('#capa').content.cloneNode(true)); }
    else if (p.tipo === 'contracapa') el.classList.add('dura');
    else {
      el.innerHTML = '<div class="pautas"></div>';
      if (p.tipo === 'rosto') el.append($('#rosto').content.cloneNode(true));
      if (p.tipo === 'post') {
        const janela = document.createElement('div'), f = moldes[p.a].cloneNode(true);
        janela.className = 'janela';
        f.style.transform = `translateX(${-p.parte * (medidas.cw + VAO)}px)`;
        janela.append(f);
        const num = document.createElement('p');
        num.className = 'numero'; num.textContent = `Registro Civil Página ${i - 1}`;
        el.append(janela, num);
      }
    }
    prontas.set(i, el);
    return [el];
  }
  // links que estao em outra parte do mesmo post nao recebem foco nesta folha
  function ajustarFoco(i) {
    const p = paginas[i], el = prontas.get(i);
    if (!el || p.tipo !== 'post' || el.dataset.foco) return;
    el.dataset.foco = 1;
    const j = $('.janela', el).getBoundingClientRect();
    el.querySelectorAll('a,video').forEach(x => {
      const r = x.getBoundingClientRect(), meio = r.left + r.width / 2;
      if (meio < j.left - 2 || meio > j.right + 2) { x.tabIndex = -1; x.setAttribute('aria-hidden', 'true'); }
    });
  }

  // ---------- exibicao ----------
  function desvio(p) {
    const d = !duas ? 0 : p === 0 ? -medidas.pw / 2 : p === total() - 1 ? medidas.pw / 2 : 0;
    raiz.style.setProperty('--desvio', d + 'px');
  }
  function mostrar() {
    viva.hidden = true; frente.replaceChildren(); verso.replaceChildren();
    esq.style.removeProperty('--sombra'); dir.style.removeProperty('--sombra');
    esq.replaceChildren(...folha(ladoEsq(pos)));
    dir.replaceChildren(...folha(ladoDir(pos)));
    desvio(pos);
    const vis = visiveis(pos);
    vis.forEach(ajustarFoco);
    const perto = new Set([pos - 1, pos, pos + 1].filter(p => p >= 0 && p < total()).flatMap(visiveis));
    for (const i of prontas.keys()) if (!perto.has(i)) prontas.delete(i);
    // adianta as fotos vizinhas
    perto.forEach(i => { if (paginas[i].tipo === 'post') moldes[paginas[i].a].querySelectorAll('img').forEach(m => { new Image().src = m.src; }); });
    const posts = [...new Set(vis.map(i => paginas[i]).filter(p => p.tipo === 'post').map(p => p.a))];
    const nomes = posts.map(a => $('h2', artigos[a]).textContent);
    $('#anuncio').textContent = nomes.length ? nomes.join('; ') : pos ? 'Quem sou eu' : 'Capa';
    $('#posicao').value = pos;
    $('#posicao').setAttribute('aria-valuetext', $('#anuncio').textContent);
    $('#voltar').disabled = pos === 0;
    $('#avancar').disabled = pos === total() - 1;
    $('#original').href = posts.length ? artigos[posts[0]].dataset.original : '../index.html';
    const h = posts.length ? '#' + artigos[posts[0]].id : ' ';
    if (location.hash !== h.trim()) history.replaceState(null, '', posts.length ? h : location.pathname + location.search);
  }

  // ---------- virar a folha ----------
  function angulo(a) {
    giro.a = a;
    viva.style.transform = `rotateY(${-a}deg)`;
    const s = Math.sin(a * Math.PI / 180);
    viva.style.setProperty('--sombra', s);
    dir.style.setProperty('--sombra', a < 90 ? 1 - a / 90 : 0);
    esq.style.setProperty('--sombra', a > 90 ? (a - 90) / 90 : 0);
  }
  function iniciar(destino) {
    if (giro) terminar(giro.completa !== false);
    if (destino === pos || destino < 0 || destino >= total()) return false;
    const avanca = destino > pos;
    const [de, para] = avanca ? [pos, destino] : [destino, pos];
    const branca = () => { const b = document.createElement('div'); b.className = 'pagina par'; return [b]; };
    frente.replaceChildren(...folha(ladoDir(de)));
    verso.replaceChildren(...(duas ? folha(ladoEsq(para)) : branca()));
    esq.replaceChildren(...folha(ladoEsq(de)));
    dir.replaceChildren(...folha(ladoDir(para)));
    viva.hidden = false;
    giro = { avanca, destino, a: 0, quadro: 0 };
    angulo(avanca ? 0 : 180);
    return true;
  }
  function terminar(completa) {
    cancelAnimationFrame(giro.quadro);
    if (completa) pos = giro.destino;
    giro = null;
    mostrar();
  }
  function soltar(completa) {
    const g = giro, alvo = g.avanca === completa ? 180 : 0, de = g.a;
    g.completa = completa;
    if (completa) desvio(g.destino);
    const dur = Math.max(160, 700 * Math.abs(alvo - de) / 180);
    let t0;
    const passo = t => {
      if (giro !== g) return;
      t0 ??= t;
      const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      angulo(de + (alvo - de) * e);
      if (k < 1) g.quadro = requestAnimationFrame(passo); else terminar(completa);
    };
    g.quadro = requestAnimationFrame(passo);
  }
  function ir(destino) {
    destino = Math.max(0, Math.min(total() - 1, destino));
    if (giro) terminar(giro.completa !== false);
    if (destino === pos) return;
    if (semMovimento.matches || document.hidden) { pos = destino; mostrar(); return; }
    if (iniciar(destino)) soltar(true);
  }
  const passar = d => ir((giro && giro.completa ? giro.destino : pos) + d);
  const irParaPost = a => ir(posDe(primeira[a]));
  const postDoHash = () => { const id = decodeURIComponent(location.hash.slice(1)); return artigos.findIndex(a => a.id === id); };

  // ---------- mouse, toque e teclado ----------
  let toque = null, engolirClique = false;
  livro.addEventListener('pointerdown', e => {
    engolirClique = false;
    if (e.button || !e.isPrimary || e.target.closest('video')) return;
    const r = livro.getBoundingClientRect(), borda = 70 * medidas.escala;
    // com o mouse, arrasta-se pela margem externa; o resto da pagina serve para selecionar texto
    if (e.pointerType === 'mouse' && e.clientX > r.left + borda && e.clientX < r.right - borda) return;
    toque = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, ativo: false };
  });
  livro.addEventListener('pointermove', e => {
    if (!toque || e.pointerId !== toque.id) return;
    const dx = e.clientX - toque.x;
    if (!toque.ativo) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - toque.y)) return;
      if (semMovimento.matches || !iniciar(pos + (dx < 0 ? 1 : -1))) { toque = null; return; }
      toque.ativo = true; toque.sinal = dx < 0 ? -1 : 1;
      livro.setPointerCapture(e.pointerId);
      getSelection().removeAllRanges();
    }
    if (!giro) { toque = null; return; }
    const k = Math.max(0, Math.min(1, dx * toque.sinal / (medidas.pw * medidas.escala * (duas ? 1.8 : 1))));
    toque.k = k;
    angulo(giro.avanca ? 180 * k : 180 - 180 * k);
  });
  const fimToque = e => {
    if (!toque || e.pointerId !== toque.id) return;
    const t = toque; toque = null;
    if (!t.ativo || !giro) return;
    engolirClique = true;
    const rapido = Math.abs(e.clientX - t.x) / Math.max(1, e.timeStamp - t.t) > .45;
    soltar(e.type !== 'pointercancel' && (t.k > .28 || (rapido && t.k > .04)));
  };
  livro.addEventListener('pointerup', fimToque);
  livro.addEventListener('pointercancel', fimToque);
  livro.addEventListener('dragstart', e => e.preventDefault());

  livro.addEventListener('click', e => {
    if (engolirClique) { engolirClique = false; e.preventDefault(); return; }
    const a = e.target.closest('a');
    if (a) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (a.closest('.foto') && /\.(jpe?g|png|gif)$/i.test(a.pathname)) { e.preventDefault(); ampliar($('img', a), a.href); }
      else if (a.dataset.marcador) { e.preventDefault(); abrirIndice(a.dataset.marcador); }
      return;  // links internos (#ano/mes/post) passam pelo hashchange
    }
    if (e.target.closest('video') || !getSelection().isCollapsed) return;
    const r = livro.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    passar(x < (duas ? .5 : .3) ? -1 : 1);
  });
  addEventListener('keydown', e => {
    if ($('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,video')) return;
    const t = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (t) { e.preventDefault(); passar(t); }
    else if (e.key === 'Home') { e.preventDefault(); ir(0); }
    else if (e.key === 'End') { e.preventDefault(); ir(total() - 1); }
  });
  $('#voltar').addEventListener('click', () => passar(-1));
  $('#avancar').addEventListener('click', () => passar(1));
  $('#posicao').addEventListener('change', e => ir(+e.target.value));
  addEventListener('hashchange', () => { const a = postDoHash(); if (a >= 0) irParaPost(a); });

  // ---------- indice ----------
  const simples = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const indice = $('#indice'), lista = $('#lista'), busca = $('#busca');
  const nomeMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  let itens = null;
  function montarIndice() {
    let mes = '';
    itens = artigos.map((a, i) => {
      const dia = $('time', a).dateTime.slice(0, 10);
      if (dia.slice(0, 7) !== mes) {
        mes = dia.slice(0, 7);
        const m = document.createElement('li');
        m.className = 'mes'; m.textContent = nomeMes.format(new Date(mes + '-15T00:00Z')); m.dataset.mes = mes;
        lista.append(m);
      }
      const li = document.createElement('li'), k = document.createElement('a'), t = document.createElement('time');
      k.href = '#' + a.id; t.textContent = dia.slice(8) + '/' + dia.slice(5, 7);
      k.append(t, $('h2', a).textContent);
      k.addEventListener('click', e => { e.preventDefault(); indice.close(); irParaPost(i); });
      li.append(k); lista.append(li);
      return { li, mes, texto: simples(a.textContent), marcadores: [...a.querySelectorAll('[data-marcador]')].map(x => simples(x.dataset.marcador)) };
    });
  }
  function filtrar() {
    const q = simples(busca.value.trim()), exato = itens.some(i => i.marcadores.includes(q));
    const meses = new Set();
    let n = 0;
    for (const i of itens) {
      const ok = !q || (exato ? i.marcadores.includes(q) : i.texto.includes(q));
      i.li.hidden = !ok;
      if (ok) { n++; meses.add(i.mes); }
    }
    lista.querySelectorAll('.mes').forEach(m => { m.hidden = !meses.has(m.dataset.mes); });
    $('#achados').textContent = !q ? `${n} posts` : n === 0 ? 'Nenhum post encontrado.' : `${n} ${n === 1 ? 'post' : 'posts'}${exato ? ' com este marcador' : ''}`;
  }
  function abrirIndice(termo = '') {
    if (!itens) montarIndice();
    busca.value = termo; filtrar(); indice.showModal(); indice.scrollTop = 0;
  }
  $('#abrir-indice').addEventListener('click', () => abrirIndice());
  busca.addEventListener('input', filtrar);

  // ---------- foto ampliada ----------
  const ampliada = $('#ampliada');
  function ampliar(img, src) { const g = $('img', ampliada); g.src = src; g.alt = img.alt; ampliada.showModal(); }
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('.fechar') || (d === ampliada && e.target.tagName === 'IMG')) d.close(); }));

  // ---------- inicio e mudanca de tamanho ----------
  function lugar() { const p = visiveis(pos).map(i => paginas[i]).find(p => p.tipo === 'post'); return p ? { a: p.a, parte: p.parte } : { ponta: pos <= 1 ? pos : -1 }; }
  function refazer() {
    const l = lugar();
    if (giro) terminar(false);
    livro.classList.add('sem-animar');
    paginar();
    if ('a' in l) { const q = (primeira[l.a + 1] ?? paginas.length) - primeira[l.a]; pos = posDe(primeira[l.a] + Math.min(l.parte, q - 1)); }
    else pos = l.ponta < 0 ? total() - 1 : l.ponta;
    mostrar();
    requestAnimationFrame(() => livro.classList.remove('sem-animar'));
  }
  let espera;
  addEventListener('resize', () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      const L = mesa.clientWidth, A = mesa.clientHeight;
      if (duas && L >= 900 && A >= 460) { escalar(); return; }
      if (L !== medidas.L || Math.abs(A - medidas.A) > 90 || (L >= 900 && A >= 460) !== duas) refazer();
    }, 150);
  });

  livro.classList.add('sem-animar');
  paginar();
  const inicial = postDoHash();
  if (inicial >= 0) pos = posDe(primeira[inicial]);
  mostrar();
  requestAnimationFrame(() => livro.classList.remove('sem-animar'));
})();
