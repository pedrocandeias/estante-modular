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
import { argumentos, lerParametros, lerEchos, lerErros, mensagemErro, listaPecas } from "../web/modelo.js";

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
for (const n of cfgParam.principais) ok(n in omissao, `parâmetro principal ${n} existe no .scad`);
for (const [n, c] of Object.entries(cfgParam.campos)) {
  if (!(n in omissao)) { console.log(`aviso parametros.json tem ${n}, que já não existe no .scad`); continue; }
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
const pecas = listaPecas(echos.impressao, cfgPecas, scad);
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

// 6. Um assert do modelo tem de chegar como erro legível
const mau = await correr({ ...omissao, p: 1 }, "tabuas", "/estante.echo");
const msg = mau.erros.filter((l) => l.startsWith("ERROR")).map(mensagemErro).join("; ");
ok(mau.falhou && /paredes demasiado finas/.test(msg), `p=1 é recusado: "${msg}"`);

console.log(falhas ? `\n${falhas} falha(s)` : "\ntudo bem");
process.exit(falhas ? 1 : 0);
