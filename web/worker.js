// Web Worker: corre o OpenSCAD (WebAssembly) fora da thread da página.
//
// openscad-wasm 0.0.4 = OpenSCAD 2025.07.18, com o backend manifold.
// Cada instância do wasm só aguenta uma chamada a callMain (depois disso o
// runtime fica num estado inválido), por isso cria-se uma instância nova por
// corrida. O módulo WebAssembly compilado é reaproveitado entre instâncias.

const FONTES = [
  "https://cdn.jsdelivr.net/npm/openscad-wasm@0.0.4/openscad.js",
  "https://unpkg.com/openscad-wasm@0.0.4/openscad.js",
];

const compilar = WebAssembly.compile;
let compilado = null;
WebAssembly.compile = (fonte) => (compilado ??= compilar(fonte));

let biblioteca = null;
async function carregar() {
  if (biblioteca) return biblioteca;
  let ultimoErro;
  for (const url of FONTES) {
    try { biblioteca = await import(url); return biblioteca; }
    catch (e) { ultimoErro = e; }
  }
  throw new Error(`Não foi possível carregar o OpenSCAD (${ultimoErro})`);
}

let scad = null;

self.onmessage = async ({ data }) => {
  const { id, tipo } = data;
  try {
    if (tipo === "scad") { scad = data.texto; self.postMessage({ id, ok: true }); return; }
    if (tipo === "iniciar") { await carregar(); self.postMessage({ id, ok: true }); return; }
    if (tipo !== "correr") throw new Error(`pedido desconhecido: ${tipo}`);

    const { createOpenSCAD } = await carregar();
    const log = [];
    const t0 = performance.now();
    const instancia = (await createOpenSCAD({
      print: (s) => log.push(s),
      printErr: (s) => log.push(s),
    })).getInstance();
    instancia.FS.writeFile("/estante.scad", scad);
    const t1 = performance.now();
    let rc;
    try { rc = instancia.callMain(data.args); }
    catch (e) { log.push(`ERROR: o OpenSCAD terminou com uma exceção (${e})`); rc = -1; }
    const t2 = performance.now();
    let ficheiro = null;
    try { ficheiro = instancia.FS.readFile(data.saida); } catch { /* sem saída */ }
    const msg = { id, ok: true, rc, log: log.join("\n"), ficheiro, ms: { iniciar: t1 - t0, correr: t2 - t1 } };
    self.postMessage(msg, ficheiro ? [ficheiro.buffer] : []);
  } catch (e) {
    self.postMessage({ id, ok: false, erro: String(e && e.message || e) });
  }
};
