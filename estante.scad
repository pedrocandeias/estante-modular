// ============================================================
// Estante modular em pinho de 18 mm com conectores impressos em 3D
// ------------------------------------------------------------
// Construção em caixa: a madeira assenta sobre madeira.
//   - a base assenta nos pés dos conectores (placa de 3 mm);
//   - as laterais e as costas assentam EM CIMA da base;
//   - o tampo assenta EM CIMA das laterais e das costas;
//   - o módulo de cima assenta EM CIMA do tampo do módulo de baixo.
// Entre duas tábuas fica apenas uma placa de plástico de espessura p,
// que trabalha à compressão. Os conectores não seguram peso à flexão:
// só posicionam e travam as tábuas.
//
// Peças (escolher com -D 'part="..."'), já orientadas para imprimir sem suportes:
//   "canto"                 canto traseiro (base + lateral + costas; sem costas: base + lateral)
//   "canto_espelho"         o mesmo, espelhado
//   "canto_frente"          canto frontal, aberto à frente (tábuas à face)
//   "canto_frente_espelho"  o mesmo, espelhado
//   "duplo"                 canto traseiro entre dois módulos lado a lado
//   "duplo_frente"          canto frontal entre dois módulos lado a lado
//   "clip"                  grampo a meio da aresta das costas (só com costas)
//   "calco"                 calço de p mm sob um pé que não assenta noutro conector
//   "capa" | "capas"        tampa dos parafusos das paredes (uma / placa de cap_n)
//   "conectores" | "tabuas" | "montagem"   (pré-visualização e render)
// ============================================================

/* [Tábuas] */
t   = 18;     // espessura das tábuas [mm]
D   = 300;    // profundidade exterior (y), igual em todos os módulos [mm]
costas = false; // fundo (costas) em cada módulo. Sem fundo a estante não tem
               // travamento diagonal: tem de ser fixa à parede.

/* [Composição] */
// Três formas de descrever a estante, por ordem de prioridade:
//
// 1) modulos: lista livre de módulos [x, z, largura, altura] (mm, medidas
//    exteriores, canto inferior esquerdo). Cada módulo é uma caixa.
modulos = [];
//
// 2) linhas: de baixo para cima, [altura, [larguras...]]. Na altura e nas
//    larguras, 0 = reparte o que sobra de altura_total / largura_total;
//    "cubo" = largura igual à altura da linha. Exemplo, 2,20 x 2,00 m:
//      linhas = [[450, [0, 0, 0, 0, 0]],      // linha de baixo mais alta
//                [0,   [0, 0, 0, 0, 0]],
//                [0,   [0, 0, 0, 0, 0]],
//                [0,   [0, "cubo", 0]]];      // paralelepípedo + cubo + paralelepípedo
// A estante por omissão: 2,80 x 2,20 m, sem fundo, módulos de 400 e 800 mm
// (nenhuma prateleira passa dos ~810 mm em que o pinho de 18 começa a vergar).
linhas = [[480, [800, 400, 800, 400, 400]],                          // em baixo, mais alta
          [400, ["cubo", "cubo", "cubo", "cubo", "cubo", "cubo", "cubo"]],
          [520, [400, 800, 400, 800, 400]],                          // a meio, mais alta
          [400, [800, "cubo", 800, "cubo", "cubo"]],
          [400, ["cubo", "cubo", 800, "cubo", 800]]];
largura_total = 2800;
altura_total  = 2200;
//
// 3) grelha de N x R módulos iguais W x H (quando as duas listas estão vazias:
//    -D 'linhas=[]').
W   = 400;    // largura exterior de um módulo (x) [mm]
H   = 400;    // altura exterior de um módulo (z) [mm]
N   = 3;      // colunas
R   = 3;      // níveis

/* [Conector] */
w    = 4;     // parede exterior (cobre o topo das tábuas) [mm]
p    = 3;     // placa entre duas tábuas / parede interior [mm]
G    = 25;    // altura com que o conector agarra laterais e costas [mm]
A    = 45;    // comprimento dos braços ao longo de cada aresta [mm]
c    = 0.3;   // folga por face (PETG 0.3, PLA 0.25) [mm]
ch   = 0.8;   // chanfro das arestas [mm]
clip_len = 40;   // comprimento do grampo das costas [mm]
base_cut = 4;    // chanfro da aresta de apoio na impressão a 45° [mm]

