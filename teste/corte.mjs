// Testa o plano de corte (web/corte.js): nenhuma peça se perde, sai da tábua ou se sobrepõe.
import assert from "node:assert/strict";
import { areaTabuas, planoDeCorte, comLetras, lerMedidas, escreverMedidas, cortesNaLoja, ORIGEM } from "../web/corte.js";

const ok = (nome, f) => { f(); console.log("ok  ", nome); };
function conferir(pecas, m) {
  const p = planoDeCorte(pecas, m), cont = {};
  for (const [parte, comp, larg] of [[p.tabuas, m.c, m.l], [p.apoios, m.apoio, Infinity]]) {
    assert.equal(parte.planos.reduce((s, x) => s + x.qtd, 0), parte.n);
    for (const t of parte.planos) {
      let y = -m.serra;
      for (const f of t.faixas) {
        assert.ok(f.y >= y + m.serra - 1e-6 && f.y + f.b <= larg + 1e-6, "faixa dentro da tábua");
        y = f.y + f.b;
        let x = -m.serra;
        for (const q of f.pecas) {
          assert.ok(q.x >= x + m.serra - 1e-6 && q.x + q.a <= comp + 1e-6 && q.b <= f.b, "peça dentro da faixa, com a serra pelo meio");
          x = q.x + q.a; cont[q.letra] = (cont[q.letra] || 0) + t.qtd;
        }
      }
    }
    assert.ok(parte.uso <= 1 + 1e-9);
  }
  const g = new Set([...p.tabuas.grandes, ...p.apoios.grandes].map((x) => x.letra));
  for (const l of p.letras) assert.equal(cont[l.letra] || 0, g.has(l.letra) ? 0 : l.qtd, `quantidade de ${l.letra}`);
  return p;
}
const t = (qtd, a, b, nome = "lateral") => ({ qtd, nome, a, b });

ok("caso à mão: 8 peças de 1220 × 300 numa placa", () => {
  const p = conferir([t(8, 1218, 300)], ORIGEM);          // 2 × 1218 + 3 = 2439; 4 × 300 + 9 = 1209
  assert.equal(p.tabuas.n, 1); assert.equal(p.tabuas.planos[0].faixas.length, 4);
  assert.equal(conferir([t(8, 1219, 300)], ORIGEM).tabuas.n, 2);   // com a serra já não cabem duas ao comprido
});
ok("peça do tamanho exato da tábua", () => assert.equal(conferir([t(3, 2000, 300)], { c: 2000, l: 300, serra: 3, apoio: 2400 }).tabuas.n, 3));
ok("o que não cabe é dito, e o resto faz-se", () => {
  const p = conferir([t(1, 2600, 300), t(2, 400, 300), t(4, 2500, 28, "cilindro Ø28")], ORIGEM);
  assert.equal(p.tabuas.grandes.length, 1); assert.equal(p.apoios.grandes.length, 1); assert.equal(p.tabuas.n, 1); assert.equal(p.apoios.n, 0);
});
ok("apoios: melhor do que cortar pela ordem", () => {
  const p = conferir([t(4, 1100, 28, "cilindro Ø28"), t(4, 700, 28, "cilindro Ø28"), t(4, 590, 28, "cilindro Ø28")], ORIGEM);   // 1100+700+590+6 = 2396
  assert.equal(p.apoios.n, 4);
});
ok("letras: medidas iguais são a mesma peça", () => {
  const l = comLetras([t(2, 400, 296, "base/tampo"), t(3, 400, 296), t(1, 400, 296, "barrote 30×50")]);
  assert.deepEqual(l.map((x) => [x.letra, x.qtd]), [["A", 5], ["B", 1]]);
});
ok("ao acaso, 300 listas", () => {
  let s = 5; const r = (a, b) => a + ((s = (s * 48271) % 2147483647) % (b - a + 1));
  for (let i = 0; i < 300; i++) conferir(Array.from({ length: r(1, 7) }, () => (r(0, 3) ? t(r(1, 12), r(100, 2500), r(100, 620)) : t(r(1, 20), r(100, 2300), 28, "cilindro Ø28"))), { c: r(1800, 2800), l: r(280, 1300), serra: r(0, 5), apoio: 2400 });
});
ok("cortes na loja, contados à mão", () => {
  const m = (c, l) => ({ c, l, serra: 3, apoio: 2400 }), n = (p, x) => cortesNaLoja(planoDeCorte(p, x));
  assert.equal(n([t(2, 799, 300)], m(2000, 300)).n, 2);             // largura certa: só os dois topos
  assert.equal(n([t(2, 799, 296)], m(2000, 300)).n, 3);             // mais um ao comprido
  assert.equal(n([t(1, 2000, 300)], m(2000, 300)).n, 0);            // tábua inteira
  assert.equal(n([t(8, 1218, 300)], ORIGEM).n, 4 + 8);              // 4 faixas; sobra 1 mm em cada ponta
  assert.equal(n([t(4, 799, 300)], m(2000, 300)).n, 4);             // duas tábuas iguais
  assert.deepEqual(n([t(1, 800, 229), t(1, 800, 230), t(1, 200, 400), t(4, 400, 28, "cilindro Ø28"), t(1, 9000, 100)], ORIGEM).pequenas.map((p) => p.letra), ["A", "C"]);
});
ok("área das tábuas, sem os apoios", () => assert.ok(Math.abs(areaTabuas(planoDeCorte([t(3, 1000, 300), t(2, 500, 296), t(9, 400, 28, "cilindro Ø28")], ORIGEM)) - 1.196) < 1e-9));
ok("medidas no endereço", () => {
  assert.deepEqual(lerMedidas(escreverMedidas(ORIGEM)), ORIGEM);
  for (const mau of ["", null, "2440", "2440x1220x3", "axbxcxd", "0x1220x3x2400", "2440x1220x99x2400"]) assert.equal(lerMedidas(mau), null);
});
console.log("\ntudo bem");
