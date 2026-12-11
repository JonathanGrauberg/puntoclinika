"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session";
import { withTenantContext } from "@/lib/tenant-context";
import { audit } from "@/lib/audit";
import { permisosDe } from "@/lib/permissions";

export interface FichaDatos {
  id: string | null;
  userId: string | null;
  profesionalId: string | null;
  nombre: string;
  apellido: string;
  dni: string;
  cuil: string;
  fechaNacimiento: string; // YYYY-MM-DD o ""
  telefono: string;
  email: string;
  direccion: string;
  localidad: string;
  puesto: string;
  fechaIngreso: string;
  tarifaHora: string;
  puedeCubrirTecnico: boolean;
  notas: string;
  activo: boolean;
}

const fecha = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Fecha inválida");

const schema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio").max(100),
  apellido: z.string().trim().min(1, "El apellido es obligatorio").max(100),
  dni: z
    .string()
    .trim()
    .transform((v) => v.replace(/[.\s]/g, ""))
    .refine((v) => v === "" || /^\d{6,9}$/.test(v), "El DNI tiene que tener entre 6 y 9 números."),
  cuil: z
    .string()
    .trim()
    .transform((v) => v.replace(/[-.\s]/g, ""))
    .refine((v) => v === "" || /^\d{11}$/.test(v), "El CUIL/CUIT tiene que tener 11 números."),
  fechaNacimiento: fecha,
  telefono: z.string().trim().max(40),
  email: z
    .string()
    .trim()
    .max(150)
    .refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "El email no es válido."),
  direccion: z.string().trim().max(200),
  localidad: z.string().trim().max(100),
  puesto: z.string().trim().max(100),
  fechaIngreso: fecha,
  tarifaHora: z
    .string()
    .trim()
    .transform((v) => v.replace(",", "."))
    .refine((v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) < 100_000_000), "La tarifa por hora no es válida."),
  puedeCubrirTecnico: z.boolean(),
  notas: z.string().trim().max(1000),
  activo: z.boolean(),
});

const aFecha = (v: string) => (v ? new Date(`${v}T00:00:00Z`) : null);
const deFecha = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export interface FilaPersonal {
  /** id de la ficha, o null si todavía no tiene. */
  fichaId: string | null;
  userId: string | null;
  profesionalId: string | null;
  nombre: string;
  apellido: string;
  rol: string | null;
  puesto: string;
  telefono: string;
  tarifaHora: string;
  puedeCubrirTecnico: boolean;
  activo: boolean;
}

async function requireVerPersonal() {
  const session = await requireSession();
  if (!permisosDe(session.rol).verPersonal) return null;
  return session;
}

/** Todas las personas del centro: con ficha, y las que todavía no la tienen. */
export async function listarPersonal(): Promise<{ conFicha: FilaPersonal[]; sinFicha: FilaPersonal[] } | null> {
  const session = await requireVerPersonal();
  if (!session) return null;

  return withTenantContext(session.tenantId, async (tx) => {
    const [fichas, memberships, profesionales] = await Promise.all([
      tx.fichaPersonal.findMany({ orderBy: [{ apellido: "asc" }, { nombre: "asc" }] }),
      tx.membership.findMany({ include: { user: { select: { id: true, nombre: true, profesional: true } } } }),
      tx.profesional.findMany({ where: { activo: true } }),
    ]);
    const rolDe = new Map(memberships.map((m) => [m.userId, m.rol as string]));

    const conFicha: FilaPersonal[] = fichas.map((f) => ({
      fichaId: f.id,
      userId: f.userId,
      profesionalId: f.profesionalId,
      nombre: f.nombre,
      apellido: f.apellido,
      rol: f.userId ? (rolDe.get(f.userId) ?? null) : null,
      puesto: f.puesto ?? "",
      telefono: f.telefono ?? "",
      tarifaHora: f.tarifaHora ? f.tarifaHora.toString() : "",
      puedeCubrirTecnico: f.puedeCubrirTecnico,
      activo: f.activo,
    }));

    const userConFicha = new Set(fichas.map((f) => f.userId).filter(Boolean));
    const profConFicha = new Set(fichas.map((f) => f.profesionalId).filter(Boolean));
    const sinFicha: FilaPersonal[] = [];

    for (const m of memberships) {
      if (userConFicha.has(m.userId)) continue;
      const prof = m.user.profesional;
      if (prof && profConFicha.has(prof.id)) continue;
      const [nombre, ...resto] = (prof ? `${prof.nombre} ${prof.apellido}` : m.user.nombre).split(" ");
      sinFicha.push({
        fichaId: null,
        userId: m.userId,
        profesionalId: prof?.id ?? null,
        nombre: prof ? prof.nombre : nombre,
        apellido: prof ? prof.apellido : resto.join(" "),
        rol: m.rol,
        puesto: "",
        telefono: "",
        tarifaHora: "",
        puedeCubrirTecnico: false,
        activo: true,
      });
    }
    const userIdsMembers = new Set(memberships.map((m) => m.userId));
    for (const p of profesionales) {
      if (profConFicha.has(p.id)) continue;
      if (p.userId && userIdsMembers.has(p.userId)) continue; // ya salió por su usuario
      sinFicha.push({
        fichaId: null,
        userId: null,
        profesionalId: p.id,
        nombre: p.nombre,
        apellido: p.apellido,
        rol: null,
        puesto: "",
        telefono: "",
        tarifaHora: "",
        puedeCubrirTecnico: false,
        activo: true,
      });
    }
    return { conFicha, sinFicha };
  });
}

