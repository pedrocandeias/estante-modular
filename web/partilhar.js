// Partilhar a estante: a ligação leva-a toda. Vai em "?..." e não em "#...", porque algumas redes
// sociais cortam o que vem depois do "#"; ao abrir, a página volta a pô-la no "#".
import { T } from "./idioma.js";

// Uma ligação partilhada: passa os parâmetros para o # e diz que assim foi
export function receber(loc = location, hist = history) {
  const q = new URLSearchParams(loc.search);
  if (!q.has("linhas")) return false;
  const lang = q.get("lang"), h = new URLSearchParams();
  for (const [k, x] of q) if (/^\w+$/.test(k) && k !== "lang" && !/^(utm_|fbclid|gclid)/.test(k)) h.set(k, x);
  hist.replaceState(null, "", `${loc.pathname}${lang ? `?lang=${lang}` : ""}#${h}`);
  return true;
}
export function ligacao(loc = location, lang = T("pt", "en")) {
  const q = new URLSearchParams(loc.hash.slice(1));
  q.set("passo", "levar");
  q.set("lang", lang);
  return `${loc.origin}${loc.pathname}?${q}`;
}

export const REDES = [
  ["WhatsApp", (u, t) => `https://wa.me/?text=${t}%20${u}`],
  [T("Email", "Email"), (u, t, corpo) => `mailto:?subject=${t}&body=${corpo}%0A%0A${u}`],
  ["Telegram", (u, t) => `https://t.me/share/url?url=${u}&text=${t}`],
  ["Facebook", (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`],
  ["LinkedIn", (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
  ["X", (u, t) => `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
];

// titulo(): o texto que acompanha a ligação, com as medidas da estante
export function montarPartilha(titulo) {
  const $ = (s) => document.querySelector(s), caixa = $("#partilha"), estado = (t) => { $("#partilha-estado").textContent = t; };
  const copiar = async () => {
    const campo = $("#partilha-url");
    try { await navigator.clipboard.writeText(campo.value); } catch { campo.select(); if (!document.execCommand("copy")) { estado(T("Copia a ligação à mão, com Ctrl+C.", "Copy the link by hand, with Ctrl+C.")); return; } }
    estado(T("Ligação copiada.", "Link copied."));
  };
  $("#partilha-copiar").onclick = copiar;
  $("#partilha-fechar").onclick = () => caixa.close();
  caixa.addEventListener("click", (e) => { if (e.target === caixa) caixa.close(); });
  $("#partilhar").onclick = () => {
    const url = ligacao(), texto = titulo(), c = encodeURIComponent;
    $("#partilha-url").value = url;
    estado("");
    const botoes = REDES.map(([nome, f]) => {
      const a = Object.assign(document.createElement("a"), { className: "botao-leve", textContent: nome, href: f(c(url), c(texto), c(T("Desenhei esta estante no STANT. Podes vê-la em 3D e mudá-la aqui:", "I designed this shelf with STANT. You can see it in 3D and change it here:"))) });
      if (!a.href.startsWith("mailto:")) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
      return a;
    });
    if (navigator.share) {   // o menu de partilha do telemóvel ou do computador
      const b = Object.assign(document.createElement("button"), { type: "button", className: "botao-leve", textContent: T("Outras aplicações…", "Other apps…") });
      b.onclick = () => navigator.share({ title: texto, text: texto, url }).catch((e) => { if (e.name !== "AbortError") estado(T("Não foi possível abrir o menu de partilha.", "Could not open the share menu.")); });
      botoes.push(b);
    }
    $("#redes").replaceChildren(...botoes);
    caixa.showModal();
  };
}
