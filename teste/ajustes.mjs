// Testa as contas do editor de módulos (web/ajustes.js): a estante mantém o tamanho.
import assert from "node:assert/strict";
import { escalar, mudarMedida, juntarModulo, tirarModulo, juntarLinha, tirarLinha } from "../web/ajustes.js";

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
console.log("\ntudo bem");