/** Ficha existente, o datos iniciales sacados del usuario/profesional al que se vincula. */
export async function obtenerFicha(params: {
  id?: string;
  userId?: string;
  profesionalId?: string;
}): Promise<FichaDatos | null> {
  const session = await requireVerPersonal();
  if (!session) return null;

  return withTenantContext(session.tenantId, async (tx) => {
    const vacia: FichaDatos = {
      id: null,
      userId: params.userId ?? null,
      profesionalId: params.profesionalId ?? null,
      nombre: "",
      apellido: "",
      dni: "",
      cuil: "",
      fechaNacimiento: "",
      telefono: "",
      email: "",
      direccion: "",
      localidad: "",
      puesto: "",
      fechaIngreso: "",
      tarifaHora: "",
      puedeCubrirTecnico: false,
      notas: "",
      activo: true,
    };

    const f = params.id
      ? await tx.fichaPersonal.findUnique({ where: { id: params.id } })
      : null;
    if (params.id && !f) return null;
    if (f) {
      return {
        id: f.id,
        userId: f.userId,
        profesionalId: f.profesionalId,
        nombre: f.nombre,
        apellido: f.apellido,
        dni: f.dni ?? "",
        cuil: f.cuil ?? "",
        fechaNacimiento: deFecha(f.fechaNacimiento),
        telefono: f.telefono ?? "",
        email: f.email ?? "",
        direccion: f.direccion ?? "",
        localidad: f.localidad ?? "",
        puesto: f.puesto ?? "",
        fechaIngreso: deFecha(f.fechaIngreso),
        tarifaHora: f.tarifaHora ? f.tarifaHora.toString() : "",
        puedeCubrirTecnico: f.puedeCubrirTecnico,
        notas: f.notas ?? "",
        activo: f.activo,
      };
    }

    // Ficha nueva a partir de un usuario o un profesional existente.
    if (params.profesionalId) {
      const p = await tx.profesional.findUnique({ where: { id: params.profesionalId } });
      if (!p) return null;
      return { ...vacia, nombre: p.nombre, apellido: p.apellido, userId: p.userId ?? vacia.userId };
    }
    if (params.userId) {
      const m = await tx.membership.findFirst({
        where: { userId: params.userId },
        include: { user: { include: { profesional: true } } },
      });
      if (!m) return null;
      const prof = m.user.profesional;
      if (prof) {
        return { ...vacia, nombre: prof.nombre, apellido: prof.apellido, profesionalId: prof.id, email: m.user.email };
      }
      const [nombre, ...resto] = m.user.nombre.split(" ");
      return { ...vacia, nombre, apellido: resto.join(" "), email: m.user.email };
    }
    return vacia; // persona sin usuario ni agenda (ej. personal de limpieza)
  });
}

export async function guardarFicha(datos: FichaDatos): Promise<{ error?: string; id?: string }> {
  const session = await requireSession();
  if (!permisosDe(session.rol).gestionarConfiguracion) {
    return { error: "No tenés permiso para hacer esto." };
  }
  const parsed = schema.safeParse(datos);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const d = parsed.data;

  const valores = {
    nombre: d.nombre,
    apellido: d.apellido,
    dni: d.dni || null,
    cuil: d.cuil || null,
    fechaNacimiento: aFecha(d.fechaNacimiento),
    telefono: d.telefono || null,
    email: d.email || null,
    direccion: d.direccion || null,
    localidad: d.localidad || null,
    puesto: d.puesto || null,
    fechaIngreso: aFecha(d.fechaIngreso),
    tarifaHora: d.tarifaHora === "" ? null : d.tarifaHora,
    puedeCubrirTecnico: d.puedeCubrirTecnico,
    notas: d.notas || null,
    activo: d.activo,
  };

  try {
    const id = await withTenantContext(session.tenantId, async (tx) => {
      // El usuario / profesional vinculado tiene que ser de este centro.
      if (datos.userId) {
        const m = await tx.membership.findFirst({ where: { userId: datos.userId } });
        if (!m) throw new Error("VINCULO");
      }
      if (datos.profesionalId) {
        const p = await tx.profesional.findUnique({ where: { id: datos.profesionalId } });
        if (!p) throw new Error("VINCULO");
      }

      let fichaId: string;
      if (datos.id) {
        const u = await tx.fichaPersonal.update({ where: { id: datos.id }, data: valores });
        fichaId = u.id;
      } else {
        const c = await tx.fichaPersonal.create({
          data: {
            ...valores,
            tenantId: session.tenantId,
            userId: datos.userId,
            profesionalId: datos.profesionalId,
          },
        });
        fichaId = c.id;
      }
      await audit(tx, {
        tenantId: session.tenantId,
        userId: session.userId,
        accion: datos.id ? "UPDATE" : "CREATE",
        entidad: "FichaPersonal",
        entidadId: fichaId,
      });
      return fichaId;
    });
    revalidatePath("/configuracion/personal");
    return { id };
  } catch (e) {
    if (e instanceof Error && e.message === "VINCULO") return { error: "No se encontró el usuario o profesional." };
    if (e && typeof e === "object" && "code" in e && (e as { code?: string }).code === "P2002") {
      return { error: "Esa persona ya tiene una ficha." };
    }
    throw e;
  }
}
