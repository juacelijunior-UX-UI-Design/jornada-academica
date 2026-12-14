// Perfis do painel: um só lugar define quem vê o quê (cliente e servidor).
export const PERFIS = {
  administrador: "Administrador",
  suporte: "Suporte",
  professor: "Professor",
  avaliador: "Avaliador",
  monitor: "Monitor de Frequência",
  aluno: "Aluno",
  participante: "Participante",
  visitante: "Sem perfil",
};

export const PERFIS_EQUIPE = ["administrador", "suporte", "professor", "avaliador", "monitor"];
// Visão geral: só administração e suporte (o professor só avalia submissões; o monitor só faz presença).
export const PERFIS_GESTAO = ["administrador", "suporte"];
// Evento encerrado: o painel administrativo fica só com administração e suporte.
// Professores, avaliadores e monitores continuam cadastrados na equipe, mas não entram mais no painel.
export const PERFIS_PAINEL = PERFIS_GESTAO;
export const temPainel = (perfil) => PERFIS_PAINEL.includes(perfil);
// Aba Inscrições: o professor entra, mas só na parte de Submissões (ver o trabalho, aprovar ou negar e marcar apresentação).
export const PERFIS_INSCRICAO = PERFIS_PAINEL;
// Participantes (ouvintes) e edição dos dados pessoais dos inscritos: só administração e suporte.
export const PERFIS_PARTICIPANTES = ["administrador", "suporte"];
// Quem aprova ou nega as submissões.
export const PERFIS_AVALIACAO = PERFIS_PAINEL;
// Fichas de avaliação: professores e avaliadores (banca externa) preenchem; gestão acompanha.
export const PERFIS_FICHAS = PERFIS_PAINEL;
// Quem preenche fichas como avaliador (aparece no seletor da gestão).
export const PERFIS_AVALIADORES = ["professor", "avaliador"];
// Marcar que o trabalho foi apresentado (certificado de 20 h): administração, suporte e professor.
// O professor não edita nem exclui inscrições.
export const PERFIS_APRESENTACAO = PERFIS_PAINEL;
export const PERFIS_CHAMADA = PERFIS_PAINEL;
export const PERFIS_CONFIG = ["administrador", "suporte"];

// A ordem aqui é a ordem do menu; `grupo` separa o menu em blocos.
export const GRUPOS_PAINEL = { inicio: "Início", evento: "Evento", admin: "Administração" };

export const SECOES_PAINEL = [
  {
    id: "visao",
    titulo: "Visão geral",
    to: "/painel",
    grupo: "inicio",
    perfis: PERFIS_GESTAO,
    resumo: "Números do evento, pendências e atalhos.",
  },
  {
    id: "inscricoes",
    titulo: "Inscrições",
    to: "/painel/inscricoes",
    grupo: "evento",
    // Durante o evento o professor vê só as Fichas de avaliação (a aba Inscrições fica com gestão).
    perfis: PERFIS_GESTAO,
    resumo: "Submissões, avaliação dos trabalhos, apresentações e participantes.",
  },
  {
    id: "fichas",
    titulo: "Fichas de avaliação",
    curto: "Fichas",
    to: "/painel/fichas",
    grupo: "evento",
    perfis: PERFIS_FICHAS,
    // Quem tem a permissão extra "ver_notas" (ex.: uma professora) só consulta o Ranking, sem editar.
    permissao: "ver_notas",
    resumo: "Ficha de cada trabalho com notas de 0 a 10 por critério e total somado automaticamente.",
  },
  {
    id: "correcoes",
    titulo: "Correções de trabalhos",
    curto: "Correções",
    to: "/painel/correcoes",
    grupo: "evento",
    perfis: PERFIS_GESTAO,
    resumo: "Pedidos de quem submeteu para corrigir título, apresentador ou coautores antes do certificado.",
  },
  {
    id: "checkin",
    titulo: "Check-in por QR",
    curto: "Check-in",
    to: "/painel/checkin",
    grupo: "evento",
    perfis: PERFIS_CHAMADA,
    permissao: "checkin",
    resumo: "Leia o QR Code do ingresso e registre a presença.",
  },
  {
    id: "chamada",
    titulo: "Chamada",
    to: "/painel/chamada",
    grupo: "evento",
    perfis: PERFIS_CHAMADA,
    resumo: "Marque a presença por atividade, pela lista de nomes.",
  },
  {
    id: "monitores",
    titulo: "Monitores",
    to: "/painel/monitores",
    grupo: "evento",
    perfis: ["administrador"],
    // Além do administrador, quem tem a permissão extra "valida_monitores" na Equipe.
    permissao: "valida_monitores",
    resumo: "Aprove os pedidos de monitor e confirme quem prestou serviço (certificado de organização, 30 h).",
  },
  {
    id: "metricas",
    titulo: "Métricas",
    to: "/painel/metricas",
    grupo: "admin",
    perfis: ["administrador"],
    resumo: "Inscrições por dia, áreas e professores avaliando em tempo real.",
  },
  {
    id: "configuracoes",
    titulo: "Configurações e certificados",
    curto: "Configurações",
    to: "/painel/configuracoes",
    grupo: "admin",
    perfis: PERFIS_CONFIG,
    resumo: "Regra de aprovação, datas, assinaturas e emissão.",
  },
  {
    id: "usuarios",
    titulo: "Usuários e perfis",
    curto: "Usuários",
    to: "/painel/usuarios",
    grupo: "admin",
    perfis: ["administrador"],
    resumo: "Inscrições de monitores, equipe e contas do site.",
  },
];

export const podeAcessar = (perfil, secao, permissoes = []) => {
  const s = SECOES_PAINEL.find((x) => x.id === secao);
  if (!s || !perfil) return false;
  if (temPainel(perfil) && s.perfis.includes(perfil)) return true;
  return Boolean(s.permissao && (permissoes || []).includes(s.permissao));
};

// Entra no painel: administração e suporte, ou quem recebeu a permissão extra de consultar as notas.
export const entraNoPainel = (perfil, permissoes = []) => temPainel(perfil) || (permissoes || []).includes("ver_notas");

export const ehEquipe = (perfil) => PERFIS_EQUIPE.includes(perfil);

// Seção do painel de um endereço (/painel/inscricoes -> "inscricoes").
export function secaoDaRota(caminho) {
  const limpo = String(caminho || "").replace(/\/+$/, "");
  const achada = [...SECOES_PAINEL]
    .sort((a, b) => b.to.length - a.to.length)
    .find((s) => limpo === s.to || limpo.startsWith(`${s.to}/`));
  return achada?.id ?? null;
}

// Primeira seção liberada para o perfil (para onde ele vai ao abrir o painel).
// Professores e avaliadores caem direto nas Fichas de avaliação.
export const primeiraSecao = (perfil, permissoes = []) => {
  if (!entraNoPainel(perfil, permissoes)) return null;
  return SECOES_PAINEL.find((s) => podeAcessar(perfil, s.id, permissoes)) ?? null;
};

// Certificado de organização do evento (monitores que prestaram serviço).
export const CARGA_HORARIA_ORGANIZACAO = 30;