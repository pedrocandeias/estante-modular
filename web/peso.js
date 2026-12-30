// Quanto peso aguenta a estante. Contas de resistência em N e mm, sem DOM e sem OpenSCAD:
// respondem logo ao cursor da página e correm também em teste/teste.mjs.
//
// Só conta a madeira. Os conectores não seguram peso à flexão (ver estante.scad), por isso
// cada tábua é uma viga simplesmente apoiada, sem ajuda dos conectores nem das costas.
// O peso desce de cima para baixo: prateleira -> laterais ou apoios -> o que estiver por
// baixo. Um pé que assenta a meio de uma tábua carrega-a com tudo o que traz de cima.
//
// Cada verificação é linear na carga: valor = peso próprio + carga; o limite é 1.
import { resolverLinhas, verificarApoio, ladoFlange, linhasComApoios, nivelPrateleira, peDeMadeira, recuoPrumos } from "./modelo.js";

// Pinho sem classificação: classe C18 (EN 338). Carga guardada durante anos, em casa:
// kmod 0,7, kdef 0,6 (Eurocódigo 5, classe de serviço 1).
export const MADEIRA = { fm: 18, fc0: 18, fc90: 2.2, E: 9000, E05: 6000, rho: 380, kmod: 0.7, kdef: 0.6, gM: 1.3 };
export const GAMA = 1.5;        // majoração das cargas nas verificações de resistência
export const FLECHA = 300;      // flecha final, já com a fluência: vão / 300
export const TETO = 150;        // kg/m: acima disto já contam coisas que esta conta não vê (chão, parafusos)
const g = 9.81;
const fd = (f) => (f * MADEIRA.kmod) / MADEIRA.gM;
const PASSOS = 24;

// Viga apoiada em x=0 e x=L. cargas: [{x, P: [peso próprio, carga]}]; q: [idem] em N/mm.
// Devolve as verificações (pares [peso próprio, carga]) e a flecha ao longo do vão.
function viga(L, b, t, q, cargas) {
  const W = (b * t * t) / 6, EI = ((MADEIRA.E / (1 + MADEIRA.kdef)) * b * t ** 3) / 12;
  const xs = [...Array.from({ length: PASSOS + 1 }, (_, i) => (L * i) / PASSOS), ...cargas.map((c) => c.x)].sort((a, c) => a - c);
  const verif = [], flecha = [];
  for (const x of xs) {
    const M = [0, 1].map((k) => (q[k] * x * (L - x)) / 2 +
      cargas.reduce((s, c) => s + (x <= c.x ? (c.P[k] * (L - c.x) * x) / L : (c.P[k] * c.x * (L - x)) / L), 0));
    const f = [0, 1].map((k) => (q[k] * x * (L ** 3 - 2 * L * x * x + x ** 3)) / (24 * EI) +
      cargas.reduce((s, c) => {
        const [a, y] = x <= c.x ? [L - c.x, x] : [c.x, L - x];
        return s + (c.P[k] * a * y * (L * L - a * a - y * y)) / (6 * L * EI);
      }, 0));
    verif.push({ motivo: "parte", v: M.map((m) => (GAMA * m) / W / fd(MADEIRA.fm)) });
    verif.push({ motivo: "verga", v: f.map((y) => y / (L / FLECHA)) });
    flecha.push([x, f[0], f[1]]);
  }
  // meio: há um pé ou um apoio a carregar a tábua longe das pontas
  return { verif, flecha, meio: cargas.some((c) => c.x > 1 && c.x < L - 1) };
}

