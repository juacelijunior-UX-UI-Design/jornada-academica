import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Film, Loader2, Mail, MailPlus, Send, TriangleAlert, Upload, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { convidarProfessoresSemConta, enviarVideoProfessores, listarProfessores } from "@/lib/fn-equipe";

const MAX_MB = 60;

const iniciais = (nome) =>
  String(nome || "?")
    .split(/\s+/)
    .filter((p) => p.length > 2)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

// Primeiro e último nome, para caber na lista (o nome completo aparece no e-mail enviado).
function nomeCurto(nome) {
  const partes = String(nome || "").trim().split(/\s+/);
  if (partes.length <= 2) return partes.join(" ");
  const ultimo = partes[partes.length - 1];
  // "Júnior", "Filho", "Neta"... vêm junto com o sobrenome anterior (ex.: Edson Sousa Junior).
  if (/^(j[uú]nior|filho|filha|neto|neta|sobrinho|sobrinha)$/i.test(ultimo) && partes.length > 3) {
    return `${partes[0]} ${partes[partes.length - 2]} ${ultimo}`;
  }
  return `${partes[0]} ${ultimo}`;
}

// Envia o vídeo tutorial de avaliação, por e-mail, para todos os professores ativos da Equipe.
// O administrador escolhe o vídeo no aparelho; o site guarda o arquivo e manda o link no e-mail.
export default function EnviarVideoProfessores({ className = "" }) {
  const carregar = useServerFn(listarProfessores);
  const enviar = useServerFn(enviarVideoProfessores);
  const convidar = useServerFn(convidarProfessoresSemConta);
  const { data, refetch } = useQuery({ queryKey: ["professores-email"], queryFn: () => carregar() });
  const [convidando, setConvidando] = useState(false);
  const [convite, setConvite] = useState(null);
  const [erroConvite, setErroConvite] = useState("");
  const entrada = useRef(null);
  const [arquivo, setArquivo] = useState(null);
  const [etapa, setEtapa] = useState("");
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState(null);

  const professores = data?.ok ? data.professores : [];
  const semConta = professores.filter((p) => p.tem_conta === false);
  const ocupado = Boolean(etapa);

  // Convite em português (pelo Gmail do site) para quem ainda não criou conta.
  async function enviarConvite() {
    if (convidando || !semConta.length) return;
    if (!window.confirm(`Enviar o convite em português para ${semConta.length} professor(es) sem conta?`)) return;
    setErroConvite("");
    setConvidando(true);
    try {
      const res = await convidar();
      if (!res?.ok) setErroConvite(res?.erro || "Não foi possível enviar.");
      else {
        setConvite(res);
        refetch();
      }
    } catch {
      setErroConvite("Não foi possível enviar. Verifique a internet e tente de novo.");
    } finally {
      setConvidando(false);
    }
  }

  function escolher(f) {
    setErro("");
    setResultado(null);
    if (!f) return;
    if (!/^video\//.test(f.type) && !/\.(mp4|mov|m4v|webm)$/i.test(f.name)) return setErro("Escolha um arquivo de vídeo (MP4 ou MOV).");
    if (f.size > MAX_MB * 1024 * 1024) return setErro(`O vídeo deve ter até ${MAX_MB} MB.`);
    setArquivo(f);
  }

  async function disparar() {
    if (!arquivo || ocupado) return;
    if (!window.confirm(`Enviar o vídeo por e-mail para ${professores.length} professor(es)?`)) return;
    setErro("");
    try {
      setEtapa("Enviando o vídeo para o site…");
      const { file_url } = await base44.integrations.Core.UploadFile({ file: arquivo });
      setEtapa("Enviando os e-mails…");
      const res = await enviar({ data: { url: file_url } });
      if (!res?.ok) setErro(res?.erro || "Não foi possível enviar.");
      else setResultado(res);
    } catch {
      setErro("Não foi possível enviar o vídeo. Verifique a internet e tente de novo.");
    } finally {
      setEtapa("");
    }
  }

  if (data && !data.ok) return null;

  return (
    <section className={`jr-card p-5 ${className}`}>
      <h2 className="flex items-center gap-2 font-heading text-[1.1rem] font-extrabold text-navy">
        <Film className="h-5 w-5 text-royal" aria-hidden="true" />
        Enviar vídeo tutorial aos professores
      </h2>
      <p className="jr-legenda mt-1">
        O vídeo vai por e-mail (com o link para assistir, o prazo de 07/12 e o endereço do painel) para os{" "}
        <strong>{professores.length}</strong> professor(es) cadastrados na Equipe.
      </p>

      {professores.length > 0 && (
        <ul className="m-0 mt-3 grid list-none gap-2 p-0 sm:grid-cols-2">
          {professores.map((p) => (
            <li
              key={p.id}
              title={p.email}
              className="flex min-w-0 items-center gap-2.5 rounded-lg border border-linea bg-fundo/60 px-2.5 py-2"
            >
              <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-navy font-heading text-[0.72rem] font-extrabold text-amarelo">
                {iniciais(p.nome)}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[0.86rem] font-semibold text-navy">{nomeCurto(p.nome)}</span>
                <span className="block truncate text-[0.74rem] text-tinta-suave">{p.email}</span>
              </span>
              {p.tem_conta === false && (
                <span className="ml-auto flex-none whitespace-nowrap rounded-full bg-[#fdecee] px-2 py-0.5 text-[0.68rem] font-bold text-[#a3122a]">
                  Sem conta
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {resultado ? (
        <div className="mt-4 space-y-2">
          <div className={`jr-alerta ${resultado.enviados === resultado.total ? "jr-alerta-sucesso" : "jr-alerta-erro"}`} role="status">
            {resultado.enviados === resultado.total ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
            ) : (
              <TriangleAlert className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
            )}
            <span>
              E-mail enviado para <strong>{resultado.enviados}</strong> de <strong>{resultado.total}</strong> professor(es).
            </span>
          </div>
          <ul className="m-0 list-none divide-y divide-linea rounded-lg border border-linea p-0 text-[0.88rem]">
            {resultado.resultado.map((r) => (
              <li key={r.email} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0">
                  <strong className="block text-navy">{r.nome}</strong>
                  <span className="block break-all text-tinta-suave">{r.email}</span>
                </span>
                {r.enviado ? (
                  <span className="inline-flex flex-none items-center gap-1 font-semibold text-[#166b3b]">
                    <Mail className="h-4 w-4" aria-hidden="true" /> Enviado
                  </span>
                ) : (
                  <span className="inline-flex flex-none items-center gap-1 font-semibold text-vermelho-texto">
                    <X className="h-4 w-4" aria-hidden="true" /> Falhou
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <input
            ref={entrada}
            type="file"
            accept="video/*,.mp4,.mov"
            className="hidden"
            onChange={(e) => escolher(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => entrada.current?.click()}
            disabled={ocupado}
            className="jr-botao jr-botao-contorno"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {arquivo ? "Trocar vídeo" : "Escolher o vídeo"}
          </button>
          {arquivo && (
            <span className="min-w-0 max-w-full truncate text-[0.88rem] text-tinta sm:max-w-[14rem]" title={arquivo.name}>
              {arquivo.name} · {(arquivo.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB
            </span>
          )}
          <button
            type="button"
            onClick={disparar}
            disabled={!arquivo || ocupado || !professores.length}
            className="jr-botao jr-botao-cta px-5 sm:ml-auto"
          >
            {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
            {ocupado ? etapa : `Enviar para ${professores.length} professor(es)`}
          </button>
        </div>
      )}
      {erro && (
        <p className="jr-erro mt-2" role="alert">
          {erro}
        </p>
      )}

      {(semConta.length > 0 || convite) && (
        <div className="mt-5 rounded-xl border-2 border-amarelo bg-[#fff8db] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-amarelo text-navy">
              <MailPlus className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <strong className="block font-heading text-[0.98rem] font-extrabold text-navy">Convite para criar a conta</strong>
              <p className="m-0 text-[0.85rem] leading-snug text-tinta">
                Em português, com o passo a passo e o botão <strong>“Criar minha conta”</strong>, para quem ainda não tem conta no site.
              </p>
            </div>
            {!convite && (
              <button
                type="button"
                onClick={enviarConvite}
                disabled={convidando}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-navy px-4 font-semibold text-white hover:bg-royal disabled:opacity-60 sm:w-auto"
              >
                {convidando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
                {convidando ? "Enviando…" : `Enviar convite para ${semConta.length}`}
              </button>
            )}
          </div>
          {convite && (
            <div className={`jr-alerta mt-3 ${convite.enviados === convite.total ? "jr-alerta-sucesso" : "jr-alerta-erro"}`} role="status">
              {convite.enviados === convite.total ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
              ) : (
                <TriangleAlert className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
              )}
              <div>
                Convite enviado para <strong>{convite.enviados}</strong> de <strong>{convite.total}</strong> professor(es).
                {convite.resultado.some((r) => !r.enviado) && (
                  <ul className="m-0 mt-1 list-none p-0 text-[0.85rem]">
                    {convite.resultado.filter((r) => !r.enviado).map((r) => (
                      <li key={r.email} className="flex items-center gap-1">
                        <X className="h-3.5 w-3.5 flex-none" aria-hidden="true" /> {r.email}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
          {erroConvite && (
            <p className="jr-erro mt-2" role="alert">
              {erroConvite}
            </p>
          )}
        </div>
      )}
    </section>
  );
}