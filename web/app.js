import { zipSync } from "fflate";
import { Visualizador } from "./visualizador.js";
import { argumentos, lerParametros, lerEchos, lerErros, mensagemErro, listaPecas, resolverLinhas, modulosNaMensagem, legivel, CHAVES_COMPOSICAO, juntarEchos, lugarSegunda } from "./modelo.js";
import { escalar } from "./ajustes.js";
import { escrever, ler } from "./configuracao.js";
import { EditorComposicao, miniatura, grelha, EXEMPLO, IMAGENS } from "./composicao.js";
import { Peso, TETO } from "./peso.js";
import { Simulador, resumoPeso } from "./simulador.js";
import { botaoAjuda, definirAjuda } from "./ajudas.js";
import { planoDeCorte, comLetras, eApoio, lerMedidas, escreverMedidas, areaTabuas, cortesNaLoja, ORIGEM } from "./corte.js";
import { area, compras, desenhos, grandes, m2, naLoja } from "./plano.js";
import { receber, montarPartilha } from "./partilhar.js";
import { EN, LOCAL, T, doModelo } from "./idioma.js";
import { validar } from "./validar.js";
import { PRECOS, SEM_PRECOS, DENSIDADE, lerPreco, lerPrecos, escreverPrecos, volumeStl, custos } from "./custos.js";

const partilhada = receber();   // tem de ser antes de se ler o endereço

const $ = (s) => document.querySelector(s);
const fmt = (n) => Number(n).toLocaleString(LOCAL, { useGrouping: "min2", maximumFractionDigits: 2 });

// ------------------------------------------------------------
// Worker do OpenSCAD: um pedido de cada vez, pela ordem
// ------------------------------------------------------------
const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
let proximoId = 0;
const pendentes = new Map();
worker.onmessage = ({ data }) => {
  const p = pendentes.get(data.id);
  pendentes.delete(data.id);
  data.ok ? p.resolve(data) : p.reject(new Error(data.erro));
};
// Sem resposta aos pedidos pendentes, a página ficava à espera deles para sempre
worker.onerror = (e) => {
  const erro = new Error(`${T("O worker do OpenSCAD falhou", "The OpenSCAD worker failed")}: ${e.message || e}`);
  mostrarErro(erro.message);
  for (const p of pendentes.values()) p.reject(erro);
  pendentes.clear();
};
function pedir(msg) {
  return new Promise((resolve, reject) => {
    const id = ++proximoId;
    pendentes.set(id, { resolve, reject });
    worker.postMessage({ ...msg, id });
  });
}
// Corre o OpenSCAD e devolve {texto|bytes, log, erros, ms}
async function correr(parametros, part, saida) {
  const r = await pedir({ tipo: "correr", args: argumentos(parametros, part, saida), saida });
  const texto = r.ficheiro && !saida.endsWith(".stl") ? new TextDecoder().decode(r.ficheiro) : null;
  // nas exportações .echo os erros (asserts) vão para o ficheiro e o rc fica 0
  const erros = lerErros(`${r.log}\n${texto || ""}`);
  const falhou = r.rc !== 0 || !r.ficheiro || erros.some((l) => l.startsWith("ERROR"));
  return { ...r, erros, falhou, texto };
}

// ------------------------------------------------------------
// Estado
// ------------------------------------------------------------
let defs = [];          // parâmetros do .scad (exportação .param)
let cfgCampos = {};     // parametros.json
let cfgPecas = [];      // pecas.json
let scadTexto = "";
let valores = {};       // valores atuais do formulário
let valores2 = null;    // os da segunda estante, se houver canto: iguais, com outra largura e outros módulos
let ultimo = null;      // último resultado bom: {valores, echos, pecas}
const cacheStl = new Map();   // chave(valores)+part -> {bytes, ms}

const chave = (v) => JSON.stringify(v);
// Sem WebGL (browser antigo, aceleração desligada) a página continua: só não há 3D.
let vis;
try {
  vis = new Visualizador($("#tela"));
} catch (e) {
  console.warn("Pré-visualização 3D indisponível:", e);
  const aviso = document.createElement("p");
  aviso.className = "sem-3d";
  aviso.textContent = T("A pré-visualização 3D não está disponível neste browser (sem WebGL). As listas e os ficheiros funcionam na mesma.",
    "The 3D preview is not available in this browser (no WebGL). The lists and the files still work.");
  $("#tela").appendChild(aviso);
  vis = { enquadrar() {}, mostrarTabuas() {}, mostrarConectores() {}, mostrarSegunda() {}, corConectores() {}, focar() {} };
}
$("#enquadrar").onclick = () => { vis.focar(null); vis.enquadrar(true); };
const editor = new EditorComposicao({ editor: $("#editor"), vista: $("#frente"), aoMudar: () => aoMudar() });

const simulador = new Simulador();

// Versão da estante: "tabuas" (caixas), "corridas" (prateleiras corridas), "cilindros" ou "barrotes"
const VERSOES = ["tabuas", "corridas", "cilindros", "barrotes"];
const obterEstilo = () => $("#estilo input:checked")?.value || "tabuas";
function definirEstilo(e) {
  const alvo = $(`#estilo input[value="${VERSOES.includes(e) ? e : "tabuas"}"]`);
  alvo.checked = true;
  document.body.dataset.versao = alvo.value;   // o CSS esconde o que é só da outra versão e troca a imagem de abertura
  for (const b of document.querySelectorAll(".escolha button")) b.setAttribute("aria-pressed", b.dataset.ver === alvo.value);
}
// Cor dos conectores: só para ver, não entra no modelo. Vai no endereço (cor=0f5f57)
const COR = "#ea8570";
let corAtual = COR;
function definirCor(c) {
  corAtual = c;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const pronta = $(`#cor input[value="${c}"][type="radio"]`), livre = $("#cor-livre"), outra = livre.parentElement;
  for (const i of document.querySelectorAll('#cor input[type="radio"]')) i.checked = i === pronta;
  outra.classList.toggle("ativa", !pronta);
  if (!pronta) {
    livre.value = c;
    outra.style.setProperty("--c", c);
    outra.style.setProperty("--c-texto", 0.299 * r + 0.587 * g + 0.114 * b > 140 ? "#12211e" : "#ffffff");
  }
  $("#cor-nome").textContent = nomeCor();
  document.documentElement.style.setProperty("--conector", c);
  resumir();
  vis.corConectores(c);
}
const nomeCor = () => $('#cor input[type="radio"]:checked')?.parentElement.textContent.trim() || corAtual;

// ------------------------------------------------------------
// Passos: um de cada vez, por qualquer ordem. O atual vai no endereço (passo=modulos)
// ------------------------------------------------------------
const PASSOS = [...document.querySelectorAll("#etapas button")].map((b) => b.dataset.irPasso);
const nomePasso = (id) => $(`#etapas [data-ir-passo="${id}"]`).textContent.trim();
let passo = PASSOS[0];
function mostrarVista(v) {
  for (const f of document.querySelectorAll("[data-painel]")) f.hidden = f.dataset.painel !== v;
  for (const b of document.querySelectorAll("#modos button")) b.setAttribute("aria-pressed", b.dataset.vista === v);
}
for (const b of document.querySelectorAll("#modos button")) b.onclick = () => mostrarVista(b.dataset.vista);
function irParaPasso(id, focar = true) {
  if (!PASSOS.includes(id)) return;
  const antes = passo, i = PASSOS.indexOf(id);
  passo = id;
  document.body.dataset.passo = id;
  for (const s of document.querySelectorAll("section[data-passo]")) s.hidden = s.dataset.passo !== id;
  for (const b of document.querySelectorAll("#etapas button")) {
    if (b.dataset.irPasso === id) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
  }
  $('#modos [data-vista="peso"]').hidden = id !== "peso";
  verQual();
  mostrarVista({ modulos: "frente", peso: "peso" }[id] || "3d");
  $("#subir").hidden = true;   // o scroll volta a mostrá-lo
  $("#anterior").hidden = i === 0;
  $("#seguinte").hidden = i === PASSOS.length - 1;
  if (i < PASSOS.length - 1) $("#seguinte").textContent = `${T("Seguinte", "Next")}: ${nomePasso(PASSOS[i + 1]).toLowerCase()}`;
  // na cor, a câmara aproxima-se de uma junta: com a estante toda, os conectores mal se veem
  if (id === "cor") focarJunta(); else if (antes === "cor") { vis.focar(null); vis.enquadrar(true); }
  resumir();
  pesarFilamento();
  if (valores.linhas) guardarNoEndereco(valores);
  if (!focar) return;
  $(`#t-${id}`).focus({ preventScroll: true });
  const y = $("#etapas").getBoundingClientRect().top;
  if (y < 0 || y > innerHeight * 0.4) $("#etapas").scrollIntoView();
}
function focarJunta() {
  const { mods } = editor.resolver();
  if (!mods.length) return;
  const meio = Math.max(...mods.map((m) => m.x + m.l)) / 2;
  const m = mods.filter((m) => m.x > 1).sort((a, b) => (b.linha === 1) - (a.linha === 1) || Math.abs(a.x - meio) - Math.abs(b.x - meio))[0];
  vis.focar(m ? [m.x, m.z] : [0, mods[0].z + mods[0].a]);
}
// Voltar para cima: aparece no passo Construir quando os passos já saíram do ecrã
const verSubir = () => { $("#subir").hidden = passo !== "levar" || $("#etapas").getBoundingClientRect().bottom > -200; };
addEventListener("scroll", verSubir, { passive: true });
addEventListener("resize", verSubir);
$("#subir").onclick = () => {
  $("#t-levar").focus({ preventScroll: true });
  $("#etapas").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};
