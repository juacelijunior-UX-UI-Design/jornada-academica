import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, GraduationCap, Headset, Loader2, ScanLine, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { removerMembro, salvarMembro } from "@/lib/fn-equipe";
import { PERFIS, PERFIS_EQUIPE } from "@/lib/perfis";

// Cor e ícone de cada perfil: o seletor vira uma etiqueta colorida (continua clicável para trocar).
export const ESTILO_PERFIL = {
  administrador: { Icone: ShieldCheck, cor: "text-white", classe: "border-navy bg-navy hover:bg-royal" },
  suporte: { Icone: Headset, cor: "text-[#0040ce]", classe: "border-[#b7c8f0] bg-[#e9effc] hover:bg-[#dbe5fb]" },
  professor: { Icone: GraduationCap, cor: "text-[#166b3b]", classe: "border-[#a8dcbc] bg-[#e8f6ee] hover:bg-[#d6efe0]" },
  monitor: { Icone: ScanLine, cor: "text-[#7a5800]", classe: "border-[#f3d27a] bg-[#fff6d9] hover:bg-[#ffefc2]" },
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

export default function EquipeLista({ membros, onAtualizar }) {
  const salvar = useServerFn(salvarMembro);
  const remover = useServerFn(removerMembro);
  const [salvando, setSalvando] = useState(null);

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

  return (
    <>
    {/* Celular: um cartão por pessoa, com tudo visível (sem rolar para o lado) */}
    <ul className="divide-y divide-linea overflow-hidden rounded-lg border border-linea md:hidden">
      {membros.map((m) => (
        <li key={m.id} className="space-y-2.5 p-3.5">
          <div className="min-w-0">
            <strong className="block break-words font-semibold leading-snug text-navy">{m.nome || "—"}</strong>
            <span className="block break-all text-[0.85rem] text-tinta-suave">{m.email}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SeletorPerfil membro={m} salvando={salvando === m.id} onMudar={mudarPerfil} />
            </div>
            <button
              type="button"
              onClick={() => excluir(m)}
              aria-label={`Remover ${m.nome || m.email}`}
              className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-lg border border-linea text-vermelho-texto transition hover:bg-[#fdecee]"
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
            <th className="px-3 py-2.5"><span className="sr-only">Remover</span></th>
          </tr>
        </thead>
        <tbody>
          {membros.map((m) => (
            <tr key={m.id} className="border-t border-linea">
              <td className="px-3 py-2.5 font-semibold text-navy">{m.nome || "—"}</td>
              <td className="px-3 py-2.5">{m.email}</td>
              <td className="px-3 py-2.5">
                <SeletorPerfil membro={m} salvando={salvando === m.id} onMudar={mudarPerfil} />
              </td>
              <td className="px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => excluir(m)}
                  aria-label={`Remover ${m.nome || m.email}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-linea text-vermelho-texto transition hover:bg-[#fdecee]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}