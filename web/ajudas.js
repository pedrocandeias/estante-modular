// Ajudas do configurador: o "?" ao lado de cada opção abre uma caixa com um desenho e uma
// explicação. Os textos dos parâmetros do modelo estão em parametros.json ("ajuda"); os das
// outras opções, aqui. Os desenhos são SVG, com as medidas de origem do estante.scad.
import { T } from "./idioma.js";

// ------------------------------------------------------------
// Peças de desenho. m = madeira, m2 = madeira à sombra, p = plástico, d = em destaque
// ------------------------------------------------------------
const L = 300, A = 170;
const r1 = (x) => Math.round(x * 10) / 10;
const ret = (c, x, y, l, a) => `<rect class="${c}" x="${r1(x)}" y="${r1(y)}" width="${r1(l)}" height="${r1(a)}"/>`;
const pol = (c, ...pts) => `<polygon class="${c}" points="${pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(" ")}"/>`;
const lin = (c, x1, y1, x2, y2) => `<line class="${c}" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`;
const txt = (x, y, t, c = "") => `<text class="${c}" x="${r1(x)}" y="${r1(y)}">${t}</text>`;
const circ = (c, x, y, r) => `<circle class="${c}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`;
// Cota entre dois pontos. Se for curta, as setas ficam por fora a apontar para dentro.
function cota(x1, y1, x2, y2, nome = "", lado = 1) {
  const d = Math.hypot(x2 - x1, y2 - y1), u = [(x2 - x1) / d, (y2 - y1) / d], n = [-u[1] * lado, u[0] * lado], fora = d < 24;
  const seta = (x, y, s) => pol("seta", [x, y], [x - s * u[0] * 8 + n[0] * 3.6, y - s * u[1] * 8 + n[1] * 3.6], [x - s * u[0] * 8 - n[0] * 3.6, y - s * u[1] * 8 - n[1] * 3.6]);
  const k = fora ? 20 : 0;
  return lin("cota", x1 - u[0] * k, y1 - u[1] * k, x2 + u[0] * k, y2 + u[1] * k)
    + seta(x1, y1, fora ? 1 : -1) + seta(x2, y2, fora ? -1 : 1)
    + (nome ? txt((x1 + x2) / 2 + n[0] * 14, (y1 + y2) / 2 + n[1] * 14 + 5, nome, "nome") : "");
}
const guia = (x1, y1, x2, y2) => lin("guia", x1, y1, x2, y2);

// Esquadro de parede, em corte: a parede à esquerda, a prateleira por cima
function esquadro(g) {
  const x = 70, b = x + g;
  return ret("mesa", 20, 8, 50, 154) + ret("m", b, 40, 270 - b, 34) + pol("p d", [x, 74], [b + 74, 74], [b + 74, 85], [x + 34, 85], [x + 11, 108], [x + 11, 156], [x, 156])
    + ret("metal", 30, 122, 52, 6) + ret("metal", b + 48, 52, 5, 34) + txt(45, 30, T("parede", "wall")) + txt(200, 62, T("prateleira", "shelf"))
    + (g ? guia(x, 40, x, 14) + guia(b, 40, b, 14) + cota(x, 22, b, 22) : "");
}
function rodape(cotas) {
  const x = 78, y = 146;
  return ret("mesa", 28, 8, 50, y - 8) + ret(cotas ? "m2 forte" : "m2", x, y - 58, 16, 58) + ret("m", x, 66, 176, 10) + ret("vazio", x, 8, 176, 58) + ret("m", x, 8, 10, 58) + ret("m", x + 166, 8, 10, 58)
    + pol("p d", [x + 34, 76], [x + 60, 76], [x + 57, y], [x + 37, y]) + pol("p", [x + 150, 76], [x + 176, 76], [x + 173, y], [x + 153, y]) + lin("chao", 28, y, 280, y)
    + (cotas === "g" ? guia(x, y, x, 166) + guia(x + 16, y, x + 16, 166) + cota(x, 159, x + 16, 159) : cotas === "h" ? guia(16, y - 58, x, y - 58) + guia(16, y, 28, y) + cota(18, y - 58, 18, y) : txt(53, 40, T("parede", "wall")));
}
// Um módulo visto de frente e um pouco de cima, com a profundidade para a direita
const FX = 30, FY = 20;
function modulo(x, y, l, a, { e = 5, fundo = "" } = {}) {
  return ret(fundo || "vazio", x + e, y + e, l - 2 * e, a - 2 * e)
    + (fundo ? "" : pol("m2", [x + e, y + e], [x + e + FX, y + e - FY], [x + e + FX, y + a - e - FY], [x + e, y + a - e]))
    + (fundo ? "" : pol("m", [x + e, y + a - e], [x + e + FX, y + a - e - FY], [x + l - e + FX, y + a - e - FY], [x + l - e, y + a - e]))
    + ret("m", x, y, e, a) + ret("m", x + l - e, y, e, a) + ret("m", x, y, l, e) + ret("m", x, y + a - e, l, e)
    + pol("m", [x, y], [x + FX, y - FY], [x + l + FX, y - FY], [x + l, y])
    + pol("m2", [x + l, y], [x + l + FX, y - FY], [x + l + FX, y + a - FY], [x + l, y + a]);
}
const estante = (x, y, l, a) => modulo(x, y + a, l, a) + modulo(x + l, y + a, l, a) + modulo(x, y, l, a) + modulo(x + l, y, l, a);

