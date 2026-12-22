#!/usr/bin/env bash
# Gera os STL de impressão e, opcionalmente, o render realista.
#   ./build.sh            -> STL em stl/
#   ./build.sh render     -> STL + render/estante.png e render/estante_detalhe.png
# Variáveis: BLENDER=/caminho/para/blender  SAMPLES=256
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p stl render
rm -f stl/*.stl
for p in canto canto_espelho canto_frente canto_frente_espelho duplo duplo_frente clip calco capa capas; do
  # peças que esta configuração não usa (por exemplo, clip sem costas) não geram nada
  if openscad --backend manifold -o "stl/$p.stl" -D "part=\"$p\"" estante.scad 2>/dev/null; then
    echo "stl/$p.stl"
  else
    rm -f "stl/$p.stl"; echo "stl/$p.stl  (não usada nesta configuração)"
  fi
done
openscad -o render/tabuas.echo -D 'part="tabuas"' estante.scad 2>/dev/null
openscad --backend manifold -o render/conectores.stl -D 'part="conectores"' estante.scad 2>/dev/null
tmp=$(mktemp --suffix=.echo); openscad -o "$tmp" estante.scad 2>/dev/null
grep -E 'ECHO: "(  |LISTA|IMPRESS|PARAF|CAPAS|Estante)' "$tmp" | sed 's/ECHO: //; s/"//g'; rm -f "$tmp"
if [[ "${1:-}" == "render" ]]; then
  B="${BLENDER:-blender}"; S="${SAMPLES:-256}"
  "$B" -b -P render/render.py -- --samples "$S" --res 2400x1500 --out render/estante.png | grep 'RENDER OK'
  "$B" -b -P render/render.py -- --view detalhe --samples "$S" --res 1800x1125 --out render/estante_detalhe.png | grep 'RENDER OK'
fi
