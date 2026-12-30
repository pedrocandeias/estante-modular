// Testa a versão inglesa do configurador: nada do que a página mostra pode ficar por traduzir.
//   node idioma.mjs   (corre também com npm test)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createOpenSCAD } from "openscad-wasm";
import { argumentos, lerEchos, lerErros, mensagemErro, legivel } from "../web/modelo.js";
import { traduzir, temRegra } from "../web/modelo-en.js";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (f) => fs.readFileSync(path.join(raiz, f), "utf8");
const scad = ler("estante.scad");
let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? "ok  " : "FALHA"} ${msg}`); if (!cond) falhas++; };

// 1. HTML: cada texto está dentro de um elemento com data-en, e cada atributo de texto tem o par em inglês
for (const pagina of ["web/index.html", "web/guia.html"]) {
  const html = ler(pagina).replace(/<!--[\s\S]*?-->|<(script|style)[\s\S]*?<\/\1>/g, "");
  const IGUAIS = new Set(["Pedro Candeias", "Português", "English", "mm", "3D", "Total", "Shelving Toolkit: Adjust, Nest, Tighten"]);
  const VAZIOS = /^(meta|link|img|input|br|path)$/;
  const pilha = [], faltam = [];
  for (const [, fecha, tag, attrs, texto] of html.matchAll(/<(\/?)([\w!-]+)((?:"[^"]*"|'[^']*'|[^>"'])*)>([^<]*)/g)) {
    if (fecha) pilha.pop();
    else {
      const tem = (a) => new RegExp(`\\sdata-en-${a}=`).test(attrs);
      for (const a of ["aria-label", "alt", "title", "placeholder"])
        if (new RegExp(`\\s${a}="[^"]*[a-zà-ÿ]`, "i").test(attrs) && !tem(a) && !/alt="STANT"/.test(attrs)) faltam.push(`${tag} ${a}`);
      if (/name="description"/.test(attrs) && !tem("content")) faltam.push("meta description");
      if (tag !== "!doctype" && !VAZIOS.test(tag) && !/\/\s*$/.test(attrs)) pilha.push(/\sdata-en=/.test(attrs));
    }
    const t = texto.replace(/&\w+;/g, "").trim();
    if (/[a-zà-ÿ]/i.test(t) && !/^\d+ × \d+ mm$/.test(t) && !IGUAIS.has(t) && !pilha.includes(true)) faltam.push(`"${t}"`);
  }
  ok(pilha.length === 0, `${pagina}: etiquetas bem fechadas`);
  ok(!faltam.length, `${pagina}: tudo tem inglês ${faltam.join(", ")}`);
}

// 2. Rótulos, ajudas e descrições
for (const [n, c] of Object.entries(JSON.parse(ler("web/parametros.json")).campos))
  if (!c.rotulo_en || (c.ajuda && !c.ajuda_en)) ok(false, `parametros.json: falta o inglês de ${n}`);
for (const p of JSON.parse(ler("web/pecas.json")).pecas) if (!p.descricao_en) ok(false, `pecas.json: falta o inglês de ${p.part}`);

// 3. O que o modelo escreve: corre-se de modo a disparar todos os echos e todos os asserts
const compilar = WebAssembly.compile;
let compilado;
WebAssembly.compile = (b) => (compilado ??= compilar(b));
async function correr(parametros, part = "tabuas") {
  const log = [];
  const w = (await createOpenSCAD({ print: (s) => log.push(s), printErr: (s) => log.push(s) })).getInstance();
  w.FS.writeFile("/estante.scad", scad);
  try { w.callMain(argumentos(parametros, part, "/x.echo")); } catch (e) { log.push(`ERROR: ${e}`); }
  try { log.push(new TextDecoder().decode(w.FS.readFile("/x.echo"))); } catch { /* sem saída */ }
  return log.join("\n");
}
const PORTUGUES = /[ãõçáéíóúâêôà]|\b(módulos?|largura|altura|costas|prateleira|cilindros?|barrotes?|parafusos?|tábuas?|sem|com|uma?|por|verga|lista de corte)\b/i;
const vistos = new Set();
function ver(texto) {
  if (vistos.has(texto)) return;
  vistos.add(texto);
  const en = traduzir(texto);
  // os nomes dos valores do parâmetro estilo e de "modulos" são código, não texto
  const resto = en.replace(/use tabuas, corridas, cilindros or barrotes|modulos is/g, "").replace(/^\s*TO PRINT:.*/, "").replace(/there is no part \S+/, "");
  if (!temRegra(texto) || PORTUGUES.test(resto)) ok(false, `por traduzir: "${texto}" -> "${en}"`);
}

const linhas = (...l) => ({ linhas: l, largura_total: 1800, altura_total: 900 });
const meio = linhas([0, [0]], [0, [0, 0]]), torto = linhas([0, [0, 0]], [0, [930, 0]]);
const listas = [{}, { costas: true }, meio, { t: 15 }, { furos: false }, { pes: true }, { pes: true, rodape: true }, { costas: true, ...linhas([0, [140, 140]]), largura_total: 280 }];
for (const estilo of ["cilindros", "barrotes"]) listas.push({ estilo }, { estilo, ...meio }, { estilo, t: 30, cil_d: 20, bar_y: 25 }, { estilo, pes: true }, { estilo, pes: true, pes_h: 10 }, { estilo, pes: true, t: 30, cil_d: 20, bar_y: 25 });
listas.push({ estilo: "corridas" }, { estilo: "corridas", ...meio }, { estilo: "corridas", t: 15, tabua_max: 900 }, { estilo: "corridas", pes: true }, { estilo: "corridas", pes: true, rodape: true }, { estilo: "corridas", furos: false });
for (const v of listas) {
  const texto = await correr(v), e = lerEchos(texto);
  const erros = lerErros(texto).filter((l) => l.startsWith("ERROR"));
  if (erros.length) ok(false, `${JSON.stringify(v)} devia ser aceite: ${erros}`);
  e.relatorio.forEach(ver);
  [...e.corte.notas, ...e.parafusos].forEach(ver);
  [...e.avisos, ...e.corte.avisos].forEach((a) => ver(legivel(a)));
  e.corte.pecas.forEach((p) => ver(p.nome));
}
ok([...vistos].some((x) => /assenta a meio/.test(x)) && [...vistos].some((x) => /1 por copo/.test(x)) && [...vistos].some((x) => /1 por encaixe/.test(x)), "os avisos e as linhas de parafusos apareceram");
for (const estilo of ["tabuas", "corridas", "cilindros"]) listas.push({ estilo, canto_ang: 90 });
for (const [v, part] of [[{}, "clip"], [{}, "pe"], [{}, "cruz"], [{}, "uniao"]]) lerEchos(await correr(v, part)).relatorio.forEach(ver);

const recusas = [
  [{ estilo: "outro" }], [{ p: 1 }], [{ A: 30 }], [{ cap_h: 2.5 }], [{ t: 10 }],
  [{ modulos: [[0, 0, 400, 400], [200, 0, 400, 400]] }], [linhas([0, [100, 0]])], [linhas([80, [0]], [0, [0]])], [{ D: 100 }], [torto],
  [{ estilo: "cilindros", modulos: [[0, 0, 400, 400]] }], [{ estilo: "cilindros", cil_d: 15 }], [{ estilo: "barrotes", bar_x: 15 }],
  [{ estilo: "cilindros", cil_g: 15 }], [{ estilo: "cilindros", ...linhas([0, [100, 0]]) }], [{ estilo: "barrotes", ...linhas([80, [0]], [0, [0]]) }],
  [{ pes: true, pes_h: 5 }], [{ rodape: true }], [{ pes: true, rodape: true, rodape_g: 44 }], [{ pes: true, rodape: true, D: 130 }], [{ parede_g: -1 }], [{ estilo: "cilindros", D: 100 }], [{ estilo: "barrotes", ...torto }], [{ estilo: "cilindros" }, "capa"],
  [{ estilo: "corridas", modulos: [[0, 0, 400, 400]] }], [{ estilo: "corridas", tabua_max: 200 }], [{ estilo: "corridas", ...linhas([0, [100, 0]]) }], [{ estilo: "corridas", ...linhas([80, [0]], [0, [0]]) }],
  [{ estilo: "corridas", tabua_max: 700 }], [{ estilo: "corridas", ...torto }], [{ estilo: "corridas" }, "flange"],
  [{ canto_ang: 30 }], [{ canto_ang: 90, modulos: [[0, 0, 400, 400]] }], [{ estilo: "cilindros", canto_ang: 90, D: 160 }], [{ canto_ang: 90, ...linhas([130, [0]]) , altura_total: 130 }],
];
const disparados = new Set();
for (const [v, part] of recusas) {
  const erros = lerErros(await correr(v, part)).filter((l) => /^ERROR: Assertion/.test(l));
  if (!erros.length) ok(false, `${JSON.stringify(v)} devia ser recusado`);
  for (const l of erros) { disparados.add(l.match(/line (\d+)\s*$/)?.[1]); ver(mensagemErro(l)); }
}
const asserts = scad.split("\n").flatMap((l, i) => (/^\s*\/\//.test(l) ? [] : /\bassert\(/.test(l) ? [String(i + 1)] : []));
const porVer = asserts.filter((l) => !disparados.has(l));
ok(!porVer.length, `os ${asserts.length} asserts do modelo foram disparados e lidos em inglês ${porVer.length ? `(faltam as linhas ${porVer})` : ""}`);
ok(true, `${vistos.size} textos do modelo verificados`);

console.log(falhas ? `\n${falhas} falha(s)` : "\ntudo bem");
process.exit(falhas ? 1 : 0);
