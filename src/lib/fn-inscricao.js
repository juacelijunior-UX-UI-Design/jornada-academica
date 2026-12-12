import { createServerFn } from "@tanstack/react-start";
import {
  FORMATO_AUTOMATICO,
  DISCIPLINAS,
  INSTITUICAO_ALUNO,
  cursoPadrao,
} from "@/lib/evento";
import {
  ARQUIVO_MAX_MB,
  MAX_COAUTORES,
  apenasDigitos,
  normalizarCoautores,
  normalizarFormato,
  normalizarTelefone,
  validarInscricao,
  validarParticipante,
  mascararCpf,
} from "@/lib/validacao";
import { ARQUIVO_MAX_BYTES, extensaoPermitida, medirArquivoEnviado, nomeArquivoSeguro } from "@/lib/arquivo.server";
import { conteudoQr, garantirToken } from "@/lib/ingresso.server";
import { motivoInscricoesFechadas, motivoParticipacaoFechada, obterConfiguracao, listarTudo } from "@/lib/jornada.server";
import { freio, freioGeral } from "@/lib/seguranca.server";

const soDigitosOuVazio = (v) => (typeof v === "string" ? v : "");

// Mensagem única: não diz qual dado coincidiu nem que tipo de inscrição já existe.
const JA_INSCRITO =
  "Já existe uma inscrição com estes dados. Use o QR Code que enviamos por e-mail ou acesse Minha inscrição, entrando com o mesmo e-mail.";
const JA_EXISTE_SUBMISSAO =
  "Já existe uma inscrição com este CPF ou e-mail. Se você se inscreveu como participante, use exatamente o mesmo CPF e o mesmo e-mail daquela inscrição: ela vira submissão. Se você já submeteu um trabalho, acesse Minha inscrição.";
const MUITAS_TENTATIVAS =
  "Recebemos muitas inscrições deste acesso em pouco tempo. Aguarde alguns minutos e tente novamente.";
// Recusa genérica quando o CPF ou o e-mail já aparecem em outra inscrição. É sempre a mesma,
// sem dizer qual dos dois coincidiu: assim o formulário não serve para descobrir quem está inscrito.
const CONFERIR_DADOS =
  "Confira o CPF e o e-mail informados. Se você já se inscreveu com outro e-mail, use a página Minha inscrição ou fale com a organização do evento.";

