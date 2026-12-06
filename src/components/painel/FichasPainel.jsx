import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Eye, Filter, Loader2, Save, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { listarFichas, obterFicha, salvarFicha } from "@/lib/fn-fichas";
import {
  CRITERIOS_FICHA,
  NOTA_MAXIMA_FICHA,
  REFERENCIA_NOTAS,
  formatarNota,
  normalizarNota,
  notasCompletas,
  somaNotas,
} from "@/lib/ficha";
import TrabalhoDetalhes from "@/components/painel/TrabalhoDetalhes";

const MODALIDADE = { banner: "Banner", comunicacao_oral: "Comunicação Oral" };
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : "";

function statusFicha(t) {
  if (!t.minha) return { chave: "sem", rotulo: "Sem ficha", classe: "bg-[#eef1f7] text-tinta-suave" };
  if (!t.minha.completa) return { chave: "incompleta", rotulo: "Incompleta", classe: "bg-[#fff4cc] text-[#7a5a00]" };
  return { chave: "concluida", rotulo: `${formatarNota(t.minha.total)}/${NOTA_MAXIMA_FICHA}`, classe: "bg-[#e3f5ea] text-[#146c3a]" };
}

// ---------------------------------------------------------------- lista
function ListaTrabalhos({ trabalhos, selecionado, onSelecionar, gestao }) {
  const [busca, setBusca] = useState("");
  const [curso, setCurso] = useState("");
  const [modalidade, setModalidade] = useState("");
  const [status, setStatus] = useState("");

  const cursos = useMemo(() => {
    const m = new Map();
    for (const t of trabalhos) m.set(t.curso || "Sem curso", (m.get(t.curso || "Sem curso") || 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));
  }, [trabalhos]);

  const filtrados = useMemo(() => {
    const q = norm(busca.trim());
    return trabalhos
      .filter((t) => !curso || (t.curso || "Sem curso") === curso)
      .filter((t) => !modalidade || t.formato === modalidade)
      .filter((t) => !status || statusFicha(t).chave === status)
      .filter((t) => !q || norm(`${t.titulo} ${t.nome} ${t.curso}`).includes(q))
      .sort(
        (a, b) =>
          (a.curso || "").localeCompare(b.curso || "", "pt-BR") ||
          (a.formato === b.formato ? 0 : a.formato === "banner" ? -1 : 1) ||
          a.titulo.localeCompare(b.titulo, "pt-BR"),
      );
  }, [trabalhos, busca, curso, modalidade, status]);

  const feitas = trabalhos.filter((t) => t.minha?.completa).length;

  return (
    <section className="jr-card flex min-w-0 flex-col p-4 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)]">
      <div className="rounded-xl bg-fundo px-3 py-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[0.85rem] font-semibold text-tinta-suave">Suas fichas concluídas</span>
          <strong className="font-heading text-[1.1rem] text-navy">
            {feitas}/{trabalhos.length}
          </strong>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#dfe5f2]" aria-hidden="true">
          <div className="h-full rounded-full bg-[#1f9d55]" style={{ width: `${trabalhos.length ? (feitas / trabalhos.length) * 100 : 0}%` }} />
        </div>
      </div>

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
            <option value="">Todos os cursos ({trabalhos.length})</option>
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
          <span className="sr-only">Situação da sua ficha</span>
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
      </p>

      <ul className="m-0 mt-2 min-h-0 flex-1 list-none space-y-1.5 overflow-y-auto p-0 pr-1 max-xl:max-h-[60vh]">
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
                <span className="line-clamp-2 text-[0.88rem] font-semibold leading-snug text-navy">{t.titulo || "Sem título"}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.75rem] text-tinta-suave">
                  <span className="truncate">{t.curso || "Sem curso"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{MODALIDADE[t.formato] || "—"}</span>
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-[0.72rem] font-bold ${s.classe}`}>{s.rotulo}</span>
                </span>
                {gestao && t.fichas > 0 && (
                  <span className="mt-1 block text-[0.72rem] text-tinta-suave">
                    {t.fichas} ficha{t.fichas === 1 ? "" : "s"} · média {formatarNota(t.media)}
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

// ---------------------------------------------------------------- nota de um critério
function CampoNota({ valor, onMudar, rotulo }) {
  const [texto, setTexto] = useState(valor === null ? "" : formatarNota(valor));
  useEffect(() => setTexto(valor === null ? "" : formatarNota(valor)), [valor]);
  const invalido = texto.trim() !== "" && normalizarNota(texto) === undefined;
  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <div className="grid grid-cols-11 gap-1 sm:flex" role="group" aria-label={`Nota de ${rotulo}`}>
        {Array.from({ length: 11 }, (_, n) => (
          <button
            key={n}
            type="button"
            onClick={() => onMudar(valor === n ? null : n)}
            aria-pressed={valor === n}
            className={`grid h-9 w-full place-items-center rounded-md border text-[0.85rem] font-bold transition-colors sm:h-8 sm:w-8 ${
              valor === n ? "border-navy bg-navy text-white" : "border-linea bg-white text-tinta hover:border-royal hover:text-royal"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-[0.78rem] text-tinta-suave">
        ou digite
        <input
          type="text"
          inputMode="decimal"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onBlur={() => {
            const n = normalizarNota(texto);
            if (n === undefined) return;
            onMudar(n);
          }}
          aria-invalid={invalido || undefined}
          aria-label={`Nota de ${rotulo} (0 a 10)`}
          placeholder="—"
          className={`h-8 w-16 rounded-md border px-2 text-center text-[0.9rem] font-bold text-navy ${invalido ? "border-[#d92d20]" : "border-linea"}`}
        />
      </label>
      {invalido && <span className="text-[0.75rem] text-[#b42318]">Use um valor de 0 a 10.</span>}
    </div>
  );
}

// ---------------------------------------------------------------- ficha
function Ficha({ id, onProximo, onVoltar, temProximo }) {
  const qc = useQueryClient();
  const buscar = useServerFn(obterFicha);
  const salvar = useServerFn(salvarFicha);
  const { data, isLoading } = useQuery({
    queryKey: ["ficha", id],
    queryFn: () => buscar({ data: { id } }),
    staleTime: 0,
  });

  const [notas, setNotas] = useState(CRITERIOS_FICHA.map(() => null));
  const [obs, setObs] = useState("");
  const [estado, setEstado] = useState({ salvando: false, salvoEm: null, sujo: false });
  const [vendo, setVendo] = useState(false);
  const [refAberta, setRefAberta] = useState(false);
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
      const r = await salvar({ data: { id, notas: n, observacoes: o } });
      if (!r?.ok) throw new Error(r?.erro || "Não foi possível salvar.");
      if (ultimo.current === chave) setEstado({ salvando: false, salvoEm: r.salvo_em, sujo: false });
      qc.setQueryData(["fichas"], (d) =>
        d?.ok
          ? { ...d, trabalhos: d.trabalhos.map((t) => (t.id === id ? { ...t, minha: { total: r.total, completa: r.completa } } : t)) }
          : d,
      );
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

  return (
    <div className="min-w-0 space-y-4">
      <button type="button" onClick={onVoltar} className="inline-flex items-center gap-1.5 text-[0.9rem] font-semibold text-royal xl:hidden">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar à lista
      </button>

      {/* Identificação */}
      <section className="jr-card overflow-hidden">
        <div className="border-b-4 border-amarelo bg-navy px-5 py-3 text-center">
          <p className="m-0 font-heading text-[0.95rem] font-extrabold tracking-wide text-white">FICHA DE AVALIAÇÃO DE TRABALHOS CIENTÍFICOS</p>
          <p className="m-0 text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-[#c9d4f2]">Comissão Científica de Avaliação</p>
        </div>
        <div className="p-5">
          <h2 className="m-0 text-[0.75rem] font-bold uppercase tracking-[0.12em] text-royal">Identificação do trabalho</h2>
          <dl className="m-0 mt-2 grid gap-2 text-[0.95rem]">
            <div>
              <dt className="inline font-semibold text-tinta-suave">Título: </dt>
              <dd className="inline font-heading font-extrabold text-navy">{t.titulo || "Sem título"}</dd>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <div>
                <dt className="inline font-semibold text-tinta-suave">Modalidade: </dt>
                <dd className="inline font-bold text-navy">{MODALIDADE[t.formato] || "Não informada"}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-tinta-suave">Curso: </dt>
                <dd className="inline text-tinta">{t.curso || "—"}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-tinta-suave">Apresentador(a): </dt>
                <dd className="inline text-tinta">{t.nome}</dd>
              </div>
            </div>
            <div>
              <dt className="inline font-semibold text-tinta-suave">Avaliador(a): </dt>
              <dd className="inline font-bold text-navy">{data.avaliador}</dd>
            </div>
          </dl>
          <button type="button" onClick={() => setVendo(true)} className="jr-botao jr-botao-contorno mt-4 px-3">
            <Eye className="h-4 w-4" aria-hidden="true" />
            Ver trabalho (resumo e arquivo)
          </button>
        </div>
      </section>

      {/* Critérios */}
      <section className="jr-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="m-0 font-heading text-[1.1rem] font-extrabold text-navy">Critérios de avaliação</h2>
            <p className="jr-legenda mt-0.5">
              Atribua uma nota de 0 a 10 para cada critério. A pontuação máxima é de {NOTA_MAXIMA_FICHA} pontos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRefAberta((v) => !v)}
            aria-expanded={refAberta}
            className="inline-flex items-center gap-1 text-[0.85rem] font-semibold text-royal"
          >
            Referência das notas
            <ChevronDown className={`h-4 w-4 transition-transform ${refAberta ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        </div>
        {refAberta && (
          <ul className="m-0 mt-3 grid list-none gap-1 rounded-xl bg-fundo p-3 text-[0.85rem] sm:grid-cols-2">
            {REFERENCIA_NOTAS.map((r) => (
              <li key={r.nota}>
                <strong className="inline-block w-10 text-navy">{r.nota}</strong> {r.texto}
              </li>
            ))}
          </ul>
        )}

        <ol className="m-0 mt-4 list-none divide-y divide-linea border-y border-linea p-0">
          {CRITERIOS_FICHA.map((c, k) => (
            <li key={c.titulo} className="grid gap-3 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <strong className="block text-[0.95rem] text-navy">
                  {k + 1}. {c.titulo}
                </strong>
                <span className="block text-[0.84rem] leading-snug text-tinta-suave">{c.texto}</span>
              </div>
              <CampoNota
                valor={notas[k]}
                rotulo={c.titulo}
                onMudar={(v) => {
                  const n = notas.map((x, j) => (j === k ? v : x));
                  setNotas(n);
                  agendar(n, obs);
                }}
              />
            </li>
          ))}
        </ol>

        <label className="mt-4 block">
          <span className="jr-label">Observações (opcional)</span>
          <textarea
            value={obs}
            maxLength={2000}
            rows={3}
            onChange={(e) => {
              setObs(e.target.value);
              agendar(notas, e.target.value);
            }}
            className="jr-input min-h-[5rem] py-2"
            placeholder="Comentários para a comissão sobre este trabalho"
          />
        </label>
      </section>

      {/* Total (fica preso no rodapé da tela) */}
      <div className="sticky bottom-3 z-10">
        <div className="jr-card flex items-center gap-3 border-2 border-navy p-3 shadow-[0_10px_30px_rgba(1,28,99,0.18)] sm:gap-5 sm:p-4">
          <div className="min-w-0 flex-none">
            <span className="block text-[0.7rem] font-bold uppercase tracking-[0.12em] text-tinta-suave">Total</span>
            <span className="font-heading text-[1.5rem] font-extrabold leading-none text-navy sm:text-[1.9rem]" aria-live="polite">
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
            <button
              type="button"
              onClick={() => gravar()}
              disabled={estado.salvando}
              aria-label="Salvar ficha"
              className="jr-botao jr-botao-contorno px-3"
            >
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
      {data.gestao && data.outras.length > 0 && (
        <section className="jr-card p-5">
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

// ---------------------------------------------------------------- página
export default function FichasPainel({ trabalho, onSelecionar }) {
  const listar = useServerFn(listarFichas);
  const { data, isLoading } = useQuery({ queryKey: ["fichas"], queryFn: () => listar(), staleTime: 30000 });

  if (isLoading) {
    return (
      <div className="grid min-h-[16rem] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-royal" aria-label="Carregando fichas" />
      </div>
    );
  }
  if (!data?.ok) return <div className="jr-alerta jr-alerta-erro">{data?.erro || "Não foi possível carregar as fichas."}</div>;

  const ordem = [...data.trabalhos].sort(
    (a, b) =>
      (a.curso || "").localeCompare(b.curso || "", "pt-BR") ||
      (a.formato === b.formato ? 0 : a.formato === "banner" ? -1 : 1) ||
      a.titulo.localeCompare(b.titulo, "pt-BR"),
  );
  const pos = ordem.findIndex((t) => t.id === trabalho);
  const proximo = pos >= 0 ? ordem[pos + 1] : null;

  return (
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[22rem_minmax(0,1fr)]">
      <div className={`min-w-0 ${trabalho ? "max-xl:hidden" : ""}`}>
        <ListaTrabalhos trabalhos={data.trabalhos} selecionado={trabalho} onSelecionar={onSelecionar} gestao={data.gestao} />
      </div>
      <div className={`min-w-0 ${trabalho ? "" : "max-xl:hidden"}`}>
        {trabalho ? (
          <Ficha
            key={trabalho}
            id={trabalho}
            temProximo={Boolean(proximo)}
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
              <p className="mt-1 text-tinta-suave">A ficha abre aqui, com as notas de 0 a 10 e o total somado automaticamente.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