// Corte de um canto das caixas, visto de frente (canto2 no estante.scad)
const cW = 4, cT = 18, cP = 3, cG = 25, ZP = 2 * cP + cT, ZA = ZP + cG, XI = 2 * cW + cT;
function canto({ destaque = "", mais = () => "" } = {}) {
  const s = 2.7, x = (v) => 90 + v * s, y = (v) => 152 - v * s;
  const caixa = (c, x0, z0, x1, z1) => ret(c, x(x0), y(z1), (x1 - x0) * s, (z1 - z0) * s);
  const cor = (n) => (destaque === n ? "p d" : "p");
  return caixa("m", cW, cP, 74, cP + cT) + caixa("m", cW, ZP, cW + cT, 54)
    + caixa(cor("w"), 0, 0, cW, ZA) + caixa(cor("p"), cW, 0, XI, cP) + caixa(cor("p"), cW, cP + cT, XI, ZP) + caixa(cor("i"), cW + cT, ZP, XI, ZA)
    + mais(x, y, s);
}
// Parafuso deitado ou de pé, em corte: ponta para (dx, dy)
function parafuso(x, y, dx, dy, comp = 44) {
  const n = [-dy, dx], q = (a, b) => [x + dx * a + n[0] * b, y + dy * a + n[1] * b];
  return pol("metal", q(0, -9), q(0, 9), q(5, 4), q(comp - 7, 4), q(comp, 0), q(comp - 7, -4), q(5, -4));
}
// Corte de um parafuso na parede do conector, muito aumentado (furo com capa no estante.scad)
function corteParafuso(mais, { capa = true, metal = true } = {}) {
  const s = 15, cx = 150, y0 = 52, y = (v) => y0 + v * s, x = (v) => cx + v * s, w = 4, cd = 8, ch = 1.2, hd = 7.2, sd = 4, k = (hd - sd) / 2;
  const meia = (l) => pol("p", [x(l * cd / 2), y(0)], [x(l * 9), y(0)], [x(l * 9), y(w)], [x(l * sd / 2), y(w)], [x(l * sd / 2), y(ch + k)], [x(l * hd / 2), y(ch)], [x(l * cd / 2), y(ch)]);
  return ret("m", x(-9), y(w), 18 * s, 60) + meia(-1) + meia(1)
    + (metal ? pol("metal", [x(-3.4), y(ch)], [x(3.4), y(ch)], [x(1.75), y(ch + 1.65)], [x(1.75), 170], [x(-1.75), 170], [x(-1.75), y(ch + 1.65)]) : "")
    + (capa ? ret("p d", x(-3.88), y(0), 7.76 * s, 1.1 * s) : "")
    + mais(x, y, { w, cd, ch, hd, sd, k });
}
// Copo do cilindro ou encaixe do barrote, em corte, aparafusado a uma prateleira
function copo(barrote) {
  const s = 2.3, cx = 150, y = (v) => 128 - v * s, ri = barrote ? 15 : 14, re = ri + 4, pl = barrote ? 36 : 29, g = 30;
  return ret("m", 20, y(0), 260, 18 * s) + ret("m", cx - ri * s, 0, 2 * ri * s, y(3))
    + ret("p", cx - pl * s, y(3), 2 * pl * s, 3 * s) + ret("p", cx - re * s, y(3 + g), 4 * s, g * s) + ret("p", cx + ri * s, y(3 + g), 4 * s, g * s)
    + guia(cx + re * s, y(3 + g), cx + re * s + 34, y(3 + g)) + guia(cx + pl * s, y(3), cx + pl * s + 8, y(3))
    + cota(cx + re * s + 28, y(3), cx + re * s + 28, y(3 + g), "", 1);
}
// Barrote visto de cima, na ponta da prateleira; a frente da estante fica em baixo
function barroteDeCima(eixo) {
  return ret("m", 60, 14, 200, 128) + ret("m2 forte", 108, 34, 54, 90)
    + txt(160, 161, T("frente da estante", "front of the shelf"))
    + (eixo === "x" ? cota(108, 24, 162, 24) : cota(176, 34, 176, 124));
}

