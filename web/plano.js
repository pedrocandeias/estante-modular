// O plano de corte em palavras e em desenho (SVG), para a página e para o guia.
import { T, LOCAL } from "./idioma.js";
import { areaTabuas, cortesNaLoja, LOJA } from "./corte.js";

const n1 = (x) => Number(x).toLocaleString(LOCAL, { maximumFractionDigits: 1, useGrouping: false });
const r1 = (x) => Math.round(x * 10) / 10;

// v: os parâmetros da estante. Devolve as frases "o que comprar"
export function compras(plano, v) {
  const { c, l, apoio } = plano.medidas, r = [];
  const { tabuas: t, apoios: a } = plano;
  if (t.n) r.push({ n: t.n, texto: T(`${t.n === 1 ? "tábua" : "tábuas"} de ${n1(c)} × ${n1(l)} mm, com ${n1(v.t)} mm de espessura`, `${t.n === 1 ? "board" : "boards"}, ${n1(c)} × ${n1(l)} mm, ${n1(v.t)} mm thick`) });
  if (a.n) r.push({ n: a.n, texto: v.estilo === "barrotes"
    ? T(`${a.n === 1 ? "barrote" : "barrotes"} de ${n1(v.bar_x)} × ${n1(v.bar_y)} mm, com ${n1(apoio)} mm de comprimento`, `${a.n === 1 ? "batten" : "battens"}, ${n1(v.bar_x)} × ${n1(v.bar_y)} mm, ${n1(apoio)} mm long`)
    : T(`${a.n === 1 ? "cilindro" : "cilindros"} de Ø ${n1(v.cil_d)} mm, com ${n1(apoio)} mm de comprimento`, `${a.n === 1 ? "dowel" : "dowels"}, Ø ${n1(v.cil_d)} mm, ${n1(apoio)} mm long`) });
  return r;
}

export const m2 = (x) => `${x.toLocaleString(LOCAL, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²`;
// Para as lojas que vendem ao m²
export function area(plano, v) {
  return T(`Se a loja vender ao m², são ${m2(areaTabuas(plano))} de tábua com ${n1(v.t)} mm de espessura, sem contar com o desperdício.`,
    `If the shop sells by the m², you need ${m2(areaTabuas(plano))} of ${n1(v.t)} mm board, not counting waste.`);
}

// Uma tábua (ou apoio) e os seus cortes. As medidas do comprimento vão em cada peça.
export function desenhoTabua(plano, comp, larg) {
  const esc = 1000 / comp, alt = larg * esc, p = [];
  p.push(`<rect class="sobra" x="0" y="0" width="1000" height="${r1(alt)}"/>`);
  for (const f of plano.faixas) for (const q of f.pecas) {
    const x = q.x * esc, y = f.y * esc, w = q.a * esc, h = (larg === f.b && plano.faixas.length === 1 ? larg : f.b) * esc;
    p.push(`<rect class="peca" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"/>`);
    const corpo = Math.min(34, h * 0.62, w / 3.2), linha = h > 62 && w > 90;
    p.push(`<text class="letra" x="${r1(x + w / 2)}" y="${r1(y + h / 2 + (linha ? -2 : corpo * 0.35))}" font-size="${r1(corpo)}">${q.letra}</text>`);
    if (linha) p.push(`<text x="${r1(x + w / 2)}" y="${r1(y + h / 2 + 24)}" font-size="${r1(Math.min(21, w / 7))}">${n1(q.a)} × ${n1(q.b)}</text>`);
  }
  const letras = [...new Set(plano.faixas.flatMap((f) => f.pecas.map((q) => q.letra)))].join(", ");
  return `<svg viewBox="-2 -2 1004 ${r1(alt + 4)}" role="img" aria-label="${T("Cortes desta tábua: peças", "Cuts on this board: parts")} ${letras}">${p.join("")}</svg>`;
}

// Desenhos de todas as tábuas diferentes: [{qtd, svg, apoio}]
export function desenhos(plano, v) {
  const { c, l, apoio } = plano.medidas, sec = v.estilo === "barrotes" ? v.bar_x : v.cil_d;
  return [...plano.tabuas.planos.map((p) => ({ qtd: p.qtd, svg: desenhoTabua(p, c, l), apoio: false })),
    ...plano.apoios.planos.map((p) => ({ qtd: p.qtd, svg: desenhoTabua({ faixas: p.faixas.map((f) => ({ ...f, b: Math.max(sec, apoio * 0.022), y: 0 })) }, apoio, Math.max(sec, apoio * 0.022)), apoio: true }))];
}

export function grandes(plano) {
  const g = [...plano.tabuas.grandes, ...plano.apoios.grandes];
  if (!g.length) return "";
  const m = g.map((p) => `${p.letra} (${n1(p.a)} × ${n1(p.b)} mm)`).join(", ");
  return T(`Não cabem nas medidas que escolheste: ${m}. Escolhe uma medida maior ou muda a estante.`, `These do not fit the sizes you chose: ${m}. Choose a larger size or change the shelf.`);
}

// O que saber se se pedir o corte à loja: frases, por ordem. Os limites são só um exemplo (LOJA)
export function naLoja(plano, v) {
  const r = [], { n, pequenas } = cortesNaLoja(plano), t = plano.tabuas.n, cm = LOJA.lado / 10;
  if (t) {
    r.push(T(`São ${n} ${n === 1 ? "corte" : "cortes"} em ${t} ${t === 1 ? "tábua" : "tábuas"}.`, `That is ${n} ${n === 1 ? "cut" : "cuts"} on ${t} ${t === 1 ? "board" : "boards"}.`)
      + (n > LOJA.cortes ? T(` Acima de ${LOJA.cortes}, pode ser preciso encomendar e marcar o dia.`, ` Above ${LOJA.cortes}, you may need to order ahead and set a date.`) : ""));
    r.push(T("As tábuas podem vender-se só inteiras: conta também com as sobras.", "Boards may only be sold whole, so allow for the offcuts too."));
  }
  if (pequenas.length) {
    const m = pequenas.map((p) => `${p.letra} (${n1(p.a)} × ${n1(p.b)} mm)`).join(", ");
    r.push(T(`A loja pode recusar peças com um lado inferior a ${cm} cm: ${m}.`, `The shop may refuse parts with a side under ${cm} cm: ${m}.`));
  }
  if (plano.apoios.n) {
    const b = v.estilo === "barrotes";
    r.push(T(`Também pode não cortar os ${b ? "barrotes" : "cilindros"}, por serem estreitos.`, `It may not cut the ${b ? "battens" : "dowels"} either, because they are narrow.`));
  }
  return r;
}
