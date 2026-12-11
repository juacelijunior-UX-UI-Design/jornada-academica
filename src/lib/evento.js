// Dados fixos do evento (equivalente ao js/config.js do projeto original).
export const EVENTO = {
  nome: "VI Jornada Acadêmica da Uninassau Teresina",
  nomeCurto: "VI Jornada Acadêmica",
  instituicao: "UNINASSAU Teresina · Piauí",
  datas: "09 e 10/12/2026",
  inscricoes: "Inscrições de 16 a 30/11/2026",
  local: "UNINASSAU Teresina - PI",
  lema: "Conhecimento que conecta pessoas e transforma realidades.",
};

export const RESUMO_MAX = 2000;

// Data mínima de liberação dos certificados (participantes e apresentadores), às 00:01 de Brasília.
// Nada no painel (data configurada ou modo de teste) libera os certificados antes disso.
export const DATA_LIBERACAO_CERTIFICADOS = "2026-12-14";
// Carga horária do certificado:
// - submeteu trabalho (aluno da instituição ou público externo) E a equipe marcou "Apresentou": 20 horas;
// - submeteu mas não apresentou (com presença registrada): 4 horas, como participante;
// - inscrição só como participante (ouvinte, sem trabalho): 4 horas.
// Instituição de quem se inscreve como "aluno da instituição".
export const INSTITUICAO_ALUNO = "Uninassau";

export const CARGA_HORARIA_APRESENTACAO = 20;
export const CARGA_HORARIA_PARTICIPANTE = 4;

export const ehSubmissao = (p) => Boolean(p) && p.tipo !== "participante";
export const apresentouTrabalho = (p) => ehSubmissao(p) && p.apresentou === true;

export const cargaHorariaCertificado = (p) =>
  apresentouTrabalho(p) ? CARGA_HORARIA_APRESENTACAO : CARGA_HORARIA_PARTICIPANTE;
export const ARQUIVO_MAX_MB = 10;
export const ARQUIVO_EXTENSOES = [".pdf", ".doc", ".docx", ".odt"];
export const OUTROS = "__outros__";

export const DISCIPLINAS = [
  "APIExt I",
  "APIExt II",
  "APIExt III",
  "APIExt IV",
  "APIExt V",
  "APIExt VI",
  "PIC",
  "Outras",
];

export const FORMATOS = { banner: "Banner", comunicacao_oral: "Comunicação oral" };

// Regra do edital: APIExt I, III e V = banner; II, IV e VI = comunicação oral.
export const FORMATO_AUTOMATICO = {
  "APIExt I": "banner",
  "APIExt III": "banner",
  "APIExt V": "banner",
  "APIExt II": "comunicacao_oral",
  "APIExt IV": "comunicacao_oral",
  "APIExt VI": "comunicacao_oral",
};

export const CURSOS = [
  "Administração",
  "Análise e Desenvolvimento de Sistemas",
  "Arquitetura e Urbanismo",
  "Biomedicina",
  "Ciência da Computação",
  "Ciências Contábeis",
  "Design",
  "Direito",
  "Enfermagem",
  "Engenharia Civil",
  "Estética e Cosmética",
  "Farmácia",
  "Fisioterapia",
  "Fonoaudiologia",
  "Gestão de Recursos Humanos",
  "História",
  "Medicina",
  "Medicina Veterinária",
  "Odontologia",
  "Pedagogia",
  "Psicologia",
  "Publicidade e Propaganda",
  "Radiologia",
  "Terapia Ocupacional",
];

// Chave para comparar nomes de curso: sem acentos, minúsculas, espaços únicos e sem plural
// ("Ciências da computação" e "ciencia da computacao" viram a mesma chave).
export function chaveCurso(nome) {
  return String(nome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => (p.length > 3 && p.endsWith("s") ? p.slice(0, -1) : p))
    .join(""); // sem espaços: "Bio Medicina" e "Biomedicina" contam como o mesmo curso
}

