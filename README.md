![STANT](web/logo-horizontal.svg)

**Português** | [English](README.en.md)

# STANT: estante modular com conectores impressos

*Shelving Toolkit: Adjust, Nest, Tighten* (kit de estantes: ajusta, encaixa, aperta)

Um projeto de **Pedro Candeias**. Configurador online: https://pedrocandeias.github.io/estante-modular/

Estante em módulos (cubos ou paralelepípedos, em tábua do material que quiseres, de
qualquer espessura a partir de 12 mm), com cantos impressos em 3D. A composição é livre: cada linha pode ter outra
altura e módulos de larguras diferentes.

A estante por omissão tem 2800 × 300 × 2200 mm, em pinho de 18 mm e **sem fundo**:
cinco linhas (480, 400, 520, 400 e 400 mm de altura) com 22 módulos de 400 e 800 mm de
largura, misturando cubos e paralelepípedos. Nenhuma prateleira passa dos 792 mm,
abaixo dos ~810 mm em que o pinho de 18 começa a vergar com livros, e as arestas
estão sempre por cima de arestas, para o peso descer em linha até ao chão: ver [Peso](#peso).

![render](render/estante.png)
![detalhe](render/estante_detalhe.png)

Há quatro versões, à escolha no configurador ou com `estilo` no `estante.scad`:

| `estilo` | O quê |
|---|---|
| `"tabuas"` (por omissão) | caixas: laterais em tábua, com ou sem fundo. É a versão descrita nas secções seguintes |
| `"corridas"` | prateleiras corridas: uma tábua comprida passa por vários módulos, com divisórias em tábua: ver [Versão com prateleiras corridas](#versão-com-prateleiras-corridas) |
| `"cilindros"` | prateleiras sobre cilindros de madeira, à frente e atrás: ver [Versão com cilindros](#versão-com-cilindros) |
| `"barrotes"` | o mesmo, com barrotes de secção retangular: ver [Versão com barrotes](#versão-com-barrotes) |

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
| `stl/*.stl` | peças das caixas prontas a imprimir, já orientadas (sem suportes) |
| `stl/corridas/*.stl`, `stl/cilindros/*.stl`, `stl/barrotes/*.stl` | peças das versões com prateleiras corridas, com cilindros e com barrotes |
| `build.sh` | regenera os STL e a lista de corte; `./build.sh render` faz também os renders |
| `render/render.py` | cena Blender/Cycles (pinho, tijoleira, rodapé de nogueira) |
| `render/imagens.sh` | imagens da página (`web/img/`): a estante em degraus nas quatro versões, em estúdio |
| `web/guia.html`, `web/guia.js`, `web/desenho.js` | guia de montagem ilustrado, desenhado a partir do próprio modelo |
| `web/` | configurador online (GitHub Pages) |
| `teste/` | teste do `estante.scad` com o OpenSCAD em WebAssembly do configurador |

As medidas mudam-se no topo do `estante.scad`:

| Parâmetro | O quê |
|---|---|
| `estilo` | `"tabuas"`, `"corridas"`, `"cilindros"` ou `"barrotes"` |
| `tabua_max` | com prateleiras corridas: o comprimento máximo de uma prateleira, antes de se partir em duas |
| `canto_ang` | ângulo entre as paredes, com uma segunda estante em canto (60 a 150; 0 = sem canto) |
| `cil_d`, `cil_g` | com cilindros: diâmetro do cilindro e profundidade do copo |
| `bar_x`, `bar_y`, `bar_g` | com barrotes: largura (vista de frente), fundo e profundidade do encaixe |
| `t` | espessura das tábuas (12 mm ou mais); os conectores, a lista de corte e o comprimento dos parafusos acompanham |
| `D` | profundidade exterior, igual em todos os módulos |
| `pes`, `pes_h` | pés (`true`/`false`, por omissão sem) e a altura deles; ver [Pés](#pés) |
| `costas` | `true`/`false`: módulos com ou sem fundo (por omissão, sem) |
| `linhas`, `largura_total`, `altura_total` | composição por linhas (ver abaixo) |
| `modulos` | composição livre: lista de `[x, z, largura, altura]` |
| `W`, `H`, `N`, `R` | grelha de N × R módulos iguais, com `-D 'linhas=[]'` |

As tabelas abaixo são para a estante por omissão (2,80 × 2,20 m, sem fundo).
Para outra composição, o `build.sh` (ou `openscad estante.scad`) imprime a lista de corte
agrupada por medida, as quantidades a imprimir, os parafusos e as capas.

### Composição por linhas

Dá-se a largura e a altura totais e, de baixo para cima, a altura de cada linha e as
larguras dos seus módulos. `0` reparte o que sobra; `"cubo"` faz a largura igual à altura
da linha. Exemplo, 2,20 × 2,00 m com uma linha de baixo mais alta e, em cima,
paralelepípedo + cubo + paralelepípedo:

```
openscad -o estante.png -D 'part="montagem"' \
  -D 'linhas=[[450,[0,0,0,0,0]], [0,[0,0,0,0,0]], [0,[0,0,0,0,0]], [440,[0,"cubo",0]]]' \
  -D largura_total=2200 -D altura_total=2000 estante.scad
```

O modelo escolhe sozinho onde vão cantos simples e duplos (dois módulos lado a lado com
a base, ou o topo, ao mesmo nível) e verifica cada módulo de cima:

- um pé alinhado com o conector de baixo assenta na placa dele;
- um pé desalinhado assenta num **calço** (`calco.stl`, 3 mm) aparafusado ao tampo de baixo;
- um pé que caia em cima de um conector de baixo dá erro: as arestas de uma linha têm de
  coincidir com as da linha de baixo ou ficar a pelo menos 47 mm delas. No exemplo acima,
  com a linha de cima repartida automaticamente (516,7 mm), o cubo ficava a 38 mm das
  juntas de baixo; com 440 mm alinha com elas.

Também avisa quando uma prateleira passa de ~45 × t de vão (810 mm em 18 mm): com
livros, verga. Módulos com 700 mm ou mais levam dois `clip` por aresta.

### Sem costas

Com `costas = false` não há `clip`, os cantos traseiros passam a ser mangas fechadas
atrás (imprimem de pé, como os da frente) e o `duplo` traseiro aparafusa as laterais
por dentro do cubo, como o `duplo_frente`. **Sem fundo a estante não tem travamento
diagonal: tem de ser fixa à parede**, de preferência em todos os níveis.

### Pés

Com `pes = true` a estante levanta-se do chão `pes_h` mm (80 por omissão), que se somam à
`altura_total`. O resto da estante não muda.

- **Caixas e prateleiras corridas:** o pé é impresso. `pe_simples` fica sob os cantos das pontas e `pe_duplo` entre dois
  módulos lado a lado, sempre na linha das laterais. É oco e aparafusa-se por dentro, através da
  placa do canto, à base: estes parafusos são mais compridos (3,5 × 20 com pinho de 18 mm) e
  substituem os que o canto já levava ali. Precisa de uma chave de fendas mais comprida do que o pé.
- **Cilindros e barrotes:** o pé é o próprio apoio, que continua até ao chão. No lugar da placa
  `pe` entra mais um copo (ou encaixe) por baixo da prateleira, e a `ponteira` remata o pé.
  Se `pes_h` não chegar para isso (menos de 58 mm com as medidas por omissão), o pé é uma só peça
  impressa, `pe_baixo`, que ocupa o lugar da placa `pe`.

A altura mínima é de 8 mm, em todas as versões.

A simulação de peso conta os pés de madeira, mas não os impressos.
Com pés a estante tomba mais facilmente: é mais uma razão para a fixar à parede.

### Rodapé

Com `rodape = true` a estante encosta à parede por cima do rodapé. Precisa de pés pelo menos 5 mm
mais altos do que ele (`rodape_h`), e os de trás ficam à frente da espessura (`rodape_g`) com 2 mm
de folga. As tábuas e a lista de corte não mudam.

- **Caixas e prateleiras corridas:** `pe_simples_tras` e `pe_duplo_tras` ficam à frente da placa do canto, a 45 mm da
  parede, e aparafusam-se só à base (3,5 × 16 com pinho de 18 mm). Serve para rodapés até 43 mm.
- **Cilindros e barrotes:** avança toda a fila de apoios de trás, para o peso descer a direito. A
  simulação de peso conta com a carga a mais que esses apoios levam.

### Fixação à parede

Com `parede = true` (por omissão) há dois esquadros impressos por nível (`esquadro.stl`), por baixo
da prateleira e perto das pontas: dois parafusos de 3,5 mm na prateleira e um de 5 mm na parede, com
bucha de 8 mm própria para o tipo de parede. `parede_g` é a distância à parede, e o
esquadro cresce para lá chegar. Com `costas = true` ficam do lado de dentro
e o parafuso atravessa o fundo. Se num nível não houver espaço, o modelo avisa.

O esquadro só impede a estante de tombar e de se deformar: não carrega o peso dela. **Não foi
ensaiado.** Com peso a sério ou crianças em casa, usa esquadros de metal (`parede = false`).
Imprime-se de lado, com 6 perímetros.

### Canto

Duas estantes num canto da sala, cada uma na sua parede. Tocam-se pela aresta da frente e o vão em
cunha atrás delas fica aberto. O ângulo entre as paredes é `canto_ang`, de 60° a 150°.

No configurador, liga-se em «Medidas» e escolhe-se a largura da segunda estante; nos «Módulos»,
desenha-se uma de cada vez. As filas (quantas e a altura de cada uma) são as mesmas nas duas; a
largura e os módulos são de cada uma. As listas de corte, de peças e de parafusos somam as duas.

No `estante.scad`, cada estante é uma corrida do modelo. A primeira leva `canto_ang`: o canto fica
na ponta de x maior (a da direita, na vista de frente do configurador) e as uniões contam-se nela.
A segunda gera-se com as mesmas filas e `canto_ang = 0`. Para um canto para o outro lado, a
primeira é a estante da esquerda.

A peça `uniao` é gerada para o ângulo e prende uma estante à outra:

- **caixas e prateleiras corridas:** um V com uma aba em cada lateral (ou divisória) da ponta, uma
  por fila, à face da frente e encostado por baixo do conector de cima. Na primeira estante
  aparafusa-se por fora, antes de chegar a segunda. Na segunda aparafusa-se por dentro, através da
  lateral: a peça serve de escantilhão para marcar os dois furos, que se abrem com broca de 4 mm.
- **cilindros e barrotes:** uma ponte por baixo das duas prateleiras, uma por nível, atrás do
  apoio da frente, com dois parafusos por baixo em cada prateleira.

Uma fila que não chegue à ponta do canto, ou que seja baixa demais para a peça, fica sem união.
Como o resto, a união ainda não foi impressa nem montada.

## Peso

O configurador simula o peso: escolhe-se quantos quilos vão em cada metro de prateleira, vê-se
a estante a vergar e lê-se o máximo. Com as medidas por omissão e todas as prateleiras cheias por igual:

| Estante (pinho de 18 mm) | Máximo por metro | Na estante toda |
|---|---|---|
| caixas | 43 kg | 722 kg |
| prateleiras corridas | 38 kg | 648 kg |
| cilindros de 28 mm ou barrotes de 30 × 50 mm | 39 kg | 666 kg |

Uma fila de livros anda pelos 25 kg por metro. **As arestas alinhadas são o que mais conta**: com
módulos desencontrados, colunas inteiras descarregam a meio de um tampo. Uma estante do mesmo tamanho,
com as juntas de cima a meio de tampos de 800 mm, fica-se pelos 4 kg por metro.

A conta (`web/peso.js`) trata cada tábua como uma viga pousada nas pontas, sem ajuda dos conectores,
e segue o peso até ao chão. Usa pinho C18 (EN 338) e coeficientes do Eurocódigo 5 para carga de
longa duração (`kmod` 0,7, `kdef` 0,6, cargas × 1,5). O limite é o primeiro de quatro: flecha final de
vão/300, flexão, esmagamento da madeira sob um topo e encurvadura dos apoios. É uma estimativa, não um
ensaio: não verifica os conectores, a fixação à parede nem o chão.

## Configurador online

**https://pedrocandeias.github.io/estante-modular/**

O configurador vai passo a passo, e podes saltar para qualquer um a qualquer momento:

1. **Tipo**: caixas, prateleiras corridas, cilindros ou barrotes.
2. **Cor** dos conectores.
3. **Madeira e pés**: espessura, fundo, rodapé, apoios e pés. Os ajustes dos conectores estão recolhidos.
4. **Medidas**: largura, altura e profundidade, com a altura já somada à dos pés. Os módulos esticam ou encolhem para caber.
5. **Módulos**: uma fila de cada vez, escolhida na lista ou no desenho. Filas e módulos podem
   duplicar-se e trocar de lugar, e há três disposições prontas. Ao mudar, juntar ou tirar um módulo, o do lado compensa para a estante manter o tamanho (as contas estão
   em `web/ajustes.js`).
6. **Peso**: quanto aguenta.
7. **Construir**: o resumo, quantas tábuas e apoios comprar, o plano de corte, a lista de corte (também em CSV), as peças a imprimir (STL um a um
   ou todos num ZIP), os parafusos e o guia de montagem.

Em qualquer passo, **Guardar a estante** descarrega a configuração completa em JSON, e **Importar
uma estante** continua a partir dela (`web/configuracao.js`). O ZIP das peças também a leva.

O plano de corte (`web/corte.js`) usa as medidas à venda na loja e a espessura da serra. O veio fica
ao comprido e os cortes vão de ponta a ponta. Procura gastar poucas tábuas, mas não garante o mínimo
absoluto. Diz também quantos m² de tábua são, sem desperdício, para quem compra ao m². As medidas seguem no endereço, no ficheiro guardado e no guia. As medidas de exemplo e os limites
de corte da loja são só indicativos, a partir do que a Leroy Merlin publica: o projecto não tem
ligação a nenhuma loja.

**Quanto custa** (`web/custos.js`) soma os preços que a pessoa escreve: tábuas (à unidade ou ao m²), apoios, filamento e,
se quiser, cada corte nas tábuas. O peso do filamento é o volume dos STL vezes 1,27 g/cm³, ou seja, com as
peças maciças: é um máximo, sem contar com desperdícios. Os preços seguem no endereço e no ficheiro
guardado, e a conta vai no LEIA-ME do ZIP.

**Partilhar** abre uma ligação que leva a estante toda, para copiar ou enviar por WhatsApp, email,
Telegram, Facebook, LinkedIn, X ou o menu do próprio aparelho (`web/partilhar.js`). São ligações
simples: nenhuma rede é contactada antes de se carregar num botão.

Cada opção tem um **?** com um desenho e uma explicação. Os textos dos parâmetros estão em
`web/parametros.json` (`ajuda`) e os desenhos em `web/ajudas.js`.

A vista de frente desenha-se logo em JavaScript enquanto se edita e assinala os pés
que cairiam em cima de um conector de baixo; quem decide é o modelo: os módulos vêm
dos `echo("MODULO")` e, se a composição falhar um `assert`, a página mostra a
mensagem e pinta os módulos citados. Os STL das peças não dependem da composição
(só de `t`, `D`, `c`, `costas`, `furos`...), por isso mudar a composição não obriga
a gerá-los de novo.

O configurador corre o próprio `estante.scad` no browser, com o OpenSCAD compilado
para WebAssembly ([openscad-wasm](https://www.npmjs.com/package/openscad-wasm) 0.0.4,
OpenSCAD 2025.07.18, backend manifold), num Web Worker. Não há uma segunda cópia do
modelo em JavaScript:

- os valores por omissão vêm da exportação de parâmetros do OpenSCAD (`-o x.param`);
- a lista de corte vem dos `echo("CORTE", [qtd, nome, comprimento, largura])`, e a de
  impressão, os parafusos, as capas e os avisos dos outros `echo` do modelo;
- as tábuas da pré-visualização vêm dos `echo("TABUA", ...)` de `part="tabuas"` e os
  conectores do STL de `part="conectores"`;
- as peças a imprimir são as chaves do echo `IMPRESSÃO: nome=qtd ...`.

Uma peça nova entra no configurador só por aparecer nesse echo (com o mesmo nome
que se usa em `part`). Para lhe dar uma descrição, acrescenta-a a `web/pecas.json`;
aí também se declaram as peças sem quantidade nesse echo (`capa`, `capas`, que tiram
a quantidade da linha `CAPAS:` e só se geram com `capas = true`). Os rótulos e
limites dos campos estão em `web/parametros.json`; um parâmetro novo no `.scad`
aparece sozinho em "Ajustes dos conectores". Se uma combinação de medidas falhar
um `assert` do modelo (por exemplo tábuas demasiado grossas para o braço `A`),
a página mostra a mensagem do assert.

A página está em português e em inglês. Abre na língua do browser (inglês, se não for português) ou
na última escolhida; `?lang=pt` e `?lang=en` no endereço forçam uma delas, e a estante desenhada mantém-se
ao trocar. As duas línguas estão lado a lado: `data-en` no `index.html`, `T("português", "inglês")` no
JavaScript e os campos `_en` nos dois JSON. O `estante.scad` continua só em português e o que ele escreve
traduz-se em `web/modelo-en.js`: um `echo` ou `assert` novo precisa lá de uma regra, e `teste/idioma.mjs`
falha se faltar. Ao mudar este README, muda também o `README.en.md`.

A cada push para `main`, o workflow `.github/workflows/pages.yml` testa o
`estante.scad` com o mesmo wasm, copia-o para o site e publica a pasta `web/`.

Para correr localmente, a partir da raiz do repositório:

```sh
python3 -m http.server 8000
# abre http://localhost:8000/web/
```

(Localmente a página lê o `estante.scad` da raiz; precisa de internet para o
OpenSCAD, o three.js e o fflate, que vêm do jsDelivr com versões fixas.)

Teste em node, o mesmo que corre antes de publicar:

```sh
cd teste && npm install && npm test
```

## Lista de corte (estante por omissão, pinho de 18 mm)

Comprimento no sentido do veio × largura. As laterais têm o veio na vertical.

| Qtd | Peça | Medida (mm) |
|---|---|---|
| 26 | base e tampo | 792 × 296 |
| 18 | base e tampo | 392 × 296 |
| 10 | lateral | 432 × 296 |
| 8 | lateral | 472 × 296 |
| 26 | lateral | 352 × 296 |

São 88 tábuas, 13,3 m² sem contar com o desperdício.

## Lista de impressão (estante por omissão)

| Qtd | STL |
|---|---|
| 10 | `canto.stl` |
| 10 | `canto_espelho.stl` |
| 10 | `canto_frente.stl` |
| 10 | `canto_frente_espelho.stl` |
| 34 | `duplo.stl` (entre dois módulos lado a lado, atrás) |
| 34 | `duplo_frente.stl` (entre dois módulos lado a lado, à frente) |
| 216 | `capa.stl` (ou `capas.stl`, placa de 24): tampas dos parafusos das paredes |
| 10 | `esquadro.stl` (fixação à parede) |

Como todos os pés assentam noutro conector, não há `calco`; noutra composição pode haver. Sem fundo não há `clip`. Com `costas = true` aparece o `clip.stl` (a meio da aresta de
trás da base e do tampo) e os cantos traseiros passam a agarrar também as costas.

**Material: PETG.** As paredes têm 3–4 mm, por isso, com 4 perímetros
(bico de 0,4 mm), a peça fica quase toda em perímetros: o enchimento de 40 %
quase não entra e o peso fica em **cerca de 4,2 kg de PETG** para a estante por omissão
(igual a 100 %).
Perfil sugerido: camada de 0,2 mm, 4 perímetros, 40 % de enchimento
gyroid, sem suportes. Sem fundo, todos os cantos imprimem de pé; com fundo,
os traseiros imprimem a 45°, com brim, e os clips de pé.

**Folga:** `c = 0.3` mm por face, para PETG. Imprime primeiro um `canto_frente.stl` e
testa-o numa sobra de tábua. Se ficar apertado, sobe `c`; se ficar solto, desce-o.
O pinho "de 18" mede muitas vezes 17,5–18,5 mm.

## Parafusos dos conectores

Cada conector tem furos escareados, um por tábua (dois na lateral dos cantos simples).
Usa parafusos de madeira de cabeça escareada **3,5 × 16 mm**: atravessam
3–4 mm de plástico e entram 12–13 mm na tábua de 18 mm, sem furar do outro lado.
Com outra espessura, o `build.sh` indica o comprimento (por exemplo 3,5 × 13 para 15 mm
e 3,5 × 20 para 22 mm).

| Peça | Furos |
|---|---|
| `canto` | base (pelo pé), lateral por fora **ou** por dentro, costas |
| `canto_frente` | base (pelo pé), lateral por fora **ou** por dentro |
| `duplo` | 2 × base, 2 × lateral (por dentro), 2 × costas |
| `duplo_frente` | 2 × base, 2 × lateral (por dentro) |
| `clip` | base/tampo, costas |
| `calco` | 1 × para o tampo de baixo |

Para a estante por omissão são no máximo 352 parafusos. O peso passa de madeira para madeira,
por isso os parafusos só travam as tábuas: basta aparafusar os cantos das pontas
(e os `clip`, com fundo) e deixar os restantes furos como opção.

Nos duplos a parede de fora fica entre duas laterais, por isso cada lateral
aparafusa-se por dentro do módulo, pela parede interior (engrossada para 4 mm). Os cantos
simples têm os dois furos: o de fora quando a lateral está à vista, o de dentro quando há
um módulo encostado (por exemplo, ao lado de um módulo mais alto). O furo de dentro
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
- Para a estante por omissão são no máximo 216 capas: tapam também os furos de lateral
  que não se usam.
- Os furos dos pés e das placas de cima (3 mm de plástico) não têm caixilho:
  ficam tapados pelos cubos de cima ou por baixo da estante.

## Montagem

O configurador faz um **guia ilustrado** da estante que desenhaste, para imprimir ou guardar em PDF
(botão "Guia de montagem ilustrado"). O mesmo por palavras:

1. Encaixa os conectores de baixo, de lado, nas pontas das bases, e aparafusa-os pela placa. É mais fácil com a fila virada ao contrário.
2. Encaixa as laterais e as costas em cima da base e aparafusa-as pelas paredes.
   Põe as capas no fim, depois de tudo apertado.
3. Monta a fila de cima da mesma maneira (tampos e conectores, já aparafusados) e baixa-a sobre as laterais.
4. Os cubos de cima assentam diretamente nos de baixo. Onde um pé não coincide com
   um conector de baixo, aparafusa primeiro um `calco` ao tampo de baixo.
5. Para travar a estrutura, aparafusa madeira a madeira, sem passar pelo plástico:
   - 2 parafusos 4 × 40 da base de cada cubo de cima para o tampo do cubo de baixo;
   - 2 parafusos 4 × 40 entre laterais de cubos vizinhos (18 + 8 + 18 mm: o de 45 furava do outro lado).
6. Fixa a estante à parede. Sem fundo, isto é obrigatório e deve ser feito em todos os
   níveis: é a parede que impede a estante de se deformar para os lados.

## Versão com prateleiras corridas

![render](render/corridas.png)
![detalhe](render/corridas_detalhe.png)

O conceito dos conectores das caixas, sem as caixas: em cada nível há **uma só prateleira, comprida**,
que passa por cima de várias divisórias, e cada divisória é uma só tábua entre duas prateleiras.
Nenhuma tábua fica a dobrar, como o tampo e a base ou as duas laterais de duas caixas vizinhas.

O princípio é o mesmo: divisória → placa de 3 mm → prateleira → placa de 3 mm → divisória, com o
plástico só à compressão. O conector é um grampo que entra pela **aresta** da prateleira, por trás
ou pela frente, e a abraça por cima e por baixo, com uma manga para cada divisória. Por isso, nesta
versão os conectores fecham também à frente, e as tábuas têm menos 8 mm de fundo do que a estante.

A estante por omissão tem as mesmas medidas (2800 × 300 × 2200 mm):

| Qtd | Peça | Medida (mm) |
|---|---|---|
| 6 | prateleira | 1995,5 × 292 |
| 6 | prateleira | 795,5 × 292 |
| 6 | divisória | 444 × 292 |
| 11 | divisória | 376 × 292 |
| 5 | divisória | 496 × 292 |
| 5 | divisória | 364 × 292 |

São 39 tábuas e 8,1 m² (as caixas levam 88 tábuas e 13,3 m²) e cerca de 2,9 kg de PETG.

**Comprimento das prateleiras.** Uma prateleira só se parte quando passa de `tabua_max` (2400 mm por
omissão: muda-o para o comprimento da tábua que consegues comprar e transportar). Parte-se sempre
por cima de uma divisória, e de um nível para o outro as juntas trocam de lado, para não ficarem
todas na mesma coluna. Com 2800 mm de largura são duas tábuas por nível; até 2400 mm é uma só.

| Qtd | STL | O quê |
|---|---|---|
| 4 | `ponta.stl` | ponta da prateleira de baixo ou do topo, com uma divisória |
| 4 | `ponta_espelho.stl` | o mesmo, espelhado |
| 8 | `lado.stl` | ponta de uma prateleira do meio, com uma divisória por cima e outra por baixo |
| 8 | `lado_espelho.stl` | o mesmo, espelhado |
| 16 | `te.stl` | a meio da prateleira, com uma divisória só de um lado; serve à frente e atrás |
| 26 | `cruz.stl` | a meio da prateleira, com uma divisória por cima e outra por baixo; serve à frente e atrás |
| 216 | `capa.stl` (ou `capas.stl`) | tampas dos parafusos das mangas |
| 10 | `esquadro.stl` | fixação à parede |

Imprimem todos de pé, com a parede de fora na mesa, sem suportes. Onde a prateleira se parte usa-se
a mesma peça (`te` ou `cruz`): fica a meio da junta e aparafusa-se às duas tábuas.

São no máximo 216 parafusos de 3,5 × 16 mm. Cada conector aparafusa-se à prateleira **por baixo**:
pela placa do pé nas peças de baixo (`ponta`, `te`), pelas abas ao lado da manga nas do meio (`lado`,
`cruz`). No topo, as mesmas `ponta` e `te` ficam viradas ao contrário e o parafuso entra por cima.
Cada manga tem dois furos para a divisória, com caixilho para a capa, e usa-se um: por fora nas
pontas da estante, por dentro nas do meio.

Os pés (`pes = true`) são os das caixas, `pe_simples` sob as pontas e `pe_duplo` sob os tês, e com
rodapé os de trás recuam da mesma maneira.

### Composição

A composição por linhas e o editor são os mesmos (a lista livre `modulos` não é suportada). As
regras de alinhamento:

- uma divisória deve ficar **por cima de outra divisória**: as arestas podem desaparecer ao subir;
- uma divisória a meio de uma prateleira é aceite com um aviso: descarrega o peso de cima a meio
  do vão e a tábua verga;
- uma divisória a menos de 65 mm de uma de baixo, sem estar alinhada com ela, dá erro: os dois
  conectores chocavam na mesma aresta;
- um módulo mais largo do que `tabua_max` dá erro: a prateleira não tinha onde se partir.

Quando uma linha acaba por cima de uma divisória do meio, a divisória da ponta fica no eixo da de
baixo, e a prateleira de cima avança 13 mm (meia tábua mais a parede do conector) para a cobrir.

### Montagem

1. Empurra os conectores para a aresta de cada prateleira, por trás e pela frente, e aparafusa-os
   por baixo. É mais fácil com a prateleira virada ao contrário. Na prateleira do chão, aparafusa
   também os pés.
2. Pousa a prateleira de baixo no sítio e encaixa as divisórias nas mangas, por cima.
3. Baixa a prateleira seguinte, já com os conectores, sobre as divisórias. São precisas duas pessoas.
4. Aperta um parafuso em cada manga, em baixo e em cima, e repete até ao topo.
5. Põe as capas e **fixa a estante à parede em todos os níveis**: sem fundo, é a parede que a
   impede de se deformar para os lados.

A simulação de peso trata cada vão como uma viga solta, sem contar com a ajuda de a prateleira
continuar para o módulo do lado: fica do lado seguro.

## Versão com cilindros

![render](render/cilindros.png)
![detalhe](render/cilindros_detalhe.png)

Em vez de laterais, cada linha tem cilindros de madeira à frente e atrás, cortados por
nível. Em cada nível há **uma só tábua** (nas caixas são duas, tampo e base), partida
por cima dos cilindros. O princípio é o mesmo: o peso desce de cilindro para tábua e de
tábua para cilindro, com 3 mm de plástico comprimido pelo meio. Com 30 kg de livros por
metro, o cilindro mais carregado da estante por omissão leva cerca de 60 kg: 1 MPa no
topo de um cilindro de 28 mm. É mais do que nas caixas, mas pouco para o PETG.

A estante por omissão tem as mesmas medidas (2800 × 300 × 2200 mm):

| Qtd | Peça | Medida (mm) |
|---|---|---|
| 15 | prateleira | 799 × 300 |
| 12 | prateleira | 399 × 300 |
| 22 | cilindro Ø28 | 376 |
| 12 | cilindro Ø28 | 444 |
| 10 | cilindro Ø28 | 496 |
| 10 | cilindro Ø28 | 367 |

São 5 m² de tábua (as caixas levam 13,3), 22,2 m de cilindro e cerca de 3 kg de PETG.
Os cilindros da primeira e da última linha têm comprimentos diferentes dos do meio
para a altura total dar certa: não os troques.

| Qtd | STL | O quê |
|---|---|---|
| 108 | `flange.stl` | copo do cilindro; a mesma peça serve por cima e por baixo da tábua |
| 12 | `pe.stl` | placa de 3 mm sob a prateleira de baixo, a assentar no chão |

São 588 parafusos de 3,5 × 16 mm: quatro por flange e por pé, um por copo. Aqui os
parafusos são precisos: é a flange que une as duas tábuas em cada junta.

**Antes de imprimir tudo**, mede o cilindro com um paquímetro e acerta `cil_d`; imprime
uma flange e experimenta. A folga é a mesma `c` das caixas (0,3 mm no raio).

### Composição

A composição por linhas e o editor são os mesmos (a lista livre `modulos` não é
suportada), mas os cilindros pedem mais cuidado com o alinhamento:

- um cilindro deve ficar **por cima de outro cilindro**. As arestas podem desaparecer ao
  subir, mas convém não aparecerem arestas novas;
- um cilindro a meio de uma prateleira é aceite com um aviso: descarrega o peso de cima
  a meio do vão e a tábua verga;
- um cilindro ao lado de uma junta (a menos de meia flange, 28 mm), ou fora da
  prateleira de baixo, dá erro.

Nas pontas da estante os cilindros ficam recuados meia flange, à face da tábua. Quando uma linha
acaba por cima de uma junta, o cilindro da ponta fica no eixo do de baixo e é a prateleira que
avança meia flange (28 mm) para o apanhar.

### Montagem

1. Aparafusa os pés e as flanges às tábuas, com furos-guia de 2,5 mm. Nas pontas, a
   flange fica à face da tábua; nas juntas, os entalhes a meio de cada lado acertam com
   a junta.
2. **Roda as flanges de cima 90° em relação às de baixo**, senão os parafusos dos dois
   lados chocam dentro da tábua. Regra prática: por baixo da tábua, vira para o meio da
   prateleira o furo lateral mais afastado da placa; por cima, o mais próximo. No `pe`, o
   lado em que os furos estão mais afastados fica ao comprido da tábua.
3. Monta de baixo para cima: pés e flanges na primeira prateleira, cilindros nos copos,
   prateleira seguinte. O cilindro tem de assentar no fundo do copo.
4. Aperta um parafuso por copo, no furo virado para dentro. O outro furo é opcional.
5. **Fixa a estante à parede em todos os níveis.** É obrigatório: os copos não chegam para
   impedir a estante de se deformar para os lados.

Os lados ficam abertos: na ponta de uma prateleira, os livros precisam de um cerra-livros.

## Versão com barrotes

![render](render/barrotes.png)
![detalhe](render/barrotes_detalhe.png)

A mesma estante da versão com cilindros, com barrotes de 30 × 50 mm em vez de
cilindros: 30 mm vistos de frente, 50 mm de fundo. As duas medidas são livres
(`bar_x`, `bar_y`) e um barrote quadrado também serve. A composição, as regras de
alinhamento e as prateleiras são as da [versão com cilindros](#versão-com-cilindros).

O topo do barrote tem mais do dobro da área de um cilindro de 28 mm: com a mesma carga
de 60 kg, a pressão desce de 1 MPa para 0,4 MPa.

| Qtd | Peça | Medida (mm) |
|---|---|---|
| 15 | prateleira | 799 × 300 |
| 12 | prateleira | 399 × 300 |
| 22 | barrote 30 × 50 | 376 |
| 12 | barrote 30 × 50 | 444 |
| 10 | barrote 30 × 50 | 496 |
| 10 | barrote 30 × 50 | 367 |

São 5 m² de tábua, 22,2 m de barrote e cerca de 4,9 kg de PETG.

| Qtd | STL | O quê |
|---|---|---|
| 108 | `encaixe.stl` | encaixe do barrote; a mesma peça serve por cima e por baixo da tábua |
| 12 | `pe.stl` | placa de 3 mm sob a prateleira de baixo (não é igual à dos cilindros) |

São 588 parafusos de 3,5 × 16 mm: quatro por placa e um por encaixe.

**Antes de imprimir tudo**, mede o barrote nos dois sentidos e acerta `bar_x` e `bar_y`:
a medida real costuma ser menor que a da etiqueta. Imprime um encaixe e experimenta.

A montagem é a dos cilindros, com uma diferença: **as peças não rodam 90°**. Põe sempre
o furo lateral virado para o meio da prateleira, por cima e por baixo da tábua. Os furos
da placa estão desencontrados e os parafusos dos dois lados não chocam. Os entalhes à
frente e atrás acertam com a junta entre as tábuas. Fixar à parede continua a ser
obrigatório, em todos os níveis.

## Licença

© 2026 Pedro Candeias. Todo o projeto (modelo, STL, configurador, imagens e textos) está
sob a licença [Creative Commons Atribuição 4.0 Internacional (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.pt): podes
usar, adaptar e partilhar, também para fins comerciais, desde que indiques o autor,
ponhas a ligação para a licença e digas se fizeste alterações. Texto completo em
[LICENSE](LICENSE).

Atribuição sugerida: «STANT, estante modular de Pedro Candeias, CC BY 4.0,
https://github.com/pedrocandeias/estante-modular».