for (const b of document.querySelectorAll("#etapas button")) b.onclick = () => irParaPasso(b.dataset.irPasso);
$("#anterior").onclick = () => irParaPasso(PASSOS[PASSOS.indexOf(passo) - 1]);
$("#seguinte").onclick = () => irParaPasso(PASSOS[PASSOS.indexOf(passo) + 1]);

// O peso de uma das estantes de um canto, numa linha
function kgMetro(x) {
  const p = new Peso(x, x);
  return !p.valida ? T("sem resultado", "no result") : p.maximo > TETO ? T(`mais de ${TETO} kg por metro`, `over ${TETO} kg per metre`)
    : T(`até ${Math.floor(p.maximo + 1e-6)} kg por metro`, `up to ${Math.floor(p.maximo + 1e-6)} kg per metre`);
}
// As escolhas, no último passo, cada uma com um atalho para a mudar
function resumir() {
  if (passo !== "levar" || !valores.linhas) return;
  const v = valores, m = (x) => `${fmt(x)} mm`;
  const apoios = { cilindros: T(`, cilindros de ${m(v.cil_d)}`, `, ${m(v.cil_d)} dowels`), barrotes: T(`, barrotes de ${fmt(v.bar_x)} × ${m(v.bar_y)}`, `, ${fmt(v.bar_x)} × ${m(v.bar_y)} battens`) }[v.estilo] || "";
  const n = v.linhas.reduce((s, l) => s + l[1].length, 0), r = v.linhas.length;
  const n2 = valores2 ? valores2.linhas.reduce((s, l) => s + l[1].length, 0) : 0;
  const p = simulador.peso;
  const escolhas = {
    tipo: $("#estilo input:checked").parentElement.querySelector("strong").textContent,
    cor: nomeCor(),
    madeira: T(`Tábua de ${m(v.t)}`, `${m(v.t)} boards`) + apoios + (v.estilo === "tabuas" && v.costas ? T(", com fundo", ", with back panels") : "") + (v.pes ? T(`, pés de ${m(v.pes_h)}`, `, ${m(v.pes_h)} feet`) : T(", sem pés", ", no feet")) + (v.rodape ? T(`, rodapé de ${fmt(v.rodape_h)} × ${m(v.rodape_g)}`, `, ${fmt(v.rodape_h)} × ${m(v.rodape_g)} skirting board`) : "") + (v.parede ? T(", com esquadros de parede", ", with wall brackets") : ""),
    tamanho: `${fmt(v.largura_total)} × ${fmt(v.D)} × ${m(v.altura_total + (v.pes ? v.pes_h : 0))}` + (valores2 ? T(`, e outra de ${m(valores2.largura_total)} em canto, a ${fmt(v.canto_ang)}°`, `, and another ${m(valores2.largura_total)} wide around a ${fmt(v.canto_ang)}° corner`) : ""),
    modulos: T(`${n + n2} ${n + n2 === 1 ? "módulo" : "módulos"} em ${r} ${r === 1 ? "fila" : "filas"}`, `${n + n2} ${n + n2 === 1 ? "module" : "modules"} in ${r} ${r === 1 ? "row" : "rows"}`),
    peso: valores2 ? [v, valores2].map((x, i) => `${T("Estante", "Shelf")} ${i + 1}: ${kgMetro(x)}`).join("; ") : p ? $("#peso-max strong")?.textContent || "" : T("Sem resultado", "No result"),
  };
  $("#resumo").replaceChildren(...Object.entries(escolhas).map(([id, texto]) => {
    const d = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd"), b = document.createElement("button");
    dt.textContent = nomePasso(id);
    b.type = "button";
    b.className = "mini mais";
    b.textContent = id === "peso" ? T("Ver", "See") : T("Mudar", "Change");
    b.setAttribute("aria-label", `${b.textContent}: ${nomePasso(id)}`);
    b.onclick = () => irParaPasso(id);
    dd.append(texto);
    d.append(dt, dd, b);
    return d;
  }));
}

