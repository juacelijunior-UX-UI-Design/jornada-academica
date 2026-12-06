// Ficha de avaliação de trabalhos científicos (Comissão Científica). Mesmos critérios do modelo em Word.
export const CRITERIOS_FICHA = [
  { titulo: "Relevância científica", texto: "Importância do tema, pertinência para a área e potencial contribuição para o conhecimento ou prática." },
  { titulo: "Originalidade e contribuição", texto: "Diferencial da abordagem, contribuição, perspectiva ou síntese apresentada, considerando a modalidade do trabalho." },
  { titulo: "Clareza da introdução", texto: "Contextualização do tema, apresentação do problema e justificativa/fundamentação inicial." },
  { titulo: "Adequação do objetivo", texto: "Objetivo claro, coerente, delimitado e compatível com o tema e o tipo de estudo." },
  { titulo: "Qualidade metodológica", texto: "Adequação do método ao objetivo; descrição suficiente e coerente dos procedimentos adotados." },
  { titulo: "Resultados e discussão", texto: "Clareza e consistência dos achados ou argumentos; interpretação e discussão fundamentadas, quando aplicáveis." },
  { titulo: "Conclusão", texto: "Conclusão coerente com o objetivo e sustentada pelo conteúdo apresentado, sem extrapolações indevidas." },
  { titulo: "Fundamentação científica", texto: "Pertinência, qualidade e adequação das fontes/referências e do embasamento científico." },
  { titulo: "Organização e qualidade textual", texto: "Estrutura, coesão, clareza, linguagem científica e legibilidade." },
  { titulo: "Adequação às normas", texto: "Atendimento às instruções, formato, estrutura e requisitos estabelecidos pela organização do evento." },
];

export const REFERENCIA_NOTAS = [
  { nota: "0", texto: "Critério ausente ou não apresentado" },
  { nota: "1–2", texto: "Muito insuficiente" },
  { nota: "3–4", texto: "Insuficiente" },
  { nota: "5–6", texto: "Regular" },
  { nota: "7–8", texto: "Bom" },
  { nota: "9", texto: "Muito bom" },
  { nota: "10", texto: "Excelente" },
];

export const NOTA_MAXIMA_FICHA = CRITERIOS_FICHA.length * 10;

// Nota válida: de 0 a 10, em passos de 0,5. Vazio = null.
export function normalizarNota(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 10) return undefined;
  return Math.round(n * 2) / 2;
}

export const somaNotas = (notas) => (notas || []).reduce((s, n) => s + (typeof n === "number" ? n : 0), 0);
export const notasCompletas = (notas) =>
  (notas || []).length === CRITERIOS_FICHA.length && notas.every((n) => typeof n === "number");
export const formatarNota = (n) =>
  typeof n === "number" ? n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—";

// Chave de um avaliador sem conta no site (ex.: banca externa): "externo:<nome-normalizado>".
export const chaveExterno = (nome) =>
  `externo:${String(nome || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)}`;
