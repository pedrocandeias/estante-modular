// Plano de corte: quantas tábuas comprar e como cortar cada uma. Contas sem DOM nem OpenSCAD,
// usadas na página, no guia e em teste/corte.mjs.
//
// O veio corre ao comprido, por isso as peças nunca se rodam. Cada tábua serra-se primeiro em
// faixas ao comprido e depois cada faixa em peças: só cortes a direito, de ponta a ponta. Entre
// duas peças perde-se a espessura da serra. Experimentam-se muitas ordens e fica a que gasta
// menos tábuas; pode haver melhor, mas raramente por mais de uma.

export const ORIGEM = { c: 2440, l: 1220, serra: 3, apoio: 2400 };   // comprimento, largura, serra, comprimento dos apoios
export const LIMITES = { c: [300, 6000], l: [100, 3000], serra: [0, 10], apoio: [300, 6000] };
const CAMPOS = ["c", "l", "serra", "apoio"];

// No endereço e no ficheiro: "2440x1220x3x2400"
export const escreverMedidas = (m) => CAMPOS.map((k) => m[k]).join("x");
export function lerMedidas(texto) {
  const v = String(texto ?? "").split("x").map(Number);
  const certo = v.length === 4 && CAMPOS.every((k, i) => Number.isFinite(v[i]) && v[i] >= LIMITES[k][0] && v[i] <= LIMITES[k][1]);
  return certo ? Object.fromEntries(CAMPOS.map((k, i) => [k, v[i]])) : null;
}

export const eApoio = (p) => /^(cilindro|barrote)/.test(p.nome);
const familia = (p) => /^(cilindro|barrote)/.exec(p.nome)?.[0] || "";
// Uma letra por medida: tábuas iguais são a mesma peça, mesmo que uma seja base e a outra lateral
export function comLetras(pecas) {
  const letras = [];
  for (const c of pecas) {
    const igual = letras.find((x) => x.a === c.a && x.b === c.b && familia(x) === familia(c));
    if (igual) igual.qtd += c.qtd;
    else { const n = letras.length; letras.push({ ...c, letra: (n >= 26 ? String.fromCharCode(64 + Math.floor(n / 26)) : "") + String.fromCharCode(65 + (n % 26)) }); }
  }
  return letras;
}

const E = 1e-6;
// sorteio sempre igual, para o plano não mudar de cada vez que se abre a página
function sorteio(semente) { let s = semente; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
const porTamanho = (a, b) => b.a - a.a;

// Peças (com a = comprimento) em faixas de comprimento c: o menor número de faixas que encontrar
function emFaixas(pecas, c, serra) {
  const minimo = Math.ceil((pecas.reduce((s, p) => s + p.a + serra, 0)) / (c + serra) - E);
  const encher = (ordem) => {
    const faixas = [];
    for (const p of ordem) {
      let melhor = null;
      for (const f of faixas) if (f.livre + E >= p.a + serra && (!melhor || f.livre < melhor.livre)) melhor = f;
      if (!melhor) faixas.push((melhor = { pecas: [], livre: c + serra }));
      melhor.pecas.push(p); melhor.livre -= p.a + serra;
    }
    return faixas;
  };
  const acaso = sorteio(7), base = [...pecas].sort(porTamanho);
  let melhor = encher(base);
  for (let n = 0; n < 200 && melhor.length > minimo; n++) {
    const f = encher(base.map((p) => [p, p.a * (0.6 + 0.8 * acaso())]).sort((x, y) => y[1] - x[1]).map(([p]) => p));
    if (f.length < melhor.length) melhor = f;
  }
  return melhor.map((f) => f.pecas.sort(porTamanho));
}

const igualA = (x) => JSON.stringify(x.faixas.map((f) => [f.b, f.pecas.map((p) => p.letra)]));
function agrupar(tabuas) {
  const r = [];
  for (const t of tabuas) {
    const i = r.find((x) => igualA(x) === igualA(t));
    if (i) i.qtd++; else r.push({ ...t, qtd: 1 });
  }
  return r;
}

// pecas: as da lista de corte do modelo [{qtd, nome, a (veio), b}]. Devolve
//   tabuas, apoios: {n, planos: [{qtd, faixas: [{b, y, pecas: [{letra, a, b, x}]}]}], uso (0..1), cortadas, grandes: [peças que não cabem]}
export function planoDeCorte(pecas, medidas) {
  const { c, l, serra, apoio } = medidas, letras = comLetras(pecas);
  const soltas = (v) => v.flatMap((p) => Array.from({ length: p.qtd }, () => ({ letra: p.letra, a: p.a, b: p.b })));
  const cabe = (p) => (eApoio(p) ? p.a <= apoio + E : p.a <= c + E && p.b <= l + E);
  const uma = (lista, comp, larg) => {
    const boas = lista.filter(cabe), grupos = new Map();
    for (const p of soltas(boas)) grupos.set(p.b, [...(grupos.get(p.b) || []), p]);
    // faixas de cada largura, da mais larga para a mais estreita
    const faixas = [...grupos].sort(([x], [y]) => y - x).flatMap(([b, ps]) => emFaixas(ps, comp, serra).map((f) => ({ b, pecas: f })));
    const cx = larg === null ? faixas.map((f) => [f]) : emFaixas(faixas.map((f) => ({ a: f.b, f })), larg, serra).map((t) => t.map((q) => q.f));
    const tabuas = cx.map((fs) => {
      let y = 0;
      return { faixas: fs.map((f) => { let x = 0; const r = { b: f.b, y, pecas: f.pecas.map((p) => { const q = { ...p, x }; x += p.a + serra; return q; }) }; y += f.b + serra; return r; }) };
    });
    const gasta = soltas(boas).reduce((s, p) => s + p.a * (larg === null ? 1 : p.b), 0);
    return {
      n: tabuas.length, planos: agrupar(tabuas).sort((x, y) => y.qtd - x.qtd), cortadas: boas.reduce((s, p) => s + p.qtd, 0),
      uso: tabuas.length ? gasta / (tabuas.length * comp * (larg ?? 1)) : 0, grandes: lista.filter((p) => !cabe(p)),
    };
  };
  return { letras, medidas, tabuas: uma(letras.filter((p) => !eApoio(p)), c, l), apoios: uma(letras.filter(eApoio), apoio, null) };
}

// Área das tábuas da lista de corte, em m² e sem desperdício, para quem compra ao m²
export const areaTabuas = ({ letras }) => letras.filter((p) => !eApoio(p)).reduce((s, p) => s + p.qtd * p.a * p.b, 0) / 1e6;

// Limites de corte de uma loja, só como indicação (exemplo publicado pela Leroy Merlin, sem
// ligação a este projecto): nenhum lado com menos de 23 cm e marcação acima de 10 cortes
export const LOJA = { lado: 230, cortes: 10 };
// Um corte por faixa e um por peça, menos quando a peça acaba mesmo na borda da tábua
export function cortesNaLoja({ letras, medidas, tabuas }) {
  let n = 0;
  for (const p of tabuas.planos) for (const f of p.faixas) {
    if (f.y + f.b < medidas.l - E) n += p.qtd;
    for (const q of f.pecas) if (q.x + q.a < medidas.c - E) n += p.qtd;
  }
  const naoCabem = new Set(tabuas.grandes.map((p) => p.letra));
  return { n, pequenas: letras.filter((p) => !eApoio(p) && !naoCabem.has(p.letra) && Math.min(p.a, p.b) < LOJA.lado) };
}
