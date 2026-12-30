// Testa o estante.scad com o mesmo OpenSCAD em WebAssembly que o configurador
// usa no browser, e com a mesma lógica (web/modelo.js).
//   cd teste && npm install && npm test            (usa ../estante.scad)
//   node teste.mjs caminho/para/estante.scad
// Se houver um openscad nativo no PATH, compara também o relatório com o dele.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createOpenSCAD } from "openscad-wasm";
import { Peso, uso, MADEIRA, FLECHA } from "../web/peso.js";
import { argumentos, lerParametros, lerEchos, lerErros, mensagemErro, listaPecas, resolverLinhas, verificarApoio, modulosNaMensagem, desenhoPrumos, peDeMadeira, desenhoPes, ladoFlange, recuoPrumos } from "../web/modelo.js";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.join(aqui, "..");
const scadCaminho = process.argv[2] || path.join(raiz, "estante.scad");
const scad = fs.readFileSync(scadCaminho, "utf8");
const cfgPecas = JSON.parse(fs.readFileSync(path.join(raiz, "web/pecas.json"), "utf8")).pecas;
const cfgParam = JSON.parse(fs.readFileSync(path.join(raiz, "web/parametros.json"), "utf8"));

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? "ok  " : "FALHA"} ${msg}`); if (!cond) falhas++; };

// A versão do wasm no worker tem de ser a mesma que a do teste
const versaoTeste = JSON.parse(fs.readFileSync(path.join(aqui, "package.json"), "utf8")).devDependencies["openscad-wasm"];
const worker = fs.readFileSync(path.join(raiz, "web/worker.js"), "utf8");
ok([...worker.matchAll(/openscad-wasm@([\d.]+)/g)].every((m) => m[1] === versaoTeste), `worker.js usa openscad-wasm@${versaoTeste}`);

// Mesmo truque do worker: compila o wasm uma vez e cria uma instância por corrida
const compilar = WebAssembly.compile;
let compilado;
WebAssembly.compile = (b) => (compilado ??= compilar(b));

async function correr(parametros, part, saida) {
  const log = [];
  const t0 = performance.now();
  const w = (await createOpenSCAD({ print: (s) => log.push(s), printErr: (s) => log.push(s) })).getInstance();
  w.FS.writeFile("/estante.scad", scad);
  const t1 = performance.now();
  let rc;
  try { rc = w.callMain(argumentos(parametros, part, saida)); } catch (e) { log.push(`ERROR: ${e}`); rc = -1; }
  const ms = performance.now() - t1;
  let ficheiro = null;
  try { ficheiro = w.FS.readFile(saida); } catch {}
  const texto = log.join("\n") + "\n" + (ficheiro && !saida.endsWith(".stl") ? new TextDecoder().decode(ficheiro) : "");
  const erros = lerErros(texto);   // nas exportações .echo os asserts vão para o ficheiro
  return { rc, ficheiro, log: texto, erros, falhou: rc !== 0 || !ficheiro || erros.some((l) => l.startsWith("ERROR")), ms, msIniciar: t1 - t0 };
}

// STL binário: 80 bytes de cabeçalho, n triângulos de 50 bytes
function verStl(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 84) return { valido: false };
  const n = dv.getUint32(80, true);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let finitos = true;
  if (bytes.length !== 84 + 50 * n) return { valido: false, n };
  for (let i = 0; i < n; i++)
    for (let v = 0; v < 3; v++)
      for (let k = 0; k < 3; k++) {
        const x = dv.getFloat32(84 + i * 50 + 12 + v * 12 + k * 4, true);
        if (!Number.isFinite(x)) finitos = false;
        min[k] = Math.min(min[k], x); max[k] = Math.max(max[k], x);
      }
  return { valido: n > 0 && finitos, n, tamanho: max.map((x, k) => +(x - min[k]).toFixed(2)), zmin: +min[2].toFixed(3) };
}

// 1. Parâmetros do modelo
const p = await correr({}, "tabuas", "/estante.param");
ok(!p.falhou, `exportação .param (${p.ms.toFixed(0)} ms)`);
const defs = lerParametros(new TextDecoder().decode(p.ficheiro));
const omissao = Object.fromEntries(defs.filter((d) => !cfgParam.ocultos.includes(d.name)).map((d) => [d.name, d.initial]));
console.log("     valores do modelo:", JSON.stringify(omissao));
for (const n of [...Object.values(cfgParam.passos).flat(), ...cfgParam.primeiros]) if (!(n in omissao)) console.log(`aviso parâmetro ${n} não existe neste .scad (a página ignora-o)`);
for (const [n, c] of Object.entries(cfgParam.campos)) {
  if (!defs.some((d) => d.name === n)) { console.log(`aviso parametros.json tem ${n}, que já não existe no .scad`); continue; }
  if (!(n in omissao)) continue;
  if (c.min !== undefined) ok(omissao[n] >= c.min && omissao[n] <= c.max, `${n}=${omissao[n]} dentro de [${c.min}, ${c.max}]`);
}

// 2. Echos (listas)
async function listas(v, rotulo) {
  const e = await correr(v, "tabuas", "/estante.echo");
  ok(!e.falhou, `${rotulo}: echos (${e.ms.toFixed(0)} ms)`);
  const echos = lerEchos(new TextDecoder().decode(e.ficheiro));
  ok(echos.corte.pecas.length > 0, `${rotulo}: lista de corte com ${echos.corte.pecas.length} linhas, ${echos.corte.modulos} módulos`);
  ok(echos.impressao.length > 0, `${rotulo}: impressão ${echos.impressao.map((x) => `${x.part}=${x.qtd}`).join(" ")}`);
  ok(echos.parafusos.length > 0, `${rotulo}: ${echos.parafusos.join(" | ")}`);
  ok(echos.tabuas.length > 0, `${rotulo}: ${echos.tabuas.length} tábuas para a pré-visualização`);
  return echos;
}
const echos = await listas(omissao, "omissão");
console.log("     relatório:\n" + echos.relatorio.map((l) => "       " + l).join("\n"));

// 3. Comparação com o openscad nativo (se existir)
try {
  const tmp = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || "/tmp", "estante-")), "r.echo");
  execFileSync("openscad", ["-o", tmp, "-D", 'part="tabuas"', scadCaminho], { stdio: "ignore" });
  const nativo = lerEchos(fs.readFileSync(tmp, "utf8"));
  ok(JSON.stringify(nativo.relatorio) === JSON.stringify(echos.relatorio), "relatório igual ao do openscad nativo");
  ok(JSON.stringify(nativo.tabuas) === JSON.stringify(echos.tabuas), "tábuas iguais às do openscad nativo");
} catch (e) {
  console.log(`aviso sem openscad nativo para comparar (${String(e.message).split("\n")[0]})`);
}

// 4. STL de cada peça
const pecas = listaPecas(echos.impressao, cfgPecas, scad, echos.contagens, omissao);
console.log("     peças:", pecas.map((x) => `${x.part}=${x.qtd ?? "—"}`).join(" "));
for (const pc of pecas.filter((x) => x.qtd !== 0)) {
  const r = await correr(omissao, pc.part, `/${pc.part}.stl`);
  const s = r.ficheiro ? verStl(r.ficheiro) : { valido: false };
  ok(!r.falhou && s.valido && s.zmin === 0, `${pc.part}.stl: ${s.n} triângulos, ${s.tamanho?.join(" × ")} mm, z mín. ${s.zmin} (${(r.msIniciar + r.ms).toFixed(0)} ms)`);
  if (process.env.GUARDAR) fs.writeFileSync(path.join(process.env.GUARDAR, `${pc.part}.stl`), r.ficheiro);
}
const c = await correr(omissao, "conectores", "/conectores.stl");
ok(!c.falhou && verStl(c.ficheiro).valido, `conectores.stl para a pré-visualização (${c.ms.toFixed(0)} ms)`);

// 5. Outra configuração: uma coluna, dois níveis, módulos mais largos
const outra = await listas({ ...omissao, N: 1, R: 2, W: 500, furos: false }, "1 × 2, W=500, sem furos");
ok(outra.impressao.some((x) => x.qtd === 0), "1 coluna: há peças com quantidade 0 (duplos), que não se geram");

// 6. Módulo não cúbico, madeira de 15 mm e, se o modelo o tiver, sem fundo
const nc = { ...omissao, linhas: [], W: 600, H: 300, D: 250, t: 15 };   // linhas vazias -> grelha N x R
const ncEchos = await listas(nc, "W=600 H=300 D=250, t=15");
ok(/1800 x 250 x 900/.test(ncEchos.dimensoes || ""), `dimensões: ${ncEchos.dimensoes}`);
const ncStl = await correr(nc, "canto", "/canto.stl");
ok(!ncStl.falhou && verStl(ncStl.ficheiro).valido, `canto.stl com t=15: ${verStl(ncStl.ficheiro || new Uint8Array()).tamanho?.join(" × ")} mm`);
if ("costas" in omissao) {
  const sf = { ...omissao, costas: false };
  const sfEchos = await listas(sf, "sem costas");
  ok(sfEchos.impressao.find((x) => x.part === "clip")?.qtd === 0, "sem costas: clip=0");
  ok(sfEchos.corte.avisos.length > 0 && !sfEchos.corte.pecas.some((x) => /costas/.test(x.nome)), `sem costas: aviso "${sfEchos.corte.avisos.join(" ")}"`);
  const sfPecas = listaPecas(sfEchos.impressao, cfgPecas, scad, sfEchos.contagens, sf);
  for (const pc of sfPecas.filter((x) => x.qtd !== 0)) {
    const r = await correr(sf, pc.part, `/${pc.part}.stl`);
    const st = r.ficheiro ? verStl(r.ficheiro) : { valido: false };
    ok(!r.falhou && st.valido, `sem costas: ${pc.part}.stl, ${st.n} triângulos (${(r.msIniciar + r.ms).toFixed(0)} ms)`);
  }
}

if ("capas" in omissao) {
  const semCapas = listaPecas(echos.impressao, cfgPecas, scad, echos.contagens, { ...omissao, capas: false });
  ok(semCapas.filter((x) => /^capas?$/.test(x.part)).every((x) => x.qtd === 0), "capas=false: capa e capas não se geram");
}

// 7. Composição em linhas (se o modelo a suportar): o desenho em JS tem de
//    coincidir com os módulos do modelo, e a pré-verificação dos pés com o assert
if (scad.includes("linhas")) {
  const exemplo = { largura_total: 2200, altura_total: 2000,
    linhas: [[450, [0, 0, 0, 0, 0]], [0, [0, 0, 0, 0, 0]], [0, [0, 0, 0, 0, 0]], [440, [0, "cubo", 0]]] };
  const ex = await listas({ ...omissao, costas: true, ...exemplo }, "2,20 x 2,00 m (linhas)");
  const js = resolverLinhas(exemplo.linhas, exemplo.largura_total, exemplo.altura_total).mods.map((m) => [m.x, m.z, m.l, m.a]);
  ok(JSON.stringify(js) === JSON.stringify(ex.modulos), `MODULO do modelo = desenho em JS (${ex.modulos.length} módulos)`);
  ok(/2200 x 300 x 2000/.test(ex.dimensoes || ""), `dimensões: ${ex.dimensoes}`);
  ok(ex.corte.pecas.length > 0 && ex.corte.pecas.every((x) => x.qtd > 0 && x.a > 0 && x.b > 0), `corte (linha CORTE): ${ex.corte.pecas.map((x) => `${x.qtd}x ${x.nome} ${x.a}x${x.b}`).join(", ")}`);
  console.log(`     notas: ${ex.corte.notas.join(" | ")}; avisos: ${ex.avisos.join(" | ") || "(nenhum)"}`);
  const apoioEx = verificarApoio(resolverLinhas(exemplo.linhas, 2200, 2000).mods, { A: omissao.A, w: omissao.w, costas: true });
  const calcosJs = apoioEx.filter((f) => f.estado === "calco").length;
  ok(!apoioEx.some((f) => f.estado === "conflito"), `pré-verificação JS: sem conflitos (${calcosJs} pés em calço)`);
  const ex2 = listaPecas(ex.impressao, cfgPecas, scad, ex.contagens, omissao);
  console.log("     peças:", ex2.map((x) => `${x.part}=${x.qtd ?? "—"}`).join(" "));

  // a composição por omissão do modelo (echo COMPOSICAO, que a página carrega no arranque)
  const eco = await correr({}, "tabuas", "/estante.echo");
  const comp = lerEchos(eco.log).etiquetas.COMPOSICAO?.[0];
  if (comp) {
    const [lt, at, ls] = comp;
    const jsOm = resolverLinhas(ls, lt, at).mods.map((m) => [m.x, m.z, m.l, m.a]);
    ok(JSON.stringify(jsOm) === JSON.stringify(lerEchos(eco.log).modulos),
       `composição do modelo (${lt} x ${at}, ${ls.length} linhas) = desenho em JS (${jsOm.length} módulos)`);
    const ap = verificarApoio(resolverLinhas(ls, lt, at).mods, { A: omissao.A, w: omissao.w, costas: omissao.costas });
    ok(!ap.some((f) => f.estado === "conflito"), `composição do modelo sem conflitos (${ap.filter((f) => f.estado === "calco").length} pés em calço)`);
  }

  // aresta de cima desviada 20 mm da de baixo: o pé cai em cima de um conector
  const mau = { largura_total: 1200, altura_total: 800, linhas: [[0, [0, 0]], [0, [580, 0]]] };
  const apoioMau = verificarApoio(resolverLinhas(mau.linhas, 1200, 800).mods, { A: omissao.A, w: omissao.w, costas: true });
  const conflitosJs = apoioMau.filter((f) => f.estado === "conflito");
  const r = await correr({ ...omissao, ...mau }, "tabuas", "/estante.echo");
  const msgs = r.erros.filter((l) => l.startsWith("ERROR")).map(mensagemErro);
  ok(conflitosJs.length > 0 && r.falhou, `aresta desviada 20 mm: JS assinala ${conflitosJs.length} pés, o modelo recusa: "${msgs.join("; ").slice(0, 160)}…"`);
  const citados = r.erros.flatMap(modulosNaMensagem);
  ok(citados.some((q) => conflitosJs.some((f) => f.modulo.x === q[0] && f.modulo.z === q[1])), `a mensagem cita o módulo em conflito: ${JSON.stringify(citados.slice(0, 2))}`);

  // afastada 100 mm (>= A + 2): aceite, com calços
  const bom = { largura_total: 1200, altura_total: 800, linhas: [[0, [0, 0]], [0, [500, 0]]] };
  const rb = await listas({ ...omissao, ...bom }, "aresta afastada 100 mm");
  ok(rb.impressao.find((x) => x.part === "calco")?.qtd > 0, `calço: ${rb.impressao.find((x) => x.part === "calco")?.qtd}`);

  // largura mínima
  const estreito = await correr({ ...omissao, largura_total: 1200, altura_total: 400, linhas: [[0, [100, 0]]] }, "tabuas", "/estante.echo");
  ok(estreito.falhou, `módulo de 100 mm recusado: "${estreito.erros.filter((l) => l.startsWith("ERROR")).map(mensagemErro).join("; ")}"`);
}

// 8. Versões com cilindros e com barrotes
for (const estilo of ["cilindros", "barrotes"]) {
  const bar = estilo === "barrotes", peca = bar ? "encaixe" : "flange";
  const cil = { ...omissao, estilo };
  const k = cil;
  const perto = (a, b) => a.length === b.length && a.every((r, i) => r.every((x, q) => Math.abs(x - b[i][q]) < 0.01));
  const ec = await listas(cil, estilo);
  // [x, z, largura, altura] de cada apoio, visto de frente
  const prumos = bar ? ec.barrotes.map(([o, s]) => [o[0], o[2], s[0], s[2]]) : ec.cilindros.map(([o, d, h]) => [o[0] - d / 2, o[2], d, h]);
  ok(ec.impressao.map((x) => x.part).join() === `${peca},pe,esquadro`, `${estilo}: só ${peca}, pé e esquadro`);
  const pc = listaPecas(ec.impressao, cfgPecas, scad, ec.contagens, cil);
  ok(pc.length === 3, `${estilo}: sem capas na lista de peças (${pc.map((x) => x.part).join(" ")})`);
  ok(ec.avisos.length === 0, `composição por omissão sem avisos ${ec.avisos.join("; ")}`);
  for (const { part } of pc) {
    const r = await correr(cil, part, `/${part}.stl`);
    const s = r.ficheiro ? verStl(r.ficheiro) : { valido: false };
    ok(!r.falhou && s.valido && s.zmin === 0, `${part}.stl: ${s.tamanho?.join(" × ")} mm`);
    if (part !== "esquadro") ok(Math.abs(s.tamanho[0] - ladoFlange(k)) < 0.02, `${part}: lado igual ao calculado em JS (${ladoFlange(k).toFixed(2)})`);
  }
  const con = await correr(cil, "conectores", "/conectores.stl");
  const sc = verStl(con.ficheiro);
  ok(!con.falhou && sc.valido, `conectores.stl com ${estilo} (${con.ms.toFixed(0)} ms)`);
  ok(prumos.length * 2 === ec.impressao[0].qtd, `duas peças ${peca} por apoio`);
  // desenho de frente em JS = modelo
  const [lt, at, ls] = ec.etiquetas.COMPOSICAO[0];
  const mods = resolverLinhas(ls, lt, at).mods;
  const des = desenhoPrumos(mods, k);
  ok(perto(des.prateleiras.map((r) => [r.x, r.z, r.l, r.a]), ec.tabuas.map(([o, s]) => [o[0], o[2], s[0], s[2]])), "prateleiras do modelo = desenho em JS");
  const frente = prumos.filter((_, i) => i % 2 === 1);
  ok(perto(des.prumos.map((r) => [r.x, r.z, r.l, r.a]), frente), "apoios do modelo = desenho em JS");
  ok(verificarApoio(mods, k).every((f) => f.estado === "alinhado"), "composição por omissão: apoios todos alinhados");
  // na vertical não sobra nem falta nada: placas + tábuas + cilindros = altura total
  const col = frente.filter(([x]) => x === frente[0][0]).reduce((s, q) => s + q[3], 0);
  const n = ls.length;
  ok(Math.abs(col + (n + 1) * cil.t + (2 * n + 1) * cil.p - at) < 0.01, `a coluna soma ${at} mm`);

  // cada situação de apoio: o JS e o modelo têm de concordar
  const casos = [
    ["alinhado", [[0, [0, 0]], [0, [0, 0]]]],
    ["calco", [[0, [0]], [0, [0, 0]]]],
    ["conflito", [[0, [0, 0]], [0, [615, 0]]]],
    ["conflito", [[0, [400, 400]], [0, [0]]]],      // linha de cima mais larga que a de baixo
    ["alinhado", [[0, [0, 0]], [0, [600]]]],        // linha de cima mais curta
  ];
  for (const [esperado, linhas] of casos) {
    const comp = { largura_total: 1200, altura_total: 900, linhas };
    const js = verificarApoio(resolverLinhas(linhas, 1200, 900).mods, k).map((f) => f.estado);
    const pior = js.includes("conflito") ? "conflito" : js.includes("calco") ? "calco" : "alinhado";
    const r = await correr({ ...cil, ...comp }, "tabuas", "/estante.echo");
    const meio = !r.falhou && lerEchos(r.log).avisos.some((x) => /assenta a meio/.test(x));
    const scadDiz = r.falhou ? "conflito" : meio ? "calco" : "alinhado";
    ok(pior === esperado && scadDiz === esperado, `${estilo} ${JSON.stringify(linhas)}: JS ${pior}, modelo ${scadDiz}`);
  }
  // grelha N x R, outras medidas e limites
  const g = await listas({ ...cil, linhas: [], N: 2, R: 2, t: 30, cil_d: 35, bar_x: 45, bar_y: 45, D: 250 }, `${estilo}, grelha 2 × 2, t=30, Ø35 / 45×45`);
  ok(/800 x 250 x 800/.test(g.dimensoes), `dimensões: ${g.dimensoes}`);
  const raso = await correr({ ...cil, D: 120 }, "tabuas", "/estante.echo");
  ok(raso.falhou && raso.erros.some((l) => /profundidade mínima/.test(l)), "profundidade de 120 mm recusada");
}

// 8b. Prateleiras corridas: uma tábua comprida por nível, divisórias em tábua
{
  const estilo = "corridas", cor = { ...omissao, estilo }, k = cor;
  const perto = (a, b) => a.length === b.length && a.every((r, i) => r.every((x, q) => Math.abs(x - b[i][q]) < 0.01));
  const frente = (e) => ({ prat: e.tabuas.filter(([, s]) => s[2] === k.t).map(([o, s]) => [o[0], o[2], s[0], s[2]]), div: e.tabuas.filter(([, s]) => s[0] === k.t).map(([o, s]) => [o[0], o[2], s[0], s[2]]) });
  const ec = await listas(cor, estilo), { prat, div } = frente(ec);
  ok(ec.impressao.map((x) => x.part).join() === "ponta,ponta_espelho,lado,lado_espelho,te,cruz,esquadro", `${estilo}: pontas, lados, tês, cruzes e esquadro`);
  const pc = listaPecas(ec.impressao, cfgPecas, scad, ec.contagens, cor);
  ok(pc.length === 9 && pc.find((x) => x.part === "capa").qtd === ec.contagens.CAPAS, `${estilo}: com capas na lista de peças (${pc.map((x) => x.part).join(" ")})`);
  ok(ec.avisos.length === 0, `composição por omissão sem avisos ${ec.avisos.join("; ")}`);
  const XI = 2 * k.w + k.t, lados = { ponta: 1.5 * XI, ponta_espelho: 1.5 * XI, lado: 1.5 * XI, lado_espelho: 1.5 * XI, te: 2 * XI, cruz: 2 * XI };
  for (const { part } of pc) {
    const r = await correr(cor, part, `/${part}.stl`);
    const s = r.ficheiro ? verStl(r.ficheiro) : { valido: false };
    ok(!r.falhou && s.valido && s.zmin === 0, `${part}.stl: ${s.tamanho?.join(" × ")} mm`);
    if (lados[part]) ok(Math.abs(s.tamanho[0] - lados[part]) < 0.02 && s.tamanho[2] === k.A, `${part}: ${lados[part]} mm de largura, de pé na mesa`);
  }
  const con = await correr(cor, "conectores", "/conectores.stl"), sc = verStl(con.ficheiro);
  ok(!con.falhou && sc.valido && sc.zmin === 0, `conectores.stl com ${estilo} (${con.ms.toFixed(0)} ms)`);
  const [lt, at, ls] = ec.etiquetas.COMPOSICAO[0], mods = resolverLinhas(ls, lt, at).mods;
  ok(Math.abs(sc.tamanho[0] - lt) < 0.01 && Math.abs(sc.tamanho[2] - at) < 0.01 && sc.tamanho[1] === k.D, `os conectores cabem na estante: ${sc.tamanho.join(" × ")} mm`);
  const n = Object.fromEntries(ec.impressao.map((x) => [x.part, x.qtd]));
  ok(n.ponta + n.ponta_espelho + n.lado + n.lado_espelho + n.te + n.cruz >= 4 * div.length / 2 && n.ponta === n.ponta_espelho && n.lado === n.lado_espelho, "tantas peças espelhadas como direitas");
  // desenho de frente em JS = modelo
  const des = desenhoPrumos(mods, k);
  ok(perto(des.prateleiras.map((r) => [r.x, r.z, r.l, r.a]), prat), "prateleiras do modelo = desenho em JS");
  ok(perto(des.prumos.map((r) => [r.x, r.z, r.l, r.a]), div), "divisórias do modelo = desenho em JS");
  ok(verificarApoio(mods, k).every((f) => f.estado === "alinhado"), "composição por omissão: divisórias todas alinhadas");
  ok(ec.tabuas.every(([o, s]) => o[1] === k.w && s[1] === k.D - 2 * k.w), "tábuas entre a parede da frente e a de trás dos conectores");
  // na vertical não sobra nem falta nada: placas + tábuas + divisórias = altura total (o topo também leva placa)
  const col = div.filter(([x]) => x === div[0][0]).reduce((s, q) => s + q[3], 0), nl = ls.length;
  ok(Math.abs(col + (nl + 1) * k.t + (2 * nl + 2) * k.p - at) < 0.01, `a coluna soma ${at} mm`);
  // uma tábua por nível, a não ser que passe do comprimento máximo: aí parte-se por cima de uma divisória
  ok(prat.length === 2 * (nl + 1) && prat.every((q) => q[2] <= k.tabua_max), `2800 mm com tábuas até ${k.tabua_max}: duas por nível`);
  const juntas = (ps) => ps.filter((q) => q[0] > 10).map((q) => Math.round(q[0] - 0.5));
  ok(new Set(juntas(prat)).size > 1, `as juntas não ficam todas na mesma coluna (${[...new Set(juntas(prat))].join(", ")})`);
  for (const tabua_max of [3000, 1250, 800]) {
    const v = { ...cor, tabua_max }, e = lerEchos((await correr(v, "tabuas", "/estante.echo")).log), f = frente(e);
    const eixos = new Set(f.div.map((q) => Math.round(q[0] + k.t / 2)));
    ok(f.prat.every((q) => q[2] <= tabua_max) && juntas(f.prat).every((x) => eixos.has(x)) && (tabua_max < 2800 || f.prat.length === nl + 1), `tábuas até ${tabua_max} mm: ${f.prat.length} prateleiras, partidas por cima de divisórias`);
    ok(perto(desenhoPrumos(mods, v).prateleiras.map((r) => [r.x, r.z, r.l, r.a]), f.prat) && JSON.stringify(f.div) === JSON.stringify(div), `tábuas até ${tabua_max} mm: desenho em JS = modelo, e as divisórias não mudam`);
  }
  const curta = await correr({ ...cor, tabua_max: 700 }, "tabuas", "/estante.echo");
  ok(curta.falhou && curta.erros.some((l) => /sem uma divisória onde a partir/.test(l)), "tábuas mais curtas do que um módulo são recusadas");
  // cada situação de apoio: o JS e o modelo têm de concordar
  const casos = [
    ["alinhado", [[0, [0, 0]], [0, [0, 0]]]],
    ["calco", [[0, [0]], [0, [0, 0]]]],
    ["conflito", [[0, [0, 0]], [0, [615, 0]]]],      // os dois conectores chocavam
    ["calco", [[0, [0, 0]], [0, [700, 0]]]],
    ["conflito", [[0, [400, 400]], [0, [0]]]],      // linha de cima mais larga que a de baixo
    ["alinhado", [[0, [0, 0]], [0, [600]]]],        // linha de cima mais curta: acaba por cima de uma divisória
    ["calco", [[0, [0, 0]], [0, [500]]]],           // ... ou a meio de uma prateleira
  ];
  for (const [esperado, linhas] of casos) {
    const comp = { largura_total: 1200, altura_total: 900, linhas };
    const js = verificarApoio(resolverLinhas(linhas, 1200, 900).mods, k).map((f) => f.estado);
    const pior = js.includes("conflito") ? "conflito" : js.includes("calco") ? "calco" : "alinhado";
    const r = await correr({ ...cor, ...comp }, "tabuas", "/estante.echo"), c = esperado === "conflito" ? null : await correr({ ...cor, ...comp }, "conectores", "/conectores.stl");
    const e = r.falhou ? null : lerEchos(r.log), meio = e && e.avisos.some((x) => /assenta a meio/.test(x));
    const scadDiz = r.falhou ? "conflito" : meio ? "calco" : "alinhado";
    ok(pior === esperado && scadDiz === esperado && (!c || (!c.falhou && verStl(c.ficheiro).valido)), `${estilo} ${JSON.stringify(linhas)}: JS ${pior}, modelo ${scadDiz}`);
    if (e) ok(perto(desenhoPrumos(resolverLinhas(linhas, 1200, 900).mods, k).prateleiras.map((q) => [q.x, q.z, q.l, q.a]), frente(e).prat), `  desenho em JS = modelo`);
  }
  const g = await listas({ ...cor, linhas: [], N: 2, R: 2, t: 22, D: 250 }, `${estilo}, grelha 2 × 2, t=22`);
  ok(/800 x 250 x 800/.test(g.dimensoes), `dimensões: ${g.dimensoes}`);
  const raso = await correr({ ...cor, D: 100 }, "tabuas", "/estante.echo");
  ok(raso.falhou && raso.erros.some((l) => /profundidade mínima/.test(l)), "profundidade de 100 mm recusada");
}

// 9. Simulação de peso (web/peso.js)
{
  const g = 9.81, k = { ...omissao, costas: false };
  const perto = (a, b, tol = 0.005) => Math.abs(a / b - 1) < tol;
  const grelha = (n, r, W, H) => ({ largura_total: n * W, altura_total: r * H, linhas: Array.from({ length: r }, () => [0, Array(n).fill(0)]) });
  const comps = {};
  for (const estilo of ["tabuas", "corridas", "cilindros", "barrotes"]) {
    const e = await correr({ ...omissao, estilo }, "tabuas", "/estante.echo"), ec = lerEchos(e.log);
    const [largura_total, altura_total, linhas] = ec.etiquetas.COMPOSICAO[0];
    comps[estilo] = { largura_total, altura_total, linhas };
    const p = new Peso(comps[estilo], { ...k, estilo }), r = p.simular(20);
    ok(p.valida && perto(r.chao[1] / g, 20 * p.metros, 1e-6), `peso, ${estilo}: tudo o que se carrega chega ao chão (${(r.chao[1] / g).toFixed(1)} kg)`);
    // a madeira que a conta pesa é a que o modelo corta
    const vol = [...ec.tabuas, ...ec.barrotes].reduce((q, [, s]) => q + s[0] * s[1] * s[2], 0) + ec.cilindros.reduce((q, [, d, h]) => q + (Math.PI * d * d * h) / 4, 0);
    ok(perto(p.madeira, vol * MADEIRA.rho * 1e-9, 1e-3), `peso, ${estilo}: ${p.madeira.toFixed(1)} kg de madeira, como no modelo`);
    const max = (f) => Math.max(...p.simular(p.maximo * f).elementos.map((x) => uso(x).u));
    ok(Math.abs(max(1) - 1) < 1e-6 && max(1.01) > 1 && max(0.99) < 1, `peso, ${estilo}: máximo de ${p.maximo.toFixed(1)} kg/m é mesmo o limite`);
    ok(p.sozinha.every((kg, i) => kg >= (p.maximo * p.prateleiras[i].l) / 1000 - 1e-6), `peso, ${estilo}: sozinha, uma prateleira aguenta pelo menos o mesmo`);
  }
  // fórmula de manual: 5 q L^4 / (384 E I), numa só caixa com 800 de largura
  const L = 800 - 2 * k.w - k.t, b = k.D - k.w, EI = ((MADEIRA.E / (1 + MADEIRA.kdef)) * b * k.t ** 3) / 12;
  const q = (384 * EI * (L / FLECHA)) / (5 * L ** 4) - b * k.t * MADEIRA.rho * 1e-9 * g;
  const uma = new Peso(grelha(1, 1, 800, 400), { ...k, estilo: "tabuas" });
  ok(perto(uma.maximo, (q * 1000) / g), `peso: caixa de 800 mm, ${uma.maximo.toFixed(1)} kg/m, como na fórmula da viga`);
  // caixas desencontradas (a composição por omissão antiga): conferido à parte com elementos finitos (0,997 do limite a 4,1 kg/m; 3,152 a 25)
  const om = new Peso({ largura_total: 2800, altura_total: 2200, linhas: [[480, [800, 400, 800, 400, 400]], [400, Array(7).fill("cubo")],
    [520, [400, 800, 400, 800, 400]], [400, [800, "cubo", 800, "cubo", "cubo"]], [400, ["cubo", "cubo", 800, "cubo", 800]]] },
    { ...k, estilo: "tabuas", t: 18, D: 300, w: 4, p: 3, A: 45 });
  const pior = (kg) => Math.max(...om.simular(kg).elementos.map((x) => uso(x).u));
  ok(perto(pior(4.1), 0.9973) && perto(pior(25), 3.152), `peso: igual aos elementos finitos (${pior(4.1).toFixed(3)} e ${pior(25).toFixed(3)})`);
  ok(om.primeiro.meio, "peso: com um pé a meio de um tampo, é esse tampo que manda");
  const al = new Peso(comps.barrotes, { ...k, estilo: "tabuas" });
  ok(al.maximo > 5 * om.maximo && !al.primeiro.meio, `peso: arestas alinhadas, ${al.maximo.toFixed(0)} em vez de ${om.maximo.toFixed(0)} kg/m`);
  ok(new Peso(grelha(2, 2, 600, 400), { ...k, estilo: "tabuas", t: 22 }).maximo > new Peso(grelha(2, 2, 600, 400), { ...k, estilo: "tabuas" }).maximo, "peso: tábuas mais grossas aguentam mais");
  ok(!new Peso({ largura_total: 1200, altura_total: 800, linhas: [[0, [0, 0]], [0, [580, 0]]] }, { ...k, estilo: "tabuas" }).valida, "peso: composição em conflito não dá resultado");
}

// Rodapé: nada da estante toca nele, e as prateleiras continuam encostadas à parede (y = 0)
const vertices = (b) => { const d = new DataView(b.buffer, b.byteOffset, b.byteLength); return Array.from({ length: 3 * d.getUint32(80, true) }, (_, i) => [0, 4, 8].map((k) => d.getFloat32(96 + 50 * Math.floor(i / 3) + 12 * (i % 3) + k, true))); };
await Promise.all(["tabuas", "corridas", "cilindros", "barrotes"].flatMap((estilo) => [[70, 15, 80, false], [90, 30, 95, false], [30, 20, 35, false], [70, 15, 80, true]].map(async ([rodape_h, rodape_g, pes_h, costas]) => {
  if (costas && estilo !== "tabuas") return;
  const com = { ...omissao, estilo, costas, pes: true, pes_h, rodape: true, rodape_h, rodape_g }, sem = { ...com, rodape: false }, q = `rodapé ${rodape_h} × ${rodape_g}, ${estilo}${costas ? " com fundo" : ""}`;
  const [a, b, s] = await Promise.all([correr(sem, "tabuas", "/estante.echo"), correr(com, "tabuas", "/estante.echo"), correr(com, "conectores", "/conectores.stl")]);
  if (b.falhou || s.falhou) { ok(false, `${q}: ${b.erros} ${s.erros}`); return; }
  const ea = lerEchos(a.log), eb = lerEchos(b.log), v = vertices(s.ficheiro), pe = v.filter((x) => x[2] < -0.01);
  const madeira = [...eb.barrotes.map(([o]) => [o[1], o[2]]), ...eb.cilindros.map(([o, d]) => [o[1] - d / 2, o[2]])].filter((x) => x[1] < 0);
  const y = Math.min(...pe.map((x) => x[1]), ...madeira.map((x) => x[0]));
  ok(y >= rodape_g + 1.99 && Math.abs(Math.min(...pe.map((x) => x[2])) + pes_h) < 0.01, `${q}: livre até ${y.toFixed(1)} mm da parede, pés no chão`);
  ok(JSON.stringify(ea.tabuas) === JSON.stringify(eb.tabuas) && JSON.stringify(ea.corte.pecas) === JSON.stringify(eb.corte.pecas), `${q}: as tábuas e a lista de corte não mudam`);
  if (["cilindros", "barrotes"].includes(estilo)) {
    const ys = (e) => Math.min(...e.barrotes.map(([o]) => o[1]), ...e.cilindros.map(([o]) => o[1]));
    ok(Math.abs(ys(eb) - ys(ea) - recuoPrumos(com)) < 0.01, `${q}: os apoios de trás avançam ${recuoPrumos(com).toFixed(1)} mm, como na simulação de peso`);
  } else {
    const n = Object.fromEntries(eb.impressao.map((x) => [x.part, x.qtd])), m = Object.fromEntries(ea.impressao.map((x) => [x.part, x.qtd]));
    ok(n.pe_simples + n.pe_simples_tras === m.pe_simples && n.pe_duplo + n.pe_duplo_tras === m.pe_duplo, `${q}: tantos pés como sem rodapé`);
    for (const part of ["pe_simples_tras", "pe_duplo_tras"]) { const r = await correr(com, part, `/${part}.stl`), t = verStl(r.ficheiro); ok(!r.falhou && t.valido && t.zmin === 0 && t.tamanho[2] === pes_h + com.p, `  ${part}.stl: ${t.tamanho?.join(" × ")} mm`); }
  }
})));

// 10. Pés: somam-se à altura, sem mexer no resto da estante
for (const estilo of ["tabuas", "corridas", "cilindros", "barrotes"]) {
  const sem = { ...omissao, estilo, pes: false }, com = { ...omissao, estilo, pes: true, pes_h: 100 };
  const [a, b, con] = await Promise.all([correr(sem, "tabuas", "/estante.echo"), correr(com, "tabuas", "/estante.echo"), correr(com, "conectores", "/conectores.stl")]);
  const ea = lerEchos(a.log), eb = lerEchos(b.log), n = Object.fromEntries(eb.impressao.map((x) => [x.part, x.qtd]));
  const [largura_total, altura_total, linhas] = eb.etiquetas.COMPOSICAO[0];
  const mods = resolverLinhas(linhas, largura_total, altura_total).mods, js = desenhoPes(mods, com);
  ok(!b.falhou && new RegExp(` x ${altura_total + 100} mm`).test(eb.dimensoes), `pés, ${estilo}: ${eb.dimensoes}`);
  ok(JSON.stringify(ea.tabuas) === JSON.stringify(eb.tabuas), `pés, ${estilo}: as tábuas não mudam`);
  const sc = verStl(con.ficheiro);
  ok(!con.falhou && sc.valido && Math.abs(sc.zmin + 100) < 0.01, `pés, ${estilo}: assentam no chão, em z=${sc.zmin}`);
  if (estilo === "tabuas") ok(n.pe_simples + 2 * n.pe_duplo === 2 * js.length, `pés: um por canto no chão (${n.pe_simples} simples, ${n.pe_duplo} duplos)`);
  else if (estilo === "corridas") {   // um pé por conector de baixo, à frente e atrás: simples nas pontas, duplo no meio
    const XI = 2 * com.w + com.t, ve = new DataView(con.ficheiro.buffer, con.ficheiro.byteOffset, con.ficheiro.byteLength);
    let x0 = Infinity, x1 = -Infinity;
    for (let i = 0; i < ve.getUint32(80, true); i++) for (let q = 0; q < 3; q++) if (ve.getFloat32(84 + i * 50 + 12 + q * 12 + 8, true) < -99.9) { const x = ve.getFloat32(84 + i * 50 + 12 + q * 12, true); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    ok(n.pe_simples === 4 && n.pe_simples + n.pe_duplo === 2 * js.length && js.filter((r) => r.l === XI).length === 2, `pés, ${estilo}: um por conector de baixo (${n.pe_simples} simples, ${n.pe_duplo} duplos)`);
    ok(x0 > js[0].x && x1 < js.at(-1).x + js.at(-1).l, `pés, ${estilo}: dentro do desenho, de ${x0.toFixed(1)} a ${x1.toFixed(1)} mm`);
  } else {
    const madeira = estilo === "barrotes" ? eb.barrotes.map(([o, q]) => [o[0], o[2], q[0], q[2]]) : eb.cilindros.map(([o, d, h]) => [o[0] - d / 2, o[2], d, h]);
    const pe = madeira.filter((q) => q[1] < 0);
    ok(n.ponteira === pe.length && n.ponteira === 2 * js.length && !n.pe, `pés, ${estilo}: ${n.ponteira} ponteiras, sem placas de chão`);
    ok(js.every((r) => pe.some((q) => Math.abs(q[0] - r.x) < 0.01 && Math.abs(q[2] - r.l) < 0.01)), `pés, ${estilo}: no mesmo sítio no desenho e no modelo`);
    const vol = eb.tabuas.concat(eb.barrotes).reduce((q, [, s]) => q + s[0] * s[1] * s[2], 0) + eb.cilindros.reduce((q, [, d, h]) => q + (Math.PI * d * d * h) / 4, 0);
    const peso = new Peso({ largura_total, altura_total, linhas }, com);
    ok(Math.abs(peso.madeira / (vol * MADEIRA.rho * 1e-9) - 1) < 1e-3, `pés, ${estilo}: contam para o peso da madeira`);
  }
  for (const { part } of listaPecas(eb.impressao, cfgPecas, scad, eb.contagens, com).filter((x) => /^(pe_|ponteira)/.test(x.part))) {
    const r = await correr(com, part, `/${part}.stl`), s = r.ficheiro ? verStl(r.ficheiro) : { valido: false };
    ok(!r.falhou && s.valido && s.zmin === 0, `${part}.stl (${estilo}): ${s.tamanho?.join(" × ")} mm`);
  }
  const baixo = await correr({ ...com, pes_h: 5 }, "tabuas", "/estante.echo");
  ok(baixo.falhou && /pés demasiado baixos/.test(baixo.log), `pés, ${estilo}: 5 mm é recusado`);
  // baixos: sempre impressos. Com 58 mm, nos cilindros e barrotes, já são de madeira
  await Promise.all([8, 10, 57, 58].map(async (pes_h) => {
    const v = { ...com, pes_h }, x = await correr(v, "tabuas", "/estante.echo"), y = await correr(v, "conectores", "/conectores.stl");
    const e = lerEchos(x.log), s = verStl(y.ficheiro), nomes = e.impressao.filter((q) => q.qtd && /^(pe|ponteira)/.test(q.part)).map((q) => q.part);
    const certo = ["tabuas", "corridas"].includes(estilo) ? "pe_simples,pe_duplo" : pes_h < 58 ? "pe_baixo" : "ponteira";
    ok(!x.falhou && s.valido && Math.abs(s.zmin + pes_h) < 0.01 && nomes.join() === certo && peDeMadeira(v) === (certo === "ponteira"), `pés, ${estilo}, ${pes_h} mm: ${nomes.join(" e ")}, no chão em z=${s.zmin}`);
    for (const part of nomes) { const r = await correr(v, part, `/${part}.stl`), q = verStl(r.ficheiro); ok(!r.falhou && q.valido && q.zmin === 0, `  ${pes_h} mm, ${part}.stl: ${q.tamanho?.join(" × ")} mm`); }
    const peso = new Peso({ largura_total, altura_total, linhas }, v), vol = e.tabuas.concat(e.barrotes).reduce((q, [, t]) => q + t[0] * t[1] * t[2], 0) + e.cilindros.reduce((q, [, d, h]) => q + (Math.PI * d * d * h) / 4, 0);
    ok(Math.abs(peso.madeira / (vol * MADEIRA.rho * 1e-9) - 1) < 1e-3, `  ${pes_h} mm: peso da madeira certo`);
  }));
}

// Em degraus: onde uma linha acaba por cima de uma junta, os apoios ficam no mesmo eixo
await Promise.all(["cilindros", "barrotes"].map(async (estilo) => {
  const comp = { largura_total: 2400, altura_total: 1200, linhas: [[440, [800, 400, 400, 800]], [400, [800, 800]], [360, [800]]] }, v = { ...omissao, estilo, ...comp };
  const r = await correr(v, "tabuas", "/estante.echo"), e = lerEchos(r.log), des = desenhoPrumos(resolverLinhas(comp.linhas, 2400, 1200).mods, v);
  const eixo = estilo === "barrotes" ? e.barrotes.map(([o, q]) => [o[0] + q[0] / 2, o[2]]) : e.cilindros.map(([o]) => [o[0], o[2]]);
  const chao = eixo.filter((q) => q[1] < 100), cima = eixo.filter((q) => q[1] >= 100);
  ok(!r.falhou && cima.length === 10 && cima.every((q) => chao.some((c) => Math.abs(c[0] - q[0]) < 0.01)), `degraus, ${estilo}: todos os apoios por cima de outro, no mesmo eixo`);
  const igual = (x, y) => x.length === y.length && x.every((p) => y.some((q) => p.every((n, i) => Math.abs(n - q[i]) < 0.06)));
  ok(igual(des.prateleiras.map((q) => [q.x, q.z, q.l]), e.tabuas.map(([o, q]) => [o[0], o[2], q[0]])) && des.prumos.every((q) => eixo.some((c) => Math.abs(c[0] - q.x - q.l / 2) < 0.01)), `degraus, ${estilo}: o desenho da página é igual ao modelo`);
  const vol = e.tabuas.concat(e.barrotes).reduce((q, [, s]) => q + s[0] * s[1] * s[2], 0) + e.cilindros.reduce((q, [, d, h]) => q + (Math.PI * d * d * h) / 4, 0);
  ok(Math.abs(new Peso(comp, v).madeira / (vol * MADEIRA.rho * 1e-9) - 1) < 1e-3, `degraus, ${estilo}: peso da madeira certo`);
}));

// 11. Guia de montagem: os parafusos desenhados têm de cair em furos das peças
{
  // a reta paralela a z em (x, y), entre z0 e z1, bate em algum triângulo?
  const bate = (bytes, x, y, z0, z1) => {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = dv.getUint32(80, true);
    for (let i = 0; i < n; i++) {
      const [a, b, c] = [0, 1, 2].map((v) => [0, 1, 2].map((q) => dv.getFloat32(84 + i * 50 + 12 + v * 12 + q * 4, true)));
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(area) < 1e-9) continue;
      const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
      if (z > z0 && z < z1) return true;
    }
    return false;
  };
  for (const costas of [false, true]) {
    const v = { ...omissao, costas, linhas: [[360, [440, 440]]], largura_total: 880, altura_total: 360 };
    const [e, c] = await Promise.all([correr(v, "tabuas", "/estante.echo"), correr(v, "conectores", "/conectores.stl")]);
    const [f] = lerEchos(e.log).etiquetas.GUIA[0], D = v.D;
    const furos = [f[0], 440 - f[0], 440 + f[0], 880 - f[0]].flatMap((x) => [[x, D - f[1]], [x, f[2]]]);
    ok(furos.every(([x, y]) => !bate(c.ficheiro, x, y, -1, v.p + 1)) && furos.every(([x, y]) => bate(c.ficheiro, x, y + 4, -1, v.p + 1)), `guia, caixas ${costas ? "com" : "sem"} costas: parafusos da base nos furos`);
  }
  for (const [estilo, part] of [["cilindros", "flange"], ["barrotes", "encaixe"]]) {
    const v = { ...omissao, estilo }, [e, c] = await Promise.all([correr(v, "tabuas", "/estante.echo"), correr(v, part, "/peca.stl")]);
    const [baixo, cima] = lerEchos(e.log).etiquetas.GUIA[0], furos = estilo === "barrotes" ? cima : baixo;
    ok(furos.length === 4 && furos.every(([x, y]) => !bate(c.ficheiro, x, y, -1, v.p + 1)) && furos.every(([x, y]) => bate(c.ficheiro, x - Math.sign(x) * 4, y, -1, v.p + 1)), `guia, ${estilo}: parafusos da placa nos furos`);
  }
  // O mesmo com prateleiras corridas: os furos da placa do pé (em baixo) e os das abas (no meio)
  const v = { ...omissao, estilo: "corridas", linhas: [[320, [440, 440]], [320, [440, 440]]], largura_total: 880, altura_total: 640, parede: false };
  const [e, c] = await Promise.all([correr(v, "tabuas", "/estante.echo"), correr(v, "conectores", "/conectores.stl")]);
  const et = lerEchos(e.log).etiquetas, [fp, fa, [fy, zf, zi], mg] = et.GUIA[0], zb = et.APOIOS[0][2], D = v.D, eixos = [mg, 440, 880 - mg];
  const furos = (k, d, dp) => [eixos[0] + dp, eixos[1] - d, eixos[1] + d, eixos[2] - dp].flatMap((x) => [fy, D - fy].map((y) => [x, y, zb[k]]));
  const todos = [...furos(0, fp[0], fp[0] - mg), ...furos(1, fa[0], fa[0])];
  ok(todos.every(([x, y, z]) => !bate(c.ficheiro, x, y, z - v.p - 1, z + 0.2)) && todos.every(([x, y, z]) => bate(c.ficheiro, x, y + 4.5, z - v.p - 1, z + 0.2)), "guia, corridas: parafusos da prateleira nos furos");
  // os das divisórias, ao longo de x: nas pontas por fora, no meio por dentro
  // na face da parede: nada no eixo e, à volta, a boca redonda do caixilho da capa
  const vx = vertices(c.ficheiro), z0 = zb[0] + v.t + v.p, raio = (q, y, z) => Math.hypot(q[1] - y, q[2] - z), naFace = (x) => vx.filter((q) => Math.abs(q[0] - x) < 0.05);
  const furo = (x, y, z) => { const f = naFace(x); return !f.some((q) => raio(q, y, z) < v.cap_d / 2 - 0.3) && f.filter((q) => Math.abs(raio(q, y, z) - v.cap_d / 2) < 0.1).length >= 12; };
  ok(furo(0, fy, z0 + zf) && furo(880, D - fy, zb[1] - v.p - zf) && furo(440 + mg, fy, z0 + zi) && furo(440 - mg, D - fy, zb[1] - v.p - zi) && !furo(440 + mg, fy, z0 + zf), "guia, corridas: parafusos das divisórias nos furos");
}

// 11b. Esquadros de parede: dois por nível, encostados à parede, com os parafusos nos furos
await Promise.all([["tabuas", false], ["tabuas", true], ["corridas", false], ["cilindros", false], ["barrotes", false]].map(async ([estilo, costas]) => {
  const v = { ...omissao, estilo, costas, parede: true, parede_g: 12, largura_total: 1600, altura_total: 800, linhas: [[400, [800, 800]], [400, [800, 800]]] };
  const [r, p, com, sem] = await Promise.all([correr(v, "tabuas", "/estante.echo"), correr(v, "esquadro", "/esquadro.stl"), correr(v, "conectores", "/conectores.stl"), correr({ ...v, parede: false }, "conectores", "/conectores.stl")]);
  const e = lerEchos(r.log), [onde, , , comp, bucha] = e.etiquetas.ESQUADRO[0], s = verStl(p.ficheiro), nome = `esquadro, ${estilo}${costas ? " com fundo" : ""}`;
  ok(!r.falhou && onde.length === 4 && e.impressao.find((x) => x.part === "esquadro").qtd === 4, `${nome}: dois por nível`);
  ok(!p.falhou && s.valido && s.zmin === 0, `${nome}: ${s.tamanho?.join(" × ")} mm`);
  ok(verStl(com.ficheiro).valido && verStl(sem.ficheiro).valido, `${nome}: conectores válidos com e sem`);
  ok(costas ? onde.every((q) => q[1] === v.w + v.t) : onde.every((q) => q[1] === -12), `${nome}: ${costas ? "por dentro do fundo" : "encostado à parede"}`);
  ok(comp - 6 <= v.t - 2.5 && bucha >= 6 + 50 + (costas ? v.t + v.w + 12 : 0), `${nome}: parafusos de ${comp} e ${bucha} mm`);
}));

// 11c. Canto: uma união por fila (ou por nível) na ponta de x maior, feita para o ângulo; as
// listas das duas estantes somam-se e a segunda fica encostada à aresta da frente da primeira
{
  const { juntarEchos, lugarSegunda } = await import(path.join(raiz, "web/modelo.js"));
  const base = { ...omissao, largura_total: 1600, altura_total: 800, linhas: [[400, [800, 800]], [400, [800, 800]]] };
  await Promise.all(["tabuas", "corridas", "cilindros", "barrotes"].map(async (estilo) => {
    const v = { ...base, estilo, canto_ang: 120 }, apo = ["cilindros", "barrotes"].includes(estilo);
    const [r, p, com, sem] = await Promise.all([correr(v, "tabuas", "/estante.echo"), correr(v, "uniao", "/uniao.stl"), correr(v, "conectores", "/conectores.stl"), correr({ ...v, canto_ang: 0 }, "conectores", "/conectores.stl")]);
    const e = lerEchos(r.log), [ang, x, zs, d] = e.etiquetas.CANTO[0], s = verStl(p.ficheiro), c = verStl(com.ficheiro), c0 = verStl(sem.ficheiro);
    ok(!r.falhou && ang === 120 && x === 1600 && zs.length === 2 && e.impressao.find((q) => q.part === "uniao").qtd === 2, `canto, ${estilo}: uma união por ${apo ? "nível" : "fila"}`);
    ok(!p.falhou && s.valido && s.zmin > -23 && (apo ? s.tamanho[2] === 6 : s.tamanho[2] === 44), `canto, ${estilo}: união de ${s.tamanho?.join(" × ")} mm`);
    ok(c.valido && c.n > c0.n && c.tamanho[0] > c0.tamanho[0], `canto, ${estilo}: as uniões saem para lá da ponta`);
    const paraf = e.parafusos.filter((l) => /uniões/.test(l)).map((l) => Number(l.match(/(\d+)$/)[1]));
    ok(apo ? String(paraf) === "8" && d[4] - d[3] <= v.t - 2.5 : String(paraf) === "4,4" && d[5] - 3 <= v.t - 2.5 && d[6] >= v.t + 9 && d[6] <= v.t + v.w + d[4], `canto, ${estilo}: parafusos ${paraf}`);
    // a segunda estante: os mesmos valores, sem canto; as listas somam-se
    const r2 = await correr({ ...v, canto_ang: 0, largura_total: 800, linhas: [[400, [800]], [400, [800]]] }, "tabuas", "/estante.echo"), e2 = lerEchos(r2.log), j = juntarEchos(e, e2);
    const total = (x) => x.corte.pecas.reduce((s, q) => s + q.qtd, 0), pecas = (x) => x.impressao.reduce((s, q) => s + q.qtd, 0);
    ok(!r2.falhou && total(j) === total(e) + total(e2) && pecas(j) === pecas(e) + pecas(e2) && j.contagens.PARAFUSOS === e.contagens.PARAFUSOS + e2.contagens.PARAFUSOS, `canto, ${estilo}: ${total(j)} tábuas e ${pecas(j)} peças nas duas estantes`);
    ok(new Set(j.corte.pecas.map((q) => `${q.nome}|${q.a}|${q.b}`)).size === j.corte.pecas.length && j.parafusos.length === new Set(j.parafusos.map((l) => l.replace(/\d+$/, ""))).size, `canto, ${estilo}: sem linhas repetidas`);
  }));
  // a ponta da segunda (x = 0, y = D) cai na aresta da frente da primeira (x, D), em qualquer ângulo
  ok([60, 90, 120, 150].every((a) => {
    const l = lugarSegunda(1600, 300, a), q = [l.x - 300 * Math.sin(l.roda), l.y + 300 * Math.cos(l.roda)];
    return Math.abs(q[0] - 1600) < 1e-6 && Math.abs(q[1] - 300) < 1e-6 && Math.abs(l.roda - ((180 - a) * Math.PI) / 180) < 1e-9;
  }), "canto: a segunda estante toca na primeira pela aresta da frente");
  const sem = await correr({ ...base, linhas: [[400, [800, 800]], [400, [800]]], canto_ang: 90 }, "tabuas", "/estante.echo");
  ok(!sem.falhou && lerEchos(sem.log).etiquetas.CANTO[0][2].length === 1, "canto: uma fila que não chega à ponta não leva união");
  const fora = await correr({ ...base, canto_ang: 170 }, "tabuas", "/estante.echo");
  ok(fora.falhou && fora.erros.some((l) => /60 e 150/.test(l)), "canto: ângulo fora dos limites recusado");
}

// 12. Um assert do modelo tem de chegar como erro legível
const mau = await correr({ ...omissao, p: 1 }, "tabuas", "/estante.echo");
const msg = mau.erros.filter((l) => l.startsWith("ERROR")).map(mensagemErro).join("; ");
ok(mau.falhou && /paredes demasiado finas/.test(msg), `p=1 é recusado: "${msg}"`);
const grosso = await correr({ ...omissao, t: 30 }, "tabuas", "/estante.echo");
const msg2 = grosso.erros.filter((l) => l.startsWith("ERROR")).map(mensagemErro).join("; ");
ok(grosso.falhou && msg2.length > 0, `t=30 é recusado: "${msg2}"`);

console.log(falhas ? `\n${falhas} falha(s)` : "\ntudo bem");
process.exit(falhas ? 1 : 0);
