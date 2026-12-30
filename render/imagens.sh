#!/usr/bin/env bash
# Imagens do configurador (web/img/): a estante em degraus nas quatro versões, de frente e
# em grande plano, no estúdio do render.py. Precisa de openscad, blender e python3 com Pillow.
#   render/imagens.sh            SAMPLES=24 render/imagens.sh   (prova rápida)
#   render/imagens.sh barrotes   (só essa versão)
#   DETALHE=0 render/imagens.sh  (sem refazer os grandes planos)
set -euo pipefail
cd "$(dirname "$0")/.."
B="${BLENDER:-blender}"; S="${SAMPLES:-80}"
# A mesma composição que a disposição "Em degraus" (IMAGENS, em web/composicao.js)
COMP=(-D 'linhas=[[440,[800,400,400,800]],[400,[800,800]],[360,[800]]]' -D largura_total=2400 -D altura_total=1200 -D pes=true -D pes_h=30 -D parede=false)
mkdir -p web/img
[ $# -gt 0 ] || set -- tabuas corridas cilindros barrotes
for e in "$@"; do
  o=(-D "estilo=\"$e\"" "${COMP[@]}")
  openscad -o "render/tabuas_img_$e.echo" "${o[@]}" -D 'part="tabuas"' estante.scad 2>/dev/null
  openscad --backend manifold --export-format binstl -o "render/conectores_img_$e.stl" "${o[@]}" -D 'part="conectores"' estante.scad 2>/dev/null
  r=("$B" -b -P render/render.py -- --cena estudio --dados "img_$e" --samples "$S")
  # --sobe deixa espaço por baixo dos pés para a escolha da versão, na página
  g=("${r[@]}" --sobe -0.0435 --res "${RES:-2560x1440}" --out "$PWD/render/prova_$e.png")
  # Nas caixas, os espaços entre módulos deixam ver o fundo (ver render.py)
  if [ "$e" = tabuas ]; then "${g[@]}" --passe fundo | grep 'RENDER OK'; g+=(--passe espacos); fi
  "${g[@]}" | grep 'RENDER OK'
  [ "${DETALHE:-1}" = 0 ] || "${r[@]}" --view detalhe --res 1120x1400 --out "$PWD/render/prova_${e}_detalhe.png" | grep 'RENDER OK'
done
python3 - "$@" <<'P'
import os, sys
from PIL import Image, ImageOps
for e in sys.argv[1:]:
    # De frente, o x do modelo cresce para a esquerda; a página desenha-o para a direita.
    # A estante é igual nos dois sentidos, por isso basta espelhar a imagem.
    f = ImageOps.mirror(Image.open(f"render/prova_{e}.png").convert("RGB"))
    for l in (2560, 1280):
        f.resize((l, l * 9 // 16), Image.LANCZOS).save(f"web/img/{e}-{l}.jpg", quality=84, optimize=True, progressive=True)
    if os.environ.get("DETALHE") == "0": continue
    d = Image.open(f"render/prova_{e}_detalhe.png").convert("RGB")
    d.resize((1040, 1300), Image.LANCZOS).save(f"web/img/{e}-detalhe.jpg", quality=84, optimize=True, progressive=True)
P
