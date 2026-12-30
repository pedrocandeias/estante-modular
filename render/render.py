"""Render realista da estante (Blender + Cycles).

Uso:
  blender -b -P render/render.py -- [--samples 128] [--res 1600x1000] [--out render/estante.png]

Lê render/tabuas.echo e render/conectores.stl, gerados pelo estante.scad (ver
build.sh); --dados X (corridas, cilindros, barrotes) lê tabuas_X.echo e conectores_X.stl.
--cena estudio troca a sala por um fundo contínuo verde-água, com poucos objetos: são as
imagens do configurador (web/img/, ver render/imagens.sh).
"""
import bpy, bmesh, math, random, re, sys, ast
from pathlib import Path
from mathutils import Vector

HERE = Path(__file__).resolve().parent
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
opt = {"--samples": "128", "--res": "1600x1000", "--out": str(HERE / "estante.png"), "--cam": "46", "--view": "geral", "--dados": "", "--cena": "sala", "--ocupa": "0.78", "--sobe": "-0.012", "--passe": ""}
for k, v in zip(args[::2], args[1::2]):
    opt[k] = v
SUF = f"_{opt['--dados']}" if opt["--dados"] else ""
S = 0.001  # mm -> m
random.seed(7)
ESTUDIO = opt["--cena"] == "estudio"

# ---------------------------------------------------------------- cena limpa
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- materiais
def lin(c):
    """sRGB -> linear (as cores abaixo estão em sRGB, como num seletor de cor)."""
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)

def node_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt, nt.nodes["Principled BSDF"] if "Principled BSDF" in nt.nodes else None