{
  const c = `#${new URLSearchParams(location.hash.slice(1)).get("cor") || ""}`.toLowerCase();
  definirCor(/^#[0-9a-f]{6}$/.test(c) ? c : COR);
}
for (const i of document.querySelectorAll("#cor input")) {
  const muda = () => { definirCor(i.value); if (valores.linhas) guardarNoEndereco(valores); };
  if (i.type === "color") i.oninput = i.onclick = muda; else i.onchange = muda;
}
let escolhido = null;   // versão escolhida antes de o modelo estar pronto
let origem = {};   // valores de origem do modelo
let compModelo = {};   // composição por omissão do modelo, por versão
const igualComp = (a, b) => JSON.stringify([a.largura_total, a.altura_total, a.linhas]) === JSON.stringify([b.largura_total, b.altura_total, b.linhas]);
for (const r of document.querySelectorAll("#estilo input")) {
  r.onchange = () => {
    const antes = document.body.dataset.versao;
    definirEstilo(r.value);
    if (!compModelo[r.value]) { escolhido = r.value; return; }   // o modelo ainda está a carregar
    // Quem ainda está na composição do modelo passa para a da outra versão; uma
    // composição já editada mantém-se.
    if (qual === 0 && compModelo[antes] && igualComp(editor.obter(), compModelo[antes])) definirComposicao(compModelo[r.value]);
    else aoMudar();
    disposicoes();
  };
}
// Disposições prontas: só a forma, ajustada ao tamanho escolhido no passo anterior
function disposicoes() {
  const prontas = { "pre-grelha": compModelo[obterEstilo()], "pre-imagens": IMAGENS, "pre-exemplo": EXEMPLO };
  for (const [id, comp] of Object.entries(prontas)) {
    const b = $(`#${id}`);
    b.querySelector("svg")?.remove();
    b.prepend(miniatura(comp));
    b.onclick = () => {
      const { largura_total, altura_total } = editor.obter();
      definirComposicao(escalar(escalar(comp, "largura_total", largura_total), "altura_total", altura_total));
    };
  }
}
// O que a vista de frente precisa de saber para desenhar e verificar os apoios
const apoio = (v) => ({
  A: v.A ?? 45, w: v.w ?? 4, costas: v.costas ?? true, estilo: v.estilo, t: v.t ?? 18, p: v.p ?? 3,
  c: v.c ?? 0.3, head_d: v.head_d ?? 7.2, cil_d: v.cil_d ?? 28, bar_x: v.bar_x ?? 30, cil_g: v.cil_g, bar_g: v.bar_g,
  pes: !!v.pes, pes_h: v.pes_h ?? 80, rodape: !!v.rodape, rodape_g: v.rodape_g ?? 15, tabua_max: v.tabua_max ?? 2400,
});

// Valores para o OpenSCAD: formulário + composição do editor
function valoresCompletos(form) {
  comps[qual] = editor.obter();
  const [c, c2] = comps, canto = $("#canto").checked;
  if (canto) igualarFilas(comps[qual], comps[1 - qual]);
  valores2 = canto ? { ...form, canto_ang: 0, largura_total: c2.largura_total, altura_total: c.altura_total, linhas: c2.linhas } : null;
  return { ...form, canto_ang: canto ? Number($("#canto-ang").value) : 0, largura_total: c.largura_total, altura_total: c.altura_total, linhas: c.linhas };
}
// ------------------------------------------------------------
// Canto: uma segunda estante encostada à ponta direita da primeira. As filas (quantas e a
// altura de cada uma) são as mesmas nas duas, para as uniões baterem certo; a largura e os
// módulos são de cada uma. O editor mostra uma de cada vez (qual).
// ------------------------------------------------------------
const comps = [null, null];
let qual = 0;
const SEGUNDA = 1600;
function igualarFilas(de, para) {
  para.altura_total = de.altura_total;
  para.linhas = de.linhas.map((l, j) => [l[0], [...(para.linhas[j] || para.linhas.at(-1) || [0, [0, 0]])[1]]]);
}
function segundaDeOrigem(c, largura = SEGUNDA) {
  return { largura_total: largura, altura_total: c.altura_total, linhas: c.linhas.map((l) => [l[0], [0, 0]]) };
}
function verQual() {
  const el = $("#qual");
  if (!el) return;
  el.hidden = !$("#canto").checked || !["modulos", "peso"].includes(passo);
  for (const b of el.querySelectorAll("button")) b.setAttribute("aria-pressed", String(Number(b.dataset.qual) === qual));
}
// Passa o editor para a outra estante. A que se deixa fica guardada, com as filas já iguais.
function escolherQual(q) {
  if (q === qual || !comps[q]) return;
  comps[qual] = editor.obter();
  igualarFilas(comps[qual], comps[q]);
  qual = q;
  editor.definir(comps[q], true);
  verQual();
}
function ligarCanto(ligado, ang, segunda) {
  $("#canto").checked = ligado;
  $("#canto-medidas").hidden = !ligado;
  if (ang) $("#canto-ang").value = ang;
  if (segunda) { comps[1] = structuredClone(segunda); $("#largura2").value = segunda.largura_total; }
  if (!ligado && qual === 1) { comps[1] = editor.obter(); qual = 0; editor.definir(comps[0], true); }
  verQual();
}
for (const b of document.querySelectorAll("#qual button")) b.onclick = () => { escolherQual(Number(b.dataset.qual)); aoMudar(); };
$("#canto").onchange = () => {
  comps[qual] = editor.obter();
  comps[1] ??= segundaDeOrigem(comps[0], Number($("#largura2").value) || SEGUNDA);
  ligarCanto($("#canto").checked);
  aoMudar();
};
$("#canto-ang").addEventListener("input", () => aoMudar());
{
  const campo = $("#largura2");
  let base = null;
  campo.addEventListener("focus", () => { escolherQual(1); base = editor.obter(); });
  campo.addEventListener("blur", () => { base = null; });
  campo.addEventListener("input", () => {
    escolherQual(1);
    base ??= editor.obter();
    if (campo.value !== "" && campo.checkValidity()) editor.definir(escalar(base, "largura_total", Number(campo.value)), true);
    aoMudar();
  });
}
// Os STL das peças não dependem da composição: gera-os sem ela (a grelha por
// omissão do modelo), para que mudar a composição não obrigue a gerá-los de novo.
function valoresPeca(v) {
  return Object.fromEntries(Object.entries(v).filter(([k]) => !CHAVES_COMPOSICAO.includes(k)));
}
// Mudar a largura ou a altura total estica os módulos na mesma proporção. Parte-se sempre
// da composição que havia ao entrar no campo, para não acumular arredondamentos ao escrever.
for (const id of ["largura_total", "altura_total"]) {
  const campo = $(`#${id}`);
  let base = null;
  campo.addEventListener("focus", () => { escolherQual(0); base = editor.obter(); });
  campo.addEventListener("blur", () => { base = null; });
  campo.addEventListener("input", () => {
    escolherQual(0);
    base ??= editor.obter();
    if (campo.value !== "" && campo.checkValidity()) editor.definir(escalar(base, id, Number(campo.value)), true);
    aoMudar();
  });
}
$("#ver-conectores").onchange = () => { if (valores.linhas) atualizar(); };
// Muda a estante que está no editor; a outra fica com as filas desta
function definirComposicao(c) {
  if (qual === 1) $("#largura2").value = c.largura_total;
  else $("#largura_total").value = c.largura_total;
  $("#altura_total").value = c.altura_total;
  editor.definir(c);
  aoMudar();
}

const erroLegivel = (l) => doModelo(mensagemErro(l));
function estado(t) { $("#estado").textContent = t; }
function mostrarErro(t) {
  const el = $("#erro");
  el.hidden = !t;
  el.textContent = t || "";
  $("#t-levar").textContent = t ? T("A tua estante precisa de um acerto", "Your shelf needs a fix") : T("Resumo da estante", "Shelf summary");
}

// O erro aparece em qualquer passo; os módulos corrigem-se no deles
function ajudarNosModulos(comFundo) {
  const p = document.createElement("p"), b = document.createElement("button");
  if (comFundo) p.append(T("O fundo leva grampos a meio dos módulos largos, que também não podem cair em cima de um conector: muda os módulos assinalados ou tira o fundo. ",
    "Back panels have clips along the wide modules, and those cannot land on a connector either: change the marked modules or remove the back panels. "));
  b.type = "button";
  b.className = "botao-leve";
  b.textContent = T("Ver os módulos assinalados", "See the marked modules");
  b.onclick = () => irParaPasso("modulos");
  p.append(b);
  $("#erro").append(p);
}

async function buscarTexto(urls) {
  for (const u of urls) {
    const r = await fetch(u, { cache: "no-cache" }).catch(() => null);
    if (r && r.ok) return { url: r.url, texto: await r.text() };
  }
  throw new Error(`${T("não encontrei", "could not find")} ${urls[0]}`);
}

// ------------------------------------------------------------
// Formulário, gerado a partir dos parâmetros do .scad
// ------------------------------------------------------------
function construirFormulario(cfg) {
  const ocultos = new Set([...(cfg.ocultos || []), "estilo"]);   // a versão escolhe-se à parte
  const visiveis = defs.filter((d) => !ocultos.has(d.name));
  const porNome = (nomes) => (nomes || []).map((n) => visiveis.find((d) => d.name === n)).filter(Boolean);
  const grupos = Object.entries(cfg.passos || {}).map(([p, nomes]) => [$(`#campos-${p}`), porNome(nomes)]);
  const postos = new Set(grupos.flatMap(([, ds]) => ds));
  const resto = visiveis.filter((d) => !postos.has(d)), primeiros = porNome(cfg.primeiros);
  grupos.push([$("#campos-mais"), [...primeiros, ...resto.filter((d) => !primeiros.includes(d))]]);
  for (const [alvo] of grupos) alvo.replaceChildren();
  for (const [alvo, d] of grupos.flatMap(([alvo, ds]) => ds.map((d) => [alvo, d]))) {
    const c = cfgCampos[d.name] || {};
    // o nome no estante.scad só interessa a quem mexe nos ajustes
    const nome = alvo.id === "campos-mais" ? ` <var>${d.name}</var>` : "";
    const linha = document.createElement("div");
    linha.className = `campo campo-${d.type}`;
    if (c.estilo) linha.dataset.so = c.estilo;
    if (c.se) linha.dataset.se = c.se;   // só aparece com essa opção ligada
    const id = `p-${d.name.replace(/\W/g, "_")}`;
    const rotulo = T(c.rotulo, c.rotulo_en) || c.rotulo || d.caption || d.name, ajuda = T(c.ajuda, c.ajuda_en) || c.ajuda;
    if (d.type === "boolean") {
      linha.innerHTML = `<label class="interruptor"><input type="checkbox" id="${id}"><span>${rotulo}</span></label>`;
    } else if (d.type === "number") {
      linha.innerHTML = `
        <label for="${id}">${rotulo}${nome}</label>
        <div class="entrada">
          <input type="number" id="${id}" inputmode="decimal" step="${c.passo ?? "any"}"
            ${c.min !== undefined ? `min="${c.min}"` : ""} ${c.max !== undefined ? `max="${c.max}"` : ""} required>
          ${c.unidade ? `<span class="unidade">${c.unidade}</span>` : ""}
        </div>
        ${c.min !== undefined && c.max !== undefined ? `<p class="limites">${fmt(c.min)} ${T("a", "to")} ${fmt(c.max)}</p>` : ""}`;
    } else {
      linha.innerHTML = `<label for="${id}">${rotulo}${nome}</label>
        <div class="entrada"><input type="text" id="${id}"></div>`;
    }
    if (ajuda) {
      definirAjuda(d.name, rotulo, ajuda);
      const r = document.createElement("div"), l = linha.querySelector("label");
      r.className = "rotulo";
      l.replaceWith(r);
      r.append(l, botaoAjuda(d.name));
    }
    const input = linha.querySelector("input");
    input.dataset.nome = d.name;
    input.dataset.tipo = d.type;
    if (["pes", "rodape", "rodape_h"].includes(d.name)) input.addEventListener("input", () => ajustarRodape(d.name));
    input.addEventListener("input", aoMudar);
    input.addEventListener("change", aoMudar);
    alvo.appendChild(linha);
  }
  if (!$("#campos-mais").children.length) $("#mais").hidden = true;
}

function preencher(v) {
  for (const input of document.querySelectorAll("#opcoes input[data-nome]")) {
    const x = v[input.dataset.nome];
    if (input.type === "checkbox") input.checked = !!x;
    else input.value = x;
  }
}

// Com rodapé, a estante precisa de pés mais altos do que ele e encosta à parede
const campoDe = (nome) => $(`#opcoes input[data-nome="${nome}"]`);
const FOLGA_RODAPE = 5;
function ajustarRodape(quem) {
  const r = campoDe("rodape"), h = campoDe("rodape_h"), pes = campoDe("pes"), ph = campoDe("pes_h");
  if (!r) return;
  if (quem === "pes" && !pes.checked) r.checked = false;
  if (quem === "rodape" && r.checked) { pes.checked = true; campoDe("parede_g").value = 0; }
  const min = r.checked && h.checkValidity() ? Number(h.value) + FOLGA_RODAPE : cfgCampos.pes_h.min;
  if ((quem === "rodape" || quem === "rodape_h") && r.checked && Number(ph.value) < min) ph.value = Math.min(min + 5, cfgCampos.pes_h.max);
  ph.min = min;
  ph.closest(".campo").querySelector(".limites").textContent = `${fmt(min)} ${T("a", "to")} ${fmt(cfgCampos.pes_h.max)}`;
}
function lerFormulario() {
  ajustarRodape();
  const v = { estilo: obterEstilo() };
  let valido = true;
  for (const input of document.querySelectorAll("#opcoes input[data-nome]")) {
    const nome = input.dataset.nome;
    const dono = input.closest(".campo").dataset.se;
    if (dono) {
      const ligado = !!$(`#opcoes input[data-nome="${dono}"]`)?.checked;
      input.closest(".campo").hidden = !ligado;
      if (!ligado && !input.checkValidity()) { v[nome] = defs.find((d) => d.name === nome).initial; continue; }
    }
    // um campo escondido (só da outra versão) não pode bloquear a página
    const so = input.closest(".campo").dataset.so;
    if (so && !so.split(" ").includes(v.estilo) && !input.checkValidity()) { v[nome] = defs.find((d) => d.name === nome).initial; continue; }
    if (input.dataset.tipo === "boolean") v[nome] = input.checked;
    else if (input.dataset.tipo === "number") {
      if (!validar(input)) valido = false;
      v[nome] = Number(input.value);
    } else v[nome] = input.value;
  }
  return valido ? v : null;
}

// Só os valores diferentes do modelo vão para o endereço (#W=500&N=2)
function guardarNoEndereco(v) {
  const q = new URLSearchParams();
  for (const d of defs) if (d.name in v && v[d.name] !== d.initial) q.set(d.name, v[d.name]);
  q.set("linhas", JSON.stringify(v.linhas));
  if (valores2) { q.set("largura2", valores2.largura_total); q.set("linhas2", JSON.stringify(valores2.linhas)); }
  if (escreverMedidas(medidasLoja) !== escreverMedidas(ORIGEM)) q.set("corte", escreverMedidas(medidasLoja));
  if (escreverPrecos(precos)) q.set("custos", escreverPrecos(precos));
  if (corAtual !== COR) q.set("cor", corAtual.slice(1));
  if (passo !== PASSOS[0]) q.set("passo", passo);
  history.replaceState(null, "", q.toString() ? `#${q}` : location.pathname + location.search);
}
function lerEndereco(base) {
  const v = { ...base };
  for (const [k, x] of new URLSearchParams(location.hash.slice(1))) {
    if (k === "linhas") { try { v.linhas = JSON.parse(x); } catch { /* ignora */ } continue; }
    const d = defs.find((d) => d.name === k);
    if (!d) continue;
    v[k] = d.type === "number" ? Number(x) : d.type === "boolean" ? x === "true" : x;
  }
  return v;
}

// Diz que campo está errado, em que passo e porquê: pode não ser o que está à vista
function avisarFora() {
  fora = true;
  const maus = [...document.querySelectorAll("#opcoes .campo.invalido")].filter((c) => c.querySelector("input[data-nome]"));
  for (const c of maus) { const d = c.closest("details"); if (d) d.open = true; }
  estado(maus.map((c) => `${nomePasso(c.closest("[data-passo]").dataset.passo)}, ${c.querySelector("label").textContent.trim()}: ${c.querySelector(".motivo").textContent}`).join(" "));
  $("#medidas").classList.add("antigas");   // são as da última estante válida
  bloquear();
}
function bloquear() {
  for (const e of document.querySelectorAll(".listas, .plano, .custos, #comprar")) e.classList.add("obsoleto");
  $("#zip").disabled = $("#csv").disabled = true;
}
let temporizador;
function aoMudar() {
  if (!defs.length) return;   // ainda a arrancar
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    const v = lerFormulario();
    const canto = $("#canto").checked, cantoBom = !canto || [$("#canto-ang"), $("#largura2")].map(validar).every(Boolean);
    if (!v || !cantoBom) { avisarFora(); return; }
    valores = valoresCompletos(v);
    editor.comp.largura_total = qual ? Number($("#largura2").value) : v.largura_total;
    editor.comp.altura_total = v.altura_total;
    editor.definirApoio(apoio(v));
    guardarNoEndereco(valores);
    atualizar();
  }, 350);
}

