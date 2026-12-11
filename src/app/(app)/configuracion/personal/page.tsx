import Link from "next/link";
import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";
import { PageTitle } from "@/components/app-shell/page-title-context";
import { requireSessionWithModules } from "@/lib/session";
import { permisosDe } from "@/lib/permissions";
import { listarPersonal, type FilaPersonal } from "@/lib/actions/personal";

const ROL_LABEL: Record<string, string> = {
  ADMIN: "Administrador",
  MEDICO: "Médico",
  SECRETARIA: "Secretaría",
  AUDITOR: "Auditor",
};

function hrefFicha(f: FilaPersonal) {
  if (f.fichaId) return `/configuracion/personal/ficha?id=${f.fichaId}`;
  if (f.userId) return `/configuracion/personal/ficha?userId=${f.userId}`;
  return `/configuracion/personal/ficha?profesionalId=${f.profesionalId}`;
}

export default async function PersonalPage() {
  const session = await requireSessionWithModules();
  const permisos = permisosDe(session.rol);
  if (!permisos.verPersonal) redirect("/dashboard");
  const data = await listarPersonal();
  if (!data) redirect("/dashboard");
  const puedeEditar = permisos.gestionarConfiguracion;

  return (
    <>
      <PageTitle title="Personal" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted-foreground">
          Ficha de cada persona que trabaja en el centro: datos personales, puesto y tarifa por hora. Solo la ven
          el administrador y el auditor.
        </p>
        {puedeEditar && (
          <Link
            href="/configuracion/personal/ficha"
            className="flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <UserPlus className="h-4 w-4" />
            Agregar persona
          </Link>
        )}
      </div>

      {data.sinFicha.length > 0 && (
        <div className="mb-4 rounded-md border border-border bg-card p-4">
          <h2 className="mb-1 text-sm font-semibold text-foreground">Falta completar la ficha</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Estas personas ya tienen usuario o agenda pero todavía no tienen ficha.
          </p>
          <ul className="flex flex-col divide-y divide-border">
            {data.sinFicha.map((f) => (
              <li key={`${f.userId}-${f.profesionalId}`} className="flex items-center justify-between gap-3 py-2">
                <span className="text-sm text-foreground">
                  {f.apellido}, {f.nombre}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {f.rol ? ROL_LABEL[f.rol] ?? f.rol : "Profesional sin usuario"}
                  </span>
                </span>
                <Link
                  href={hrefFicha(f)}
                  className="flex h-9 items-center rounded-md border border-border px-3 text-sm font-semibold text-foreground hover:bg-muted"
                >
                  {puedeEditar ? "Completar ficha" : "Ver"}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">Nombre</th>
              <th className="px-4 py-3 font-semibold">Acceso</th>
              <th className="px-4 py-3 font-semibold">Puesto</th>
              <th className="px-4 py-3 font-semibold">Teléfono</th>
              <th className="px-4 py-3 font-semibold">Tarifa/h</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {data.conFicha.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  Todavía no hay fichas cargadas.
                </td>
              </tr>
            )}
            {data.conFicha.map((f) => (
              <tr key={f.fichaId} className={`border-b border-border last:border-0 ${!f.activo ? "opacity-50" : ""}`}>
                <td className="px-4 py-3 text-foreground">
                  {f.apellido}, {f.nombre}
                  {f.puedeCubrirTecnico && (
                    <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground">
                      cubre como técnico/a
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{f.rol ? ROL_LABEL[f.rol] ?? f.rol : "Sin usuario"}</td>
                <td className="px-4 py-3 text-muted-foreground">{f.puesto || "—"}</td>
                <td className="px-4 py-3 text-muted-foreground">{f.telefono || "—"}</td>
                <td className="px-4 py-3 text-muted-foreground">{f.tarifaHora ? `$ ${Number(f.tarifaHora).toLocaleString("es-AR", { minimumFractionDigits: 2 })}` : "—"}</td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={hrefFicha(f)}
                    className="inline-flex h-9 items-center rounded-md border border-border px-3 text-sm font-semibold text-foreground hover:bg-muted"
                  >
                    {puedeEditar ? "Abrir ficha" : "Ver"}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
