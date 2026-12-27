// Quanto custa a estante, com os preços que a pessoa escreve. Contas sem DOM nem OpenSCAD,
// usadas na página e em teste/custos.mjs. Todos os preços são facultativos: null = por preencher.
//   tabua: euros por tábua ou, com porM2, por m² de peças; apoio: euros por unidade; kg: euros por kg de filamento; corte: euros por corte
export const PRECOS = ["tabua", "apoio", "kg", "corte"];
export const SEM_PRECOS = { tabua: null, apoio: null, kg: null, corte: null, porM2: false };
const MAXIMO = 10000;

// "12,50", "12.5" ou "12,50 €" -> número; vazio -> null; o resto ("1.250", "abc") -> NaN
export function lerPreco(texto) {
  const s = String(texto ?? "").replace(/[\s€]/g, "");
  if (!s) return null;
  const n = /^\d+([.,]\d{1,2})?$/.test(s) ? Number(s.replace(",", ".")) : NaN;
  return n <= MAXIMO ? n : NaN;
}

// No endereço e no ficheiro: "24.9xx20x0.5", vazio onde não há preço; "...xm2" se a madeira for ao m²
export const escreverPrecos = (p) => (PRECOS.some((k) => p[k] !== null) ? PRECOS.map((k) => p[k] ?? "").join("x") + (p.porM2 ? "xm2" : "") : "");
export function lerPrecos(texto) {
  const [, s, m] = /^(.*?)(xm2)?$/.exec(String(texto ?? "")) || [, "", ""], v = s.split("x").map(lerPreco);
  return v.length === PRECOS.length && !v.some(Number.isNaN) ? { ...Object.fromEntries(PRECOS.map((k, i) => [k, v[i]])), porM2: !!m } : { ...SEM_PRECOS };
}

// Volume de um STL binário fechado, em cm³: soma dos tetraedros de cada triângulo à origem
export function volumeStl(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = d.getUint32(80, true);
  let s = 0;
  for (let i = 0, o = 96; i < n; i++, o += 50) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => d.getFloat32(o + 4 * k, true));
    s += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return Math.abs(s) / 6000;
}
// PETG maciço. As paredes têm 3 a 4 mm, por isso o fatiador enche quase tudo com perímetros
export const DENSIDADE = 1.27;   // g/cm³

// n = {tabuas, m2, apoios, cortes, gramas (null = ainda não se sabe)}. Devolve as parcelas com preço
// e o total; "falta" são as que a estante precisa mas não têm preço (o corte é facultativo).
export function custos(n, p) {
  const todas = [["tabua", p.porM2 ? n.m2 : n.tabuas], ["apoio", n.apoios], ["corte", n.cortes], ["kg", n.gramas === null ? null : n.gramas / 1000]].filter(([, q]) => q !== 0);
  const parcelas = todas.filter(([k]) => p[k] !== null).map(([k, qtd]) => ({ k, qtd, preco: p[k], valor: qtd === null ? null : Math.round(qtd * p[k] * 100) / 100 }));
  return {
    parcelas, total: parcelas.reduce((s, x) => s + (x.valor ?? 0), 0), aCalcular: parcelas.some((x) => x.valor === null),
    falta: todas.filter(([k]) => k !== "corte" && p[k] === null).map(([k]) => k),
  };
}
