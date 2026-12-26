// Simulação de peso na página: o cursor da carga, o desenho da estante a vergar e o que
// se lê dele. As contas estão em peso.js.
import { uso, TETO } from "./peso.js";
import { desenhoPes, peDeMadeira } from "./modelo.js";
import { LOCAL, T } from "./idioma.js";

const $ = (s) => document.querySelector(s);
const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const n = (x, casas = 0) => Number(x).toLocaleString(LOCAL, { useGrouping: "min2", maximumFractionDigits: casas });
const baixo = (x) => n(Math.floor(x + 1e-6));   // um máximo arredonda-se sempre para baixo
const PERTO = 0.8, EXAGERO = 10;

const cede = {
  verga: (el) => (el.meio ? T("verga demais, porque há peso de cima a assentar-lhe a meio", "sags too much because weight from above rests mid-span")
    : T("verga demais", "sags too much")),
  parte: (el) => (el.meio ? T("fica sem margem para não partir, porque há peso de cima a assentar-lhe a meio", "runs out of margin against breaking because weight from above rests mid-span")
    : T("fica sem margem para não partir", "runs out of margin against breaking")),
  coluna: () => T("fica sem margem para não encurvar", "runs out of margin against buckling"),
  esmaga: () => T("esmaga a madeira onde assenta", "crushes the wood it rests on"),
};
const alto = (el) => el.tipo === "lateral" || el.tipo === "apoio";
const nomes = T({ tampo: "um tampo", base: "uma base", lateral: "uma lateral", prateleira: "uma prateleira", apoio: "um apoio" },
  { tampo: "top board", base: "base board", lateral: "side board", prateleira: "shelf", apoio: "post" });
const peca = (el) => T(`${nomes[el.tipo]} de ${n(alto(el) ? el.d.a : el.d.l)} mm${alto(el) ? " de altura" : ""}`,
  `a ${n(alto(el) ? el.d.a : el.d.l)} mm ${alto(el) ? "tall " : ""}${nomes[el.tipo]}`);

export function resumoPeso(p) {
  if (!p.valida) return T("sem resultado para esta composição", "no result for this layout");
  return p.maximo > TETO
    ? T(`mais de ${TETO} kg por metro de prateleira, com todas cheias por igual`, `over ${TETO} kg per metre of shelf, with all shelves equally full`)
    : T(`até ${baixo(p.maximo)} kg por metro de prateleira, com todas cheias por igual (${baixo(p.total)} kg na estante toda)`,
      `up to ${baixo(p.maximo)} kg per metre of shelf, with all shelves equally full (${baixo(p.total)} kg in total)`);
}

export class Simulador {
  constructor() {
    this.peso = null;
    $("#carga").addEventListener("input", () => this.mostrar());
    for (const b of document.querySelectorAll("#cargas button"))
      b.onclick = () => { $("#carga").value = b.dataset.carga; this.mostrar(); };
  }

  definir(peso) {
    this.peso = peso?.valida ? peso : null;
    $("#peso-corpo").hidden = !this.peso;
    const max = $("#peso-max");
    if (!this.peso) { $("#peso-desenho").replaceChildren(); max.textContent = T("Corrige a composição para ver quanto peso aguenta.", "Fix the layout to see how much weight it holds."); return; }
    const p = this.peso, muito = p.maximo > TETO, forte = document.createElement("strong");
    forte.textContent = muito ? T(`Mais de ${TETO} kg por metro`, `Over ${TETO} kg per metre`) : T(`Até ${baixo(p.maximo)} kg por metro`, `Up to ${baixo(p.maximo)} kg per metre`);
    max.replaceChildren(forte, muito
      ? T("em cada prateleira, com a estante toda cheia por igual. Daqui para cima, o chão e a parede contam mais do que a madeira.",
        "on every shelf, all equally full. Beyond this, the floor and the wall matter more than the wood.")
      : T(`em cada prateleira, com a estante toda cheia por igual: ${baixo(p.total)} kg em ${n(p.metros, 1)} m de prateleiras. O primeiro limite é o de ${peca(p.primeiro)}, que ${cede[p.primeiro.motivo](p.primeiro)}.`,
        `on every shelf, all equally full: ${baixo(p.total)} kg over ${n(p.metros, 1)} m of shelves. The first limit is ${peca(p.primeiro)}, which ${cede[p.primeiro.motivo](p.primeiro)}.`));
    this.tabela();
    this.mostrar();
  }

