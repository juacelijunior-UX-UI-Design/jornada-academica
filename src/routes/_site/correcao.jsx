import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, FilePen, Search, ShieldCheck } from "lucide-react";
import BannerPagina from "@/components/site/BannerPagina";
import CartaoFaixa from "@/components/painel/CartaoFaixa";
import CorrecaoTrabalho from "@/components/ingresso/CorrecaoTrabalho";
import { PRAZO_CORRECOES } from "@/lib/evento";

export const Route = createFileRoute("/_site/correcao")({
  head: () => ({
    meta: [
      { title: "Correção do trabalho | VI Jornada Acadêmica da Uninassau Teresina" },
      {
        name: "description",
        content: "Peça a correção do título, do apresentador ou dos coautores do seu trabalho antes da emissão do certificado.",
      },
    ],
  }),
  component: CorrecaoPage,
});

const PRAZO_BR = PRAZO_CORRECOES.split("-").reverse().join("/");

const PASSOS = [
  { Icone: Search, titulo: "Informe e-mail e CPF", texto: "Os mesmos dados usados na inscrição do trabalho." },
  { Icone: FilePen, titulo: "Peça a correção", texto: "Título, nome do apresentador ou coautores (um por linha)." },
  { Icone: ShieldCheck, titulo: "A equipe confere", texto: "Volte aqui com e-mail e CPF para ver se foi aprovado." },
  { Icone: CheckCircle2, titulo: "Certificado corrigido", texto: "Aprovado o pedido, o certificado já sai com os dados novos." },
];

function CorrecaoPage() {
  return (
    <>
      <BannerPagina
        sobreposto
        selo={`Pedidos até ${PRAZO_BR}, às 23:59`}
        titulo="Correção do trabalho"
        descricao="Corrija o título, o nome do apresentador ou os coautores antes da emissão do certificado."
      />
      <div className="jr-container -mt-20 pb-20">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <CartaoFaixa
            Icone={FilePen}
            titulo="Pedido de correção"
            descricao="Informe o e-mail e o CPF usados na inscrição do trabalho."
            className="shadow-[0_8px_28px_rgba(1,28,99,0.2)]"
            corpoClassName="p-5 sm:p-8"
          >
            <CorrecaoTrabalho />
          </CartaoFaixa>
          <CartaoFaixa Icone={CheckCircle2} titulo="Como funciona">
            <ol className="m-0 list-none space-y-4 p-0">
              {PASSOS.map(({ Icone, titulo, texto }, i) => (
                <li key={titulo} className="flex items-start gap-3">
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[#e9effc] text-royal">
                    <Icone className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 text-[0.92rem] leading-snug">
                    <strong className="block text-navy">
                      {i + 1}. {titulo}
                    </strong>
                    <span className="text-tinta-suave">{texto}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="m-0 mt-5 rounded-lg bg-fundo px-3 py-2 text-[0.8rem] text-tinta-suave">
              Modalidade, disciplina, curso e arquivo não podem ser alterados.
            </p>
          </CartaoFaixa>
        </div>
      </div>
    </>
  );
}
