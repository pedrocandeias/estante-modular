// Traduz para inglês o que o estante.scad escreve (relatório, avisos e asserts).
// O modelo continua só em português e modelo.js lê-o assim; isto é só para mostrar.
// Uma frase sem regra fica em português; o teste/idioma.mjs falha se houver alguma.

const APOIO = { cilindro: "dowel", barrote: "batten" };
const NOMES = { "base/tampo": "base/top", lateral: "side", costas: "back", prateleira: "shelf", "divisória": "divider" };
const nome = (x) => NOMES[x] || x.replace(/^(cilindro|barrote)\b/, (a) => APOIO[a]);
const ponto = (x) => x.replace(",", ".");
const plural = { cilindros: "dowels", barrotes: "battens", "divisórias": "dividers" };
const FUROS = {
  "máx.": "max.",
  "4 por placa, 1 por encaixe": "4 per plate, 1 per socket",
  "4 por flange e por pé, 1 por copo": "4 per flange and per foot, 1 per cup",
  "nos pés": "in the feet",
  "nos pés da frente": "in the front feet",
  "nos pés de trás": "in the back feet",
  "nos esquadros": "in the brackets",
  "nas uniões do canto": "in the corner joining pieces",
  "nas uniões, por dentro da segunda estante": "in the joining pieces, from inside the second shelf",
  "na parede, com bucha de 8 mm": "into the wall, with an 8 mm plug",
  "4 por placa, 1 por encaixe e por ponteira": "4 per plate, 1 per socket and per tip",
  "4 por flange, 1 por copo e por ponteira": "4 per flange, 1 per cup and per tip",
  "4 por flange": "4 per flange",
  "1 por encaixe e por ponteira": "1 per socket and per tip",
  "1 por copo e por ponteira": "1 per cup and per tip",
  "4 por placa": "4 per plate",
  "4 por flange e por pé": "4 per flange and per foot",
  "1 por encaixe": "1 per socket",
  "1 por copo": "1 per cup",
};

