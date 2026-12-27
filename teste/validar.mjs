// Testa as explicações dos campos inválidos (web/validar.js).
import assert from "node:assert/strict";
// idioma.js lê a página: aqui só interessa a língua
globalThis.document = { documentElement: { lang: "pt-PT", classList: { remove() {} } }, querySelectorAll: () => [], querySelector: () => null };
const { motivo } = await import("../web/validar.js");

const largura = { min: 140, max: 6000, passo: 1, unidade: "mm" };
const m = (valor, c = largura) => motivo({ ...c, valor });
for (const v of ["140", "2100", "2250", "6000"]) assert.equal(m(v), "");
assert.match(m("2.100"), /Lido como 2,1 mm. Escreve 2100/);
assert.match(m("100"), /^100 mm é pouco: o mínimo é 140 mm/);
assert.match(m("7000"), /demasiado: o máximo é 6000 mm/);
assert.match(m("2100.5"), /número inteiro/);
assert.match(m(""), /Falta/);
assert.match(motivo({ ...largura, valor: "", ilegivel: true }), /só o número/);
const serra = { min: 0, max: 10, passo: 0.1, unidade: "mm" };
for (const v of ["0", "0.3", "2.9", "3.2"]) assert.equal(m(v, serra), "");
assert.match(m("3.25", serra), /0,1 em 0,1/);
console.log("validar: tudo bem");
