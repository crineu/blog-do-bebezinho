'use strict';
(() => {
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const artigos = $$('article'), topo = $('#topo'), idade = $('#idade'), retrato = $('#retrato');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DIAS = 184;
  // mesma curva do gerador: 5 kg no dia 47, como contado em "Onze libras"
  const gordura = d => (d / DIAS) ** .64;

  // ---------- espacos: no maximo uma linha em branco entre blocos ----------
  const vazio = n => n.nodeType === 3 ? !n.data.replace(/\u00a0/g, ' ').trim()
    : n.nodeType !== 1 || (!n.matches('img,video') && !$('img,video', n) && !n.textContent.replace(/\u00a0/g, ' ').trim());
  const midia = n => n.nodeType === 1 && n.matches('.foto,.video');
  function aparar(no, lado) {
    for (let f; (f = no[lado]);) {
      if (vazio(f)) f.remove(); else { if (f.nodeType === 1 && !midia(f)) aparar(f, lado); return; }
    }
  }
  function enxugar(raiz) {
    let n = 0, soltos = [];
    const visita = e => {
      for (const f of [...e.childNodes]) {
        if (f.nodeType === 3) { if (!vazio(f)) { n = 0; soltos = []; } }
        else if (f.nodeType !== 1) continue;
        else if (midia(f)) { soltos.forEach(b => b.remove()); soltos = []; n = 2; }
        else if (f.tagName === 'BR' || (f.tagName === 'DIV' && vazio(f))) { if (++n > 2) f.remove(); else soltos.push(f); }
        else { visita(f); if (/^(DIV|UL|OL|H4)$/.test(f.tagName) && !vazio(f)) n = Math.max(n, 1); }
      }
    };
    visita(raiz);
  }
  $$('.texto').forEach(t => { aparar(t, 'firstChild'); aparar(t, 'lastChild'); enxugar(t); });

  // ---------- abertura ----------
  const slugs = ['cheguei', 'dia-dois', 'o-gigante-acordou', 'fome', 'homem-de-visao', 'rumo-tokio', 'sorrizao', 'onze-libras', 'autossustentabilidade',
    'scarface', 'mesversario-de-novo', 'homem-sem-braco', 'bem-amigos', 'poltrona-nova', 'ultima-palavra-em-tecnologia', 'nfl', 'moda-primaveraverao-2014', 'banho-de-aquario', 'quinto-mesversario', 'primeiro-semestre'];
  const fotos = slugs.map(s => document.getElementById(s)).filter(Boolean)
    .map(a => ({ id: a.id, d: +a.dataset.dia, src: $('img', a).getAttribute('src'), titulo: $('h3', a).textContent }));
  let atual = fotos[0];
  function porExtenso(d) {
    const a = artigos.find(x => +x.dataset.dia === d);
    if (a) return $('.quando b', a).textContent;
    const nasc = new Date(Date.UTC(2013, 7, 26)), dia = new Date(nasc); dia.setUTCDate(26 + d);
    let m = (dia.getUTCFullYear() - 2013) * 12 + dia.getUTCMonth() - 7; if (dia.getUTCDate() < 26) m--;
    const r = Math.round((dia - Date.UTC(2013, 7 + m, 26)) / 864e5);
    const pm = m ? `${m} ${m > 1 ? 'meses' : 'mês'}` : '', pd = r ? `${r} ${r > 1 ? 'dias' : 'dia'}` : '';
    return [pm, pd].filter(Boolean).join(' e ');
  }
  function crescer(d) {
    const dia = Math.round(d);
    topo.style.setProperty('--g', gordura(d));
    idade.value = dia;
    const t = dia ? porExtenso(dia) : 'Dia em que nasci';
    if ($('#quanto').textContent !== t) { $('#quanto').textContent = t; idade.setAttribute('aria-valuetext', t); }
    const f = fotos.findLast(x => x.d <= dia) || fotos[0];
    if (f !== atual) {
      atual = f; retrato.src = f.src; retrato.alt = `Foto do post ${f.titulo}`;
      if (mexeu) $('#ler').href = '#' + f.id, $('#ler').textContent = `Ler “${f.titulo}”`;
    }
  }
  let carregou;
  const carregar = () => carregou ??= Promise.all(fotos.map(f => { const i = new Image(); i.src = f.src; return i.decode().catch(() => {}); }));
  let mexeu = false;
  idade.addEventListener('input', () => { mexeu = true; carregar(); crescer(+idade.value); });
  idade.addEventListener('pointerdown', () => { mexeu = true; });

  // um unico movimento: ao abrir, o bebezinho cresce de zero a seis meses
  if (!calmo && !location.hash && scrollY < 50) {
    Promise.all([document.fonts.ready, Promise.race([carregar(), new Promise(r => setTimeout(r, 4000))])]).then(() => {
      let t0;
      const passo = t => {
        if (mexeu) return;
        t0 ??= t;
        const k = Math.min(1, Math.max(0, t - t0 - 500) / 3600);
        crescer(DIAS * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2));
        if (k < 1) requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    });
  }

  // ---------- barra: a marca engorda conforme a leitura avanca ----------
  const marca = $('.marca'), nav = $$('#barra nav a'), meses = $$('.mes');
  let marcado = false;
  function rolar() {
    marcado = false;
    document.body.classList.toggle('passou', topo.getBoundingClientRect().bottom < 130);
    let i = 0, f = artigos.length;
    while (i < f) { const m = (i + f) >> 1; if (artigos[m].getBoundingClientRect().top < innerHeight * .4) i = m + 1; else f = m; }
    marca.style.setProperty('--g', i ? gordura(+artigos[i - 1].dataset.dia) : 0);
    const mes = meses.findLastIndex(m => m.getBoundingClientRect().top < innerHeight * .4);
    nav.forEach((a, k) => { if (k === mes) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  const pedir = () => { if (!marcado) { marcado = true; requestAnimationFrame(rolar); } };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  rolar();
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant' });

  // ---------- busca ----------
  const simples = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const janela = $('#busca'), termo = $('#termo');
  let itens;
  function filtrar() {
    const q = simples(termo.value.trim()); let n = 0;
    for (const i of itens) { const ok = i.texto.includes(q); i.li.hidden = !ok; n += ok; }
    $('#achados').textContent = n ? `${n} ${n > 1 ? 'posts' : 'post'}` : 'Nenhum post com isso. Tente uma palavra mais curta.';
  }
  $('#buscar').addEventListener('click', () => {
    itens ??= artigos.map(a => {
      const li = document.createElement('li'), k = document.createElement('a'), s = document.createElement('span'), b = document.createElement('b');
      k.href = '#' + a.id; s.textContent = $('.quando b', a).textContent; b.textContent = $('h3', a).textContent;
      k.append(s, b); li.append(k); $('#lista').append(li);
      k.addEventListener('click', () => janela.close());
      return { li, texto: simples(a.textContent) };
    });
    filtrar(); janela.showModal(); termo.select();
  });
  termo.addEventListener('input', filtrar);
  termo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#lista li:not([hidden]) a')?.click(); } });
  janela.addEventListener('click', e => { if (e.target === janela) janela.close(); });
})();
