// Editor da composição (linhas de módulos) e vista de frente em SVG.
// A vista desenha-se logo, em JS; o OpenSCAD corre depois para as listas e o 3D.
import { resolverLinhas, verificarApoio, desenhoPrumos, desenhoPes } from "./modelo.js";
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

// Valor de uma medida: 0 = auto, "cubo", ou mm
function controloMedida({ valor, permiteCubo, resolvido, rotulo, aoMudar }) {
  const modo = valor === "cubo" ? "cubo" : valor === 0 ? "auto" : "mm";
  const sel = el("select", { "aria-label": `${rotulo}: ${T("modo", "mode")}` },
    el("option", { value: "auto" }, "auto"),
    ...(permiteCubo ? [el("option", { value: "cubo" }, T("cubo", "cube"))] : []),
    el("option", { value: "mm" }, "mm"));
  sel.value = modo;
  const num = el("input", {
    type: "number", inputmode: "decimal", min: 1, step: 1, "aria-label": `${rotulo} ${T("em", "in")} mm`,
  });
  const mostrar = () => {
    const m = sel.value;
    num.disabled = m !== "mm";
    num.value = m === "mm" ? (typeof valor === "number" && valor > 0 ? valor : Math.round(resolvido || 0)) : "";
    num.placeholder = Number.isFinite(resolvido) ? fmt(resolvido) : "";
  };
  mostrar();
  sel.addEventListener("change", () => {
    if (sel.value === "auto") aoMudar(0);
    else if (sel.value === "cubo") aoMudar("cubo");
    else { const v = Math.max(1, Math.round(resolvido || 400)); aoMudar(v); }
  });
  num.addEventListener("change", () => {
    const v = Number(num.value);
    if (Number.isFinite(v) && v > 0) aoMudar(v);
  });
  return el("span", { class: "medida" }, sel, num);
}

export class EditorComposicao {
  constructor({ editor, vista, aoMudar }) {
    this.elEditor = editor;
    this.elVista = vista;
    this.aoMudar = aoMudar;
    this.comp = { largura_total: 1200, altura_total: 1200, linhas: [] };
    this.apoio = { A: 45, w: 4, costas: true };
    this.destaques = { erro: [], aviso: [] };   // módulos [x,z,l,a] assinalados pelo modelo
  }

  definir(comp) { this.comp = structuredClone(comp); this.render(); }
  obter() { return structuredClone(this.comp); }
  definirApoio(k) { this.apoio = k; this.desenhar(); }
  definirDestaques(d) { this.destaques = { erro: d.erro || [], aviso: d.aviso || [] }; this.desenhar(); }

  mudou() { this.destaques = { erro: [], aviso: [] }; this.render(); this.aoMudar(this.obter()); }

  resolver() {
    const { linhas, largura_total, altura_total } = this.comp;
    return resolverLinhas(linhas, largura_total, altura_total);
  }

