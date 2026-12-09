// Bloco numerado da aba Métricas: ícone, título, descrição e (opcional) ações à direita.
export default function SecaoMetricas({ id, numero, Icone, titulo, descricao, extra, children }) {
  return (
    <section id={id} className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linea pb-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-navy text-amarelo">
            <Icone className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="m-0 flex flex-wrap items-baseline gap-x-2 font-heading text-[1.15rem] font-extrabold leading-tight text-navy">
              <span className="text-[0.72rem] font-bold uppercase tracking-[0.14em] text-royal">Parte {numero}</span>
              {titulo}
            </h2>
            {descricao && <div className="mt-0.5 text-[0.82rem] leading-snug text-tinta-suave">{descricao}</div>}
          </div>
        </div>
        {extra && <div className="flex flex-wrap items-center gap-2">{extra}</div>}
      </div>
      {children}
    </section>
  );
}