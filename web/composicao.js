// Editor da composição (linhas de módulos) e vista de frente em SVG.
// A vista desenha-se logo, em JS; o OpenSCAD corre depois para as listas e o 3D.
import { resolverLinhas, verificarApoio, desenhoPrumos, desenhoPes, peDeMadeira } from "./modelo.js";
import { mudarMedida, juntarModulo, tirarModulo, juntarLinha, tirarLinha, duplicarLinha, duplicarModulo, podeDuplicar, trocar } from "./ajustes.js";
import { botaoAjuda } from "./ajudas.js";
import { LOCAL, T } from "./idioma.js";

const NS = "http://www.w3.org/2000/svg";
const fmt = (n) => Number(n).toLocaleString(LOCAL, { useGrouping: "min2", maximumFractionDigits: 1 });
const el = (tag, attrs = {}, ...filhos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== false && v !== undefined) e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...filhos);
  return e;
};
const svg = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

// Valor de uma medida: 0 = automática, "cubo" (igual à altura), ou mm
function controloMedida({ valor, permiteCubo, resolvido, rotulo, aoMudar }) {
  const modo = valor === "cubo" ? "cubo" : valor === 0 ? "auto" : "mm";
  const sel = el("select", { "aria-label": `${rotulo}: ${T("modo", "mode")}` },
    el("option", { value: "mm" }, T("Medida certa", "Exact size")),
    el("option", { value: "auto" }, T("Automática", "Automatic")),
    ...(permiteCubo ? [el("option", { value: "cubo" }, T("Igual à altura", "Same as height"))] : []));
  sel.value = modo;
  const num = el("input", { type: "number", inputmode: "decimal", min: 1, step: 1, "aria-label": `${rotulo} ${T("em", "in")} mm`, disabled: modo !== "mm" });
  if (modo === "mm") num.value = valor; else num.placeholder = Number.isFinite(resolvido) ? fmt(resolvido) : "";
  sel.addEventListener("change", () => aoMudar(sel.value === "auto" ? 0 : sel.value === "cubo" ? "cubo" : Math.max(1, Math.round(resolvido || 400))));
  num.addEventListener("change", () => {
    const v = Number(num.value);
    if (Number.isFinite(v) && v > 0) aoMudar(v); else num.value = valor;
  });
  return el("span", { class: "medida" }, sel, el("span", { class: "entrada" }, num, el("span", { class: "unidade" }, "mm")));
}

const icone = (d) => {
  const s = svg("svg", { viewBox: "0 0 16 16", width: 16, height: 16, "aria-hidden": "true", class: "icone" });
  s.append(svg("path", { d }));
  return s;
};
const SETA = "M4 6l4 4 4-4", ESQUERDA = "M13 8H3M7 4L3 8l4 4", DIREITA = "M3 8h10M9 4l4 4-4 4", DUPLICAR = "M6 6h7v7H6zM3 10V3h7", TIRAR = "M4 4l8 8M12 4l-8 8";

export class EditorComposicao {
  constructor({ editor, vista, aoMudar }) {
    this.elEditor = editor;
    this.elVista = vista;
    this.aoMudar = aoMudar;
    this.comp = { largura_total: 1200, altura_total: 1200, linhas: [] };
    this.aberta = 0;   // a linha que se está a editar, também assinalada no desenho; -1 é nenhuma
    this.apoio = { A: 45, w: 4, costas: true };
    this.destaques = { erro: [], aviso: [] };   // módulos [x,z,l,a] assinalados pelo modelo
  }

  definir(comp, manter = false) {
    this.comp = structuredClone(comp);
    if (!manter) this.aberta = this.comp.linhas.length - 1;
    this.render();
  }
  abrir(j) { this.aberta = j; this.render(); }
  obter() { return structuredClone(this.comp); }
  definirApoio(k) { this.apoio = k; this.desenhar(); }
  definirDestaques(d) { this.destaques = { erro: d.erro || [], aviso: d.aviso || [] }; this.desenhar(); }

  // foco: o rótulo do botão que fica com o foco, quando o que se carregou mudou de sítio
  mudou(foco) { this.destaques = { erro: [], aviso: [] }; this.render(foco); this.aoMudar(this.obter()); }

