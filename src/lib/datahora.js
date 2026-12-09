// Horários gravados no banco chegam sem fuso (ex.: "2026-12-09T13:18:16"), mas estão em UTC.
// Lidos direto no navegador eles seriam tratados como hora local e apareceriam 3 horas adiantados;
// aqui o texto é marcado como UTC antes de ser mostrado no horário do evento.
export const FUSO = "America/Fortaleza";

export function instante(valor) {
  if (!valor) return null;
  if (valor instanceof Date) return valor;
  const texto = String(valor).trim();
  const data = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(texto) ? texto : `${texto}Z`);
  return Number.isNaN(data.getTime()) ? null : data;
}

export const formatarHora = (valor, opcoes = {}) => {
  const d = instante(valor);
  return d ? d.toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", ...opcoes }) : "";
};

export const formatarDia = (valor) => {
  const d = instante(valor);
  return d ? d.toLocaleDateString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" }) : "";
};

export const formatarDataHora = (valor, opcoes = {}) => {
  const d = instante(valor);
  return d
    ? d.toLocaleString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", ...opcoes })
    : "";
};