/* [Parafusos] */
// O comprimento escolhe-se pela espessura das tábuas (ver screw_len, abaixo).
// Furos escareados nas paredes exteriores, um por tábua em cada conector.
// O peso passa madeira-madeira; os parafusos só travam as tábuas no sítio.
// Parafuso de madeira de cabeça escareada 3,5 x 16 mm (entra 12-13 mm na tábua).
furos   = true;
screw_d = 4.0;   // furo passante no plástico (parafuso 3,5) [mm]
head_d  = 7.2;   // cabeça escareada a 90° [mm]

/* [Capas dos parafusos] */
// Nas paredes de 4 mm a cabeça do parafuso fica rebaixada cap_h num caixilho
// cilíndrico; a capa entra à pressão nesse caixilho e fica à face.
capas   = true;
cap_d   = 8.0;   // diâmetro do caixilho [mm]
cap_h   = 1.2;   // profundidade do caixilho [mm]
cap_c   = 0.05;  // folga radial da capa (aperto: o furo impresso sai mais pequeno) [mm]
cap_n   = 24;    // capas por placa de impressão

/* [Saída] */
part = "montagem";

$fn = 32;
BIG = 4000;

// --- Derivados -------------------------------------------------
X1 = w + t + p;          // largura do conector junto à lateral (x)
Y1 = w + t + p;          // largura do conector junto às costas (y)
ZP = 2*p + t;            // pé + base + placa: onde começam laterais e costas
ZA = ZP + G;             // altura total do conector

bt_d = D - w;            // base, tampo e laterais (y): à face na frente

assert(p >= 2 && w >= 2, "paredes demasiado finas");
assert(A > X1 + 10, "braços curtos demais");

// ============================================================
// Coordenadas locais do canto inferior-traseiro-esquerdo:
// vértice exterior na origem, módulo no octante positivo.
// Tábuas nominais:
//   base   : x>=w,  y>=w,        z em [p, p+t]
//   lateral: x em [w, w+t], y>=w, z>=ZP          (assenta na base)
//   costas : x>=X1, y em [w, w+t], z>=ZP         (assenta na base, entre laterais)
// ============================================================

// Caixa com folga c em todas as faces (para subtrair)
module tabua_cut(o, s) translate(o - [c, c, c]) cube(s + [2*c, 2*c, 2*c]);

module cut_base(y0 = w)    tabua_cut([w,  y0, p],  [BIG, BIG, t]);
module cut_lateral(y0 = w) tabua_cut([w,  y0, ZP], [t,   BIG, BIG]);
module cut_costas()        tabua_cut([X1, w,  ZP], [BIG, t,   BIG]);

// Caixa com arestas chanfradas
module cbox(s) {
    hull() {
        translate([ch, 0, ch]) cube([s.x - 2*ch, s.y, s.z - 2*ch]);
        translate([0, ch, ch]) cube([s.x, s.y - 2*ch, s.z - 2*ch]);
        translate([ch, ch, 0]) cube([s.x - 2*ch, s.y - 2*ch, s.z]);
    }
}

// Braços: ao longo da aresta lateral (y) e da aresta das costas (x)
module braco_y(len = A, wx = X1) cbox([wx, len, ZA]);
module braco_x(len = A) cbox([len, Y1, ZA]);

// Furo escareado que entra pela face exterior (plano z=0) no sentido +z.
// cap=true: caixilho para a capa, com a cabeça rebaixada cap_h (só paredes de 4 mm).
module furo(cap = false) {
    if (furos) {
        r = (cap && capas) ? cap_h : 0;
        translate([0, 0, -1]) cylinder(d = screw_d, h = w + 2);
        translate([0, 0, r - 0.01]) cylinder(d1 = head_d, d2 = screw_d, h = (head_d - screw_d) / 2);
        if (r > 0) translate([0, 0, -1]) cylinder(d = cap_d, h = r + 1, $fn = 48);
    }
}
module furo_z(x, y) translate([x, y, 0]) furo();                           // pé -> base
module furo_x(y, z) translate([0, y, z]) rotate([0, 90, 0]) furo(true);     // parede -> lateral
module furo_y(x, z) translate([x, 0, z]) rotate([-90, 0, 0]) furo(true);    // parede -> costas
module furo_xi(x, y, z) translate([x, y, z]) rotate([0, -90, 0]) furo(true); // parede interior -> lateral

