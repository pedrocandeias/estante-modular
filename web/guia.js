// Guia de montagem ilustrado, da estante que está no endereço (#...), como o do configurador.
// Os desenhos saem do próprio estante.scad: os passos usam uma estante pequena, com as mesmas
// tábuas e conectores; as peças, as quantidades e a ordem das linhas são as da estante pedida.
import { T, LOCAL, doModelo } from "./idioma.js";
import { argumentos, lerEchos, lerErros, mensagemErro, CHAVES_COMPOSICAO, juntarEchos, lugarSegunda } from "./modelo.js";
import { Desenhador, MADEIRA, PLASTICO, METAL, APAGADO, caixa, cilindro, parafuso, porParafuso, mover, lerStl, geometria, separar } from "./desenho.js";
import { comLetras, planoDeCorte, lerMedidas, ORIGEM } from "./corte.js";
import { area, compras, desenhos, grandes, naLoja } from "./plano.js";
import * as THREE from "three";

const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", ...filhos) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...filhos); return e; };
const n1 = (x) => Number(x).toLocaleString(LOCAL, { maximumFractionDigits: 1, useGrouping: false });
const svgEl = (tag, attrs = {}, txt) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (txt !== undefined) e.textContent = txt;
  return e;
};

// ---- OpenSCAD --------------------------------------------------
const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
const espera = new Map();
let nid = 0;
worker.onmessage = ({ data }) => { const p = espera.get(data.id); espera.delete(data.id); data.ok ? p[0](data) : p[1](new Error(data.erro)); };
worker.onerror = (e) => { for (const p of espera.values()) p[1](new Error(e.message || "worker")); };
const pedir = (msg) => new Promise((...p) => { espera.set(++nid, p); worker.postMessage({ ...msg, id: nid }); });
async function correr(v, part, saida) {
  const r = await pedir({ tipo: "correr", args: argumentos(v, part, saida), saida });
  const texto = r.ficheiro && !saida.endsWith(".stl") ? new TextDecoder().decode(r.ficheiro) : "";
  const erros = lerErros(`${r.log}\n${texto}`).filter((l) => l.startsWith("ERROR"));
  if (r.rc !== 0 || !r.ficheiro || erros.length) throw new Error(erros.map((l) => doModelo(mensagemErro(l))).join("; ") || part);
  return texto || r.ficheiro;
}
const echos = async (v) => lerEchos(await correr(v, "tabuas", "/estante.echo"));
const stl = async (v, part) => lerStl(await correr(v, part, `/${part}.stl`));

function lerEndereco() {
  const v = {}, seg = {};
  let cor = "#ea8570", loja = ORIGEM;
  for (const [k, x] of new URLSearchParams(location.hash.slice(1))) {
    if (k === "cor") { if (/^[0-9a-f]{6}$/i.test(x)) cor = `#${x}`; }
    else if (k === "corte") loja = lerMedidas(x) || ORIGEM;
    else if (k === "custos") continue;   // só interessa à página
    else if (k === "linhas") { try { v.linhas = JSON.parse(x); } catch { /* fica a do modelo */ } }
    else if (k === "linhas2") { try { seg.linhas = JSON.parse(x); } catch { /* fica a de origem */ } }
    else if (k === "largura2") seg.largura_total = Number(x);
    else if (/^\w+$/.test(k)) v[k] = x === "true" ? true : x === "false" ? false : x !== "" && Number.isFinite(Number(x)) ? Number(x) : x;
  }
  return { v, seg, cor, loja };
}

