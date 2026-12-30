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
  if (Array.isArray(v)) return JSON.stringify(v);   // listas (linhas, modulos): JSON é sintaxe válida do OpenSCAD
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
  const cilindros = [];   // [[centro da base], diâmetro, comprimento]
  const barrotes = [];    // [[origem], [tamanho], veio]
  const etiquetas = {};   // outros echos com etiqueta (PARAMS, ...)
  for (const linha of texto.split(/\r?\n/)) {
    const e = lerLinhaEcho(linha.trim());
    if (!e) continue;
    if (e.etiqueta === "TABUA") tabuas.push(e.dados);
    else if (e.etiqueta === "BARROTE") barrotes.push(e.dados);
    else if (e.etiqueta === "CILINDRO") cilindros.push(e.dados);
    else if (e.etiqueta) (etiquetas[e.etiqueta] ||= []).push(e.dados);
    else relatorio.push(e.texto);
  }
  const r = interpretarRelatorio(relatorio);
  // Linha máquina da lista de corte: ECHO: "CORTE", [qtd, "nome", comprimento, largura]
  if (etiquetas.CORTE)
    r.corte.pecas = etiquetas.CORTE.map(([qtd, nome, a, b]) => ({ qtd, nome, a, b, nota: "" }));
  const modulos = etiquetas.MODULO || [];   // [x, z, largura, altura]
  return { relatorio, tabuas, cilindros, barrotes, etiquetas, modulos, ...r };
}

// Interpreta as linhas do relatório. O que não for reconhecido continua no
// relatório completo, que a página mostra tal como vem.
export function interpretarRelatorio(linhas) {
  const corte = { titulo: null, pecas: [], notas: [], avisos: [], modulos: null, porModulo: false };
  const avisos = [];      // linhas "AVISO: ..." (por exemplo, prateleira que verga)
  const impressao = [];   // [{part, qtd}]
  const parafusos = [];   // linhas de texto (parafusos e capas)
  const contagens = {};   // "CAPAS: 102 ..." -> {CAPAS: 102}; "PARAFUSOS 3,5 x 16 (máx.): 192" -> {PARAFUSOS: 192}
  let emCorte = false;
  for (const l of linhas) {
    const cont = l.match(/^([A-ZÀ-Ý]{3,})\b[^:]*:\s*(\d+)/);
    if (cont) contagens[cont[1]] = Number(cont[2]);
    if (/^LISTA DE CORTE/i.test(l)) {
      corte.titulo = l.replace(/:\s*$/, "");
      corte.porModulo = /por m[óo]dulo/i.test(l);   // formato antigo: quantidades por módulo
      emCorte = true;
      continue;
    }
    if (/^AVISO\b/i.test(l)) { emCorte = false; avisos.push(l.replace(/^AVISO:?\s*/i, "")); continue; }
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
      if (/^\s*área/i.test(l)) { corte.notas.push(l.trim()); continue; }
      // "  2 x base/tampo  392 x 296  (veio na vertical)"
      const p = l.match(/^\s*(\d+)\s*x\s+(.+?)\s{2,}([\d.]+)\s*x\s*([\d.]+)\s*(.*)$/);
      if (p) corte.pecas.push({ qtd: Number(p[1]), nome: p[2].trim(), a: Number(p[3]), b: Number(p[4]), nota: p[5].replace(/^\(|\)$/g, "").trim() });
      // outra linha dentro da lista de corte (por ex. "sem costas: fixar a estante à parede")
      else corte.avisos.push(l.trim());
      continue;
    }
    emCorte = false;
  }
  const dimensoes = linhas.find((l) => /^Estante:/i.test(l)) || null;
  return { corte, impressao, parafusos, contagens, dimensoes, avisos };
}