const DESENHOS = {
  // --- Tipo, cor, tamanho e módulos
  tipo: () => [[40, "tabuas"], [113, "corridas"], [187, "cilindros"], [260, "barrotes"]].map(([x, v]) =>
    ret("m", x - 33, 30, 66, 9) + ret("m", x - 33, 122, 66, 9)
    + (v === "tabuas" ? pol("m2", [x - 14, 39], [x + 14, 39], [x + 14, 122], [x - 14, 122])
      : v === "corridas" ? ret("m2", x - 5, 39, 10, 83)
      : v === "cilindros" ? ret("m2", x - 7, 39, 14, 83) : ret("m2", x - 11, 39, 22, 83))
    + (v === "tabuas" ? ret("p", x - 18, 39, 36, 11) + ret("p", x - 18, 111, 36, 11)
      : v === "corridas" ? ret("p", x - 16, 27, 32, 3) + ret("p", x - 16, 39, 32, 3) + ret("p", x - 8, 42, 16, 11) + ret("p", x - 16, 131, 32, 3) + ret("p", x - 16, 119, 32, 3) + ret("p", x - 8, 108, 16, 11) : ret("p", x - 16, 39, 32, 3) + ret("p", x - 12.5, 42, 25, 11) + ret("p", x - 16, 119, 32, 3) + ret("p", x - 12.5, 108, 25, 11))
    + txt(x, 152, { tabuas: T("tábua", "board"), corridas: T("divisória", "divider"), cilindros: T("cilindro", "dowel"), barrotes: T("barrote", "batten") }[v])).join(""),
  cor: () => canto(),
  largura_total: () => estante(50, 34, 90, 50) + cota(50, 148, 230, 148),
  canto: () => lin("junta", 40, 30, 200, 30) + lin("junta", 200, 30, 200, 150) + ret("m", 60, 30, 100, 26) + ret("m d2", 174, 56, 26, 80),
  altura_total: () => estante(70, 34, 80, 56) + cota(52, 34, 52, 146),
  D: () => estante(60, 34, 80, 52) + cota(226, 142, 226 + FX, 142 - FY),
  altura_linha: () => ret("m", 60, 20, 180, 50) + ret("m d2", 60, 70, 180, 76) + [120, 180].map((x) => lin("junta", x, 20, x, 146)).join("") + cota(44, 70, 44, 146),
  medida: () => ret("m", 14, 40, 110, 70) + ret("m d2", 124, 40, 70, 70) + ret("m", 194, 40, 92, 70)
    + txt(69, 80, "800 mm", "nome") + txt(159, 80, "=", "nome") + txt(240, 80, "↔", "nome")
    + txt(69, 132, T("medida certa", "exact size")) + txt(159, 132, T("igual à altura", "same as height")) + txt(248, 132, T("automática", "automatic")) + cota(134, 48, 134, 102) + cota(132, 32, 186, 32),
  peso: () => ret("m", 30, 112, 240, 10) + ret("m2", 30, 122, 9, 40) + ret("m2", 261, 122, 9, 40)
    + [40, 62, 80, 104, 122, 146, 166, 186, 210, 232].map((x, i) => ret(i % 3 ? "livro" : "livro d2", x, 112 - 50 - (i * 7) % 18, i % 2 ? 16 : 20, 50 + (i * 7) % 18)).join("")
    + cota(30, 26, 270, 26, "1 m", -1),
  // --- Madeira, pés e parede
  t: () => pol("m", [40, 70], [100, 30], [270, 30], [210, 70]) + ret("m", 40, 70, 170, 32) + pol("m2", [210, 70], [270, 30], [270, 62], [210, 102])
    + guia(20, 70, 40, 70) + guia(20, 102, 40, 102) + cota(26, 70, 26, 102),
  costas: () => modulo(24, 42, 100, 92) + modulo(164, 42, 100, 92, { fundo: "m2 forte" }) + txt(74, 158, T("sem fundo", "without")) + txt(214, 158, T("com fundo", "with")),
  pes: () => modulo(24, 70, 100, 72) + modulo(164, 44, 100, 72) + [[168, 116], [246, 116]].map(([x, y]) => pol("p", [x, y], [x + 14, y], [x + 11, 142], [x + 3, 142])).join("")
    + lin("chao", 10, 142, 290, 142) + txt(74, 161, T("sem pés", "without")) + txt(214, 161, T("com pés", "with")),
  pes_h: () => modulo(80, 34, 130, 66) + [[86, 100], [186, 100]].map(([x, y]) => pol("p", [x, y], [x + 18, y], [x + 14, 144], [x + 4, 144])).join("")
    + lin("chao", 40, 144, 270, 144) + guia(54, 100, 80, 100) + cota(62, 100, 62, 144),
  cil_d: () => ret("m", 40, 68, 150, 54) + `<ellipse class="m" cx="40" cy="95" rx="13" ry="27"/>` + circ("m2 forte", 238, 95, 27) + guia(238 - 27, 95, 238 - 27, 44) + guia(238 + 27, 95, 238 + 27, 44) + cota(211, 50, 265, 50),
  cil_g: () => copo(false),
  bar_x: () => barroteDeCima("x"),
  bar_y: () => barroteDeCima("y"),
  bar_g: () => copo(true),
  // de lado: a parede à esquerda, o rodapé e a estante encostada por cima dele
  rodape: () => rodape(),
  rodape_h: () => rodape("h"),
  rodape_g: () => rodape("g"),
  parede: () => esquadro(0),
  parede_g: () => esquadro(26),
  // --- Plano de corte
  placa: () => ret("m", 24, 30, 252, 110) + ret("m2", 24, 30, 120, 50) + ret("m2", 147, 30, 90, 50) + ret("m2", 24, 83, 120, 50) + cota(24, 18, 276, 18) + cota(12, 140, 12, 30) + txt(150, 160, T("o veio ao comprido", "grain lengthwise")),
  serra: () => ret("m", 30, 50, 112, 70) + ret("m", 158, 50, 112, 70) + ret("metal", 146, 14, 8, 122) + guia(142, 50, 142, 158) + guia(158, 50, 158, 158) + cota(142, 150, 158, 150),
  // --- Conectores
  c: () => ret("p", 60, 20, 26, 130) + ret("p", 214, 20, 26, 130) + ret("p", 60, 124, 180, 26) + ret("m", 98, 8, 104, 104)
    + cota(86, 60, 98, 60) + cota(202, 60, 214, 60) + txt(150, 64, T("tábua", "board")) + txt(150, 142, T("conector", "connector")),
  furos: () => canto({ mais: (x, y, s) => parafuso(x(15), y(0), 0, -1, 16 * s) + parafuso(x(0), y(ZP + cG / 2), 1, 0, 16 * s) }),
  capas: () => corteParafuso((x, y) => txt(x(0), 34, T("capa", "cap"), "nome") + lin("cota", x(0), 38, x(0), y(0.4)) + txt(x(-6.4), y(2.4), T("conector", "connector")) + txt(x(-6.4), y(5.4), T("madeira", "wood"))),
  w: () => canto({ destaque: "w", mais: (x, y) => guia(x(0), y(ZA), x(0), 6) + cota(x(0), 12, x(cW), 12) }),
  p: () => canto({ destaque: "p", mais: (x, y) => guia(x(XI), y(ZP), x(52), y(ZP)) + guia(x(XI), y(cP + cT), x(52), y(cP + cT)) + cota(x(46), y(cP + cT), x(46), y(ZP)) }),
  G: () => canto({ mais: (x, y) => guia(x(XI), y(ZA), x(40), y(ZA)) + guia(x(XI), y(ZP), x(40), y(ZP)) + cota(x(35), y(ZP), x(35), y(ZA)) }),
  A: () => ret("m", 50, 96, 240, 40) + ret("m2", 50, 0, 240, 90) + ret("p", 50, 36, 100, 106) + circ("furo", 100, 62, 7) + guia(50, 142, 50, 164) + guia(150, 142, 150, 164) + cota(50, 157, 150, 157) + txt(220, 46, T("lateral", "side board")) + txt(220, 121, "base"),
  ch: () => ret("p", 24, 40, 96, 100) + pol("p", [176, 40], [250, 40], [272, 62], [272, 140], [176, 140]) + pol("fantasma", [250, 40], [272, 40], [272, 62]) + cota(250, 28, 272, 28)
    + txt(72, 160, T("sem chanfro", "no chamfer")) + txt(224, 160, T("com chanfro", "chamfered")),
  clip_len: () => ret("m", 30, 14, 240, 128) + ret("m2", 44, 28, 212, 100) + [[30, 14], [240, 14], [30, 112], [240, 112]].map(([x, y]) => ret("p", x, y, 30, 30)).join("") + [14, 112].map((y) => ret("p d", 132, y, 36, 30)).join("") + cota(132, 156, 168, 156),
  base_cut: () => { const cx = 150, y0 = 128, k = 24; return pol("p", [cx - k, y0], [cx + k, y0], [cx + 100, y0 - 76], [cx + 74, y0 - 102], [cx, y0 - 28], [cx - 74, y0 - 102], [cx - 100, y0 - 76])
    + pol("fantasma", [cx - k, y0], [cx + k, y0], [cx, y0 + k]) + lin("chao", 20, y0, 280, y0) + cota(cx + 6, y0 + k + 4, cx + k + 6, y0 + 4) + txt(56, 146, T("mesa", "print bed")) + txt(cx, y0 - 60, "45°", "nome"); },
  screw_d: () => corteParafuso((x, y, m) => guia(x(-m.sd / 2), y(3), x(-m.sd / 2), 150) + guia(x(m.sd / 2), y(3), x(m.sd / 2), 150) + cota(x(-m.sd / 2), 140, x(m.sd / 2), 140), { capa: false, metal: false }),
  head_d: () => corteParafuso((x, y, m) => guia(x(-m.hd / 2), y(m.ch), x(-m.hd / 2), 26) + guia(x(m.hd / 2), y(m.ch), x(m.hd / 2), 26) + cota(x(-m.hd / 2), 32, x(m.hd / 2), 32), { capa: false }),
  cap_d: () => corteParafuso((x, y, m) => guia(x(-m.cd / 2), y(0), x(-m.cd / 2), 26) + guia(x(m.cd / 2), y(0), x(m.cd / 2), 26) + cota(x(-m.cd / 2), 32, x(m.cd / 2), 32), { capa: false }),
  cap_h: () => corteParafuso((x, y, m) => guia(x(-m.cd / 2), y(m.ch), x(4.8), y(m.ch)) + cota(x(0), y(0), x(0), y(m.ch)), { capa: false }),
  cap_c: () => ret("p", 20, 50, 82, 90) + ret("p", 198, 50, 82, 90) + ret("p", 20, 112, 260, 28) + ret("p d", 114, 50, 72, 54) + cota(102, 76, 114, 76) + cota(186, 76, 198, 76) + txt(150, 40, T("capa", "cap"), "nome"),
  cap_n: () => ret("mesa", 60, 12, 180, 146) + [0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2, 3, 4].map((j) => (j * 5 + i < 24 ? circ("p", 86 + i * 32, 30 + j * 27.5, 10.5) : ""))).join(""),
};