// ---- Folhas e figuras ------------------------------------------
let D3, folhas = 0;
function folha(cls = "") {
  const f = el("section", `folha ${cls}`);
  if (folhas++) f.append(el("span", "num", String(folhas)));
  $("#folhas").append(f);
  return f;
}
const PRETO = "#121212";
const prontas = [];
// marcas: {seta: [a, b]}, {traco: [a, b]}, {nome, q, d: [dx, dy]}, {letra, q}, {roda: q}
function figura({ marcas = [], alt, ...cena }) {
  const pontos = [...(cena.pontos || []), ...marcas.flatMap((m) => m.seta || m.traco || [m.q || m.roda])];
  const { canvas, em, largura, altura } = D3.desenhar({ ...cena, pontos });
  const s = svgEl("svg", { viewBox: `0 0 ${largura} ${altura}`, "aria-hidden": "true" });
  const linha = (a, b, extra) => svgEl("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: PRETO, ...extra });
  for (const m of marcas) {
    if (m.traco) s.append(linha(em(...m.traco[0]), em(...m.traco[1]), { "stroke-width": 2, "stroke-dasharray": "7 6" }));
    if (m.seta) {
      const a = em(...m.seta[0]), b = em(...m.seta[1]), c = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const u = [(b[0] - a[0]) / c, (b[1] - a[1]) / c], h = Math.min(26, c * 0.6), base = [b[0] - u[0] * h, b[1] - u[1] * h], l = h * 0.5;
      const pts = [b, [base[0] - u[1] * l, base[1] + u[0] * l], [base[0] + u[1] * l, base[1] - u[0] * l]];
      s.append(linha(a, base, { "stroke-width": 13, stroke: "#fff" }), svgEl("polygon", { points: pts.join(" "), fill: PRETO, stroke: "#fff", "stroke-width": 6, "paint-order": "stroke" }), linha(a, base, { "stroke-width": 7 }));
    }
    if (m.roda) {
      const [x, y] = em(...m.roda), r = 105;
      s.append(svgEl("path", { d: `M${x + r} ${y} A${r} ${r * 0.52} 0 0 1 ${x + 8} ${y + r * 0.52}`, fill: "none", stroke: PRETO, "stroke-width": 7 }),
        svgEl("polygon", { points: `${x - 18},${y + r * 0.52} ${x + 10},${y + r * 0.52 - 15} ${x + 10},${y + r * 0.52 + 15}`, fill: PRETO }),
        svgEl("text", { x: x + r + 10, y: y + 34, style: "font-size:34px" }, "90°"));
    }
    if (m.nome) {
      const q = em(...m.q), [dx, dy] = m.d, tx = m.nome.length * 11.5 + 8;
      const fim = dx > 0 ? "start" : dx < 0 ? "end" : "middle", esq = dx > 0 ? 8 : dx < 0 ? tx : tx / 2, dir = dx > 0 ? tx : dx < 0 ? 8 : tx / 2;
      const x = Math.min(largura - dir, Math.max(esq, q[0] + dx)), y = Math.min(altura - 8, Math.max(24, q[1] + dy));
      s.append(linha(q, [x, y + (dy < 0 ? 4 : -20)], { "stroke-width": 1.8 }), svgEl("circle", { cx: q[0], cy: q[1], r: 4 }),
        svgEl("text", { x, y, "text-anchor": fim, stroke: "#fff", "stroke-width": 6, "paint-order": "stroke" }, m.nome));
    }
    if (m.letra) {
      const [x, y] = em(...m.q);
      s.append(svgEl("circle", { cx: x, cy: y, r: 21, fill: "#fff", stroke: PRETO, "stroke-width": 2.5 }), svgEl("text", { x, y: y + 9, "text-anchor": "middle", style: "font-size:26px" }, m.letra));
    }
  }
  const img = new Image(canvas.width, canvas.height);   // uma <img> reduz-se melhor do que um <canvas>
  img.alt = alt;
  prontas.push(new Promise((ok) => canvas.toBlob((b) => { img.onload = img.onerror = ok; img.src = URL.createObjectURL(b); })));
  return el("figure", "fig", img, s);
}
// Junta os passos dois a dois por folha
let nPasso = 0, meia = null;
function passo(cena, { vezes, leva = [] } = {}) {
  if (!meia) meia = folha();
  const p = el("div", "passo", el("b", "", String(++nPasso)), figura({ razao: 1.36, ...cena }));
  if (vezes) p.append(el("span", "vezes", `${vezes}×`));
  if (leva.length) p.append(el("div", "leva", ...leva.map((x) => el("span", "", x))));
  meia.append(p);
  meia = meia.querySelectorAll(".passo").length >= 2 ? null : meia;
}
const medida = (d, c) => `${n1(d)} × ${c} mm`;

// ---- Passos: caixas ---------------------------------------------
async function passosCaixas(v, e, dados) {
  const M = e.impressao.some((x) => /^duplo/.test(x.part) && x.qtd) ? 2 : 1;   // sem conectores duplos, um só módulo
  const L = 440, H = 360, W = M * L, mini = { ...v, linhas: [[H, Array(M).fill(L)]], largura_total: W, altura_total: H, parede: false };
  const em = await echos({ ...mini, pes: false, rodape: false });
  const pecas = separar(await stl({ ...mini, pes: false, rodape: false }, "conectores"));
  const [D, t, w, p] = em.etiquetas.PARAMS[0], [fb, ff, fi, fc, desvio, comp, compPe] = e.etiquetas.GUIA[0];
  const ZP = 2 * p + t, prego = parafuso(comp), costas = em.tabuas.filter(([, s]) => s[1] === t);
  const tab = em.tabuas.filter(([, s]) => s[1] !== t), base = tab.filter(([o, s]) => s[2] === t && o[2] < H / 2), tampo = tab.filter(([o, s]) => s[2] === t && o[2] > H / 2), lat = tab.filter(([, s]) => s[0] === t);
  // que peça é cada conector
  for (const c of pecas) {
    c.cima = c.meio[2] > H / 2; c.frente = c.meio[1] > D / 2;
    c.lado = c.meio[0] < L / 4 ? 0 : c.meio[0] > W - L / 4 ? 1 : Math.abs(c.meio[0] - L) < 30 ? 2 : 3;
    c.nome = c.lado === 3 ? "clip" : c.lado === 2 ? (c.frente ? "duplo_frente" : "duplo")
      : (c.frente ? "canto_frente" : "canto") + ((c.lado + c.frente + c.cima) % 2 ? "_espelho" : "");
  }
  const mad = (b, m) => ({ geo: caixa(b), tipo: MADEIRA, m }), pl = (c, m) => ({ geo: c.geo, tipo: PLASTICO, m });
  const cimaC = pecas.filter((c) => c.cima), baixoC = pecas.filter((c) => !c.cima);
  const ys = [D - fb[1], fb[2]];                       // furos da base e do tampo: à frente, atrás
  const furosX = M === 2 ? [fb[0], L - fb[0], L + fb[0], W - fb[0]] : [fb[0], W - fb[0]];
  const clipes = v.costas ? [L / 2, L + L / 2].slice(0, M) : [];
  const abreT = (x) => (M === 1 ? 0 : x < L ? -75 : 75);
  const furosPlaca = [...furosX.flatMap((x) => ys.map((y) => [x, y])), ...clipes.map((x) => [x, w + (t + p) / 2])];

  // 1. As peças entram de lado nas pontas das tábuas
  const abre = (c) => c.lado === 0 ? -170 : c.lado === 1 ? 170 : 0;
  passo({
    alt: T("Empurrar os conectores, de lado, para as pontas das tábuas. Cada fila leva conectores em baixo e em cima.", "Push the connectors sideways onto the ends of the boards. Each row takes two of these runs: bottom and top."),
    objetos: [...tampo.map((b) => mad(b, mover(abreT(b[0][0]), 0, 0))), ...cimaC.map((c) => pl(c, c.lado === 3 ? mover(abreT(c.meio[0]), -90, 0) : mover(abre(c), 0, 0)))],
    marcas: [
      ...[D - 22, 22].flatMap((y) => [{ seta: [[-105, y, H], [-60, y, H]] }, { seta: [[W + 105, y, H], [W + 60, y, H]] }]),
      ...(M === 2 ? [{ seta: [[L - 110, D, H - 10], [L - 45, D, H - 10]] }, { seta: [[L + 110, D, H - 10], [L + 45, D, H - 10]] }] : []),
      ...cimaC.filter((c) => c.lado !== 3 || c.meio[0] < L).map((c) => ({ nome: c.nome, q: [c.meio[0] + (c.lado === 3 ? abreT(c.meio[0]) : abre(c)), c.lado === 3 ? c.meio[1] - 90 : c.meio[1], c.frente ? c.min[2] : c.max[2]], d: [c.lado === 2 ? 0 : c.lado === 0 ? 30 : -30, c.frente ? 75 : -60] })),
    ],
    margem: 0.09,
  }, { vezes: 2 });
  // 2. Aparafusar as placas
  passo({
    alt: T(`Aparafusar cada placa à tábua com parafusos de 3,5 × ${comp} mm.`, `Screw each plate to the board with 3.5 × ${comp} mm screws.`),
    objetos: [...tampo.map((b) => mad(b)), ...cimaC.map((c) => pl(c)), ...furosPlaca.map(([x, y]) => ({ geo: prego, tipo: METAL, m: porParafuso([x, y, H + 60 + comp], [0, 0, -1]) }))],
    marcas: furosPlaca.map(([x, y]) => ({ traco: [[x, y, H + 56], [x, y, H]] })),
  }, { vezes: 2, leva: [medida(3.5, comp)] });
  // 3. Pés, na fila que vai para o chão, virada ao contrário
  const vira = new THREE.Matrix4().makeRotationY(Math.PI);
  const pes = [];
  if (v.pes) {
    const h = e.etiquetas.PES[0], g1 = geometria(await stl(v, "pe_simples")), g2 = M === 2 && geometria(await stl(v, "pe_duplo"));
    for (const y of ys) {
      pes.push({ geo: g1, x: fb[0] + desvio, y, s: 1 }, { geo: g1, x: W - fb[0] - desvio, y, s: -1 });
      if (g2) pes.push({ geo: g2, x: L, y, s: 1 });
    }
    // com rodapé, os pés de trás são outros: recuados, direitos à base e com outro parafuso
    const tras = e.etiquetas.PES_TRAS?.[0], furos = furosX.flatMap((x) => ys.map((y) => ({ x, y, comp: compPe })));
    let t1;
    if (tras) {
      const [yt, zt, compT] = tras, t2 = M === 2 && geometria(await stl(v, "pe_duplo_tras"));
      t1 = geometria(await stl(v, "pe_simples_tras"));
      for (const q of pes) if (q.y === ys[1]) Object.assign(q, { y: yt, z: zt, geo: q.geo === g1 ? t1 : t2 });
      for (const f of furos) if (f.y === ys[1]) Object.assign(f, { y: yt, comp: compT });
    }
    const comps = [...new Set(furos.map((f) => f.comp))];
    for (const q of pes) q.m = mover(q.x, q.y, q.z || 0).multiply(new THREE.Matrix4().makeScale(q.s, 1, -1));
    const alto = (z) => vira.clone().multiply(mover(0, 0, -z)), V = (x, y, z) => [-x, y, -z];
    passo({
      alt: T(`Só na fila do chão: virá-la ao contrário e aparafusar os pés por dentro${tras ? `: os da frente com parafusos de 3,5 × ${compPe} mm e os de trás, recuados por causa do rodapé, com parafusos de 3,5 × ${tras[2]} mm` : `, com parafusos de 3,5 × ${compPe} mm`}.`,
        `Floor run only: turn it upside down and screw the feet on from inside${tras ? `: the front ones with 3.5 × ${compPe} mm screws and the back ones, set forward to clear the skirting board, with 3.5 × ${tras[2]} mm screws` : `, with 3.5 × ${compPe} mm screws`}.`),
      objetos: [...base.map((b) => mad(b, vira)), ...baixoC.map((c) => pl(c, vira)), ...pes.map((q) => ({ geo: q.geo, tipo: PLASTICO, m: alto(70).multiply(q.m) })),
        ...furos.map((f) => ({ geo: parafuso(f.comp), tipo: METAL, m: porParafuso(V(f.x, f.y, -(h + 70 + 60 + f.comp)), [0, 0, -1]) }))],
      marcas: [...(tras ? [[g1, "pe_simples", [34, -30]], [t1, "pe_simples_tras", [-14, -46]]].map(([g, nome, d]) => { const q = pes.find((x) => x.geo === g && x.s === 1); return { nome, q: V(q.x, q.y, -(h + 50)), d }; }) : []), ...pes.map((q) => ({ seta: [V(q.x, q.y, -66), V(q.x, q.y, -8)] })), ...furos.map((f) => ({ traco: [V(f.x, f.y, -(h + 126)), V(f.x, f.y, -(h + 72))] }))],
    }, { vezes: 1, leva: comps.map((c) => medida(3.5, c)) });
  }
  const chao = [...base.map((b) => mad(b)), ...baixoC.map((c) => pl(c)), ...pes.map((q) => ({ geo: q.geo, tipo: PLASTICO, m: q.m }))];
  // 4. Laterais (e costas) entram por cima
  const sobe = 150;
  passo({
    alt: T("Pôr a fila de baixo no sítio e encaixar as laterais por cima.", "Put the bottom run in place and drop the sides in from above."),
    objetos: [...chao, ...[...lat, ...costas].map((b) => mad(b, mover(0, 0, sobe)))],
    marcas: lat.flatMap(([o, s]) => [{ seta: [[o[0] + t / 2, D, sobe + ZP - 8], [o[0] + t / 2, D, ZP + 34]] }]),
  });
  // 5. Aparafusar as laterais
  const ladoP = (z, dz) => [
    ...[D - ff[0], ff[1]].flatMap((y) => [{ q: [0, y, z(ff[2])], d: [1, 0, 0] }, { q: [W, y, z(ff[2])], d: [-1, 0, 0] }]),
    ...(M === 2 ? [D - fi[1], fi[2]] : []).flatMap((y) => [{ q: [L - fi[0], y, z(fi[3])], d: [1, 0, 0] }, { q: [L + fi[0], y, z(fi[3])], d: [-1, 0, 0] }]),
  ];
  const solto = (f, r = 45) => ({ geo: prego, tipo: METAL, m: porParafuso(f.q.map((x, k) => x - f.d[k] * (r + comp)), f.d) });
  const risca = (f, r = 45) => ({ traco: [f.q.map((x, k) => x - f.d[k] * r), f.q] });
  const lp = ladoP((z) => z);
  passo({
    alt: T("Aparafusar as laterais: por fora nas pontas, por dentro nas do meio.", "Screw the sides: from outside at the ends, from inside in the middle."),
    objetos: [...chao, ...[...lat, ...costas].map((b) => mad(b)), ...lp.map((f) => solto(f))], marcas: lp.map((f) => risca(f)),
  }, { leva: [medida(3.5, comp)] });
  // 6. A fila de cima desce sobre as laterais
  const corpo = [...chao, ...[...lat, ...costas].map((b) => mad(b))], topo = (dz) => [...tampo.map((b) => mad(b, mover(0, 0, dz))), ...cimaC.map((c) => pl(c, mover(0, 0, dz)))];
  const lc = ladoP((z) => H - z);
  passo({
    alt: T("Baixar a fila de cima sobre as laterais.", "Lower the top run onto the sides."),
    objetos: [...corpo, ...topo(130)], marcas: lat.map(([o]) => ({ seta: [[o[0] + t / 2, D, H + 130 - ZP - 30], [o[0] + t / 2, D, H - ZP + 8]] })),
  });
  passo({
    alt: T("Aparafusar as laterais em cima, como em baixo.", "Screw the sides at the top, as at the bottom."),
    objetos: [...corpo, ...topo(0), ...lc.map((f) => solto(f))], marcas: lc.map((f) => risca(f)),
  }, { leva: [medida(3.5, comp)] });
  if (costas.length) {
    const cf = [0, 1].slice(0, M).flatMap((i) => [i * L + fc[0], i * L + L / 2, (i + 1) * L - fc[0]]).flatMap((x) => [fc[1], H - fc[1]].map((z) => ({ q: [x, 0, z], d: [0, 1, 0] })));
    passo({
      alt: T("Por trás, aparafusar as costas em baixo e em cima.", "From behind, screw the back panels at the bottom and the top."), de: [-0.62, -1, 0.5],
      objetos: [...corpo, ...topo(0), ...cf.map((f) => solto(f))], marcas: cf.map((f) => risca(f)),
    }, { leva: [medida(3.5, comp)] });
  }
  // 7. Linhas de cima, calços e travamento madeira a madeira
  const calcos = e.impressao.find((x) => x.part === "calco")?.qtd || 0;
  if (calcos) {
    const g = geometria(await stl(v, "calco")), x = 200, y = D - 45, A = em.etiquetas.PARAMS[0][4];
    passo({
      alt: T("Onde um pé de cima não calha num conector, aparafusar antes um calço ao tampo.", "Where an upper foot does not land on a connector, first screw a spacer to the top."),
      objetos: [mad([[0, 0, 0], [420, D, t]]), { geo: g, tipo: PLASTICO, m: mover(x, y, t + 45) }, { geo: prego, tipo: METAL, m: porParafuso([x + A / 2, y + A / 2, t + 100 + comp], [0, 0, -1]) }],
      marcas: [{ seta: [[x + A / 2, y + A / 2, t + 42], [x + A / 2, y + A / 2, t + 2]] }, { nome: `calco ${calcos}×`, q: [x + A, y + A / 2, t + 47], d: [90, -30] }],
    }, { leva: [medida(3.5, comp)] });
  }
  if (dados.linhas > 1) {
    const inteiro = (dz, comPes) => [...(comPes ? corpo : [...base.map((b) => mad(b, mover(0, 0, dz))), ...baixoC.map((c) => pl(c, mover(0, 0, dz))), ...[...lat, ...costas].map((b) => mad(b, mover(0, 0, dz)))]), ...topo(dz)];
    passo({
      alt: T("Pousar a fila seguinte, já montada, em cima desta. Duas pessoas.", "Set the next row, already assembled, on top of this one. Two people."),
      objetos: [...inteiro(0, true), ...inteiro(H + 150)], marcas: [0, ...(M === 2 ? [L] : []), W].map((x) => ({ seta: [[x, D, H + 146], [x, D, H + 12]] })),
    });
    const longo = parafuso(40, 4, 8), z = H + p + t;
    const baixo = [0, 1].slice(0, M).flatMap((i) => [0.3, 0.7].map((r) => ({ q: [(i + r) * L, D * 0.6, z], d: [0, 0, -1] })));
    const meio = (M === 2 ? [0.35, 0.75] : []).map((r) => ({ q: [L - w - t, D * r, H + H * 0.62], d: [1, 0, 0] }));
    const p40 = (f) => ({ geo: longo, tipo: METAL, m: porParafuso(f.q.map((x, k) => x - f.d[k] * 85), f.d) });
    passo({
      alt: T("Travar madeira com madeira, com parafusos de 4 × 40 mm: a base de cada módulo ao tampo de baixo e as laterais vizinhas uma à outra.", "Lock wood to wood with 4 × 40 mm screws: each module's base to the top below, and neighbouring sides to each other."),
      objetos: [...inteiro(0, true), ...inteiro(H), ...[...baixo, ...meio].map(p40)], marcas: [...baixo, ...meio].map((f) => ({ traco: [f.q.map((x, k) => x - f.d[k] * 45), f.q] })),
    }, { leva: [medida(4, 40)] });
  }
  if (e.impressao.length && v.capas !== false && v.furos !== false) {
    const g = geometria(await stl(v, "capa")), c0 = baixoC.find((c) => c.lado === 0 && c.frente), y = D - ff[0];
    const corta = (b) => { const [o, s] = b, x1 = Math.min(o[0] + s[0], 190), y0 = Math.max(o[1], D - 150), z1 = Math.min(o[2] + s[2], 130); return x1 > o[0] && z1 > o[2] ? [mad([[o[0], y0, o[2]], [x1 - o[0], o[1] + s[1] - y0, z1 - o[2]]])] : []; };
    passo({
      alt: T("No fim, tapar os parafusos à vista com as capas.", "Finally, cover the visible screws with the caps."), de: [-0.9, 0.75, 0.5],
      objetos: [...corta(base[0]), ...corta(lat[0]), pl(c0), { geo: g, tipo: PLASTICO, m: mover(-34, y, ff[2]).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)) }],
      marcas: [{ seta: [[-28, y, ff[2]], [-3, y, ff[2]]] }, { nome: "capa", q: [-34, y, ff[2] - 3], d: [70, 60] }],
    });
  }
}