// Inscrição pública de trabalho. Valida tudo de novo no servidor antes de gravar.
export const criarInscricao = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;
  const config = await obterConfiguracao(base44);

  const fechada = motivoInscricoesFechadas(config);
  if (fechada) return { ok: false, erro: fechada, erros: {} };

  const valores = {
    ...data,
    telefone: data.telefone,
    arquivo: data.arquivo_nome ? { name: data.arquivo_nome, size: Number(data.arquivo_tamanho) || 0 } : null,
  };
  const externo = data.tipo === "externo";
  const erros = validarInscricao(valores);
  if (!externo && !DISCIPLINAS.includes(valores.disciplina)) erros.disciplina = "Selecione sua disciplina.";
  const formato = (!externo && FORMATO_AUTOMATICO[data.disciplina]) || normalizarFormato(data.formato);
  if (!erros.formato && !["banner", "comunicacao_oral"].includes(formato)) erros.formato = "Selecione o formato da apresentação.";
  if (Object.keys(erros).length) return { ok: false, erros };

  // A inscrição é pública, mas limitada por origem: evita criação em massa de registros e e-mails.
  // Só conta tentativa com o formulário válido, e o limite é alto porque muitos alunos usam o mesmo
  // Wi-Fi da faculdade (mesmo endereço de internet).
  if (!(await freio(base44, "inscricao:trabalho", 300, 60 * 60 * 1000, "Criação de inscrições de trabalho"))) {
    return { ok: false, erro: MUITAS_TENTATIVAS, erros: {} };
  }
  // Freio geral: o mesmo teto somando todos os acessos, para um ataque vindo de muitos endereços.
  if (!(await freioGeral(base44, "inscricao:trabalho", 400, 60 * 60 * 1000, "Criação de inscrições de trabalho"))) {
    return { ok: false, erro: MUITAS_TENTATIVAS, erros: {} };
  }

  // A submissão sempre tem arquivo, e ele é conferido no próprio armazenamento: o nome e o tamanho
  // que o navegador manda não valem, e a URI precisa ser de um arquivo deste app (o armazenamento
  // recusa as de fora). Sem o envio confirmado não há trabalho para avaliar.
  if (!data.arquivo_uri) return { ok: false, erros: { arquivo: "Anexe o arquivo do trabalho (PDF, DOC, DOCX ou ODT)." } };
  const nome = nomeArquivoSeguro(data.arquivo_nome);
  if (!extensaoPermitida(nome)) return { ok: false, erros: { arquivo: "Envie um arquivo PDF, DOC, DOCX ou ODT." } };
  const tamanho = await medirArquivoEnviado(base44, data.arquivo_uri);
  if (!tamanho) {
    return { ok: false, erros: { arquivo: "Não foi possível confirmar o arquivo enviado. Anexe o arquivo novamente." } };
  }
  if (tamanho > ARQUIVO_MAX_BYTES) return { ok: false, erros: { arquivo: `O arquivo deve ter até ${ARQUIVO_MAX_MB} MB.` } };
  const arquivo = { uri: data.arquivo_uri, nome, tamanho };

  const cpf = apenasDigitos(data.cpf);
  const email = String(data.email).trim().toLowerCase();

  const jaExiste = await listarTudo(base44.entities.Participante, "-created_date");
  const cursosCadastrados = [...new Set(jaExiste.map((p) => p.curso).filter(Boolean))];
  const porCpf = jaExiste.find((p) => p.cpf === cpf);
  const porEmail = jaExiste.find((p) => String(p.email).toLowerCase() === email);
  // Mesma inscrição = CPF e e-mail do MESMO registro, que é a prova de identidade usada no fluxo.
  const mesmaInscricao = porCpf && porEmail && porCpf.id === porEmail.id ? porCpf : null;

  // Quem já se inscreveu como participante (ouvinte) pode transformar essa inscrição em submissão,
  // desde que CPF e e-mail sejam os da mesma inscrição. Mantém o QR Code e as presenças.
  const converter = mesmaInscricao && mesmaInscricao.tipo === "participante" ? mesmaInscricao : null;

  // Converter não exige mais login: CPF e e-mail precisam ser os da MESMA inscrição de participante.
  // (Exigir login fazia o candidato perder o formulário e o arquivo ao ir para a tela de entrar.)
  // O QR Code, o e-mail e o CPF continuam os mesmos; a conversão é limitada pelo controle por origem acima.

  // Só confirma que já existe inscrição quando o CPF e o e-mail são da MESMA inscrição (quem sabe
  // os dois já conhece o próprio cadastro). Com apenas um dos dois, a resposta é a mesma de um dado
  // que não confere: testando CPFs ou e-mails soltos ninguém descobre quem está inscrito no evento.
  if (!converter && mesmaInscricao) {
    return { ok: false, precisa_entrar: true, erro: JA_EXISTE_SUBMISSAO };
  }
  if (!converter && (porCpf || porEmail)) {
    return { ok: false, erros: { cpf: CONFERIR_DADOS, email: CONFERIR_DADOS } };
  }

  // O arquivo precisa ser novo: um URI já gravado em outra inscrição pertence ao trabalho de outra
  // pessoa. Sem esta conferência, um pedido anônimo poderia apontar para o arquivo privado alheio e
  // fazer a equipe abrir, na aba do trabalho, o documento de outro participante.
  const arquivoDeOutro = jaExiste.some(
    (p) => p.arquivo_uri && p.arquivo_uri === arquivo.uri && p.id !== converter?.id,
  );
  if (arquivoDeOutro) {
    return { ok: false, erros: { arquivo: "Não foi possível confirmar o arquivo enviado. Anexe o arquivo novamente." } };
  }

  const dadosSubmissao = {
    tipo: data.tipo === "externo" ? "externo" : "aluno",
    nome: String(data.nome).trim().replace(/\s+/g, " "),
    coautores: normalizarCoautores(data.coautores).slice(0, MAX_COAUTORES),
    email,
    telefone: normalizarTelefone(data.telefone),
    cpf,
    matricula: data.tipo === "externo" ? "" : soDigitosOuVazio(apenasDigitos(data.matricula)),
    instituicao: data.tipo === "externo" ? String(data.instituicao || "").trim() : INSTITUICAO_ALUNO,
    curso: cursoPadrao(data.curso, cursosCadastrados),
    disciplina: externo ? undefined : data.disciplina,
    formato,
    titulo: String(data.titulo || "").trim().replace(/\s+/g, " "),
    resumo: String(data.resumo || "").trim(),
    arquivo_uri: arquivo?.uri,
    arquivo_nome: arquivo?.nome,
    arquivo_tamanho: arquivo?.tamanho,
  };

  let participante;
  if (converter) {
    // Vira submissão nova: avaliação e apresentação começam do zero; token do QR Code e presenças ficam.
    await base44.entities.Participante.update(converter.id, {
      ...dadosSubmissao,
      avaliacao: "pendente",
      avaliacao_motivo: "",
      avaliado_em: null,
      avaliado_por: "",
      apresentou: false,
      apresentou_em: null,
      apresentou_por: "",
    });
    participante = await base44.entities.Participante.get(converter.id);
  } else {
    participante = await base44.entities.Participante.create(dadosSubmissao);
  }

  // A inscrição é pública e o e-mail informado não foi verificado: nenhum e-mail é enviado daqui.
  // O ingresso fica disponível em "Minha inscrição" (conta logada), que também pode enviá-lo por e-mail.
  return {
    ok: true,
    participante: {
      convertido: Boolean(converter),
      nome: participante.nome,
      formato: participante.formato,
      tem_resumo: Boolean(participante.resumo),
      tem_arquivo: Boolean(participante.arquivo_uri),
    },
  };
});