ZF = ZP + G/2;           // altura dos furos nas laterais e costas
XI = w + t + w;          // largura do braço da lateral: parede interior engrossada para w (cabe o caixilho)
ZI = ZA - 7;             // furo interior mais alto, longe da base (chave de fendas)

assert(cap_h + (head_d - screw_d)/2 <= w - 1, "caixilho da capa demasiado fundo para a parede");
assert(t >= 12, "tábuas com menos de 12 mm: os parafusos não têm onde pegar");

// Parafuso: o maior comprimento comercial que não fura a tábua do outro lado.
// O pior caso é o furo do pé (p de plástico, sem caixilho): entra L - p - c.
screw_lens = [10, 12, 13, 16, 20, 25, 30, 35, 40];
screw_len  = max([for (L = screw_lens) if (L - p - c <= t - 2.5) L]);

// A lateral aparafusa-se de dois lados: pela parede exterior (furo_x) e por dentro
// do módulo, pela parede interior (furo_xi). Nos duplos, ou quando há um módulo
// encostado, a parede exterior fica tapada e usa-se o furo interior; o furo que
// não se usa leva uma capa. lat=false (duplos): sem furo exterior.

// Canto traseiro. Sem costas: a manga da lateral fechada atrás (ver canto2).
module canto3(lat = true) {
    if (!costas) canto2(lat, fecho = true);
    else difference() {
        union() { braco_x(); braco_y(A, XI); }
        cut_base(); cut_lateral(); cut_costas();
        furo_z((w + X1)/2, (Y1 + A)/2);          // base (pelo pé)
        furo_y((XI + A)/2, ZF);                  // costas
        if (lat) furo_x((w + A)/2, ZF);          // lateral, por fora
        furo_xi(XI, (Y1 + A)/2, ZI);             // lateral, por dentro
    }
}

// Canto frontal: manga aberta à frente (local: y=0 é a face da frente).
// fecho=true: a manga fecha em y=0 com uma parede w (canto traseiro sem costas).
module canto2(lat = true, fecho = false) {
    y0 = fecho ? w : -BIG/2;
    yf = fecho ? (w + A)/2 : A/2;
    difference() {
        braco_y(A, XI);
        cut_base(y0); cut_lateral(y0);
        furo_z((w + XI)/2, yf);
        if (lat) furo_x(yf, ZF);
        furo_xi(XI, yf, ZI);
    }
}

// Calço: placa p sob um pé que assenta na madeira do tampo de baixo em vez de
// assentar na placa de outro conector. Aparafusa-se ao tampo de baixo.
module calco() {
    difference() {
        cbox([A, A, p]);
        translate([A/2, A/2, p]) mirror([0,0,1]) furo();
    }
}

// Capa: tampão à face no caixilho. Imprime com a face à vista na mesa;
// o chanfro de cima ajuda a entrar.
module capa() {
    d = cap_d - 2*cap_c; h = cap_h - 0.1; k = 0.3;
    cylinder(d = d, h = h - k, $fn = 48);
    translate([0, 0, h - k]) cylinder(d1 = d, d2 = d - 2*k, h = k, $fn = 48);
}
module capas_placa() {
    cols = ceil(sqrt(cap_n)); s = cap_d + 3;
    for (i = [0:cap_n-1]) translate([(i % cols)*s, floor(i / cols)*s, 0]) capa();
}

// Grampo a meio da aresta das costas, centrado em x=0
module clip() {
    difference() {
        translate([-clip_len/2, 0, 0]) braco_x(clip_len);
        translate([-BIG/2, 0, 0]) { cut_base(); tabua_cut([0, w, ZP], [BIG, t, BIG]); }
        furo_z(0, (w + Y1)/2);                   // base/tampo
        furo_y(0, ZF);                           // costas
    }
}

module duplo_x() { union() { children(); mirror([1,0,0]) children(); } }
module duplo3() duplo_x() canto3(lat = false);
module duplo2() duplo_x() canto2(lat = false);