// Nome padrão do curso: se bater com um curso da lista (ou com outro já cadastrado), usa esse nome;
// senão, guarda o texto digitado com espaços arrumados.
export function cursoPadrao(nome, extras = []) {
  const limpo = String(nome || "").trim().replace(/\s+/g, " ");
  if (!limpo) return "";
  const chave = chaveCurso(limpo);
  return CURSOS.find((c) => chaveCurso(c) === chave) || extras.find((c) => chaveCurso(c) === chave) || limpo;
}

export const ORIENTADOR = "Juaceli Junior";

export const DEV = [
  { nome: "Carlos Rony", rotulo: "Instagram", url: "https://www.instagram.com/c.r_rony" },
  { nome: "Hernandes", rotulo: "Portfólio", url: "https://linkhernandess.vercel.app/" },
  { nome: "Miqueias Santos", rotulo: "LinkedIn", url: "https://www.linkedin.com/in/miqueias-santos-a8a92bb5" },
];

export const REDES = {
  instagram: "https://www.instagram.com/vi_jornadaacademicauninassau",
  usuario: "@vi_jornadaacademicauninassau",
};

export const SITE = "https://www.uninassau.edu.br";

export const EQUIPES = [
  "Agostinho Pereira de Souza Neto",
  "Ana Letícia Brandão Costa Sousa",
  "Antonio Jose Barros Silva Filho",
  "Ataniel Lucas Bacelar Soares de Sousa",
  "Cleverton Robson Carvalho Brasil",
  "Danillo Vinicius Alves Costa",
  "David Beckham de Oliveira Delmiro",
  "Erasmo Vinícius Lima de Carvalho",
  "Erick Wendler Ferreira Sousa Silva Nascimento",
  "Fernando Adryan Moura Lima",
  "Francisco de Sales Fortes Neto",
  "Francisco Vitor Santos Lima",
  "Franscisco Arthur Gomes Lima e Silva",
  "Gabriel Melo Mendes",
  "Gilvan de Sousa Gervasio",
  "Giulianno Lustosa Silva Gomes",
  "Guilherme Henrique Mendes da Fonseca",
  "Gustavo Mateus Santana Ferreira",
  "Italo Gabriel Santos Oliveira",
  "Italo Gustavo de Oliveira Soares",
  "Ithalo Morais Ferreira",
  "Jessica Hellen Carvalho da Silva",
  "Joao Victor Sousa de Assis",
  "José Rodolfo Ferreira Moura",
  "Kallyson Antonio Rodrigues de Deus",
  "Larissa Viana Pereira",
  "Lucas Emanuel Araujo da Silva",
  "Lucas Martins Santos",
  "Luis Gustavo Machado da Silva",
  "Luiz Claudio Brito Rocha de Sousa",
  "Marco Antonio de Sousa Lopes",
  "Marcos Aurélio Silva Machado",
  "Marcos da Silva Costa Junior",
  "Marcos Fernando Praxedes Nunes",
  "Marcos Paulo Feitosa Espinosa",
  "Marcos Vinícius Moreira Lima",
  "Marcus Vinicius Assuncao Bomfim",
  "Maria Clara da Cunha Araujo",
  "Maria Heloisa Mendes",
  "Maria Letícia da Silva Xavier",
  "Marilia Medeiros Santos",
  "Marlon Willian Silva Costa",
  "Matheus Ferreira Barros",
  "Matheus Medeiros de Melo e Silva",
  "Mayson de Tacio Freire Ferreia",
  "Michael Reis Vaz de Sousa",
  "Miguel Lucas Mendes do Monte",
  "Miqueias Silva dos Santos",
  "Natanael Lima Fernandez",
  "Pedro Gabriel de Almeida Avelino",
  "Raysllane Amanda de Souza Andrade",
  "Rosanne Mayara Rodrigues de Sousa",
  "Sarah Rebeca Leão de Moraes",
  "Victor Emanuel Pereira da Silva",
  "Victor Lucas Batista e Silva",
  "Vinícius José Pereira Lopes",
  "Wagner Vinícius de Sousa Bastos Moura",
  "Wenderson Victhor Sousa Bezerra",
];

