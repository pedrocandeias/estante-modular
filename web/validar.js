// Explica porque é que o valor de um campo numérico não serve. Devolve "" se servir.
// c = {valor (texto do campo), ilegivel (o navegador não o leu como número), min, max, passo}
import { LOCAL, T } from "./idioma.js";

const fmt = (n) => Number(n).toLocaleString(LOCAL, { useGrouping: "min2", maximumFractionDigits: 3 });

export function motivo({ valor, ilegivel = false, min = -Infinity, max = Infinity, passo = 0, unidade = "" }) {
  const u = unidade ? ` ${unidade}` : "";
  if (ilegivel) return T(`Não consigo ler este valor. Escreve só o número, sem espaços nem letras.`, `This value cannot be read. Type just the number, with no spaces or letters.`);
  if (valor === "") return T("Falta escrever um número.", "Type a number here.");
  const n = Number(valor);
  // "2.100" é dois mil e cem para quem escreve, mas 2,1 para o navegador
  if (n < min && /^\d{1,3}[.,]\d{3}$/.test(valor) && n * 1000 >= min && n * 1000 <= max)
    return T(`Lido como ${fmt(n)}${u}. Escreve ${Math.round(n * 1000)}, sem ponto nem vírgula.`, `Read as ${fmt(n)}${u}. Type ${Math.round(n * 1000)}, with no point or comma.`);
  if (n < min) return T(`${fmt(n)}${u} é pouco: o mínimo é ${fmt(min)}${u}.`, `${fmt(n)}${u} is too small: the minimum is ${fmt(min)}${u}.`);
  if (n > max) return T(`${fmt(n)}${u} é demasiado: o máximo é ${fmt(max)}${u}.`, `${fmt(n)}${u} is too large: the maximum is ${fmt(max)}${u}.`);
  if (passo > 0) {
    const k = (n - (Number.isFinite(min) ? min : 0)) / passo;
    if (Math.abs(k - Math.round(k)) > 1e-6)
      return passo === 1 ? T("Usa um número inteiro, sem casas decimais.", "Use a whole number, with no decimals.")
                         : T(`Usa um valor de ${fmt(passo)} em ${fmt(passo)}${u}.`, `Use a value in steps of ${fmt(passo)}${u}.`);
  }
  return "";
}

const num = (x, d) => (x === "" || x === "any" ? d : Number(x));

// Assinala o campo e escreve o motivo por baixo dele. Devolve true se o valor servir.
export function validar(input) {
  const campo = input.closest(".campo");
  const texto = input.checkValidity() ? "" : motivo({
    valor: input.value, ilegivel: input.validity.badInput, min: num(input.min, -Infinity), max: num(input.max, Infinity),
    passo: num(input.step, 0), unidade: campo.querySelector(".unidade")?.textContent || "",
  }) || input.validationMessage;
  let p = campo.querySelector(".motivo");
  if (texto && !p) {
    p = document.createElement("p");
    p.className = "motivo";
    p.id = `motivo-${input.id}`;
    campo.append(p);
  }
  if (p) { p.textContent = texto; p.hidden = !texto; }
  campo.classList.toggle("invalido", !!texto);
  if (texto) { input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", p.id); }
  else { input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby"); }
  return !texto;
}