  resolver() {
    const { linhas, largura_total, altura_total } = this.comp;
    return resolverLinhas(linhas, largura_total, altura_total);
  }

  // ---------------- Editor ----------------
  render(novoFoco) {
    const { linhas, largura_total, altura_total } = this.comp;
    const { mods, alturas } = this.resolver();
    this.aberta = Math.min(this.aberta, linhas.length - 1);
    const foco = this.elEditor.contains(document.activeElement) && (novoFoco || document.activeElement.getAttribute("aria-label"));
    const lista = el("ol", { class: "linhas", reversed: true });
    // de cima para baixo, como se vê a estante; só uma linha aberta de cada vez
    for (let j = linhas.length - 1; j >= 0; j--) {
      const linha = linhas[j], n = linha[1].length, aberta = j === this.aberta;
      const modsLinha = mods.filter((m) => m.linha === j);
      const resto = largura_total - modsLinha.reduce((a, m) => a + m.l, 0);
      const nome = T(`Linha ${j + 1}`, `Row ${j + 1}`) + (j === 0 ? T(" (chão)", " (floor)") : j === linhas.length - 1 ? T(" (topo)", " (top)") : "");
      const nota = Math.abs(resto) <= 0.5 ? "" : resto < 0
        ? el("p", { class: "nota-linha erro-txt" }, T(`Passa ${fmt(-resto)} mm da largura total.`, `${fmt(-resto)} mm over the total width.`))
        : el("p", { class: "nota-linha" }, T(`Fica ${fmt(resto)} mm mais curta que a largura total.`, `${fmt(resto)} mm short of the total width.`));
      const topo = el("button", {
        type: "button", class: "linha-topo", "aria-expanded": String(aberta), "aria-label": `${nome}: ${n} ${n === 1 ? T("módulo", "module") : T("módulos", "modules")}, ${fmt(alturas[j])} mm`,
        onclick: () => this.abrir(aberta ? -1 : j),
      }, icone(SETA), el("strong", {}, nome), el("span", {}, `${n} ${n === 1 ? T("módulo", "module") : T("módulos", "modules")}, ${fmt(alturas[j])} mm`));
      if (!aberta) { lista.append(el("li", { class: "linha-ed" }, topo, nota)); continue; }
      const botao = (d, rotulo, disabled, onclick) => el("button", { type: "button", class: "mini", title: rotulo, "aria-label": rotulo, disabled, onclick }, icone(d));
      const rotMover = (i, s) => (s < 0 ? T(`Mover o módulo ${i + 1} para a esquerda`, `Move module ${i + 1} left`) : T(`Mover o módulo ${i + 1} para a direita`, `Move module ${i + 1} right`));
      const rotLinha = (j, s) => (s > 0 ? T(`Subir a linha ${j + 1}`, `Move row ${j + 1} up`) : T(`Descer a linha ${j + 1}`, `Move row ${j + 1} down`));
      const moverLinha = (s) => () => { this.comp.linhas = trocar(linhas, j, j + s); this.aberta = j + s; this.mudou(rotLinha(j + s, s)); };
      const campo = (texto, controlo, acao = "") => el("div", { class: "medida-ed" }, el("span", { class: "medida-nome" }, texto), controlo, acao);
      lista.append(el("li", { class: "linha-ed aberta" }, topo,
        campo(T("Altura", "Height"), controloMedida({
          valor: linha[0], permiteCubo: false, resolvido: alturas[j], rotulo: T(`Linha ${j + 1}, altura`, `Row ${j + 1}, height`),
          aoMudar: (nv) => { mudarMedida(linhas.map((l) => l[0]), j, nv, altura_total).forEach((a, i) => { linhas[i][0] = a; }); this.mudou(); },
        }), botaoAjuda("altura_linha")),
        el("div", { class: "rotulo medida-titulo" }, el("span", {}, T("Largura dos módulos, da esquerda para a direita", "Module widths, from left to right")), botaoAjuda("medida")),
        ...linha[1].map((v, i) => campo(`${i + 1}`, controloMedida({
          valor: v, permiteCubo: true, resolvido: modsLinha[i]?.l, rotulo: T(`Linha ${j + 1}, módulo ${i + 1}, largura`, `Row ${j + 1}, module ${i + 1}, width`),
          aoMudar: (nv) => { linha[1] = mudarMedida(linha[1], i, nv, largura_total, true); this.mudou(); },
        }), el("div", { class: "modulo-acoes" },
          botao(ESQUERDA, rotMover(i, -1), i === 0, () => { linha[1] = trocar(linha[1], i, i - 1); this.mudou(rotMover(i - 1, -1)); }),
          botao(DIREITA, rotMover(i, 1), i === n - 1, () => { linha[1] = trocar(linha[1], i, i + 1); this.mudou(rotMover(i + 1, 1)); }),
          botao(DUPLICAR, T(`Duplicar o módulo ${i + 1}`, `Duplicate module ${i + 1}`), !podeDuplicar(linha[1], i, largura_total), () => { linha[1] = duplicarModulo(linha[1], i, largura_total); this.mudou(); }),
          botao(TIRAR, T(`Remover o módulo ${i + 1}`, `Remove module ${i + 1}`), n <= 1, () => { linha[1] = tirarModulo(linha[1], i); this.mudou(); })))),
        nota,
        el("div", { class: "linha-acoes" },
          el("button", {
            type: "button", class: "botao-leve", "aria-label": T(`Acrescentar um módulo à linha ${j + 1}`, `Add a module to row ${j + 1}`),
            onclick: () => { linha[1] = juntarModulo(linha[1], largura_total); this.mudou(); },
          }, T("Juntar módulo", "Add module")),
          el("button", {
            type: "button", class: "botao-leve", "aria-label": T(`Duplicar a linha ${j + 1}`, `Duplicate row ${j + 1}`),
            onclick: () => { this.comp.linhas = duplicarLinha(linhas, j); this.aberta = j + 1; this.mudou(); },
          }, T("Duplicar linha", "Duplicate row")),
          el("button", { type: "button", class: "botao-leve", "aria-label": rotLinha(j, 1), disabled: j === linhas.length - 1, onclick: moverLinha(1) }, T("Subir", "Move up")),
          el("button", { type: "button", class: "botao-leve", "aria-label": rotLinha(j, -1), disabled: j === 0, onclick: moverLinha(-1) }, T("Descer", "Move down")),
          el("button", {
            type: "button", class: "botao-leve", "aria-label": T(`Remover a linha ${j + 1}`, `Remove row ${j + 1}`),
            disabled: linhas.length <= 1, onclick: () => { this.comp.linhas = tirarLinha(linhas, j); this.mudou(); },
          }, T("Remover linha", "Remove row")))));
    }
    const somaA = alturas.reduce((a, b) => a + b, 0);
    const notaAltura = Math.abs(somaA - altura_total) > 0.5
      ? el("p", { class: somaA > altura_total ? "nota-linha erro-txt" : "nota-linha" },
        T(`As linhas somam ${fmt(somaA)} mm de altura e a estante tem ${fmt(altura_total)} mm.`, `The rows add up to ${fmt(somaA)} mm in height and the shelf is ${fmt(altura_total)} mm.`))
      : "";
    this.elEditor.replaceChildren(
      el("button", {
        type: "button", class: "botao-leve", onclick: () => { this.comp.linhas = juntarLinha(linhas); this.aberta = linhas.length; this.mudou(); },
      }, T("Juntar linha em cima", "Add row on top")),
      lista, notaAltura);
    if (foco) {
      const b = this.elEditor.querySelector(`[aria-label="${CSS.escape(foco)}"]`);
      (b && !b.disabled ? b : this.elEditor.querySelector(".aberta .linha-topo"))?.focus({ preventScroll: true });
    }
    this.desenhar();
  }