// ============================================================
// Orientação de impressão
// ============================================================
// Cantos traseiros: rodados 45° em torno de x, apoiados na aresta traseira
// inferior (chanfrada). Todas as faces ficam a 45° ou na vertical.
module print_45() {
    h0 = base_cut / sqrt(2);
    translate([0, 0, -h0])
        difference() {
            rotate([45, 0, 0]) children();
            translate([-BIG/2, -BIG/2, -BIG + h0]) cube(BIG);
        }
}
// Cantos frontais: perfil constante ao longo de y -> de pé, paredes verticais.
// Também os traseiros sem costas: a parede de fecho (y=0) fica na mesa.
module print_frente() rotate([90, 0, 0]) children();
module print_tras() if (costas) print_45() children(); else print_frente() children();
// Grampo: perfil constante ao longo de x -> de pé
module print_clip() translate([0, 0, clip_len/2]) rotate([0, 90, 0]) children();

// ============================================================
// Composição -> lista de módulos
// ============================================================
function soma(v) = len(v) == 0 ? 0 : v[0] + soma([for (i = [1:1:len(v)-1]) v[i]]);
function auto(v, total, cubo = 0) =      // 0 -> reparte o que sobra; "cubo" -> cubo
    let(f = [for (x = v) x == "cubo" ? cubo : x],
        n0 = len([for (x = f) if (x == 0) 1]),
        r = n0 > 0 ? (total - soma(f)) / n0 : 0)
    [for (x = f) x == 0 ? r : x];
function cumul(v) = [for (i = [0:1:len(v)-1]) soma([for (j = [0:1:i-1]) v[j]])];

LH = auto([for (l = linhas) l[0]], altura_total);
LZ = cumul(LH);
MODS =
    len(modulos) > 0 ? modulos :
    len(linhas)  > 0 ? [for (j = [0:1:len(linhas)-1])
                          let(ws = auto(linhas[j][1], largura_total, LH[j]), xs = cumul(ws))
                          for (i = [0:1:len(ws)-1]) [xs[i], LZ[j], ws[i], LH[j]]] :
    [for (j = [0:1:R-1], i = [0:1:N-1]) [i*W, j*H, W, H]];
NM = len(MODS);

function mtop(m) = m[1] + m[3];
function mright(m) = m[0] + m[2];

// --- Cantos ------------------------------------------------------
// Canto (sx, sz) do módulo m: aresta X, nível Z. Fica duplo quando o módulo
// vizinho tem o canto correspondente no mesmo sítio (mesmo nível de base ou de topo).
function cZ(m, sz) = sz ? mtop(m) : m[1];
function vizinho(X, Z, sz, sx) =        // existe módulo do outro lado da aresta X?
    len([for (k = MODS) if ((sx ? k[0] : mright(k)) == X && cZ(k, sz) == Z) 1]) > 0;
DUPLOS  = [for (m = MODS, sz = [0,1]) if (vizinho(mright(m), cZ(m, sz), sz, 1)) [mright(m), cZ(m, sz), sz]];
SIMPLES = [for (m = MODS, sx = [0,1], sz = [0,1])
              let(X = m[0] + sx*m[2], Z = cZ(m, sz))
              if (!vizinho(X, Z, sz, sx)) [X, Z, sx, sz]];
// Grampos das costas: 1 por aresta, 2 a partir de 700 mm
function nclips(m) = m[2] >= 700 ? 2 : 1;
CLIPS = costas ? [for (m = MODS, sz = [0,1], k = [1:nclips(m)])
                     [m[0] + m[2]*k/(nclips(m)+1), cZ(m, sz), sz, m]] : [];

// --- Apoio dos módulos de cima ------------------------------------
// Cada pé (canto ou grampo de baixo) de um módulo que não está no chão:
//   - assenta na placa de cima de um conector de baixo, se estiver alinhado;
//   - senão assenta num calço sobre o tampo de baixo, longe dos conectores.
// Pegada de um pé ao longo de x: [a, b]; o calço tem A x A.
function pes(m) = concat(
    [[m[0], m[0] + A, "canto"], [mright(m) - A, mright(m), "canto"]],
    costas ? [for (k = [1:nclips(m)]) let(cx = m[0] + m[2]*k/(nclips(m)+1)) [cx - A/2, cx + A/2, "clip"]] : []);
function placas_topo(Z) = [for (k = MODS) if (mtop(k) == Z) each pes(k)];
function alinhado(f, Z) = len([for (q = placas_topo(Z)) if (q[0] == f[0] && q[1] == f[1]) 1]) > 0;
function sobre_madeira(f, Z) =
    len([for (k = MODS) if (mtop(k) == Z && k[0] + w <= f[0] && f[1] <= mright(k) - w) 1]) > 0 &&
    len([for (q = placas_topo(Z)) if (q[0] < f[1] + 2 && f[0] < q[1] + 2) 1]) == 0;