// Coluna articulada nas pontas (Eurocódigo 5, 6.3.2). i: raio de giração mais fraco
function coluna(N, area, i, h) {
  const l = ((h / i) / Math.PI) * Math.sqrt(MADEIRA.fc0 / MADEIRA.E05);
  const k = 0.5 * (1 + 0.2 * (l - 0.3) + l * l);
  const kc = l <= 0.3 ? 1 : 1 / (k + Math.sqrt(k * k - l * l));
  return { motivo: "coluna", v: N.map((n) => (GAMA * n) / (kc * area * fd(MADEIRA.fc0))) };
}
// Topo de um apoio a esmagar a tábua, na perpendicular às fibras
const esmaga = (N, area) => ({ motivo: "esmaga", v: N.map((n) => (GAMA * n) / (area * fd(MADEIRA.fc90))) });

const mais = (a, b) => [a[0] + b[0], a[1] + b[1]];
const vezes = (a, f) => [a[0] * f, a[1] * f];

// Uma estante: carga(i) = kg por metro na prateleira i. Devolve
//   prateleiras: [{x, z, l, livre, L, x0}]  (z = face de cima da tábua; L = vão)
//   elementos:   [{tipo, desenho, verif, flecha?, prateleira?}]
//   chao: [peso próprio, carga] em N
function caixas(mods, k, carga) {
  const b = k.D - k.w, rho = MADEIRA.rho * 1e-9 * g, prateleiras = [], elementos = [];
  const pesoB = b * k.t * rho, chao = [0, 0];
  const toca = (a, c) => a.x < c.x + c.l - 0.5 && c.x < a.x + a.l - 0.5;
  const emCima = new Map(mods.map((m) => [m, []]));
  const prateleira = (d) => prateleiras.push({ ...d, i: prateleiras.length }) - 1;
  for (const m of [...mods].sort((a, c) => c.z - a.z)) {
    const xe = m.x + k.w + k.t / 2, L = m.l - 2 * k.w - k.t, lt = m.l - 2 * k.w;
    const ZP = 2 * k.p + k.t, h = m.a - 2 * ZP;
    const peso = (i) => (i === null ? 0 : (carga(i) * g) / 1000);
    // tampo: prateleira se não houver nada em cima; senão leva os pés que lá assentam
    const tapado = mods.some((c) => Math.abs(c.z - m.z - m.a) < 0.5 && toca(c, m));
    const topo = { x: m.x + k.w, z: m.z + m.a - k.p, l: lt, x0: xe, L, livre: 0, topo: true };
    const it = tapado ? null : prateleira(topo);
    const pes = emCima.get(m), qt = [pesoB, peso(it)];
    elementos.push({ tipo: "tampo", d: topo, prateleira: it, ...viga(L, b, k.t, qt, pes.map((c) => ({ x: c.X - xe, P: c.P }))) });
    let esq = vezes(qt, lt / 2), dir = esq;
    for (const c of pes) { const r = (c.X - xe) / L; esq = mais(esq, vezes(c.P, 1 - r)); dir = mais(dir, vezes(c.P, r)); }
    // base
    const base = { x: m.x + k.w, z: m.z + k.p + k.t, l: lt, x0: xe, L, livre: h };
    const ib = prateleira(base), qb = [pesoB, peso(ib)];
    elementos.push({ tipo: "base", d: base, prateleira: ib, ...viga(L, b, k.t, qb, []) });
    // laterais e pés. Cada lateral pousa em dois cantos, à frente e atrás, com A - w de placa
    const canto = 2 * (k.A - k.w), lado = Math.min(30, k.t);
    for (const [s, T] of [[0, esq], [1, dir]]) {
      const N = mais(T, [h * pesoB, 0]), X = s ? xe + L : xe;
      elementos.push({ tipo: "lateral", d: { x: X - k.t / 2, z: m.z + ZP, l: k.t, a: h },
        verif: [coluna(N, b * k.t, k.t / Math.sqrt(12), h), esmaga(N, canto * (k.t + lado))] });
      const P = mais(N, vezes(qb, lt / 2));
      if (m.z <= 0) { chao[0] += P[0]; chao[1] += P[1]; continue; }
      const f0 = s ? m.x + m.l - k.A : m.x, f1 = f0 + k.A;
      const alvo = mods.find((c) => Math.abs(c.z + c.a - m.z) < 0.5 && c.x <= f0 + 0.5 && f1 <= c.x + c.l + 0.5);
      if (!alvo) return null;
      emCima.get(alvo).push({ X, P });
    }
  }
  return { prateleiras, elementos, chao };
}