// ---- Passos: cilindros e barrotes --------------------------------
async function passosPrumos(v, e) {
  const M = Math.max(...e.etiquetas.COMPOSICAO[0][2].map((l) => l[1].length)) > 1 ? 2 : 1;
  const L = 440, H = 320, W = M * L, bar = v.estilo === "barrotes", mini = { ...v, linhas: [[H, Array(M).fill(L)], [H, Array(M).fill(L)]], largura_total: W, altura_total: 2 * H, parede: false };
  const em = await echos(mini), pecas = separar(await stl(mini, "conectores"));
  const [D, t] = em.etiquetas.PARAMS[0], [, , zb] = em.etiquetas.APOIOS[0], [fb, fc, raio, hb, hc, hp, comp] = em.etiquetas.GUIA[0];
  const prego = parafuso(comp), ap = bar ? em.barrotes.map((b) => ({ geo: caixa(b), z: b[0][2] })) : em.cilindros.map((c) => ({ geo: cilindro(c), z: c[0][2] }));
  const tab = (k, m) => em.tabuas.filter(([o]) => Math.abs(o[2] - zb[k]) < 0.1).map((b) => ({ geo: caixa(b), tipo: MADEIRA, m }));
  const baixo = (k) => pecas.filter((c) => Math.abs(c.max[2] - zb[k]) < 0.1), cima = (k) => pecas.filter((c) => Math.abs(c.min[2] - zb[k] - t) < 0.1);
  const pl = (cs, m) => cs.map((c) => ({ geo: c.geo, tipo: PLASTICO, m }));
  const apoios = (j, m) => ap.filter((a) => (j < 0 ? a.z < 0 : a.z > zb[j] && a.z < zb[j + 1])).map((a) => ({ geo: a.geo, tipo: MADEIRA, m }));
  const nome = bar ? "encaixe" : "flange", ps = (cs, fs, z) => cs.flatMap((c) => fs.map(([x, y]) => [c.meio[0] + x, c.meio[1] + y, z]));
  const prat = (k) => [...tab(k), ...pl(baixo(k)), ...pl(cima(k))];

  // a peça da frente que fica mais à direita (1) ou mais à esquerda (-1) no desenho
  const canto = (cs, s) => cs.filter((c) => c.meio[1] > D / 2).sort((a, b) => s * (a.meio[0] - b.meio[0]))[0];
  // 1 e 2. Peças nas prateleiras: a de baixo e as do meio
  const monta = (k, nb) => {
    const c = cima(k), b = baixo(k), zc = zb[k] + t, fb1 = ps(b, fb, zb[k]), fc1 = ps(c, fc, zc), hh = c[0].max[2] - c[0].min[2], hbx = b[0].max[2] - b[0].min[2];
    return {
      objetos: [...tab(k), ...pl(c, mover(0, 0, 70)), ...pl(b, mover(0, 0, -90)),
        ...fc1.map((q) => ({ geo: prego, tipo: METAL, m: porParafuso([q[0], q[1], zc + 70 + hh + 30 + comp], [0, 0, -1]) })),
        ...fb1.map((q) => ({ geo: prego, tipo: METAL, m: porParafuso([q[0], q[1], zb[k] - 90 - hbx - 30 - comp], [0, 0, 1]) }))],
      marcas: [...fc1.map((q) => ({ traco: [[q[0], q[1], zc + 98 + hh], q] })), ...fb1.filter((q) => q[1] > D / 2).map((q) => ({ traco: [[q[0], q[1], zb[k] - 118 - hbx], q] })),
        { nome, q: [canto(c, 1).min[0], canto(c, 1).meio[1], zc + 72], d: [45, 8] }, { nome: nb, q: [canto(b, -1).max[0], canto(b, -1).meio[1], zb[k] - 92], d: [-45, 8] }],
      margem: 0.1,
    };
  };
  const mPar = [medida(3.5, comp)], peAlto = e.impressao.some((x) => x.part === "ponteira" && x.qtd);   // de madeira; os baixos são impressos
  passo({ alt: T("Prateleira de baixo: aparafusar as peças por cima e por baixo das tábuas.", "Bottom shelf: screw the parts above and below the boards."), ...monta(0, peAlto ? nome : v.pes ? "pe_baixo" : "pe") }, { vezes: 1, leva: mPar });
  // Pormenor: como a peça de cima fica em relação à de baixo
  {
    const x0 = M === 2 ? L : Math.min(...cima(1).map((c) => c.meio[0])), y0 = cima(1).find((c) => c.meio[1] > D / 2 && Math.abs(c.meio[0] - x0) < 5).meio[1], perto = (c) => c.meio[1] > D / 2 && Math.abs(c.meio[0] - x0) < 5;
    const c = cima(1).filter(perto), b = baixo(1).filter(perto), y1 = Math.max(0, D - 140);
    const bocado = (x, l) => ({ geo: caixa([[x, y1, zb[1]], [l, D - y1, t]]), tipo: MADEIRA });
    passo({
      alt: bar ? T("Os dois encaixes ficam iguais, sem rodar, com o furo do lado virado para o meio da prateleira. Os entalhes acertam com a junta das tábuas.", "Both sockets sit the same way, not turned, with the side hole facing the middle of the shelf. The notches line up with the joint between boards.")
        : T("A flange de cima fica rodada 90° em relação à de baixo, para os parafusos não chocarem. Os entalhes acertam com a junta das tábuas.", "The upper flange is turned 90° from the lower one, so the screws do not meet. The notches line up with the joint between boards."),
      de: [0.5, 1, 0.75], margem: 0.12,
      objetos: [...(M === 2 ? [bocado(x0 - 130, 129.5), bocado(x0 + 0.5, 129.5)] : [bocado(0, 230)]), ...pl(c, mover(0, 0, 55)), ...pl(b, mover(0, 0, -75))],
      marcas: [{ traco: [[x0, y0, zb[1] + t + 52], [x0, y0, zb[1] + t]] }, { traco: [[x0, D, zb[1]], [x0, D, zb[1] - 74]] }, ...(bar ? [] : [{ roda: [x0, y0, zb[1] + t + 58] }])],
    });
  }
  passo({ alt: T("Prateleiras do meio: a mesma peça por cima e por baixo. A do topo só leva peças por baixo.", "Middle shelves: the same part above and below. The top one only takes parts below."), ...monta(1, nome) }, { leva: mPar });
  // Pés: o apoio curto, com a ponteira, na prateleira de baixo
  const pes = peAlto ? [...apoios(-1), ...pl(pecas.filter((c) => c.max[2] < zb[0] - 40 && c.min[2] < -40))] : [];
  if (peAlto) {
    const pt = pecas.filter((c) => c.min[2] <= -em.etiquetas.PES[0] + 0.1), h = em.etiquetas.PES[0];
    const lad = pt.map((c) => { const s = c.meio[1] > D / 2 ? 1 : -1; return { q: [c.meio[0], c.meio[1] - s * raio, -h + hp - 190], d: [0, s, 0] }; }).filter((f) => f.d[1] < 0);
    lad.push(...baixo(0).filter((c) => c.meio[1] < D / 2).map((c) => ({ q: [c.meio[0], c.meio[1] + raio, zb[0] - hb], d: [0, -1, 0] })));
    passo({
      alt: T("Pés: os apoios curtos entram por baixo, com uma ponteira na ponta. Um parafuso em cada peça.", "Feet: the short posts go in from below, with a tip at the end. One screw in each part."),
      de: [0.62, 1, 0.3], objetos: [...prat(0), ...apoios(-1, mover(0, 0, -100)), ...pl(pt, mover(0, 0, -190)), ...lad.map((f) => ({ geo: prego, tipo: METAL, m: porParafuso(f.q.map((x, k) => x - f.d[k] * (35 + comp)), f.d) }))],
      marcas: [...pt.filter((c) => c.meio[1] > D / 2).flatMap((c) => [{ seta: [[c.meio[0], c.meio[1], -103], [c.meio[0], c.meio[1], -48]] }]), ...lad.map((f) => ({ traco: [f.q.map((x, k) => x - f.d[k] * 35), f.q] })),
        { nome: "ponteira", q: [canto(pt, 1).min[0], canto(pt, 1).meio[1], -h - 182], d: [40, 20] }], margem: 0.09,
    }, { leva: mPar });
    pes.length = 0;
    pes.push(...apoios(-1), ...pl(pt));
  }
  const xs = [...new Set(cima(0).map((c) => Math.round(c.meio[0] * 10) / 10))], yf = Math.max(...cima(0).map((c) => c.meio[1]));
  // Apoios nos copos
  passo({
    alt: T("Pousar os apoios nos copos, até ao fundo.", "Set the posts in the cups, right to the bottom."),
    objetos: [...pes, ...prat(0), ...apoios(0, mover(0, 0, 110))], marcas: xs.map((x) => ({ seta: [[x, yf, zb[0] + t + 108], [x, yf, zb[0] + t + 40]] })),
  });
  // Prateleira seguinte
  passo({
    alt: T("Baixar a prateleira seguinte sobre os apoios. Duas pessoas.", "Lower the next shelf onto the posts. Two people."),
    objetos: [...pes, ...prat(0), ...apoios(0), ...[...tab(1, mover(0, 0, 110)), ...pl(baixo(1), mover(0, 0, 110)), ...pl(cima(1), mover(0, 0, 110))]],
    marcas: xs.map((x) => ({ seta: [[x, yf, zb[1] + 70], [x, yf, zb[1] + 6]] })),
  });
  // Um parafuso por copo, virado para dentro
  const lados = cima(0).flatMap((c) => { const s = c.meio[1] > D / 2 ? 1 : -1; return [zb[0] + t + hc, zb[1] - hb].map((z) => ({ q: [c.meio[0], c.meio[1] - s * raio, z], d: [0, s, 0] })); });
  passo({
    alt: T("Um parafuso em cada copo, no furo virado para o meio da prateleira.", "One screw in each cup, in the hole facing the middle of the shelf."),
    objetos: [...pes, ...prat(0), ...apoios(0), ...prat(1), ...lados.map((f) => ({ geo: prego, tipo: METAL, m: porParafuso(f.q.map((x, k) => x - f.d[k] * (40 + comp)), f.d) }))],
    marcas: lados.map((f) => ({ traco: [f.q.map((x, k) => x - f.d[k] * 40), f.q] })),
  }, { leva: mPar });
}