const REGRAS = [
  // --- relatório
  [/^LISTA DE CORTE \(([\d.]+) mm, comprimento no sentido do veio\)(:?)$/, (_, t, f) => `CUT LIST (${t} mm, length along the grain)${f}`],
  [/^LISTA DE CORTE \(tábuas de ([\d.]+) mm e (cilindros|barrotes) de (.+) mm, comprimento no sentido do veio\)(:?)$/,
    (_, t, a, s, f) => `CUT LIST (${t} mm boards and ${s} mm ${plural[a]}, length along the grain)${f}`],
  [/^(\d+) x (.+?) {2}([\d.]+ x [\d.]+)$/, (_, q, n, m) => `${q} x ${nome(n)}  ${m}`],
  [/^área: ([\d.]+) m2 \(sem desperdício\)$/, "area: $1 m2 (without waste)"],
  [/^área: ([\d.]+) m2 de tábua e ([\d.]+) m de (cilindro|barrote) \(sem desperdício\)$/, (_, a, m, x) => `area: ${a} m2 of board and ${m} m of ${APOIO[x]} (without waste)`],
  [/^sem costas: fixar a estante à parede \(não tem travamento diagonal\)$/, "no back panels: fix the shelf to the wall (it has no diagonal bracing)"],
  [/^com (cilindros|barrotes): fixar a estante à parede \(não tem travamento diagonal\)$/, (_, a) => `with ${plural[a]}: fix the shelf to the wall (it has no diagonal bracing)`],
  [/^módulos: (\d+)$/, "modules: $1"],
  [/^IMPRESSÃO: (.*)$/, "TO PRINT: $1"],
  [/^PARAFUSOS ([\d.,]+) x ([\d.,]+) \((.+)\): (\d+)$/i, (_, d, l, f, q) => `Screws ${ponto(d)} x ${ponto(l)} (${FUROS[f] || f}): ${q}`],
  [/^CAPAS \(máx\.\): (\d+)$/i, "Caps (max.): $1"],
  [/^Estante: (.+)$/, "Shelf: $1"],
  // --- avisos
  [/^AVISO: (.+)$/, (_, r) => `WARNING: ${traduzir(r)}`],
  [/^módulo (.+): prateleira de ([\d.]+) mm verga com livros \(máx\. ~([\d.]+) mm em ([\d.]+) mm\)$/i,
    "module $1: a $2 mm shelf sags under books (max. ~$3 mm at $4 mm thick)"],
  [/^módulo (.+): o (cilindro|barrote) em x=([\d.-]+) assenta a meio de uma prateleira, que verga com o peso de cima; alinha-o com um da fila de baixo$/i,
    (_, m, a, x) => `module ${m}: the ${APOIO[a]} at x=${x} stands mid-span on a shelf, which sags under the weight above; line it up with one in the row below`],
  [/^módulo (.+): a divisória em x=([\d.-]+) assenta a meio de uma prateleira, que verga com o peso de cima; alinha-a com uma da fila de baixo$/i,
    "module $1: the divider at x=$2 stands mid-span on a shelf, which sags under the weight above; line it up with one in the row below"],
  [/^prateleira a ([\d.]+) mm de altura: não há espaço para o esquadro; fixa-a à parede de outra forma$/i, "shelf at $1 mm high: no room for the bracket; fix it to the wall some other way"],
  // --- asserts
  [/^a distância à parede não pode ser negativa$/, "the gap to the wall cannot be negative"],
  [/^estilo desconhecido: usa tabuas, corridas, cilindros ou barrotes$/, "unknown estilo: use tabuas, corridas, cilindros or barrotes"],
  [/^paredes demasiado finas$/, "walls too thin"],
  [/^braços curtos demais$/, "arms too short"],
  [/^caixilho da capa demasiado fundo para a parede$/, "cap recess too deep for the wall"],
  [/^tábuas com menos de 12 mm: os parafusos não têm onde pegar$/, "boards under 12 mm: the screws have nothing to bite into"],
  [/^módulos sobrepostos: (.*)$/, "overlapping modules: $1"],
  [/^módulo (.+): largura mínima ([\d.]+) mm$/i, "module $1: minimum width $2 mm"],
  [/^módulo (.+): altura mínima ([\d.]+) mm$/i, "module $1: minimum height $2 mm"],
  [/^profundidade mínima ([\d.]+) mm$/, "minimum depth $1 mm"],
  [/^um pé de um módulo de cima cai em cima de um conector de baixo ou fora do tampo; alinha as arestas ou afasta-as pelo menos ([\d.]+) mm\. (.*)$/,
    (_, d, r) => `a foot of an upper module lands on top of a connector below or off the top board; line up the edges or move them at least ${d} mm apart. ${traduzir(r)}`],
  [/^um (cilindro|barrote) de cima cai ao lado de uma junta entre prateleiras ou fora da prateleira de baixo; alinha as arestas ou afasta-as pelo menos ([\d.]+) mm\. (.*)$/,
    (_, a, d, r) => `an upper ${APOIO[a]} lands next to a joint between shelves or off the shelf below; line up the edges or move them at least ${d} mm apart. ${traduzir(r)}`],
  [/^Módulos: (.*)$/, "Modules: $1"],
  [/^\[módulo, pé x0\.\.x1\]: (.*)$/, "[module, foot x0..x1]: $1"],
  [/^\[módulo, x\]: (.*)$/, "[module, x]: $1"],
  [/^com cilindros ou barrotes a composição faz-se por linhas \(modulos não é suportado\)$/, "with dowels or battens the layout is made of rows (modulos is not supported)"],
  [/^com prateleiras corridas a composição faz-se por linhas \(modulos não é suportado\)$/, "with long shelves the layout is made of rows (modulos is not supported)"],
  [/^tábua curta demais: o comprimento máximo de uma prateleira tem de ser 300 mm ou mais$/, "board too short: the longest shelf board must be 300 mm or more"],
  [/^uma prateleira fica com ([\d.]+) mm sem uma divisória onde a partir: o máximo é ([\d.]+) mm$/, "a shelf would be $1 mm long with no divider to split it over: the maximum is $2 mm"],
  [/^uma divisória de cima fica demasiado perto de uma de baixo ou fora da prateleira de baixo; alinha as arestas ou afasta-as pelo menos ([\d.]+) mm\. (.*)$/,
    (_, d, r) => `an upper divider is too close to one below or off the shelf below; line up the edges or move them at least ${d} mm apart. ${traduzir(r)}`],
  [/^cilindros demasiado finos: mínimo 18 mm$/, "dowels too thin: minimum 18 mm"],
  [/^barrotes demasiado finos: mínimo 20 mm de largura e 25 mm de fundo$/, "battens too thin: minimum 20 mm wide and 25 mm deep"],
  [/^pés demasiado baixos: mínimo ([\d.]+) mm$/, "feet too short: minimum $1 mm"],
  [/^com um rodapé de ([\d.]+) mm, a estante precisa de pés com pelo menos ([\d.]+) mm$/, "with a $1 mm skirting board, the shelf needs feet at least $2 mm tall"],
  [/^rodapé demasiado grosso: máximo ([\d.]+) mm$/, "skirting board too thick: maximum $1 mm"],
  [/^com rodapé, profundidade mínima ([\d.]+) mm$/, "with a skirting board, minimum depth $1 mm"],
  [/^encaixe demasiado raso: mínimo 20 mm$/, "socket too shallow: minimum 20 mm"],
  [/^a peça (.+) não existe na versão com (cilindros|barrotes|divisórias)$/, (_, p, a) => `there is no part ${p} in the version with ${plural[a]}`],
  [/^condição falhada: (.*)$/, "failed condition: $1"],
  // --- só com part="clip", "flange"...
  [/^sem costas: não há clip$/, "no back panels: there is no clip"],
  [/^sem canto: não há união$/, "no corner: there is no joining piece"],
  [/^SEGUNDA ESTANTE$/, "SECOND SHELF"],
  [/^o ângulo do canto tem de estar entre 60 e 150 graus$/, "the corner angle must be between 60 and 150 degrees"],
  [/^o canto só funciona com a estante descrita por linhas$/, "the corner only works with the shelf described by rows"],
  [/^com canto, profundidade mínima ([\d.]+) mm$/, "with a corner, minimum depth $1 mm"],
  [/^nenhuma fila chega à ponta do canto com altura para a união$/, "no row reaches the corner end with enough height for the joining piece"],
  [/^só nas versões com cilindros ou barrotes$/, "only in the versions with dowels or battens"],
  [/^só na versão com prateleiras corridas$/, "only in the version with long shelves"],
  // --- worker.js
  [/^Não foi possível carregar o OpenSCAD \((.*)\)$/, "Could not load OpenSCAD ($1)"],
  [/^o OpenSCAD terminou com uma exceção \((.*)\)$/, "OpenSCAD ended with an exception ($1)"],
];

export const temRegra = (texto) => REGRAS.some(([r]) => r.test(String(texto).trim())) || nome(texto.trim()) !== texto.trim();

export function traduzir(texto) {
  const [, margem, t] = String(texto).match(/^(\s*)([\s\S]*)$/);
  for (const [r, en] of REGRAS) if (r.test(t)) return margem + t.replace(r, en);
  return margem + nome(t);
}
