import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, ChevronDown, ClipboardCheck, Crown, GraduationCap, Headset, Loader2, Pencil, ScanLine, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { alterarValidaMonitores, removerMembro, salvarMembro } from "@/lib/fn-equipe";
import { PERFIS, PERFIS_EQUIPE } from "@/lib/perfis";
import EditarMembro from "@/components/painel/EditarMembro";

// Cor e ícone de cada perfil: o seletor vira uma etiqueta colorida (continua clicável para trocar).
export const ESTILO_PERFIL = {
  administrador: {
    Icone: Crown,
    cor: "text-white",
    classe: "border-navy bg-navy hover:bg-royal",
    icone: "bg-amarelo text-navy",
  },
  suporte: {
    Icone: Headset,
    cor: "text-[#0040ce]",
    classe: "border-[#b7c8f0] bg-[#e9effc] hover:bg-[#dbe5fb]",
    icone: "bg-[#0040ce] text-white",
  },
  professor: {
    Icone: GraduationCap,
    cor: "text-[#166b3b]",
    classe: "border-[#a8dcbc] bg-[#e8f6ee] hover:bg-[#d6efe0]",
    icone: "bg-[#166b3b] text-white",
  },
  avaliador: {
    Icone: ClipboardCheck,
    cor: "text-[#9a2a5a]",
    classe: "border-[#f0b8cf] bg-[#fdebf2] hover:bg-[#fadbe8]",
    icone: "bg-[#9a2a5a] text-white",
  },
  monitor: {
    Icone: ScanLine,
    cor: "text-[#7a5800]",
    classe: "border-[#f3d27a] bg-[#fff6d9] hover:bg-[#ffefc2]",
    icone: "bg-[#7a5800] text-white",
  },
};

// Cor de cada chip do filtro: colorido quando livre, em cor cheia quando selecionado.
const COR_CHIP = {
  todos: { claro: "border-[#b7c8f0] bg-[#e9effc] text-[#011c63] hover:bg-[#dbe5fb]", solido: "bg-navy text-white" },
  administrador: { claro: "border-[#d9c8ff] bg-[#f3edff] text-[#5b2fbf] hover:bg-[#e9dfff]", solido: "bg-[#5b2fbf] text-white" },
  suporte: { claro: "border-[#b7c8f0] bg-[#e9effc] text-[#0040ce] hover:bg-[#dbe5fb]", solido: "bg-[#0040ce] text-white" },
  professor: { claro: "border-[#a8dcbc] bg-[#e8f6ee] text-[#166b3b] hover:bg-[#d6efe0]", solido: "bg-[#1e8e4e] text-white" },
  avaliador: { claro: "border-[#f0b8cf] bg-[#fdebf2] text-[#9a2a5a] hover:bg-[#fadbe8]", solido: "bg-[#9a2a5a] text-white" },
  monitor: { claro: "border-[#f3d27a] bg-[#fff6d9] text-[#7a5800] hover:bg-[#ffefc2]", solido: "bg-[#b45309] text-white" },
};

