import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, ClipboardList, Clock, FileCheck2, Hourglass, Loader2, Lock, Presentation, Settings, Timer, UserRound } from "lucide-react";
import { carregarAdmin } from "@/lib/fn-admin";
import { CARGA_HORARIA_APRESENTACAO, CARGA_HORARIA_PARTICIPANTE } from "@/lib/evento";
import ConfigFormulario from "@/components/gerenciador/ConfigFormulario";
import EmissaoCard from "@/components/gerenciador/EmissaoCard";
import PainelCabecalho from "@/components/painel/PainelCabecalho";

export const Route = createFileRoute("/_authed/painel/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações e certificados | Painel da Jornada" }] }),
  component: ConfiguracoesPage,
});

const CORES_NUMERO = {
  navy: { tile: "bg-navy text-amarelo", barra: "bg-navy" },
  verde: { tile: "bg-[#e8f6ee] text-[#166b3b]", barra: "bg-[#1e8e4e]" },
  azul: { tile: "bg-[#e9effc] text-[#0040ce]", barra: "bg-royal" },
  amarelo: { tile: "bg-[#fff6d9] text-[#7a5800]", barra: "bg-amarelo" },
};

function Numero({ Icone, valor, rotulo, detalhe, cor = "navy" }) {
  const c = CORES_NUMERO[cor];
  return (
    <div className="jr-card relative min-w-0 overflow-hidden p-4 sm:p-5">
      <span className={`absolute inset-x-0 top-0 h-1 ${c.barra}`} aria-hidden="true" />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.85rem] font-semibold leading-snug text-tinta-suave">{rotulo}</span>
        <span className={`grid h-9 w-9 flex-none place-items-center rounded-lg ${c.tile}`}>
          <Icone className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
        </span>
      </div>
      <span className="mt-2 block font-heading text-[2rem] font-extrabold leading-none text-navy">
        {Number(valor || 0).toLocaleString("pt-BR")}
      </span>
      {detalhe && <span className="mt-1.5 block text-[0.8rem] leading-snug text-tinta-suave">{detalhe}</span>}
    </div>
  );
}

// Cabeçalho padrão dos blocos da página (mesmo estilo do formulário de configurações).
function CabecalhoBloco({ id, Icone, titulo, descricao }) {
  return (
    <div className="flex items-start gap-3 border-b border-linea px-5 py-4 sm:px-6">
      <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-navy text-amarelo">
        <Icone className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 id={id} className="font-heading text-[1.15rem] font-extrabold leading-tight text-navy">
          {titulo}
        </h2>
        {descricao && <p className="jr-legenda mt-0.5">{descricao}</p>}
      </div>
    </div>
  );
}

// Dias que faltam até uma data "dd/mm/aaaa" (ou "aaaa-mm-dd"), no fuso de Teresina.
function diasAte(data) {
  const s = String(data || "");
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/) || s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const [a, mes, d] = s.includes("/") ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]];
  const hoje = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Fortaleza" }));
  hoje.setHours(0, 0, 0, 0);
  return Math.round((new Date(Number(a), Number(mes) - 1, Number(d)) - hoje) / 86400000);
}