// ------------------------------------------------------------
// Pré-visualização: só corre a configuração mais recente
// ------------------------------------------------------------
let ocupado = false, deNovo = false;
let fora = false;   // há um campo inválido: as contas em curso não podem tapar a explicação
// As medidas por fora, como o modelo as escreve, mas sem esperar por ele
function mostrarMedidas() {
  const v = valores, { mods } = resolverLinhas(v.linhas, v.largura_total, v.altura_total);
  const larg = Math.max(...mods.map((m) => m.x + m.l)) - Math.min(...mods.map((m) => m.x));
  const alt = Math.max(...mods.map((m) => m.z + m.a)) + (v.pes ? v.pes_h : 0);
  const mods2 = valores2 && resolverLinhas(valores2.linhas, valores2.largura_total, valores2.altura_total).mods;
  const larg2 = mods2 ? ` + ${fmt(Math.max(...mods2.map((m) => m.x + m.l)))}` : "";
  $("#medidas").textContent = `${fmt(larg)}${larg2} × ${fmt(v.D)} × ${fmt(alt)} mm`;
  $("#medidas").classList.remove("antigas");
  // os pés somam-se à altura que se escreve nas Medidas
  $("#rotulo-altura").textContent = v.pes ? T("Altura sem os pés", "Height without feet") : T("Altura total", "Total height");
  $("#nota-pes").textContent = v.pes
    ? T(`Com os pés de ${fmt(v.pes_h)} mm, a estante fica com ${fmt(alt)} mm de altura.`, `With the ${fmt(v.pes_h)} mm feet, the shelf is ${fmt(alt)} mm tall.`)
    : T("A estante não tem pés. Se os escolheres, a altura deles soma-se a esta.", "The shelf has no feet. If you choose them, their height is added to this.");
  $("#mudar-pes").textContent = v.pes ? T("Mudar os pés", "Change the feet") : T("Escolher pés", "Choose feet");
}
$("#mudar-pes").onclick = () => irParaPasso("madeira");
async function atualizar() {
  fora = false;
  mostrarMedidas();
  estado(T("A calcular as listas…", "Working out the lists…"));
  const vq = (qual && valores2) || valores;
  simulador.definir(new Peso(vq, vq));
  resumir();
  if (passo === "cor") focarJunta();
  if (ocupado) { deNovo = true; return; }
  ocupado = true;
  try {
    do {
      deNovo = false;
      const v = { ...valores }, v2 = valores2 && { ...valores2 }, q = qual;
      const e1 = await correr(v, "tabuas", "/estante.echo");
      const e2 = v2 && !e1.falhou ? await correr(v2, "tabuas", "/estante.echo") : null;
      if (fora) return;
      const e = e2?.falhou ? e2 : e1;
      if (e.falhou) {
        const brutos = e.erros.filter((l) => l.startsWith("ERROR"));
        const quem = !v2 ? T("O modelo recusou esta estante", "The model rejected this shelf") : e === e2 ? T("O modelo recusou a segunda estante", "The model rejected the second shelf") : T("O modelo recusou a primeira estante", "The model rejected the first shelf");
        mostrarErro(`${quem}: ${brutos.map(erroLegivel).join("; ") || T("erro desconhecido", "unknown error")}`);
        editor.definirDestaques({ erro: (e === e2) === (q === 1) ? brutos.flatMap(modulosNaMensagem) : [] });
        const citados = brutos.some((l) => modulosNaMensagem(l).length);
        if (citados) ajudarNosModulos(v.costas && v.estilo === "tabuas" && brutos.some((l) => /conector de baixo/.test(l)));
        $("#avisos").hidden = true;
        estado(T("Corrige as medidas para continuar.", "Fix the measurements to continue."));
        bloquear();
        if (!deNovo) simulador.definir(null);
        continue;
      }
      mostrarErro("");
      for (const e of document.querySelectorAll(".listas, .plano, .custos, #comprar")) e.classList.remove("obsoleto");
      const partes = [lerEchos(e1.texto), ...(e2 ? [lerEchos(e2.texto)] : [])];
      const echos = e2 ? juntarEchos(...partes) : partes[0];
      const pecas = listaPecas(echos.impressao, cfgPecas, scadTexto, echos.contagens, v);
      ultimo = { valores: v, valores2: v2, echos, partes, pecas };
      mostrarListas(echos, pecas);
      editor.definirDestaques({ aviso: (partes[q] || partes[0]).avisos.flatMap(modulosNaMensagem) });
      vis.mostrarTabuas([...echos.tabuas, ...echos.barrotes], echos.cilindros, echos.etiquetas.PES?.[0] || 0);
      const canto = echos.etiquetas.CANTO?.[0];
      vis.mostrarSegunda(e2 && canto ? { tabuas: [...partes[1].tabuas, ...partes[1].barrotes], cilindros: partes[1].cilindros, lugar: lugarSegunda(canto[1], v.D, canto[0]) } : null);
      // o rodapé corre pelas duas paredes e acaba no canto delas, atrás das duas estantes
      const yr = v.parede ? -v.parede_g : 0, rod = (x0, x1) => ({ x0, x1, altura: v.rodape_h, espessura: v.rodape_g, y: yr, pes: v.pes_h });
      const comCanto = e2 && canto, ac = comCanto ? (canto[0] * Math.PI) / 180 : 0;
      const rc = comCanto ? (v.D - yr) / Math.tan(ac / 2) - Math.max(0, v.rodape_g / Math.tan(ac)) : 150;
      vis.mostrarRodape(v.rodape ? rod(-150, (comCanto ? canto[1] : v.largura_total) + rc) : null);
      vis.mostrarRodape(v.rodape && comCanto ? rod(-rc, v2.largura_total + 150) : null, vis.grupoRodape2);
      if (deNovo) continue;
      if (!$("#ver-conectores").checked) { vis.mostrarConectores(null); estado(T("Pronto.", "Ready.")); continue; }
      estado(T("A gerar os conectores para o 3D…", "Generating the connectors for the 3D view…"));
      const c = await correr(v, "conectores", "/conectores.stl");
      if (fora) return;
      if (deNovo) continue;
      if (c.falhou) { mostrarErro(`${T("Os conectores falharam", "The connectors failed")}: ${c.erros.map(erroLegivel).join("; ")}`); continue; }
      vis.mostrarConectores(c.ficheiro);
      const t0 = performance.now();
      if (v2) {
        const c2 = await correr(v2, "conectores", "/conectores.stl");
        if (fora) return;
        if (deNovo) continue;
        if (!c2.falhou) vis.mostrarConectores(c2.ficheiro, vis.grupoConectores2);
      }
      c.ms.correr += v2 ? performance.now() - t0 : 0;
      const s = fmt((c.ms.iniciar + c.ms.correr) / 1000);
      estado(T(`Pronto. Conectores gerados em ${s} s.`, `Ready. Connectors generated in ${s} s.`));
    } while (deNovo);
  } catch (err) {
    mostrarErro(doModelo(String(err.message || err)));
    estado(T("Falhou.", "Failed."));
  } finally {
    ocupado = false;
  }
}

