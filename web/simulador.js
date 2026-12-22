// Simulação de peso na página: o cursor da carga, o desenho da estante a vergar e o que
// se lê dele. As contas estão em peso.js.
import { uso, TETO } from "./peso.js";

const $ = (s) => document.querySelector(s);
const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const n = (x, casas = 0) => Number(x).toLocaleString("pt-PT", { maximumFractionDigits: casas });
const baixo = (x) => n(Math.floor(x + 1e-6));   // um máximo arredonda-se sempre para baixo
const PERTO = 0.8, EXAGERO = 10;

const cede = {
  verga: (el) => (el.meio ? "verga demais, porque há peso de cima a assentar-lhe a meio" : "verga demais"),
  parte: (el) => (el.meio ? "fica sem margem para não partir, porque há peso de cima a assentar-lhe a meio" : "fica sem margem para não partir"),
  coluna: () => "fica sem margem para não encurvar",
  esmaga: () => "esmaga a madeira onde assenta",
};
const nomes = { tampo: "um tampo", base: "uma base", lateral: "uma lateral", prateleira: "uma prateleira", apoio: "um apoio" };
const medida = (el) => (el.tipo === "lateral" || el.tipo === "apoio" ? `de ${n(el.d.a)} mm de altura` : `de ${n(el.d.l)} mm`);

export function resumoPeso(p) {
  if (!p.valida) return "sem resultado para esta composição";
  return p.maximo > TETO
    ? `mais de ${TETO} kg por metro de prateleira, com todas cheias por igual`
    : `até ${baixo(p.maximo)} kg por metro de prateleira, com todas cheias por igual (${baixo(p.total)} kg na estante toda)`;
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
    if (!this.peso) { max.textContent = "Corrige a composição para ver quanto peso aguenta."; return; }
    const p = this.peso, muito = p.maximo > TETO, forte = document.createElement("strong");
    forte.textContent = muito ? `Mais de ${TETO} kg por metro` : `Até ${baixo(p.maximo)} kg por metro`;
    max.replaceChildren(forte, muito
      ? "em cada prateleira, com a estante toda cheia por igual. Daqui para cima, o chão e a parede contam mais do que a madeira."
      : `em cada prateleira, com a estante toda cheia por igual: ${baixo(p.total)} kg em ${n(p.metros, 1)} m de prateleiras. O primeiro limite é o de ${nomes[p.primeiro.tipo]} ${medida(p.primeiro)}, que ${cede[p.primeiro.motivo](p.primeiro)}.`);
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
    const kg = (x, l) => { const teto = (TETO * l) / 1000; return x > teto ? `mais de ${baixo(teto)} kg` : `${baixo(x)} kg`; };
    $("#peso-tabela tbody").replaceChildren(...[...grupos.values()].sort((a, b) => b.q.z - a.q.z || b.q.l - a.q.l).map(({ q, qtd, so }) => {
      const tr = document.createElement("tr");
      const onde = q.topo ? "no topo" : q.z < 60 ? "junto ao chão" : `a ${n(q.z / 10)} cm do chão`;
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
    const total = `São ${n(kgm * this.peso.metros)} kg na estante toda.`;
    const v = $("#peso-veredito");
    v.className = `peso-veredito${pior.u > 1 ? " passa" : pior.u > PERTO ? " perto" : ""}`;
    const frases = [];
    if (pior.u <= 1) frases.push(pior.u > PERTO ? "Aguenta, mas já perto do limite." : "Aguenta.", `${total} A tábua que mais verga desce ${n(desce, 1)} mm ao fim de anos.`);
    else {
      frases.push(partem.length ? "É peso a mais: há madeira sem margem de segurança." : "É peso a mais: há margem para não partir, mas verga demais.");
      frases.push(`${total} ${passam.length === 1 ? "Uma peça passa" : `${passam.length} peças passam`} o limite; a tábua que mais verga desce ${n(desce, 1)} mm.` +
        (passam.some((e) => e.el.meio) ? " Alinha as arestas dos módulos com as da linha de baixo, para o peso descer sempre em linha."
          : pior.el.flecha ? " Faz os módulos mais estreitos ou usa tábuas mais grossas." : ""));
    }
    v.replaceChildren(...frases.map((t) => Object.assign(document.createElement("p"), { textContent: t })));
  }

  desenhar(estados, prateleiras, kgm) {
    const { mods, k } = this.peso;
    const larg = Math.max(...mods.map((m) => m.x + m.l)), alt = Math.max(...mods.map((m) => m.z + m.a));
    const folgaTopo = 170, mg = larg * 0.015, maior = Math.max(larg, alt);
    const exagero = Math.min(EXAGERO, 90 / Math.max(...estados.map((e) => e.desce), 0.1));
    const pior = estados.reduce((a, b) => (b.u > a.u ? b : a)).u;
    const s = svg("svg", { viewBox: `${-mg} ${-folgaTopo} ${larg + 2 * mg} ${alt + folgaTopo + mg}`, role: "img",
      "aria-label": `Estante de frente com ${kgm} kg por metro: ${pior > 1 ? "passa o limite" : "aguenta"}` });
    const Y = (z) => alt - z, traco = maior / 700;
    const classe = (u) => (u > 1 ? "passa" : u > PERTO ? "perto" : "madeira");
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
        t.textContent = `Tábua de ${n(el.d.l)} mm: desce ${n(desce, 1)} mm, ${n(u * 100)} % do limite`;
      } else {
        f = svg("rect", { class: cl, "stroke-width": traco, x: el.d.x, y: Y(el.d.z + el.d.a), width: el.d.l, height: el.d.a });
        t.textContent = `${el.tipo === "lateral" ? "Lateral" : "Apoio"} de ${n(el.d.a)} mm: ${n(u * 100)} % do limite`;
      }
      f.append(t);
      s.append(f);
    }
    s.append(...textos);
    $("#peso-desenho").replaceChildren(s);
    $("#peso-escala").textContent = `Curvas aumentadas ${n(exagero, exagero < 3 ? 1 : 0)} vezes.`;
  }
}
