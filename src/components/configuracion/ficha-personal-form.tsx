"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sileo } from "sileo";
import { guardarFicha, type FichaDatos } from "@/lib/actions/personal";

const inputClass =
  "h-11 rounded-md border border-border bg-background px-3 text-[15px] text-foreground outline-none focus:border-foreground disabled:opacity-60";
const labelClass = "flex flex-col gap-1.5 text-sm font-semibold text-foreground";

function edadDe(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const hoy = new Date();
  let edad = hoy.getFullYear() - y;
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d)) edad--;
  return edad >= 0 && edad < 120 ? edad : null;
}

export function FichaPersonalForm({
  inicial,
  puedeEditar,
}: {
  inicial: FichaDatos;
  puedeEditar: boolean;
}) {
  const router = useRouter();
  const [f, setF] = useState<FichaDatos>(inicial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof FichaDatos>(k: K, v: FichaDatos[K]) => setF((x) => ({ ...x, [k]: v }));
  const edad = edadDe(f.fechaNacimiento);

  function guardar() {
    setError(null);
    startTransition(async () => {
      const res = await guardarFicha(f);
      if (res.error) {
        setError(res.error);
        return;
      }
      sileo.success({ title: "Ficha guardada" });
      router.push("/configuracion/personal");
      router.refresh();
    });
  }

  const dis = !puedeEditar;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (puedeEditar) guardar();
      }}
      className="flex flex-col gap-6"
    >
      <section className="flex flex-col gap-4 rounded-md border border-border bg-card p-5">
        <h2 className="text-sm font-semibold uppercase text-muted-foreground">Datos personales</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Nombre *
            <input className={inputClass} disabled={dis} required value={f.nombre} onChange={(e) => set("nombre", e.target.value)} />
          </label>
          <label className={labelClass}>
            Apellido *
            <input className={inputClass} disabled={dis} required value={f.apellido} onChange={(e) => set("apellido", e.target.value)} />
          </label>
          <label className={labelClass}>
            DNI
            <input className={inputClass} disabled={dis} inputMode="numeric" placeholder="Sin puntos" value={f.dni} onChange={(e) => set("dni", e.target.value)} />
          </label>
          <label className={labelClass}>
            CUIL / CUIT
            <input className={inputClass} disabled={dis} inputMode="numeric" placeholder="11 números, con o sin guiones" value={f.cuil} onChange={(e) => set("cuil", e.target.value)} />
          </label>
          <label className={labelClass}>
            Fecha de nacimiento
            <input type="date" className={inputClass} disabled={dis} value={f.fechaNacimiento} onChange={(e) => set("fechaNacimiento", e.target.value)} />
            {edad !== null && <span className="text-xs font-normal text-muted-foreground">{edad} años</span>}
          </label>
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-md border border-border bg-card p-5">
        <h2 className="text-sm font-semibold uppercase text-muted-foreground">Contacto</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Teléfono
            <input type="tel" className={inputClass} disabled={dis} value={f.telefono} onChange={(e) => set("telefono", e.target.value)} />
          </label>
          <label className={labelClass}>
            Email de contacto
            <input type="email" className={inputClass} disabled={dis} value={f.email} onChange={(e) => set("email", e.target.value)} />
          </label>
          <label className={labelClass}>
            Dirección
            <input className={inputClass} disabled={dis} value={f.direccion} onChange={(e) => set("direccion", e.target.value)} />
          </label>
          <label className={labelClass}>
            Localidad
            <input className={inputClass} disabled={dis} value={f.localidad} onChange={(e) => set("localidad", e.target.value)} />
          </label>
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-md border border-border bg-card p-5">
        <h2 className="text-sm font-semibold uppercase text-muted-foreground">Trabajo</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Puesto
            <input
              className={inputClass}
              disabled={dis}
              placeholder="Ej: Secretaria de IGM"
              value={f.puesto}
              onChange={(e) => set("puesto", e.target.value)}
            />
          </label>
          <label className={labelClass}>
            Fecha de ingreso
            <input type="date" className={inputClass} disabled={dis} value={f.fechaIngreso} onChange={(e) => set("fechaIngreso", e.target.value)} />
          </label>
          <label className={labelClass}>
            Tarifa por hora ($)
            <input
              className={inputClass}
              disabled={dis}
              inputMode="decimal"
              placeholder="Ej: 4500"
              value={f.tarifaHora}
              onChange={(e) => set("tarifaHora", e.target.value)}
            />
          </label>
        </div>
        <label className="flex items-start gap-3 text-sm text-foreground">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5"
            disabled={dis}
            checked={f.puedeCubrirTecnico}
            onChange={(e) => set("puedeCubrirTecnico", e.target.checked)}
          />
          <span>
            <span className="font-semibold">Puede cubrir como técnico/a</span>
            <span className="block text-muted-foreground">
              Por ejemplo, una secretaria que también es técnica radióloga y cubre si falta un radiólogo.
            </span>
          </span>
        </label>
        <label className={labelClass}>
          Notas
          <textarea
            rows={3}
            className="rounded-md border border-border bg-background px-3 py-2 text-[15px] font-normal text-foreground outline-none focus:border-foreground disabled:opacity-60"
            disabled={dis}
            value={f.notas}
            onChange={(e) => set("notas", e.target.value)}
          />
        </label>
        {f.id && (
          <label className="flex items-center gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              className="h-5 w-5"
              disabled={dis}
              checked={f.activo}
              onChange={(e) => set("activo", e.target.checked)}
            />
            Sigue trabajando en el centro
          </label>
        )}
      </section>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {puedeEditar ? (
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pending}
            className="h-11 rounded-md bg-primary px-6 text-[15px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {pending ? "Guardando..." : "Guardar ficha"}
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Solo el administrador puede modificar las fichas.</p>
      )}
    </form>
  );
}
