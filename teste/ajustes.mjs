// Testa as contas do editor de módulos (web/ajustes.js), que mantêm o tamanho da estante, e o
// ficheiro de configuração (web/configuracao.js).
import assert from "node:assert/strict";
import { escalar, mudarMedida, juntarModulo, tirarModulo, juntarLinha, tirarLinha, duplicarLinha, duplicarModulo, podeDuplicar, trocar } from "../web/ajustes.js";
import { escrever, ler } from "../web/configuracao.js";

const soma = (m) => m.reduce((a, b) => a + b, 0);
const ok = (nome, f) => { f(); console.log("ok  ", nome); };
const comp = { largura_total: 2800, altura_total: 2200, linhas: [[480, [800, 400, 400, 400, 800]], [400, [800, 800, 400, 800]], [1320, [0, "cubo", 0]]] };
const arestas = (m) => m.map((_, i) => soma(m.slice(0, i + 1)));

ok("esticar para qualquer largura mantém as linhas cheias e as arestas alinhadas", () => {
  for (let l = 900; l <= 6000; l += 7) {
    const c = escalar(comp, "largura_total", l);
    const [a, b] = [arestas(c.linhas[0][1]), arestas(c.linhas[1][1])];
    assert.equal(a.at(-1), l); assert.equal(b.at(-1), l);
    assert.equal(a[0], b[0]); assert.equal(a[3], b[2]);
    assert.deepEqual(c.linhas[2][1], [0, "cubo", 0]);
  }
  for (let h = 700; h <= 3000; h += 7) assert.equal(soma(escalar(comp, "altura_total", h).linhas.map((l) => l[0])), h);
  assert.equal(comp.largura_total, 2800);
});
ok("mudar um módulo é compensado pelo do lado", () => {
  assert.deepEqual(mudarMedida([800, 400, 800], 0, 700, 2000), [700, 500, 800]);
  assert.deepEqual(mudarMedida([800, 400, 800], 2, 900, 2000, true), [800, 300, 900]);
  assert.deepEqual(mudarMedida([800, 400, 800], 2, 500, 2000, true), [800, 400, 500]);   // degrau
  assert.deepEqual(mudarMedida([800, 400, 800], 0, 1190, 2000), [1190, 400, 800]);       // não cabe: avisa-se
  assert.deepEqual(mudarMedida([0, 400], 1, 500, 2000), [0, 500]);
  assert.deepEqual(mudarMedida([800, 1200], 0, "cubo", 2000), ["cubo", 1200]);
});
ok("juntar e tirar módulos nunca deixa um com 0 mm", () => {
  assert.deepEqual(juntarModulo([800, 401], 1201), [400, 400, 401]);
  assert.deepEqual(juntarModulo([800], 2400), [800, 0]);
  assert.deepEqual(juntarModulo([0, "cubo"], 1200), [0, "cubo", 0]);
  assert.deepEqual(tirarModulo([800, 400, 300], 0), [1200, 300]);
  assert.deepEqual(tirarModulo([800, 400, 300], 2), [800, 700]);
  assert.deepEqual(tirarModulo([0, 400], 1), [0]);
});
ok("juntar e tirar linhas mantém a altura", () => {
  const l = juntarLinha(comp.linhas);
  assert.equal(l.length, 4); assert.equal(soma(l.map((x) => x[0])), 2200);
  assert.equal(soma(tirarLinha(comp.linhas, 1).map((x) => x[0])), 2200);
  assert.deepEqual(juntarLinha([[0, [0, 0]]]), [[0, [0, 0]], [0, [0, 0]]]);
});
ok("duplicar e trocar", () => {
  assert.deepEqual(duplicarModulo([800, 401, 799], 1, 2000), [800, 201, 200, 799]);   // cheia: divide-se
  assert.deepEqual(duplicarModulo([800], 0, 2400), [800, 800]);                        // há espaço
  assert.deepEqual(duplicarModulo([0, "cubo"], 1, 1200), [0, "cubo", "cubo"]);
  assert.equal(podeDuplicar([200, 800], 0, 1000), false);
  assert.equal(podeDuplicar([200], 0, 1000), true);
  const l = duplicarLinha(comp.linhas, 0);
  assert.deepEqual(l[0][1], l[1][1]); assert.notEqual(l[0][1], l[1][1]);
  assert.equal(l.length, 4); assert.equal(soma(l.map((x) => x[0])), 2200);
  assert.deepEqual(trocar([1, 2, 3], 0, 1), [2, 1, 3]);
});
ok("guardar e abrir a configuração", () => {
  const defs = [["estilo", "string"], ["t", "number"], ["pes", "boolean"], ["largura_total", "number"], ["altura_total", "number"]].map(([name, type]) => ({ name, type }));
  const valores = { estilo: "barrotes", t: 18, pes: true, ...comp };
  const r = ler(escrever({ valores, cor: "#2F5D8C", passo: "peso" }), defs);
  assert.deepEqual(r.valores, valores); assert.equal(r.cor, "#2f5d8c"); assert.equal(r.passo, "peso");
  for (const mau of ["", "{}", "[1]", "null", '{"programa":"STANT"}', escrever({ valores: { ...valores, linhas: [[1, ["x"]]] } }), escrever({ valores: { ...valores, linhas: [] } }), escrever({ valores: { ...valores, largura_total: "2" } })])
    assert.equal(ler(mau, defs), null);
  const x = ler(escrever({ valores: { ...valores, t: "18", outro: 1 }, cor: "red" }), defs);
  assert.equal("t" in x.valores, false); assert.equal("outro" in x.valores, false); assert.equal(x.cor, null);
});
console.log("\ntudo bem");
