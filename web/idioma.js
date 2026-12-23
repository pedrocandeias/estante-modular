// Língua da página: português (a que está escrita no index.html) ou inglês.
// Quem escolhe é o pequeno script no topo do index.html (?lang=, a última escolha, ou a
// língua do browser), que deixa o resultado em <html lang>.
//
// As duas línguas ficam sempre lado a lado:
//   - no HTML, data-en="..." é o conteúdo em inglês e data-en-ATRIBUTO o de um atributo;
//   - no JavaScript, T("português", "inglês");
//   - em parametros.json e pecas.json, os campos terminados em _en;
//   - o que o estante.scad escreve traduz-se em modelo-en.js.
import { traduzir } from "./modelo-en.js";

export const EN = document.documentElement.lang === "en";
export const LOCAL = EN ? "en-GB" : "pt-PT";
export const T = (pt, en) => (EN ? en : pt);
export const doModelo = (texto) => (EN ? traduzir(texto) : texto);

if (EN) {
  for (const e of document.querySelectorAll("*")) {
    for (const { name, value } of [...e.attributes])
      if (name.startsWith("data-en-")) e.setAttribute(name.slice(8), value);
    if (e.dataset.en !== undefined) e.innerHTML = e.dataset.en;
  }
}
document.documentElement.classList.remove("a-traduzir");

for (const a of document.querySelectorAll(".linguas a")) {
  if (a.lang === document.documentElement.lang.slice(0, 2)) a.setAttribute("aria-current", "true");
  // a estante desenhada está no endereço (#...): vai com a pessoa para a outra língua
  a.addEventListener("click", () => { a.href = `?lang=${a.lang}${location.hash}`; });
}
