![STANT](web/logo-horizontal.svg)

[Português](README.md) | **English**

# STANT: modular shelf with printed connectors

*Shelving Toolkit: Adjust, Nest, Tighten*

A project by **Pedro Candeias**. Online configurator: https://pedrocandeias.github.io/estante-modular/?lang=en

A shelf made of modules (cubes or wider boxes, in boards of any material, 12 mm or thicker) with
3D-printed corners. The layout is free: each row can have its own height and modules of
different widths.

The default shelf measures 2800 × 300 × 2200 mm, in 18 mm pine and **without back panels**:
five rows (480, 400, 520, 400 and 400 mm high) with 22 modules 400 and 800 mm wide. No shelf
is longer than 792 mm, below the ~810 mm at which 18 mm pine starts to sag under books, and
module edges always sit above other edges, so the weight goes straight down to the floor: see
[Weight](#weight).

![render](render/estante.png)
![detail](render/estante_detalhe.png)

There are four versions, chosen in the configurator or with `estilo` in `estante.scad`:

| `estilo` | What it is |
|---|---|
| `"tabuas"` (default) | boxes: sides made of boards, with or without back panels. The sections below describe this version |
| `"corridas"` | long shelves: one long board runs across several modules, with board dividers: see [Long-shelf version](#long-shelf-version) |
| `"cilindros"` | shelves on wooden dowels, front and back: see [Dowel version](#dowel-version) |
| `"barrotes"` | the same, with rectangular battens: see [Batten version](#batten-version) |

The model, its parameters and the part files have Portuguese names. The table under
[Print list](#print-list-default-shelf) says what each part is.

## Principle: wood on wood

The connectors **do not carry weight in bending**. The shelf is a classic box:

- the base rests on the feet of the connectors (3 mm);
- the sides and the back rest **on top of** the base;
- the top rests **on top of** the sides and the back;
- the box above rests **on top of** the top of the box below.

Between two boards there is only a 3 mm plate of plastic, in compression. With 15 kg of
books per box, one corner of the base carries less than 0.3 MPa, about 1% of the compressive
strength of PETG, so creep is not a concern. The plastic only positions and locks the boards.

## Files

| File | What it is |
|---|---|
| `estante.scad` | parametric model (OpenSCAD): connectors, assembly and cut list |
| `stl/*.stl` | parts for the boxes, ready to print and already oriented (no supports) |
| `stl/corridas/*.stl`, `stl/cilindros/*.stl`, `stl/barrotes/*.stl` | parts for the long-shelf, dowel and batten versions |
| `build.sh` | regenerates the STL files and the cut list; `./build.sh render` also makes the renders |
| `render/render.py` | Blender/Cycles scene |
| `render/imagens.sh` | images for the page (`web/img/`): the stepped shelf in the four versions, in a studio set |
| `web/guia.html`, `web/guia.js`, `web/desenho.js` | illustrated assembly guide, drawn from the model itself |
| `web/` | online configurator (GitHub Pages) |
| `teste/` | tests |

Change the measurements at the top of `estante.scad`:

| Parameter | What it is |
|---|---|
| `estilo` | `"tabuas"` (boxes), `"corridas"` (long shelves), `"cilindros"` (dowels) or `"barrotes"` (battens) |
| `tabua_max` | with long shelves: the longest a shelf can be before it is split in two |
| `canto_ang` | angle between the walls, with a second shelf around a corner (60 to 150; 0 = no corner) |
| `cil_d`, `cil_g` | with dowels: dowel diameter and cup depth |
| `bar_x`, `bar_y`, `bar_g` | with battens: width (seen from the front), depth, and socket depth |
| `t` | board thickness (12 mm or more); connectors, cut list and screw length follow |
| `D` | outer depth, the same in every module |
| `pes`, `pes_h` | feet (`true`/`false`, off by default) and their height; see [Feet](#feet) |
| `costas` | `true`/`false`: modules with or without back panels (without, by default) |
| `linhas`, `largura_total`, `altura_total` | layout by rows, total width and total height (see below) |
| `modulos` | free layout: a list of `[x, z, width, height]` |
| `W`, `H`, `N`, `R` | grid of N × R equal modules, with `-D 'linhas=[]'` |

The tables below are for the default shelf (2.80 × 2.20 m, no back panels). For another
layout, `build.sh` (or `openscad estante.scad`) prints the cut list grouped by size, the
quantities to print, the screws and the caps, in Portuguese. The configurator shows the same
lists in English.

### Layout by rows

Give the total width and height and then, from bottom to top, the height of each row and the
widths of its modules. `0` shares out what is left; `"cubo"` (cube) makes the width equal to
the row height. For example, 2.20 × 2.00 m with a taller bottom row and, at the top, a wide
box, a cube and another wide box:

```
openscad -o estante.png -D 'part="montagem"' \
  -D 'linhas=[[450,[0,0,0,0,0]], [0,[0,0,0,0,0]], [0,[0,0,0,0,0]], [440,[0,"cubo",0]]]' \
  -D largura_total=2200 -D altura_total=2000 estante.scad
```

The model decides where single and double corners go (double: two modules side by side with
their base, or top, at the same level) and checks every upper module:

- a foot lined up with the connector below rests on that connector's plate;
- a foot that is not lined up rests on a **shim** (`calco.stl`, 3 mm) screwed to the top below;
- a foot that lands on a connector below is an error: the edges of a row must match those of
  the row below or be at least 47 mm away from them. In the example above, with the top row
  shared out automatically (516.7 mm), the cube would be 38 mm from the joints below; at
  440 mm it lines up with them.

It also warns when a shelf spans more than about 45 × t (810 mm for 18 mm boards), because it
sags under books. Modules 700 mm wide or more take two `clip` parts per edge.

### Without back panels

With `costas = false` there are no `clip` parts, the rear corners become sleeves closed at
the back (they print upright, like the front ones) and the rear `duplo` screws the sides from
inside the box, like `duplo_frente`. **Without back panels the shelf has no diagonal bracing:
it must be fixed to the wall**, preferably at every level.

### Feet

With `pes = true` the shelf is raised `pes_h` mm off the floor (80 by default), added to
`altura_total`. The rest of the shelf stays the same.

- **Boxes and long shelves:** the foot is printed. `pe_simples` goes under the end corners and `pe_duplo` between
  two side-by-side modules, always in line with the sides. It is hollow and screws from inside,
  through the corner plate, into the base: these screws are longer (3.5 × 20 with 18 mm pine) and
  replace the ones the corner already had there. You need a screwdriver longer than the foot.
- **Dowels and battens:** the foot is the support itself, which carries on down to the floor.
  Another cup (or socket) under the shelf takes the place of the `pe` plate, and the `ponteira`
  finishes the foot. If `pes_h` is too low for that (under 58 mm with the default sizes), the foot
  is a single printed part, `pe_baixo`, in place of the `pe` plate.

The minimum height is 8 mm in every version.

The weight simulation counts wooden feet, but not the printed ones.
With feet the shelf tips over more easily: one more reason to fix it to the wall.

### Skirting board

With `rodape = true` the shelf sits against the wall above the skirting board. It needs feet at least
5 mm taller than the board (`rodape_h`), and the back ones stand in front of its thickness
(`rodape_g`) with 2 mm to spare. The boards and the cut list do not change.

- **Boxes and long shelves:** `pe_simples_tras` and `pe_duplo_tras` stand in front of the corner plate, 45 mm from the
  wall, and are screwed to the base only (3.5 × 16 with 18 mm pine). Good for boards up to 43 mm thick.
- **Dowels and battens:** the whole back row of posts moves forward, so the weight still goes straight
  down. The weight simulation allows for the extra load those posts carry.

### Wall fixing

With `parede = true` (the default) there are two printed brackets per level (`esquadro.stl`), under
the shelf and near its ends: two 3.5 mm screws into the shelf and one 5 mm screw into the wall, with
an 8 mm plug suited to your type of wall. `parede_g` is the gap to the wall, and
the bracket grows to reach it. With `costas = true` they sit
inside and the screw goes through the back panel. If a level has no room, the model says so.

The bracket only stops the shelf from tipping and racking: it does not carry its weight. **It has not
been load-tested.** For heavy loads or a home with children, use metal brackets (`parede = false`).
Print it on its side with 6 perimeters.

### Corner

Two shelves in a corner of the room, each on its own wall. They touch along the front edge and the
wedge-shaped gap behind them stays open. The angle between the walls is `canto_ang`, from 60° to 150°.

In the configurator, turn it on under “Measurements” and choose the width of the second shelf; under
“Modules”, draw one shelf at a time. The rows (how many, and the height of each) are the same in
both; the width and the modules belong to each. The cut, print and screw lists add the two together.

In `estante.scad`, each shelf is one run of the model. The first takes `canto_ang`: the corner is at
the end with the larger x (the right-hand end in the configurator's front view) and the joining
pieces are counted there. The second is generated with the same rows and `canto_ang = 0`. For a
corner going the other way, the first shelf is the left-hand one.

The `uniao` part is generated for the angle and holds one shelf to the other:

- **boxes and long shelves:** a V with a flange on each end panel (or divider), one per row, flush
  with the front and right under the connector above. On the first shelf it is screwed from the
  outside, before the second arrives. On the second it is screwed from the inside, through the side
  panel: the piece is its own template for marking the two holes, drilled with a 4 mm bit.
- **dowels and battens:** a plate under both shelf boards, one per level, behind the front post,
  with two screws from below into each board.

A row that does not reach the corner end, or is too low for the piece, gets no joining piece.
Like the rest, the joining piece has not been printed or assembled yet.

## Weight

The configurator simulates weight: choose how many kilos go on each metre of shelf, see the
shelf sag and read the maximum. With the default measurements and every shelf equally full:

| Shelf (18 mm pine) | Maximum per metre | Whole shelf |
|---|---|---|
| boxes | 43 kg | 722 kg |
| long shelves | 38 kg | 648 kg |
| 28 mm dowels or 30 × 50 mm battens | 39 kg | 666 kg |

A row of books weighs around 25 kg per metre. **Lined-up edges matter most**: with staggered
modules, whole columns press on the middle of a board. A shelf of the same size, with upper
joints in the middle of 800 mm boards, holds only 4 kg per metre.

The calculation (`web/peso.js`) treats each board as a beam resting on its ends, with no help
from the connectors, and follows the weight down to the floor. It uses C18 pine (EN 338) and
Eurocode 5 factors for long-term load (`kmod` 0.7, `kdef` 0.6, loads × 1.5). The limit is the
first of four: final deflection of span/300, bending, crushing of the wood under an end, and
buckling of the posts. It is an estimate, not a load test: it does not check the connectors,
the wall fixing or the floor.

## Online configurator

**https://pedrocandeias.github.io/estante-modular/?lang=en**

The configurator goes step by step, and you can jump to any step at any time:

1. **Type**: boxes, long shelves, dowels or battens.
2. **Colour** of the connectors.
3. **Wood and feet**: thickness, back panels, skirting board, posts and feet. Connector settings are tucked away.
4. **Measurements**: width, height and depth, with the feet already added to the height. The modules stretch or shrink to fit.
5. **Modules**: one row at a time, picked from the list or the drawing. Rows and modules
   can be duplicated and moved, and there are three ready-made layouts. When you change, add or
   remove a module, the one next to it makes up the difference so the shelf keeps its size
   (the arithmetic is in `web/ajustes.js`).
6. **Weight**: how much it holds.
7. **Build**: the summary, how many boards and posts to buy, the cutting plan, the cut list (also as CSV), the parts to print (STL files one by one
   or all in a ZIP), the screws and the assembly guide.

At any step, **Save the shelf** downloads the complete configuration as JSON and **Import a shelf**
continues from it (`web/configuracao.js`). The ZIP of parts includes it too.

The cutting plan (`web/corte.js`) uses the sizes sold at your shop and the saw thickness. The grain
runs lengthwise and every cut goes from edge to edge. It aims to use few boards but does not
guarantee the absolute minimum. It also gives the area of board in m², without waste, for shops that sell that way. The sizes travel in the address, the saved file and the guide.
The example sizes and shop cutting limits are only a guide, based on what Leroy Merlin Portugal
publishes: the project has no connection with any shop.

**How much it costs** (`web/custos.js`) adds up the prices you type: boards (each or per m²), posts, filament and,
if you like, each cut on the boards. The filament weight is the volume of the STL files times
1.27 g/cm³, that is, with solid parts: it is a maximum, not counting waste. The prices travel in the
address and the saved file, and the sum goes in the README inside the ZIP.

**Share** opens a link that carries the whole shelf, to copy or send by WhatsApp, email, Telegram,
Facebook, LinkedIn, X or your device's own menu (`web/partilhar.js`). They are plain links: no
network is contacted until you press a button.

Every option has a **?** with a drawing and an explanation. The parameter texts are in
`web/parametros.json` (`ajuda_en`) and the drawings in `web/ajudas.js`.

The page is in Portuguese and English; the shelf you designed stays when you switch.

The configurator runs `estante.scad` itself in the browser, with OpenSCAD compiled to
WebAssembly ([openscad-wasm](https://www.npmjs.com/package/openscad-wasm) 0.0.4), so the
lists and the parts always come from the model. The [Portuguese README](README.md#configurador-online)
explains in more detail how the page and the model talk to each other.

To run it locally, from the root of the repository:

```sh
python3 -m http.server 8000
# open http://localhost:8000/web/?lang=en
```

It needs an internet connection for OpenSCAD, three.js and fflate, which come from jsDelivr.

Tests, the same that run before publishing:

```sh
cd teste && npm install && npm test
```

## Cut list (default shelf, 18 mm pine)

Length along the grain × width. The grain runs vertically on the sides.

| Qty | Part | Size (mm) |
|---|---|---|
| 26 | base and top | 792 × 296 |
| 18 | base and top | 392 × 296 |
| 10 | side | 432 × 296 |
| 8 | side | 472 × 296 |
| 26 | side | 352 × 296 |

That is 88 boards, 13.3 m² not counting waste.

## Print list (default shelf)

| Qty | STL | What it is |
|---|---|---|
| 10 | `canto.stl` | rear corner |
| 10 | `canto_espelho.stl` | rear corner, mirrored |
| 10 | `canto_frente.stl` | front corner |
| 10 | `canto_frente_espelho.stl` | front corner, mirrored |
| 34 | `duplo.stl` | rear corner between two side-by-side modules |
| 34 | `duplo_frente.stl` | front corner between two side-by-side modules |
| 216 | `capa.stl` (or `capas.stl`, a plate of 24) | caps for the wall screws |
| 10 | `esquadro.stl` | wall bracket |

Every foot rests on another connector, so there is no `calco` (shim); other layouts may need
some. Without back panels there is no `clip`. With `costas = true` you also get `clip.stl`
(halfway along the rear edge of the base and top) and the rear corners also grip the back.

**Material: PETG.** The walls are 3–4 mm thick, so with 4 perimeters (0.4 mm nozzle) the part
is almost all perimeters: the 40% infill hardly comes into play and the default shelf takes
**about 4.2 kg of PETG** (the same as at 100%). Suggested profile: 0.2 mm layers, 4
perimeters, 40% gyroid infill, no supports. Without back panels, all corners print upright;
with them, the rear corners print at 45° with a brim, and the clips upright.

**Clearance:** `c = 0.3` mm per face, for PETG. Print one `canto_frente.stl` first and try it
on an offcut. If it is too tight, increase `c`; if it is loose, reduce it. Pine sold as 18 mm
often measures 17.5–18.5 mm.

## Connector screws

Each connector has countersunk holes, one per board (two on the side of single corners). Use
countersunk wood screws, **3.5 × 16 mm**: they go through 3–4 mm of plastic and 12–13 mm into
the 18 mm board, without coming out the other side. For other thicknesses, the configurator
and `build.sh` give the length (for example 3.5 × 13 for 15 mm and 3.5 × 20 for 22 mm).

| Part | Holes |
|---|---|
| `canto` | base (through the foot), side from outside **or** inside, back |
| `canto_frente` | base (through the foot), side from outside **or** inside |
| `duplo` | 2 × base, 2 × side (from inside), 2 × back |
| `duplo_frente` | 2 × base, 2 × side (from inside) |
| `clip` | base/top, back |
| `calco` | 1 × into the top below |

The default shelf takes at most 352 screws. The weight goes from wood to wood, so the screws
only lock the boards: it is enough to screw the corners at the ends (and the `clip` parts,
with back panels) and leave the other holes as an option.

In the doubles the outer wall sits between two sides, so each side is screwed from inside the
module, through the inner wall (thickened to 4 mm). Single corners have both holes: the outer
one for when the side is exposed, the inner one for when another module stands against it (for
example, next to a taller module). The inner hole is 18 mm above the base (or below the top):
a short or right-angle screwdriver helps.

The holes in the feet and in the upper plates are covered when the boxes are stacked: put
those screws in **before** placing the next box.

## Screw caps

The wall holes (sides and back, 4 mm of plastic) have an Ø 8 × 1.2 mm recess above the
countersink: the head sits below the surface and the cap (`capa`) press-fits flush over it.
1.2 mm of plastic remains under the head.

- Print the cap with the visible face on the bed (the STL already comes that way), so it is
  smooth.
- Adjust the fit with `cap_c` (0.05 mm by default). Try 2–3 caps first; if they are loose, a
  drop of glue is enough. To reach the screw, lift the cap with the tip of a craft knife.
- The default shelf takes at most 216 caps, including those that cover unused side holes.
- The holes in the feet and upper plates (3 mm of plastic) have no recess: they are covered by
  the boxes above or hidden under the shelf.

## Assembly

The configurator makes an **illustrated guide** for the shelf you designed, to print or save as PDF
("Illustrated assembly guide" button). The same in words:

1. Push the lower connectors sideways onto the ends of the bases and screw them through the plate. It is easier with the run upside down.
2. Fit the sides and the back on top of the base and screw them through the walls. Leave the
   caps for the end, once everything is tight.
3. Put the upper run together the same way (tops and connectors, already screwed) and lower it onto the sides.
4. The upper boxes rest directly on the lower ones. Where a foot does not match a connector
   below, first screw a `calco` (shim) to the top below.
5. To lock the structure, screw wood to wood, without going through the plastic:
   - two 4 × 40 screws from the base of each upper box into the top of the box below;
   - two 4 × 40 screws between the sides of neighbouring boxes (18 + 8 + 18 mm: a 45 mm screw
     would come out the other side).
6. Fix the shelf to the wall. Without back panels this is mandatory and must be done at every
   level: the wall is what stops the shelf from racking sideways.

## Long-shelf version

![render](render/corridas.png)
![detail](render/corridas_detalhe.png)

The idea behind the box connectors, without the boxes: at each level there is **one long shelf**
running over several dividers, and each divider is a single board between two shelves. No board is
doubled, the way the top and base, or the two sides of neighbouring boxes, are.

The principle is the same: divider → 3 mm plate → shelf → 3 mm plate → divider, with the plastic
in compression only. The connector is a clip that slides onto the **edge** of the shelf, from behind
or from the front, and grips it above and below, with a sleeve for each divider. So in this version
the connectors are closed at the front too, and the boards are 8 mm shallower than the shelf.

The default shelf has the same measurements (2800 × 300 × 2200 mm):

| Qty | Part | Size (mm) |
|---|---|---|
| 6 | shelf | 1995.5 × 292 |
| 6 | shelf | 795.5 × 292 |
| 6 | divider | 444 × 292 |
| 11 | divider | 376 × 292 |
| 5 | divider | 496 × 292 |
| 5 | divider | 364 × 292 |

That is 39 boards and 8.1 m² (the boxes take 88 boards and 13.3 m²) and about 2.9 kg of PETG.

**Shelf length.** A shelf is only split when it is longer than `tabua_max` (2400 mm by default: set
it to the longest board you can buy and carry). It is always split on top of a divider, and the
joints swap sides from one level to the next, so they do not all end up in the same column. At
2800 mm wide that is two boards per level; up to 2400 mm it is just one.

| Qty | STL | What it is |
|---|---|---|
| 4 | `ponta.stl` | end of the bottom or top shelf, with one divider |
| 4 | `ponta_espelho.stl` | the same, mirrored |
| 8 | `lado.stl` | end of a middle shelf, with a divider above and another below |
| 8 | `lado_espelho.stl` | the same, mirrored |
| 16 | `te.stl` | along the shelf, with a divider on one side only; fits front and back |
| 26 | `cruz.stl` | along the shelf, with a divider above and another below; fits front and back |
| 216 | `capa.stl` (or `capas.stl`) | covers for the sleeve screws |
| 10 | `esquadro.stl` | wall fixing |

They all print standing up, outer wall on the bed, with no supports. Where a shelf is split the
same part is used (`te` or `cruz`): it straddles the joint and is screwed to both boards.

At most 216 screws, 3.5 × 16 mm. Each connector is screwed to the shelf **from below**: through the
foot plate on the bottom parts (`ponta`, `te`), through the tabs beside the sleeve on the middle ones
(`lado`, `cruz`). At the top, the same `ponta` and `te` sit upside down and the screw goes in from
above. Each sleeve has two holes for the divider, recessed for a cap, and you use one: from outside
at the ends of the shelf, from inside in the middle.

The feet (`pes = true`) are the ones from the boxes, `pe_simples` under the ends and `pe_duplo`
under the tees, and with a skirting board the back ones are set forward in the same way.

### Layout

The layout by rows and the editor are the same (the free `modulos` list is not supported). The
alignment rules:

- a divider should stand **on top of another divider**: edges may disappear on the way up;
- a divider in the middle of a shelf is accepted with a warning: it puts the weight from above
  mid-span and the board sags;
- a divider less than 65 mm from one below, without being lined up with it, is an error: the two
  connectors would clash on the same edge;
- a module wider than `tabua_max` is an error: the shelf would have nowhere to be split.

When a row ends on top of a middle divider, its end divider sits on the axis of the one below, and
the shelf above runs 13 mm further (half a board plus the connector wall) to cover it.

### Assembly

1. Push the connectors onto the edge of each shelf, from behind and from the front, and screw them
   on from below. It is easier with the shelf upside down. On the bottom shelf, screw the feet on too.
2. Put the bottom shelf in place and drop the dividers into the sleeves from above.
3. Lower the next shelf, connectors already on, onto the dividers. This takes two people.
4. Drive one screw into each sleeve, bottom and top, and repeat up to the top.
5. Fit the caps and **fix the shelf to the wall at every level**: with no back panels, the wall is
   what stops it from racking sideways.

The weight simulation treats each span as a separate beam, ignoring the help of the shelf carrying
on into the next module: that errs on the safe side.

## Dowel version

![render](render/cilindros.png)
![detail](render/cilindros_detalhe.png)

Instead of sides, each row has wooden dowels at the front and back, cut per level. Each level
has **a single board** (the boxes have two, top and base), split above the dowels. The
principle is the same: the weight goes from dowel to board and from board to dowel, with 3 mm
of plastic in compression between them. With 30 kg of books per metre, the most loaded dowel
of the default shelf carries about 60 kg: 1 MPa at the end of a 28 mm dowel. That is more than
in the boxes, but little for PETG.

The default shelf has the same measurements (2800 × 300 × 2200 mm):

| Qty | Part | Size (mm) |
|---|---|---|
| 15 | shelf | 799 × 300 |
| 12 | shelf | 399 × 300 |
| 22 | dowel Ø28 | 376 |
| 12 | dowel Ø28 | 444 |
| 10 | dowel Ø28 | 496 |
| 10 | dowel Ø28 | 367 |

That is 5 m² of board (the boxes take 13.3), 22.2 m of dowel and about 3 kg of PETG. The
dowels of the first and last rows differ in length from the middle ones so that the total
height comes out right: do not mix them up.

| Qty | STL | What it is |
|---|---|---|
| 108 | `flange.stl` | dowel cup; the same part works above and below the board |
| 12 | `pe.stl` | 3 mm plate under the bottom shelf, resting on the floor |

It takes 588 screws, 3.5 × 16 mm: four per flange and per foot, one per cup. Here the screws
are necessary: the flange is what joins the two boards at each joint.

**Before printing everything**, measure the dowel with callipers and set `cil_d`; print one
flange and try it. The clearance is the same `c` as for the boxes (0.3 mm on the radius).

### Dowel layout

The row layout and the editor are the same (the free list `modulos` is not supported), but
dowels need more care with alignment:

- a dowel should stand **above another dowel**. Edges may disappear on the way up, but it is
  best not to add new ones;
- a dowel in the middle of a shelf is accepted with a warning: it puts the weight from above
  at mid-span and the board sags;
- a dowel next to a joint (closer than half a flange, 28 mm), or off the shelf below, is an
  error.

At the ends of the shelf the dowels are set in by half a flange, flush with the board. Where a row
ends above a joint, the end dowel stays in line with the one below and the shelf runs on by half a
flange (28 mm) to reach it.

### Dowel assembly

1. Screw the feet and flanges to the boards, with 2.5 mm pilot holes. At the ends, the flange
   is flush with the board; at the joints, the notches halfway along each side line up with
   the joint.
2. **Turn the upper flanges 90° from the lower ones**, otherwise the screws from both sides
   collide inside the board. Rule of thumb: below the board, turn the side hole that is
   furthest from the plate towards the middle of the shelf; above it, the nearest one. On the
   `pe`, the side whose holes are furthest apart runs along the board.
3. Build from the bottom up: feet and flanges on the first shelf, dowels in the cups, next
   shelf. The dowel must rest on the bottom of the cup.
4. Tighten one screw per cup, in the hole facing inwards. The other hole is optional.
5. **Fix the shelf to the wall at every level.** This is mandatory: the cups are not enough to
   stop the shelf from racking sideways.

The sides are open: at the end of a shelf, books need a bookend.

## Batten version

![render](render/barrotes.png)
![detail](render/barrotes_detalhe.png)

The same shelf as the dowel version, with 30 × 50 mm battens instead of dowels: 30 mm seen
from the front, 50 mm deep. Both measurements are free (`bar_x`, `bar_y`) and a square batten
works too. The layout, the alignment rules and the shelves are those of the
[dowel version](#dowel-version).

The end of the batten has more than twice the area of a 28 mm dowel: with the same 60 kg load,
the pressure drops from 1 MPa to 0.4 MPa.

| Qty | Part | Size (mm) |
|---|---|---|
| 15 | shelf | 799 × 300 |
| 12 | shelf | 399 × 300 |
| 22 | batten 30 × 50 | 376 |
| 12 | batten 30 × 50 | 444 |
| 10 | batten 30 × 50 | 496 |
| 10 | batten 30 × 50 | 367 |

That is 5 m² of board, 22.2 m of batten and about 4.9 kg of PETG.

| Qty | STL | What it is |
|---|---|---|
| 108 | `encaixe.stl` | batten socket; the same part works above and below the board |
| 12 | `pe.stl` | 3 mm plate under the bottom shelf (not the same as the dowel one) |

It takes 588 screws, 3.5 × 16 mm: four per plate and one per socket.

**Before printing everything**, measure the batten both ways and set `bar_x` and `bar_y`: the
real size is often smaller than the label says. Print one socket and try it.

Assembly is the same as for dowels, with one difference: **the parts are not turned 90°**.
Always place the side hole facing the middle of the shelf, above and below the board. The
plate holes are staggered, so the screws from both sides do not collide. The notches at the
front and back line up with the joint between the boards. Fixing to the wall is still
mandatory, at every level.

## Licence

© 2026 Pedro Candeias. The whole project (model, STL files, configurator, images and texts) is
under the [Creative Commons Attribution 4.0 International licence (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.en):
you may use, adapt and share it, commercially too, as long as you credit the author, link to
the licence and say whether you made changes. Full text in [LICENSE](LICENSE).

Suggested attribution: “STANT, modular shelf by Pedro Candeias, CC BY 4.0,
https://github.com/pedrocandeias/estante-modular”.