const TEXTOS = {
  placa: [T("A tábua que vais comprar", "The board you will buy"), T("O tamanho em que a loja vende a madeira. Escolhe uma medida ou escreve outra. A primeira medida é a do veio, e as peças ficam ao comprido com ele.", "The size your shop sells. Choose one or type another. The first number is along the grain, and the parts run lengthwise with it.")],
  serra: [T("Largura do corte da serra", "Width of the saw cut"), T("A madeira que o disco come em cada corte. Uma serra circular leva cerca de 3 mm; pergunta na loja se forem eles a cortar.", "The wood the blade removes with each cut. A circular saw takes about 3 mm; ask the shop if they do the cutting.")],
  tipo: [T("O que segura as prateleiras", "What holds up the shelves"), T("Nas caixas, cada módulo tem laterais em tábua. Nas prateleiras corridas, uma tábua comprida passa por cima de várias divisórias, também em tábua. Nas outras duas versões, as prateleiras são tábuas pousadas em apoios à frente e atrás, redondos ou rectangulares.", "In the boxes, each module has sides made of board. With long shelves, one long board runs over several dividers, also made of board. In the other two versions the shelves are boards resting on posts at the front and back, round or rectangular.")],
  cor: [T("O que é um conector", "What a connector is"), T("É a peça impressa em 3D, aqui a cores, que segura as tábuas no sítio. O peso passa de madeira para madeira; o conector só as posiciona e trava.", "It is the 3D-printed part, shown in colour, that keeps the boards in place. The weight goes from wood to wood; the connector only positions and locks them.")],
  canto: [T("Estante de canto", "Corner shelf"), T("Vista de cima: uma segunda estante encostada à ponta direita da primeira, cada uma na sua parede. Tocam-se pela aresta da frente e o vão atrás delas fica aberto. As filas têm as mesmas alturas nas duas; a largura e os módulos escolhem-se em cada uma. Uma peça impressa para o ângulo das paredes prende uma à outra. Se o canto for para o outro lado, desenha primeiro a estante da esquerda.", "Seen from above: a second shelf against the right-hand end of the first, each on its own wall. They touch along the front edge and the gap behind them stays open. The rows have the same heights in both; the width and the modules are chosen for each. A piece printed for the angle of the walls holds one to the other. If the corner goes the other way, draw the left-hand shelf first.")],
  largura_total: [T("Largura total", "Total width"), T("De uma ponta à outra da estante, por fora. Deixa uns milímetros livres se ficar entre duas paredes.", "From one end of the shelf to the other, on the outside. Leave a few millimetres free if it goes between two walls.")],
  altura_total: [T("Altura total", "Total height"), T("Do fundo da fila de baixo ao topo, por fora. Se escolheres pés, a altura deles soma-se a esta.", "From the bottom of the lowest row to the top, on the outside. If you choose feet, their height is added to this.")],
  altura_linha: [T("Altura da fila", "Row height"), T("Medida por fora, já com as tábuas. O espaço livre lá dentro é uns 4 cm menor nas caixas e uns 2 cm menor nas outras versões. Em «Automática», a fila fica com a altura que sobrar.", "Measured on the outside, boards included. The free space inside is about 4 cm less in the boxes and about 2 cm less in the other versions. With “Automatic”, the row takes whatever height is left.")],
  medida: [T("Largura dos módulos", "Module widths"), T("«Medida certa» é a que escreveres. «Igual à altura» faz um módulo quadrado. «Automática» reparte a largura que sobrar na fila.", "“Exact size” is what you type. “Same as height” makes a square module. “Automatic” shares out the width left in the row.")],
  peso: [T("Quilos por metro", "Kilos per metre"), T("É o peso em cada metro de prateleira, espalhado por igual. Um metro de livros comuns anda pelos 25 kg.", "It is the weight on each metre of shelf, evenly spread. A metre of ordinary books weighs about 25 kg.")],
};
export function definirAjuda(chave, titulo, texto) { TEXTOS[chave] = [titulo, texto]; }
export const temAjuda = (chave) => !!TEXTOS[chave];
export const desenhoAjuda = (chave) => (DESENHOS[chave] ? `<svg viewBox="0 0 ${L} ${A}" aria-hidden="true">${DESENHOS[chave]()}</svg>` : "");

