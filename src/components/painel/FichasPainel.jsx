import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Eye, Filter, Loader2, Lock, Printer, Save, Search, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { listarFichas, obterFicha, salvarFicha } from "@/lib/fn-fichas";
import {
  CRITERIOS_FICHA,
  NOTA_MAXIMA_FICHA,
  REFERENCIA_NOTAS,
  chaveExterno,
  formatarNota,
  normalizarNota,
  notasCompletas,
  somaNotas,
} from "@/lib/ficha";
import { DIAS_FICHAS, LOGO_JORNADA, hojeEmBrasilia } from "@/lib/evento";
import { DIAS_CRONOGRAMA } from "@/lib/cronograma";
import { Image } from "@/components/ui/image";
import TrabalhoDetalhes from "@/components/painel/TrabalhoDetalhes";

const MODALIDADE = { banner: "Banner", comunicacao_oral: "Comunicação Oral" };
const AZUL_DOC = "#1F4E79";
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : "";
const DIA_CURTO = Object.fromEntries(DIAS_CRONOGRAMA.map((d) => [d.dia, d.curto]));
const rotuloApresentacao = (ap) => (ap ? [DIA_CURTO[ap.dia], ap.horario, ap.local].filter(Boolean).join(" · ") : "");
// Ordem do cronograma oficial (dia e posição no documento); quem não está no cronograma vai para o fim.
export const ordemTrabalhos = (a, b) =>
  (a.apresentacao?.dia || "9").localeCompare(b.apresentacao?.dia || "9") ||
  (a.apresentacao?.ordem ?? 1e6) - (b.apresentacao?.ordem ?? 1e6) ||
  (a.curso || "").localeCompare(b.curso || "", "pt-BR") ||
  (a.formato === b.formato ? 0 : a.formato === "banner" ? -1 : 1) ||
  a.titulo.localeCompare(b.titulo, "pt-BR");

function statusFicha(t) {
  if (!t.minha) return { chave: "sem", rotulo: "Sem ficha", classe: "bg-[#eef1f7] text-tinta-suave" };
  if (!t.minha.completa) return { chave: "incompleta", rotulo: "Incompleta", classe: "bg-[#fff4cc] text-[#7a5a00]" };
  return { chave: "concluida", rotulo: `${formatarNota(t.minha.total)}/${NOTA_MAXIMA_FICHA}`, classe: "bg-[#e3f5ea] text-[#146c3a]" };
}

// ---------------------------------------------------------------- seletor de avaliador
// Administração e suporte escolhem em nome de quem a ficha está sendo lançada.
export function SeletorAvaliador({ avaliadores, atual, onTrocar, compacto = false }) {
  const [novo, setNovo] = useState(false);
  const [nome, setNome] = useState("");
  const lista = !atual || avaliadores.some((a) => a.chave === atual.chave) ? avaliadores : [...avaliadores, atual];
  const ROTULO = { professor: "Professor(a)", suporte: "Suporte", administrador: "Administração", externo: "Sem conta" };

  if (novo) {
    return (
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const n = nome.trim().replace(/\s+/g, " ");
          if (n.split(" ").length < 2) return toast.error("Informe nome e sobrenome do avaliador.");
          onTrocar({ chave: chaveExterno(n), nome: n });
          setNovo(false);
          setNome("");
        }}
      >
        <input
          autoFocus
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Nome do avaliador"
          maxLength={120}
          className="jr-input !min-h-9 w-64 max-w-full py-1"
          aria-label="Nome do avaliador sem conta"
        />
        <button type="submit" className="jr-botao jr-botao-primario !min-h-9 px-3 py-1 text-[0.85rem]">
          Usar
        </button>
        <button type="button" onClick={() => setNovo(false)} className="text-[0.85rem] font-semibold text-tinta-suave">
          Cancelar
        </button>
      </form>
    );
  }

  return (
    <label className={`relative max-w-full items-center ${compacto ? "flex w-full" : "inline-flex align-middle"}`}>
      <span className="sr-only">Selecionar avaliador</span>
      <UserRound className="pointer-events-none absolute left-2.5 h-4 w-4 text-royal" aria-hidden="true" />
      <select
        value={atual?.chave || ""}
        onChange={(e) => {
          if (e.target.value === "__novo") return setNovo(true);
          const a = lista.find((x) => x.chave === e.target.value);
          if (a) onTrocar(a);
        }}
        className={`cursor-pointer appearance-none truncate rounded-lg border-2 border-royal py-1.5 pl-8 pr-8 font-bold hover:bg-[#e2eaff] focus:outline-none focus:ring-2 focus:ring-royal/40 ${
          atual ? "bg-[#eef3ff] text-navy" : "bg-white text-tinta-suave"
        } ${compacto ? "w-full" : "max-w-full"}`}
      >
        {!atual && (
          <option value="" disabled>
            Selecionar avaliador…
          </option>
        )}
        {lista.map((a) => (
          <option key={a.chave} value={a.chave}>
            {a.nome}
            {a.perfil && ROTULO[a.perfil] ? ` (${ROTULO[a.perfil]})` : ""}
          </option>
        ))}
        <option value="__novo">+ Outro avaliador (sem conta)…</option>
      </select>
      <span className="pointer-events-none absolute right-2.5 text-[0.7rem] text-royal" aria-hidden="true">
        ▼
      </span>
    </label>
  );
}

