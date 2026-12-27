// ============================================================
// STANT: estante modular com conectores impressos em 3D
// Autor: Pedro Candeias. Licença: CC BY 4.0 (creativecommons.org/licenses/by/4.0)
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
//   "pe_simples"            pé das pontas, sob um canto (só com pes)
//   "pe_duplo"              pé entre dois módulos lado a lado (só com pes)
//   "pe_simples_tras"       pé de trás recuado, na ponta (só com rodape)
//   "pe_duplo_tras"         pé de trás recuado, entre dois módulos (só com rodape)
//   "esquadro"              fixação à parede, por baixo das prateleiras (com parede = true)
//   "conectores" | "tabuas" | "montagem"   (pré-visualização e render)
//
// Versão com cilindros (estilo = "cilindros"): em vez de laterais, cilindros de
// madeira à frente e atrás, cortados por nível, e uma só tábua por prateleira.
//   "flange"                copo do cilindro, aparafusado por cima ou por baixo da prateleira
//   "pe"                    placa sob a prateleira de baixo, a assentar no chão
//   "ponteira"              remate no chão dos cilindros que fazem de pés (só com pes)
//   "pe_baixo"              pé todo impresso, quando pes_h não chega para um de madeira
// Versão com barrotes (estilo = "barrotes"): o mesmo, com barrotes de secção retangular.
//   "encaixe"               encaixe do barrote, aparafusado por cima ou por baixo da prateleira
//   "pe"                    placa sob a prateleira de baixo, a assentar no chão
//   "ponteira"              remate no chão dos barrotes que fazem de pés (só com pes)
//   "pe_baixo"              pé todo impresso, quando pes_h não chega para um de madeira
// ============================================================

/* [Versão] */
estilo = "tabuas"; // [tabuas:Caixas de tábuas, cilindros:Prateleiras sobre cilindros, barrotes:Prateleiras sobre barrotes]

/* [Tábuas] */
t   = 18;     // espessura das tábuas [mm]
D   = 300;    // profundidade exterior (y), igual em todos os módulos [mm]
costas = false; // fundo (costas) em cada módulo. Sem fundo a estante não tem
               // travamento diagonal: tem de ser fixa à parede.

/* [Pés] */
// Pés, por baixo da estante: somam-se à altura_total. Nas caixas são impressos; com
// cilindros ou barrotes, é o próprio apoio que continua até ao chão, com uma ponteira; se
// forem baixos demais para isso (menos de 58 mm, de origem), são impressos numa só peça.
pes   = false;
pes_h = 80;     // altura dos pés, 8 ou mais [mm]
// Rodapé: com pés mais altos do que ele e recuados atrás, a estante encosta à parede. Nas
// caixas só recuam os pés de trás; com cilindros ou barrotes, toda a fila de apoios de trás,
// para o peso continuar a descer a direito. As tábuas não mudam.
rodape   = false;
rodape_h = 70;  // altura do rodapé [mm]
rodape_g = 15;  // espessura do rodapé [mm]

/* [Fixação à parede] */
// Dois esquadros por nível, atrás e por baixo da prateleira, um perto de cada ponta.
parede   = true;
parede_g = 0;   // distância da estante à parede [mm]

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
// As arestas de cada linha estão sempre por cima de arestas da fila de baixo (só
// desaparecem ao subir): o peso desce em linha até ao chão. Um módulo que assente a
// meio de um tampo de 800 fá-lo vergar com muito pouco peso (ver web/peso.js).
linhas = [[480, [800, 400, 400, 400, 800]],     // em baixo, mais alta
          [400, [800, 400, 400, 400, 800]],
          [520, [800, 800, 400, 800]],          // a meio, mais alta
          [400, [800, 800, 400, 800]],
          [400, [800, 800, 400, 800]]];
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

/* [Cilindros] */
cil_d = 28;   // diâmetro dos cilindros [mm]
cil_g = 30;   // profundidade do copo que agarra o cilindro [mm]

/* [Barrotes] */
bar_x = 30;   // largura do barrote, vista de frente [mm]
bar_y = 50;   // fundo do barrote [mm]
bar_g = 30;   // profundidade do encaixe que agarra o barrote [mm]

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

bar = estilo == "barrotes";
cil = bar || estilo == "cilindros";     // prateleiras sobre apoios: cilindros ou barrotes
assert(cil || estilo == "tabuas", "estilo desconhecido: usa tabuas, cilindros ou barrotes");
assert(p >= 2 && w >= 2, "paredes demasiado finas");
assert(cil || A > X1 + 10, "braços curtos demais");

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

assert(cil || cap_h + (head_d - screw_d)/2 <= w - 1, "caixilho da capa demasiado fundo para a parede");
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

