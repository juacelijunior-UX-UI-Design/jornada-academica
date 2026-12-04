import { useState } from "react";
import { Loader2, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SeloStatus from "@/components/SeloStatus";

export const SITUACOES_AVALIACAO = {
  pendente: { texto: "Aguardando avaliação", curto: "Aguardando", situacao: "pendente" },
  aprovado: { texto: "Aprovado", curto: "Aprovado", situacao: "aprovado" },
  negado: { texto: "Negado", curto: "Negado", situacao: "negado" },
};

export function SeloAvaliacao({ avaliacao }) {
  const s = SITUACOES_AVALIACAO[avaliacao] || SITUACOES_AVALIACAO.pendente;
  return <SeloStatus situacao={s.situacao} texto={s.texto} />;
}

// Janela para negar, com justificativa opcional.
function DialogoNegar({ inscrito, onConfirmar, onFechar, ocupado }) {
  const [motivo, setMotivo] = useState("");
  return (
    <Dialog open onOpenChange={(v) => !v && !ocupado && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-[1.15rem] text-navy">Negar submissão</DialogTitle>
          <DialogDescription className="text-tinta-suave">
            “{inscrito.titulo || "Trabalho sem título"}”, de {inscrito.nome}.
          </DialogDescription>
        </DialogHeader>
        <label htmlFor="motivo-negar" className="jr-label mb-1">
          Motivo (opcional):
        </label>
        <textarea
          id="motivo-negar"
          className="jr-input min-h-[9rem] resize-y"
          maxLength={2000}
          placeholder="Ex.: o resumo não segue o modelo do edital."
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
        />
        <p className="jr-legenda -mt-1 text-right">{motivo.length}/2000</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={onFechar}
            disabled={ocupado}
            className="jr-botao jr-botao-contorno"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirmar(motivo)}
            disabled={ocupado}
            className="jr-botao bg-[#c81d28] text-white hover:bg-[#a3141e]"
          >
            {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ThumbsDown className="h-4 w-4" aria-hidden="true" />}
            Confirmar negação
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Botões Aprovar / Negar (ou a decisão já tomada, com opção de desfazer).
export default function AvaliacaoSubmissao({ inscrito: i, ocupado, onAvaliar, empilhado = false }) {
  const [negando, setNegando] = useState(false);
  const decidido = i.avaliacao === "aprovado" || i.avaliacao === "negado";

  const avaliar = async (decisao, motivo = "") => {
    const ok = await onAvaliar(i, decisao, motivo);
    if (ok !== false) setNegando(false);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {decidido ? (
        <div className={`flex flex-wrap items-center gap-2 ${empilhado ? "justify-center" : ""}`}>
          <SeloAvaliacao avaliacao={i.avaliacao} />
          <button
            type="button"
            onClick={() => avaliar("pendente")}
            disabled={ocupado}
            className="inline-flex items-center gap-1 text-[0.82rem] font-semibold text-royal hover:underline disabled:opacity-60"
            aria-label={`Desfazer avaliação de ${i.nome}`}
          >
            {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
            Desfazer
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => avaliar("aprovado")}
            disabled={ocupado}
            aria-label={`Aprovar submissão de ${i.nome}`}
            className="jr-botao jr-botao-sucesso px-3"
          >
            {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ThumbsUp className="h-4 w-4" aria-hidden="true" />}
            Aprovar
          </button>
          <button
            type="button"
            onClick={() => setNegando(true)}
            disabled={ocupado}
            aria-label={`Negar submissão de ${i.nome}`}
            className="jr-botao jr-botao-perigo px-3"
          >
            <ThumbsDown className="h-4 w-4" aria-hidden="true" />
            Negar
          </button>
        </div>
      )}
      {i.avaliacao === "negado" && i.avaliacao_motivo && (
        <p
          title={i.avaliacao_motivo}
          className="m-0 overflow-hidden break-words rounded-md bg-[#fdecee] px-2.5 py-1.5 text-[0.8rem] text-[#8f1119] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:4]"
        >
          <strong>Motivo:</strong> {i.avaliacao_motivo}
        </p>
      )}
      {negando && (
        <DialogoNegar inscrito={i} ocupado={ocupado} onFechar={() => setNegando(false)} onConfirmar={(m) => avaliar("negado", m)} />
      )}
    </div>
  );
}