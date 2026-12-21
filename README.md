# Estante modular em pinho com conectores impressos

Estante em cubos de pinho nórdico de 18 mm, montada em grelha (por omissão
3 colunas × 3 níveis, 1200 × 300 × 1200 mm), com cantos impressos em 3D.

![render](render/estante.png)
![detalhe](render/estante_detalhe.png)

## Princípio: madeira sobre madeira

Os conectores **não seguram peso à flexão**. A estante é uma caixa clássica:

- a base assenta nos pés dos conectores (3 mm);
- as laterais e as costas assentam **em cima** da base;
- o tampo assenta **em cima** das laterais e das costas;
- o cubo de cima assenta **em cima** do tampo do cubo de baixo.

Entre duas tábuas fica apenas uma placa de plástico de 3 mm, comprimida.
Com 15 kg de livros por cubo, um canto da base leva menos de 0,3 MPa, cerca
de 1 % da resistência do PETG à compressão: não há fluência a temer.
O plástico só posiciona e trava as tábuas.

## Ficheiros

| Ficheiro | O quê |
|---|---|
| `estante.scad` | modelo paramétrico (OpenSCAD): conectores, montagem e lista de corte |
| `stl/*.stl` | peças prontas a imprimir, já orientadas (sem suportes) |
| `build.sh` | regenera os STL e a lista de corte; `./build.sh render` faz também os renders |
| `render/render.py` | cena Blender/Cycles (pinho, tijoleira, rodapé de nogueira) |

As medidas mudam-se no topo do `estante.scad` (`W`, `H`, `D`, `N`, `R`, `t`).

## Lista de corte (por cubo, pinho de 18 mm)

| Qtd | Peça | Medida (mm) |
|---|---|---|
| 2 | base e tampo | 392 × 296 |
| 2 | laterais | 296 × 352 (veio na vertical) |
| 1 | costas | 350 × 352 |

Para 9 cubos: 18 bases/tampos, 18 laterais e 9 costas.

## Lista de impressão (3 × 3)

| Qtd | STL |
|---|---|
| 6 | `canto.stl` |
| 6 | `canto_espelho.stl` |
| 6 | `canto_frente.stl` |
| 6 | `canto_frente_espelho.stl` |
| 12 | `duplo.stl` (entre dois cubos lado a lado, atrás) |
| 12 | `duplo_frente.stl` (entre dois cubos lado a lado, à frente) |
| 18 | `clip.stl` (a meio da aresta de trás da base e do tampo) |
| 102 | `capa.stl` (ou `capas.stl`, placa de 24): tampas dos parafusos das paredes |

**Material: PETG.** As paredes têm 3–4 mm, por isso, com 4 perímetros
(bico de 0,4 mm), a peça fica quase toda em perímetros: o enchimento de 40 %
quase não entra e o peso fica em **cerca de 2,2 kg de PETG** (igual a 100 %).
Perfil sugerido: camada de 0,2 mm, 4 perímetros, 40 % de enchimento
gyroid, sem suportes. Os cantos traseiros imprimem a 45°, com brim; os
frontais e os clips imprimem de pé.

**Folga:** `c = 0.3` mm por face, para PETG. Imprime primeiro um `clip.stl` e
testa-o numa sobra de tábua. Se ficar apertado, sobe `c`; se ficar solto, desce-o.
O pinho "de 18" mede muitas vezes 17,5–18,5 mm.

## Parafusos dos conectores

Cada conector tem furos escareados nas paredes exteriores, um por tábua.
Usa parafusos de madeira de cabeça escareada **3,5 × 16 mm**: atravessam
3–4 mm de plástico e entram 12–13 mm na tábua de 18 mm, sem furar do outro lado.

| Peça | Furos |
|---|---|
| `canto` | base (pelo pé), lateral, costas |
| `canto_frente` | base (pelo pé), lateral |
| `duplo` | 2 × base, 2 × costas (a parede do meio fica entre duas laterais e não leva furo) |
| `duplo_frente` | 2 × base, 2 × lateral (por dentro do cubo, pela parede interior) |
| `clip` | base/tampo, costas |

Para 3 × 3 são no máximo 192 parafusos. O peso passa de madeira para madeira,
por isso os parafusos só travam as tábuas: basta aparafusar os cantos das pontas
e os `clip`, e deixar os restantes furos como opção.

No `duplo_frente` a parede de fora fica entre duas laterais, por isso cada lateral
aparafusa-se por dentro do cubo, pela parede interior (engrossada para 4 mm). O furo
fica 18 mm acima da base (ou abaixo do tampo): uma chave curta ou de ponta angular ajuda.

Os furos dos pés e das placas de cima ficam tapados quando se empilham os cubos:
aparafusa-os **antes** de pousar o cubo seguinte.

## Capas dos parafusos

Os furos das paredes (laterais e costas, 4 mm de plástico) têm um caixilho de
Ø 8 × 1,2 mm por cima do escareado: a cabeça fica rebaixada e a `capa` entra
à pressão e fica à face. Por baixo da cabeça ficam 1,2 mm de plástico.

- Imprime a capa com a face à vista na mesa (o STL já vem assim): fica lisa.
- O aperto regula-se com `cap_c` (0,05 mm por omissão). Testa primeiro 2–3 capas;
  se ficarem soltas, uma gota de cola resolve. Para desaparafusar, levanta-se com
  a ponta de um x-ato.
- Para 3 × 3 são 102 capas: 48 nas laterais à vista e o resto nas costas.
- Os furos dos pés e das placas de cima (3 mm de plástico) não têm caixilho:
  ficam tapados pelos cubos de cima ou por baixo da estante.

## Montagem

1. Pousa os conectores de baixo, encaixa a base e aparafusa-a pelos pés.
2. Encaixa as laterais e as costas em cima da base e aparafusa-as pelas paredes.
   Põe as capas no fim, depois de tudo apertado.
3. Encaixa os conectores de cima, pousa o tampo e aparafusa-o pelas placas de cima.
4. Os cubos de cima assentam diretamente nos de baixo.
5. Para travar a estrutura, aparafusa madeira a madeira, sem passar pelo plástico:
   - 2 parafusos 4 × 40 da base de cada cubo de cima para o tampo do cubo de baixo;
   - 2 parafusos 4 × 40 entre laterais de cubos vizinhos (18 + 8 + 18 mm: o de 45 furava do outro lado).
6. Fixa a estante à parede no nível de cima.
