// Contas para mudar uma composição sem a estragar: a estante mantém o tamanho e quem está
// ao lado compensa. Nas medidas, 0 é automática e "cubo" é igual à altura da linha.
const certas = (medidas) => medidas.every((v) => typeof v === "number" && v > 0);
const soma = (medidas) => medidas.reduce((a, b) => a + b, 0);
export const MINIMO = 150;   // abaixo disto o vizinho não encolhe mais

// Arredondam-se as arestas e não as medidas, para as que estavam alinhadas entre linhas
// continuarem alinhadas.
export function esticar(medidas, f) {
  let s = 0;
  return medidas.map((v) => {
    if (typeof v !== "number" || v === 0) return v;
    const antes = Math.round(s * f);
    s += v;
    return Math.max(1, Math.round(s * f) - antes);
  });
}

// Outra largura ou altura total: as medidas certas mudam na mesma proporção
export function escalar(comp, eixo, total) {
  const c = structuredClone(comp), f = total / comp[eixo];
  if (eixo === "largura_total") for (const l of c.linhas) l[1] = esticar(l[1], f);
  else esticar(c.linhas.map((l) => l[0]), f).forEach((a, j) => { c.linhas[j][0] = a; });
  c[eixo] = total;
  return c;
}

// Muda a medida i. Numa fila cheia e sem automáticas, a seguinte (ou a anterior, na última)
// fica com a diferença. Com degrau=true, encolher a última deixa a fila mais curta.
export function mudarMedida(medidas, i, nova, total, degrau = false) {
  const m = [...medidas], cheia = certas(m) && Math.abs(soma(m) - total) < 0.5, antes = m[i];
  m[i] = nova;
  if (!cheia || typeof nova !== "number" || nova === 0 || m.length < 2) return m;
  const ultima = i === m.length - 1;
  if (ultima && degrau && nova < antes) return m;
  const j = ultima ? i - 1 : i + 1, resto = m[j] + antes - nova;
  if (resto >= MINIMO) m[j] = resto;
  return m;
}

// Mais um módulo: ocupa o espaço livre ou, sem ele, divide ao meio o mais largo
export function juntarModulo(medidas, total) {
  if (!certas(medidas) || total - soma(medidas) >= MINIMO) return [...medidas, 0];
  const i = medidas.indexOf(Math.max(...medidas)), meio = Math.round(medidas[i] / 2);
  return [...medidas.slice(0, i), meio, medidas[i] - meio, ...medidas.slice(i + 1)];
}

// Dois módulos iguais em vez de um. Sem espaço livre para outro, o próprio divide-se em dois
// iguais: assim as arestas dos vizinhos não saem do sítio.
export const podeDuplicar = (medidas, i, total) => !certas(medidas) || total - soma(medidas) >= medidas[i] || medidas[i] >= 2 * MINIMO;
export function duplicarModulo(medidas, i, total) {
  const v = medidas[i], cabe = !certas(medidas) || total - soma(medidas) >= v, meio = Math.round(v / 2);
  return [...medidas.slice(0, i), ...(cabe ? [v, v] : [meio, v - meio]), ...medidas.slice(i + 1)];
}

export function trocar(lista, i, j) {
  const l = [...lista];
  [l[i], l[j]] = [l[j], l[i]];
  return l;
}

// Menos um módulo: o do lado fica com o espaço
export function tirarModulo(medidas, i) {
  const m = [...medidas], [v] = m.splice(i, 1);
  if (certas(medidas)) m[Math.min(i, m.length - 1)] += v;
  return m;
}

// Mais ou menos uma linha: as outras acertam a altura para a estante manter a que tinha
export function duplicarLinha(linhas, j) {
  const alturas = linhas.map((l) => l[0]);
  return comAlturas([...linhas.slice(0, j + 1), structuredClone(linhas[j]), ...linhas.slice(j + 1)], certas(alturas) ? soma(alturas) : 0);
}
export const juntarLinha = (linhas) => duplicarLinha(linhas, linhas.length - 1);
export function tirarLinha(linhas, j) {
  const alturas = linhas.map((l) => l[0]);
  return comAlturas(linhas.filter((_, i) => i !== j), certas(alturas) ? soma(alturas) : 0);
}
function comAlturas(linhas, total) {
  if (!total) return linhas;
  const a = linhas.map((l) => l[0]);
  return esticar(a, total / soma(a)).map((h, j) => [h, linhas[j][1]]);
}
