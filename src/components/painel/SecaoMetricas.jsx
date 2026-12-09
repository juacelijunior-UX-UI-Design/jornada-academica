// Bloco numerado da aba Métricas: ícone, título, descrição e (opcional) ações à direita.
export default function SecaoMetricas({ id, numero, Icone, titulo, descricao, extra, children }) {
  return (
    <section id={id} className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-linea pb-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-navy text-amarelo shadow-[0_4px_12px_rgba(1,28,99,0.18)]">
            <Icone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="m-0 flex flex-wrap items-baseline gap-x-2 font-heading text-[1.2rem] font-extrabold leading-tight text-navy">
              <span className="text-[0.78rem] font-bold uppercase tracking-[0.14em] text-royal">Parte {numero}</span>
              {titulo}
            </h2>
            {descricao && <div className="mt-1 text-[0.85rem] leading-snug text-tinta-suave">{descricao}</div>}
          </div>
        </div>
        {extra && <div className="flex flex-wrap items-center gap-2">{extra}</div>}
      </div>
      {children}
    </section>
  );
}