function prumos(mods, k, carga) {
  // cor: prateleiras corridas. A divisória é uma só tábua, da frente a trás, e a prateleira passa
  // por cima de várias; a conta trata cada vão como uma viga solta, o que fica do lado seguro.
  const cor = k.estilo === "corridas", F = cor ? 0 : ladoFlange(k) / 2, ls = linhasComApoios(mods, k), n = ls.length;
  const bar = k.estilo === "barrotes", rho = MADEIRA.rho * 1e-9 * g;
  const zb = nivelPrateleira(ls, k), b = cor ? k.D - 2 * k.w : k.D;      // fundo da prateleira
  const area = cor ? k.t * b : bar ? k.bar_x * k.bar_y : (Math.PI * k.cil_d ** 2) / 4;
  const giro = cor ? k.t / Math.sqrt(12) : bar ? Math.min(k.bar_x, k.bar_y) / Math.sqrt(12) : k.cil_d / 4;
  const larg = cor ? k.t : bar ? k.bar_x : k.cil_d, eq = bar ? k.bar_x : Math.sqrt(area);
  // Eurocódigo 5, 6.1.5. A divisória pousa nas placas de dois conectores, à frente e atrás, como nas caixas
  const contacto = cor ? 2 * (k.A - k.w) * (k.t + Math.min(30, k.t)) : (area / eq) * (eq + 2 * Math.min(30, eq));
  // dos dois apoios, o de trás leva metade; se avançar por causa do rodapé, leva mais
  const Fy = bar ? k.bar_y + 2 * k.c + 2 * k.w + 4 : 2 * F, ya = Fy / 2 + recuoPrumos(k), yb = k.D - Fy / 2, parte = cor ? 1 : (yb - k.D / 2) / (yb - ya);
  const nap = cor ? 1 : 2;                             // apoios por eixo: um à frente e outro atrás
  const prateleiras = [], elementos = [], chao = [0, 0];
  let deCima = [];                                   // [{X, P}] que os apoios da linha k trazem
  for (let i = n; i >= 0; i--) {
    const { bordas: e, eixos: ap } = ls[Math.max(i - 1, 0)], R = ap.map(() => [0, 0]);
    for (const c of deCima) {                        // em cima de um apoio: passa a direito
      const j = ap.findIndex((x) => Math.abs(x - c.X) < 0.01);
      if (j >= 0) R[j] = mais(R[j], c.P);
    }
    const soltos = deCima.filter((c) => !ap.some((x) => Math.abs(x - c.X) < 0.01));
    for (let j = 0; j < e.length - 1; j++) {
      // corridas: o troço da tábua entre dois eixos (nas pontas, até ao fim dela)
      const xa = cor ? (j === 0 ? e[0] + k.w : ap[j]) : e[j] + 0.5, xb = cor ? (j === e.length - 2 ? e[j + 1] - k.w : ap[j + 1]) : e[j + 1] - 0.5;
      const l = xb - xa, x0 = ap[j], L = ap[j + 1] - x0;
      const d = { x: xa, z: zb(i) + k.t, l, x0, L, topo: i === n, livre: i < n ? zb(i + 1) - zb(i) - k.t : 0 };
      const id = prateleiras.push({ ...d, i: prateleiras.length }) - 1;
      const q = [b * k.t * rho, (carga(id) * g) / 1000];
      const pes = soltos.filter((c) => c.X > x0 && c.X < x0 + L);
      elementos.push({ tipo: "prateleira", d, prateleira: id, ...viga(L, b, k.t, q, pes.map((c) => ({ x: c.X - x0, P: c.P }))) });
      const por = [[vezes(q, l), xa + l / 2], ...pes.map((c) => [c.P, c.X])];
      for (const [P, X] of por) {
        const r = (X - x0) / L;
        R[j] = mais(R[j], vezes(P, 1 - r)); R[j + 1] = mais(R[j + 1], vezes(P, r));
      }
    }
    if (i === 0) {
      if (peDeMadeira(k)) {                                   // os pés: o mesmo apoio, até à ponteira no chão
        const h = k.pes_h - k.p;
        ap.forEach((X, j) => {
          R[j] = mais(R[j], [2 * area * h * rho, 0]);
          const N = vezes(R[j], parte);
          elementos.push({ tipo: "apoio", d: { x: X - larg / 2, z: k.p - k.pes_h, l: larg, a: h }, verif: [coluna(N, area, giro, h), esmaga(N, contacto)] });
        });
      }
      for (const r of R) { chao[0] += r[0]; chao[1] += r[1]; }
      break;
    }
    const z = zb(i - 1) + k.t + k.p, h = zb(i) - k.p - z;
    deCima = ap.map((X, j) => {
      const P = mais(R[j], [nap * area * h * rho, 0]), N = vezes(P, parte);
      elementos.push({ tipo: "apoio", d: { x: X - larg / 2, z, l: larg, a: h }, verif: [coluna(N, area, giro, h), esmaga(N, contacto)] });
      return { X, P };
    });
  }
  return { prateleiras, elementos, chao };
}

