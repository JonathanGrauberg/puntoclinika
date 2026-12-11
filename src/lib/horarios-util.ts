// Cálculos sobre los horarios de atención (sin "use server": se usan en cliente y servidor).
import { addDays, combinarFechaHoraArgentina, hoyArgentina, toISODate } from "@/lib/date-utils";

export interface BloqueHorario {
  diaSemana: number; // 0 = domingo … 6 = sábado
  desde: string; // "HH:mm"
  hasta: string;
  consultorioId: string | null;
  duracionMin: number;
}

export const aMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const deMin = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function diaSemanaDe(fechaISO: string): number {
  return new Date(`${fechaISO}T12:00:00Z`).getUTCDay();
}

/** El bloque que cubre ese día y hora (o undefined si no atiende). */
export function bloqueQueCubre(horarios: BloqueHorario[], fechaISO: string, hhmm: string) {
  const dia = diaSemanaDe(fechaISO);
  const m = aMin(hhmm);
  return horarios.find((h) => h.diaSemana === dia && aMin(h.desde) <= m && m < aMin(h.hasta));
}

/** Fechas (YYYY-MM-DD) de los próximos `dias` días en las que el profesional atiende. */
export function fechasDisponibles(horarios: BloqueHorario[], dias = 90): string[] {
  const dow = new Set(horarios.map((h) => h.diaSemana));
  const hoy = hoyArgentina();
  const out: string[] = [];
  for (let i = 0; i < dias; i++) {
    const iso = toISODate(addDays(hoy, i));
    if (dow.has(diaSemanaDe(iso))) out.push(iso);
  }
  return out;
}

/** Horas de inicio posibles ese día, de a `duracionMin` dentro de cada bloque. Hoy: solo las que faltan. */
export function horasDisponibles(horarios: BloqueHorario[], fechaISO: string): string[] {
  const dia = diaSemanaDe(fechaISO);
  const ahora = new Date();
  const out = new Set<string>();
  for (const h of horarios.filter((x) => x.diaSemana === dia)) {
    for (let m = aMin(h.desde); m < aMin(h.hasta); m += h.duracionMin) {
      const hhmm = deMin(m);
      if (combinarFechaHoraArgentina(fechaISO, hhmm) >= ahora) out.add(hhmm);
    }
  }
  return [...out].sort();
}