// Pé das caixas, sob a placa de um canto simples (n=1) ou duplo (n=2), na linha das
// laterais. Oco, com paredes w; imprime com a face de cima (z=0) na mesa. Aparafusa-se por
// dentro, através da placa do conector, à base: o parafuso é mais comprido (pe_screw).
pe_t  = 4;                                   // face de cima do pé
pe_dx = 3;                                   // quanto afunila de cada lado
pe_dy = 5;
pe_screw = max([for (L = screw_lens) if (L - pe_t - p - c <= t - 2.5) L]);
pe_fx = (w + XI)/2;                          // furo da placa do canto, a contar da face de fora
// Com rodapé, o pé de trás fica à frente da placa do canto, direito à base: mais alto p, e o
// parafuso só atravessa o pé.
pe_ty = 1.5*A + 0.5;                         // eixo do pé recuado, a contar da traseira
pe_tscrew = max([for (L = screw_lens) if (L - pe_t <= t - 2.5) L]);
rod_f = 2;                                   // folga entre o rodapé e o pé
module pe_alto(n, pes_h = pes_h) {
    lx = n*XI; e = 0.01;
    module r(d, k) offset(r = 2) square([lx - 4 - 2*pe_dx*k - 2*d, A - 4 - 2*pe_dy*k - 2*d], center = true);
    module corpo(d, z0, z1) hull() {
        translate([0, 0, z0]) linear_extrude(e) r(d, z0/pes_h);
        translate([0, 0, z1 - e]) linear_extrude(e) r(d, z1/pes_h);
    }
    module furo_pe(x) translate([x, 0, pe_t]) mirror([0, 0, 1]) furo();
    difference() {
        corpo(0, 0, pes_h);
        difference() {
            corpo(w, pe_t, pes_h + 1);
            if (n == 2) translate([-w/2, -A, 0]) cube([w, 2*A, pes_h - 2]);   // nervura entre as duas laterais
        }
        if (n == 1) furo_pe(pe_fx - XI/2);
        else for (s = [-1, 1]) {
            furo_pe(s*pe_fx);
            if (costas) furo_pe(s*(w + X1)/2);   // o canto com costas tem o furo 0,5 mm ao lado
        }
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
if (!cil) for (m = MODS) {
    assert(m[2] >= 2*A + clip_len + 10, str("módulo ", m, ": largura mínima ", 2*A + clip_len + 10, " mm"));
    assert(m[3] >= 2*ZA + 20,           str("módulo ", m, ": altura mínima ", 2*ZA + 20, " mm"));
}
assert(cil || D >= 2*A + 20, str("profundidade mínima ", 2*A + 20, " mm"));
assert(!pes || pes_h >= 8, "pés demasiado baixos: mínimo 8 mm");
assert(!rodape || (pes && pes_h >= rodape_h + 5), str("com um rodapé de ", rodape_h, " mm, a estante precisa de pés com pelo menos ", rodape_h + 5, " mm"));
assert(!rodape || cil || rodape_g <= A - rod_f, str("rodapé demasiado grosso: máximo ", A - rod_f, " mm"));
assert(!rodape || cil || D >= 3*A + 5, str("com rodapé, profundidade mínima ", 3*A + 5, " mm"));
assert(parede_g >= 0, "a distância à parede não pode ser negativa");
assert(cil || len(ERROS_APOIO) == 0, str(
    "um pé de um módulo de cima cai em cima de um conector de baixo ou fora do tampo; ",
    "alinha as arestas ou afasta-as pelo menos ", A + 2, " mm. [módulo, pé x0..x1]: ", ERROS_APOIO));

// ============================================================
// Versões com cilindros e com barrotes (cil = true nas duas; bar = true só com barrotes)
// ------------------------------------------------------------
// Em cada nível há uma só prateleira, partida nas arestas dos módulos que estão por
// baixo dela. O peso desce em linha: cilindro -> placa p -> topos das tábuas ->
// placa p -> cilindro de baixo. A peça é sempre a mesma (flange), virada ao
// contrário por baixo da tábua e rodada 90° por cima: assim os parafusos de cima
// e os de baixo nunca se encontram dentro da tábua. Com barrotes a peça é o encaixe,
// que não precisa de rodar: ver placa_encaixe.
// ============================================================
cil_ri  = cil_d/2 + c;                       // raio interior do copo
cil_re  = cil_ri + w;                        // raio exterior do copo
cil_dif = 6.2;                               // desencontro entre os furos de cima e os de baixo
cil_rf  = cil_re + head_d/2 + 4;             // distância dos furos ao eixo (cabe a chave)
cil_b   = (sqrt(2*pow(cil_rf, 2) - pow(cil_dif, 2)) - cil_dif) / 2;  // furos em (±a, ±b)
cil_a   = cil_b + cil_dif;
// Encaixe do barrote: parafusos dos dois lados do barrote, em x = ±bar_hx.
bar_ex  = bar_x + 2*c + 2*w;                 // caixa exterior do encaixe
bar_ey  = bar_y + 2*c + 2*w;
bar_hx  = bar_ex/2 + head_d/2 + 4;
FLy     = bar ? bar_ey + 4 : 2*(cil_a + head_d/2 + 2.5);              // fundo da placa (y)
FL      = bar ? 2*(bar_hx + head_d/2 + 5) : FLy;                      // largura da placa (x)
bar_a   = FLy/2 - head_d/2 - 2.5;            // furos à esquerda em y = a, -b; à direita em y = b, -a
bar_b   = bar_a - 8.5;
ap_nome = bar ? "barrote" : "cilindro";
ap_g    = bar ? bar_g : cil_g;
ap_ly   = bar ? bar_y : cil_d;               // madeira que o parafuso lateral atravessa
junta   = 1;                                 // folga entre duas prateleiras topo a topo

module placa_flange() {
    k = 0.6;
    module q(d) offset(r = 6) square(FL - 12 - 2*d, center = true);
    difference() {
        hull() {
            linear_extrude(p) q(k);
            translate([0, 0, k]) linear_extrude(p - 2*k) q(0);
        }
        // entalhes a meio de cada lado: acertam com a junta entre duas tábuas
        for (g = [0:90:270]) rotate(g) translate([FL/2, 0, -1]) rotate(45) translate([-1, -1, 0]) cube([2, 2, p + 2]);
        for (x = [-1, 1], y = [-1, 1])
            translate([x*cil_a, y*cil_b, p]) mirror([0, 0, 1]) furo();
    }
}

// Copo com flange: face da tábua em z=0 (mesa de impressão), cilindro para cima.
// Dois furos laterais desencontrados, a 90°: fica sempre um virado para dentro.
module flange() {
    difference() {
        union() {
            placa_flange();
            cylinder(r = cil_re, h = p + cil_g - 1, $fn = 64);
            translate([0, 0, p + cil_g - 1]) cylinder(r1 = cil_re, r2 = cil_re - 1, h = 1, $fn = 64);
            translate([0, 0, p]) cylinder(r1 = cil_re + 2, r2 = cil_re, h = 2, $fn = 64);
        }
        translate([0, 0, p]) cylinder(r = cil_ri, h = cil_g + 1, $fn = 64);
        translate([0, 0, p + cil_g - 1]) cylinder(r1 = cil_ri, r2 = cil_ri + 1.2, h = 1.2, $fn = 64);
        translate([0, -cil_re, p + 0.65*cil_g]) rotate([-90, 0, 0]) furo_lado();
        translate([cil_re, 0, p + 0.35*cil_g]) rotate([0, -90, 0]) furo_lado();
    }
}
module furo_lado() translate([0, 0, 0.3]) { furo(); if (furos) translate([0, 0, -2]) cylinder(d = head_d, h = 2); }

// Placa do encaixe. O padrão dos furos é igual a si próprio rodado 180° sobre a mesa, mas
// não quando a peça se vira ao contrário: por baixo da tábua os furos ficam a 8,5 mm dos
// de cima e os parafusos não se encontram, sem ser preciso rodar nada.
module placa_encaixe() {
    k = 0.6;
    module q(d) offset(r = 4) square([FL - 8 - 2*d, FLy - 8 - 2*d], center = true);
    difference() {
        hull() {
            linear_extrude(p) q(k);
            translate([0, 0, k]) linear_extrude(p - 2*k) q(0);
        }
        // entalhes à frente e atrás: acertam com a junta entre duas tábuas
        for (s = [-1, 1]) translate([0, s*FLy/2, -1]) rotate(45) translate([-1, -1, 0]) cube([2, 2, p + 2]);
        for (s = [-1, 1], y = [bar_a, -bar_b]) translate([-s*bar_hx, s*y, p]) mirror([0, 0, 1]) furo();
    }
}
// Ponteira: remate dos cilindros ou barrotes que fazem de pés. Imprime como assenta no chão.
pt_g = 15;                                   // quanto agarra
module ponteira() {
    module f(d) if (bar) offset(r = 2) square([bar_ex - 4 + 2*d, bar_ey - 4 + 2*d], center = true);
                else circle(r = cil_re + d, $fn = 64);
    e = 0.01;
    difference() {
        union() {
            hull() { linear_extrude(e) f(-1); translate([0, 0, 1]) linear_extrude(e) f(0); }
            translate([0, 0, 1]) linear_extrude(p + pt_g - 1) f(0);
        }
        translate([0, 0, p]) linear_extrude(pt_g + 1)
            if (bar) square([bar_x + 2*c, bar_y + 2*c], center = true); else circle(r = cil_ri, $fn = 64);
        translate([0, bar ? -bar_ey/2 : -cil_re, p + pt_g/2]) rotate([-90, 0, 0]) furo();
    }
}
// Um pé de madeira precisa do copo, da ponteira e de 10 mm à vista entre os dois. Abaixo
// disso é uma só peça impressa: a placa do chão com um bloco maciço por baixo do apoio.
pe_madeira = cil && pes && pes_h >= ap_g + pt_g + p + 10;
module pe_baixo() {
    module f(d) if (bar) offset(r = 2) square([bar_ex - 4 + 2*d, bar_ey - 4 + 2*d], center = true);
                else circle(r = cil_re + d, $fn = 64);
    e = 0.01;
    if (bar) placa_encaixe(); else placa_flange();
    translate([0, 0, 1]) linear_extrude(p + pes_h - 2) f(0);
    translate([0, 0, p + pes_h - 1 - e]) hull() { linear_extrude(e) f(0); translate([0, 0, 1]) linear_extrude(e) f(-1); }
}
// Encaixe do barrote: face da tábua em z=0 (mesa de impressão), barrote para cima.
// Um só furo lateral, em -y: vira-se sempre para o meio da prateleira.
module encaixe() {
    module cx(d) offset(r = 2) square([bar_ex - 4 + 2*d, bar_ey - 4 + 2*d], center = true);
    module ci(d) square([bar_x + 2*c + 2*d, bar_y + 2*c + 2*d], center = true);
    e = 0.01;
    difference() {
        union() {
            placa_encaixe();
            linear_extrude(p + bar_g - 1) cx(0);
            hull() {
                translate([0, 0, p + bar_g - 1 - e]) linear_extrude(e) cx(0);
                translate([0, 0, p + bar_g - e]) linear_extrude(e) cx(-1);
            }
            hull() {
                translate([0, 0, p - e]) linear_extrude(e) cx(1.4);
                translate([0, 0, p + 1.4]) linear_extrude(e) cx(0);
            }
        }
        translate([0, 0, p]) linear_extrude(bar_g + 1) ci(0);
        hull() {
            translate([0, 0, p + bar_g - 1.2]) linear_extrude(e) ci(0);
            translate([0, 0, p + bar_g]) linear_extrude(e) ci(1.2);
        }
        translate([0, -bar_ey/2, p + bar_g/2]) rotate([-90, 0, 0]) furo();
    }
}

// Linhas resolvidas: [z, altura, arestas]
CL = !cil ? [] :
    len(linhas) > 0 ? [for (j = [0:1:len(linhas)-1]) let(ws = auto(linhas[j][1], largura_total, LH[j]))
                          [LZ[j], LH[j], concat(cumul(ws), [soma(ws)])]] :
    [for (j = [0:1:R-1]) [j*H, H, [for (i = [0:1:N]) i*W]]];
CN = len(CL);
CALT = CN > 0 ? CL[CN-1][0] + CL[CN-1][1] : 0;
// Face de baixo da prateleira do nível k (0 = chão, CN = topo)
function cil_zb(k) = k == 0 ? p : k == CN ? CALT - t : CL[k][0] - t/2;
// Arestas que partem a prateleira do nível k: as da linha que a segura
function cil_arestas(k) = CL[max(k - 1, 0)][2];
// Eixos dos apoios da linha j: nas arestas; nas pontas, recuados para dentro, menos quando há
// um apoio de baixo mesmo na aresta: aí ficam os dois no mesmo eixo.
function cil_xs(j) = let(e = CL[j][2], n = len(e) - 1, b = j > 0 ? cil_xs(j - 1) : [])
    [for (i = [0:n]) (i > 0 && i < n) || len([for (q = b) if (abs(q - e[i]) < 0.01) 1]) > 0 ? e[i]
                     : i == 0 ? e[0] + FL/2 : e[n] - FL/2];
// Pontas da prateleira do nível k: avançam meia flange onde o apoio que a segura está na aresta
function cil_pontas(k) = let(e = cil_arestas(k), n = len(e) - 1, x = cil_xs(max(k - 1, 0)), a = ceil(FL/2))
    [x[0] < e[0] + 0.01 ? e[0] - a : e[0], x[n] > e[n] - 0.01 ? e[n] + a : e[n]];
function cil_z0(j) = cil_zb(j) + t + p;
function cil_len(j) = cil_zb(j + 1) - p - cil_z0(j);
// Com rodapé, os apoios de trás avançam até a ponteira (ou o pé baixo) ficar à frente dele
cil_rec = rodape ? max(0, rodape_g + rod_f - (FLy/2 - (bar ? bar_ey/2 : cil_re))) : 0;
CIL_YS = [FLy/2 + cil_rec, D - FLy/2];
CIL_PRUMOS = [for (j = [0:1:CN-1], x = cil_xs(j)) [j, x]];
// Pés: o mesmo apoio, da ponteira (no chão, z = -pes_h) ao copo por baixo da prateleira de baixo
CIL_PES = pe_madeira ? cil_xs(0) : [];
cil_pe_len = pes_h - p;
CIL_PRATS = [for (k = [0:1:cil ? CN : -1]) let(e = cil_arestas(k), n = len(e) - 1, b = cil_pontas(k)) for (i = [0:1:n-1])
                let(x0 = i == 0 ? b[0] : e[i], x1 = i == n - 1 ? b[1] : e[i+1]) [k, x0 + junta/2, x1 - x0 - junta]];

// Apoio dos cilindros de cima: em cima de um de baixo; a meio de uma tábua (verga);
// ou, erro, com a flange a apanhar uma junta fora do centro ou fora da prateleira.
function cil_mau(j, x) = let(e = cil_arestas(j), n = len(e) - 1, b = cil_pontas(j))
    x - FL/2 < b[0] - 0.01 || x + FL/2 > b[1] + 0.01 ||
    len([for (i = [1:1:n-1]) if (abs(x - e[i]) > 0.01 && abs(x - e[i]) < FL/2 - 0.01) 1]) > 0;
function cil_apoiado(j, x) = len([for (q = cil_xs(j - 1)) if (abs(q - x) < FL) 1]) > 0;
// módulo à direita do cilindro (ou o último), para as mensagens
function cil_mod(j, i) = let(e = CL[j][2], k = min(i, len(e) - 2)) [e[k], CL[j][0], e[k+1] - e[k], CL[j][1]];
CIL_ERROS = [for (j = [1:1:CN-1]) let(xs = cil_xs(j)) for (i = [0:1:len(xs)-1])
                if (cil_mau(j, xs[i])) [cil_mod(j, i), xs[i]]];
CIL_MEIO  = [for (j = [1:1:CN-1]) let(xs = cil_xs(j)) for (i = [0:1:len(xs)-1])
                if (!cil_mau(j, xs[i]) && !cil_apoiado(j, xs[i])) [cil_mod(j, i), xs[i]]];

if (cil) {
    assert(len(modulos) == 0, "com cilindros ou barrotes a composição faz-se por linhas (modulos não é suportado)");
    assert(bar || cil_d >= 18, "cilindros demasiado finos: mínimo 18 mm");
    assert(!bar || (bar_x >= 20 && bar_y >= 25), "barrotes demasiado finos: mínimo 20 mm de largura e 25 mm de fundo");
    assert(ap_g >= 20, "encaixe demasiado raso: mínimo 20 mm");
    for (m = MODS)
        assert(m[2] >= 2*FL + 20, str("módulo ", m, ": largura mínima ", ceil(2*FL + 20), " mm"));
    for (j = [0:1:CN-1])
        assert(cil_len(j) >= 2*ap_g + 20, str("módulo ", cil_mod(j, 0), ": altura mínima ",
            ceil(CL[j][1] - cil_len(j) + 2*ap_g + 20), " mm"));
    assert(D >= 2*FLy + 20 + cil_rec, str("profundidade mínima ", ceil(2*FLy + 20 + cil_rec), " mm"));
    assert(len(CIL_ERROS) == 0, str(
        "um ", ap_nome, " de cima cai ao lado de uma junta entre prateleiras ou fora da prateleira de baixo; ",
        "alinha as arestas ou afasta-as pelo menos ", ceil(FL/2), " mm. [módulo, x]: ", CIL_ERROS));
}

// sy: 0 trás, 1 frente. O furo lateral de baixo/cima fica virado para o meio da prateleira.
module cil_conectores() {
    for (q = CIL_PRUMOS, sy = [0, 1]) translate([q[1], CIL_YS[sy], 0]) rotate(sy ? 0 : 180) if (bar) {
        translate([0, 0, cil_zb(q[0]) + t]) encaixe();
        translate([0, 0, cil_zb(q[0] + 1)]) rotate([0, 180, 0]) encaixe();
        if (q[0] == 0) translate([0, 0, p]) rotate([0, 180, 0]) { if (pe_madeira) encaixe(); else if (pes) pe_baixo(); else placa_encaixe(); }
        if (q[0] == 0 && pe_madeira) translate([0, 0, -pes_h]) ponteira();
    } else {
        translate([0, 0, cil_zb(q[0]) + t]) rotate(-90) flange();              // por cima da tábua
        translate([0, 0, cil_zb(q[0] + 1)]) mirror([0, 0, 1]) flange();        // por baixo da seguinte
        if (q[0] == 0) translate([0, 0, p]) mirror([0, 0, 1]) { if (pe_madeira) flange(); else if (pes) pe_baixo(); else placa_flange(); }  // no chão, ou no topo do pé
        if (q[0] == 0 && pe_madeira) translate([0, 0, -pes_h]) ponteira();
    }
}

module cil_tabuas() {
    eco_esq();
    echo("PES", pes ? pes_h : 0); echo("PARAMS", [D, t, w, p, A]);
    // Furos, para o guia (web/guia.js): [placa por baixo da tábua, placa por cima, raio do copo,
    // altura do furo lateral por baixo e por cima da tábua, a contar dela, idem na ponteira, parafuso]
    echo("GUIA", [bar ? [for (s = [-1, 1], y = [bar_a, -bar_b]) [s*bar_hx, s*y]]  : [for (x = [-1, 1], y = [-1, 1]) [x*cil_a, y*cil_b]],
                  bar ? [for (s = [-1, 1], y = [bar_a, -bar_b]) [-s*bar_hx, s*y]] : [for (x = [-1, 1], y = [-1, 1]) [x*cil_b, y*cil_a]],
                  bar ? bar_ey/2 : cil_re, p + (bar ? bar_g/2 : 0.65*cil_g), p + (bar ? bar_g/2 : 0.35*cil_g), p + pt_g/2, screw_len]);
    echo("APOIOS", [ap_ly, FL, [for (k = [0:1:CN]) cil_zb(k)], [for (j = [0:1:CN-1]) CL[j][0]]]);
    for (m = MODS) echo("MODULO", m);
    if (len(linhas) > 0) echo("COMPOSICAO", [largura_total, altura_total, linhas]);
    color("BurlyWood") {
        for (q = CIL_PRATS) {
            o = [q[1], 0, cil_zb(q[0])]; s = [q[2], D, t];
            echo("TABUA", [o, s, "x"]);
            translate(o) cube(s);
        }
        for (q = concat([for (q = CIL_PRUMOS) [q[1], cil_z0(q[0]), cil_len(q[0])]],
                        [for (x = CIL_PES) [x, p - pes_h, cil_pe_len]]), y = CIL_YS) {
            o = [q[0], y, q[1]];
            if (bar) {
                ob = o - [bar_x/2, bar_y/2, 0]; sb = [bar_x, bar_y, q[2]];
                echo("BARROTE", [ob, sb, "z"]);
                translate(ob) cube(sb);
            } else {
            echo("CILINDRO", [o, cil_d, q[2]]);   // centro da base, diâmetro, comprimento
            translate(o) cylinder(d = cil_d, h = q[2], $fn = 48);
            }
        }
    }
}

// ============================================================
// Fixação à parede
// ------------------------------------------------------------
// Esquadro impresso, aparafusado à prateleira por baixo e à parede pela aba que desce. Só
// segura a estante à parede (não carrega o peso dela). Nas caixas com fundo fica do lado de
// dentro, e o parafuso atravessa o fundo. Imprime de lado, com as camadas ao longo do L.
// Local: parede em y=0, face de baixo da prateleira em z=0; a peça desce.
// ============================================================
esq_l = 40;                                  // largura
esq_t = 6;                                   // espessura das abas
esq_h = 46;                                  // altura da aba da parede
esq_f = 12;                                  // reforço do canto interior
esq_y = cil ? parede_g : costas ? 0 : parede_g + w;   // onde começa a prateleira
esq_c = esq_y + 40;                          // comprimento da aba de cima
esq_fy = max(esq_y + 26, esq_t + esq_f + 6); // furos da prateleira
esq_fz = 28;                                 // furo da parede
esq_screw = max([for (L = screw_lens) if (L - esq_t <= t - 2.5) L]);
esq_bucha = min([for (L = [60, 70, 80, 90, 100, 120, 140, 160]) if (L >= esq_t + (costas && !cil ? t + w + parede_g : 0) + 50) L]);
module esquadro() {
    module furo_esq(d, k) { translate([0, 0, -1]) cylinder(d = d, h = esq_t + 2); translate([0, 0, -0.01]) cylinder(d1 = k, d2 = d, h = (k - d)/2); }
    difference() {
        union() {
            rotate([90, 0, 90]) translate([0, 0, -esq_l/2]) linear_extrude(esq_l) offset(r = 1) offset(delta = -1)
                polygon([[0, 0], [esq_c, 0], [esq_c, -esq_t], [esq_t + esq_f, -esq_t], [esq_t, -esq_t - esq_f], [esq_t, -esq_h], [0, -esq_h]]);
            // nervura de um só lado: é o que fica na mesa de impressão
            rotate([90, 0, 90]) translate([0, 0, -esq_l/2]) linear_extrude(4)
                polygon([[1, -1], [esq_c - 2, -1], [esq_c - 2, -esq_t], [esq_t, -esq_h + 2], [1, -esq_h + 2]]);
        }
        for (x = [-7, 13]) translate([x, esq_fy, -esq_t]) furo_esq(screw_d, head_d);
        translate([3, esq_t, -esq_fz]) rotate([90, 0, 0]) furo_esq(5.5, 10.5);
    }
}
// Níveis: [z da face de baixo da prateleira, [[x0, x1] livres entre conectores, por tábua]]
ESQ_ZS = cil ? [for (k = [1:1:CN]) cil_zb(k)] : [for (i = [0:1:NM-1]) let(z = mtop(MODS[i])) if (len([for (j = [0:1:i-1]) if (mtop(MODS[j]) == z) 1]) == 0) z];
function esq_livres(i) = cil
    ? let(e = cil_arestas(i + 1), n = len(e) - 1, b = cil_pontas(i + 1)) [for (q = [0:1:n-1]) [(q == 0 ? b[0] : e[q]) + FL, (q == n-1 ? b[1] : e[q+1]) - FL]]
    : [for (m = MODS) if (mtop(m) == ESQ_ZS[i])    // com fundo, o grampo do meio também ocupa lugar
        each costas ? let(k = nclips(m), c0 = m[2]/(k + 1)) [[m[0] + A, m[0] + c0 - clip_len/2], [m[0] + k*c0 + clip_len/2, mright(m) - A]]
                    : [[m[0] + XI, mright(m) - XI]]];
function esq_xs(i) = let(g = 4, s = [for (q = esq_livres(i)) if (q[1] - q[0] >= esq_l + 2*g) q],
                         a = min([for (q = s) q[0]]) + g + esq_l/2, b = max([for (q = s) q[1]]) - g - esq_l/2)
    len(s) == 0 ? [] : b - a >= esq_l + g ? [a, b] : [(a + b)/2];
ESQ = parede ? [for (i = [0:1:len(ESQ_ZS)-1]) for (x = esq_xs(i)) [x, cil || !costas ? -parede_g : w + t, ESQ_ZS[i] - (cil ? 0 : p + t)]] : [];
ESQ_FALTA = parede ? [for (i = [0:1:len(ESQ_ZS)-1]) if (len(esq_xs(i)) == 0) ESQ_ZS[i]] : [];
module esquadros() for (q = ESQ) translate(q) esquadro();
// Para o guia: [altura da aba, furo da parede [x, z], furos da prateleira [x, y], parafusos, onde começa a prateleira]
module eco_esq() echo("ESQUADRO", [ESQ, [3, -esq_fz], [[-7, esq_fy], [13, esq_fy]], esq_screw, esq_bucha, esq_y, esq_t]);
module esq_relatorio() {
    for (z = ESQ_FALTA) echo(str("AVISO: prateleira a ", arred(z), " mm de altura: não há espaço para o esquadro; fixa-a à parede de outra forma"));
    if (len(ESQ) > 0) {
        if (furos) echo(str("PARAFUSOS 3,5 x ", esq_screw, " (nos esquadros): ", 2*len(ESQ)));
        echo(str("PARAFUSOS 5 x ", esq_bucha, " (na parede, com bucha de 8 mm): ", len(ESQ)));
    }
}

// ============================================================
// Montagem
// ============================================================
// sx: 0 esquerda, 1 direita ; sy: 0 trás, 1 frente ; sz: 0 baixo, 1 cima
module at_corner(X, Z, sx, sy, sz) {
    translate([X, sy*D, Z]) mirror([sx,0,0]) mirror([0,sy,0]) mirror([0,0,sz]) children();
}

module conectores() { if (cil) cil_conectores(); else tab_conectores(); esquadros(); }
module tabuas()     { if (cil) cil_tabuas();     else tab_tabuas(); }

// Cantos no chão, que levam pés
PES1 = !cil && pes ? [for (q = SIMPLES) if (q[1] <= 0 && q[3] == 0) q] : [];
PES2 = !cil && pes ? [for (q = DUPLOS)  if (q[1] <= 0 && q[2] == 0) q] : [];
function pe_y(sy) = sy == 1 ? A/2 : costas ? (Y1 + A)/2 : (w + A)/2;   // furo da base (ver canto2 e canto3)

module tab_conectores() {
    for (q = SIMPLES) {
        at_corner(q[0], q[1], q[2], 0, q[3]) canto3();
        at_corner(q[0], q[1], q[2], 1, q[3]) canto2();
    }
    for (q = DUPLOS) {
        at_corner(q[0], q[1], 0, 0, q[2]) duplo3();
        at_corner(q[0], q[1], 0, 1, q[2]) duplo2();
    }
    for (q = CLIPS) at_corner(q[0], q[1], 0, 0, q[2]) clip();
    // pés: centrados no furo de cada placa, à frente e atrás
    for (q = PES1, sy = rodape ? [1] : [0,1]) at_corner(q[0], 0, q[2], sy, 0)
        translate([(sy == 0 && costas ? (w + X1)/2 : pe_fx) - (pe_fx - XI/2), pe_y(sy), 0]) mirror([0,0,1]) pe_alto(1);
    for (q = PES2, sy = rodape ? [1] : [0,1]) at_corner(q[0], 0, 0, sy, 0) translate([0, pe_y(sy), 0]) mirror([0,0,1]) pe_alto(2);
    if (rodape) {
        for (q = PES1) at_corner(q[0], 0, q[2], 0, 0) translate([XI/2, pe_ty, p]) mirror([0,0,1]) pe_alto(1, pes_h + p);
        for (q = PES2) translate([q[0], pe_ty, p]) mirror([0,0,1]) pe_alto(2, pes_h + p);
    }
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

module tab_tabuas() {
    eco_esq();
    echo("PES", pes ? pes_h : 0); echo("PARAMS", [D, t, w, p, A]);   // usado pelo render
    // Furos, para o guia de montagem (web/guia.js), nas coordenadas do canto inferior-traseiro:
    // [base [x, y à frente, y atrás], por fora [y à frente, y atrás, z], por dentro [x, y à frente, y atrás, z],
    //  costas [x, z], desvio do pé simples, parafuso, parafuso do pé]
    echo("GUIA", [[(w + XI)/2, A/2, pe_y(0)], [A/2, (w + A)/2, ZF], [XI, A/2, costas ? (Y1 + A)/2 : (w + A)/2, ZI],
                  [(XI + A)/2, ZF], XI/2 - pe_fx, screw_len, pe_screw]);
    if (rodape) echo("PES_TRAS", [pe_ty, p, pe_tscrew]);   // [eixo y, onde começa a madeira, parafuso]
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
ALT  = max([for (m = MODS) mtop(m)]) + (pes ? pes_h : 0);
VAO_MAX = 45 * t;                       // vão a partir do qual uma prateleira com livros verga

module tab_relatorio() {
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
             " duplo=", n_duplo, " duplo_frente=", n_duplo, " clip=", n_clip, " calco=", n_calco,
             pes ? str(" pe_simples=", (rodape ? 1 : 2)*len(PES1), " pe_duplo=", (rodape ? 1 : 2)*len(PES2)) : "",
             rodape ? str(" pe_simples_tras=", len(PES1), " pe_duplo_tras=", len(PES2)) : "", parede ? str(" esquadro=", len(ESQ)) : ""));
    f_tras = furos && rodape ? len(PES1) + 2*len(PES2) : 0;   // recuados: furam a base noutro sítio
    f_pes = furos ? 2*len(PES1) + 4*len(PES2) - f_tras : 0;    // os furos dos pés servem também para a base
    echo(str("PARAFUSOS 3,5 x ", screw_len, " (máx.): ", FUROS[0] - f_pes));
    if (pes) echo(str("PARAFUSOS 3,5 x ", pe_screw, rodape ? " (nos pés da frente): " : " (nos pés): ", f_pes));
    if (rodape) echo(str("PARAFUSOS 3,5 x ", pe_tscrew, " (nos pés de trás): ", f_tras));
    esq_relatorio();
    echo(str("CAPAS (máx.): ", capas && furos ? FUROS[1] : 0));
    echo(str("Estante: ", LARG, " x ", D, " x ", ALT, " mm"));
}

// --- Com cilindros ou barrotes
CIL_CORTES = concat(
    [for (q = CIL_PRATS) ["prateleira", arred(q[2]), D]],
    [for (q = CIL_PRUMOS, y = CIL_YS) [bar ? str("barrote ", bar_x, "×", bar_y) : str("cilindro Ø", cil_d), arred(cil_len(q[0])), ap_ly]],
    [for (x = CIL_PES, y = CIL_YS) [bar ? str("barrote ", bar_x, "×", bar_y) : str("cilindro Ø", cil_d), arred(cil_pe_len), ap_ly]]);
module cil_relatorio() {
    lista  = [for (u = unicos(CIL_CORTES)) [conta(CIL_CORTES, u), u[0], u[1], u[2]]];
    n_cil  = 2 * len(CIL_PRUMOS);
    n_pt   = 2 * len(CIL_PES);              // ponteiras, uma por pé
    n_fl   = 2 * n_cil + n_pt;
    n_pe   = pe_madeira ? 0 : 2 * len(cil_xs(0));   // placas do chão, ou pés baixos
    area   = soma([for (q = CIL_PRATS) q[2] * D]) / 1e6;
    metros = 2 * soma([for (q = CIL_PRUMOS) cil_len(q[0])]) / 1000 + n_pt * cil_pe_len / 1000;
    echo(str("LISTA DE CORTE (tábuas de ", t, " mm e ", ap_nome, "s de ", bar ? str(bar_x, " × ", bar_y) : cil_d, " mm, comprimento no sentido do veio):"));
    for (q = lista) echo(str("  ", q[0], " x ", q[1], "  ", q[2], " x ", q[3]));
    for (q = lista) echo("CORTE", q);
    echo(str("  área: ", round(area * 100) / 100, " m2 de tábua e ", round(metros * 10) / 10, " m de ", ap_nome, " (sem desperdício)"));
    echo(str("  com ", ap_nome, "s: fixar a estante à parede (não tem travamento diagonal)"));
    echo(str("  módulos: ", NM));
    for (m = MODS) if (m[2] > VAO_MAX)
        echo(str("AVISO: módulo ", m, ": prateleira de ", m[2], " mm verga com livros (máx. ~", VAO_MAX, " mm em ", t, " mm)"));
    for (q = CIL_MEIO)
        echo(str("AVISO: módulo ", q[0], ": o ", ap_nome, " em x=", arred(q[1]),
                 " assenta a meio de uma prateleira, que verga com o peso de cima; alinha-o com um da fila de baixo"));
    echo(str("IMPRESSÃO: ", bar ? "encaixe" : "flange", "=", n_fl, pe_madeira ? str(" ponteira=", n_pt) : str(pes ? " pe_baixo=" : " pe=", n_pe), parede ? str(" esquadro=", len(ESQ)) : ""));
    // o parafuso do copo não pode furar o apoio do outro lado
    copo_len = max([for (L = screw_lens) if (L <= screw_len && L - w <= ap_ly - 5) L]);
    if (copo_len == screw_len)
        echo(str("PARAFUSOS 3,5 x ", screw_len, 
            bar ? (pe_madeira ? " (4 por placa, 1 por encaixe e por ponteira): " : " (4 por placa, 1 por encaixe): ")
                : (pe_madeira ? " (4 por flange, 1 por copo e por ponteira): " : " (4 por flange e por pé, 1 por copo): "), furos ? 5*n_fl + 4*n_pe + n_pt : 0));
    else {
        echo(str("PARAFUSOS 3,5 x ", screw_len, bar ? " (4 por placa): " : pe_madeira ? " (4 por flange): " : " (4 por flange e por pé): ", furos ? 4*n_fl + 4*n_pe : 0));
        echo(str("PARAFUSOS 3,5 x ", copo_len, 
            bar ? (pe_madeira ? " (1 por encaixe e por ponteira): " : " (1 por encaixe): ")
                : (pe_madeira ? " (1 por copo e por ponteira): " : " (1 por copo): "), furos ? n_fl + n_pt : 0));
    }
    esq_relatorio();
    echo(str("Estante: ", LARG, " x ", D, " x ", ALT, " mm"));
}

if (cil) cil_relatorio(); else tab_relatorio();

// ============================================================
// Saída
// ============================================================
if      (cil && !bar && part == "flange") flange();
else if (bar && part == "encaixe")       encaixe();
else if (cil && part == "pe")            { if (bar) placa_encaixe(); else placa_flange(); }
else if (cil && part == "ponteira")      ponteira();
else if (cil && part == "pe_baixo")      pe_baixo();
else if (part == "esquadro")             rotate([0, -90, 0]) translate([esq_l/2, 0, 0]) esquadro();
else if (part == "conectores")           conectores();
else if (part == "tabuas")               tabuas();
else if (cil)                            { assert(part == "montagem", str("a peça ", part, " não existe na versão com ", ap_nome, "s")); montagem(); }
else if (part == "canto")                print_tras() canto3();
else if (part == "canto_espelho")        mirror([1,0,0]) print_tras() canto3();
else if (part == "canto_frente")         print_frente() canto2();
else if (part == "canto_frente_espelho") mirror([1,0,0]) print_frente() canto2();
else if (part == "duplo")                print_tras() duplo3();
else if (part == "duplo_frente")         print_frente() duplo2();
else if (part == "clip")                 { if (costas) print_clip() clip(); else echo("sem costas: não há clip"); }
else if (part == "calco")                calco();
else if (part == "pe_simples")           pe_alto(1);
else if (part == "pe_duplo")             pe_alto(2);
else if (part == "pe_simples_tras")      pe_alto(1, pes_h + p);
else if (part == "pe_duplo_tras")        pe_alto(2, pes_h + p);
else if (part == "capa")                 capa();
else if (part == "capas")                capas_placa();
else if (part == "flange" || part == "encaixe" || part == "pe" || part == "ponteira" || part == "pe_baixo") echo("só nas versões com cilindros ou barrotes");
else                                     montagem();
