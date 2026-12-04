import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, CalendarCheck, Clock, Globe, Image as ImageIcon, Loader2, Mic, Search, Send, Ticket, UserCheck, Users } from "lucide-react";

// Tipo de inscrição de cada pessoa: submeteu trabalho (aluno ou público externo) ou é participante.
const TIPOS = {
  aluno: {
    Icone: Send,
    texto: "Submissão · Aluno",
    curto: "Submissão",
    classe: "border-[#c7cdfa] bg-[#eef0ff] text-[#3b2fb0]",
    icone: "bg-[#3b2fb0] text-white",
  },
  externo: {
    Icone: Globe,
    texto: "Submissão · Externo",
    curto: "Submissão",
    classe: "border-[#a9dede] bg-[#e7f7f7] text-[#0f6464]",
    icone: "bg-[#0f6464] text-white",
  },
  participante: {
    Icone: Ticket,
    texto: "Participante",
    curto: "Participante",
    classe: "border-[#f5c2dc] bg-[#fdf0f7] text-[#9d174d]",
    icone: "bg-[#9d174d] text-white",
  },
};
const formatoTexto = (f) => (f === "banner" ? "Banner" : f ? "Comunicação oral" : "");
// Formato da apresentação no mesmo estilo de selo do tipo de inscrição.
const FORMATOS = {
  banner: { Icone: ImageIcon, classe: "border-[#c7d2f0] bg-[#eef1f8] text-navy", icone: "bg-navy text-white" },
  comunicacao_oral: { Icone: Mic, classe: "border-[#d9c7f5] bg-[#f3ecff] text-[#5b21b6]", icone: "bg-[#5b21b6] text-white" },
};

function SeloFormato({ formato }) {
  const f = FORMATOS[formato];
  if (!f) return null;
  return (
    <span className={`jr-selo w-full ${f.classe}`}>
      <span className={`grid h-5 w-5 flex-none place-items-center rounded-full ${f.icone}`} aria-hidden="true">
        <f.Icone className="h-3 w-3" />
      </span>
      {formatoTexto(formato)}
    </span>
  );
}