// Duas estantes num canto: o modelo corre uma vez por cada uma e as listas somam-se. As tábuas,
// os módulos e as etiquetas ficam os da primeira; os da segunda vão à parte (ver web/app.js).
export function juntarEchos(a, b) {
  const somar = (xs, chave, novo) => {
    const r = [];
    for (const x of xs) {
      const k = chave(x), igual = r.find((y) => chave(y) === k);
      if (igual) igual.qtd += x.qtd; else r.push(novo ? novo(x) : { ...x });
    }
    return r;
  };
  const contada = (l) => { const m = l.match(/^(.*?)(\d+(?:[.,]\d+)?)(\D*)$/); return m ? { k: m[1] + "#" + m[3], antes: m[1], qtd: Number(m[2].replace(",", ".")), depois: m[3] } : { k: l, antes: l, qtd: NaN, depois: "" }; };
  const linhas = (xs) => somar(xs.map(contada), (x) => x.k).map((x) => (Number.isNaN(x.qtd) ? x.antes : `${x.antes}${Math.round(x.qtd * 100) / 100}${x.depois}`));
  const unicos = (xs) => [...new Set(xs)];
  return {
    ...a,
    relatorio: [...a.relatorio, "", "SEGUNDA ESTANTE", ...b.relatorio],
    corte: {
      ...a.corte,
      pecas: somar([...a.corte.pecas, ...b.corte.pecas], (p) => `${p.nome}|${p.a}|${p.b}`),
      notas: linhas([...a.corte.notas, ...b.corte.notas]),
      avisos: unicos([...a.corte.avisos, ...b.corte.avisos]),
      modulos: a.corte.modulos === null ? null : a.corte.modulos + (b.corte.modulos || 0),
    },
    impressao: somar([...a.impressao, ...b.impressao], (p) => p.part),
    parafusos: linhas([...a.parafusos, ...b.parafusos]),
    contagens: Object.fromEntries(unicos([...Object.keys(a.contagens), ...Object.keys(b.contagens)]).map((k) => [k, (a.contagens[k] || 0) + (b.contagens[k] || 0)])),
    avisos: unicos([...a.avisos, ...b.avisos]),
  };
}
// Onde fica a segunda estante de um canto, nas coordenadas da primeira: a ponta dela (x = 0)
// toca na ponta x da primeira pela aresta da frente (y = D), e as costas fazem o ângulo ang.
export function lugarSegunda(x, D, ang) {
  const a = (ang * Math.PI) / 180, r = D / Math.tan(a / 2);
  return { x: x + r - Math.cos(a) * r, y: Math.sin(a) * r, roda: Math.PI - a };
}

// Erros e avisos do OpenSCAD (asserts, sintaxe...)
export function lerErros(texto) {
  return texto.split(/\r?\n/).filter((l) => /^(ERROR|WARNING|TRACE)\b/.test(l.trim()));
}

// Mensagem legível de um assert falhado:
// ERROR: Assertion '(p >= 2)' failed: "paredes demasiado finas" in file ...
export function mensagemErro(linha) {
  // a mensagem pode ter aspas lá dentro ("canto"): vai até ao último '" in file'
  const m = linha.match(/Assertion\s+'(.*?)'\s+failed(?::\s*"(.*)"\s+in file\b|:\s*"(.*)")?/);
  if (m) return legivel(m[2] || m[3] || `condição falhada: ${m[1]}`);
  return linha.replace(/^ERROR:\s*/, "");
}