// ---- Passos: prateleiras corridas ---------------------------------
async function passosCorridas(v, e) {
  const M = Math.max(...e.etiquetas.COMPOSICAO[0][2].map((l) => l[1].length)) > 1 ? 2 : 1;
  const L = 440, H = 320, W = M * L, mini = { ...v, linhas: [[H, Array(M).fill(L)], [H, Array(M).fill(L)]], largura_total: W, altura_total: 2 * H, parede: false, pes: false, rodape: false };
  const em = await echos(mini), pecas = separar(await stl(mini, "conectores"));
  const [D, t, , p] = em.etiquetas.PARAMS[0], [, , zb] = em.etiquetas.APOIOS[0], [fp, fa, [fy, zf, zi], mg, comp, compPe] = em.etiquetas.GUIA[0];
  const prego = parafuso(comp), mad = (b, m) => ({ geo: caixa(b), tipo: MADEIRA, m }), pl = (c, m) => ({ geo: c.geo, tipo: PLASTICO, m });
  const tab = (k) => em.tabuas.filter(([o, q]) => q[2] === t && Math.abs(o[2] - zb[k]) < 0.1);
  const div = (j) => em.tabuas.filter(([o, q]) => q[0] === t && o[2] > zb[j] && o[2] < zb[j + 1]);
  const con = (k) => pecas.filter((c) => c.min[2] < zb[k] + t / 2 && c.max[2] > zb[k] + t / 2);
  const prat = (k, m) => [...tab(k).map((b) => mad(b, m)), ...con(k).map((c) => pl(c, m))];
  const eixos = M === 2 ? [mg, L, W - mg] : [mg, W - mg], ys = [fy, D - fy], ponta = (i) => i === 0 || i === eixos.length - 1;
  // que peça é cada conector: as da ponta têm espelho, as do meio servem à frente e atrás
  const nome = (c, k) => {
    const sx = c.meio[0] > W - L / 4 ? 1 : 0, meio = !sx && c.meio[0] > L / 4, sy = c.meio[1] > D / 2 ? 1 : 0, dupla = k > 0 && k < 2;
    return meio ? (dupla ? "cruz" : "te") : (dupla ? "lado" : "ponta") + ((sx + sy + (dupla ? 0 : k ? 1 : 0)) % 2 ? "_espelho" : "");
  };
  const solto = (f, r = 45, g = prego, c = comp) => ({ geo: g, tipo: METAL, m: porParafuso(f.q.map((x, k) => x - f.d[k] * (r + c)), f.d) });
  const risca = (f, r = 45) => ({ traco: [f.q.map((x, k) => x - f.d[k] * r), f.q] });
  const mPar = [medida(3.5, comp)];

  // 1. Os conectores entram pela aresta da prateleira, por trás e pela frente
  const abre = (c) => (c.meio[1] > D / 2 ? 160 : -160);
  passo({
    alt: T("Empurrar os conectores para a aresta da prateleira, por trás e pela frente. Nas prateleiras do meio têm uma manga para cima e outra para baixo.", "Push the connectors onto the edge of the shelf, from behind and from the front. On the middle shelves they have a sleeve pointing up and another pointing down."),
    objetos: [...tab(1).map((b) => mad(b)), ...con(1).map((c) => pl(c, mover(0, abre(c), 0)))],
    marcas: [...eixos.flatMap((x) => [{ seta: [[x, D + 104, zb[1] + t / 2], [x, D + 14, zb[1] + t / 2]] }, { seta: [[x, -104, zb[1] + t / 2], [x, -14, zb[1] + t / 2]] }]),
      ...con(1).filter((c) => c.meio[1] > D / 2).map((c) => ({ nome: nome(c, 1), q: [c.meio[0], c.max[1] + 160, c.max[2]], d: [c.meio[0] > W / 2 ? -30 : 30, -55] }))],
    margem: 0.1,
  });
  // 2. Aparafusar por baixo: pela placa do pé na prateleira do chão, pelas abas nas outras
  const k2 = v.pes ? 1 : 0;
  const porBaixo = (k) => eixos.flatMap((x, i) => (k === 0 ? (ponta(i) ? [x + (i ? -1 : 1) * (fp[0] - mg)] : [x - fp[0], x + fp[0]]) : ponta(i) ? [x + (i ? -1 : 1) * fa[0]] : [x - fa[0], x + fa[0]]))
    .flatMap((x) => ys.map((y) => ({ q: [x, y, zb[k] - p], d: [0, 0, 1] })));
  const f2 = porBaixo(k2);
  passo({
    alt: T(`Aparafusar cada conector à prateleira, por baixo, com parafusos de 3,5 × ${comp} mm. É mais fácil com a prateleira virada ao contrário.`, `Screw each connector to the shelf from below, with 3.5 × ${comp} mm screws. It is easier with the shelf turned upside down.`),
    de: [0.62, 1, -0.62], objetos: [...prat(k2), ...f2.map((f) => solto(f, k2 ? 70 : 45))], marcas: f2.map((f) => risca(f, k2 ? 70 : 45)), margem: 0.09,
  }, { leva: mPar });
  // 3. Pés, só na prateleira do chão
  const pes = [];
  if (v.pes) {
    const h = e.etiquetas.PES[0], tras = e.etiquetas.PES_TRAS?.[0];
    const g1 = geometria(await stl(v, "pe_simples")), g2 = M === 2 && geometria(await stl(v, "pe_duplo"));
    const t1 = tras && geometria(await stl(v, "pe_simples_tras")), t2 = tras && M === 2 && geometria(await stl(v, "pe_duplo_tras"));
    const furos = [];
    eixos.forEach((x, i) => ys.forEach((y, sy) => {
      const recuado = tras && sy === 0, yy = recuado ? tras[0] : y, z = recuado ? tras[1] : 0, s = i === eixos.length - 1 ? -1 : 1;
      pes.push({ geo: ponta(i) ? (recuado ? t1 : g1) : recuado ? t2 : g2, m: mover(x, yy, z).multiply(new THREE.Matrix4().makeScale(s, 1, -1)), q: [x, yy, z], nome: `pe_${ponta(i) ? "simples" : "duplo"}${recuado ? "_tras" : ""}` });
      for (const fx of ponta(i) ? [x + s * (fp[0] - mg)] : [x - fp[0], x + fp[0]]) furos.push({ q: [fx, yy, -h + 4], d: [0, 0, 1], comp: recuado ? tras[2] : compPe });
    }));
    const comps = [...new Set(furos.map((f) => f.comp))], desce = mover(0, 0, -80);
    passo({
      alt: T(`Só na prateleira do chão: aparafusar os pés por dentro, através da placa do conector${tras ? `: os da frente com parafusos de 3,5 × ${compPe} mm e os de trás, recuados por causa do rodapé, com parafusos de 3,5 × ${tras[2]} mm` : `, com parafusos de 3,5 × ${compPe} mm`}.`,
        `Bottom shelf only: screw the feet on from inside, through the connector plate${tras ? `: the front ones with 3.5 × ${compPe} mm screws and the back ones, set forward to clear the skirting board, with 3.5 × ${tras[2]} mm screws` : `, with 3.5 × ${compPe} mm screws`}.`),
      de: [0.62, 1, -0.62], margem: 0.09,
      objetos: [...prat(0), ...pes.map((q) => ({ geo: q.geo, tipo: PLASTICO, m: desce.clone().multiply(q.m) })), ...furos.map((f) => ({ geo: parafuso(f.comp), tipo: METAL, m: porParafuso([f.q[0], f.q[1], f.q[2] - 80 - 60 - f.comp], f.d) }))],
      marcas: [...pes.map((q) => ({ seta: [[q.q[0], q.q[1], q.q[2] - 76], [q.q[0], q.q[1], q.q[2] - 10]] })), ...furos.map((f) => ({ traco: [[f.q[0], f.q[1], f.q[2] - 136], [f.q[0], f.q[1], f.q[2] - 82]] })),
        ...[...new Set(pes.map((q) => q.nome))].map((n, i) => { const q = pes.filter((x) => x.nome === n).at(-1); return { nome: n, q: [q.q[0], q.q[1], q.q[2] - 80 - h / 2], d: [i % 2 ? -40 : 40, 50] }; })],
    }, { vezes: 1, leva: comps.map((c) => medida(3.5, c)) });
  }
  const chao = [...prat(0), ...pes.map((q) => ({ geo: q.geo, tipo: PLASTICO, m: q.m }))];
  // 4. Divisórias nas mangas
  passo({
    alt: T("Pôr a prateleira de baixo no sítio e encaixar as divisórias nas mangas, por cima.", "Put the bottom shelf in place and drop the dividers into the sleeves from above."),
    objetos: [...chao, ...div(0).map((b) => mad(b, mover(0, 0, 150)))], marcas: eixos.map((x) => ({ seta: [[x, D, zb[0] + t + 150], [x, D, zb[0] + t + 50]] })),
  });
  // 5. A prateleira seguinte desce sobre as divisórias
  passo({
    alt: T("Baixar a prateleira seguinte, já com os conectores, sobre as divisórias. Duas pessoas.", "Lower the next shelf, connectors already on, onto the dividers. Two people."),
    objetos: [...chao, ...div(0).map((b) => mad(b)), ...prat(1, mover(0, 0, 130))], marcas: eixos.map((x) => ({ seta: [[x, D, zb[1] + 100], [x, D, zb[1] + 6]] })),
  });
  // 6. Um parafuso por manga: por fora nas pontas, por dentro nas do meio
  const mangas = (j) => [zb[j] + t + p, zb[j + 1] - p].flatMap((z0, cima) => ys.flatMap((y) => [
    { q: [0, y, z0 + (cima ? -zf : zf)], d: [1, 0, 0] }, { q: [W, y, z0 + (cima ? -zf : zf)], d: [-1, 0, 0] },
    ...(M === 2 ? [{ q: [L + mg, y, z0 + (cima ? -zi : zi)], d: [-1, 0, 0] }] : [])]));
  const f6 = mangas(0);
  passo({
    alt: T("Aparafusar as divisórias, em baixo e em cima: um parafuso em cada manga, por fora nas pontas e por dentro nas do meio.", "Screw the dividers, bottom and top: one screw in each sleeve, from outside at the ends and from inside in the middle."),
    objetos: [...chao, ...div(0).map((b) => mad(b)), ...prat(1), ...f6.map((f) => solto(f))], marcas: f6.map((f) => risca(f)),
  }, { leva: mPar });
  // 7. Até ao topo
  passo({
    alt: T("Repetir até ao topo: divisórias, prateleira, parafusos. A prateleira do topo só leva conectores virados para baixo.", "Repeat to the top: dividers, shelf, screws. The top shelf only takes connectors facing down."),
    objetos: [...chao, ...div(0).map((b) => mad(b)), ...prat(1), ...div(1).map((b) => mad(b)), ...prat(2, mover(0, 0, 130))], marcas: eixos.map((x) => ({ seta: [[x, D, zb[2] + 100], [x, D, zb[2] + 6]] })),
  });
  if (e.impressao.length && v.capas !== false && v.furos !== false) {
    const g = geometria(await stl(v, "capa")), c0 = con(0).find((c) => c.meio[0] < L / 4 && c.meio[1] > D / 2), y = D - fy, z = zb[0] + t + p + zf;
    const corta = (b) => { const [o, q] = b, x1 = Math.min(o[0] + q[0], 190), y0 = Math.max(o[1], D - 150), z1 = Math.min(o[2] + q[2], 130); return x1 > o[0] && z1 > o[2] ? [mad([[o[0], y0, o[2]], [x1 - o[0], o[1] + q[1] - y0, z1 - o[2]]])] : []; };
    passo({
      alt: T("No fim, tapar os parafusos à vista com as capas.", "Finally, cover the visible screws with the caps."), de: [-0.9, 0.75, 0.5],
      objetos: [...corta(tab(0)[0]), ...corta(div(0)[0]), pl(c0), { geo: g, tipo: PLASTICO, m: mover(-34, y, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)) }],
      marcas: [{ seta: [[-28, y, z], [-3, y, z]] }, { nome: "capa", q: [-34, y, z - 3], d: [70, 60] }],
    });
  }
}

