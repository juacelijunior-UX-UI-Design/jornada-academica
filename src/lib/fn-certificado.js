import { createServerFn } from "@tanstack/react-start";
import { apenasDigitos, mascaraCpf } from "@/lib/validacao";
import { EVENTO, apresentouTrabalho, cargaHorariaCertificado } from "@/lib/evento";
import {
  CODIGO_VALIDO,
  chaveCoautor,
  coautoresDoTrabalho,
  garantirCertificado,
  garantirCertificadoCoautoria,
  garantirCertificadoOrganizacao,
} from "@/lib/certificado.server";
import { CARGA_HORARIA_ORGANIZACAO } from "@/lib/perfis";
import { emailDaSessao, falhaIdentificacao, freio, modoProtegido } from "@/lib/seguranca.server";
import {
  calcularResumo,
  certificadosLiberados,
  dataLiberacaoCertificados,
  formatarDataBr,
  obterConfiguracao,
  todos,
} from "@/lib/jornada.server";

// Validação pública pelo código de autenticidade: mostra só nome, curso, horas e evento.
export const validarCertificado = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;
  if (!(await freio(base44, "certificado:validar", 600, 60 * 60 * 1000, "Validação de código de certificado"))) {
    return { encontrado: false };
  }
  const codigo = String(data?.codigo || "").trim().toUpperCase().slice(0, 20);
  if (!CODIGO_VALIDO.test(codigo)) {
    await falhaIdentificacao(base44, "certificado:validar", "Código de certificado em formato inválido");
    return { encontrado: false };
  }
  if (!certificadosLiberados(await obterConfiguracao(base44))) return { encontrado: false };
  const cert = (await todos(base44.entities.Certificado.filter({ codigo })))[0];
  if (!cert) return { encontrado: false };
  if (cert.tipo === "organizacao") {
    let membro = null;
    try {
      membro = await base44.entities.Equipe.get(cert.equipe_id || cert.participante_id);
    } catch {
      membro = null;
    }
    // Se a validação do serviço foi desfeita, o código deixa de valer.
    if (!membro || membro.servico !== "aprovado") return { encontrado: false };
    const pedido = (await todos(base44.entities.SolicitacaoCheckin.filter({ email: String(membro.email).toLowerCase() })))[0];
    return {
      encontrado: true,
      certificado: {
        codigo,
        nome: cert.nome,
        curso: pedido?.curso || "",
        horas: CARGA_HORARIA_ORGANIZACAO,
        evento: `${EVENTO.nome} — Organização do evento`,
        datas: EVENTO.datas,
        emitido_em: cert.emitido_em || cert.created_date,
      },
    };
  }
  if (cert.tipo === "coautoria") {
    let trabalho = null;
    try {
      trabalho = await base44.entities.Participante.get(cert.trabalho_id);
    } catch {
      trabalho = null;
    }
    // Vale enquanto o trabalho estiver marcado como apresentado e a pessoa continuar entre os coautores.
    const chave = chaveCoautor(cert.nome);
    if (!trabalho || !apresentouTrabalho(trabalho) || !coautoresDoTrabalho(trabalho).some((c) => c.chave === chave)) {
      return { encontrado: false };
    }
    return {
      encontrado: true,
      certificado: {
        codigo,
        nome: cert.nome,
        curso: "",
        horas: cargaHorariaCertificado(trabalho),
        evento: `${EVENTO.nome} — Coautoria do trabalho apresentado`,
        datas: EVENTO.datas,
        emitido_em: cert.emitido_em || cert.created_date,
      },
    };
  }
  let participante = null;
  try {
    participante = await base44.entities.Participante.get(cert.participante_id);
  } catch {
    participante = null;
  }
  const curso = participante?.curso || "";
  return {
    encontrado: true,
    certificado: {
      codigo,
      nome: cert.nome,
      curso,
      horas: cargaHorariaCertificado(participante),
      evento: EVENTO.nome,
      datas: EVENTO.datas,
      emitido_em: cert.emitido_em || cert.created_date,
    },
  };
});