  // ---------------- Vista de frente ----------------
  desenhar() {
    const { mods } = this.resolver();
    const v = this.elVista;
    v.replaceChildren();
    if (!mods.length) return;
    const larg = Math.max(...mods.map((m) => m.x + m.l), this.comp.largura_total);
    const alt = Math.max(...mods.map((m) => m.z + m.a), 1);
    const margem = Math.max(larg, alt) * 0.04, pes = desenhoPes(mods, this.apoio), hp = pes.length ? this.apoio.pes_h : 0;
    const s = svg("svg", {
      viewBox: `${-margem} ${-margem} ${larg + 2 * margem} ${alt + hp + 2 * margem}`,
      role: "img", "aria-label": `${T("Vista de frente", "Front view")}: ${mods.length} ${T("módulos", "modules")}, ${fmt(larg)} × ${fmt(alt + hp)} mm`,
    });
    const g = svg("g", { transform: `translate(0 ${alt}) scale(1 -1)` });   // z para cima
    const igual = (m, q) => [m.x, m.z, m.l, m.a].every((x, i) => Math.abs(x - q[i]) < 0.6);
    const traco = Math.max(larg, alt) / 400;
    const prumos = ["cilindros", "barrotes"].includes(this.apoio.estilo);
    for (const m of mods) {
      const erro = this.destaques.erro.some((q) => igual(m, q));
      const aviso = this.destaques.aviso.some((q) => igual(m, q));
      const r = svg("rect", {
        x: m.x, y: m.z, width: Math.max(m.l, 0), height: Math.max(m.a, 0),
        class: `mod${prumos ? " mod-aberto" : ""}${erro ? " mod-erro" : aviso ? " mod-aviso" : ""}${m.linha === this.aberta ? " mod-ativa" : ""}`, "stroke-width": traco * (erro || aviso ? 3 : 1.5),
      });
      r.addEventListener("click", () => this.abrir(m.linha));
      g.append(r);
    }
    for (const r of pes) g.append(svg("rect", { x: r.x, y: r.z, width: r.l, height: r.a, class: peDeMadeira(this.apoio) ? "prumo" : "pe-alto", "stroke-width": traco * 0.7 }));
    if (prumos) {
      const d = desenhoPrumos(mods, this.apoio);
      for (const [lista, classe] of [[d.prumos, "prumo"], [d.prateleiras, "prateleira"]])
        for (const r of lista)
          g.append(svg("rect", { x: r.x, y: r.z, width: Math.max(r.l, 0), height: Math.max(r.a, 0), class: classe, "stroke-width": traco * 0.7 }));
    }
    // pés dos módulos de cima: alinhados, em calço, ou em conflito
    const pe = traco * 7;
    for (const f of verificarApoio(mods, this.apoio))
      g.append(svg("rect", { x: f.x0, y: f.modulo.z - pe / 2, width: f.x1 - f.x0, height: pe, class: `pe pe-${f.estado}` }));
    s.append(g);
    // medidas de cada módulo (texto fora do grupo invertido)
    for (const m of mods) {
      const tam = Math.min(m.l / 6.5, m.a / 4, Math.max(larg, alt) / 32);
      if (tam <= 0) continue;
      const t = svg("text", { x: m.x + m.l / 2, y: alt - (m.z + m.a / 2), "font-size": tam, class: "rot" });
      t.textContent = `${fmt(m.l)} × ${fmt(m.a)}`;
      s.append(t);
    }
    v.append(s);
    const conflitos = verificarApoio(mods, this.apoio).filter((f) => f.estado === "conflito").length;
    this.conflitos = conflitos;
  }
}