  tabela() {
    const p = this.peso, grupos = new Map();
    p.prateleiras.forEach((q, i) => {
      const ch = `${Math.round(q.z)}|${Math.round(q.l)}|${q.topo ? 1 : 0}`;
      const g = grupos.get(ch) || { q, qtd: 0, so: Infinity };
      g.qtd++; g.so = Math.min(g.so, p.sozinha[i]);
      grupos.set(ch, g);
    });
    const kg = (x, l) => { const teto = (TETO * l) / 1000; return x > teto ? `${T("mais de", "over")} ${baixo(teto)} kg` : `${baixo(x)} kg`; };
    $("#peso-tabela tbody").replaceChildren(...[...grupos.values()].sort((a, b) => b.q.z - a.q.z || b.q.l - a.q.l).map(({ q, qtd, so }) => {
      const tr = document.createElement("tr");
      const onde = q.topo ? T("no topo", "at the top") : q.z < 60 ? T("junto ao chão", "at floor level") : T(`a ${n(q.z / 10)} cm do chão`, `${n(q.z / 10)} cm above the floor`);
      for (const [i, t] of [`${n(q.l)} mm, ${onde}`, qtd, kg((p.maximo * q.l) / 1000, q.l), kg(so, q.l)].entries()) {
        const td = document.createElement("td");
        td.textContent = t;
        if (i) td.className = "num";
        tr.append(td);
      }
      return tr;
    }));
  }

  mostrar() {
    const kgm = Number($("#carga").value);
    $("#carga-valor").textContent = kgm;
    if (!this.peso) return;
    const r = this.peso.simular(kgm);
    const estados = r.elementos.map((el) => ({ el, ...uso(el), desce: el.flecha ? Math.max(...el.flecha.map((f) => f[1] + f[2])) : 0 }));
    this.veredito(estados, kgm);
    this.desenhar(estados, r.prateleiras, kgm);
  }

  veredito(estados, kgm) {
    const pior = estados.reduce((a, b) => (b.u > a.u ? b : a));
    const passam = estados.filter((e) => e.u > 1), partem = passam.filter((e) => e.el.verif.some(({ motivo, v }) => motivo !== "verga" && v[0] + v[1] > 1));
    const desce = Math.max(...estados.map((e) => e.desce));
    const kg = n(kgm * this.peso.metros), mm = n(desce, 1), total = T(`São ${kg} kg na estante toda.`, `That is ${kg} kg in total.`);
    const v = $("#peso-veredito");
    v.className = `peso-veredito${pior.u > 1 ? " passa" : pior.u > PERTO ? " perto" : ""}`;
    const frases = [];
    if (pior.u <= 1) frases.push(pior.u > PERTO ? T("Aguenta, mas já perto do limite.", "It holds, but close to the limit.") : T("Aguenta.", "It holds."),
      `${total} ${T(`A tábua que mais verga desce ${mm} mm ao fim de anos.`, `The board that sags most drops ${mm} mm after some years.`)}`);
    else {
      frases.push(partem.length ? T("É peso a mais: há madeira sem margem de segurança.", "Too much weight: some of the wood has no safety margin left.")
        : T("É peso a mais: há margem para não partir, mas verga demais.", "Too much weight: there is margin against breaking, but it sags too much."));
      frases.push(`${total} ${T(`${passam.length === 1 ? "Uma peça passa" : `${passam.length} peças passam`} o limite; a tábua que mais verga desce ${mm} mm.`,
        `${passam.length === 1 ? "One part is" : `${passam.length} parts are`} over the limit; the board that sags most drops ${mm} mm.`)}` +
        (passam.some((e) => e.el.meio) ? T(" Alinha as arestas dos módulos com as da fila de baixo, para o peso descer sempre em linha.", " Line up the module edges with those of the row below, so the weight always goes straight down.")
          : pior.el.flecha ? T(" Faz os módulos mais estreitos ou usa tábuas mais grossas.", " Make the modules narrower or use thicker boards.") : ""));
    }
    v.replaceChildren(...frases.map((t) => Object.assign(document.createElement("p"), { textContent: t })));
  }