// ------------------------------------------------------------
// Listas, tal como o modelo as escreve
// ------------------------------------------------------------
function celula(tr, texto, classe) {
  const td = document.createElement("td");
  td.textContent = texto;
  if (classe) td.className = classe;
  tr.appendChild(td);
  return td;
}

function mostrarListas(echos, pecas) {
  const { corte, parafusos, relatorio } = echos;
  const titulo = doModelo(corte.titulo || "").replace(/^[^(]*\((.*)\)$/, "$1");   // "LISTA DE CORTE (...)": o título já está na página
  $("#corte-titulo").textContent = titulo.charAt(0).toUpperCase() + titulo.slice(1);
  const tb = $("#corte tbody");
  tb.replaceChildren();
  const letras = comLetras(corte.pecas);
  for (const p of corte.pecas) {
    const tr = document.createElement("tr");
    celula(tr, letras.find((x) => x.a === p.a && x.b === p.b && eApoio(x) === eApoio(p)).letra, "letra");
    const nome = celula(tr, doModelo(p.nome));
    if (p.nota) { const s = document.createElement("small"); s.textContent = p.nota; nome.append(" ", s); }
    celula(tr, eApoio(p) ? fmt(p.a) : `${fmt(p.a)} × ${fmt(p.b)}`, "num");
    // formato antigo do modelo: quantidades por módulo
    celula(tr, corte.porModulo && corte.modulos ? p.qtd * corte.modulos : p.qtd, "num");
    tb.appendChild(tr);
  }
  $("#total-corte").textContent = corte.pecas.reduce((s, p) => s + p.qtd, 0);
  mostrarPlano();
  $("#corte-notas").textContent = corte.notas.map(doModelo).join(" ");
  const av = $("#avisos");
  const todosAvisos = [...corte.avisos, ...echos.avisos];
  av.hidden = !todosAvisos.length;
  av.replaceChildren(...todosAvisos.map((t) => {
    const p = document.createElement("p");
    const h = doModelo(legivel(t));
    p.textContent = h.charAt(0).toUpperCase() + h.slice(1);
    return p;
  }));

  const ti = $("#impressao tbody");
  ti.replaceChildren();
  let total = 0;
  for (const p of pecas) {
    const tr = document.createElement("tr");
    const nome = celula(tr, "");
    const code = document.createElement("code");
    code.textContent = `${p.part}.stl`;
    nome.append(code);
    const descricao = (EN && cfgPecas.find((x) => x.part === p.part)?.descricao_en) || p.descricao;
    if (descricao) { const s = document.createElement("small"); s.textContent = descricao; nome.append(s); }
    celula(tr, p.qtd ?? "—", "num");
    const acao = celula(tr, "", "num");
    if (p.qtd === 0) acao.textContent = T("não é precisa", "not needed");
    else {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "botao-leve";
      b.textContent = "STL";
      b.setAttribute("aria-label", `${T("Descarregar", "Download")} ${p.part}.stl`);
      b.onclick = () => descarregarPeca(p.part, b);
      acao.appendChild(b);
    }
    total += p.qtd || 0;
    ti.appendChild(tr);
  }
  $("#total-pecas").textContent = total;
  $("#zip-estado").textContent = "";
  $("#zip").disabled = false;
  $("#csv").disabled = !corte.pecas.length;

  const ul = $("#parafusos");
  ul.replaceChildren(...parafusos.map((l) => {
    const li = document.createElement("li");
    li.textContent = doModelo(l).replace(/^PARAFUSOS\b/i, "Parafusos").replace(/^CAPAS\b/i, "Capas");
    return li;
  }));
  $("#relatorio").textContent = relatorio.map(doModelo).join("\n");
}

// ------------------------------------------------------------
// Plano de corte: as medidas da loja vão no endereço (corte=2440x1220x3x2400) e no ficheiro
// ------------------------------------------------------------
let medidasLoja = lerMedidas(new URLSearchParams(location.hash.slice(1)).get("corte")) || { ...ORIGEM };
const CAMPOS_PLANO = { c: "#plano-c", l: "#plano-l", serra: "#plano-serra", apoio: "#plano-apoio" };
function definirMedidasLoja(m) {
  medidasLoja = m;
  for (const [k, s] of Object.entries(CAMPOS_PLANO)) $(s).value = m[k];
  for (const s of Object.values(CAMPOS_PLANO)) validar($(s));
  marcarPlaca();
}
function marcarPlaca() {
  for (const b of document.querySelectorAll("[data-placa]")) b.setAttribute("aria-pressed", b.dataset.placa === `${medidasLoja.c}x${medidasLoja.l}`);
}
definirMedidasLoja(medidasLoja);
function aoMudarPlano() {
  const m = Object.fromEntries(Object.entries(CAMPOS_PLANO).map(([k, s]) => {
    const i = $(s), ok = validar(i);
    return [k, ok ? Number(i.value) : NaN];
  }));
  if (Object.values(m).some(Number.isNaN)) return;
  medidasLoja = m;
  marcarPlaca();
  if (valores.linhas) guardarNoEndereco(valores);
  mostrarPlano();
}
for (const s of Object.values(CAMPOS_PLANO)) $(s).addEventListener("input", aoMudarPlano);
for (const b of document.querySelectorAll("[data-placa]")) b.onclick = () => {
  [$("#plano-c").value, $("#plano-l").value] = b.dataset.placa.split("x");
  aoMudarPlano();
};
function mostrarPlano() {
  if (!ultimo) return;
  const v = ultimo.valores, p = planoDeCorte(ultimo.echos.corte.pecas, medidasLoja), itens = compras(p, v), falta = grandes(p);
  ultimo.plano = p;
  const linha = (x) => { const li = document.createElement("li"), b = document.createElement("strong"); b.textContent = x.n; li.append(b, ` ${x.texto}`); return li; };
  $("#compras").replaceChildren(...itens.map(linha));
  $("#plano-area").textContent = area(p, v);
  const n = p.tabuas.cortadas + p.apoios.cortadas, total = p.letras.reduce((s, x) => s + x.qtd, 0);
  const uso = p.tabuas.n ? T(` e aproveitam ${Math.round(100 * p.tabuas.uso)} % das tábuas`, ` and use ${Math.round(100 * p.tabuas.uso)}% of the boards`) : "";
  $("#plano-nota").textContent = itens.length ? T(`${n === total ? `Dão as ${n} peças` : `Só dão ${n} das ${total} peças`} da lista de cortes${uso}. O veio fica ao comprido, e cada letra é uma peça da lista. Compra mais uma se quiseres margem para erros.`,
    `They give ${n === total ? `the ${n} pieces` : `only ${n} of the ${total} pieces`} in the cut list${uso}. The grain runs lengthwise, and each letter is a part in the list. Buy one extra if you want room for mistakes.`) : "";
  $("#na-loja").replaceChildren(...naLoja(p, v).map((x) => Object.assign(document.createElement("li"), { textContent: x })));
  $("#plano-erro").hidden = !falta;
  $("#plano-erro").textContent = falta;
  $("#plano-desenhos").replaceChildren(...desenhos(p, v).map((d) => {
    const f = document.createElement("figure"), q = document.createElement("figcaption");
    f.innerHTML = d.svg; q.textContent = `${d.qtd}×`;
    f.className = d.apoio ? "tabua apoio" : "tabua"; f.prepend(q);
    return f;
  }));
  // o mesmo, resumido, ao lado das escolhas
  const c = $("#comprar"), t = document.createElement("strong"), ul = document.createElement("ul"), b = document.createElement("button");
  t.textContent = T("Para comprar", "To buy");
  ul.append(...itens.map(linha));
  Object.assign(b, { type: "button", className: "mini mais", textContent: falta ? T("Há peças que não cabem: ver", "Some parts do not fit: see") : T("Ver o plano de corte", "See the cutting plan") });
  b.onclick = () => { $("#plano").scrollIntoView(); $("#t-plano").focus({ preventScroll: true }); };
  c.replaceChildren(t, ul, b);
  c.hidden = false;
  mostrarCustos();
  pesarFilamento();
}

// ------------------------------------------------------------
// Custos: os preços vão no endereço (custos=25x5.5x20x0.5) e no ficheiro
// ------------------------------------------------------------
let precos = lerPrecos(new URLSearchParams(location.hash.slice(1)).get("custos"));
const euros = (x) => x.toLocaleString(LOCAL, { style: "currency", currency: "EUR" });
const quilos = (g) => `${(g / 1000).toLocaleString(LOCAL, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg`;
function definirPrecos(p) {
  precos = p;
  for (const k of PRECOS) {
    const i = $(`#preco-${k}`);
    i.value = p[k] === null ? "" : p[k].toLocaleString(LOCAL, { useGrouping: false, minimumFractionDigits: Number.isInteger(p[k]) ? 0 : 2 });
    i.setCustomValidity("");
    validar(i);
  }
  $("#preco-por").value = p.porM2 ? "m2" : "tabua";
}
definirPrecos(precos);
$("#preco-por").onchange = (e) => {
  precos = { ...precos, porM2: e.target.value === "m2" };
  if (valores.linhas) guardarNoEndereco(valores);
  mostrarCustos();
};
for (const k of PRECOS) $(`#preco-${k}`).addEventListener("input", (e) => {
  const x = lerPreco(e.target.value);
  e.target.setCustomValidity(Number.isNaN(x) ? T("Escreve só o preço, por exemplo 12,50. Para milhares, não uses ponto.", "Type just the price, for example 12.50, with no thousands separator.") : "");
  precos = { ...precos, [k]: validar(e.target) ? x : null };   // um preço errado não entra no total
  if (valores.linhas) guardarNoEndereco(valores);
  mostrarCustos();
});
// Peso do filamento: o volume de cada peça vezes a quantidade. Usa os mesmos STL do ZIP
async function pesar(r) {
  if (r.gramas !== undefined) return;
  let cm3 = 0;
  for (const p of r.pecas) if (p.qtd > 0) cm3 += p.qtd * volumeStl((await gerarStl(r.valores, p.part)).bytes);
  r.gramas = cm3 * DENSIDADE;
}
function pesarFilamento() {
  const r = ultimo;
  if (passo !== "levar" || !r || r.gramas !== undefined) return;
  pesar(r).catch(() => { r.semPeso = true; }).finally(() => { if (r === ultimo) mostrarCustos(); });
}
const contaCustos = (r) => custos({ tabuas: r.plano.tabuas.n, m2: Math.round(100 * areaTabuas(r.plano)) / 100, apoios: r.plano.apoios.n, cortes: cortesNaLoja(r.plano).n, gramas: r.gramas ?? null }, precos);
// "4 tábuas", "2 cilindros", "18 cortes", "1,83 kg de filamento"
function quantia(k, n, v) {
  const um = n === 1;
  if (k === "tabua" && precos.porM2) return T(`${m2(n)} de tábua`, `${m2(n)} of board`);
  return k === "kg" ? T(`${quilos(n * 1000)} de filamento`, `${quilos(n * 1000)} of filament`)
    : `${n} ${{ tabua: T(um ? "tábua" : "tábuas", um ? "board" : "boards"), corte: T(um ? "corte" : "cortes", um ? "cut" : "cuts"),
      apoio: v.estilo === "barrotes" ? T(um ? "barrote" : "barrotes", um ? "batten" : "battens") : T(um ? "cilindro" : "cilindros", um ? "dowel" : "dowels") }[k]}`;
}
function linhasCusto(r) {
  return contaCustos(r).parcelas.filter((x) => x.valor !== null).map((x) => [`${quantia(x.k, x.qtd, r.valores)} × ${euros(x.preco)}`, euros(x.valor)]);
}
function notaCusto(r) {
  const c = contaCustos(r), nomes = { tabua: T("das tábuas", "the boards"), apoio: T("dos apoios", "the posts"), kg: T("do filamento", "the filament") };
  const lista = new Intl.ListFormat(LOCAL, { type: "conjunction" }).format(c.falta.map((k) => nomes[k]));
  return [
    c.falta.length && c.parcelas.length ? T(`O total ainda não conta com o preço ${lista}.`, `The total does not include the price of ${lista} yet.`) : "",
    c.aCalcular ? (r.semPeso ? T("Não consegui calcular o peso do filamento.", "The filament weight could not be worked out.") : T("A calcular o peso do filamento…", "Working out the filament weight…")) : "",
    (precos.porM2 ? r.plano.apoios.grandes.length : grandes(r.plano)) ? T("Há peças que não cabem nas tábuas escolhidas e não entram nesta conta.", "Some parts do not fit the chosen boards and are not counted here.") : "",
  ].filter(Boolean).join(" ");
}
function mostrarCustos() {
  const r = ultimo;
  if (!r?.plano) return;
  const { tabuas, apoios } = r.plano, m = medidasLoja, v = r.valores, c = contaCustos(r);
  $("#preco-tabua-qtd").textContent = precos.porM2 ? T(`${m2(areaTabuas(r.plano))}, sem desperdício`, `${m2(areaTabuas(r.plano))}, without waste`) : `${quantia("tabua", tabuas.n, v)}, ${fmt(m.c)} × ${fmt(m.l)} mm`;
  $("#preco-apoio-qtd").textContent = `${quantia("apoio", apoios.n, v)}, ${fmt(m.apoio)} mm`;
  $("#preco-corte-qtd").textContent = T(`${quantia("corte", cortesNaLoja(r.plano).n, v)} nas tábuas`, `${quantia("corte", cortesNaLoja(r.plano).n, v)} on the boards`);
  $("#preco-kg-qtd").textContent = r.gramas !== undefined ? T(`Até ${quilos(r.gramas)}`, `Up to ${quilos(r.gramas)}`) : r.semPeso ? "" : T("A calcular o peso…", "Working out the weight…");
  $("#conta").hidden = !c.parcelas.length;
  $("#conta tbody").replaceChildren(...linhasCusto(r).map(([a, b]) => { const tr = document.createElement("tr"); celula(tr, a); celula(tr, b, "num"); return tr; }));
  $("#custo-total").textContent = euros(c.total);
  $("#custo-nota").textContent = c.parcelas.length ? notaCusto(r) : T("Escreve um preço para veres a conta.", "Type a price to see the cost.");
}

// ------------------------------------------------------------
// STL
// ------------------------------------------------------------
async function gerarStl(todos, part) {
  const v = valoresPeca(todos);
  const k = chave(v) + "|" + part;
  if (cacheStl.has(k)) return cacheStl.get(k);
  const r = await correr(v, part, `/${part}.stl`);
  if (r.falhou) throw new Error(`${part}: ${r.erros.map(erroLegivel).join("; ") || T("sem geometria", "no geometry")}`);
  const res = { bytes: r.ficheiro, ms: r.ms.iniciar + r.ms.correr };
  cacheStl.set(k, res);
  return res;
}

function guardar(nome, bytes, tipo) {
  const url = URL.createObjectURL(new Blob([bytes], { type: tipo }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nome });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function descarregarPeca(part, botao) {
  if (!ultimo) return;
  const texto = botao.textContent;
  botao.disabled = true;
  botao.textContent = T("A gerar…", "Generating…");
  try {
    const { bytes, ms } = await gerarStl(ultimo.valores, part);
    guardar(`${part}.stl`, bytes, "model/stl");
    botao.textContent = `${fmt(ms / 1000)} s`;
    setTimeout(() => { botao.textContent = texto; }, 2500);
  } catch (e) {
    mostrarErro(doModelo(String(e.message || e)));
    botao.textContent = texto;
  } finally {
    botao.disabled = false;
  }
}

function nomeConjunto(v) {
  const versao = { tabuas: "", corridas: T("corridas_", "long_"), cilindros: T("cilindros_", "dowels_"), barrotes: T("barrotes_", "battens_") }[v.estilo];
  return `stant_${versao}${v.canto_ang ? T("canto_", "corner_") : ""}${v.largura_total}x${v.D}x${v.altura_total + (v.pes ? v.pes_h : 0)}_${v.t}mm`;
}

// Lista de corte em CSV: em português, separador ";" e vírgula decimal, como o Excel; em inglês, "," e ponto
function csvCorte(r) {
  const n = (x) => T(String(x).replace(".", ","), String(x)), sep = T(";", ",");
  const linhas = [T("peça;comprimento (veio) mm;largura mm;quantidade;espessura mm", "part,length (along grain) mm,width mm,quantity,thickness mm"),
    ...r.echos.corte.pecas.map((p) => [doModelo(p.nome), n(p.a), n(p.b),
      r.echos.corte.porModulo && r.echos.corte.modulos ? p.qtd * r.echos.corte.modulos : p.qtd, n(/^cilindro/.test(p.nome) ? p.b : /^barrote/.test(p.nome) ? r.valores.bar_x : r.valores.t)].join(sep))];
  return "\ufeff" + linhas.join("\r\n") + "\r\n";
}
$("#csv").onclick = () => { if (ultimo) guardar(`${nomeConjunto(ultimo.valores)}_${T("corte", "cut-list")}.csv`, new TextEncoder().encode(csvCorte(ultimo)), "text/csv"); };

function textoLeia(r) {
  const linhas = [
    T("STANT, estante modular: conectores para imprimir", "STANT, modular shelf: connectors to print"),
    `${T("Um projecto de", "A project by")} Pedro Candeias, https://github.com/pedrocandeias/estante-modular`,
    `${T("Licença CC BY 4.0", "CC BY 4.0 licence")}: https://creativecommons.org/licenses/by/4.0/`,
    "",
    ...r.echos.relatorio.map(doModelo),
    T("PARA COMPRAR", "TO BUY"),
    ...compras(r.plano, r.valores).map((x) => `  ${x.n} ${x.texto}`),
    ...(grandes(r.plano) ? [`  ${grandes(r.plano)}`] : []),
    `  ${area(r.plano, r.valores)}`,
    T("  Se pedires o corte à loja:", "  If you ask the shop to cut it:"),
    ...naLoja(r.plano, r.valores).map((x) => `  ${x}`),
    T("  O plano de corte está no guia de montagem.", "  The cutting plan is in the assembly guide."),
    "",
    ...(linhasCusto(r).length ? [T("CUSTO (estimativa, com os preços que escreveste)", "COST (estimate, with the prices you typed)"),
      ...linhasCusto(r).map(([a, b]) => `  ${a} = ${b}`), `  ${T("Total", "Total")}: ${euros(contaCustos(r).total)}`, ...(notaCusto(r) ? [`  ${notaCusto(r)}`] : []), ""] : []),
    `${T("Cor dos conectores", "Connector colour")}: ${nomeCor()}${nomeCor() === corAtual ? "" : ` (${corAtual})`}`,
    "",
    `${T("PESO (estimativa)", "WEIGHT (estimate)")}: ${resumoPeso(new Peso(r.valores, r.valores))}`,
    ...(r.valores2 ? [`${T("PESO da segunda estante", "WEIGHT of the second shelf")}: ${resumoPeso(new Peso(r.valores2, r.valores2))}`] : []),
    "",
    `${T("Guia de montagem", "Assembly guide")}: ${enderecoGuia()}`,
    "",
    T("Parâmetros usados (openscad -D ...):", "Parameters used (openscad -D ...):"),
    ...Object.entries(r.valores).map(([k, x]) => `  ${k} = ${JSON.stringify(x)}`),
    ...(r.valores2 ? [T("  Segunda estante: os mesmos, com", "  Second shelf: the same, with"), ...["canto_ang", "largura_total", "linhas"].map((k) => `  ${k} = ${JSON.stringify(r.valores2[k])}`)] : []),
    "",
    `${T("Gerado em", "Generated on")} ${new Date().toLocaleString(LOCAL)} ${T("por", "by")} ${location.href}`,
  ];
  return linhas.join("\n") + "\n";
}

// Guardar a configuração num ficheiro e continuar mais tarde, neste ou noutro computador
const segundaDe = (v2) => (v2 ? { largura_total: v2.largura_total, linhas: v2.linhas } : undefined);
const configuracao = (v, v2 = valores2) => new TextEncoder().encode(escrever({ valores: v, segunda: segundaDe(v2), cor: corAtual, passo, corte: escreverMedidas(medidasLoja), custos: escreverPrecos(precos) }));
$("#guardar").onclick = () => {
  const f = lerFormulario();
  if (!f) { avisarFora(); $("#ficheiro-estado").textContent = T("Corrige os valores fora dos limites antes de guardar.", "Fix the values out of range before saving."); return; }
  const v = valoresCompletos(f), nome = `${nomeConjunto(v)}.json`;
  guardar(nome, configuracao(v), "application/json");
  $("#ficheiro-estado").textContent = `${T("Guardado em", "Saved as")} ${nome}`;
};
$("#abrir").onclick = () => $("#ficheiro").click();
$("#ficheiro").onchange = async (e) => {
  const [f] = e.target.files;
  e.target.value = "";   // para poder abrir o mesmo outra vez
  if (!f) return;
  const r = f.size < 1e6 ? ler(await f.text().catch(() => ""), defs) : null;
  if (!r) { $("#ficheiro-estado").textContent = T(`${f.name} não é uma configuração do STANT.`, `${f.name} is not a STANT configuration.`); return; }
  const v = { ...origem, ...r.valores };
  definirEstilo(v.estilo);
  disposicoes();
  definirCor(r.cor || COR);
  definirMedidasLoja(lerMedidas(r.corte) || { ...ORIGEM });
  definirPrecos(lerPrecos(r.custos));
  preencher(v);
  qual = 0;
  ligarCanto(v.canto_ang > 0 && !!r.segunda, v.canto_ang, r.segunda ? { ...r.segunda, altura_total: v.altura_total } : null);
  definirComposicao({ largura_total: v.largura_total, altura_total: v.altura_total, linhas: v.linhas });
  irParaPasso(PASSOS.includes(r.passo) ? r.passo : PASSOS[0]);
  $("#ficheiro-estado").textContent = `${T("Aberto:", "Opened:")} ${f.name}`;
};

$("#zip").onclick = async () => {
  if (!ultimo) return;
  const r = ultimo;
  const botao = $("#zip");
  const pecas = r.pecas.filter((p) => p.qtd !== 0);
  botao.disabled = true;
  const t0 = performance.now();
  try {
    const ficheiros = {};
    for (const [i, p] of pecas.entries()) {
      $("#zip-estado").textContent = `${T("A gerar", "Generating")} ${p.part}.stl (${i + 1} ${T("de", "of")} ${pecas.length})…`;
      ficheiros[`${p.part}.stl`] = (await gerarStl(r.valores, p.part)).bytes;
    }
    await pesar(r);
    ficheiros[T("LEIA-ME.txt", "README.txt")] = new TextEncoder().encode(textoLeia(r));
    ficheiros[T("lista-de-corte.csv", "cut-list.csv")] = new TextEncoder().encode(csvCorte(r));
    ficheiros[T("configuracao.json", "configuration.json")] = configuracao(r.valores, r.valores2);
    const zip = zipSync(ficheiros, { level: 6 });
    guardar(`${nomeConjunto(r.valores)}.zip`, zip, "application/zip");
    $("#zip-estado").textContent = `${pecas.length} ${T("STL gerados em", "STL files generated in")} ${fmt((performance.now() - t0) / 1000)} s.`;
  } catch (e) {
    mostrarErro(doModelo(String(e.message || e)));
    $("#zip-estado").textContent = "";
  } finally {
    botao.disabled = false;
  }
};

// ------------------------------------------------------------
// Arranque
// ------------------------------------------------------------
async function arrancar() {
  try {
    const [scad, pecasJson, paramJson] = await Promise.all([
      // no GitHub Pages o .scad é copiado para o site; localmente lê-se o da raiz
      buscarTexto(["estante.scad", "../estante.scad"]),
      fetch("pecas.json").then((r) => r.json()),
      fetch("parametros.json").then((r) => r.json()),
    ]);
    scadTexto = scad.texto;
    cfgPecas = pecasJson.pecas || [];
    cfgCampos = paramJson.campos || {};
    fetch("versao.json").then((r) => (r.ok ? r.json() : null)).then((v) => {
      if (v?.commit) $("#versao").textContent = `${T("Versão", "Version")} ${v.commit.slice(0, 7)}${T(" de ", ", ")}${v.data}.`;
    }).catch(() => {});

    await pedir({ tipo: "scad", texto: scadTexto });
    estado(T("A carregar o OpenSCAD (cerca de 4 MB, só da primeira vez)…", "Loading OpenSCAD (about 4 MB, first time only)…"));
    await pedir({ tipo: "iniciar" });
    const p = await correr({}, "tabuas", "/estante.param");
    if (p.falhou) throw new Error(`${T("não consegui ler os parâmetros do modelo", "could not read the model parameters")}: ${p.erros.join("; ")}`);
    defs = lerParametros(p.texto);
    construirFormulario(paramJson);
    const ocultos = paramJson.ocultos || [];
    const omissao = Object.fromEntries(defs.filter((d) => !ocultos.includes(d.name) || ["largura_total", "altura_total"].includes(d.name)).map((d) => [d.name, d.initial]));
    origem = { ...omissao, estilo: "tabuas" };
    // A composição por omissão é a do modelo, uma por versão. O customizer não exporta
    // listas de listas, por isso o modelo escreve-a num echo "COMPOSICAO" [largura,
    // altura, linhas]. Sem ele (linhas vazias), o estante.scad faz uma grelha N x R.
    const ini = Object.fromEntries(defs.map((d) => [d.name, d.initial]));
    for (const estilo of VERSOES) {
      const eco = await correr({ estilo }, "tabuas", "/estante.echo");
      const [lt, at, ls] = (!eco.falhou && lerEchos(eco.texto).etiquetas.COMPOSICAO?.[0]) || [];
      compModelo[estilo] = ls ? { largura_total: lt, altura_total: at, linhas: ls }
                              : grelha(ini.N ?? 3, ini.R ?? 3, ini.W ?? 400, ini.H ?? 400);
    }
    // Repõe as medidas e a cor, mas não muda de versão
    $("#repor").onclick = () => {
      if (!confirm(T("Começar de novo? As medidas, os módulos e a cor voltam ao início. Se quiseres ficar com esta estante, guarda-a primeiro.", "Start over? The measurements, modules and colour go back to the beginning. To keep this shelf, save it first."))) return;
      definirCor(COR); definirMedidasLoja({ ...ORIGEM }); definirPrecos({ ...SEM_PRECOS }); preencher(omissao); qual = 0; comps[1] = null; ligarCanto(false, 90); definirComposicao(compModelo[obterEstilo()]); irParaPasso(PASSOS[0]);
    };
    const pedido = escolhido ?? new URLSearchParams(location.hash.slice(1)).get("estilo") ?? ini.estilo;
    definirEstilo(pedido);
    disposicoes();
    Object.assign(omissao, compModelo[obterEstilo()]);
    const v0 = { ...lerEndereco(omissao), estilo: obterEstilo() };
    preencher(v0);
    editor.definirApoio(apoio(v0));
    editor.definir({ largura_total: v0.largura_total, altura_total: v0.altura_total, linhas: v0.linhas });
    {
      const h = new URLSearchParams(location.hash.slice(1));
      let l2 = null;
      try { l2 = JSON.parse(h.get("linhas2")); } catch { /* ignora */ }
      const bom = Array.isArray(l2) && l2.length && l2.every((l) => Array.isArray(l) && Array.isArray(l[1]));
      if (v0.canto_ang > 0) ligarCanto(true, v0.canto_ang, bom ? { largura_total: Number(h.get("largura2")) || SEGUNDA, altura_total: v0.altura_total, linhas: l2 } : segundaDeOrigem(v0, Number(h.get("largura2")) || SEGUNDA));
    }
    $("#guardar").disabled = $("#abrir").disabled = $("#partilhar").disabled = $("#repor").disabled = false;
    montarPartilha(() => T(`Estante STANT de ${$("#medidas").textContent}`, `STANT shelf, ${$("#medidas").textContent}`));
    const f = lerFormulario();
    if (!f) avisarFora();
    else { valores = valoresCompletos(f); atualizar(); }
  } catch (e) {
    mostrarErro(`${T("Não foi possível arrancar", "Could not start")}: ${doModelo(String(e.message || e))}`);
    estado(T("Falhou.", "Failed."));
  }
}
irParaPasso(new URLSearchParams(location.hash.slice(1)).get("passo") || PASSOS[0], false);
arrancar();

// O endereço (#...) guarda a estante: os botões descem a página sem o alterar
function irParaConfigurador() {
  $("#configurador").scrollIntoView();
  $("#configurador").focus({ preventScroll: true });
}
if (partilhada) irParaConfigurador();   // quem recebe a ligação vem ver a estante
$("#comecar").onclick = (e) => { e.preventDefault(); irParaConfigurador(); };
for (const b of document.querySelectorAll("button[data-ver]")) b.onclick = () => {
  $(`#estilo input[value="${b.dataset.ver}"]`).click();
  if ("ir" in b.dataset) { irParaPasso("cor", false); irParaConfigurador(); }   // o tipo já está escolhido
};
// As imagens de abertura das outras versões só se pedem depois de a página estar pronta
const outrasCenas = () => { for (const i of document.querySelectorAll("img[data-srcset]")) { i.srcset = i.dataset.srcset; i.src = i.dataset.src; } };
if (document.readyState === "complete") outrasCenas(); else addEventListener("load", outrasCenas);

// O guia de montagem desenha a estante que está no endereço
for (const a of document.querySelectorAll(".ir-guia")) a.addEventListener("click", () => { a.href = enderecoGuia(); });
function enderecoGuia() { return new URL(`guia.html?lang=${T("pt", "en")}${location.hash}`, location.href).href; }

// Para testes automáticos (browser headless)
window.configurador = { correr, gerarStl, get ultimo() { return ultimo; } };