function SeletorPerfil({ membro: m, salvando, onMudar }) {
  const estilo = ESTILO_PERFIL[m.perfil] || ESTILO_PERFIL.monitor;
  const { Icone } = estilo;
  return (
    <div className={`relative inline-flex w-full items-center md:max-w-[15.5rem] ${estilo.cor}`}>
      <span className="pointer-events-none absolute left-3 z-10 flex" aria-hidden="true">
        {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icone className="h-4 w-4" />}
      </span>
      <select
        className={`min-h-10 w-full cursor-pointer appearance-none text-current rounded-full border-[1.5px] py-1.5 pl-9 pr-8 text-[0.86rem] font-semibold sm:text-[0.92rem] md:pr-9 outline-none transition focus-visible:ring-4 focus-visible:ring-amarelo/50 disabled:cursor-wait disabled:opacity-70 ${estilo.classe}`}
        value={m.perfil}
        disabled={salvando}
        aria-label={`Perfil de ${m.nome || m.email}`}
        onChange={(e) => onMudar(m, e.target.value)}
      >
        {PERFIS_EQUIPE.map((p) => (
          <option key={p} value={p} className="bg-white font-medium text-tinta">
            {PERFIS[p]}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 z-10 h-4 w-4" aria-hidden="true" />
    </div>
  );
}

// Permissão extra: validar quais monitores prestaram serviço (não se aplica a monitor nem a administrador).
function ChipValidaMonitores({ membro: m, onAtualizar }) {
  const alterar = useServerFn(alterarValidaMonitores);
  const [salvando, setSalvando] = useState(false);
  if (m.perfil === "monitor" || m.perfil === "administrador") return null;
  const ligado = Boolean(m.valida_monitores);
  async function trocar() {
    setSalvando(true);
    try {
      const res = await alterar({ data: { id: m.id, valor: !ligado } });
      if (!res?.ok) return toast.error(res?.erro || "Não foi possível salvar.");
      toast.success(
        ligado
          ? `${m.nome || m.email} não valida mais os monitores.`
          : `${m.nome || m.email} agora valida os monitores (aba Validação de monitores).`,
      );
      onAtualizar?.();
    } catch {
      toast.error("Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }
  return (
    <button
      type="button"
      onClick={trocar}
      disabled={salvando}
      aria-pressed={ligado}
      title="Permissão para confirmar quais monitores prestaram serviço (certificado de organização)"
      className={`mt-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-[0.76rem] font-semibold transition disabled:opacity-60 ${
        ligado
          ? "border-[#1f9d55] bg-[#dff5e7] text-[#146c3a] hover:bg-[#c9eed6]"
          : "border-dashed border-linea text-tinta-suave hover:border-royal hover:text-royal"
      }`}
    >
      {salvando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />}
      {ligado ? "Valida monitores" : "Permitir validar monitores"}
    </button>
  );
}

export default function EquipeLista({ membros, onAtualizar }) {
  const salvar = useServerFn(salvarMembro);
  const remover = useServerFn(removerMembro);
  const [salvando, setSalvando] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [editando, setEditando] = useState(null);

  async function mudarPerfil(m, perfil) {
    if (perfil === m.perfil || salvando) return;
    if (
      perfil === "administrador" &&
      !window.confirm(`Tornar ${m.nome || m.email} administrador? O administrador tem acesso total ao painel.`)
    ) {
      return;
    }
    setSalvando(m.id);
    try {
      const res = await salvar({ data: { id: m.id, nome: m.nome, email: m.email, perfil, ativo: m.ativo } });
      if (!res?.ok) return toast.error(res?.erro || "Não foi possível salvar.");
      toast.success(`${m.nome || m.email}: agora é ${PERFIS[perfil]}.`);
      await onAtualizar?.();
    } catch {
      toast.error("Não foi possível salvar.");
    } finally {
      setSalvando(null);
    }
  }

  async function excluir(m) {
    if (!window.confirm(`Remover o perfil de ${m.nome || m.email}? A conta continua existindo, mas perde o acesso ao painel.`)) return;
    try {
      const res = await remover({ data: { id: m.id } });
      if (!res?.ok) return toast.error(res?.erro || "Não foi possível remover.");
      toast.success("Perfil removido.");
      onAtualizar?.();
    } catch {
      toast.error("Não foi possível remover.");
    }
  }

  if (!membros.length) {
    return <p className="jr-legenda">Nenhum membro na equipe ainda. Convide alguém acima.</p>;
  }

  const lista = filtro === "todos" ? membros : membros.filter((m) => m.perfil === filtro);
  const opcoes = [
    { id: "todos", rotulo: "Todos", total: membros.length },
    ...PERFIS_EQUIPE.filter((p) => membros.some((m) => m.perfil === p)).map((p) => ({
      id: p,
      rotulo: p === "monitor" ? "Monitores" : p === "avaliador" ? "Avaliadores" : p === "administrador" ? "Admin" : PERFIS[p],
      total: membros.filter((m) => m.perfil === p).length,
      Icone: ESTILO_PERFIL[p]?.Icone,
    })),
  ];

  return (
    <>
    {/* Filtro por perfil: colunas iguais, todos na mesma linha e com o mesmo espaço entre eles. */}
    <div
      role="group"
      aria-label="Filtrar a equipe por perfil"
      className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
    >
      {opcoes.map(({ id, rotulo, total, Icone }) => {
        const ativo = filtro === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setFiltro(id)}
            aria-pressed={ativo}
            className={`jr-selo w-full min-w-0 gap-1.5 px-2 text-[0.78rem] ${
              ativo ? `${COR_CHIP[id].solido} shadow-sm` : COR_CHIP[id].claro
            }`}
          >
            {Icone && <Icone className="h-3.5 w-3.5 flex-none" aria-hidden="true" />}
            <span className="min-w-0 truncate">{rotulo}</span>
            <span className="flex-none text-[0.72rem] font-bold opacity-80">{total}</span>
          </button>
        );
      })}
    </div>

    {lista.length === 0 && (
      <p className="jr-legenda mb-3">Nenhum membro com o perfil {PERFIS[filtro]}.</p>
    )}

    {/* Celular: um cartão por pessoa, com tudo visível (sem rolar para o lado) */}
    <ul className="divide-y divide-linea overflow-hidden rounded-lg border border-linea md:hidden">
      {lista.map((m) => (
        <li key={m.id} className="space-y-2.5 p-3.5">
          <div className="min-w-0">
            <strong className="block break-words font-semibold leading-snug text-navy">{m.nome || "—"}</strong>
            <span className="block break-all text-[0.85rem] text-tinta-suave">{m.email}</span>
            <ChipValidaMonitores membro={m} onAtualizar={onAtualizar} />
          </div>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SeletorPerfil membro={m} salvando={salvando === m.id} onMudar={mudarPerfil} />
            </div>
            <button
              type="button"
              onClick={() => setEditando(m)}
              aria-label={`Editar ${m.nome || m.email}`}
              className="jr-botao-icone"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => excluir(m)}
              aria-label={`Remover ${m.nome || m.email}`}
              className="jr-botao-icone border-[#f3b7bd] text-vermelho-texto hover:bg-[#fdecee]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </li>
      ))}
    </ul>

    <div className="hidden overflow-x-auto rounded-lg border border-linea md:block">
      <table className="w-full min-w-[34rem] text-left text-[0.95rem]">
        <thead className="border-b-[3px] border-amarelo bg-navy text-[0.8rem] font-bold uppercase tracking-wide text-white">
          <tr>
            <th className="px-3 py-2.5">Nome</th>
            <th className="px-3 py-2.5">E-mail</th>
            <th className="px-3 py-2.5">Perfil</th>
            <th className="px-3 py-2.5 text-right"><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody>
          {lista.map((m) => (
            <tr key={m.id} className="border-t border-linea">
              <td className="px-3 py-2.5 font-semibold text-navy">
                {m.nome || "—"}
                <div>
                  <ChipValidaMonitores membro={m} onAtualizar={onAtualizar} />
                </div>
              </td>
              <td className="px-3 py-2.5">{m.email}</td>
              <td className="px-3 py-2.5">
                <SeletorPerfil membro={m} salvando={salvando === m.id} onMudar={mudarPerfil} />
              </td>
              <td className="px-3 py-2.5">
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditando(m)}
                    aria-label={`Editar ${m.nome || m.email}`}
                    className="jr-botao-icone"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => excluir(m)}
                    aria-label={`Remover ${m.nome || m.email}`}
                    className="jr-botao-icone border-[#f3b7bd] text-vermelho-texto hover:bg-[#fdecee]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    {editando && (
      <EditarMembro membro={editando} onFechar={() => setEditando(null)} onSalvo={onAtualizar} />
    )}
    </>
  );
}