  desenhar(estados, prateleiras, kgm) {
    const { mods, k } = this.peso;
    const larg = Math.max(...mods.map((m) => m.x + m.l)), alt = Math.max(...mods.map((m) => m.z + m.a));
    const folgaTopo = 170, mg = larg * 0.015, maior = Math.max(larg, alt);
    const pes = desenhoPes(mods, k), hp = pes.length ? k.pes_h : 0;
    const exagero = Math.min(EXAGERO, 90 / Math.max(...estados.map((e) => e.desce), 0.1));
    const pior = estados.reduce((a, b) => (b.u > a.u ? b : a)).u;
    const s = svg("svg", { viewBox: `${-mg} ${-folgaTopo} ${larg + 2 * mg} ${alt + hp + folgaTopo + mg}`, role: "img",
      "aria-label": T(`Estante de frente com ${kgm} kg por metro: ${pior > 1 ? "acima do limite estimado" : "dentro do limite estimado"}`, `Front view of the shelf with ${kgm} kg per metre: ${pior > 1 ? "over the estimated limit" : "within the estimated limit"}`) });
    const Y = (z) => alt - z, traco = maior / 700;
    const classe = (u) => (u > 1 ? "passa" : u > PERTO ? "perto" : "madeira");
    if (!peDeMadeira(k))   // os pés impressos ficam fora da conta
      for (const r of pes) s.append(svg("rect", { class: "pe-alto", x: r.x, y: Y(0), width: r.l, height: r.a }));
    // A curva da tábua, em pontos [x, quanto desce no desenho]
    const curva = new Map();
    for (const { el } of estados) if (el.flecha) {
      const pts = el.flecha.map(([x, a, b]) => [el.d.x0 + x, (a + b) * exagero]);
      curva.set(el, [[el.d.x, 0], ...pts.filter(([x]) => x > el.d.x && x < el.d.x + el.d.l), [el.d.x + el.d.l, 0]]);
    }
    const textos = [];
    for (const { el } of estados) {      // a carga, por baixo da madeira
      if (el.prateleira == null || !kgm) continue;
      const q = prateleiras[el.prateleira], livre = q.topo ? folgaTopo - 20 : q.livre;
      const h = Math.min(livre * 0.9, (q.topo ? 60 : livre * 0.25) + (kgm / 100) * (q.topo ? 90 : livre * 0.6));
      const c = curva.get(el);
      s.append(svg("path", { class: "carga", d: `M${c.map(([x, y]) => `${x} ${Y(q.z) + y}`).join("L")}L${[...c].reverse().map(([x, y]) => `${x} ${Y(q.z) + y - h}`).join("L")}Z` }));
      const tam = Math.min(q.l / 5, h * 0.75, maior / 34);
      const t = svg("text", { x: q.x + q.l / 2, y: Y(q.z) - h / 2 + tam * 0.35 + c[Math.floor(c.length / 2)][1], "font-size": tam });
      t.textContent = `${n((kgm * q.l) / 1000)} kg`;
      textos.push(t);
    }
    for (const { el, u, desce } of [...estados].sort((a, b) => a.u - b.u)) {   // as piores por cima
      const cl = classe(u), t = svg("title");
      let f;
      if (el.flecha) {
        const c = curva.get(el);
        f = svg("path", { class: cl, "stroke-width": traco, d: `M${c.map(([x, y]) => `${x} ${Y(el.d.z) + y}`).join("L")}L${[...c].reverse().map(([x, y]) => `${x} ${Y(el.d.z) + y + k.t}`).join("L")}Z` });
        t.textContent = T(`Tábua de ${n(el.d.l)} mm: desce ${n(desce, 1)} mm, ${n(u * 100)} % do limite`, `${n(el.d.l)} mm board: drops ${n(desce, 1)} mm, ${n(u * 100)}% of the limit`);
      } else {
        f = svg("rect", { class: cl, "stroke-width": traco, x: el.d.x, y: Y(el.d.z + el.d.a), width: el.d.l, height: el.d.a });
        t.textContent = T(`${el.tipo === "lateral" ? "Lateral" : "Apoio"} de ${n(el.d.a)} mm: ${n(u * 100)} % do limite`, `${n(el.d.a)} mm ${el.tipo === "lateral" ? "side" : "post"}: ${n(u * 100)}% of the limit`);
      }
      f.append(t);
      s.append(f);
    }
    s.append(...textos);
    $("#peso-desenho").replaceChildren(s);
    $("#peso-escala").textContent = `${T("Curvas aumentadas", "Curves exaggerated")} ${n(exagero, exagero < 3 ? 1 : 0)} ${T("vezes", "times")}.`;
  }
}
