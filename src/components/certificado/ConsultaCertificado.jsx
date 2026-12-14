import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  Download,
  FileText,
  IdCard,
  Info,
  Loader2,
  Mail,
  Search,
  TriangleAlert,
  UserCheck,
  Users,
} from "lucide-react";
import { consultarCertificado, consultarCertificadoOrganizacao, registrarDownload } from "@/lib/fn-certificado";
import { cpfValido, mascaraCpf } from "@/lib/validacao";
import CertificadoDocumento from "@/components/certificado/CertificadoDocumento";

const num = (n) =>
  Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

function Caixa({ tipo, titulo, texto }) {
  const estilos = {
    sucesso: { classe: "jr-alerta-sucesso", Icone: CheckCircle2 },
    info: { classe: "jr-alerta-info", Icone: Info },
    erro: { classe: "jr-alerta-erro", Icone: TriangleAlert },
  }[tipo];
  const { Icone } = estilos;
  return (
    <div
      className={`jr-alerta ${estilos.classe}`}
      role={tipo === "erro" ? "alert" : "status"}
    >
      <Icone className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
      <div>
        <strong className="block">{titulo}</strong>
        {texto && <p className="mb-0 mt-1">{texto}</p>}
      </div>
    </div>
  );
}

export default function ConsultaCertificado() {
  const consultar = useServerFn(consultarCertificado);
  const consultarOrganizacao = useServerFn(consultarCertificadoOrganizacao);
  const registrarBaixado = useServerFn(registrarDownload);
  // "evento": participante ou apresentador (CPF). "organizacao": monitor da equipe (matrícula ou CPF).
  const [modo, setModo] = useState("evento");
  const [documento, setDocumento] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [erros, setErros] = useState({});
  const [resultado, setResultado] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [mostrarDocumento, setMostrarDocumento] = useState(false);
  const documentoRef = useRef(null);

  const linhaPresenca = (p, m) => {
    if (m.modo_aprovacao === "presenca") {
      return `Presença registrada no evento: ${p.presencas} check-in(s).`;
    }
    return m.modo_aprovacao === "horas"
      ? `Sua presença: ${num(p.horas)} h. Mínimo exigido: ${num(m.valor_minimo)} h.`
      : `Sua presença: ${num(p.percentual)}%. Mínimo exigido: ${num(m.valor_minimo)}%.`;
  };

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    const novos = {};
    const organizacao = modo === "organizacao";
    if (organizacao) {
      if (documento.replace(/\D/g, "").length < 5) novos.documento = "Informe a matrícula (ou o CPF) do pedido de monitor.";
    } else if (!cpfValido(cpf)) novos.cpf = "CPF inválido.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      novos.email = "E-mail inválido.";
    setErros(novos);
    if (Object.keys(novos).length) return;
    setMostrarDocumento(false);
    setEnviando(true);
    try {
      setResultado(
        organizacao
          ? await consultarOrganizacao({ data: { documento, email: email.trim() } })
          : await consultar({ data: { cpf, email: email.trim() } }),
      );
    } catch {
      setResultado({ status: "erro" });
    } finally {
      setEnviando(false);
    }
  }

  async function baixarPdf() {
    if (!documentoRef.current || gerando) return;
    setGerando(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const canvas = await html2canvas(documentoRef.current, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
      });
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "px",
        format: [1123, 700],
      });
      pdf.addImage(
        canvas.toDataURL("image/jpeg", 0.96),
        "JPEG",
        0,
        0,
        1123,
        700,
      );
      pdf.save(
        resultado?.tipo === "organizacao"
          ? "certificado-organizacao-6-jornada-academica.pdf"
          : "certificado-vi-jornada-academica.pdf",
      );
      // Conta o download para as métricas do painel (sem travar o usuário se falhar).
      const codigo = resultado?.certificado?.codigo;
      if (codigo) registrarBaixado({ data: { codigo } }).catch(() => {});
    } finally {
      setGerando(false);
    }
  }

  return (
    <>
      <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-fundo p-1.5" role="tablist" aria-label="Tipo de certificado">
        {[
          { valor: "evento", texto: "Participante ou apresentador", curto: "Participante", Icone: UserCheck },
          { valor: "organizacao", texto: "Monitor (organização)", curto: "Monitor", Icone: Users },
        ].map(({ valor, texto, curto, Icone }) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={modo === valor}
            onClick={() => {
              setModo(valor);
              setResultado(null);
              setErros({});
              setMostrarDocumento(false);
            }}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-[0.88rem] font-semibold transition sm:text-[0.92rem] ${
              modo === valor ? "bg-navy text-white shadow-sm" : "text-tinta hover:bg-white"
            }`}
          >
            <Icone className="h-4 w-4 flex-none" aria-hidden="true" />
            <span className="sm:hidden">{curto}</span>
            <span className="hidden sm:inline">{texto}</span>
          </button>
        ))}
      </div>

      <form onSubmit={enviar} noValidate>
        {modo === "organizacao" ? (
        <div className="mb-4">
          <p className="mb-3 rounded-lg bg-[#fff8db] px-3.5 py-2.5 text-[0.9rem] text-tinta">
            Certificado de <strong>Organização do evento (30 horas)</strong>, para os monitores de frequência que
            tiveram o serviço confirmado pela coordenação.
          </p>
          <label htmlFor="documento" className="jr-label">
            Matrícula (ou CPF):
          </label>
          <div className="relative">
            <IdCard
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-tinta-suave"
              aria-hidden="true"
            />
            <input
              id="documento"
              className="jr-input pl-11"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="a mesma informada no pedido de monitor"
              value={documento}
              aria-invalid={erros.documento ? "true" : undefined}
              onChange={(e) => {
                setDocumento(e.target.value.replace(/[^\d.-]/g, "").slice(0, 20));
                setErros((a) => ({ ...a, documento: undefined }));
              }}
            />
          </div>
          {erros.documento && <p className="jr-erro">{erros.documento}</p>}
        </div>
        ) : (
        <div className="mb-4">
          <label htmlFor="cpf" className="jr-label">
            CPF:
          </label>
          <div className="relative">
            <IdCard
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-tinta-suave"
              aria-hidden="true"
            />
            <input
              id="cpf"
              className="jr-input pl-11"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="000.000.000-00"
              value={cpf}
              aria-invalid={erros.cpf ? "true" : undefined}
              onChange={(e) => {
                setCpf(mascaraCpf(e.target.value));
                setErros((a) => ({ ...a, cpf: undefined }));
              }}
            />
          </div>
          {erros.cpf && <p className="jr-erro">{erros.cpf}</p>}
        </div>
        )}

        <div className="mb-5">
          <label htmlFor="email" className="jr-label">
            E-mail:
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-tinta-suave"
              aria-hidden="true"
            />
            <input
              id="email"
              className="jr-input pl-11"
              placeholder={modo === "organizacao" ? "o mesmo e-mail do pedido de monitor" : "o mesmo e-mail da inscrição"}
              type="email"
              autoComplete="email"
              value={email}
              aria-invalid={erros.email ? "true" : undefined}
              onChange={(e) => {
                setEmail(e.target.value);
                setErros((a) => ({ ...a, email: undefined }));
              }}
            />
          </div>
          {erros.email && <p className="jr-erro">{erros.email}</p>}
        </div>

        <button
          type="submit"
          disabled={enviando}
          className="jr-botao jr-botao-cta w-full"
        >
          {enviando ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-5 w-5" aria-hidden="true" />
          )}
          {enviando ? "Consultando..." : "Consultar certificado"}
        </button>
      </form>

      {resultado && (
        <div className="mt-6" aria-live="polite">
          {resultado.status === "aprovado" && (
            <>
              <Caixa
                tipo="sucesso"
                titulo={`Parabéns, ${resultado.primeiro_nome}!`}
                texto={
                  resultado.tipo === "organizacao"
                    ? "Seu serviço como monitor(a) foi confirmado. O certificado de Organização do evento (30 horas) está pronto."
                    : `Você atingiu a presença mínima. ${linhaPresenca(resultado.presenca, resultado.minimo)}`
                }
              />
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setMostrarDocumento((v) => !v)}
                  className="jr-botao jr-botao-contorno px-5"
                >
                  <FileText className="h-5 w-5" aria-hidden="true" />
                  {mostrarDocumento ? "Ocultar certificado" : "Ver certificado"}
                </button>
                <button
                  type="button"
                  onClick={() => setMostrarDocumento(true)}
                  disabled={gerando}
                  className="jr-botao jr-botao-primario px-5"
                >
                  {gerando ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Download className="h-5 w-5" />
                  )}
                  {gerando ? "Gerando PDF..." : "Baixar certificado (PDF)"}
                </button>
              </div>
            </>
          )}

          {resultado.status === "nao_elegivel" && (
            <Caixa
              tipo="info"
              titulo={
                resultado.minimo.modo_aprovacao === "presenca"
                  ? `Olá, ${resultado.primeiro_nome}. Não encontramos presença registrada no seu nome.`
                  : `Olá, ${resultado.primeiro_nome}. Sua presença não atingiu o mínimo.`
              }
              texto={
                resultado.minimo.modo_aprovacao === "presenca"
                  ? "O certificado é liberado com pelo menos um check-in feito no credenciamento ou nas atividades. Se você participou, procure a organização."
                  : linhaPresenca(resultado.presenca, resultado.minimo)
              }
            />
          )}

          {resultado.status === "aguardando_ficha" && (
            <Caixa
              tipo="info"
              titulo={`Olá, ${resultado.primeiro_nome}. Seu certificado de apresentação ainda não foi liberado.`}
              texto="O certificado de quem apresentou trabalho é liberado assim que os professores registrarem a ficha de avaliação do seu trabalho. Volte a consultar em breve."
            />
          )}

          {resultado.status === "organizacao_pendente" && (
            <Caixa
              tipo="info"
              titulo={`Olá, ${resultado.primeiro_nome}. Seu serviço como monitor(a) ainda não foi confirmado.`}
              texto="O certificado de organização é liberado depois que a coordenação confirma quem prestou serviço no evento. Se você atuou como monitor(a), procure a organização."
            />
          )}

          {resultado.status === "ainda_nao_liberado" && (
            <Caixa
              tipo="info"
              titulo="Certificados ainda não liberados"
              texto={`Eles ficam disponíveis a partir de ${resultado.liberado_em}. Volte nessa data para consultar.`}
            />
          )}

          {resultado.status === "nao_encontrado" && (
            <Caixa
              tipo="erro"
              titulo={modo === "organizacao" ? "Não encontramos seu cadastro de monitor" : "Não encontramos sua inscrição"}
              texto={
                modo === "organizacao"
                  ? "Confira se o e-mail e a matrícula (ou o CPF) são os mesmos do pedido para ser monitor."
                  : "Confira se o CPF e o e-mail são os mesmos usados na inscrição."
              }
            />
          )}

          {resultado.status === "erro" && (
            <Caixa
              tipo="erro"
              titulo="Não foi possível consultar"
              texto="Tente novamente em instantes."
            />
          )}
        </div>
      )}

      {resultado?.status === "aprovado" && (
        <div className={mostrarDocumento ? "mt-8" : "hidden"}>
          <div className="overflow-x-auto rounded-lg border border-linea bg-white p-3">
            <CertificadoDocumento
              ref={documentoRef}
              dados={resultado.certificado}
            />
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={baixarPdf}
              disabled={gerando}
              className="jr-botao jr-botao-primario px-5"
            >
              {gerando ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Download className="h-5 w-5" />
              )}
              {gerando ? "Gerando PDF..." : "Baixar certificado (PDF)"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}