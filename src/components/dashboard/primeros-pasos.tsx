import Link from "next/link";
import { Check, Circle } from "lucide-react";
import type { ModuloKey } from "@prisma/client";
import { withTenantContext } from "@/lib/tenant-context";

interface Paso {
  id: string;
  titulo: string;
  ayuda: string;
  href: string;
  hecho: boolean;
}

/**
 * Guía para quien administra un centro recién creado: qué falta cargar y a dónde ir.
 * Cuando todo está hecho no se muestra más. Solo cuentas médicas (el consultorio dental ya tiene su inicio guiado).
 */
export async function PrimerosPasos({ tenantId, modulos }: { tenantId: string; modulos: ModuloKey[] }) {
  const c = await withTenantContext(tenantId, async (tx) => {
    const [consultorios, practicas, medicos, secretarias, pacientes, turnos] = await Promise.all([
      tx.consultorio.count(),
      tx.practica.count(),
      tx.membership.count({ where: { tenantId, rol: "MEDICO" } }),
      tx.membership.count({ where: { tenantId, rol: "SECRETARIA" } }),
      tx.paciente.count(),
      tx.turno.count(),
    ]);
    return { consultorios, practicas, medicos, secretarias, pacientes, turnos };
  });

  const pasos: Paso[] = [
    {
      id: "consultorios",
      titulo: "Cargar los consultorios o salas",
      ayuda: "Sirven para ordenar la agenda y la sala de espera.",
      href: "/configuracion/consultorios",
      hecho: c.consultorios > 0,
    },
    {
      id: "practicas",
      titulo: "Cargar las prácticas o estudios que hacen",
      ayuda: "Ecografía, radiografía, consulta... con su duración.",
      href: "/configuracion/practicas",
      hecho: c.practicas > 0,
    },
    {
      id: "medicos",
      titulo: "Dar de alta a los médicos",
      ayuda: "Cada uno con su usuario. Podés generar la clave con un botón.",
      href: "/configuracion/usuarios",
      hecho: c.medicos > 0,
    },
    {
      id: "secretarias",
      titulo: "Dar de alta a las secretarias",
      ayuda: "Con rol Secretaría ven pacientes y turnos, no la historia clínica.",
      href: "/configuracion/usuarios",
      hecho: c.secretarias > 0,
    },
    {
      id: "pacientes",
      titulo: "Cargar el primer paciente",
      ayuda: "Después se van sumando cuando llegan.",
      href: "/pacientes/nuevo",
      hecho: c.pacientes > 0,
    },
    ...(modulos.includes("TURNOS")
      ? [
          {
            id: "turnos",
            titulo: "Agendar el primer turno",
            ayuda: "Desde la agenda, tocando un horario libre.",
            href: "/turnos",
            hecho: c.turnos > 0,
          },
        ]
      : []),
  ];

  const hechos = pasos.filter((p) => p.hecho).length;
  if (hechos === pasos.length) return null;
  const siguiente = pasos.find((p) => !p.hecho);

  return (
    <section className="rounded-2xl border border-primary/40 bg-primary/5 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-foreground">Primeros pasos para dejar el centro listo</h2>
        <span className="text-sm font-semibold text-muted-foreground">
          {hechos} de {pasos.length}
        </span>
      </div>
      <ul className="flex flex-col gap-1.5">
        {pasos.map((p) => (
          <li key={p.id}>
            <Link
              href={p.href}
              className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-background ${
                p === siguiente ? "bg-background ring-1 ring-primary/40" : ""
              }`}
            >
              {p.hecho ? (
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
              )}
              <span className="min-w-0">
                <span className={`block text-base font-semibold ${p.hecho ? "text-muted-foreground line-through" : "text-foreground"}`}>
                  {p.titulo}
                </span>
                {!p.hecho && <span className="block text-sm text-muted-foreground">{p.ayuda}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
