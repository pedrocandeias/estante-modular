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
//   "canto"                 canto traseiro (base + lateral + costas)
//   "canto_espelho"         o mesmo, espelhado
//   "canto_frente"          canto frontal, aberto à frente (tábuas à face)
//   "canto_frente_espelho"  o mesmo, espelhado
//   "duplo"                 canto traseiro entre dois módulos lado a lado
//   "duplo_frente"          canto frontal entre dois módulos lado a lado
//   "clip"                  grampo a meio da aresta das costas (base/tampo + costas)
//   "capa" | "capas"        tampa dos parafusos das paredes (uma / placa de cap_n)
//   "conectores" | "tabuas" | "montagem"   (pré-visualização e render)
// ============================================================

/* [Tábuas] */
t   = 18;     // espessura das tábuas [mm]
W   = 400;    // largura exterior de um módulo (x) [mm]
H   = 400;    // altura exterior de um módulo (z) [mm]
D   = 300;    // profundidade exterior de um módulo (y) [mm]
N   = 3;      // colunas (módulos lado a lado)
R   = 3;      // níveis (módulos empilhados)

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

bt_w = W - 2*w;          // base e tampo (x)
bt_d = D - w;            // base, tampo e laterais (y): à face na frente
hs   = H - 2*ZP;         // altura das laterais e das costas
bk_w = W - 2*X1;         // costas (x): entre as paredes interiores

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
XI = w + t + w;          // duplo_frente: parede interior engrossada para w (cabe o caixilho)
ZI = ZA - 7;             // duplo_frente: furo interior mais alto, longe da base (chave de fendas)

assert(cap_h + (head_d - screw_d)/2 <= w - 1, "caixilho da capa demasiado fundo para a parede");

// Canto traseiro. lat=false nos duplos: a parede da lateral fica entre
// duas laterais e não é acessível, por isso não leva furo.
module canto3(lat = true) {
    difference() {
        union() { braco_x(); braco_y(); }
        cut_base(); cut_lateral(); cut_costas();
        furo_z((w + X1)/2, (Y1 + A)/2);          // base (pelo pé)
        furo_y((X1 + A)/2, ZF);                  // costas
        if (lat) furo_x((w + A)/2, ZF);          // lateral
    }
}

// Canto frontal: manga aberta à frente (local: y=0 é a face da frente).
// lat=false nos duplos: a parede exterior fica entre duas laterais, por isso a
// lateral aparafusa-se por dentro do cubo, pela parede interior (engrossada para w).
module canto2(lat = true) {
    wx = lat ? X1 : XI;
    difference() {
        braco_y(A, wx);
        cut_base(-BIG/2); cut_lateral(-BIG/2);
        furo_z((w + wx)/2, A/2);
        if (lat) furo_x(A/2, ZF);
        else     furo_xi(wx, A/2, ZI);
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
// Cantos frontais: perfil constante ao longo de y -> de pé, paredes verticais
module print_frente() rotate([90, 0, 0]) children();
// Grampo: perfil constante ao longo de x -> de pé
module print_clip() translate([0, 0, clip_len/2]) rotate([0, 90, 0]) children();

// ============================================================
// Montagem
// ============================================================
// sx: 0 esquerda, 1 direita ; sy: 0 trás, 1 frente ; sz: 0 baixo, 1 cima
module at_corner(x0, z0, sx, sy, sz) {
    translate([x0 + sx*W, sy*D, z0 + sz*H])
        mirror([sx,0,0]) mirror([0,sy,0]) mirror([0,0,sz]) children();
}

module conectores() {
    for (j = [0:R-1], sz = [0,1]) {
        z0 = j*H;
        for (i = [0:N]) {
            if (i == 0)      { at_corner(0, z0, 0, 0, sz) canto3(); at_corner(0, z0, 0, 1, sz) canto2(); }
            else if (i == N) { at_corner((N-1)*W, z0, 1, 0, sz) canto3(); at_corner((N-1)*W, z0, 1, 1, sz) canto2(); }
            else {
                translate([i*W, 0, z0 + sz*H]) mirror([0,0,sz]) duplo3();
                translate([i*W, D, z0 + sz*H]) mirror([0,1,0]) mirror([0,0,sz]) duplo2();
            }
        }
        for (i = [0:N-1])
            translate([i*W + W/2, 0, z0 + sz*H]) mirror([0,0,sz]) clip();
    }
}

// Lista das tábuas de um módulo: [origem, tamanho, direção do veio]
function tabuas_lista(x0, z0) = [
    [[x0+w,       w, z0+p],        [bt_w, bt_d, t],  "x"],  // base
    [[x0+w,       w, z0+H-p-t],    [bt_w, bt_d, t],  "x"],  // tampo
    [[x0+w,       w, z0+ZP],       [t, bt_d, hs],    "z"],  // lateral esq.
    [[x0+W-w-t,   w, z0+ZP],       [t, bt_d, hs],    "z"],  // lateral dir.
    [[x0+X1,      w, z0+ZP],       [bk_w, t, hs],    "z"],  // costas
];

module tabuas() {
    echo("PARAMS", [W, H, D, N, R, t, w, p]);   // usado pelo render
    color("BurlyWood")
        for (i = [0:N-1], j = [0:R-1], q = tabuas_lista(i*W, j*H)) {
            echo("TABUA", q);
            translate(q[0]) cube(q[1]);
        }
}

module montagem() { tabuas(); color("Sienna") conectores(); }

// ============================================================
// Relatório
// ============================================================
echo(str("LISTA DE CORTE por módulo (", t, " mm):"));
echo(str("  2 x base/tampo  ", bt_w, " x ", bt_d));
echo(str("  2 x lateral     ", bt_d, " x ", hs, "  (veio na vertical)"));
echo(str("  1 x costas      ", bk_w, " x ", hs));
echo(str("  módulos: ", N*R, " (", N, " colunas x ", R, " níveis)"));
echo(str("IMPRESSÃO: canto=", 2*R, " canto_espelho=", 2*R,
         " canto_frente=", 2*R, " canto_frente_espelho=", 2*R,
         " duplo=", 2*R*(N-1), " duplo_frente=", 2*R*(N-1), " clip=", 2*N*R));
echo(str("PARAFUSOS 3,5 x 16 (máx.): ",
         4*R*3 + 4*R*2 + 2*R*(N-1)*4 + 2*R*(N-1)*4 + 2*N*R*2));
echo(str("CAPAS (laterais + costas): ",
         4*R*2 + 4*R*1 + 2*R*(N-1)*2 + 2*R*(N-1)*2 + 2*N*R*1,
         "  (só laterais à vista: ", 4*R + 4*R + 2*R*(N-1)*2, ")"));
echo(str("Estante: ", N*W, " x ", D, " x ", R*H, " mm"));

// ============================================================
// Saída
// ============================================================
if      (part == "canto")                print_45() canto3();
else if (part == "canto_espelho")        mirror([1,0,0]) print_45() canto3();
else if (part == "canto_frente")         print_frente() canto2();
else if (part == "canto_frente_espelho") mirror([1,0,0]) print_frente() canto2();
else if (part == "duplo")                print_45() duplo3();
else if (part == "duplo_frente")         print_frente() duplo2();
else if (part == "clip")                 print_clip() clip();
else if (part == "capa")                 capa();
else if (part == "capas")                capas_placa();
else if (part == "conectores")           conectores();
else if (part == "tabuas")               tabuas();
else                                     montagem();