export const EDITAL = "/assets/edital-vi-jornada-academica-2026.pdf";

// Prazo final para os professores avaliarem os trabalhos (até 23:59, horário de Brasília).
export const PRAZO_AVALIACAO = "2026-12-08";

// Dias em que professores e avaliadores podem abrir as fichas de avaliação (horário de Brasília).
// Administração e suporte abrem as fichas em qualquer dia.
export const DIAS_FICHAS = ["2026-12-09", "2026-12-10"];
export const DIAS_FICHAS_TEXTO = "09 e 10/12/2026";
export const hojeEmBrasilia = (agora = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
export const fichasAbertasHoje = (agora = new Date()) => DIAS_FICHAS.includes(hojeEmBrasilia(agora));

// Pedidos de correção do trabalho (título, apresentador e coautores) em "Minha inscrição":
// abertos até 23:59 deste dia (Brasília), antes da liberação dos certificados. A equipe aprova cada pedido.
export const PRAZO_CORRECOES = "2026-12-13";
export const correcoesAbertas = (agora = new Date()) => hojeEmBrasilia(agora) <= PRAZO_CORRECOES;
export const MAX_COAUTORES = 9;

// Inscrições para a equipe de monitores (página "Seja monitor"). false = encerradas.
export const MONITORES_ABERTAS = false;

// Medidas do banner impresso.
export const BANNER_DIMENSOES = "120 cm de altura × 90 cm de largura";

const ARQUIVOS = "https://base44.app/api/apps/6afc5f6bdef0a308e8558411/files/mp/public/6afc5f6bdef0a308e8558411";

// Modelos de documentos da página de inscrição (comunicação oral em PDF e PPTX; banner só em PDF).
export const MODELOS = [
  {
    titulo: "Modelo de apresentação oral",
    rotulo: "Comunicação oral",
    descricao: "Modelo de slides para comunicação oral (8 slides: título, introdução, objetivos, método, resultados, considerações finais, referências e agradecimento).",
    arquivos: [
      { tipo: "PDF", nome: "modelo-apresentacao-oral.pdf", url: `${ARQUIVOS}/81a078e10_modelo-apresentacao-oral.pdf` },
      { tipo: "PPTX", nome: "modelo-comunicacao-oral.pptx", url: `${ARQUIVOS}/3409cfd7a_modelo-comunicacao-oral.pptx` },
    ],
  },
  {
    titulo: "Modelo de banner",
    rotulo: "Banner",
    descricao: "Modelo de banner com os campos de título, curso, orientador, autores, introdução, objetivos, método, resultados, considerações finais e referências.",
    arquivos: [
      { tipo: "PDF", nome: "MODELO-BANNER-6-JORNADA.pdf", url: `${ARQUIVOS}/33d846c36_MODELO-BANNER-6-JORNADA.pdf` },
      {
        tipo: "PPTX",
        nome: "modelo-banner.pptx",
        url: "https://1drv.ms/p/c/04af3aafaa704b82/IQC1OeUiQAYkT6gxETbGBsyWAdFiP106Sr0mPo1k4Uc_MiE?e=92WJm3",
      },
    ],
  },
];
export const LOGO_UNINASSAU = "/assets/logo-uninassau-horizontal.png";
export const LOGO_JORNADA = "/assets/logo-6-jornada-recorte.png";
export const FAIXAS = "/assets/faixas-vetoriais.png";

// Assinatura única de todos os certificados da 6ª Jornada (imagem com assinatura e carimbo).
export const ASSINATURA_CERTIFICADO = {
  imagem: "/assets/assinatura-coordenador.png",
  nome: "Edson Barbosa de Sousa Júnior",
  cargo: "Coordenador Acadêmico",
};
export const HERO_FOTO = "/assets/hero-estudantes-1536.webp";
export const HERO_FOTO_MENOR = "/assets/hero-estudantes-768.webp";