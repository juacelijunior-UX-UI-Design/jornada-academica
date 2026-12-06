import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Crown, GraduationCap, Headset, Loader2, Search, UserRound } from "lucide-react";
import { resumoPorAvaliador } from "@/lib/fn-fichas";
import { NOTA_MAXIMA_FICHA, formatarNota } from "@/lib/ficha";

const ROTULO = { professor: "Professor(a)", suporte: "Suporte", administrador: "Administração", externo: "Sem conta" };

const ESTILOS = {
  professor: { classe: "border-[#a8dcbc] bg-[#e8f6ee] text-[#166b3b]", icone: "bg-[#166b3b] text-white", Icone: GraduationCap },
  suporte: { classe: "border-[#b7c8f0] bg-[#e9effc] text-[#0040ce]", icone: "bg-[#0040ce] text-white", Icone: Headset },
  administrador: { classe: "border-[#d9c8ff] bg-[#f3edff] text-[#5b2fbf]", icone: "bg-[#5b2fbf] text-white", Icone: Crown },
  externo: { classe: "border-dashed border-linea text-tinta-suave", icone: "bg-[#5b6480] text-white", Icone: UserRound },
};

const iniciais = (nome) =>
  String(nome || "?")
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

const semAcento = (t) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const quando = (iso) =>
  iso
    ? new Date(iso).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Sao_Paulo",
      })
    : "";

function CartaoAvaliador({ avaliador: a, total, onAbrir }) {
  const estilo = ESTILOS[a.perfil] || ESTILOS.externo;
  const { Icone } = estilo;
  const pct = total ? Math.min(100, Math.round((a.completas / total) * 100)) : 0;
  return (
    <article className="jr-card flex min-w-0 flex-col p-4">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`grid h-10 w-10 flex-none place-items-center rounded-full font-heading text-[0.82rem] font-extrabold ${estilo.icone}`}
          aria-hidden="true"
        >
          {iniciais(a.nome)}
        </span>
        <div className="min-w-0">
          <strong className="block break-words text-[0.95rem] leading-snug text-navy">{a.nome}</strong>
          <span className={`jr-selo mt-1 min-h-7 gap-1.5 px-2 text-[0.72rem] ${estilo.classe}`}>
            <Icone className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
            {ROTULO[a.perfil] || "Avaliador(a)"}
          </span>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[0.8rem] font-semibold text-tinta-suave">Fichas concluídas</span>
          <strong className="font-heading text-[1rem] text-navy">
            {a.completas}
            <span className="text-[0.8rem] font-semibold text-tinta-suave"> / {total}</span>
          </strong>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#dfe5f2]" aria-hidden="true">
          <div className="h-full rounded-full bg-[#1f9d55]" style={{ width: `${pct}%` }} />
        </div>
        <p className="m-0 mt-1 text-[0.75rem] text-tinta-suave">
          {pct}% dos trabalhos{a.iniciadas > 0 ? ` · ${a.iniciadas} em andamento` : ""}
        </p>
      </div>

      <dl className="m-0 mt-3 grid grid-cols-2 gap-2 rounded-lg bg-fundo px-3 py-2 text-center">
        <div>
          <dt className="text-[0.7rem] font-semibold uppercase tracking-wide text-tinta-suave">Média</dt>
          <dd className="m-0 font-heading text-[1rem] font-extrabold text-navy">
            {a.completas ? formatarNota(a.media) : "—"}
            <span className="text-[0.7rem] font-semibold text-tinta-suave"> / {NOTA_MAXIMA_FICHA}</span>
          </dd>
        </div>
        <div>
          <dt className="text-[0.7rem] font-semibold uppercase tracking-wide text-tinta-suave">Última ficha</dt>
          <dd className="m-0 text-[0.8rem] font-semibold text-navy">{a.ultima ? quando(a.ultima) : "—"}</dd>
        </div>
      </dl>

      <button type="button" onClick={() => onAbrir(a)} className="jr-botao jr-botao-primario mt-3 w-full">
        Abrir fichas
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </article>
  );
}

export default function AvaliacaoPorProfessor({ onAbrir }) {
  const buscar = useServerFn(resumoPorAvaliador);
  const { data, isLoading } = useQuery({ queryKey: ["resumo-avaliadores"], queryFn: () => buscar(), staleTime: 30000 });
  const [busca, setBusca] = useState("");

  const avaliadores = useMemo(() => {
    const termo = semAcento(busca.trim());
    const lista = data?.ok ? data.avaliadores : [];
    const filtrada = termo ? lista.filter((a) => semAcento(a.nome).includes(termo)) : lista;
    return [...filtrada].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
  }, [data, busca]);

  if (isLoading) {
    return (
      <div className="grid min-h-[16rem] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-royal" aria-label="Carregando avaliadores" />
      </div>
    );
  }
  if (!data?.ok) return <div className="jr-alerta jr-alerta-erro">{data?.erro || "Não foi possível carregar os avaliadores."}</div>;

  return (
    <div className="min-w-0 space-y-4">
      <section className="jr-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <h2 className="m-0 font-heading text-[1.05rem] font-extrabold text-navy">Fichas de cada professor</h2>
          <p className="jr-legenda m-0">Escolha um avaliador para lançar ou conferir as fichas dele.</p>
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Buscar avaliador</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome"
            className="jr-input !min-h-10 pl-9"
          />
        </label>
      </section>

      {avaliadores.length === 0 ? (
        <p className="jr-card p-6 text-center text-tinta-suave">Nenhum avaliador encontrado.</p>
      ) : (
        <div className="grid min-w-0 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {avaliadores.map((a) => (
            <CartaoAvaliador key={a.chave} avaliador={a} total={data.total_trabalhos} onAbrir={onAbrir} />
          ))}
        </div>
      )}
    </div>
  );
}