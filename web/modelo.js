// Lógica partilhada entre o browser (app.js) e o teste em node (teste/teste.mjs).
// Não mexe no DOM: só constrói argumentos para o OpenSCAD e lê o que ele escreve.
//
// Tudo o que é medida, quantidade ou lista vem do próprio estante.scad:
//   - valores por omissão  -> exportação "-o x.param" (customizer do OpenSCAD)
//   - lista de corte, impressão, parafusos -> echos do relatório
//   - tábuas da pré-visualização -> echos "TABUA" de part="tabuas"
//   - peças a imprimir     -> chaves do echo "IMPRESSÃO: nome=qtd ..."

export const SCAD = "/estante.scad";

// Valor no formato da linha de comandos do OpenSCAD (-D nome=valor)
export function valorScad(v) {
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return String(v);
  return JSON.stringify(String(v));
}

// Argumentos para correr o modelo com os parâmetros dados.
// saida: caminho no sistema de ficheiros do wasm; a extensão escolhe o formato.
export function argumentos(parametros, part, saida) {
  const args = [SCAD, "-o", saida];
  if (saida.endsWith(".stl")) args.push("--backend=manifold", "--export-format=binstl");
  for (const [nome, valor] of Object.entries(parametros)) {
    if (nome === "part") continue;
    args.push("-D", `${nome}=${valorScad(valor)}`);
  }
  if (part) args.push("-D", `part=${valorScad(part)}`);
  return args;
}

// JSON da exportação .param -> [{name, group, initial, type, caption}]
export function lerParametros(textoParam) {
  return JSON.parse(textoParam).parameters || [];
}

// Separa um echo do OpenSCAD: ECHO: "texto"  |  ECHO: "ETIQUETA", [dados]
function lerLinhaEcho(linha) {
  const m = linha.match(/^ECHO:\s*(.*)$/);
  if (!m) return null;
  const corpo = m[1].trim();
  // Só texto entre aspas
  const s = corpo.match(/^"((?:[^"\\]|\\.)*)"$/);
  if (s) return { texto: JSON.parse(`"${s[1]}"`) };
  // "ETIQUETA", valor (vetores do OpenSCAD são JSON válido com números e textos)
  const e = corpo.match(/^"([^"]*)",\s*(.*)$/);
  if (e) {
    let dados = null;
    try { dados = JSON.parse(e[2].replace(/\bundef\b/g, "null")); } catch { dados = e[2]; }
    return { etiqueta: e[1], dados };
  }
  return { texto: corpo };
}

// Lê o resultado de uma corrida (ficheiro .echo ou stderr) e organiza-o.
export function lerEchos(texto) {
  const relatorio = [];   // linhas de texto, pela ordem do modelo
  const tabuas = [];      // [[origem], [tamanho], veio]
  const etiquetas = {};   // outros echos com etiqueta (PARAMS, ...)
  for (const linha of texto.split(/\r?\n/)) {
    const e = lerLinhaEcho(linha.trim());
    if (!e) continue;
    if (e.etiqueta === "TABUA") tabuas.push(e.dados);
    else if (e.etiqueta) (etiquetas[e.etiqueta] ||= []).push(e.dados);
    else relatorio.push(e.texto);
  }
  return { relatorio, tabuas, etiquetas, ...interpretarRelatorio(relatorio) };
}

// Interpreta as linhas do relatório. O que não for reconhecido continua no
// relatório completo, que a página mostra tal como vem.
export function interpretarRelatorio(linhas) {
  const corte = { titulo: null, pecas: [], notas: [], modulos: null };
  const impressao = [];   // [{part, qtd}]
  const parafusos = [];   // linhas de texto
  let emCorte = false;
  for (const l of linhas) {
    if (/^LISTA DE CORTE/i.test(l)) { corte.titulo = l.replace(/:\s*$/, ""); emCorte = true; continue; }
    if (/^IMPRESS/i.test(l)) {
      emCorte = false;
      for (const m of l.replace(/^[^:]*:/, "").matchAll(/([\w$]+)\s*=\s*(\d+)/g))
        impressao.push({ part: m[1], qtd: Number(m[2]) });
      continue;
    }
    if (/^(PARAFUSO|CAPA)/i.test(l)) { emCorte = false; parafusos.push(l); continue; }
    if (emCorte && /^\s/.test(l)) {
      const mod = l.match(/módulos?:\s*(\d+)/i);
      if (mod) { corte.modulos = Number(mod[1]); corte.notas.push(l.trim()); continue; }
      // "  2 x base/tampo  392 x 296  (veio na vertical)"
      const p = l.match(/^\s*(\d+)\s*x\s+(.+?)\s{2,}([\d.]+)\s*x\s*([\d.]+)\s*(.*)$/);
      if (p) corte.pecas.push({ qtd: Number(p[1]), nome: p[2].trim(), a: Number(p[3]), b: Number(p[4]), nota: p[5].replace(/^\(|\)$/g, "").trim() });
      else corte.notas.push(l.trim());
      continue;
    }
    emCorte = false;
  }
  const dimensoes = linhas.find((l) => /^Estante:/i.test(l)) || null;
  return { corte, impressao, parafusos, dimensoes };
}

// Erros e avisos do OpenSCAD (asserts, sintaxe...)
export function lerErros(texto) {
  return texto.split(/\r?\n/).filter((l) => /^(ERROR|WARNING|TRACE)\b/.test(l.trim()));
}

// Mensagem legível de um assert falhado:
// ERROR: Assertion '(p >= 2)' failed: "paredes demasiado finas" in file ...
export function mensagemErro(linha) {
  const m = linha.match(/Assertion\s+'(.*?)'\s+failed(?::\s*"(.*?)")?/);
  if (m) return m[2] || `condição falhada: ${m[1]}`;
  return linha.replace(/^ERROR:\s*/, "");
}

// Lista final de peças a imprimir: as chaves do echo IMPRESSÃO, pela ordem do
// modelo, com a descrição de pecas.json (ou do comentário no topo do .scad).
// Peças marcadas "extra" em pecas.json entram mesmo sem quantidade no echo.
export function listaPecas(impressao, configPecas, scadTexto = "") {
  const desc = {};
  for (const m of scadTexto.matchAll(/^\/\/\s+"([\w]+)"\s{2,}(.+)$/gm)) desc[m[1]] = m[2].trim();
  const cfg = Object.fromEntries((configPecas || []).map((p) => [p.part, p]));
  const lista = impressao.map(({ part, qtd }) => ({
    part, qtd, descricao: cfg[part]?.descricao || desc[part] || "",
  }));
  // Uma peça que o .scad não conhece cairia no "else montagem()": só entra
  // se o nome aparecer no ficheiro.
  for (const p of configPecas || [])
    if (p.extra && !lista.some((x) => x.part === p.part) && scadTexto.includes(`"${p.part}"`))
      lista.push({ part: p.part, qtd: null, descricao: p.descricao || desc[p.part] || "" });
  return lista;
}