// Selo de presença na sessão.
function SeloPresenca({ presente }) {
  return (
    <span
      className={`jr-selo w-full ${
        presente ? "border-[#b7e2c9] bg-[#e8f6ee] text-[#166b3b]" : "border-linea bg-[#eef1f8] text-tinta-suave"
      }`}
    >
      <span
        className={`grid h-5 w-5 flex-none place-items-center rounded-full ${presente ? "bg-[#166b3b] text-white" : "bg-[#5b6480] text-white"}`}
        aria-hidden="true"
      >
        {presente ? <UserCheck className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
      </span>
      {presente ? "Presente" : "Pendente"}
    </span>
  );
}

function SeloTipo({ p }) {
  const t = TIPOS[p.tipo] || TIPOS.aluno;
  return (
    <span className={`jr-selo w-full ${t.classe}`}>
      <span className={`grid h-5 w-5 flex-none place-items-center rounded-full ${t.icone}`} aria-hidden="true">
        <t.Icone className="h-3 w-3" />
      </span>
      {t.texto}
    </span>
  );
}

// Número da chamada (inscritos, presentes...), com ícone colorido.
function Indicador({ Icone, rotulo, valor, cor, extra }) {
  return (
    <div className="flex min-w-0 items-center gap-3 border-t border-linea px-5 py-4 sm:border-t-0">
      <span className={`grid h-10 w-10 flex-none place-items-center rounded-xl ${cor}`}>
        <Icone className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <span className="flex items-baseline gap-2">
          <span className="font-heading text-[1.6rem] font-extrabold leading-none text-navy">{valor}</span>
          {extra && <span className="text-[0.8rem] font-semibold text-[#166b3b]">{extra}</span>}
        </span>
        <span className="mt-1 block text-[0.8rem] font-semibold leading-tight text-tinta-suave">{rotulo}</span>
      </div>
    </div>
  );
}
import { toast } from "sonner";
import { buscarPorCpf, carregarChamada, registrarPresencas } from "@/lib/fn-painel";
import ChamadaModalidades from "@/components/painel/ChamadaModalidades";

const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const fmtData = (d) => String(d ?? "").slice(0, 10).split("-").reverse().join("/");

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function ChamadaPainel() {
  const carregar = useServerFn(carregarChamada);
  const registrar = useServerFn(registrarPresencas);
  const buscarCpfServer = useServerFn(buscarPorCpf);
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({ queryKey: ["chamada"], queryFn: () => carregar() });

  const [sessaoEscolhida, setSessaoEscolhida] = useState("");
  const [busca, setBusca] = useState("");
  const [selecionados, setSelecionados] = useState(() => new Set());
  const [idsCpf, setIdsCpf] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [tipo, setTipo] = useState("");

  const sessoes = data?.sessoes ?? [];
  const participantes = useMemo(() => data?.participantes ?? [], [data]);

  const padrao = sessoes.find((s) => s.data === hoje()) || sessoes[0];
  const sessaoId = sessaoEscolhida || padrao?.id || "";
  const sessao = sessoes.find((s) => s.id === sessaoId);

  const presentes = useMemo(() => {
    const set = new Set();
    (data?.presencas ?? []).forEach((p) => {
      if (p.sessao_id === sessaoId) set.add(p.participante_id);
    });
    return set;
  }, [data, sessaoId]);

  // Busca por CPF acontece no servidor (o painel recebe o CPF mascarado).
  useEffect(() => {
    const termo = busca.trim();
    if (!/^[\d.\-\s]{3,}$/.test(termo)) {
      setIdsCpf(null);
      return;
    }
    let cancelado = false;
    const t = setTimeout(async () => {
      try {
        const ids = await buscarCpfServer({ data: { cpf: termo } });
        if (!cancelado) setIdsCpf(new Set(ids));
      } catch {
        if (!cancelado) setIdsCpf(null);
      }
    }, 300);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [busca, buscarCpfServer]);

  const contagemTipo = useMemo(() => {
    const participante = participantes.filter((p) => p.tipo === "participante").length;
    return { "": participantes.length, participante, submissao: participantes.length - participante };
  }, [participantes]);

  const visiveis = useMemo(() => {
    const termo = norm(busca.trim());
    const digitos = busca.replace(/\D/g, "");
    const base =
      tipo === "participante"
        ? participantes.filter((p) => p.tipo === "participante")
        : tipo === "submissao"
          ? participantes.filter((p) => p.tipo !== "participante")
          : participantes;
    if (!termo) return base;
    return base.filter(
      (p) =>
        norm(p.nome).includes(termo) ||
        (digitos && String(p.matricula ?? "").includes(digitos)) ||
        (idsCpf?.has(p.id) ?? false)
    );
  }, [participantes, busca, idsCpf, tipo]);

  const pendentesSelecionados = [...selecionados].filter((id) => !presentes.has(id));

  function alternar(id) {
    setSelecionados((atual) => {
      const novo = new Set(atual);
      novo.has(id) ? novo.delete(id) : novo.add(id);
      return novo;
    });
  }

  function marcarTodos() {
    const pendentes = visiveis.filter((p) => !presentes.has(p.id));
    const todos = pendentes.length > 0 && pendentes.every((p) => selecionados.has(p.id));
    setSelecionados((atual) => {
      const novo = new Set(atual);
      pendentes.forEach((p) => (todos ? novo.delete(p.id) : novo.add(p.id)));
      return novo;
    });
  }

  async function salvar() {
    if (salvando || !sessaoId || !pendentesSelecionados.length) return;
    setSalvando(true);
    try {
      const res = await registrar({ data: { sessao_id: sessaoId, participante_ids: pendentesSelecionados } });
      if (!res?.ok) {
        toast.error(res?.erro || "Não foi possível registrar as presenças.");
        return;
      }
      setSelecionados(new Set());
      await queryClient.invalidateQueries({ queryKey: ["chamada"] });
      toast.success(
        `${res.registradas} registrada(s)` +
          (res.ja_registradas ? `, ${res.ja_registradas} já estavam registradas` : "") +
          "."
      );
    } catch {
      toast.error("Não foi possível registrar as presenças. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  if (isLoading) {
    return (
      <p className="jr-card flex items-center gap-3 p-6 text-tinta-suave">
        <Loader2 className="h-5 w-5 animate-spin text-royal" aria-hidden="true" />
        Carregando participantes…
      </p>
    );
  }

  if (isError) {
    return (
      <div className="jr-alerta jr-alerta-erro" role="alert">
        Não foi possível carregar os dados da chamada. Recarregue a página.
      </div>
    );
  }

  if (!sessoes.length) {
    return (
      <div className="jr-alerta jr-alerta-info" role="status">
        Nenhuma sessão cadastrada. Peça à administração para cadastrar as sessões do evento.
      </div>
    );
  }

  const totalPresentes = participantes.filter((p) => presentes.has(p.id)).length;
  const pendentesVisiveis = visiveis.filter((p) => !presentes.has(p.id));
  const todosMarcados = pendentesVisiveis.length > 0 && pendentesVisiveis.every((p) => selecionados.has(p.id));
  const percentual = participantes.length ? Math.round((totalPresentes / participantes.length) * 100) : 0;

  return (
    <div className="space-y-5 pb-24">
      {/* 1. Sessão e números */}
      <section className="jr-card overflow-hidden" aria-labelledby="titulo-sessao">
        <div className="flex flex-wrap items-end gap-4 border-b border-linea p-5">
          <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-navy text-amarelo">
            <CalendarCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 basis-64">
            <label id="titulo-sessao" htmlFor="sessao" className="block text-[0.75rem] font-bold uppercase tracking-[0.12em] text-tinta-suave">
              Sessão da chamada
            </label>
            <select
              id="sessao"
              className="jr-input mt-1 font-semibold text-navy"
              value={sessaoId}
              onChange={(e) => {
                setSessaoEscolhida(e.target.value);
                setBusca("");
                setSelecionados(new Set());
                setIdsCpf(null);
              }}
            >
              {sessoes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.titulo}
                  {s.data ? ` · ${fmtData(s.data)}` : ""}
                  {s.hora_inicio && s.hora_fim ? ` (${s.hora_inicio} às ${s.hora_fim})` : ""}
                </option>
              ))}
            </select>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-linea bg-fundo px-3.5 py-2 text-[0.85rem] font-semibold text-navy">
            <Clock className="h-4 w-4 text-royal" aria-hidden="true" />
            Regra: {data?.regra}
          </span>
        </div>

        <div className="grid grid-cols-2 divide-linea sm:grid-cols-4 sm:divide-x">
          <Indicador Icone={Users} rotulo="Inscritos" valor={participantes.length} cor="bg-navy text-amarelo" />
          <Indicador Icone={UserCheck} rotulo="Presentes nesta sessão" valor={totalPresentes} cor="bg-[#166b3b] text-white" extra={`${percentual}%`} />
          <Indicador Icone={Send} rotulo="Submeteram trabalho" valor={contagemTipo.submissao} cor="bg-[#3b2fb0] text-white" />
          <Indicador Icone={Award} rotulo="Elegíveis ao certificado" valor={data?.total_elegiveis ?? 0} cor="bg-[#7a5800] text-white" />
        </div>
      </section>

      {/* 2. Modalidades de inscrição (filtro por tipo) */}
      <ChamadaModalidades
        tipo={tipo}
        contagem={contagemTipo}
        onMudar={(novo) => {
          setTipo(novo);
          setSelecionados(new Set());
        }}
      />

      {/* 3. Lista com barra de ferramentas */}
      <section className="jr-card overflow-hidden" aria-label={`Lista de chamada: ${sessao?.titulo ?? ""}`}>
        <div className="space-y-3 border-b border-linea p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
            <label htmlFor="busca" className="sr-only">Buscar pessoa</label>
            <input
              id="busca"
              type="search"
              className="jr-input pl-10"
              placeholder="Buscar por nome, matrícula ou CPF"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          <label className={`flex items-center gap-2 text-[0.9rem] font-semibold text-navy ${pendentesVisiveis.length ? "cursor-pointer" : "opacity-50"}`}>
            <input
              type="checkbox"
              className="h-5 w-5 accent-[#0040ce]"
              checked={todosMarcados}
              disabled={!pendentesVisiveis.length}
              onChange={marcarTodos}
            />
            Marcar todos os pendentes ({pendentesVisiveis.length})
          </label>
        </div>

        {visiveis.length ? (
          <ul className="space-y-2 p-3 md:space-y-0 md:p-0">
            <li className="hidden grid-cols-[2.5rem_minmax(0,1fr)_13rem_8rem] gap-3 bg-navy px-4 py-2.5 text-[0.75rem] font-bold uppercase tracking-wide text-white md:grid" aria-hidden="true">
              <span />
              <span>Pessoa</span>
              <span>Inscrição</span>
              <span className="text-right">Presença</span>
            </li>
            {visiveis.map((p) => {
              const presente = presentes.has(p.id);
              const marcado = presente || selecionados.has(p.id);

              return (
                <li key={p.id} className="overflow-hidden rounded-lg border border-linea md:rounded-none md:border-0 md:border-b md:border-linea md:last:border-b-0">
                  {/* No celular as informações ficam empilhadas na mesma coluna (nome, inscrição, presença),
                      com o nome usando a largura toda; no computador viram as 4 colunas da tabela. */}
                  <label
                    className={`grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 px-4 py-3 transition md:grid-cols-[2.5rem_minmax(0,1fr)_13rem_8rem] md:items-center ${
                      presente ? "bg-[#f6fbf8]" : selecionados.has(p.id) ? "cursor-pointer bg-[#eef3ff]" : "cursor-pointer hover:bg-fundo/50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-6 w-6 accent-[#0040ce] md:mt-0 md:h-5 md:w-5"
                      aria-label={`Selecionar ${p.nome}`}
                      checked={marcado}
                      disabled={presente}
                      onChange={() => alternar(p.id)}
                    />
                    <span className="min-w-0">
                      <span className="block break-words font-semibold text-navy">{p.nome}</span>
                      {/* Curso e matrícula na mesma linha: a matrícula nunca é cortada, o curso encurta se faltar espaço. */}
                      {(p.curso || p.matricula) && (
                        <span className="mt-0.5 flex min-w-0 items-baseline gap-2 text-[0.72rem] leading-snug text-tinta-suave sm:text-[0.82rem]">
                          {p.curso && (
                            <span className="min-w-0 truncate">
                              <span className="font-semibold text-navy">Curso:</span> {p.curso}
                            </span>
                          )}
                          {p.matricula && (
                            <span className="flex-none whitespace-nowrap">
                              <span className="font-semibold text-navy">Matrícula:</span> {p.matricula}
                            </span>
                          )}
                        </span>
                      )}
                    </span>
                    {/* Selos do mesmo tamanho, texto centralizado e espaçamento igual entre eles. */}
                    {/* Todos os selos com a mesma largura e altura, empilhados e com espaçamento curto. */}
                    <span className="col-start-2 flex flex-col gap-1.5 md:col-start-auto md:gap-2">
                      <SeloTipo p={p} />
                      {p.tipo !== "participante" && p.formato && <SeloFormato formato={p.formato} />}
                      <span className="w-full md:hidden">
                        <SeloPresenca presente={presente} />
                      </span>
                    </span>
                    <span className="hidden md:block md:text-right">
                      <SeloPresenca presente={presente} />
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-6 text-tinta-suave">Ninguém encontrado com esta busca ou filtro.</p>
        )}
      </section>

      {/* 4. Barra de ação: aparece quando há gente selecionada */}
      {pendentesSelecionados.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-4 border-amarelo bg-navy px-4 py-3 shadow-[0_-8px_24px_rgba(1,28,99,0.3)]">
          <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3">
            <p className="m-0 font-semibold text-white">
              <span className="mr-2 inline-grid h-8 min-w-8 place-items-center rounded-full bg-amarelo px-2 font-heading font-extrabold text-navy">
                {pendentesSelecionados.length}
              </span>
              selecionado(s) para <strong>{sessao?.titulo}</strong>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelecionados(new Set())}
                className="inline-flex min-h-11 items-center rounded-lg border-2 border-white/60 px-4 font-semibold text-white hover:bg-white/10"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={salvar}
                disabled={salvando}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-amarelo px-5 font-bold text-navy hover:bg-[#e8b800] disabled:opacity-70"
              >
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}
                {salvando ? "Registrando…" : "Registrar presença"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}