// [x0, z, à frente também?] -- os grampos só existem atrás
CALCOS = [for (m = MODS) if (m[1] > 0) for (f = pes(m)) if (!alinhado(f, m[1])) [f[0], m[1], f[2] == "canto"]];
ERROS_APOIO = [for (m = MODS) if (m[1] > 0) for (f = pes(m))
                  if (!alinhado(f, m[1]) && !sobre_madeira(f, m[1])) [m, f]];

// --- Validação ----------------------------------------------------
function sobrepoe(a, b) = a[0] < mright(b) && b[0] < mright(a) && a[1] < mtop(b) && b[1] < mtop(a);
SOBREPOSTOS = [for (i = [0:1:NM-1], j = [i+1:1:NM-1]) if (sobrepoe(MODS[i], MODS[j])) [MODS[i], MODS[j]]];
assert(len(SOBREPOSTOS) == 0, str("módulos sobrepostos: ", SOBREPOSTOS));
for (m = MODS) {
    assert(m[2] >= 2*A + clip_len + 10, str("módulo ", m, ": largura mínima ", 2*A + clip_len + 10, " mm"));
    assert(m[3] >= 2*ZA + 20,           str("módulo ", m, ": altura mínima ", 2*ZA + 20, " mm"));
}
assert(D >= 2*A + 20, str("profundidade mínima ", 2*A + 20, " mm"));
assert(len(ERROS_APOIO) == 0, str(
    "um pé de um módulo de cima cai em cima de um conector de baixo ou fora do tampo; ",
    "alinha as arestas ou afasta-as pelo menos ", A + 2, " mm. [módulo, pé x0..x1]: ", ERROS_APOIO));

// ============================================================
// Montagem
// ============================================================
// sx: 0 esquerda, 1 direita ; sy: 0 trás, 1 frente ; sz: 0 baixo, 1 cima
module at_corner(X, Z, sx, sy, sz) {
    translate([X, sy*D, Z]) mirror([sx,0,0]) mirror([0,sy,0]) mirror([0,0,sz]) children();
}

module conectores() {
    for (q = SIMPLES) {
        at_corner(q[0], q[1], q[2], 0, q[3]) canto3();
        at_corner(q[0], q[1], q[2], 1, q[3]) canto2();
    }
    for (q = DUPLOS) {
        at_corner(q[0], q[1], 0, 0, q[2]) duplo3();
        at_corner(q[0], q[1], 0, 1, q[2]) duplo2();
    }
    for (q = CLIPS) at_corner(q[0], q[1], 0, 0, q[2]) clip();
    for (q = CALCOS, sy = [0,1]) if (sy == 0 || q[2]) translate([q[0], 0, q[1] - p]) at_corner(0, 0, 0, sy, 0) calco();
}

// Tábuas de um módulo [x, z, largura, altura]: [origem, tamanho, direção do veio]
function tabuas_lista(m) = let(x0 = m[0], z0 = m[1], L = m[2], h = m[3], hs = h - 2*ZP) concat([
    [[x0+w,       w, z0+p],        [L - 2*w, bt_d, t],  "x"],  // base
    [[x0+w,       w, z0+h-p-t],    [L - 2*w, bt_d, t],  "x"],  // tampo
    [[x0+w,       w, z0+ZP],       [t, bt_d, hs],       "z"],  // lateral esq.
    [[x0+L-w-t,   w, z0+ZP],       [t, bt_d, hs],       "z"],  // lateral dir.
], costas ? [
    [[x0+X1,      w, z0+ZP],       [L - 2*X1, t, hs],   "z"],  // costas
] : []);

module tabuas() {
    echo("PARAMS", [D, t, w, p, A]);   // usado pelo render
    for (m = MODS) echo("MODULO", m);
    if (len(modulos) == 0 && len(linhas) > 0) echo("COMPOSICAO", [largura_total, altura_total, linhas]);
    echo("DUPLOS", DUPLOS);
    color("BurlyWood")
        for (m = MODS, q = tabuas_lista(m)) {
            echo("TABUA", q);
            translate(q[0]) cube(q[1]);
        }
}

module montagem() { tabuas(); color("Sienna") conectores(); }