// ---- A estante pedida ---------------------------------------------
const FERRAMENTAS = [
  [T("Chave de fendas", "Screwdriver"), '<path d="M50 8v42M44 50h12l3 8v26a9 9 0 0 1-18 0V58z"/>'],
  [T("Berbequim, broca de 2,5 mm", "Drill, 2.5 mm bit"), '<path d="M14 26h46v22H42l6 34H28l-4-34H14zM60 31h10v12H60zM70 37h24M36 54l10-1"/>', "Ø 2,5"],
  [T("Fita métrica", "Tape measure"), '<path d="M12 30h48a8 8 0 0 1 8 8v40H20a8 8 0 0 1-8-8zM68 66h24v12H68M76 66v5M84 66v5"/><circle cx="38" cy="54" r="11"/>'],
  [T("Lápis", "Pencil"), '<path d="M18 82l5-19 44-44 14 14-44 44zM23 63l14 14M60 26l14 14"/>'],
  [T("Nível", "Spirit level"), '<path d="M6 38h88v26H6zM38 44h24v14H38zM46 44v14M54 44v14"/><circle cx="50" cy="51" r="2.5"/>'],
];
// Canto: prender uma estante à outra com as uniões. geo: a peça, com a aresta onde as duas
// estantes se tocam no eixo z; a ponta da primeira é o plano x = 0, para trás (y < 0).
async function passosCanto(v, [ang, , zs, d], t, w, geo) {
  if (!geo) return;
  const fi = ((180 - ang) * Math.PI) / 180, R = new THREE.Matrix4().makeRotationZ(fi), n = zs.length;
  const roda = ([x, y, z]) => [x * Math.cos(fi) - y * Math.sin(fi), x * Math.sin(fi) + y * Math.cos(fi), z];
  const de = [0.55, 1, 0.5];
  if (["cilindros", "barrotes"].includes(v.estilo)) {
    const [sa, sb, tg, esp, comp] = d, tabua = caixa([[-420, -300, 0], [420, 300, t]]), baixo = mover(0, 0, -esp - 70);
    const furos = [sa + 9, sb - 9].flatMap((s) => [[-tg / 2 - 2, -s, 0], roda([tg / 2 + 2, -s, 0])]);
    passo({
      alt: T(`Juntar as duas estantes: aparafusar uma união por baixo das duas prateleiras, em cada nível, atrás do apoio da frente. ${n} ao todo.`, `Join the two shelves: screw a joining plate under both shelf boards at each level, behind the front post. ${n} in all.`),
      de: [0.5, 1, -0.6], espelho: true, margem: 0.08,
      objetos: [{ geo: tabua, tipo: MADEIRA }, { geo: caixa([[0, -300, 0], [420, 300, t]]), tipo: MADEIRA, m: R }, { geo, tipo: PLASTICO, m: baixo },
        ...furos.map(([x, y]) => ({ geo: parafuso(comp), tipo: METAL, m: porParafuso([x, y, -esp - 70 - 45 - comp], [0, 0, 1]) }))],
      marcas: [...furos.map(([x, y]) => ({ traco: [[x, y, -esp - 70 - 42], [x, y, 0]] })), { seta: [[0, -(sa + sb) / 2, -esp - 62], [0, -(sa + sb) / 2, -8]] }],
    }, { vezes: n, leva: [medida(3.5, comp)] });
    return;
  }
  const [s1, s2, hz, t1, t2, comp1, comp2] = d;
  const lat = (x0) => caixa([[x0, -230, -150], [t, 230, 300]]), l1 = lat(-w - t), l2 = lat(w);
  const zf = [-hz, hz];
  // 1) a peça serve de escantilhão: marcar e furar a lateral da segunda estante
  passo({
    alt: T(`Antes de encostar a segunda estante: encostar a união à lateral dela, à face da frente e por baixo do conector de cima, marcar os dois furos e furar a tábua com uma broca de 4 mm. Repetir em cada fila: ${n} ao todo.`, `Before placing the second shelf: hold the joining piece against its side panel, flush with the front and right under the connector above, mark the two holes and drill the board with a 4 mm bit. Repeat on each row: ${n} in all.`),
    de: [0.6, -1, 0.5], espelho: true, margem: 0.1,
    objetos: [{ geo: l2, tipo: MADEIRA, m: R }, { geo, tipo: PLASTICO }],
    marcas: zf.flatMap((z) => { const a = roda([-60, -s2, z]), b = roda([w + t + 50, -s2, z]); return [{ traco: [a, b] }]; }).concat([{ nome: "Ø 4", q: roda([-t2 - 2, -s2, hz]), d: [-60, -50] }]),
  }, { vezes: n });
  // 2) aparafusar a união à primeira estante, por fora
  passo({
    alt: T(`Aparafusar cada união à lateral da primeira estante, por fora, a meio da frente e por baixo do conector de cima.`, `Screw each joining piece to the side panel of the first shelf, from the outside, at the front and right under the connector above.`),
    de, espelho: true, margem: 0.1,
    objetos: [{ geo: l1, tipo: MADEIRA }, { geo, tipo: PLASTICO, m: mover(60, 0, 0) },
      ...zf.map((z) => ({ geo: parafuso(comp1), tipo: METAL, m: porParafuso([60 + t1 + 50 + comp1, -s1, z], [-1, 0, 0]) }))],
    marcas: [...zf.map((z) => ({ traco: [[60 + t1 + 48, -s1, z], [-w, -s1, z]] })), { seta: [[56, -s1 / 2, 0], [8, -s1 / 2, 0]] }],
  }, { vezes: n, leva: [medida(3.5, comp1)] });
  // 3) encostar a segunda estante e aparafusar por dentro dela
  passo({
    alt: T(`Encostar a segunda estante, aresta com aresta, e aparafusar por dentro dela, pelos furos da lateral, até à união.`, `Bring the second shelf up, edge to edge, and screw from inside it, through the holes in the side panel, into the joining piece.`),
    de: [-0.75, 1, 0.45], espelho: true, margem: 0.1,
    objetos: [{ geo: l1, tipo: MADEIRA }, { geo: l2, tipo: MADEIRA, m: R }, { geo, tipo: PLASTICO },
      ...zf.map((z) => ({ geo: parafuso(comp2), tipo: METAL, m: porParafuso(roda([w + t + 45 + comp2, -s2, z]), roda([-1, 0, 0])) }))],
    marcas: zf.map((z) => ({ traco: [roda([w + t + 43, -s2, z]), roda([w, -s2, z])] })),
  }, { vezes: n, leva: [medida(3.5, comp2)] });
}

