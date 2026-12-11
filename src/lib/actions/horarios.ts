"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session";
import { withTenantContext } from "@/lib/tenant-context";
import { audit } from "@/lib/audit";
import { permisosDe } from "@/lib/permissions";

export interface HorarioBloque {
  diaSemana: number;
  desde: string;
  hasta: string;
  consultorioId: string | null;
  practicaIds: string[];
  duracionMin: number;
}

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida");

const bloqueSchema = z
  .object({
    diaSemana: z.number().int().min(0).max(6),
    desde: hora,
    hasta: hora,
    consultorioId: z.string().nullable(),
    practicaIds: z.array(z.string()).max(100),
    duracionMin: z.number().int().min(5, "La consulta tiene que durar al menos 5 minutos.").max(240),
  })
  .refine((b) => b.desde < b.hasta, { message: "La hora de inicio tiene que ser antes que la de fin." });

/** Horarios de atención de un profesional (una fila por día). */
export async function listarHorarios(profesionalId: string): Promise<HorarioBloque[]> {
  const session = await requireSession();
  const rows = await withTenantContext(session.tenantId, (tx) =>
    tx.horarioAtencion.findMany({
      where: { profesionalId },
      orderBy: [{ diaSemana: "asc" }, { desde: "asc" }],
    })
  );
  return rows.map((r) => ({
    diaSemana: r.diaSemana,
    desde: r.desde,
    hasta: r.hasta,
    consultorioId: r.consultorioId,
    practicaIds: r.practicaIds,
    duracionMin: r.duracionMin,
  }));
}

/** Reemplaza todos los horarios del profesional por los recibidos. */
export async function guardarHorarios(
  profesionalId: string,
  bloques: HorarioBloque[]
): Promise<{ error?: string; ok?: boolean }> {
  const session = await requireSession();
  if (!permisosDe(session.rol).gestionarConfiguracion) {
    return { error: "No tenés permiso para hacer esto." };
  }
  const parsed = z.array(bloqueSchema).max(200).safeParse(bloques);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const data = parsed.data;

  // Dos bloques del mismo día no pueden pisarse.
  const porDia = new Map<number, { desde: string; hasta: string; consultorioId: string | null }[]>();
  for (const b of data) {
    const lista = porDia.get(b.diaSemana) ?? [];
    for (const o of lista) {
      if (b.desde < o.hasta && o.desde < b.hasta) {
        return { error: "Hay dos horarios que se pisan el mismo día. Revisá las horas." };
      }
    }
    lista.push(b);
    porDia.set(b.diaSemana, lista);
  }

  const result = await withTenantContext(session.tenantId, async (tx) => {
    const prof = await tx.profesional.findUnique({ where: { id: profesionalId } });
    if (!prof) return { error: "Profesional no encontrado." };

    const consultorioIds = [...new Set(data.map((b) => b.consultorioId).filter((x): x is string => !!x))];
    if (consultorioIds.length > 0) {
      const n = await tx.consultorio.count({ where: { id: { in: consultorioIds } } });
      if (n !== consultorioIds.length) return { error: "Consultorio inválido." };
    }
    const practicaIds = [...new Set(data.flatMap((b) => b.practicaIds))];
    if (practicaIds.length > 0) {
      const n = await tx.practica.count({ where: { id: { in: practicaIds } } });
      if (n !== practicaIds.length) return { error: "Práctica inválida." };
    }

    await tx.horarioAtencion.deleteMany({ where: { profesionalId } });
    if (data.length > 0) {
      await tx.horarioAtencion.createMany({
        data: data.map((b) => ({
          tenantId: session.tenantId,
          profesionalId,
          diaSemana: b.diaSemana,
          desde: b.desde,
          hasta: b.hasta,
          consultorioId: b.consultorioId,
          practicaIds: b.practicaIds,
          duracionMin: b.duracionMin,
        })),
      });
    }
    await audit(tx, {
      tenantId: session.tenantId,
      userId: session.userId,
      accion: "UPDATE",
      entidad: "HorarioAtencion",
      entidadId: profesionalId,
      detalle: { bloques: data.length },
    });
    return { ok: true };
  });

  if (result.ok) {
    revalidatePath("/turnos");
    revalidatePath(`/configuracion/profesionales/${profesionalId}/horarios`);
  }
  return result;
}
