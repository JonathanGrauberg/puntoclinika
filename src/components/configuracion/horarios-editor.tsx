"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { sileo } from "sileo";
import { guardarHorarios, type HorarioBloque } from "@/lib/actions/horarios";

interface Opcion {
  id: string;
  nombre: string;
}

interface Fila {
  key: string;
  dias: number[];
  desde: string;
  hasta: string;
  consultorioId: string;
  practicaIds: string[];
  duracionMin: number;
}

const DURACIONES = [5, 10, 15, 20, 30, 40, 45, 60];

const DIAS = [
  { n: 1, corto: "Lun", largo: "Lunes" },
  { n: 2, corto: "Mar", largo: "Martes" },
  { n: 3, corto: "Mié", largo: "Miércoles" },
  { n: 4, corto: "Jue", largo: "Jueves" },
  { n: 5, corto: "Vie", largo: "Viernes" },
  { n: 6, corto: "Sáb", largo: "Sábado" },
];

const inputClass =
  "h-11 rounded-md border border-border bg-background px-3 text-[15px] text-foreground outline-none focus:border-foreground";

let contador = 0;
const nuevaKey = () => `f${++contador}`;

/** Une los bloques iguales de distintos días en una sola fila ("Lun, Mié 14–18"). */
function agrupar(bloques: HorarioBloque[]): Fila[] {
  const mapa = new Map<string, Fila>();
  for (const b of bloques) {
    const k = `${b.desde}|${b.hasta}|${b.duracionMin}|${b.consultorioId ?? ""}|${[...b.practicaIds].sort().join(",")}`;
    const f = mapa.get(k);
    if (f) f.dias.push(b.diaSemana);
    else
      mapa.set(k, {
        key: nuevaKey(),
        dias: [b.diaSemana],
        desde: b.desde,
        hasta: b.hasta,
        consultorioId: b.consultorioId ?? "",
        practicaIds: b.practicaIds,
        duracionMin: b.duracionMin,
      });
  }
  return [...mapa.values()];
}

export function HorariosEditor({
  profesionalId,
  inicial,
  consultorios,
  practicas,
}: {
  profesionalId: string;
  inicial: HorarioBloque[];
  consultorios: Opcion[];
  practicas: Opcion[];
}) {
  const [filas, setFilas] = useState<Fila[]>(() => agrupar(inicial));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function cambiar(key: string, parche: Partial<Fila>) {
    setFilas((fs) => fs.map((f) => (f.key === key ? { ...f, ...parche } : f)));
  }

  function agregar() {
    setFilas((fs) => [
      ...fs,
      { key: nuevaKey(), dias: [], desde: "09:00", hasta: "13:00", consultorioId: "", practicaIds: [], duracionMin: 30 },
    ]);
  }

  function guardar() {
    setError(null);
    if (filas.some((f) => f.dias.length === 0)) {
      setError("Elegí al menos un día en cada horario.");
      return;
    }
    const bloques: HorarioBloque[] = filas.flatMap((f) =>
      f.dias.map((d) => ({
        diaSemana: d,
        desde: f.desde,
        hasta: f.hasta,
        consultorioId: f.consultorioId || null,
        practicaIds: f.practicaIds,
        duracionMin: f.duracionMin,
      }))
    );
    startTransition(async () => {
      const res = await guardarHorarios(profesionalId, bloques);
      if (res.error) setError(res.error);
      else sileo.success({ title: "Horarios guardados" });
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {filas.length === 0 && (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Todavía no cargaste horarios. Tocá <strong>Agregar horario</strong> para empezar — por ejemplo
          “Martes y jueves de 14 a 18, Consultorio 2”.
        </div>
      )}

      {filas.map((f) => (
        <div key={f.key} className="flex flex-col gap-4 rounded-md border border-border bg-card p-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-foreground">Días</span>
            <div className="flex flex-wrap gap-2">
              {DIAS.map((d) => {
                const on = f.dias.includes(d.n);
                return (
                  <button
                    key={d.n}
                    type="button"
                    aria-pressed={on}
                    title={d.largo}
                    onClick={() =>
                      cambiar(f.key, { dias: on ? f.dias.filter((x) => x !== d.n) : [...f.dias, d.n] })
                    }
                    className={`h-11 min-w-14 rounded-md border px-3 text-sm font-semibold ${
                      on
                        ? "border-foreground bg-foreground text-background"
                        : "border-border text-foreground hover:bg-muted"
                    }`}
                  >
                    {d.corto}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
              Desde
              <input
                type="time"
                value={f.desde}
                onChange={(e) => cambiar(f.key, { desde: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
              Hasta
              <input
                type="time"
                value={f.hasta}
                onChange={(e) => cambiar(f.key, { hasta: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
              Cada consulta dura
              <select
                value={f.duracionMin}
                onChange={(e) => cambiar(f.key, { duracionMin: Number(e.target.value) })}
                className={inputClass}
              >
                {(DURACIONES.includes(f.duracionMin) ? DURACIONES : [...DURACIONES, f.duracionMin].sort((a, b) => a - b)).map(
                  (m) => (
                    <option key={m} value={m}>
                      {m} minutos
                    </option>
                  )
                )}
              </select>
            </label>
            {consultorios.length > 0 && (
              <label className="col-span-2 flex flex-col gap-1.5 text-sm font-semibold text-foreground sm:col-span-1">
                Consultorio
                <select
                  value={f.consultorioId}
                  onChange={(e) => cambiar(f.key, { consultorioId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Cualquiera</option>
                  {consultorios.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {practicas.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-foreground">
                Prácticas{" "}
                <span className="font-normal text-muted-foreground">
                  ({f.practicaIds.length === 0 ? "todas" : "solo las marcadas"})
                </span>
              </span>
              <div className="flex flex-wrap gap-2">
                {practicas.map((p) => {
                  const on = f.practicaIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        cambiar(f.key, {
                          practicaIds: on ? f.practicaIds.filter((x) => x !== p.id) : [...f.practicaIds, p.id],
                        })
                      }
                      className={`h-9 rounded-full border px-3 text-sm ${
                        on
                          ? "border-foreground bg-foreground text-background"
                          : "border-border text-foreground hover:bg-muted"
                      }`}
                    >
                      {p.nombre}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setFilas((fs) => fs.filter((x) => x.key !== f.key))}
              className="flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-destructive hover:bg-destructive/5"
            >
              <Trash2 className="h-4 w-4" />
              Quitar este horario
            </button>
          </div>
        </div>
      ))}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={agregar}
          className="flex h-11 items-center gap-2 rounded-md border border-border px-4 text-[15px] font-semibold text-foreground hover:bg-muted"
        >
          <Plus className="h-4 w-4" />
          Agregar horario
        </button>
        <button
          type="button"
          onClick={guardar}
          disabled={pending}
          className="h-11 rounded-md bg-primary px-6 text-[15px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {pending ? "Guardando..." : "Guardar horarios"}
        </button>
      </div>
    </div>
  );
}