// Troca "[x, z, largura, altura]" por "880 × 440 mm (x=0, z=1560)" e resume
// listas longas do modelo ("[módulo, pé x0..x1]: [[...]]") nos módulos citados.
const VETOR4 = /\[\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\s*\]/g;
const fmtMod = (x, z, l, a) => `${l} × ${a} mm (x=${x}, z=${z})`;
export function legivel(texto) {
  const lista = String(texto).match(/^(.*?)\s*\[[^\]]*\]:\s*(\[\[.*)$/);
  if (lista) {
    const mods = [...new Set(modulosNaMensagem(lista[2]).map((q) => fmtMod(...q)))];
    return `${lista[1].replace(/[\s.;]+$/, "")}. Módulos: ${mods.join("; ")}.`;
  }
  return String(texto).replace(VETOR4, (_, x, z, l, a) => fmtMod(x, z, l, a));
}

// Lista final de peças a imprimir: as chaves do echo IMPRESSÃO, pela ordem do
// modelo, com a descrição de pecas.json (ou do comentário no topo do .scad).
// Peças marcadas "extra" em pecas.json entram mesmo sem quantidade no echo;
// "qtd_de": "CAPAS" tira a quantidade da linha "CAPAS: n" do relatório, e
// "depende_de": "CAPAS" põe a quantidade a 0 (não se gera) quando essa linha dá 0;
// "estilo": "tabuas corridas" só a mostra nessas versões da estante;
// "so_se": "capas" põe-na a 0 quando o parâmetro booleano capas está desligado.
export function listaPecas(impressao, configPecas, scadTexto = "", contagens = {}, parametros = {}) {
  const desc = {};
  for (const m of scadTexto.matchAll(/^\/\/\s+"([\w]+)"\s{2,}(.+)$/gm)) desc[m[1]] = m[2].trim();
  const cfg = Object.fromEntries((configPecas || []).map((p) => [p.part, p]));
  const lista = impressao.map(({ part, qtd }) => ({
    part, qtd, descricao: cfg[part]?.descricao || desc[part] || "",
  }));
  // Uma peça que o .scad não conhece cairia no "else montagem()": só entra
  // se o nome aparecer no ficheiro.
  for (const p of configPecas || [])
    if (p.extra && (!p.estilo || p.estilo.split(" ").includes(parametros.estilo ?? "tabuas")) && !lista.some((x) => x.part === p.part) && scadTexto.includes(`"${p.part}"`))
      lista.push({
        part: p.part,
        qtd: p.so_se && parametros[p.so_se] === false ? 0
          : p.qtd_de && p.qtd_de in contagens ? contagens[p.qtd_de]
          : p.depende_de && contagens[p.depende_de] === 0 ? 0 : null,
        descricao: p.descricao || desc[p.part] || "",
      });
  return lista;
}

// ------------------------------------------------------------
// Composição em linhas (pré-visualização 2D imediata, sem esperar pelo wasm).
// É uma cópia da regra do estante.scad (funções auto/cumul e o apoio dos pés)
// só para desenhar e assinalar problemas enquanto se edita; quem decide são
// os echos MODULO e os asserts do modelo, que a página mostra a seguir.
// ------------------------------------------------------------
export const CHAVES_COMPOSICAO = ["linhas", "modulos", "largura_total", "altura_total", "W", "H", "N", "R"];

const soma = (v) => v.reduce((a, b) => a + b, 0);
// 0 -> reparte o que sobra; "cubo" -> igual a `cubo`
function auto(v, total, cubo = 0) {
  const f = v.map((x) => (x === "cubo" ? cubo : x));
  const n0 = f.filter((x) => x === 0).length;
  const r = n0 > 0 ? (total - soma(f)) / n0 : 0;
  return f.map((x) => (x === 0 ? r : x));
}
const cumul = (v) => v.map((_, i) => soma(v.slice(0, i)));

// linhas = [[altura, [larguras]]], de baixo para cima -> [{x, z, l, a, linha, coluna}]
export function resolverLinhas(linhas, larguraTotal, alturaTotal) {
  const LH = auto(linhas.map((l) => l[0]), alturaTotal);
  const LZ = cumul(LH);
  const mods = [];
  linhas.forEach((l, j) => {
    const ws = auto(l[1], larguraTotal, LH[j]);
    const xs = cumul(ws);
    ws.forEach((wd, i) => mods.push({ x: xs[i], z: LZ[j], l: wd, a: LH[j], linha: j, coluna: i }));
  });
  return { mods, alturas: LH };
}

const iguais = (a, b) => Math.abs(a - b) < 1e-6;

// Pés dos módulos que não estão no chão: alinhados com um conector de baixo,
// num calço sobre a madeira, ou em conflito (o assert do modelo vai recusar).
// k = {A, w, costas}, ou os parâmetros das versões com cilindros ou barrotes (ver abaixo)
export function verificarApoio(mods, k) {
  if (k.estilo && k.estilo !== "tabuas") return apoioPrumos(mods, k);
  const ncl = (m) => (m.l >= 700 ? 2 : 1);
  const pes = (m) => [
    [m.x, m.x + k.A, "canto"], [m.x + m.l - k.A, m.x + m.l, "canto"],
    ...(k.costas ? Array.from({ length: ncl(m) }, (_, i) => {
      const cx = m.x + (m.l * (i + 1)) / (ncl(m) + 1);
      return [cx - k.A / 2, cx + k.A / 2, "clip"];
    }) : []),
  ];
  const resultado = [];
  for (const m of mods) {
    if (m.z <= 0) continue;
    const debaixo = mods.filter((b) => iguais(b.z + b.a, m.z));
    const placas = debaixo.flatMap(pes);
    for (const f of pes(m)) {
      const alinhado = placas.some((q) => iguais(q[0], f[0]) && iguais(q[1], f[1]));
      const madeira = debaixo.some((b) => b.x + k.w <= f[0] + 1e-6 && f[1] <= b.x + b.l - k.w + 1e-6) &&
        !placas.some((q) => q[0] < f[1] + 2 && f[0] < q[1] + 2);
      resultado.push({ modulo: m, x0: f[0], x1: f[1], tipo: f[2], estado: alinhado ? "alinhado" : madeira ? "calco" : "conflito" });
    }
  }
  return resultado;
}

// ------------------------------------------------------------
// Versões com cilindros e com barrotes: as mesmas contas do estante.scad (FL, cil_xs, cil_zb,
// cil_mau, cil_apoiado), para o desenho de frente.
// k = {estilo, t, p, w, c, head_d, cil_d, bar_x}
// ------------------------------------------------------------
export function ladoFlange({ estilo, cil_d, bar_x, c, w, head_d }) {   // largura da placa (x)
  if (estilo === "barrotes") return 2 * (bar_x / 2 + c + w + head_d + 9);
  const rf = cil_d / 2 + c + w + head_d / 2 + 4, dif = 6.2;
  const b = (Math.sqrt(2 * rf ** 2 - dif ** 2) - dif) / 2;
  return 2 * (b + dif + head_d / 2 + 2.5);
}
// Quanto a fila de apoios de trás avança por causa do rodapé (cil_rec no estante.scad)
export function recuoPrumos(k) {
  if (!k.rodape) return 0;
  const livre = k.estilo === "barrotes" ? 2 : ladoFlange(k) / 2 - (k.cil_d / 2 + k.c + k.w);
  return Math.max(0, k.rodape_g + 2 - livre);
}
// Prateleiras corridas (estilo "corridas"): as contas do estante.scad (ap_rec, cor_min, cor_cortes).
const corridas = (k) => k.estilo === "corridas";
export const mangaCorrida = (k) => 2 * k.w + k.t;                    // XI: largura da manga da divisória
// Quanto o apoio da ponta recua para dentro, a contar da aresta
export const recuoApoio = (k) => (corridas(k) ? k.w + k.t / 2 : ladoFlange(k) / 2);
// As linhas com os eixos dos apoios e as bordas das prateleiras, para qualquer versão sem caixas
export const linhasComApoios = (mods, k) => comApoios(linhasDeModulos(mods), recuoApoio(k), corridas(k) ? recuoApoio(k) : undefined);
// Onde se parte uma prateleira de a a b que passe do máximo: nos candidatos cs, o mais longe possível
export function cortesCorridos(a, b, cs, max) {
  const r = [];
  while (b - a > max) {
    const mais = cs.filter((x) => x > a + 0.01), ok = mais.filter((x) => x - a <= max);
    if (!mais.length) break;
    r.push((a = ok.length ? Math.max(...ok) : Math.min(...mais)));
  }
  return r;
}
// Tábuas da prateleira do nível i: [[x, comprimento]]. Nos níveis ímpares conta-se da direita.
export function tabuasCorridas(ls, i, k) {
  const { bordas: e, eixos } = ls[Math.max(i - 1, 0)], a = e[0] + k.w, b = e.at(-1) - k.w, cs = eixos.slice(1, -1), max = k.tabua_max ?? 2400;
  const js = i % 2 === 0 ? cortesCorridos(a, b, cs, max) : cortesCorridos(-b, -a, cs.map((x) => -x), max).map((x) => -x).reverse();
  const x = [a - 0.5, ...js, b + 0.5];
  return x.slice(0, -1).map((q, n) => [q + 0.5, x[n + 1] - q - 1]);
}
export function linhasDeModulos(mods) {
  const ls = [];
  for (const m of mods) {
    const l = (ls[m.linha] ||= { z: m.z, a: m.a, arestas: [m.x], mods: [] });
    l.arestas.push(m.x + m.l);
    l.mods.push(m);
  }
  return ls;
}
// Junta a cada linha os eixos dos apoios (nas arestas; nas pontas, recuados meia flange, menos
// quando há um apoio de baixo mesmo na aresta) e as bordas da prateleira que seguram: as
// arestas, com as pontas a avançar meia flange onde o apoio está na aresta.
export function comApoios(ls, F, a = Math.ceil(F)) {
  ls.forEach((l, j) => {
    const e = l.arestas, n = e.length - 1, baixo = j ? ls[j - 1].eixos : [];
    l.eixos = e.map((x, i) => ((i > 0 && i < n) || baixo.some((q) => Math.abs(q - x) < 0.01) ? x : i === 0 ? x + F : x - F));
    l.bordas = e.map((x, i) => (Math.abs(l.eixos[i] - x) > 0.01 ? x : i === 0 ? x - a : i === n ? x + a : x));
  });
  return ls;
}

function apoioPrumos(mods, k) {
  const cor = corridas(k), F = cor ? mangaCorrida(k) : ladoFlange(k) / 2, ls = linhasComApoios(mods, k), resultado = [];
  const perto = Math.ceil(2.5 * F);      // cor_min: os conectores de duas divisórias desalinhadas não se podem tocar
  for (let j = 1; j < ls.length; j++) {
    const e = ls[j - 1].bordas, baixo = ls[j - 1].eixos;
    ls[j].eixos.forEach((x, i) => {
      const alinhado = baixo.some((q) => Math.abs(q - x) < 0.01);
      const mau = cor ? !alinhado && (x - F < e[0] - 0.01 || x + F > e.at(-1) + 0.01 || baixo.some((q) => Math.abs(q - x) < perto - 0.01))
        : x - F < e[0] - 0.01 || x + F > e.at(-1) + 0.01 ||
        e.slice(1, -1).some((q) => Math.abs(x - q) > 0.01 && Math.abs(x - q) < F - 0.01);
      const apoiado = cor ? alinhado : baixo.some((q) => Math.abs(q - x) < 2 * F);
      resultado.push({ modulo: ls[j].mods[Math.min(i, ls[j].mods.length - 1)], x0: x - F, x1: x + F, tipo: "prumo",
        estado: mau ? "conflito" : apoiado ? "alinhado" : "calco" });
    });
  }
  return resultado;
}

// Face de baixo da prateleira do nível i (cil_zb no estante.scad). Com prateleiras corridas, o
// conector do topo ainda tem uma placa por cima da tábua.
export function nivelPrateleira(ls, k) {
  const n = ls.length, alt = ls[n - 1].z + ls[n - 1].a;
  return (i) => (i === 0 ? k.p : i === n ? alt - k.t - (corridas(k) ? k.p : 0) : ls[i].z - k.t / 2);
}
// Retângulos da vista de frente: prateleiras e apoios [{x, z, l, a}]
export function desenhoPrumos(mods, k) {
  const cor = corridas(k), ls = linhasComApoios(mods, k), n = ls.length;
  if (!n) return { prateleiras: [], prumos: [] };
  const zb = nivelPrateleira(ls, k);
  const prateleiras = [], prumos = [];
  const larg = cor ? k.t : k.estilo === "barrotes" ? k.bar_x : k.cil_d;
  for (let i = 0; i <= n; i++) {
    const e = ls[Math.max(i - 1, 0)].bordas;
    if (cor) for (const [x, l] of tabuasCorridas(ls, i, k)) prateleiras.push({ x, z: zb(i), l, a: k.t });
    else for (let q = 0; q < e.length - 1; q++) prateleiras.push({ x: e[q] + 0.5, z: zb(i), l: e[q + 1] - e[q] - 1, a: k.t });
  }
  ls.forEach((l, j) => {
    const z = zb(j) + k.t + k.p;
    for (const x of l.eixos) prumos.push({ x: x - larg / 2, z, l: larg, a: zb(j + 1) - k.p - z });
  });
  return { prateleiras, prumos };
}

// Pés, vistos de frente: [{x, z, l, a}], de z = -pes_h até à estante. Nas caixas, um por
// lateral no chão; com cilindros ou barrotes, o apoio continua até ao chão.
// Com cilindros ou barrotes, os pés baixos demais para levar madeira são impressos (pe_madeira
// no estante.scad)
export const peDeMadeira = (k) => !!k.pes && ["cilindros", "barrotes"].includes(k.estilo)
  && k.pes_h >= ((k.estilo === "barrotes" ? k.bar_g : k.cil_g) ?? 30) + 15 + k.p + 10;
export function desenhoPes(mods, k) {
  if (!k.pes || !mods.length) return [];
  const h = k.pes_h;
  if (corridas(k)) {   // impressos, sob o conector de cada divisória de baixo: simples nas pontas, duplo no meio
    const eixos = linhasComApoios(mods, k)[0].eixos, l = mangaCorrida(k);
    return eixos.map((x, i) => (i === 0 || i === eixos.length - 1 ? { x: x - l / 2, z: -h, l, a: h } : { x: x - l, z: -h, l: 2 * l, a: h }));
  }
  if (k.estilo && k.estilo !== "tabuas") {
    const larg = (k.estilo === "barrotes" ? k.bar_x : k.cil_d) + (peDeMadeira(k) ? 0 : 2 * (k.c + k.w));
    return comApoios(linhasDeModulos(mods), ladoFlange(k) / 2)[0].eixos.map((x) => ({ x: x - larg / 2, z: -h, l: larg, a: h }));
  }
  const l = 2 * k.w + k.t;
  return mods.filter((m) => m.z <= 0).flatMap((m) => [m.x, m.x + m.l - l].map((x) => ({ x, z: -h, l, a: h })));
}

// Módulos citados numa mensagem do modelo ("módulo [0, 450, 440, 555]: ...")
export function modulosNaMensagem(texto) {
  return [...String(texto).matchAll(/\[\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\s*\]/g)]
    .map((m) => m.slice(1, 5).map(Number));
}