def mat_wood(name, axis, c0=(0.80, 0.62, 0.38), c1=(0.94, 0.87, 0.71), rough=0.5, lines=7.0):
    """Madeira procedural (por omissão pinho nórdico claro).
    O veio são isolinhas de um ruído alongado ao longo de 'axis' (linhas de
    lenho tardio finas e ondulantes), mais estrias finas."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; Lk = nt.links
    bsdf = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    off = (random.random() * 10, random.random() * 10, random.random() * 10)
    def stretch(k):  # mapeamento alongado ao longo do veio
        mp = N.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = {"x": (1, k, k), "y": (k, 1, k), "z": (k, k, 1)}[axis]
        mp.inputs["Location"].default_value = off
        Lk.new(tc.outputs["Object"], mp.inputs["Vector"])
        return mp
    # isolinhas -> veio
    grain = N.new("ShaderNodeTexNoise"); grain.inputs["Scale"].default_value = 1.6
    grain.inputs["Detail"].default_value = 2.5; grain.inputs["Distortion"].default_value = 0.3
    Lk.new(stretch(9).outputs["Vector"], grain.inputs["Vector"])
    mul = N.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = lines
    frac = N.new("ShaderNodeMath"); frac.operation = "FRACT"
    Lk.new(grain.outputs["Fac"], mul.inputs[0]); Lk.new(mul.outputs[0], frac.inputs[0])
    ramp = N.new("ShaderNodeValToRGB"); cr = ramp.color_ramp
    cr.elements[0].position = 0.0; cr.elements[0].color = (*lin(c0), 1)
    cr.elements[1].position = 1.0; cr.elements[1].color = (*lin(c0), 1)
    for pos in (0.10, 0.82):
        el = cr.elements.new(pos); el.color = (*lin(c1), 1)
    Lk.new(frac.outputs[0], ramp.inputs["Fac"])
    # estrias finas por cima
    streak = N.new("ShaderNodeTexNoise"); streak.inputs["Scale"].default_value = 5.0
    streak.inputs["Detail"].default_value = 6
    Lk.new(stretch(70).outputs["Vector"], streak.inputs["Vector"])
    ov = N.new("ShaderNodeMix"); ov.data_type = "RGBA"; ov.blend_type = "OVERLAY"
    ov.inputs[0].default_value = 0.18
    Lk.new(ramp.outputs["Color"], ov.inputs[6]); Lk.new(streak.outputs["Color"], ov.inputs[7])
    Lk.new(ov.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Coat Weight"].default_value = 0.12   # verniz mate
    bsdf.inputs["Coat Roughness"].default_value = 0.35
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.01
    Lk.new(streak.outputs["Fac"], bump.inputs["Height"])
    Lk.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m

def mat_simple(name, rgb, rough=0.5, spec=0.5, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(rgb), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Coat Weight"].default_value = coat
    return m

def mat_pla(name, rgb):
    """PLA mate com linhas de camada subtis."""
    m = mat_simple(name, rgb, rough=0.42, spec=0.5)
    nt = m.node_tree; N = nt.nodes
    b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    wave = N.new("ShaderNodeTexWave"); wave.wave_type = "BANDS"; wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 800.0  # ~0.2 mm por camada (coords em m)
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.05
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Subsurface Weight"].default_value = 0.05
    return m

def mat_floor(tile=0.30):
    """Tijoleira quadrada cor de tijolo, junta clara."""
    m = bpy.data.materials.new("tijoleira"); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; Lk = nt.links
    b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    brick = N.new("ShaderNodeTexBrick")
    brick.offset = 0.0; brick.squash = 1.0           # grelha quadrada, sem desfasamento
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Brick Width"].default_value = tile
    brick.inputs["Row Height"].default_value = tile
    brick.inputs["Mortar Size"].default_value = 0.003
    brick.inputs["Mortar Smooth"].default_value = 0.2
    brick.inputs["Bias"].default_value = 0.0
    brick.inputs["Color1"].default_value = (*lin((0.50, 0.21, 0.12)), 1)
    brick.inputs["Color2"].default_value = (*lin((0.42, 0.17, 0.10)), 1)
    brick.inputs["Mortar"].default_value = (*lin((0.55, 0.50, 0.44)), 1)
    noise = N.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 9
    noise.inputs["Detail"].default_value = 10
    mixc = N.new("ShaderNodeMix"); mixc.data_type = "RGBA"; mixc.blend_type = "MULTIPLY"
    mixc.inputs[0].default_value = 0.25
    Lk.new(tc.outputs["Object"], brick.inputs["Vector"])
    Lk.new(tc.outputs["Object"], noise.inputs["Vector"])
    Lk.new(brick.outputs["Color"], mixc.inputs[6])
    Lk.new(noise.outputs["Color"], mixc.inputs[7])
    Lk.new(mixc.outputs[2], b.inputs["Base Color"])
    # junta rebaixada
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.4
    bump.inputs["Distance"].default_value = 0.002
    inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0
    Lk.new(brick.outputs["Fac"], inv.inputs[1])
    Lk.new(inv.outputs[0], bump.inputs["Height"])
    Lk.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.7
    b.inputs["Coat Weight"].default_value = 0.05
    return m

TONS = dict(c0=(0.76, 0.56, 0.33), c1=(0.90, 0.77, 0.56)) if ESTUDIO else {}
M_WOOD = {a: mat_wood(f"madeira_{a}", a, **TONS) for a in "xyz"}
M_PLA = mat_pla("PLA_terracota", (0.93, 0.50, 0.39) if ESTUDIO else (0.62, 0.27, 0.14))
M_WALL = mat_simple("parede", (0.82, 0.81, 0.78), rough=0.9, spec=0.2)

# ---------------------------------------------------------------- utilitários
def box(name, origin_mm, size_mm, mat, bevel=0.0008):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.scale = [s * S for s in size_mm]
    ob.location = [(o + s / 2) * S for o, s in zip(origin_mm, size_mm)]
    me.materials.append(mat)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.select_set(False)
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL"); mod.width = bevel; mod.segments = 2
    for p in me.polygons: p.use_smooth = False
    return ob

# ---------------------------------------------------------------- estante
panels, MODS, DUPLOS, POSTES, CIL, PES = [], [], [], [], None, 0
for line in (HERE / f"tabuas{SUF}.echo").read_text().splitlines():
    m = re.match(r'ECHO: "(TABUA|PES|PARAMS|MODULO|DUPLOS|APOIOS|CILINDRO|BARROTE)", (.*)$', line)
    if not m:
        continue
    v = ast.literal_eval(m.group(2))
    if m.group(1) == "PARAMS":
        D, T, WALL, PL, A_CON = v
    elif m.group(1) == "PES":
        PES = v                             # altura dos pés: o chão fica em z = -PES
    elif m.group(1) == "MODULO":
        MODS.append(v)                      # [x, z, largura, altura]
    elif m.group(1) == "DUPLOS":
        DUPLOS = v                          # [[x, z, sz], ...]
    elif m.group(1) == "APOIOS":
        CIL = v                             # [fundo do apoio, largura da placa, [z das prateleiras], [z das linhas]]
    elif m.group(1) == "BARROTE":
        panels.append(v); POSTES.append([[v[0][k] + v[1][k] / 2 * (k < 2) for k in range(3)], None, v[1][2]])
    elif m.group(1) == "CILINDRO":
        POSTES.append(v)                    # [[x, y, z], diâmetro, comprimento]
    else:
        panels.append(v)
COR = bool(CIL) and not POSTES              # prateleiras corridas: as divisórias são tábuas
for i, (o, sz, ax) in enumerate(panels):
    box(f"tabua_{i}", o, sz, M_WOOD[ax], bevel=0.0006)

for o, d, h in POSTES:
    if d is None: continue      # barrote: já desenhado com as tábuas
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=d / 2 * S, depth=h * S,
                                        location=(o[0] * S, o[1] * S, (o[2] + h / 2) * S))
    ob = bpy.context.active_object
    ob.data.materials.append(M_WOOD["z"])
    for q in ob.data.polygons:
        q.use_smooth = len(q.vertices) == 4

bpy.ops.wm.stl_import(filepath=str(HERE / f"conectores{SUF}.stl"), global_scale=S)
con = bpy.context.selected_objects[0]
con.data.materials.append(M_PLA)
for p in con.data.polygons:
    p.use_smooth = False

X0 = min(mx for mx, mz, mw, mh in MODS)
WIDTH = max(mx + mw for mx, mz, mw, mh in MODS) - X0
HEIGHT = max(mz + mh for mx, mz, mw, mh in MODS)
INNER = WALL + T                # face interior das laterais (x) e face de cima da base (z ~ PL + T)
ZBASE = PL + T                  # face de cima da base, relativa ao módulo
# módulos com o tampo à vista (nada assente por cima)
def descoberto(m):
    mx, mz, mw, mh = m
    return not any(k[1] == mz + mh and k[0] < mx + mw and mx < k[0] + k[2] for k in MODS)
TOPO = sorted([m for m in MODS if descoberto(m)], key=lambda m: m[0])

# ---------------------------------------------------------------- sala
WALL_Y = -25                    # face da parede (mm); a estante fica 10 mm à frente do rodapé
def fundo_continuo():
    """Chão e parede numa só folha curva, como num estúdio de fotografia."""
    R, L = 500, 9000
    y0 = WALL_Y - 20 - R         # a curva só começa atrás da estante
    prof = [(6000, -PES), (y0 + R, -PES)] + [
        (y0 + R - R * math.sin(a), R - R * math.cos(a) - PES) for a in [math.pi / 2 * k / 24 for k in range(1, 25)]] + [(y0, 6000)]
    bm = bmesh.new()
    esq = [bm.verts.new((-L * S, y * S, z * S)) for y, z in prof]
    dir_ = [bm.verts.new((L * S, y * S, z * S)) for y, z in prof]
    for k in range(len(prof) - 1):
        bm.faces.new((esq[k], dir_[k], dir_[k + 1], esq[k + 1]))
    me = bpy.data.meshes.new("fundo"); bm.to_mesh(me); bm.free()
    for q in me.polygons: q.use_smooth = True
    me.materials.append(mat_simple("verde_agua", (0.70, 0.88, 0.83), rough=0.95, spec=0.1))
    bpy.context.collection.objects.link(bpy.data.objects.new("fundo", me))

if ESTUDIO:
    fundo_continuo()
else:
    box("chao", (-3000, -800, -20 - PES), (8000, 5000, 20), mat_floor(), bevel=0)
    box("parede", (-3000, WALL_Y - 30, -PES), (8000, 30, 3000 + PES), M_WALL, bevel=0)
    M_NOGUEIRA = mat_wood("nogueira", "x", c0=(0.13, 0.07, 0.04), c1=(0.30, 0.18, 0.10), rough=0.4, lines=4.0)
    box("rodape", (-3000, WALL_Y, -PES), (8000, 15, 100), M_NOGUEIRA, bevel=0.002)

# ---------------------------------------------------------------- livros e objetos
PALETTE = [(0.55, 0.08, 0.06), (0.08, 0.18, 0.35), (0.85, 0.65, 0.15), (0.12, 0.3, 0.2),
           (0.9, 0.88, 0.82), (0.05, 0.05, 0.06), (0.7, 0.3, 0.1), (0.35, 0.5, 0.65),
           (0.8, 0.2, 0.35), (0.45, 0.42, 0.3), (0.15, 0.45, 0.45)]
if ESTUDIO:
    PALETTE = [(0.93, 0.91, 0.86), (0.93, 0.91, 0.86), (0.10, 0.30, 0.27), (0.30, 0.52, 0.47),
               (0.88, 0.68, 0.32), (0.80, 0.76, 0.68), (0.10, 0.18, 0.17)]
book_mats = [mat_simple(f"livro_{i}", c, rough=random.uniform(0.35, 0.7), coat=0.2)
             for i, c in enumerate(PALETTE)]

def book(x, z, w, h, d, y_front):
    return box("livro", (x, y_front - d, z), (w, d, h), random.choice(book_mats), bevel=0.0012)

def row(x, z, length, yf, hmax):
    """Fila de livros em pé a partir de x, com 'length' mm; devolve o x final."""
    end = x + length
    while True:
        w = random.uniform(16, 42)
        if x + w > end:
            return x
        book(x, z, w, random.uniform(0.62, 0.9) * hmax, random.uniform(140, 180), yf)
        x += w + random.uniform(0.2, 1.2)

def pile(x, z, n, yf, wmax=230):
    for k in range(n):
        hh = random.uniform(22, 38)
        book(x + random.uniform(-5, 5), z, wmax - 10 * k, hh, random.uniform(160, 190), yf)
        z += hh
    return z

def lathe(name, prof, loc, mat):
    bm = bmesh.new()
    vs = [bm.verts.new((r * S, 0, z * S)) for r, z in prof]
    es = [bm.edges.new((vs[k], vs[k + 1])) for k in range(len(vs) - 1)]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=96, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    ob.location = [v * S for v in loc]
    me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    ob.modifiers.new("sub", "SUBSURF").levels = 2
    return ob

M_CERAM = mat_simple("ceramica", (0.55, 0.5, 0.42), rough=0.6, coat=0.4)
M_CERAM2 = mat_simple("ceramica_azul", (0.20, 0.32, 0.42), rough=0.5, coat=0.5)
VASE = [(0, 0), (38, 0), (52, 30), (62, 80), (58, 130), (40, 175), (26, 200), (24, 215),
        (30, 232), (27, 234), (20, 220), (0, 220)]
BOWL = [(0, 0), (35, 0), (60, 25), (72, 55), (68, 57), (55, 30), (0, 8)]

yf = D - 15                     # lombadas 15 mm recuadas da frente
def interior(m):
    """(x0, x1, z da prateleira, altura livre) do que se pode ocupar num módulo."""
    mx, mz, mw, mh = m
    if CIL:                 # entre apoios: a prateleira do nível, livros fora das flanges
        k = CIL[3].index(mz)
        zf = CIL[2][k] + T
        return mx + CIL[1] + 4, mx + mw - CIL[1] - 4, zf, CIL[2][k + 1] - zf
    return mx + INNER + 2, mx + mw - INNER - 2, mz + ZBASE, mh - 2 * (2 * PL + T)

ZTOPO = lambda m: m[1] + m[3] - (0 if CIL and not COR else PL)   # com cilindros o topo é a própria tábua

if ESTUDIO:                 # poucos objetos, para se ver a estante
    M_BRANCO = mat_simple("ceramica_branca", (0.92, 0.90, 0.85), rough=0.55, coat=0.2)
    M_VERDE = mat_simple("ceramica_verde", (0.12, 0.33, 0.30), rough=0.4, coat=0.4)
    ARRANJO = ["livros", "", "taca", "livros_dir", "pilha", "livros", "taca"]
    for n, m in enumerate(sorted(MODS, key=lambda m: (m[1], m[0]))):
        x0, x1, zf, livre = interior(m)
        hmax, que = min(250, livre - 40), ARRANJO[n % len(ARRANJO)]
        if que == "livros": row(x0, zf, (x1 - x0) * 0.42, yf, hmax)
        elif que == "livros_dir":
            fim = row(x1 - (x1 - x0) * 0.40, zf, (x1 - x0) * 0.40, yf, hmax)
        elif que == "pilha": pile(x1 - 260, zf, 3, yf, wmax=230)
        elif que == "taca": lathe("taca", BOWL, ((x0 + x1) / 2, D * 0.55, zf), M_VERDE if n < 4 else M_BRANCO)
    lathe("jarra", VASE, (TOPO[0][0] + 0.68 * TOPO[0][2], D * 0.5, ZTOPO(TOPO[0])), M_BRANCO)
else:
    for n, (mx, mz, mw, mh) in enumerate(sorted(MODS, key=lambda m: (m[1], m[0]))):
            clear_h = mh - 2 * (2 * PL + T)  # altura livre dentro do módulo
            x0 = mx + INNER + 2
            x1 = mx + mw - INNER - 2
            span = x1 - x0
            zf = mz + ZBASE         # face de cima da base deste módulo
            if CIL:                 # entre cilindros: a prateleira do nível, livros fora das flanges
                k = CIL[3].index(mz)
                zf = CIL[2][k] + T
                clear_h = CIL[2][k + 1] - zf
                x0, x1 = mx + CIL[1] + 4, mx + mw - CIL[1] - 4
                span = x1 - x0
            hmax = min(245, clear_h - 25)
            style = (n + n // 3) % 4
            if style == 0:      # fila à esquerda
                row(x0, zf, span * random.uniform(0.55, 0.8), yf, hmax)
            elif style == 1:    # fila à direita + pilha deitada à esquerda
                pile(x0 + 4, zf, random.randint(3, 5), yf, wmax=min(230, span * 0.5))
                row(x1 - span * 0.45, zf, span * 0.45, yf, hmax)
            elif style == 2:    # fila curta + taça
                end = row(x0, zf, span * 0.45, yf, hmax)
                lathe("taca", BOWL, ((end + x1) / 2 + 10, D * 0.55, zf), M_CERAM2)
            else:               # fila longa
                row(x0, zf, span * 0.92, yf, hmax)

    # no tampo: jarra e pilha de livros, assentes na face de cima do tampo.
    # Os conectores sobressaem do tampo, por isso os objetos ficam no meio
    # de um cubo, longe das juntas (zona livre: [i*W + A, (i+1)*W - A]).
    m = TOPO[0]
    lathe("jarra", VASE, (m[0] + 0.5 * m[2], D * 0.5, ZTOPO(m)), M_CERAM)
    if len(TOPO) > 1:
        m = TOPO[1]
        wp = min(225, m[2] - 2 * A_CON - 20)
        pile(m[0] + m[2] / 2 - wp / 2, ZTOPO(m), 3, D - 20, wmax=wp)

# ---------------------------------------------------------------- luz
world = bpy.data.worlds.new("mundo"); scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.75, 0.82, 0.95, 1); bg.inputs["Strength"].default_value = 0.2

cx, cz = (X0 + WIDTH / 2) * S, HEIGHT * S / 2
# janela à esquerda: área grande + sol
bpy.ops.object.light_add(type="AREA", location=(-1.6, 1.8, cz * 2 + 0.6))
win = bpy.context.active_object; win.data.size = 1.6; win.data.size_y = 1.6
win.data.shape = "RECTANGLE"; win.data.energy = 420; win.data.color = (1.0, 0.95, 0.88)
win.rotation_euler = (Vector((cx, 0.15, cz)) - win.location).to_track_quat("-Z", "Y").to_euler()

bpy.ops.object.light_add(type="SUN", location=(0, 0, 3))
sun = bpy.context.active_object; sun.data.energy = 1.3; sun.data.angle = math.radians(3)
sun.data.color = (1.0, 0.93, 0.82)
sun.rotation_euler = (math.radians(55), 0, math.radians(-125))

# luz de enchimento suave pela frente
bpy.ops.object.light_add(type="AREA", location=(cx + 0.6, 3.2, cz + 1.2))
fill_l = bpy.context.active_object; fill_l.data.size = 3; fill_l.data.energy = 110
fill_l.rotation_euler = (Vector((cx, 0.15, cz)) - fill_l.location).to_track_quat("-Z", "Y").to_euler()

if ESTUDIO:                 # uma caixa de luz grande à esquerda e enchimento suave
    alto = HEIGHT * S
    bg.inputs["Color"].default_value = (0.93, 0.97, 1.0, 1); bg.inputs["Strength"].default_value = 0.55
    sun.data.energy = 0.0
    win.location = (cx - 2.6, 3.0, alto + 1.9); win.data.size = 2.2; win.data.size_y = 2.2
    win.data.energy = 230; win.data.color = (1.0, 0.97, 0.93)
    win.rotation_euler = (Vector((cx, 0.15, alto * 0.45)) - win.location).to_track_quat("-Z", "Y").to_euler()
    fill_l.data.energy = 35

# ---------------------------------------------------------------- câmara
bpy.ops.object.camera_add()
cam = bpy.context.active_object; scene.camera = cam
if opt["--view"] == "detalhe":
    # grande plano do conector duplo da frente mais alto (ou de um canto, se não houver)
    if COR:             # uma divisória do meio, onde a prateleira passa a direito, no penúltimo nível
        q = max((p for p in panels if p[2] == "z" and X0 + 100 < p[0][0] < X0 + WIDTH - 100), key=lambda p: (p[0][2], -p[0][0]))
        dx, dz = q[0][0] + T / 2, q[0][2] - T / 2 + 25
    elif CIL:           # nó da frente entre duas prateleiras, no penúltimo nível
        q = max((q for q in POSTES if q[0][1] > D / 2 and X0 + 100 < q[0][0] < X0 + WIDTH - 100), key=lambda q: (q[0][2], -q[0][0]))
        dx, dz = q[0][0], q[0][2] - T / 2 + 25
    elif DUPLOS:
        dx, dz, _ = max(DUPLOS, key=lambda q: (q[1], -q[0]))
    else:
        dx, dz = TOPO[0][0], TOPO[0][1] + TOPO[0][3]
    tgt = Vector((dx * S, D * S - 0.02, dz * S - 0.02))
    cam.location = tgt + Vector((-0.16, 0.30, 0.17))
    cam.data.lens = 60
    look, fstop = tgt, 2.8
else:
    h = HEIGHT * S
    cam.location = (cx - 0.75, 1.0 + 1.75 * max(h, WIDTH * S), h * 0.6)
    cam.data.lens = float(opt["--cam"])
    look = Vector((cx, 0.15, h * 0.5))
    tgt, fstop = Vector((cx, D * S, h * 0.5)), 8
if ESTUDIO and opt["--view"] == "geral":
    # de frente e ao nível da estante, com objetiva longa; o deslocamento põe-na em baixo na imagem
    dist, rx_, ry_ = 7.0, *map(int, opt["--res"].split("x"))
    look = Vector((cx, D * S, HEIGHT * S * 0.62)); cam.location = look + Vector((0, dist, 0.35))
    larg = WIDTH * S / float(opt["--ocupa"])          # largura do que a imagem mostra, em metros
    cam.data.sensor_width = 36; cam.data.sensor_fit = "HORIZONTAL"; cam.data.lens = 36 * dist / larg
    cam.data.shift_y = float(opt["--sobe"])
    tgt, fstop = look, 11
cam.rotation_euler = (look - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = (tgt - cam.location).length
cam.data.dof.aperture_fstop = fstop

# ---------------------------------------------------------------- render
rx, ry = map(int, opt["--res"].split("x"))
r = scene.render
r.engine = "CYCLES"; r.resolution_x = rx; r.resolution_y = ry
scene.cycles.samples = int(opt["--samples"])
scene.cycles.use_denoising = True
scene.cycles.device = "CPU"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
r.filepath = opt["--out"]
r.image_settings.file_format = "PNG"

# ---------------------------------------------------------------- espaços entre módulos
# As caixas ficam a uns milímetros umas das outras, mas com 300 mm de fundo a vista bate no
# interior escuro e o espaço parece uma risca preta. No estúdio vê-se o fundo através dele:
# um primeiro passe grava só o fundo (com a sombra da estante) e, no segundo, essa imagem tapa
# cada espaço: --passe fundo, depois --passe espacos.
def espacos():
    """[(x0, x1, z0, z1)] entre tábuas paralelas a menos de 12 mm."""
    r = []
    for o, s, ax in panels:
        for q, u, bx in panels:
            if ax != bx: continue
            e, c = (2, 0) if ax == "x" else (0, 2)      # eixo do espaço e eixo do comprimento
            f = q[e] - o[e] - s[e]
            c0, c1 = max(o[c], q[c]), min(o[c] + s[c], q[c] + u[c])
            if 0 < f < 12 and c1 - c0 > 1:
                v = {e: (o[e] + s[e], q[e]), c: (c0 - 4.5, c1 + 4.5)}   # até ao espaço vizinho, atrás do conector
                r.append((*v[0], *v[2]))
    return r

FUNDO = HERE / f"fundo{SUF}.png"
if opt["--passe"] == "fundo":           # só o fundo: o resto faz sombra, mas não se vê
    for ob in scene.objects:
        if ob.type == "MESH" and ob.name != "fundo": ob.visible_camera = False
    scene.view_settings.view_transform = "Raw"; scene.view_settings.look = "None"
    r.image_settings.color_depth = "16"; r.filepath = str(FUNDO)
elif opt["--passe"] == "espacos":
    m = bpy.data.materials.new("espaco"); m.use_nodes = True
    N, Lk = m.node_tree.nodes, m.node_tree.links
    N.clear()
    tc, im, em, out = (N.new(f"ShaderNode{t}") for t in ("TexCoord", "TexImage", "Emission", "OutputMaterial"))
    im.image = bpy.data.images.load(str(FUNDO)); im.image.colorspace_settings.name = "Non-Color"
    Lk.new(tc.outputs["Window"], im.inputs["Vector"]); Lk.new(im.outputs["Color"], em.inputs["Color"])
    Lk.new(em.outputs["Emission"], out.inputs["Surface"])
    for x0, x1, z0, z1 in espacos():
        ob = box("espaco", (x0, D - 2, z0), (x1 - x0, 0.5, z1 - z0), m, bevel=0)
        # só a câmara o vê: não faz sombra nem dá luz
        ob.visible_shadow = ob.visible_diffuse = ob.visible_glossy = ob.visible_transmission = False

bpy.ops.render.render(write_still=True)
print("RENDER OK ->", opt["--out"])
