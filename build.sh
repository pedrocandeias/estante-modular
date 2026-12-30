#!/usr/bin/env bash
# Gera os STL de impressão e, opcionalmente, o render realista.
#   ./build.sh            -> STL em stl/ (caixas) e stl/corridas/, stl/cilindros/, stl/barrotes/
#   ./build.sh render     -> STL + render/estante*.png e render/corridas*.png, render/cilindros*.png, render/barrotes*.png
# Variáveis: BLENDER=/caminho/para/blender  SAMPLES=256
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p stl/corridas stl/cilindros stl/barrotes render
rm -f stl/*.stl stl/corridas/*.stl stl/cilindros/*.stl stl/barrotes/*.stl

# gerar <estilo> <pasta dos stl> <sufixo dos ficheiros do render> <peças...>
gerar() {
  local estilo="$1" pasta="$2" suf="$3" p tmp; shift 3
  local e=(-D "estilo=\"$estilo\"")
  echo "== $estilo"
  for p in "$@"; do
    # peças que esta configuração não usa (por exemplo, clip sem costas) não geram nada
    if openscad --backend manifold -o "$pasta/$p.stl" "${e[@]}" -D "part=\"$p\"" estante.scad 2>/dev/null; then
      echo "$pasta/$p.stl"
    else
      rm -f "$pasta/$p.stl"; echo "$pasta/$p.stl  (não usada nesta configuração)"
    fi
  done
  openscad -o "render/tabuas$suf.echo" "${e[@]}" -D 'part="tabuas"' estante.scad 2>/dev/null
  openscad --backend manifold -o "render/conectores$suf.stl" "${e[@]}" -D 'part="conectores"' estante.scad 2>/dev/null
  tmp=$(mktemp --suffix=.echo); openscad -o "$tmp" "${e[@]}" estante.scad 2>/dev/null
  grep -E 'ECHO: "(  |LISTA|IMPRESS|PARAF|CAPAS|AVISO|Estante)' "$tmp" | sed 's/ECHO: //; s/"//g'; rm -f "$tmp"
}
gerar tabuas stl "" canto canto_espelho canto_frente canto_frente_espelho duplo duplo_frente clip calco pe_simples pe_duplo esquadro capa capas
gerar corridas stl/corridas _corridas ponta ponta_espelho lado lado_espelho te cruz pe_simples pe_duplo esquadro capa capas
gerar cilindros stl/cilindros _cilindros flange pe ponteira esquadro
gerar barrotes stl/barrotes _barrotes encaixe pe ponteira esquadro

if [[ "${1:-}" == "render" ]]; then
  B="${BLENDER:-blender}"; S="${SAMPLES:-256}"
  render() { "$B" -b -P render/render.py -- --samples "$S" "$@" | grep 'RENDER OK'; }
  render --res 2400x1500 --out render/estante.png
  render --view detalhe --res 1800x1125 --out render/estante_detalhe.png
  for v in corridas cilindros barrotes; do
    render --dados "$v" --res 2400x1500 --out "render/$v.png"
    render --dados "$v" --view detalhe --res 1800x1125 --out "render/${v}_detalhe.png"
  done
fi