// Certificado de organização do evento (monitores validados): e-mail + matrícula (ou CPF) do pedido de monitor.
export const consultarCertificadoOrganizacao = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;
  if (!(await freio(base44, "certificado:organizacao", 300, 60 * 60 * 1000, "Consulta de certificado de organização"))) {
    return { status: "nao_encontrado" };
  }
  const config = await obterConfiguracao(base44);
  if (!certificadosLiberados(config)) {
    return {
      status: "ainda_nao_liberado",
      certificados_a_partir_de: dataLiberacaoCertificados(config),
      liberado_em: formatarDataBr(dataLiberacaoCertificados(config)),
    };
  }

  const email = String(data?.email || "").trim().toLowerCase();
  const documento = apenasDigitos(data?.documento);
  if (!email || documento.length < 5) return { status: "nao_encontrado" };
  // Sob ataque distribuído (modo protegido), só consulta quem entrou com a conta do mesmo e-mail.
  const logadoComEsteEmail = (await emailDaSessao(context)) === email;
  if (!logadoComEsteEmail && (await modoProtegido(base44, "certificado:organizacao"))) return { status: "entrar_necessario" };

  const membros = await todos(base44.entities.Equipe.filter({ email, perfil: "monitor" }));
  // Com dois cadastros no mesmo e-mail, vale o que teve o serviço confirmado.
  const membro = membros.find((m) => m.servico === "aprovado") || membros[0];
  if (!membro) return { status: "nao_encontrado" };

  // Identificação do monitor (e-mail + matrícula ou CPF), tolerante aos erros comuns:
  // - matrícula com ou sem os zeros da frente (01915841 = 1915841);
  // - CPF: confere com o pedido de monitor ou com a inscrição no evento feita com o mesmo e-mail;
  // - pedido feito com outro e-mail: vale a matrícula do pedido com o mesmo nome do cadastro da equipe;
  // - monitor incluído direto pela coordenação, sem pedido nem inscrição: basta o e-mail confirmado.
  const semZeros = (v) => apenasDigitos(v).replace(/^0+/, "");
  const nomeIgual = (a, b) =>
    String(a || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ") ===
    String(b || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
  const confere = (p) =>
    (p.matricula && semZeros(p.matricula) === semZeros(documento)) || (p.cpf && apenasDigitos(p.cpf) === documento);

  let pedidos = await todos(base44.entities.SolicitacaoCheckin.filter({ email }));
  let pedido = pedidos.find(confere);
  if (!pedido && !pedidos.length) {
    const porNome = (await todos(base44.entities.SolicitacaoCheckin.filter({ status: "aprovada" }))).filter((p) =>
      nomeIgual(p.nome, membro.nome),
    );
    pedidos = porNome;
    pedido = porNome.find(confere);
  }
  let porCpfInscricao = false;
  if (!pedido && documento.length === 11) {
    const inscricoes = await todos(base44.entities.Participante.filter({ cpf: documento }));
    porCpfInscricao = inscricoes.some((i) => String(i.email || "").trim().toLowerCase() === email);
  }
  let inscricaoDoEmail = [];
  if (!pedido && !porCpfInscricao && !pedidos.length) {
    inscricaoDoEmail = await todos(base44.entities.Participante.filter({ email }));
  }
  // Só para quem a coordenação marcou como tendo prestado o serviço. Sem documento para conferir,
  // a prova de identidade é a conta logada com o mesmo e-mail (o cadastro confirma o e-mail por código).
  const semDocumentoNoCadastro =
    logadoComEsteEmail &&
    membro.servico === "aprovado" && !pedido && !porCpfInscricao && !pedidos.length && !inscricaoDoEmail.length;
  if (!pedido && !porCpfInscricao && !semDocumentoNoCadastro) {
    await falhaIdentificacao(base44, "certificado:organizacao", "E-mail e documento não conferem com um pedido de monitor");
    return { status: "nao_encontrado" };
  }

  const primeiroNome = String(membro.nome).trim().split(/\s+/)[0];
  if (membro.servico !== "aprovado") return { status: "organizacao_pendente", primeiro_nome: primeiroNome };

  const { codigo, emitido_em } = await garantirCertificadoOrganizacao(base44, membro, CARGA_HORARIA_ORGANIZACAO);
  const porMatricula = Boolean(pedido?.matricula && semZeros(pedido.matricula) === semZeros(documento));
  return {
    status: "aprovado",
    tipo: "organizacao",
    primeiro_nome: primeiroNome,
    certificado: {
      tipo: "organizacao",
      codigo,
      emitido_em,
      nome: membro.nome,
      // Só aparece no certificado o CPF que conferiu com o pedido ou com a inscrição.
      cpf: porMatricula ? "" : (pedido?.cpf && apenasDigitos(pedido.cpf) === documento) || porCpfInscricao ? mascaraCpf(documento) : "",
      matricula: porMatricula ? apenasDigitos(pedido.matricula) : "",
      curso: pedido?.curso || "",
      horas: CARGA_HORARIA_ORGANIZACAO,
      evento: EVENTO.nome,
      datas: EVENTO.datas,
      local: EVENTO.local,
    },
  };
});

