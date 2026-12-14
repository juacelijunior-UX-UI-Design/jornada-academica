import { forwardRef } from "react";
import { Image } from "@/components/ui/image";
import { ASSINATURA_CERTIFICADO, FAIXAS, LOGO_JORNADA, LOGO_UNINASSAU } from "@/lib/evento";

// Documento do certificado em tamanho A4 paisagem (1123×794 px a 96 dpi).
// Assinatura única, centralizada: imagem da assinatura com carimbo do Coordenador Acadêmico.
// Data em que o certificado foi emitido (horário de Brasília), por extenso: "14 de dezembro de 2026".
function dataEmissao(iso) {
  const d = iso ? new Date(iso) : new Date();
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(Number.isNaN(d.getTime()) ? new Date() : d);
}

const CertificadoDocumento = forwardRef(function CertificadoDocumento({ dados }, ref) {
  const assinatura = ASSINATURA_CERTIFICADO;
  const evento = "6ª Jornada Acadêmica da UNINASSAU Teresina";
  // Títulos longos (até 200 caracteres) e nomes em duas linhas: a letra diminui para tudo caber na página.
  const coautores = Array.isArray(dados.coautores) ? dados.coautores.filter(Boolean) : [];
  const listaCoautores =
    coautores.length > 1 ? `${coautores.slice(0, -1).join(", ")} e ${coautores[coautores.length - 1]}` : coautores[0] || "";
  const extensao =
    String(dados.titulo || "").length +
    (listaCoautores ? listaCoautores.length + 20 : 0) +
    (String(dados.nome || "").length > 34 ? 60 : 0);
  const fonteTexto =
    extensao > 420 ? 15 : extensao > 340 ? 15.5 : extensao > 260 ? 16 : extensao > 190 ? 16.5 : extensao > 140 ? 17 : extensao > 100 ? 17.5 : 18;
  const compacto = extensao > 150; // nome longo + título longo: nome e assinatura um pouco menores

  return (
    <div ref={ref} style={{ width: 1123, background: "#ffffff", padding: 0 }}>
      <div
        style={{
          position: "relative",
          width: 1123,
          height: 700,
          background: "#ffffff",
          overflow: "hidden",
          fontFamily: '"Inter", Arial, sans-serif',
          color: "#1a1f36",
        }}
      >
        <div style={{ position: "absolute", inset: 18, border: "3px solid #011c63" }} />
        <div style={{ position: "absolute", inset: 26, border: "1px solid #ffcb0c" }} />
        {dados.codigo && (
          <p
            style={{
              position: "absolute",
              bottom: 34,
              left: 0,
              right: 0,
              zIndex: 2,
              margin: 0,
              textAlign: "center",
              fontSize: 11,
              color: "#5b6480",
            }}
          >
            Código de autenticidade: <strong>{dados.codigo}</strong> · Valide em
            6jornadaacaduninassau.com/validar
          </p>
        )}

        <img
          src={FAIXAS}
          alt=""
          aria-hidden="true"
          style={{ position: "absolute", bottom: 0, left: 0, width: 300, opacity: 0.9 }}
        />
        <img
          src={FAIXAS}
          alt=""
          aria-hidden="true"
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: 300,
            opacity: 0.9,
            transform: "scaleX(-1)",
          }}
        />

        <div
          style={{
            position: "relative",
            zIndex: 1,
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "40px 96px 58px",
            textAlign: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <Image src={LOGO_UNINASSAU} alt="UNINASSAU Teresina" fittingType="fit" style={{ height: 52, width: "auto" }} />
            <span style={{ width: 1.5, height: 54, background: "#d5dbea" }} />
            <Image src={LOGO_JORNADA} alt="6ª Jornada Acadêmica" fittingType="fit" style={{ height: 68, width: "auto" }} />
          </div>

          {/* Miolo centralizado verticalmente entre as logos e a assinatura */}
          <div
            style={{
              flex: 1,
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "flex-start",
              padding: "14px 0 10px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ width: 56, height: 2, background: "#ffcb0c", position: "relative", top: 5 }} />
              <p
                style={{
                  margin: 0,
                  fontFamily: '"Montserrat", Arial, sans-serif',
                  fontSize: 22,
                  letterSpacing: "0.34em",
                  textTransform: "uppercase",
                  color: "#011c63",
                  fontWeight: 800,
                  paddingLeft: "0.34em",
                }}
              >
                Certificado
              </p>
              <div style={{ width: 56, height: 2, background: "#ffcb0c", position: "relative", top: 5 }} />
            </div>

            <p style={{ margin: "14px 0 0", fontSize: 15, color: "#5b6480" }}>Certificamos que</p>

            <h2
              style={{
                margin: "6px 0 0",
                fontFamily: '"Montserrat", Arial, sans-serif',
                fontSize: compacto ? 28 : 33,
                lineHeight: 1.15,
                fontWeight: 800,
                color: "#0040ce",
                maxWidth: 860,
              }}
            >
              {dados.nome}
            </h2>

            {(dados.cpf || dados.matricula) && (
              <p style={{ margin: "12px 0 0", fontSize: 13.5, color: "#5b6480", letterSpacing: "0.02em" }}>
                {dados.cpf ? `CPF ${dados.cpf}` : `Matrícula ${dados.matricula}`}
              </p>
            )}

          {dados.tipo === "organizacao" ? (
            <>
              <p style={{ margin: "18px 0 0", maxWidth: 900, fontSize: 18.5, lineHeight: 1.62 }}>
                atuou como <strong>MONITOR(A)</strong> da <strong>{evento}</strong>, realizada nos dias{" "}
                <strong style={{ whiteSpace: "nowrap" }}>09 e 10 de dezembro de 2026</strong>, na UNINASSAU Teresina, com carga horária{" "}
                <span style={{ whiteSpace: "nowrap" }}>
                  de <strong>{dados.horas} horas</strong>.
                </span>
              </p>
              <p style={{ margin: "12px 0 0", maxWidth: 800, fontSize: 16.5, lineHeight: 1.55, color: "#3b4463" }}>
                Agradecemos o empenho, a responsabilidade e o excelente desempenho demonstrados, que foram fundamentais
                para o sucesso do evento.
              </p>
            </>
          ) : dados.tipo === "coautoria" ? (
            <p style={{ margin: "16px 0 0", maxWidth: 930, fontSize: fonteTexto, lineHeight: 1.55 }}>
              participou como <strong>COAUTOR(A)</strong> do trabalho{" "}
              <strong>“{String(dados.titulo || "").trim().toLocaleUpperCase("pt-BR")}”</strong>, apresentado na modalidade{" "}
              <strong>{dados.formato}</strong> na <strong>{evento}</strong>, realizada nos dias <strong>{dados.datas}</strong>,
              em {dados.local}, com carga horária total de <strong>{dados.horas} horas</strong>.
            </p>
          ) : dados.apresentou && dados.titulo ? (
            <p style={{ margin: "16px 0 0", maxWidth: 930, fontSize: fonteTexto, lineHeight: 1.55 }}>
              apresentou o trabalho <strong>“{String(dados.titulo).trim().toLocaleUpperCase("pt-BR")}”</strong>,{" "}
              {listaCoautores ? (
                <>
                  em coautoria com <strong>{listaCoautores}</strong>,{" "}
                </>
              ) : null}
              na modalidade{" "}
              <strong>{dados.formato}</strong>, na <strong>{evento}</strong>, realizada nos dias{" "}
              <strong>{dados.datas}</strong>, em {dados.local}, com carga horária total de{" "}
              <strong>{dados.horas} horas</strong>.
            </p>
          ) : (
            <p style={{ margin: "18px 0 0", maxWidth: 800, fontSize: 18.5, lineHeight: 1.62 }}>
              participou da <strong>{evento}</strong>, realizada nos dias <strong>{dados.datas}</strong>, em{" "}
              {dados.local}, com carga horária total de <strong>{dados.horas} horas</strong>.
            </p>
          )}

            <p style={{ margin: "14px 0 0", fontSize: 14, color: "#5b6480" }}>Teresina, {dataEmissao(dados.emitido_em)}.</p>
          </div>

          <div style={{ width: "100%" }}>

            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <img
                src={assinatura.imagem}
                alt={`Assinatura de ${assinatura.nome}`}
                style={{ display: "block", height: compacto ? 92 : 104, width: "auto", marginBottom: 2 }}
              />
              <div style={{ width: 320, borderTop: "1.5px solid #011c63", paddingTop: 8 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: 15, color: "#011c63" }}>{assinatura.nome}</p>
                <p style={{ margin: 0, fontSize: 13, color: "#5b6480" }}>{assinatura.cargo}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default CertificadoDocumento;