export function botaoAjuda(chave) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "ajuda-botao";
  b.dataset.ajuda = chave;
  preparar(b);
  return b;
}
function preparar(b) {
  b.textContent = "?";
  b.setAttribute("aria-label", `${T("Ajuda", "Help")}: ${TEXTOS[b.dataset.ajuda][0]}`);
  b.setAttribute("aria-expanded", "false");
}

// ------------------------------------------------------------
// A caixa: uma só para a página. Abre com o rato por cima, com um toque ou com o teclado;
// fecha com Esc, com um clique em qualquer sítio ou ao mexer num campo.
// ------------------------------------------------------------
const caixa = document.createElement("div");
caixa.id = "ajuda-caixa";
caixa.className = "ajuda-caixa";
caixa.setAttribute("role", "tooltip");
caixa.hidden = true;
document.body.append(caixa);
let dono = null, presa = false, relogio;

function abrir(b, prender) {
  clearTimeout(relogio);
  presa = prender;
  if (dono === b) return;
  fechar();
  dono = b;
  presa = prender;
  const [titulo, texto] = TEXTOS[b.dataset.ajuda];
  caixa.innerHTML = desenhoAjuda(b.dataset.ajuda);
  caixa.append(Object.assign(document.createElement("strong"), { textContent: titulo }), Object.assign(document.createElement("p"), { textContent: texto }));
  caixa.hidden = false;
  b.setAttribute("aria-expanded", "true");
  b.setAttribute("aria-describedby", caixa.id);
  const q = b.getBoundingClientRect(), { offsetWidth: l, offsetHeight: a } = caixa, folga = 10, larg = document.documentElement.clientWidth;
  const x = Math.max(folga, Math.min(q.left + q.width / 2 - l / 2, larg - l - folga));
  const cabe = q.bottom + folga + a <= innerHeight || q.top - folga - a < 0;
  caixa.style.left = `${x + scrollX}px`;
  caixa.style.top = `${(cabe ? q.bottom + folga : q.top - folga - a) + scrollY}px`;
}
function fechar() {
  clearTimeout(relogio);
  if (!dono) return;
  dono.setAttribute("aria-expanded", "false");
  dono.removeAttribute("aria-describedby");
  dono = null;
  caixa.hidden = true;
}
const botaoDe = (e) => e.target.closest?.(".ajuda-botao");
document.addEventListener("click", (e) => {
  const b = botaoDe(e);
  if (b) { e.preventDefault(); if (dono === b && presa) fechar(); else abrir(b, true); } else fechar();   // também ao tocar na própria caixa, que no telemóvel tapa o que está por baixo
});
document.addEventListener("pointerover", (e) => {
  if (e.pointerType !== "mouse") return;
  const b = botaoDe(e);
  if (b) { clearTimeout(relogio); if (dono !== b) relogio = setTimeout(() => abrir(b, false), dono ? 0 : 120); }
  else if (caixa.contains(e.target)) clearTimeout(relogio);
  else if (!presa) { clearTimeout(relogio); relogio = setTimeout(fechar, 200); }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
document.addEventListener("input", fechar);
document.addEventListener("change", fechar);
document.addEventListener("focusout", (e) => { if (botaoDe(e) === dono && dono && e.relatedTarget) fechar(); });
addEventListener("resize", fechar);

for (const b of document.querySelectorAll(".ajuda-botao")) preparar(b);