function icone(d, alt, txt) {
  const s = svgEl("svg", { viewBox: "0 0 100 96", role: "img", "aria-label": alt, fill: "none", stroke: PRETO, "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" });
  s.innerHTML = d;
  return el("div", "item", el("div", "fig", s), txt || "");
}

async function guia() {
  const { v, seg, cor, loja } = lerEndereco();
  D3 = new Desenhador(cor);
  const fonte = await (async () => { for (const u of ["estante.scad", "../estante.scad"]) { const r = await fetch(u).catch(() => null); if (r?.ok) return r.text(); } throw new Error("estante.scad"); })();
  await pedir({ tipo: "scad", texto: fonte });
  await pedir({ tipo: "iniciar" });
  v.estilo ??= "tabuas";
  const cx = v.estilo === "tabuas", e1 = await echos(v), con = await stl(v, "conectores");
  // Canto: a segunda estante é outra corrida do modelo, com as mesmas filas; as listas somam-se
  const canto = e1.etiquetas.CANTO?.[0], l1 = e1.etiquetas.COMPOSICAO?.[0];
  const v2 = canto && l1 ? { ...v, canto_ang: 0, largura_total: seg.largura_total > 0 ? seg.largura_total : 1600, altura_total: l1[1],
    linhas: Array.isArray(seg.linhas) && seg.linhas.length === l1[2].length ? seg.linhas : l1[2].map((l) => [l[0], [0, 0]]) } : null;
  const e2 = v2 && await echos(v2), con2 = v2 && await stl(v2, "conectores"), e = e2 ? juntarEchos(e1, e2) : e1;
  const lugar = v2 && lugarSegunda(canto[1], e1.etiquetas.PARAMS[0][0], canto[0]);
  const M2 = v2 && new THREE.Matrix4().makeTranslation(lugar.x, lugar.y, 0).multiply(new THREE.Matrix4().makeRotationZ(lugar.roda));
  // sem a composição, para as peças soltas
  const so = Object.fromEntries(Object.entries(v).filter(([k]) => !CHAVES_COMPOSICAO.includes(k)));
  const [D, t] = e.etiquetas.PARAMS[0], hpes = e.etiquetas.PES?.[0] || 0, mods = e.modulos;
  const larg = Math.max(...mods.map((m) => m[0] + m[2])), alt = Math.max(...mods.map((m) => m[1] + m[3])) + hpes;
  const madeiraDe = (e) => [...e.tabuas.map((b) => ({ geo: caixa(b), o: b[0], s: b[1] })), ...e.barrotes.map((b) => ({ geo: caixa(b), o: b[0], s: b[1], apoio: true })),
    ...e.cilindros.map((c) => ({ geo: cilindro(c), o: [c[0][0] - c[1] / 2, c[0][1] - c[1] / 2, c[0][2]], s: [c[1], c[1], c[2]], apoio: true }))];
  const madeira = madeiraDe(e), madeira2 = e2 ? madeiraDe(e2) : [], mods2 = e2?.modulos || [];
  const larg2 = Math.max(0, ...mods2.map((m) => m[0] + m[2]));
  const letras = comLetras(e.corte.pecas);
  const letraDe = ({ s, apoio }) => {
    const medidas = [...s].sort((a, b) => b - a);
    return letras.find((c) => apoio === /^(cilindro|barrote)/.test(c.nome) && medidas.some((m) => Math.abs(m - c.a) < 0.06) && s.some((m) => Math.abs(m - c.b) < 0.06) &&
      (apoio || Math.abs(s[0] * s[1] * s[2] / t - c.a * c.b) < 60))?.letra;
  };
  for (const m of [...madeira, ...madeira2]) m.apoio = !!m.apoio, m.letra = letraDe(m);
  const partes = await pecasDaEstante(so, e);

  // Capa
  const f = folha("capa"), logo = el("div", "logo", $("#logo").content.cloneNode(true));
  f.append(logo, el("h1", "", T("Guia de montagem", "Assembly guide")), el("p", "medidas", `${n1(larg)}${v2 ? ` + ${n1(larg2)}` : ""} × ${n1(D)} × ${n1(alt)} mm`),
    figura({ alt: v2 ? T("As duas estantes montadas, em canto.", "The two shelves assembled around the corner.") : T("A estante montada.", "The assembled shelf."), espelho: true, razao: 1.05,
      objetos: [...madeira.map((m) => ({ geo: m.geo, tipo: MADEIRA })), { geo: geometria(con), tipo: PLASTICO },
        ...madeira2.map((m) => ({ geo: m.geo, tipo: MADEIRA, m: M2 })), ...(v2 ? [{ geo: geometria(con2), tipo: PLASTICO, m: M2 }] : [])] }));

  // Peças
  const g = folha();
  const lm = el("div", "lista madeiras");
  for (const c of letras) lm.append(el("div", "item", el("i", "", c.letra), el("span", "", `${n1(c.a)} × ${n1(c.b)}${/^barrote/.test(c.nome) ? ` × ${n1(v.bar_x ?? 30)}` : /^cilindro/.test(c.nome) ? "" : ` × ${n1(t)}`}`.replace(/^(.*) × (.*)$/, (x) => (/^cilindro/.test(c.nome) ? `${n1(c.a)} × Ø ${n1(c.b)}` : x))), el("strong", "", `${c.qtd}×`)));
  const lp = el("div", "lista");
  for (const p of partes) lp.append(el("div", "item", figura({ alt: `${p.part}.stl`, razao: 1.25, margem: 0.1, pixeis: 460, de: [0.7, 1, 0.8], objetos: [{ geo: p.geo, tipo: PLASTICO }] }), p.part, el("strong", "", `${p.qtd}×`)));
  const paraf = e.relatorio.map((l) => /PARAFUSOS (\d+(?:,\d+)?) x (\d+).*: (\d+)/.exec(l)).filter(Boolean).map((m) => [Number(m[1].replace(",", ".")), Number(m[2]), Number(m[3])]);
  const linhas = [...new Set(mods.map((m) => m[1]))].sort((a, b) => a - b);
  if (cx && linhas.length > 1) for (const mods of [e1.modulos, mods2]) {
    const vizinhos = mods.reduce((s, m) => s + mods.filter((k) => Math.abs(k[0] - m[0] - m[2]) < 0.1 && k[1] === m[1]).length, 0);
    paraf.push([4, 40, 2 * mods.filter((m) => m[1] > 0).length + 2 * vizinhos]);
  }
  const juntos = [];                                    // o mesmo parafuso em sítios diferentes conta uma vez
  for (const [d, c, q] of paraf) { const i = juntos.find((x) => x[0] === d && x[1] === c); if (i) i[2] += q; else juntos.push([d, c, q]); }
  const ls = el("div", "lista");
  for (const [d, c, q] of juntos) if (q) ls.append(el("div", "item", figura({ alt: T("Parafuso para madeira, de cabeça de embeber", "Countersunk wood screw"), razao: 2.6, margem: 0.08, pixeis: 460, de: [0, 1, 0.35], pontos: [[-22, 0, 0], [22, 0, 0]], objetos: [{ geo: parafuso(c, d, 2 * d), tipo: METAL, m: new THREE.Matrix4().makeRotationY(Math.PI / 2).multiply(mover(0, 0, c / 2)) }] }), medida(d, c), el("strong", "", `${q}×`)));
  const lf = el("div", "lista ferramentas", ...FERRAMENTAS.map(([a, d, x]) => icone(d, a, x && T(x, x.replace(",", ".")))));
  g.append(lm, lp, ls, lf);
  if (g.scrollHeight > g.clientHeight + 1) folha().append(ls, lf);   // muitas peças: o resto vai para outra folha

  // O que comprar e como cortar
  {
    const p = planoDeCorte(e.corte.pecas, loja), medidas = { t, cil_d: 28, bar_x: 30, bar_y: 50, ...v }, falta = grandes(p);
    let pg = folha(), resta = 235;                      // mm de altura livres na folha
    pg.append(el("ul", "compras", ...compras(p, medidas).map((x) => el("li", "", el("strong", "", `${x.n}×`), el("span", "", x.texto)))));
    if (falta) pg.append(el("p", "", falta));
    const loja2 = [area(p, medidas), T("Podes cortar a madeira tu ou pedir a uma carpintaria ou à loja. Se pedires à loja, conta com isto:", "You can cut the wood yourself, or ask a carpenter or the shop. If you ask the shop, keep in mind:"), ...naLoja(p, medidas)];
    pg.append(el("p", "", loja2.join(" ")));
    resta -= 18 * compras(p, medidas).length + (falta ? 12 : 0) + 8 + 6 * Math.ceil(loja2.join(" ").length / 95);
    for (const d of desenhos(p, medidas)) {
      const f = el("figure", "tabua");
      f.innerHTML = d.svg; f.prepend(el("figcaption", "", `${d.qtd}×`));
      const [, , l, a] = f.querySelector("svg").getAttribute("viewBox").split(" ").map(Number), alto = (172 * a) / l + 5;
      if (alto > resta) { pg = folha(); resta = 250; }
      pg.append(f); resta -= alto;
    }
  }

  // Passos
  if (cx) await passosCaixas(v, e, { linhas: linhas.length }); else if (v.estilo === "corridas") await passosCorridas(v, e); else await passosPrumos(v, e);
  meia = null;

  // Linha a linha, de baixo para cima; com canto, primeiro uma estante e depois a outra
  const filas = (e, madeira, con, larg) => {
  const topos = linhas.map((z, i) => (cx ? (linhas[i + 1] ?? Infinity) : i + 1 < linhas.length ? e.etiquetas.APOIOS[0][2][i + 1] + t + 60 : Infinity));
  const zMadeira = topos.map((z, i) => (cx || z === Infinity ? z : e.etiquetas.APOIOS[0][2][i + 1] + t - 1));
  const corte = (lim) => { const r = []; for (let i = 0; i < con.length; i += 9) if ((con[i + 2] + con[i + 5] + con[i + 8]) / 3 < lim + 0.01) for (let k = 0; k < 9; k++) r.push(con[i + k]); return new Float32Array(r); };
  let lin = null;
  const cantos = [0, larg].flatMap((x) => [0, D].flatMap((y) => [-hpes, alt - hpes].map((z) => [x, y, z])));
  linhas.forEach((_, i) => {
    if (i % 6 === 0) { const q = folha(); q.append((lin = el("div", linhas.length <= 3 ? "linhas uma" : "linhas"))); }
    const antes = i ? zMadeira[i - 1] : -Infinity, novas = madeira.filter((m) => m.o[2] >= antes - 0.01 && m.o[2] < zMadeira[i] - 0.01), velhas = madeira.filter((m) => m.o[2] < antes - 0.01);
    const vistas = new Set();
    lin.append(el("div", "linha", el("b", "", String(++nPasso)), figura({
      alt: T(`Fila ${i + 1}, a contar de baixo, com as letras das tábuas.`, `Row ${i + 1} from the bottom, with the board letters.`), espelho: true, razao: linhas.length === 3 ? 1.85 : linhas.length < 3 ? 1.2 : 1.05, margem: 0.03, pixeis: 1000, pontos: cantos,
      objetos: [...velhas.map((m) => ({ geo: m.geo, tipo: APAGADO })), ...novas.map((m) => ({ geo: m.geo, tipo: MADEIRA })), { geo: geometria(corte(topos[i])), tipo: PLASTICO }],
      marcas: novas.filter((m) => (m.o[1] + m.s[1] > D / 2 || (cx && m.s[1] === t)) && m.letra).map((m) => ({ letra: m.letra, q: [m.o[0] + m.s[0] / 2, m.o[1] + m.s[1], m.o[2] + m.s[2] / 2] }))
        .filter((m) => { const k = `${m.letra}${Math.round(m.q[0] / 60)},${Math.round(m.q[2] / 60)}`; return !vistas.has(k) && vistas.add(k); }),
    })));
  });
  };
  filas(e1, madeira, con, larg);
  if (v2) { filas(e2, madeira2, con2, larg2); await passosCanto(v, canto, t, e.etiquetas.PARAMS[0][2], partes.find((x) => x.part === "uniao")?.geo); meia = null; }

  // Parede
  const w = folha(), par = el("div", "parede");
  if (e.etiquetas.ESQUADRO?.[0][0].length) {
    const [onde0, furo, fs, comp, bucha, y0, esp] = e.etiquetas.ESQUADRO[0], onde = [...onde0, ...(e2?.etiquetas.ESQUADRO?.[0][0] || [])], fundo = cx && v.costas, gp = v.parede_g || 0;
    const geo = partes.find((x) => x.part === "esquadro").geo, yp = fundo ? -(t + 4 + gp) : 0, baixa = mover(0, 0, -75);
    meia = w;
    passo({
      alt: T(`Prender à parede: aparafusar cada esquadro por baixo da prateleira e depois à parede, com bucha. ${onde.length} ao todo.`, `Fix to the wall: screw each bracket to the underside of the shelf, then to the wall with a plug. ${onde.length} in all.`),
      de: [0.75, 1, -0.55], margem: 0.08,
      objetos: [{ geo: caixa([[-150, yp - 14, -210], [300, 14, 290]]), tipo: APAGADO }, ...(fundo ? [{ geo: caixa([[-120, -t, -170], [240, t, 169]]), tipo: MADEIRA }] : []),
        { geo: caixa([[-120, fundo ? -t : y0, 0], [240, 170, t]]), tipo: MADEIRA }, { geo, tipo: PLASTICO, m: baixa },
        ...fs.map(([x, y]) => ({ geo: parafuso(comp), tipo: METAL, m: porParafuso([x, y, -75 - esp - 45 - comp], [0, 0, 1]) })),
        { geo: parafuso(bucha, 5, 10), tipo: METAL, m: porParafuso([furo[0], esp + 60 + bucha, furo[1] - 75], [0, -1, 0]) }],
      marcas: [...fs.map(([x, y]) => ({ traco: [[x, y, -75 - esp - 42], [x, y, 0]] })), { traco: [[furo[0], esp + 58, furo[1] - 75], [furo[0], esp, furo[1] - 75]] }],
    }, { vezes: onde.length, leva: [medida(3.5, comp), medida(5, bucha)] });
    meia = null;
  }
  const des = (certo) => {
    const s = svgEl("svg", { viewBox: "0 0 300 420", role: "img", "aria-label": certo ? T("Certo: presa à parede em todos os níveis.", "Right: fixed to the wall at every level.") : T("Errado: sem estar presa, a estante pode tombar.", "Wrong: if not fixed, the shelf can fall over."), fill: "none", stroke: PRETO, "stroke-width": 4, "stroke-linejoin": "round" });
    const niveis = [90, 160, 230, 300, 370], movel = `<g${certo ? "" : ' transform="rotate(17 170 374)"'}>${niveis.map((y) => `<path fill="#fff" d="M74 ${y}h96v9H74z"/>`).join("")}<path d="M80 99v271M164 99v271"/>${certo ? niveis.slice(0, -1).map((y) => `<path stroke-width="7" d="M62 ${y + 34}V${y + 13}H98"/><path d="M44 ${y + 25}h18"/>`).join("") : ""}</g>`;
    s.innerHTML = `<path d="M56 30v349h224"/>${[...Array(12)].map((_, i) => `<path stroke-width="2" d="M56 ${50 + i * 28}l-18 16"/>`).join("")}${movel}${certo ? '<path stroke-width="9" d="M212 52l18 20 36-44"/>' : '<path stroke-width="9" d="M222 30l40 40M262 30l-40 40"/><path d="M205 120q36 20 46 62"/><path fill="#121212" d="M255 194l-13-14 18-4z"/>'}`;
    return el("figure", "fig", s);
  };
  par.append(el("b", "", String(++nPasso)), des(false), des(true));
  w.append(par);
  await Promise.all(prontas);
  $("#estado").textContent = T(`${folhas} folhas A4.`, `${folhas} A4 sheets.`);
  $("#imprimir").disabled = false;
}