// Consulta pública do certificado: CPF e e-mail juntos. Nunca revela se um CPF existe.
export const consultarCertificado = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;
  if (!(await freio(base44, "certificado:consulta", 600, 60 * 60 * 1000, "Consulta de certificado"))) {
    return { status: "nao_encontrado" };
  }
  const config = await obterConfiguracao(base44);

  if (!certificadosLiberados(config)) {
    return {
      status: "ainda_nao_liberado",
      certificados_a_partir_de: dataLiberacaoCertificados(config),
      liberado_em: formatarDataBr(dataLiberacaoCertificados(config)),
    };
  }

  const cpf = apenasDigitos(data.cpf);
  const email = String(data.email || "").trim().toLowerCase();
  if (cpf.length !== 11 || !email) return { status: "nao_encontrado" };
  // Sob ataque distribuído (modo protegido), só consulta quem entrou com a conta do mesmo e-mail.
  if ((await modoProtegido(base44, "certificado:consulta")) && (await emailDaSessao(context)) !== email) {
    return { status: "entrar_necessario" };
  }

  const encontrados = await todos(base44.entities.Participante.filter({ cpf }));
  const aluno = encontrados.find((p) => String(p.email).toLowerCase() === email);
  if (!aluno) {
    await falhaIdentificacao(base44, "certificado:consulta", "CPF e e-mail não conferem com uma inscrição");
    return { status: "nao_encontrado" };
  }

  const { alunos } = await calcularResumo(base44, { participanteId: aluno.id });
  const resumo = alunos[0];
  const minimo = { modo_aprovacao: config.modo_aprovacao, valor_minimo: config.valor_minimo };
  const primeiroNome = String(aluno.nome).trim().split(/\s+/)[0];

  const presenca = {
    horas: resumo?.horas_presentes ?? 0,
    percentual: resumo?.percentual ?? 0,
    presencas: resumo?.presencas ?? 0,
  };

  // Quem apresentou só recebe o certificado depois que um professor concluir a ficha de avaliação
  // do trabalho (qualquer nota).
  if (resumo?.aguardando_ficha) {
    return { status: "aguardando_ficha", primeiro_nome: primeiroNome, titulo: String(aluno.titulo || "").trim() };
  }

  if (!resumo?.elegivel) {
    return { status: "nao_elegivel", primeiro_nome: primeiroNome, presenca, minimo };
  }

  const { codigo, emitido_em } = await garantirCertificado(base44, resumo);
  const apresentou = apresentouTrabalho(aluno);
  const titulo = apresentou ? String(aluno.titulo || "").trim() : "";
  const formato = apresentou ? (aluno.formato === "banner" ? "Banner" : "Comunicação oral") : "";

  // Quem submeteu e apresentou recebe também um certificado individual para cada coautor (sem CPF).
  const coautoresCertificados = [];
  if (apresentou) {
    for (const coautor of coautoresDoTrabalho(aluno)) {
      const c = await garantirCertificadoCoautoria(base44, aluno, coautor);
      coautoresCertificados.push({
        tipo: "coautoria",
        codigo: c.codigo,
        emitido_em: c.emitido_em,
        nome: coautor.nome,
        apresentador: aluno.nome,
        horas: cargaHorariaCertificado(aluno),
        titulo,
        formato,
        evento: EVENTO.nome,
        datas: EVENTO.datas,
        local: EVENTO.local,
      });
    }
  }

  return {
    status: "aprovado",
    primeiro_nome: primeiroNome,
    presenca,
    minimo,
    certificado: {
      codigo,
      emitido_em,
      nome: aluno.nome,
      cpf: mascaraCpf(aluno.cpf),
      curso: aluno.curso,
      horas: cargaHorariaCertificado(aluno),
      // Quem apresentou recebe o texto com o título e a modalidade do trabalho.
      apresentou: apresentouTrabalho(aluno),
      titulo: apresentouTrabalho(aluno) ? String(aluno.titulo || "").trim() : "",
      formato: apresentouTrabalho(aluno) ? (aluno.formato === "banner" ? "Banner" : "Comunicação oral") : "",
      coautores: apresentouTrabalho(aluno) && Array.isArray(aluno.coautores)
        ? aluno.coautores.map((n) => String(n || "").trim().replace(/\s+/g, " ")).filter(Boolean)
        : [],
      reitora_nome: config.reitora_nome,
      coordenador_nome: config.coordenador_nome,
      evento: EVENTO.nome,
      datas: EVENTO.datas,
      local: EVENTO.local,
    },
    coautores: coautoresCertificados,
  };
});

// Registra o download do PDF (chamado pelo site logo depois de gerar o arquivo). Só conta para as métricas.
export const registrarDownload = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;
  if (!(await freio(base44, "certificado:download", 300, 60 * 60 * 1000, "Registro de download de certificado"))) return { ok: false };
  const codigo = String(data?.codigo || "").trim().toUpperCase().slice(0, 20);
  if (!CODIGO_VALIDO.test(codigo)) return { ok: false };
  if (!certificadosLiberados(await obterConfiguracao(base44))) return { ok: false };
  const cert = (await todos(base44.entities.Certificado.filter({ codigo })))[0];
  if (!cert) return { ok: false };
  // Repetições em menos de 1 minuto não contam: evita inflar as métricas chamando a rota em sequência.
  if (cert.ultimo_download_em && Date.now() - Date.parse(cert.ultimo_download_em) < 60 * 1000) return { ok: true };
  const agora = new Date().toISOString();
  await base44.entities.Certificado.update(cert.id, {
    baixado_em: cert.baixado_em || agora,
    ultimo_download_em: agora,
    downloads: Number(cert.downloads || 0) + 1,
  });
  return { ok: true };
});
