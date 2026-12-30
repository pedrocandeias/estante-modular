// Guardar uma estante num ficheiro e voltar a abri-la. O ficheiro é JSON, com todos os
// valores (e não só os diferentes dos de origem), para continuar igual se o modelo mudar.
const COR = /^#[0-9a-f]{6}$/i;

export function escrever({ valores, segunda, cor, passo, corte, custos, quando = new Date().toISOString() }) {
  return JSON.stringify({ programa: "STANT", versao: 1, guardado: quando, cor, passo, corte, custos: custos || undefined, parametros: valores, segunda }, null, 2) + "\n";
}

const medida = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0;
const linhaValida = (l) => Array.isArray(l) && l.length === 2 && medida(l[0]) && Array.isArray(l[1])
  && l[1].length > 0 && l[1].length <= 100 && l[1].every((x) => x === "cubo" || medida(x));

// defs: os parâmetros do modelo ({name, type}). Só passa o que o modelo conhece e com o tipo
// certo; o que faltar fica por conta de quem chama. Devolve null se não for um ficheiro destes.
export function ler(texto, defs) {
  let d;
  try { d = JSON.parse(texto); } catch { return null; }
  const p = d?.parametros;
  if (d?.programa !== "STANT" || !p || typeof p !== "object") return null;
  if (!Array.isArray(p.linhas) || !p.linhas.length || p.linhas.length > 100 || !p.linhas.every(linhaValida)) return null;
  const valores = { linhas: p.linhas };
  for (const { name, type } of defs) {
    if (name === "linhas" || !Object.hasOwn(p, name)) continue;
    const x = p[name];
    if (type === "number" ? typeof x === "number" && Number.isFinite(x) : typeof x === type) valores[name] = x;
  }
  if (!(valores.largura_total > 0) || !(valores.altura_total > 0)) return null;
  // a segunda estante de um canto: só a largura e os módulos, o resto é igual
  const s = d.segunda, segunda = s && s.largura_total > 0 && Array.isArray(s.linhas) && s.linhas.length === p.linhas.length && s.linhas.every(linhaValida)
    ? { largura_total: s.largura_total, linhas: s.linhas } : null;
  return { valores, segunda, cor: COR.test(d.cor) ? d.cor.toLowerCase() : null, passo: typeof d.passo === "string" ? d.passo : null, corte: typeof d.corte === "string" ? d.corte : null, custos: typeof d.custos === "string" ? d.custos : null };
}