// Inscrição de participante (ouvinte, sem trabalho): nome, CPF, telefone e e-mail.
// Vale também depois do período de submissão, para quem só vai assistir.
export const criarParticipacao = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;

  const fechadaParticipacao = motivoParticipacaoFechada(await obterConfiguracao(base44));
  if (fechadaParticipacao) return { ok: false, erro: fechadaParticipacao, erros: {} };

  const erros = validarParticipante(data || {});
  if (Object.keys(erros).length) return { ok: false, erros };

  // Mesmo limite por origem da submissão (só tentativas válidas; alto por causa do Wi-Fi compartilhado).
  if (!(await freio(base44, "inscricao:participante", 300, 60 * 60 * 1000, "Criação de inscrições de participante"))) {
    return { ok: false, erro: MUITAS_TENTATIVAS, erros: {} };
  }
  // Freio geral: o mesmo teto somando todos os acessos, para um ataque vindo de muitos endereços.
  if (!(await freioGeral(base44, "inscricao:participante", 500, 60 * 60 * 1000, "Criação de inscrições de participante"))) {
    return { ok: false, erro: MUITAS_TENTATIVAS, erros: {} };
  }

  const cpf = apenasDigitos(data.cpf);
  const email = String(data.email).trim().toLowerCase();

  const jaExiste = await listarTudo(base44.entities.Participante, "-created_date");
  const porCpf = jaExiste.find((p) => p.cpf === cpf);
  const porEmail = jaExiste.find((p) => String(p.email).toLowerCase() === email);
  // Uma inscrição por pessoa. Só confirma que já existe inscrição quando o CPF e o e-mail são da
  // MESMA inscrição; com apenas um dos dois, a recusa é a mesma de um dado que não confere, para
  // ninguém usar o formulário como teste de quem está inscrito no evento.
  const mesmaInscricao = porCpf && porEmail && porCpf.id === porEmail.id ? porCpf : null;
  if (mesmaInscricao) return { ok: false, ja_inscrito: "existente", erro: JA_INSCRITO };
  if (porCpf || porEmail) return { ok: false, erros: { cpf: CONFERIR_DADOS, email: CONFERIR_DADOS } };

  const criado = await base44.entities.Participante.create({
    tipo: "participante",
    nome: String(data.nome).trim().replace(/\s+/g, " "),
    email,
    telefone: normalizarTelefone(data.telefone),
    cpf,
  });

  // O QR Code volta na própria tela de confirmação, e não por e-mail: esta rota é pública e o
  // endereço informado não é verificado. O ingresso fica em "Minha inscrição", de onde pode ser
  // enviado para o e-mail da conta logada.
  const participante = await garantirToken(base44, criado);
  return {
    ok: true,
    participante: {
      nome: participante.nome,
      cpf: mascararCpf(participante.cpf),
      qr: conteudoQr(participante),
    },
  };
});

// Situação atual das inscrições (usada pela página de inscrição).
export const situacaoInscricoes = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const base44 = context.getBase44().asServiceRole;
  const config = await obterConfiguracao(base44);
  return {
    aberta: !motivoInscricoesFechadas(config),
    motivo: motivoInscricoesFechadas(config),
    de: config.inscricoes_de,
    ate: config.inscricoes_ate,
    participacao_aberta: !motivoParticipacaoFechada(config),
    participacao_motivo: motivoParticipacaoFechada(config),
  };
});