// Desenho pequeno de uma composição, só com os contornos dos módulos
export function miniatura({ linhas, largura_total, altura_total }) {
  const s = svg("svg", { viewBox: `-20 -20 ${largura_total + 40} ${altura_total + 40}`, "aria-hidden": "true" });
  for (const m of resolverLinhas(linhas, largura_total, altura_total).mods)
    s.append(svg("rect", { x: m.x, y: altura_total - m.z - m.a, width: m.l, height: m.a }));
  return s;
}

// Composições prontas
export function grelha(N, R, W, H) {
  return { largura_total: N * W, altura_total: R * H, linhas: Array.from({ length: R }, () => [0, Array(N).fill(0)]) };
}
// Larguras certas, para as arestas continuarem alinhadas em qualquer tamanho
export const EXEMPLO = {
  largura_total: 2200, altura_total: 2000,
  linhas: [[500, [440, 440, 440, 440, 440]], [500, [440, 440, 440, 440, 440]], [500, [440, 440, 440, 440, 440]], [500, [880, 440, 880]]],
};
// A estante das imagens da página (ver render/imagens.sh)
export const IMAGENS = {
  largura_total: 2400, altura_total: 1200,
  linhas: [[440, [800, 400, 400, 800]], [400, [800, 800]], [360, [800]]],
};