// Faixa de situação: certificados bloqueados (com contagem regressiva) ou liberados, e a regra atual.
function Situacao({ data }) {
  const dias = diasAte(data.liberacao);
  const liberado = data.liberado;
  return (
    <section className="jr-card relative overflow-hidden">
      {/* Filete superior na cor da situação, como nos cartões de números. */}
      <span className={`absolute inset-x-0 top-0 h-1 ${liberado ? "bg-[#1e8e4e]" : "bg-navy"}`} aria-hidden="true" />
      <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            className={`grid h-12 w-12 flex-none place-items-center rounded-xl ${
              liberado ? "bg-[#1e8e4e] text-white" : "bg-navy text-amarelo"
            }`}
          >
            {liberado ? <CheckCircle2 className="h-6 w-6" aria-hidden="true" /> : <Lock className="h-6 w-6" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <p className="m-0 text-[0.72rem] font-bold uppercase tracking-[0.14em] text-tinta-suave">Certificados</p>
            <p className="m-0 break-words font-heading text-[1.2rem] font-extrabold leading-snug text-navy">
              {liberado ? "Liberados para emissão e download" : `Bloqueados até ${data.liberacao}`}
            </p>
          </div>
        </div>
        {!liberado && dias != null && dias > 0 && (
          <span className="jr-selo min-h-11 flex-none self-start bg-amarelo px-4 font-heading text-[0.95rem] font-extrabold text-navy sm:self-auto">
            <Hourglass className="h-4 w-4 flex-none" aria-hidden="true" />
            {dias === 1 ? "Falta 1 dia" : `Faltam ${dias} dias`}
          </span>
        )}
      </div>
      {/* A regra fica na faixa de baixo, separada do status. */}
      <div className="flex items-start gap-2.5 border-t border-linea bg-fundo/70 px-5 py-3 sm:px-6">
        <Clock className="mt-0.5 h-4 w-4 flex-none text-royal" aria-hidden="true" />
        <p className="m-0 text-[0.88rem] leading-snug text-tinta-suave">
          <strong className="font-semibold text-navy">Regra de aprovação:</strong> {data.regra}
        </p>
      </div>
    </section>
  );
}

// Regra fixa do sistema (não muda pelo painel): 20 h para quem apresentou, 4 h para os demais.
function CargaHoraria() {
  const Item = ({ horas, Icone, cor, titulo, texto }) => (
    <li className="flex items-center gap-4 rounded-xl border border-linea p-3.5">
      <span className={`grid h-16 w-16 flex-none place-items-center rounded-2xl ${cor}`}>
        <span className="text-center leading-none">
          <span className="block font-heading text-[1.5rem] font-extrabold">{horas}</span>
          <span className="block text-[0.72rem] font-bold uppercase tracking-wide">horas</span>
        </span>
      </span>
      <span className="min-w-0">
        <strong className="flex items-center gap-1.5 font-heading text-[1rem] text-navy">
          <Icone className="h-4 w-4 text-royal" aria-hidden="true" />
          {titulo}
        </strong>
        <span className="mt-0.5 block text-[0.88rem] leading-snug text-tinta-suave">{texto}</span>
      </span>
    </li>
  );
  return (
    <section className="jr-card overflow-hidden" aria-labelledby="titulo-carga">
      <CabecalhoBloco id="titulo-carga" Icone={Timer} titulo="Carga horária do certificado" descricao="Definida automaticamente pelo sistema." />
      <ul className="space-y-3 p-5 sm:p-6">
        <Item
          horas={CARGA_HORARIA_APRESENTACAO}
          Icone={Presentation}
          cor="bg-[#e8f6ee] text-[#166b3b]"
          titulo="Apresentou o trabalho"
          texto='Submeteu e a banca marcou "Apresentou" em Inscrições.'
        />
        <Item
          horas={CARGA_HORARIA_PARTICIPANTE}
          Icone={UserRound}
          cor="bg-[#e9effc] text-[#0040ce]"
          titulo="Participou do evento"
          texto="Participante, ou submeteu e não apresentou, com presença registrada."
        />
      </ul>
    </section>
  );
}

function ConfiguracoesPage() {
  const carregar = useServerFn(carregarAdmin);
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ["admin"], queryFn: () => carregar() });
  const recarregar = () => queryClient.invalidateQueries({ queryKey: ["admin"] });

  return (
    <>
      <PainelCabecalho
        Icone={Settings}
        titulo="Configurações e certificados"
        descricao="Regra de aprovação, datas, assinaturas e emissão dos certificados."
      />

      {isLoading && (
        <p className="jr-card flex items-center gap-3 p-6 text-tinta-suave">
          <Loader2 className="h-5 w-5 animate-spin text-royal" aria-hidden="true" />
          Carregando dados do evento…
        </p>
      )}

      {isError && (
        <div className="jr-alerta jr-alerta-erro" role="alert">
          Não foi possível carregar os dados. Recarregue a página.
        </div>
      )}

      {data && !data.ok && (
        <div className="jr-alerta jr-alerta-erro" role="alert">{data.erro}</div>
      )}

      {data?.ok && (
        <div className="space-y-5">
          <Situacao data={data} />

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Numero Icone={ClipboardList} valor={data.total_inscritos} rotulo="Inscritos" detalhe="Submissões e participantes" cor="navy" />
            <Numero
              Icone={Presentation}
              valor={data.aptos_20h ?? 0}
              rotulo={`Aptos · ${CARGA_HORARIA_APRESENTACAO} h`}
              detalhe="Apresentaram o trabalho"
              cor="verde"
            />
            <Numero
              Icone={UserRound}
              valor={data.aptos_4h ?? 0}
              rotulo={`Aptos · ${CARGA_HORARIA_PARTICIPANTE} h`}
              detalhe="Com presença registrada"
              cor="azul"
            />
            <Numero Icone={FileCheck2} valor={data.total_certificados} rotulo="Certificados emitidos" detalhe="Já gerados pelo sistema" cor="amarelo" />
          </div>

          {/* Configurações à esquerda; carga horária e emissão à direita */}
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <ConfigFormulario config={data.configuracao} cargaTotal={data.carga_horaria_total} onSalvo={recarregar} />
            <div className="space-y-5">
              <CargaHoraria />
              <EmissaoCard admin={data} onAtualizar={recarregar} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}