// Professor/avaliador: identificado automaticamente pela conta com que entrou (não dá para trocar).
const ROTULO_PERFIL = { professor: "Professor(a)", avaliador: "Avaliador(a)", suporte: "Suporte", administrador: "Administração" };
export function AvaliadorIdentificado({ atual, compacto = false }) {
  return (
    <span
      className={`relative max-w-full items-center gap-2 rounded-lg border-2 border-royal bg-[#eef3ff] py-1.5 pl-2.5 pr-3 font-bold text-navy ${
        compacto ? "flex w-full" : "inline-flex align-middle"
      }`}
      title="Identificado automaticamente pela sua conta"
    >
      <UserRound className="h-4 w-4 flex-none text-royal" aria-hidden="true" />
      <span className={`min-w-0 ${compacto ? "leading-snug" : "truncate"}`}>
        {atual.nome}
        {ROTULO_PERFIL[atual.perfil] ? ` (${ROTULO_PERFIL[atual.perfil]})` : ""}
      </span>
      <CheckCircle2 className="ml-auto h-4 w-4 flex-none text-[#1f9d55]" aria-label="Identificado pela sua conta" />
    </span>
  );
}

// Gestão escolhe o avaliador; professor/avaliador aparece identificado.
function CampoAvaliador({ gestao, avaliadores, atual, onTrocar, compacto = false }) {
  return gestao ? (
    <SeletorAvaliador avaliadores={avaliadores} atual={atual} onTrocar={onTrocar} compacto={compacto} />
  ) : (
    <AvaliadorIdentificado atual={atual} compacto={compacto} />
  );
}