// ============================================================
// Relatório
// ============================================================
// Lista de corte agrupada: [nome, comprimento (veio), largura]
function arred(x) = round(x * 10) / 10;
CORTES = [for (m = MODS) let(hs = m[3] - 2*ZP) each concat(
    [["base/tampo", arred(m[2] - 2*w), bt_d], ["base/tampo", arred(m[2] - 2*w), bt_d],
     ["lateral", arred(hs), bt_d], ["lateral", arred(hs), bt_d]],
    costas ? [["costas", arred(hs), arred(m[2] - 2*X1)]] : [])];
function unicos(l) = [for (i = [0:1:len(l)-1]) if (len([for (j = [0:1:i-1]) if (l[j] == l[i]) 1]) == 0) l[i]];
function conta(l, x) = len([for (y = l) if (y == x) 1]);
CORTE_LISTA = [for (nome = ["base/tampo", "lateral", "costas"], u = unicos(CORTES)) if (u[0] == nome)
                  [conta(CORTES, u), u[0], u[1], u[2]]];
AREA = soma([for (q = CORTES) q[1] * q[2]]) / 1e6;

// Peças por tipo. Quiralidade: espelhar em x e em z dá a mesma peça (rotação).
n_canto   = len([for (q = SIMPLES) if ((q[2] + q[3]) % 2 == 0) 1]);
n_canto_e = len(SIMPLES) - n_canto;
n_duplo   = len(DUPLOS);
n_clip    = len(CLIPS);
n_calco   = len(CALCOS) + len([for (q = CALCOS) if (q[2]) 1]);
// Furos [parafusos, caixilhos com capa]
f_canto  = costas ? [3, 3] : [2, 2];   // base, lateral (2 furos, usa-se 1), costas
f_frente = [2, 2];
f_duplo  = costas ? [6, 4] : [4, 2];
f_duplof = [4, 2];
FUROS = len(SIMPLES) * (f_canto + f_frente) + n_duplo * (f_duplo + f_duplof)
      + n_clip * [2, 1] + n_calco * [1, 0];
LARG = max([for (m = MODS) mright(m)]) - min([for (m = MODS) m[0]]);
ALT  = max([for (m = MODS) mtop(m)]);
VAO_MAX = 45 * t;                       // vão a partir do qual uma prateleira com livros verga

echo(str("LISTA DE CORTE (", t, " mm, comprimento no sentido do veio):"));
for (q = CORTE_LISTA) echo(str("  ", q[0], " x ", q[1], "  ", q[2], " x ", q[3]));
for (q = CORTE_LISTA) echo("CORTE", q);
echo(str("  área: ", round(AREA * 100) / 100, " m2 (sem desperdício)"));
if (!costas) echo("  sem costas: fixar a estante à parede (não tem travamento diagonal)");
echo(str("  módulos: ", NM));
for (m = MODS) if (m[2] - 2*w > VAO_MAX)
    echo(str("AVISO: módulo ", m, ": prateleira de ", m[2] - 2*w, " mm verga com livros (máx. ~", VAO_MAX, " mm em ", t, " mm)"));
echo(str("IMPRESSÃO: canto=", n_canto, " canto_espelho=", n_canto_e,
         " canto_frente=", n_canto, " canto_frente_espelho=", n_canto_e,
         " duplo=", n_duplo, " duplo_frente=", n_duplo, " clip=", n_clip, " calco=", n_calco));
echo(str("PARAFUSOS 3,5 x ", screw_len, " (máx.): ", FUROS[0]));
echo(str("CAPAS (máx.): ", capas && furos ? FUROS[1] : 0));
echo(str("Estante: ", LARG, " x ", D, " x ", ALT, " mm"));

// ============================================================
// Saída
// ============================================================
if      (part == "canto")                print_tras() canto3();
else if (part == "canto_espelho")        mirror([1,0,0]) print_tras() canto3();
else if (part == "canto_frente")         print_frente() canto2();
else if (part == "canto_frente_espelho") mirror([1,0,0]) print_frente() canto2();
else if (part == "duplo")                print_tras() duplo3();
else if (part == "duplo_frente")         print_frente() duplo2();
else if (part == "clip")                 { if (costas) print_clip() clip(); else echo("sem costas: não há clip"); }
else if (part == "calco")                calco();
else if (part == "capa")                 capa();
else if (part == "capas")                capas_placa();
else if (part == "conectores")           conectores();
else if (part == "tabuas")               tabuas();
else                                     montagem();