// As peças impressas, desenhadas uma a uma: [{part, qtd, geo}]
async function pecasDaEstante(v, e) {
  const lista = e.impressao.filter((p) => p.qtd > 0), r = [];
  for (const p of lista) {
    let geo;
    // os cantos imprimem-se inclinados a 45° ou de pé: no desenho ficam como na estante
    const pos = await stl(v, p.part), m = new THREE.Matrix4();
    if (/^(canto|duplo)/.test(p.part)) {
      if (/frente/.test(p.part) || !v.costas) m.makeRotationX(-Math.PI / 2); else m.makeRotationX(-Math.PI / 4);
    }
    if (/^(ponta|lado|te|cruz)/.test(p.part)) m.makeRotationX(-Math.PI / 2);   // imprimem de pé
    if (p.part === "esquadro") m.makeRotationY(Math.PI / 2);   // deitado, na impressora
    geo = geometria(pos);
    geo.applyMatrix4(m);
    r.push({ ...p, geo });
  }
  return r;
}

$("#imprimir").onclick = () => print();
$("#voltar").onclick = () => { $("#voltar").href = `./?lang=${T("pt", "en")}${location.hash}`; };
guia().then(() => { document.body.dataset.pronto = "sim"; }).catch((err) => {
  console.error(err);
  $("#estado").textContent = T("O guia falhou.", "The guide failed.");
  $("#folhas").append(el("p", "erro", /float|WebGL/i.test(err.message) ? T("Este browser não consegue fazer os desenhos (falta-lhe WebGL 2).", "This browser cannot make the drawings (no WebGL 2).")
    : `${T("Não foi possível desenhar o guia desta estante", "Could not draw the guide for this shelf")}: ${err.message}`));
});