// Pior verificação de um elemento, com a carga multiplicada por f
export function uso(el, f = 1) {
  let pior = { u: -1, motivo: "" };
  for (const { motivo, v } of el.verif) { const u = v[0] + f * v[1]; if (u > pior.u) pior = { u, motivo }; }
  return pior;
}
// Por quanto se pode multiplicar a carga até ao primeiro limite, e onde
function fatorMaximo(r) {
  let melhor = { f: Infinity, el: null, motivo: "" };
  for (const el of r.elementos) for (const { motivo, v } of el.verif)
    if (v[1] > 1e-12) { const f = Math.max(0, (1 - v[0]) / v[1]); if (f < melhor.f) melhor = { f, el, motivo }; }
  return melhor;
}

export class Peso {
  // comp = {largura_total, altura_total, linhas}; k = valores do formulário (t, D, w, p, A, ...)
  constructor(comp, k) {
    this.k = k;
    this.mods = resolverLinhas(comp.linhas, comp.largura_total, comp.altura_total).mods;
    this.valida = this.mods.length > 0 && this.mods.every((m) => m.l > 0 && m.a > 0) &&
      !verificarApoio(this.mods, k).some((f) => f.estado === "conflito");
    const r = this.valida ? this.simular(1) : null;
    if (!r) { this.valida = false; return; }
    this.prateleiras = r.prateleiras;
    this.metros = r.prateleiras.reduce((s, p) => s + p.l, 0) / 1000;
    const m = fatorMaximo(r);
    this.maximo = m.f;                    // kg/m com todas as prateleiras carregadas por igual
    this.primeiro = { ...m.el, motivo: m.motivo };
    this.total = m.f * this.metros;       // kg na estante toda
    this.madeira = r.chao[0] / g;         // kg de madeira
    // cada prateleira carregada sozinha, até ao primeiro limite dela ou do que a segura
    this.sozinha = r.prateleiras.map((p, i) =>
      (fatorMaximo(this.simular((q) => (q === i ? 1 : 0))).f * p.l) / 1000);
  }
  // carga em kg/m: um número, ou uma função da prateleira
  simular(carga) {
    const c = typeof carga === "function" ? carga : () => carga;
    const k = this.k;
    return k.estilo && k.estilo !== "tabuas" ? prumos(this.mods, k, c) : caixas(this.mods, k, c);
  }
}
