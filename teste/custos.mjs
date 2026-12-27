// Testa a conta dos custos e o volume das peças (web/custos.js).
import assert from "node:assert/strict";
import { lerPreco, lerPrecos, escreverPrecos, volumeStl, custos, SEM_PRECOS } from "../web/custos.js";

for (const [t, n] of [["12,50", 12.5], ["12.5", 12.5], [" 24,99 € ", 24.99], ["0", 0], ["", null], [null, null], ["1250", 1250]]) assert.equal(lerPreco(t), n);
for (const t of ["1.250", "abc", "-3", "1,2,3", "12,345", "99999"]) assert.ok(Number.isNaN(lerPreco(t)), t);

const p = { tabua: 24.9, apoio: null, kg: 20, corte: 0.5, porM2: false };
assert.equal(escreverPrecos(p), "24.9xx20x0.5"); assert.deepEqual(lerPrecos("24.9xx20x0.5"), p);
assert.equal(escreverPrecos(SEM_PRECOS), "");
const ao = { ...p, porM2: true };
assert.equal(escreverPrecos(ao), "24.9xx20x0.5xm2"); assert.deepEqual(lerPrecos("24.9xx20x0.5xm2"), ao);
assert.ok(Math.abs(custos({ tabuas: 4, m2: 7.92, apoios: 0, cortes: 0, gramas: 0 }, ao).total - 197.21) < 1e-9);   // 7,92 × 24,90 = 197,208
for (const t of ["", null, "1x2", "axbxcxd", "1x2x3x4x5"]) assert.deepEqual(lerPrecos(t), SEM_PRECOS);

// à mão: 4 × 24,90 + 18 × 0,50 + 1,5 × 20 = 99,60 + 9 + 30
let c = custos({ tabuas: 4, apoios: 6, cortes: 18, gramas: 1500 }, p);
assert.ok(Math.abs(c.total - 138.6) < 1e-9); assert.deepEqual(c.falta, ["apoio"]); assert.equal(c.aCalcular, false);
c = custos({ tabuas: 4, apoios: 0, cortes: 18, gramas: null }, { ...p, corte: null });
assert.deepEqual(c.falta, []); assert.equal(c.aCalcular, true); assert.ok(Math.abs(c.total - 99.6) < 1e-9);   // o corte é facultativo

// cubo de 10 mm = 1 cm³, afastado da origem e com outros bytes antes no mesmo buffer
const q = (a, b, c, d) => [[a, b, c], [a, c, d]], v = (x, y, z) => [50 + 10 * x, 10 * y - 30, 10 * z + 7];
const V = [v(0,0,0), v(1,0,0), v(1,1,0), v(0,1,0), v(0,0,1), v(1,0,1), v(1,1,1), v(0,1,1)];
const tri = [q(0,3,2,1), q(4,5,6,7), q(0,1,5,4), q(1,2,6,5), q(2,3,7,6), q(3,0,4,7)].flat();
const b = new Uint8Array(16 + 84 + 50 * tri.length), d = new DataView(b.buffer, 16);
d.setUint32(80, tri.length, true);
tri.forEach((t, i) => t.forEach((k, j) => V[k].forEach((x, e) => d.setFloat32(96 + 50 * i + 12 * j + 4 * e, x, true))));
assert.ok(Math.abs(volumeStl(b.subarray(16)) - 1) < 1e-4);
console.log("custos: tudo bem");
