"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session";
import { withTenantContext } from "@/lib/tenant-context";
import { audit } from "@/lib/audit";
import { permisosDe } from "@/lib/permissions";

const practicaSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio").max(150),
  duracionMin: z.coerce.number().int().min(5, "Mínimo 5 minutos").max(480),
  precioParticular: z.coerce.number().min(0, "El precio no puede ser negativo"),
  requiereEstudio: z.coerce.boolean().optional(),
  requiereAutorizacionOS: z.coerce.boolean().optional(),
  camposSugeridosInforme: z.string().trim().max(1000).optional(),
});

function parseCamposSugeridos(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
}

export interface PracticaFormState {
  error?: string;
}

export async function crearPractica(formData: FormData): Promise<PracticaFormState | void> {
  const session = await requireSession();
  if (!permisosDe(session.rol).gestionarConfiguracion) {
    return { error: "No tenés permiso para hacer esto." };
  }
  const raw = Object.fromEntries(formData.entries());
  const parsed = practicaSchema.safeParse({
    ...raw,
    requiereEstudio: raw.requiereEstudio === "on",
    requiereAutorizacionOS: raw.requiereAutorizacionOS === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const data = parsed.data;

  await withTenantContext(session.tenantId, async (tx) => {
    const created = await tx.practica.create({
      data: {
        tenantId: session.tenantId,
        nombre: data.nombre,
        duracionMin: data.duracionMin,
        precioParticular: data.precioParticular,
        requiereEstudio: data.requiereEstudio ?? false,
        requiereAutorizacionOS: data.requiereAutorizacionOS ?? false,
        camposSugeridosInforme: parseCamposSugeridos(data.camposSugeridosInforme),
      },
    });
    await audit(tx, {
      tenantId: session.tenantId,
      userId: session.userId,
      accion: "CREATE",
      entidad: "Practica",
      entidadId: created.id,
    });
  });

  revalidatePath("/configuracion/practicas");
}

/** Para ajustar los campos de medición sugeridos sin recargar la práctica entera. */
export async function actualizarCamposSugeridos(id: string, raw: string): Promise<PracticaFormState | void> {
  const session = await requireSession();
  if (!permisosDe(session.rol).gestionarConfiguracion) {
    return { error: "No tenés permiso para hacer esto." };
  }

  await withTenantContext(session.tenantId, async (tx) => {
    await tx.practica.update({
      where: { id },
      data: { camposSugeridosInforme: parseCamposSugeridos(raw) },
    });
    await audit(tx, {
      tenantId: session.tenantId,
      userId: session.userId,
      accion: "UPDATE",
      entidad: "Practica",
      entidadId: id,
      detalle: { campo: "camposSugeridosInforme" },
    });
  });

  revalidatePath("/configuracion/practicas");
}

const preparacionSchema = z.object({
  preparacion: z.string().trim().max(2000, "La preparación es demasiado larga (máximo 2000 caracteres)"),
  otrosNombres: z.string().trim().max(500),
  requierePedidoMedico: z.boolean(),
});

export async function guardarPreparacion(id: string, formData: FormData): Promise<PracticaFormState> {
  const session = await requireSession();
  if (!permisosDe(session.rol).gestionarConfiguracion) {
    return { error: "No tenés permiso para hacer esto." };
  }
  const parsed = preparacionSchema.safeParse({
    preparacion: formData.get("preparacion") ?? "",
    otrosNombres: formData.get("otrosNombres") ?? "",
    requierePedidoMedico: formData.get("requierePedidoMedico") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  await withTenantContext(session.tenantId, async (tx) => {
    await tx.practica.update({
      where: { id },
      data: {
        preparacion: parsed.data.preparacion || null,
        otrosNombres: parseCamposSugeridos(parsed.data.otrosNombres),
        requierePedidoMedico: parsed.data.requierePedidoMedico,
      },
    });
    await audit(tx, {
      tenantId: session.tenantId,
      userId: session.userId,
      accion: "UPDATE",
      entidad: "Practica",
      entidadId: id,
      detalle: { campo: "preparacion" },
    });
  });

  revalidatePath("/configuracion/practicas");
  revalidatePath(`/configuracion/practicas/${id}`);
  return {};
}

export async function obtenerPractica(id: string) {
  const session = await requireSession();
  return withTenantContext(session.tenantId, (tx) =>
    tx.practica.findFirst({ where: { id, tenantId: session.tenantId } })
  );
}

export async function listarPracticas(soloActivas = false) {
  const session = await requireSession();
  return withTenantContext(session.tenantId, (tx) =>
    tx.practica.findMany({
      where: soloActivas ? { activo: true } : undefined,
      orderBy: { nombre: "asc" },
    })
  );
}

export async function togglePracticaActivo(id: string, activo: boolean) {
  const session = await requireSession();
  if (!permisosDe(session.rol).gestionarConfiguracion) {
    return { error: "No tenés permiso para hacer esto." };
  }

  await withTenantContext(session.tenantId, async (tx) => {
    await tx.practica.update({ where: { id }, data: { activo } });
    await audit(tx, {
      tenantId: session.tenantId,
      userId: session.userId,
      accion: "UPDATE",
      entidad: "Practica",
      entidadId: id,
      detalle: { activo },
    });
  });

  revalidatePath("/configuracion/practicas");
}