  // ---------------- Editor ----------------
  render() {
    const { linhas } = this.comp;
    const { mods, alturas } = this.resolver();
    const lista = el("ol", { class: "linhas", reversed: true });
    // de cima para baixo, como se vê a estante
    for (let j = linhas.length - 1; j >= 0; j--) {
      const linha = linhas[j];
      const modsLinha = mods.filter((m) => m.linha === j);
      const somaL = modsLinha.reduce((a, m) => a + m.l, 0);
      const modulosEl = el("div", { class: "modulos" }, ...linha[1].map((v, i) => el("div", { class: "modulo-ed" },
        controloMedida({
          valor: v, permiteCubo: true, resolvido: modsLinha[i]?.l, rotulo: T(`Linha ${j + 1}, módulo ${i + 1}, largura`, `Row ${j + 1}, module ${i + 1}, width`),
          aoMudar: (nv) => { linha[1][i] = nv; this.mudou(); },
        }),
        el("button", {
          type: "button", class: "mini", title: T("Remover este módulo", "Remove this module"), "aria-label": T(`Remover o módulo ${i + 1} da linha ${j + 1}`, `Remove module ${i + 1} from row ${j + 1}`),
          disabled: linha[1].length <= 1,
          onclick: () => { linha[1].splice(i, 1); this.mudou(); },
        }, "×"))),
        el("button", {
          type: "button", class: "mini mais", "aria-label": T(`Acrescentar um módulo à linha ${j + 1}`, `Add a module to row ${j + 1}`),
          onclick: () => { linha[1].push(0); this.mudou(); },
        }, T("+ módulo", "+ module")));
      const resto = this.comp.largura_total - somaL;
      lista.append(el("li", { class: "linha-ed" },
        el("div", { class: "linha-topo" },
          el("strong", {}, j === linhas.length - 1 && j > 0 ? T(`Linha ${j + 1} (topo)`, `Row ${j + 1} (top)`) : j === 0 ? T("Linha 1 (chão)", "Row 1 (floor)") : T(`Linha ${j + 1}`, `Row ${j + 1}`)),
          el("label", { class: "altura" }, T("Altura ", "Height "),
            controloMedida({
              valor: linha[0], permiteCubo: false, resolvido: alturas[j], rotulo: T(`Linha ${j + 1}, altura`, `Row ${j + 1}, height`),
              aoMudar: (nv) => { linha[0] = nv; this.mudou(); },
            })),
          el("button", {
            type: "button", class: "mini", title: T("Remover esta linha", "Remove this row"), "aria-label": T(`Remover a linha ${j + 1}`, `Remove row ${j + 1}`),
            disabled: linhas.length <= 1,
            onclick: () => { linhas.splice(j, 1); this.mudou(); },
          }, T("Remover", "Remove"))),
        modulosEl,
        Math.abs(resto) > 0.5
          ? el("p", { class: resto < 0 ? "nota-linha erro-txt" : "nota-linha" },
            resto < 0 ? T(`Passa ${fmt(-resto)} mm da largura total.`, `${fmt(-resto)} mm over the total width.`)
              : T(`Fica ${fmt(resto)} mm mais curta que a largura total.`, `${fmt(resto)} mm short of the total width.`))
          : ""));
    }
    const somaA = alturas.reduce((a, b) => a + b, 0);
    const notaAltura = Math.abs(somaA - this.comp.altura_total) > 0.5
      ? el("p", { class: somaA > this.comp.altura_total ? "nota-linha erro-txt" : "nota-linha" },
        T(`As linhas somam ${fmt(somaA)} mm de altura.`, `The rows add up to ${fmt(somaA)} mm in height.`))
      : "";
    this.elEditor.replaceChildren(
      el("button", {
        type: "button", class: "botao-leve", onclick: () => { linhas.push([0, linhas.at(-1)?.[1].map(() => 0) ?? [0]]); this.mudou(); },
      }, T("+ Linha em cima", "+ Row on top")),
      lista, notaAltura);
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
      g.append(svg("rect", {
        x: m.x, y: m.z, width: Math.max(m.l, 0), height: Math.max(m.a, 0),
        class: `mod${prumos ? " mod-aberto" : ""}${erro ? " mod-erro" : aviso ? " mod-aviso" : ""}`, "stroke-width": traco * (erro || aviso ? 3 : 1.5),
      }));
    }
    for (const r of pes) g.append(svg("rect", { x: r.x, y: r.z, width: r.l, height: r.a, class: prumos ? "prumo" : "pe-alto", "stroke-width": traco * 0.7 }));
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

// Composições prontas
export function grelha(N, R, W, H) {
  return { largura_total: N * W, altura_total: R * H, linhas: Array.from({ length: R }, () => [0, Array(N).fill(0)]) };
}
export const EXEMPLO = {
  largura_total: 2200, altura_total: 2000,
  linhas: [[450, [0, 0, 0, 0, 0]], [0, [0, 0, 0, 0, 0]], [0, [0, 0, 0, 0, 0]], [440, [0, "cubo", 0]]],
};
// A estante das imagens da página (ver render/imagens.sh)
export const IMAGENS = {
  largura_total: 2400, altura_total: 1200,
  linhas: [[440, [800, 400, 400, 800]], [400, [800, 800]], [360, [800]]],
  pes: true, pes_h: 100,
};