// ---------------------------------------------------------------- lista
function ListaTrabalhos({ trabalhos, selecionado, onSelecionar, gestao, avaliador, seletor }) {
  const [busca, setBusca] = useState("");
  const [curso, setCurso] = useState("");
  const [modalidade, setModalidade] = useState("");
  const [status, setStatus] = useState("");
  const [dia, setDia] = useState(() => {
    const hoje = hojeEmBrasilia();
    return DIAS_CRONOGRAMA.some((d) => d.dia === hoje) ? hoje : DIAS_CRONOGRAMA[0].dia;
  });
  const doDia = useMemo(() => trabalhos.filter((t) => (t.apresentacao?.dia || "") === dia), [trabalhos, dia]);
  const semDia = useMemo(() => trabalhos.filter((t) => !t.apresentacao), [trabalhos]);
  const porDia = useMemo(() => {
    const m = {};
    for (const t of trabalhos) if (t.apresentacao) m[t.apresentacao.dia] = (m[t.apresentacao.dia] || 0) + 1;
    return m;
  }, [trabalhos]);

  const cursos = useMemo(() => {
    const m = new Map();
    for (const t of doDia) m.set(t.curso || "Sem curso", (m.get(t.curso || "Sem curso") || 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));
  }, [doDia]);

  const filtrados = useMemo(() => {
    const q = norm(busca.trim());
    return (dia === "sem" ? semDia : doDia)
      .filter((t) => !curso || (t.curso || "Sem curso") === curso)
      .filter((t) => !modalidade || t.formato === modalidade)
      .filter((t) => !status || statusFicha(t).chave === status)
      .filter((t) => !q || norm(`${t.titulo} ${t.nome} ${t.curso} ${t.apresentacao?.local || ""}`).includes(q))
      .sort(ordemTrabalhos);
  }, [doDia, semDia, dia, busca, curso, modalidade, status]);

  const feitas = trabalhos.filter((t) => t.minha?.completa).length;

  return (
    <section className="jr-card flex min-w-0 flex-col p-3 sm:p-4 xl:max-h-[calc(100vh-7rem)]">
      <div className="rounded-xl bg-fundo px-2.5 py-2 sm:px-3 sm:py-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-[0.8rem] font-semibold text-tinta-suave sm:text-[0.85rem]">
            {gestao ? (avaliador ? `Fichas de ${avaliador.nome.split(" ")[0]}` : "Fichas do avaliador") : "Suas fichas concluídas"}
          </span>
          <strong className="font-heading text-[1.1rem] text-navy">
            {feitas}/{trabalhos.length}
          </strong>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#dfe5f2]" aria-hidden="true">
          <div className="h-full rounded-full bg-[#1f9d55]" style={{ width: `${trabalhos.length ? (feitas / trabalhos.length) * 100 : 0}%` }} />
        </div>
        {seletor && <div className="mt-2 xl:hidden">{seletor}</div>}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-fundo p-1" role="tablist" aria-label="Dia da apresentação">
        {DIAS_CRONOGRAMA.map((d) => {
          const ativo = dia === d.dia;
          return (
            <button
              key={d.dia}
              type="button"
              role="tab"
              aria-selected={ativo}
              onClick={() => {
                setDia(d.dia);
                setCurso("");
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[0.85rem] font-bold transition-colors ${
                ativo ? "bg-navy text-white shadow-sm" : "text-navy hover:bg-white"
              }`}
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              {d.curto}
              <span className={`rounded-full px-1.5 text-[0.72rem] ${ativo ? "bg-white/20" : "bg-white text-tinta-suave"}`}>{porDia[d.dia] || 0}</span>
            </button>
          );
        })}
      </div>
      {semDia.length > 0 && (
        <button
          type="button"
          onClick={() => setDia(dia === "sem" ? DIAS_CRONOGRAMA[0].dia : "sem")}
          className="mt-1.5 text-left text-[0.78rem] font-semibold text-royal underline-offset-2 hover:underline"
        >
          {dia === "sem" ? "← Voltar ao cronograma" : `${semDia.length} trabalho(s) fora do cronograma`}
        </button>
      )}

      <label className="relative mt-3 block">
        <span className="sr-only">Buscar trabalho</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Título, apresentador ou curso"
          className="jr-input !min-h-10 pl-9"
        />
      </label>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="col-span-2">
          <span className="sr-only">Curso</span>
          <select className="jr-input !min-h-10" value={curso} onChange={(e) => setCurso(e.target.value)}>
            <option value="">Todos os cursos ({dia === "sem" ? semDia.length : doDia.length})</option>
            {cursos.map(([c, n]) => (
              <option key={c} value={c}>
                {c} ({n})
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Modalidade</span>
          <select className="jr-input !min-h-10" value={modalidade} onChange={(e) => setModalidade(e.target.value)}>
            <option value="">Modalidade</option>
            <option value="banner">Banner</option>
            <option value="comunicacao_oral">Comunicação Oral</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Situação da ficha</span>
          <select className="jr-input !min-h-10" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Situação</option>
            <option value="sem">Sem ficha</option>
            <option value="incompleta">Incompleta</option>
            <option value="concluida">Concluída</option>
          </select>
        </label>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[0.8rem] text-tinta-suave">
        <Filter className="h-3.5 w-3.5" aria-hidden="true" />
        {filtrados.length} trabalho{filtrados.length === 1 ? "" : "s"}
        {dia !== "sem" && <> · ordem do cronograma de {DIAS_CRONOGRAMA.find((d) => d.dia === dia)?.longo}</>}
      </p>

      <ul className="m-0 mt-2 min-w-0 flex-1 list-none space-y-1.5 p-0 pr-1 xl:min-h-0 xl:overflow-y-auto">
        {filtrados.map((t) => {
          const s = statusFicha(t);
          const ativo = t.id === selecionado;
          return (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onSelecionar(t.id)}
                aria-current={ativo ? "true" : undefined}
                className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  ativo ? "border-royal bg-[#eef3ff]" : "border-linea bg-white hover:border-[#b8c4e3]"
                }`}
              >
                {t.apresentacao && (
                  <span className="mb-1 flex flex-wrap items-center gap-1.5 text-[0.72rem] font-bold">
                    <span className="rounded bg-navy px-1.5 py-0.5 tabular-nums text-white">{String(t.apresentacao.ordem).padStart(3, "0")}</span>
                    {t.apresentacao.horario && <span className="rounded bg-[#fff4cc] px-1.5 py-0.5 tabular-nums text-[#7a5a00]">{t.apresentacao.horario}</span>}
                    <span className="rounded bg-[#eef3ff] px-1.5 py-0.5 text-royal">{t.apresentacao.local}</span>
                  </span>
                )}
                <span className="line-clamp-2 text-[0.88rem] font-semibold leading-snug text-navy">{t.titulo || "Sem título"}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.75rem] text-tinta-suave">
                  <span className="truncate">{t.curso || "Sem curso"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{MODALIDADE[t.formato] || "—"}</span>
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-[0.72rem] font-bold ${s.classe}`}>{s.rotulo}</span>
                </span>
                {gestao && t.fichas > 0 && (
                  <span className="mt-1 block text-[0.72rem] text-tinta-suave">
                    {t.fichas} ficha{t.fichas === 1 ? "" : "s"} completa{t.fichas === 1 ? "" : "s"} · média {formatarNota(t.media)}
                  </span>
                )}
              </button>
            </li>
          );
        })}
        {filtrados.length === 0 && <li className="px-1 py-6 text-center text-tinta-suave">Nenhum trabalho encontrado.</li>}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- campo de nota (célula da tabela)
function CampoNota({ valor, onMudar, rotulo }) {
  const [texto, setTexto] = useState(valor === null ? "" : formatarNota(valor));
  useEffect(() => setTexto(valor === null ? "" : formatarNota(valor)), [valor]);
  const invalido = texto.trim() !== "" && normalizarNota(texto) === undefined;
  const confirmar = () => {
    const n = normalizarNota(texto);
    if (n !== undefined && n !== valor) onMudar(n);
  };
  return (
    <span className="inline-flex flex-col items-center">
      <input
        type="text"
        inputMode="decimal"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            confirmar();
            const todos = [...document.querySelectorAll("[data-nota-ficha]")];
            todos[todos.indexOf(e.currentTarget) + 1]?.focus();
          }
        }}
        data-nota-ficha
        aria-invalid={invalido || undefined}
        aria-label={`Nota de ${rotulo}, de 0 a 10`}
        placeholder="____"
        className={`h-10 w-16 rounded-md border-2 bg-white text-center font-heading text-[1.05rem] font-extrabold text-navy placeholder:font-normal placeholder:text-[#9aa3b8] focus:border-royal focus:outline-none print:h-auto print:border-0 ${
          invalido ? "border-[#d92d20]" : typeof valor === "number" ? "border-[#9fb3e6]" : "border-dashed border-[#b8c4e3]"
        }`}
      />
      {invalido && <span className="mt-1 text-[0.7rem] text-[#b42318]">0 a 10</span>}
    </span>
  );
}

// ---------------------------------------------------------------- ficha (mesmo modelo do documento)
function Ficha({ id, avaliador, avaliadores, gestao, onTrocarAvaliador, onProximo, onVoltar, temProximo, posicao, totalTrabalhos }) {
  const qc = useQueryClient();
  const buscar = useServerFn(obterFicha);
  const salvar = useServerFn(salvarFicha);
  const { data, isLoading } = useQuery({
    queryKey: ["ficha", id, avaliador.chave],
    queryFn: () => buscar({ data: { id, avaliador: avaliador.chave, avaliador_nome: avaliador.nome } }),
    staleTime: 0,
  });

  const [notas, setNotas] = useState(CRITERIOS_FICHA.map(() => null));
  const [obs, setObs] = useState("");
  const [estado, setEstado] = useState({ salvando: false, salvoEm: null, sujo: false });
  const [vendo, setVendo] = useState(false);
  const temporizador = useRef(null);
  const ultimo = useRef(null);

  useEffect(() => {
    if (!data?.ok) return;
    setNotas(data.minha.notas);
    setObs(data.minha.observacoes);
    setEstado({ salvando: false, salvoEm: data.minha.atualizado_em, sujo: false });
  }, [data]);

  async function gravar(n = notas, o = obs) {
    clearTimeout(temporizador.current);
    const chave = JSON.stringify([n, o]);
    ultimo.current = chave;
    setEstado((e) => ({ ...e, salvando: true }));
    try {
      const r = await salvar({ data: { id, notas: n, observacoes: o, avaliador: avaliador.chave, avaliador_nome: avaliador.nome } });
      if (!r?.ok) throw new Error(r?.erro || "Não foi possível salvar.");
      if (ultimo.current === chave) setEstado({ salvando: false, salvoEm: r.salvo_em, sujo: false });
      // Atualiza a lista desse avaliador (a do professor fica guardada sem a chave, por isso busca por "fichas").
      qc.setQueriesData({ queryKey: ["fichas"] }, (d) =>
        d?.ok && d.avaliador?.chave === avaliador.chave
          ? { ...d, trabalhos: d.trabalhos.map((t) => (t.id === id ? { ...t, minha: { total: r.total, completa: r.completa } } : t)) }
          : d,
      );
      qc.invalidateQueries({ queryKey: ["ranking-fichas"] });
      return true;
    } catch (e) {
      setEstado((s) => ({ ...s, salvando: false }));
      toast.error(e.message || "Não foi possível salvar a ficha.");
      return false;
    }
  }

  // Salva sozinho 1,2 s depois da última alteração.
  function agendar(n, o) {
    setEstado((e) => ({ ...e, sujo: true }));
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => gravar(n, o), 1200);
  }
  useEffect(() => () => clearTimeout(temporizador.current), []);

  if (isLoading) {
    return (
      <div className="jr-card grid min-h-[20rem] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-royal" aria-label="Carregando ficha" />
      </div>
    );
  }
  if (!data?.ok) return <div className="jr-alerta jr-alerta-erro">{data?.erro || "Não foi possível abrir a ficha."}</div>;

  const t = data.trabalho;
  const total = somaNotas(notas);
  const preenchidas = notas.filter((n) => typeof n === "number").length;
  const completa = notasCompletas(notas);
  const mudarNota = (k, v) => {
    const n = notas.map((x, j) => (j === k ? v : x));
    setNotas(n);
    agendar(n, obs);
  };

  return (
    <div className="min-w-0 space-y-5">
      <div className="overflow-hidden rounded-xl border border-linea bg-white shadow-sm print:overflow-visible print:border-0 print:shadow-none">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-linea bg-[#f6f8fc] px-4 py-2.5 print:hidden">
        <button type="button" onClick={onVoltar} className="inline-flex items-center gap-1.5 text-[0.9rem] font-semibold text-royal xl:hidden">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar à lista
        </button>
        {posicao > 0 && (
          <span className="text-[0.82rem] font-semibold text-tinta-suave">
            Trabalho {posicao} de {totalTrabalhos}
          </span>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" onClick={() => setVendo(true)} className="jr-botao jr-botao-contorno !min-h-9 bg-white px-3 text-[0.88rem]">
            <Eye className="h-4 w-4" aria-hidden="true" />
            Ver trabalho
          </button>
          <button type="button" onClick={() => window.print()} className="jr-botao jr-botao-contorno !min-h-9 bg-white px-3 text-[0.88rem]">
            <Printer className="h-4 w-4" aria-hidden="true" />
            Imprimir ficha
          </button>
        </div>
      </div>

      {/* Documento: mesmo modelo da ficha em Word */}
      <article className="ficha-doc bg-white px-5 py-7 text-[#1b1f2a] sm:px-10 sm:py-8 print:py-0">
        <header className="text-center">
          <Image src={LOGO_JORNADA} alt="6ª Jornada Acadêmica" fittingType="fit" className="mx-auto h-[84px] w-auto sm:h-[96px] print:h-[72px]" />
          <h2 className="mt-4 font-sans text-[1.15rem] font-bold tracking-wide sm:text-[1.35rem]" style={{ color: AZUL_DOC }}>
            FICHA DE AVALIAÇÃO DE TRABALHOS CIENTÍFICOS
          </h2>
          <p className="m-0 text-[0.8rem] italic tracking-[0.08em]" style={{ color: "#4f81bd" }}>
            COMISSÃO CIENTÍFICA DE AVALIAÇÃO
          </p>
        </header>

        <h3 className="mt-7 text-[1rem] font-bold print:mt-4" style={{ color: AZUL_DOC }}>
          Identificação do trabalho
        </h3>
        <dl className="m-0 mt-2 space-y-2.5 text-[0.95rem]">
          <div className="flex flex-wrap items-baseline gap-x-2 border-b border-[#9aa3b8] pb-1">
            <dt className="flex-none">Título:</dt>
            <dd className="m-0 min-w-0 flex-1 font-bold text-navy">{t.titulo || "Sem título"}</dd>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 border-b border-[#9aa3b8] pb-1">
            <dt className="flex-none">Modalidade:</dt>
            <dd className="m-0 min-w-0 flex-1 font-bold text-navy">{MODALIDADE[t.formato] || "Não informada"}</dd>
          </div>
          {t.apresentacao && (
            <div className="flex flex-wrap items-baseline gap-x-2 border-b border-[#9aa3b8] pb-1">
              <dt className="flex-none">Apresentação:</dt>
              <dd className="m-0 min-w-0 flex-1 font-bold text-navy">{rotuloApresentacao(t.apresentacao)}</dd>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[#9aa3b8] pb-1">
            <dt className="flex-none">Avaliador(a):</dt>
            <dd className="m-0 min-w-0 flex-1">
              {gestao ? (
                <>
                  <span className="hidden font-bold text-navy print:inline">{avaliador.nome}</span>
                  <span className="print:hidden">
                    <SeletorAvaliador avaliadores={avaliadores} atual={avaliador} onTrocar={onTrocarAvaliador} />
                  </span>
                </>
              ) : (
                <span className="font-bold text-navy">{avaliador.nome}</span>
              )}
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-[0.78rem] text-tinta-suave print:hidden">
          {t.curso || "Sem curso"}
          {t.disciplina ? ` · ${t.disciplina}` : ""} · Apresentador(a): {t.nome}
        </p>

        <h3 className="mt-7 text-[1rem] font-bold print:mt-4" style={{ color: AZUL_DOC }}>
          Critérios de avaliação
        </h3>
        <p className="mt-1 text-[0.9rem] leading-snug">
          Atribua uma nota de 0 a 10 para cada critério. Considere a qualidade do trabalho apresentado e a adequação dos
          critérios à modalidade do estudo. A pontuação máxima é de {NOTA_MAXIMA_FICHA} pontos.
        </p>

        <div className="mt-3 overflow-hidden rounded-sm border border-[#9aa3b8]">
          <table className="w-full border-collapse text-[0.85rem]">
            <thead>
              <tr className="text-white" style={{ background: "#1F3864" }}>
                <th className="px-2.5 py-2 text-left font-bold sm:w-[30%]">Critério</th>
                <th className="hidden px-2.5 py-2 text-left font-bold sm:table-cell">Aspectos considerados</th>
                <th className="w-[5.5rem] px-2 py-2 text-center font-bold">Nota (0–10)</th>
              </tr>
            </thead>
            <tbody>
              {CRITERIOS_FICHA.map((c, k) => (
                <tr key={c.titulo} className="border-t border-[#c9d1e4] align-middle odd:bg-white even:bg-[#f6f8fc]">
                  <td className="px-2.5 py-2">
                    <strong className="block text-navy">
                      {k + 1}. {c.titulo}
                    </strong>
                    <span className="mt-0.5 block text-[0.78rem] leading-snug text-tinta-suave sm:hidden">{c.texto}</span>
                  </td>
                  <td className="hidden px-2.5 py-2 leading-snug sm:table-cell">{c.texto}</td>
                  <td className="px-2 py-1.5 text-center">
                    <CampoNota valor={notas[k]} rotulo={c.titulo} onMudar={(v) => mudarNota(k, v)} />
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 font-bold" style={{ borderColor: "#1F3864", background: "#fff4cc" }}>
                <td className="px-2.5 py-2.5 text-navy">TOTAL</td>
                <td className="hidden px-2.5 py-2.5 sm:table-cell">Pontuação máxima: {NOTA_MAXIMA_FICHA} pontos</td>
                <td className="px-2 py-2.5 text-center font-heading text-[1.1rem] text-navy" aria-live="polite">
                  {formatarNota(total)} / {NOTA_MAXIMA_FICHA}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_17.5rem] print:mt-4 print:gap-3">
          <section className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[#9aa3b8]">
            <p
              className="m-0 border-b border-[#9aa3b8] bg-[#eef2f9] px-3 py-1.5 text-[0.85rem] font-bold"
              style={{ color: AZUL_DOC }}
            >
              Observações
            </p>
            <textarea
              value={obs}
              maxLength={2000}
              onChange={(e) => {
                setObs(e.target.value);
                agendar(notas, e.target.value);
              }}
              className="min-h-[8.5rem] w-full flex-1 resize-y border-0 bg-white px-3 py-2 text-[0.9rem] leading-relaxed focus:outline-none focus:ring-2 focus:ring-inset focus:ring-royal"
              placeholder="Comentários sobre o trabalho (opcional)"
            />
          </section>

          <aside className="min-w-0 self-start overflow-hidden rounded-md border border-[#9aa3b8]">
            <p
              className="m-0 border-b border-[#9aa3b8] bg-[#eef2f9] px-3 py-1.5 text-[0.85rem] font-bold"
              style={{ color: AZUL_DOC }}
            >
              Referência de notas
            </p>
            <table className="w-full border-collapse text-[0.78rem]">
              <thead>
                <tr className="text-white" style={{ background: "#1F3864" }}>
                  <th scope="col" className="w-[3.6rem] px-2 py-1 text-center font-bold">
                    Nota
                  </th>
                  <th scope="col" className="px-2 py-1 text-left font-bold">
                    Interpretação
                  </th>
                </tr>
              </thead>
              <tbody>
                {REFERENCIA_NOTAS.map((r) => (
                  <tr key={r.nota} className="border-t border-[#c9d1e4] odd:bg-white even:bg-[#f6f8fc]">
                    <td className="px-2 py-1 text-center font-bold tabular-nums text-navy">{r.nota}</td>
                    <td className="px-2 py-1 leading-snug">{r.texto}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </aside>
        </div>

        <p className="mt-7 text-center text-[0.72rem] text-tinta-suave print:mt-3">Jornada Acadêmica UNINASSAU | Comissão Científica de Avaliação</p>
      </article>
      </div>

      {/* Barra de total e ações, logo abaixo da ficha */}
      <div className="print:hidden">
        <div className="flex items-center gap-3 rounded-xl border-2 border-navy bg-white px-3 py-3 shadow-sm sm:gap-5 sm:px-5">
          <div className="min-w-0 flex-none">
            <span className="block text-[0.7rem] font-bold uppercase tracking-[0.12em] text-tinta-suave">Total</span>
            <span className="font-heading text-[1.5rem] font-extrabold leading-none text-navy sm:text-[1.9rem]">
              {formatarNota(total)}
              <span className="text-[0.9rem] text-tinta-suave sm:text-[1rem]"> / {NOTA_MAXIMA_FICHA}</span>
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="h-2 overflow-hidden rounded-full bg-[#e3e8f4] max-sm:hidden" aria-hidden="true">
              <div className="h-full rounded-full bg-royal transition-[width] duration-300" style={{ width: `${(total / NOTA_MAXIMA_FICHA) * 100}%` }} />
            </div>
            <span className={`flex items-start gap-1.5 text-[0.76rem] leading-tight sm:mt-1.5 sm:text-[0.8rem] ${completa ? "font-semibold text-[#146c3a]" : "text-tinta-suave"}`}>
              {completa && <CheckCircle2 className="h-4 w-4 flex-none" aria-hidden="true" />}
              <span>
                {preenchidas}/{CRITERIOS_FICHA.length} critérios ·{" "}
                {estado.salvando ? "salvando…" : estado.sujo ? "não salvo" : estado.salvoEm ? `salvo às ${hora(estado.salvoEm)}` : "ainda não salva"}
              </span>
            </span>
          </div>
          <div className="flex flex-none gap-2">
            <button type="button" onClick={() => gravar()} disabled={estado.salvando} aria-label="Salvar ficha" className="jr-botao jr-botao-contorno px-3">
              {estado.salvando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              <span className="max-sm:hidden">Salvar</span>
            </button>
            {temProximo && (
              <button
                type="button"
                onClick={async () => {
                  if (await gravar()) onProximo();
                }}
                disabled={estado.salvando}
                aria-label="Salvar e ir para o próximo trabalho"
                className="jr-botao jr-botao-primario px-3"
              >
                <span className="max-sm:hidden">Salvar e próximo</span>
                <span className="sm:hidden">Próximo</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Fichas dos outros avaliadores (administração e suporte) */}
      {gestao && data.outras.length > 0 && (
        <section className="jr-card p-5 print:hidden">
          <h2 className="m-0 flex items-center gap-2 font-heading text-[1.05rem] font-extrabold text-navy">
            <Users className="h-5 w-5 text-royal" aria-hidden="true" />
            Fichas de outros avaliadores
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[32rem] border-collapse text-[0.82rem]">
              <thead>
                <tr className="bg-navy text-white">
                  <th className="w-full px-2 py-1.5 text-left">Avaliador(a)</th>
                  {CRITERIOS_FICHA.map((_, k) => (
                    <th key={k} className="px-1 py-1.5 text-center">
                      {k + 1}
                    </th>
                  ))}
                  <th className="whitespace-nowrap px-2 py-1.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.outras.map((f) => (
                  <tr key={f.id} className="border-b border-linea">
                    <td className="px-2 py-1.5 font-semibold text-navy">
                      {f.avaliador}
                      {!f.completa && <span className="ml-1 text-[0.72rem] font-normal text-[#7a5a00]">(incompleta)</span>}
                    </td>
                    {f.notas.map((n, k) => (
                      <td key={k} className="px-1 py-1.5 text-center">
                        {formatarNota(n)}
                      </td>
                    ))}
                    <td className="px-2 py-1.5 text-right font-bold text-navy">{formatarNota(f.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {vendo && <TrabalhoDetalhes inscrito={t} onFechar={() => setVendo(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------- fichas fechadas (fora dos dias do evento)
const SEMANA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
function FichasFechadas() {
  return (
    <section className="jr-card mx-auto max-w-2xl px-5 py-8 text-center sm:px-8" role="status">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-navy text-amarelo shadow-sm">
        <Lock className="h-8 w-8" aria-hidden="true" />
      </span>
      <h2 className="mt-4 font-heading text-[1.4rem] font-extrabold leading-snug text-navy sm:text-[1.6rem]">
        As fichas abrem nos dias do evento
      </h2>
      <p className="mx-auto mt-2 max-w-md text-[0.98rem] text-tinta">
        A avaliação pela ficha acontece durante as apresentações da 6ª Jornada Acadêmica. Volte aqui em um destes dias:
      </p>
      <ul className="mt-5 flex flex-wrap justify-center gap-3" aria-label="Dias em que as fichas ficam abertas">
        {DIAS_FICHAS.map((d) => {
          const [a, m, dia] = d.split("-").map(Number);
          const sem = SEMANA[new Date(Date.UTC(a, m - 1, dia)).getUTCDay()];
          return (
            <li key={d} className="flex overflow-hidden rounded-xl border-2 border-navy bg-white shadow-sm">
              <span className="grid place-items-center bg-[#e40822] px-2 text-[0.72rem] font-extrabold tracking-wider text-white [writing-mode:vertical-rl] rotate-180">{sem}</span>
              <span className="px-4 py-2 leading-none">
                <span className="block font-heading text-[2rem] font-extrabold text-navy">{String(dia).padStart(2, "0")}</span>
                <span className="block text-[0.72rem] font-bold uppercase tracking-[0.18em] text-royal">dezembro</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 inline-flex items-center gap-2 text-[0.9rem] text-[#5b6480]">
        <CalendarDays className="h-4 w-4" aria-hidden="true" />
        Horário de Brasília, o dia inteiro.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------- página de fichas
export default function FichasPainel({ trabalho, avaliadorChave, avaliadorNome, onSelecionar, onTrocarAvaliador }) {
  const listar = useServerFn(listarFichas);
  const { data, isLoading } = useQuery({
    queryKey: ["fichas", avaliadorChave || ""],
    queryFn: () => listar({ data: { avaliador: avaliadorChave || "", avaliador_nome: avaliadorNome || "" } }),
    staleTime: 30000,
    placeholderData: (anterior) => anterior,
  });

  if (isLoading && !data) {
    return (
      <div className="grid min-h-[16rem] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-royal" aria-label="Carregando fichas" />
      </div>
    );
  }
  if (data?.fechado) return <FichasFechadas />;
  if (!data?.ok) return <div className="jr-alerta jr-alerta-erro">{data?.erro || "Não foi possível carregar as fichas."}</div>;

  // Avaliador sem conta recém-digitado ainda não está na lista do servidor.
  const avaliador =
    avaliadorChave && avaliadorChave.startsWith("externo:") && avaliadorNome && data.avaliador?.chave !== avaliadorChave
      ? { chave: avaliadorChave, nome: avaliadorNome }
      : data.avaliador;
  const ordem = [...data.trabalhos].sort(ordemTrabalhos);
  const pos = ordem.findIndex((t) => t.id === trabalho);
  const proximo = pos >= 0 ? ordem[pos + 1] : null;

  return (
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[21rem_minmax(0,1fr)] 2xl:grid-cols-[23rem_minmax(0,1fr)]">
      <div className="jr-card hidden flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 print:hidden xl:col-span-2 xl:flex">
        <span className="text-[0.85rem] font-semibold text-tinta-suave">Lançando fichas como:</span>
        <CampoAvaliador gestao={data.gestao} avaliadores={data.avaliadores} atual={avaliador} onTrocar={onTrocarAvaliador} />
      </div>
      <div className={`min-w-0 print:hidden xl:sticky xl:top-[5.75rem] ${trabalho ? "max-xl:hidden" : ""}`}>
        <ListaTrabalhos
          trabalhos={data.trabalhos}
          selecionado={trabalho}
          onSelecionar={(id) => {
            onSelecionar(id);
            if (window.innerWidth < 1280) window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          gestao={data.gestao}
          avaliador={avaliador}
          seletor={
            <div className="space-y-1">
              <span className="block text-[0.75rem] font-semibold text-tinta-suave">Lançando fichas como:</span>
              <CampoAvaliador gestao={data.gestao} avaliadores={data.avaliadores} atual={avaliador} onTrocar={onTrocarAvaliador} compacto />
            </div>
          }
        />
      </div>
      <div className={`min-w-0 ${trabalho ? "" : "max-xl:hidden"}`}>
        {trabalho && !avaliador ? (
          <div className="jr-card grid min-h-[20rem] place-items-center p-8 text-center">
            <div>
              <p className="m-0 font-heading text-[1.15rem] font-extrabold text-navy">Selecione o avaliador</p>
              <p className="mt-1 text-tinta-suave">Escolha em nome de qual professor a ficha deste trabalho será lançada.</p>
              <div className="mt-4 flex flex-col items-center gap-1.5">
                <span className="text-[0.85rem] text-tinta-suave">Lançando fichas como:</span>
                <SeletorAvaliador avaliadores={data.avaliadores} atual={null} onTrocar={onTrocarAvaliador} />
              </div>
            </div>
          </div>
        ) : trabalho ? (
          <Ficha
            key={`${trabalho}-${avaliador.chave}`}
            id={trabalho}
            avaliador={avaliador}
            avaliadores={data.avaliadores}
            gestao={data.gestao}
            onTrocarAvaliador={onTrocarAvaliador}
            temProximo={Boolean(proximo)}
            posicao={pos + 1}
            totalTrabalhos={ordem.length}
            onProximo={() => {
              onSelecionar(proximo.id);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onVoltar={() => onSelecionar(undefined)}
          />
        ) : (
          <div className="jr-card grid min-h-[20rem] place-items-center p-8 text-center">
            <div>
              <p className="m-0 font-heading text-[1.15rem] font-extrabold text-navy">Escolha um trabalho na lista</p>
              <p className="mt-1 text-tinta-suave">A ficha abre aqui, já com o título e a modalidade do trabalho.</p>
              <div className="mt-4 flex flex-col items-center gap-1.5">
                <span className="text-[0.85rem] text-tinta-suave">Lançando fichas como:</span>
                <CampoAvaliador gestao={data.gestao} avaliadores={data.avaliadores} atual={avaliador} onTrocar={onTrocarAvaliador} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}