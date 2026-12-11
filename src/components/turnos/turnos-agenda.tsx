"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { TurnoModal, type PracticaOption, type ConsultorioOption, type TurnoExistente } from "./turno-modal";
import type { PacienteOption } from "@/components/pacientes/paciente-picker";
import { addDays, diaLabel, toISODate } from "@/lib/date-utils";
import type { HorarioBloque } from "@/lib/actions/horarios";

const aMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

const START_HOUR = 8;
const END_HOUR = 20;

interface TurnoConDatos {
  id: string;
  pacienteId: string;
  practicaId: string;
  consultorioId: string | null;
  fechaHora: Date;
  duracionMin: number;
  estado: string;
  notas: string | null;
  numeroAutorizacionOS: string | null;
  paciente: { nombre: string; apellido: string };
  practica: { nombre: string; requiereAutorizacionOS: boolean };
}

export function TurnosAgenda({
  weekStart,
  profesionalId,
  turnos,
  pacientes,
  practicas,
  consultorios,
  horarios,
  puedeGestionar,
}: {
  weekStart: Date;
  profesionalId: string;
  turnos: TurnoConDatos[];
  pacientes: PacienteOption[];
  practicas: PracticaOption[];
  consultorios: ConsultorioOption[];
  horarios: HorarioBloque[];
  puedeGestionar: boolean;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSlot, setModalSlot] = useState<{
    fecha: Date;
    hora: string;
    consultorioId?: string;
  } | null>(null);
  const [consultorioFiltro, setConsultorioFiltro] = useState("");
  const [modalTurno, setModalTurno] = useState<TurnoExistente | null>(null);
  // Fuerza remount del modal en cada apertura para que nunca arrastre el
  // paciente/práctica seleccionados en la apertura anterior.
  const [modalKey, setModalKey] = useState(0);

  // Cada casillero dura lo mismo que la consulta más corta del médico
  // (ej. 10 min); sin horarios cargados quedan de 30 como siempre.
  const SLOT_MIN = horarios.length > 0 ? Math.min(...horarios.map((h) => h.duracionMin)) : 30;
  const SLOT_HEIGHT = SLOT_MIN <= 15 ? 26 : SLOT_MIN <= 20 ? 30 : 36;
  const TOTAL_SLOTS = Math.ceil(((END_HOUR - START_HOUR) * 60) / SLOT_MIN);

  const dias = Array.from({ length: 6 }, (_, i) => addDays(weekStart, i));
  const slots = Array.from({ length: TOTAL_SLOTS }, (_, i) => {
    const totalMin = START_HOUR * 60 + i * SLOT_MIN;
    return `${String(Math.floor(totalMin / 60)).padStart(2, "0")}:${String(totalMin % 60).padStart(2, "0")}`;
  });

  // Si el médico no tiene horarios cargados, la agenda queda sin pintar.
  const hayHorarios = horarios.length > 0;
  const consultorioNombre = (id: string | null) => consultorios.find((c) => c.id === id)?.nombre ?? null;

  function bloqueEn(diaIdx: number, hora: string, ignorarFiltro = false) {
    const m = aMin(hora);
    return horarios.find(
      (h) =>
        h.diaSemana === diaIdx + 1 &&
        aMin(h.desde) <= m &&
        m < aMin(h.hasta) &&
        (ignorarFiltro || !consultorioFiltro || h.consultorioId === consultorioFiltro)
    );
  }

  function ocupado(dia: Date, hora: string) {
    const m = aMin(hora);
    return turnosDelDia(dia).some((t) => {
      const f = new Date(t.fechaHora);
      const ini = f.getHours() * 60 + f.getMinutes();
      return ini < m + SLOT_MIN && m < ini + t.duracionMin;
    });
  }

  function openCreate(dia: Date, hora: string, diaIdx?: number) {
    const bloque = diaIdx === undefined || !hayHorarios ? undefined : bloqueEn(diaIdx, hora, true);
    setModalTurno(null);
    setModalSlot({
      fecha: dia,
      hora,
      consultorioId: bloque?.consultorioId ?? undefined,
    });
    setModalKey((k) => k + 1);
    setModalOpen(true);
  }

  // Botón "Nuevo turno": sin casillero elegido, el modal propone el próximo lugar libre.
  function openCreateProximo() {
    setModalTurno(null);
    setModalSlot(null);
    setModalKey((k) => k + 1);
    setModalOpen(true);
  }

  function openEdit(turno: TurnoConDatos) {
    setModalTurno({
      id: turno.id,
      pacienteId: turno.pacienteId,
      profesionalId,
      practicaId: turno.practicaId,
      consultorioId: turno.consultorioId,
      fechaHora: turno.fechaHora,
      notas: turno.notas,
      numeroAutorizacionOS: turno.numeroAutorizacionOS,
    });
    setModalSlot(null);
    setModalKey((k) => k + 1);
    setModalOpen(true);
  }

  function turnosDelDia(dia: Date) {
    return turnos.filter((t) => toISODate(new Date(t.fechaHora)) === toISODate(dia));
  }

  function offsetPx(fecha: Date) {
    const minutos = fecha.getHours() * 60 + fecha.getMinutes() - START_HOUR * 60;
    return (minutos / SLOT_MIN) * SLOT_HEIGHT;
  }

  const prevWeek = toISODate(addDays(weekStart, -7));
  const nextWeek = toISODate(addDays(weekStart, 7));

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link
            href={`?profesionalId=${profesionalId}&week=${prevWeek}`}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-border hover:bg-muted"
            aria-label="Semana anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <Link
            href={`?profesionalId=${profesionalId}&week=${nextWeek}`}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-border hover:bg-muted"
            aria-label="Semana siguiente"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
          <span className="ml-2 text-sm font-semibold text-foreground">
            {dias[0].toLocaleDateString("es-AR", { day: "numeric", month: "short" })} –{" "}
            {dias[5].toLocaleDateString("es-AR", { day: "numeric", month: "short" })}
          </span>
        </div>

        {puedeGestionar && (
          <button
            onClick={openCreateProximo}
            className="flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Nuevo turno
          </button>
        )}
      </div>

      {hayHorarios ? (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-emerald-200 dark:bg-emerald-800" /> Atiende, libre
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-amber-200 dark:bg-amber-700" /> Atiende, ocupado
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-red-200 dark:bg-red-900" /> No atiende
          </span>
          {consultorios.length > 1 && (
            <select
              value={consultorioFiltro}
              onChange={(e) => setConsultorioFiltro(e.target.value)}
              aria-label="Filtrar por consultorio"
              className="ml-auto h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground"
            >
              <option value="">Todos los consultorios</option>
              {consultorios.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          )}
        </div>
      ) : (
        <p className="mb-3 text-xs text-muted-foreground">
          Este profesional no tiene horarios de atención cargados, por eso la agenda no se pinta.{" "}
          <Link href={`/configuracion/profesionales/${profesionalId}/horarios`} className="font-semibold underline">
            Cargar horarios
          </Link>
        </p>
      )}

      <div className="overflow-x-auto rounded-md border border-border">
        <div className="grid min-w-[820px] grid-cols-[64px_repeat(6,1fr)]">
          <div className="border-b border-r border-border" />
          {dias.map((dia) => (
            <div key={dia.toISOString()} className="border-b border-r border-border px-2 py-2 text-center last:border-r-0">
              <p className="text-[11px] font-semibold uppercase text-muted-foreground">{diaLabel(dia)}</p>
              <p className="text-sm font-bold text-foreground">{dia.getDate()}</p>
            </div>
          ))}

          <div className="border-r border-border">
            {slots.map((hora, i) => (
              <div
                key={hora}
                style={{ height: SLOT_HEIGHT }}
                className="flex items-start justify-end border-b border-border pr-2 text-[11px] text-muted-foreground"
              >
                {hora.endsWith(":00") || hora.endsWith(":30") ? hora : ""}
              </div>
            ))}
          </div>

          {dias.map((dia, diaIdx) => (
            <div key={dia.toISOString()} className="relative border-r border-border last:border-r-0">
              {slots.map((hora) => {
                const bloque = hayHorarios ? bloqueEn(diaIdx, hora) : undefined;
                const color = !hayHorarios
                  ? "hover:bg-muted/60"
                  : !bloque
                    ? "bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/70"
                    : ocupado(dia, hora)
                      ? "bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/40 dark:hover:bg-amber-900/60"
                      : "bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/40 dark:hover:bg-emerald-900/60";
                // La etiqueta del consultorio va en la primera franja del bloque.
                const m = aMin(hora);
                const etiqueta =
                  bloque && aMin(bloque.desde) >= m && aMin(bloque.desde) < m + SLOT_MIN
                    ? consultorioNombre(bloque.consultorioId)
                    : null;
                const rotulo = etiqueta ? (
                  <span className="pointer-events-none px-1.5 text-[10px] font-semibold text-emerald-900/70 dark:text-emerald-100/70">
                    {etiqueta}
                  </span>
                ) : null;
                const [hh, mm] = hora.split(":").map(Number);
                const inicioSlot = new Date(dia);
                inicioSlot.setHours(hh, mm, 0, 0);
                const pasado = inicioSlot.getTime() < Date.now();
                const sePuedeReservar = !pasado && (!hayHorarios || !!bloqueEn(diaIdx, hora, true));
                return puedeGestionar && sePuedeReservar ? (
                  <button
                    key={hora}
                    type="button"
                    style={{ height: SLOT_HEIGHT }}
                    onClick={() => openCreate(dia, hora, diaIdx)}
                    className={`flex w-full items-start border-b border-border text-left ${color}`}
                  >
                    {rotulo}
                  </button>
                ) : (
                  <div
                    key={hora}
                    style={{ height: SLOT_HEIGHT }}
                    className={`border-b border-border ${color} ${pasado ? "opacity-40" : ""}`}
                  >
                    {rotulo}
                  </div>
                );
              })}

              {turnosDelDia(dia).map((t) => {
                const fecha = new Date(t.fechaHora);
                const style = {
                  top: offsetPx(fecha),
                  height: Math.max((t.duracionMin / SLOT_MIN) * SLOT_HEIGHT - 2, SLOT_HEIGHT - 2),
                };
                const pendienteAutorizacion = t.practica.requiereAutorizacionOS && !t.numeroAutorizacionOS;
                const contenido = (
                  <>
                    <p className="flex items-center gap-1 truncate text-xs font-semibold">
                      {t.estado === "EN_ESPERA" && (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-success"
                          title="Llegó — en sala de espera"
                        />
                      )}
                      {pendienteAutorizacion && (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-destructive"
                          title="Pendiente de autorización de la obra social"
                        />
                      )}
                      {t.paciente.apellido}, {t.paciente.nombre}
                    </p>
                    <p className="truncate text-[11px] opacity-80">{t.practica.nombre}</p>
                  </>
                );
                return puedeGestionar ? (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openEdit(t)}
                    style={style}
                    className="absolute left-0.5 right-0.5 overflow-hidden rounded-md bg-foreground px-2 py-1 text-left text-background"
                  >
                    {contenido}
                  </button>
                ) : (
                  <div
                    key={t.id}
                    style={style}
                    className="absolute left-0.5 right-0.5 overflow-hidden rounded-md bg-foreground px-2 py-1 text-background"
                  >
                    {contenido}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <TurnoModal
        key={modalKey}
        open={modalOpen}
        onOpenChange={(next) => {
          setModalOpen(next);
          if (!next) router.refresh();
        }}
        slot={modalSlot}
        turno={modalTurno}
        profesionalId={profesionalId}
        pacientes={pacientes}
        practicas={practicas}
        consultorios={consultorios}
        horarios={horarios}
      />
    </div>
  );
}
