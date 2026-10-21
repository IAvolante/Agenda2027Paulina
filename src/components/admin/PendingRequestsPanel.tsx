import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Sparkles,
  UserCheck,
  UserPlus,
  MessageCircle,
  MapPin,
  Video,
  Calendar,
  ListPlus,
  Edit3,
  HeartHandshake,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAgenda } from '@/context/AgendaContext';
import {
  DAY_LABELS,
  type Appointment,
} from '@/types/agenda';
import {
  addMinutesToTime,
  intervalsOverlap,
  validateIntervalAvailability,
} from '@/lib/intervalEngine';
import { buildWhatsAppConfirmationUrl } from '@/lib/whatsappAndExport';
import { calculateAge, cn, formatDateAR } from '@/lib/utils';

export interface PendingRequestsPanelProps {
  onEditAppointment?: (appointment: Appointment) => void;
}

export const PendingRequestsPanel: React.FC<PendingRequestsPanelProps> = ({
  onEditAppointment,
}) => {
  const {
    config,
    appointments,
    blockedSlots,
    approveAppointment,
    rejectAppointment,
  } = useAgenda();

  const [stageFilter, setStageFilter] = useState<'all' | 'actual' | 'nuevo'>('all');
  // Overrides locales por solicitud antes de confirmar: { [id]: { duration: number; startTime: string } }
  const [overrides, setOverrides] = useState<
    Record<string, { durationMinutes: number; startTime: string }>
  >({});
  // Historial reciente de aprobados en la sesión para disparo rápido de WhatsApp 1-click
  const [recentlyApproved, setRecentlyApproved] = useState<Appointment[]>([]);

  const pendingList = useMemo(() => {
    const allPending = appointments.filter((a) => a.status === 'pendiente');
    // Ordenar dando prioridad a Etapa 1 (Pacientes Actuales) y luego por orden de llegada
    return allPending
      .filter((a) => (stageFilter === 'all' ? true : a.patientType === stageFilter))
      .sort((a, b) => {
        if (a.patientType !== b.patientType) {
          return a.patientType === 'actual' ? -1 : 1;
        }
        return a.createdAt.localeCompare(b.createdAt);
      });
  }, [appointments, stageFilter]);

  const counts = useMemo(() => {
    const all = appointments.filter((a) => a.status === 'pendiente');
    return {
      total: all.length,
      actuales: all.filter((a) => a.patientType === 'actual').length,
      nuevos: all.filter((a) => a.patientType === 'nuevo').length,
    };
  }, [appointments]);

  const getOverride = (req: Appointment) => {
    return (
      overrides[req.id] || {
        durationMinutes: req.durationMinutes || config.defaultDurationMinutes || 40,
        startTime: req.startTime,
      }
    );
  };

  const updateOverride = (
    req: Appointment,
    patch: Partial<{ durationMinutes: number; startTime: string }>
  ) => {
    const current = getOverride(req);
    setOverrides((prev) => ({
      ...prev,
      [req.id]: { ...current, ...patch },
    }));
  };

  const handleApprove = (req: Appointment) => {
    const { durationMinutes, startTime } = getOverride(req);
    const res = approveAppointment(req.id, { durationMinutes, startTime });

    if (!res.success || !res.appointment) {
      toast.error(res.error || 'No se pudo confirmar la solicitud por superposición horaria.');
      return;
    }

    setRecentlyApproved((prev) => [res.appointment!, ...prev.filter((x) => x.id !== req.id)]);
    toast.success(
      `Turno fijo confirmado para ${res.appointment.patientName} (${DAY_LABELS[res.appointment.dayOfWeek]} ${res.appointment.startTime}–${res.appointment.endTime}).`
    );
  };

  const handleReject = (req: Appointment, moveToWaitlist: boolean) => {
    rejectAppointment(req.id, moveToWaitlist);
    if (moveToWaitlist) {
      toast.info(
        `Solicitud de ${req.patientName} trasladada automáticamente a la Lista de Espera.`
      );
    } else {
      toast('Solicitud desestimada.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado y Filosofía de Etapas */}
      <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C97A73]">
            <Sparkles className="w-3.5 h-3.5" />
            Bandeja de Revisión y Confirmación · Agenda 2027
          </div>
          <h2 className="text-xl sm:text-2xl font-serif-editorial font-semibold text-[#3D2B24]">
            Solicitudes Pendientes de Aprobación
          </h2>
          <p className="text-xs sm:text-sm text-[#6B5146] max-w-2xl">
            Revisá cada solicitud, definí si corresponde sesión estándar de{' '}
            <strong>40 min</strong> o extendida de <strong>60 min</strong> y confirmá el turno fijo anual sin riesgo de superposición.
          </p>
        </div>

        {/* Filtros por Etapa 1 / Etapa 2 */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={cn(
              'px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border',
              stageFilter === 'all'
                ? 'bg-[#3D2B24] text-white border-[#3D2B24]'
                : 'bg-[#F9F6F1] text-[#6B5146] border-[#E5DCD0] hover:bg-[#F2ECE1]'
            )}
          >
            Todas ({counts.total})
          </button>
          <button
            type="button"
            onClick={() => setStageFilter('actual')}
            className={cn(
              'px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border flex items-center gap-1.5',
              stageFilter === 'actual'
                ? 'bg-[#C97A73] text-white border-[#C97A73]'
                : 'bg-[#F5E4E2]/60 text-[#A95B54] border-[#C97A73]/30 hover:bg-[#F5E4E2]'
            )}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Etapa 1 · Pacientes Actuales ({counts.actuales})
          </button>
          <button
            type="button"
            onClick={() => setStageFilter('nuevo')}
            className={cn(
              'px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border flex items-center gap-1.5',
              stageFilter === 'nuevo'
                ? 'bg-[#6B5146] text-white border-[#6B5146]'
                : 'bg-[#F9F6F1] text-[#6B5146] border-[#E5DCD0] hover:bg-[#F2ECE1]'
            )}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Etapa 2 · Nuevos Pacientes ({counts.nuevos})
          </button>
        </div>
      </div>

      {/* Banner de turnos recién aprobados con botón WhatsApp 1-click */}
      {recentlyApproved.length > 0 && (
        <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Turnos recién confirmados · Enviar aviso por WhatsApp (1 clic)
            </span>
            <button
              type="button"
              onClick={() => setRecentlyApproved([])}
              className="text-xs text-emerald-700 hover:underline"
            >
              Ocultar
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {recentlyApproved.map((apt) => (
              <div
                key={apt.id}
                className="flex items-center justify-between gap-3 bg-white rounded-xl p-3 border border-emerald-200 shadow-2xs"
              >
                <div>
                  <div className="text-sm font-semibold text-[#3D2B24]">
                    {apt.patientName}{' '}
                    <span className="text-xs font-normal text-[#6B5146]">
                      ({DAY_LABELS[apt.dayOfWeek]} {apt.startTime}–{apt.endTime} · {apt.durationMinutes}m)
                    </span>
                  </div>
                  <div className="text-xs text-[#6B5146]">
                    Adulto: {apt.adultName} · {apt.adultWhatsapp}
                  </div>
                </div>
                <a
                  href={buildWhatsAppConfirmationUrl(apt, config)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shrink-0 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Confirmar por WhatsApp
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Listado de Solicitudes Pendientes */}
      {pendingList.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#F2ECE1] text-[#C97A73] flex items-center justify-center mx-auto">
            <HeartHandshake className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-serif-editorial font-semibold text-[#3D2B24]">
            No hay solicitudes pendientes en esta vista
          </h3>
          <p className="text-sm text-[#6B5146] max-w-md mx-auto">
            Todas las solicitudes de las familias fueron procesadas. Cuando una familia envíe una nueva solicitud desde el portal público, aparecerá aquí al instante.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {pendingList.map((req) => {
            const { durationMinutes, startTime } = getOverride(req);
            const computedEnd = addMinutesToTime(startTime, durationMinutes);
            const age = calculateAge(req.patientBirthDate);

            // Validar disponibilidad real con la duración e inicio elegidos por Paulina
            const availability = validateIntervalAvailability({
              dayOfWeek: req.dayOfWeek,
              startTime,
              durationMinutes,
              appointments,
              blockedSlots,
              config,
              excludeAppointmentId: req.id,
            });

            // Detectar si hay OTRA solicitud pendiente compitiendo por el mismo rango
            const competingPending = appointments.filter(
              (other) =>
                other.id !== req.id &&
                other.status === 'pendiente' &&
                other.dayOfWeek === req.dayOfWeek &&
                intervalsOverlap(startTime, computedEnd, other.startTime, other.endTime)
            );

            return (
              <div
                key={req.id}
                className={cn(
                  'rounded-3xl bg-[#FFFDFB] border p-5 sm:p-6 shadow-xs transition-all',
                  req.patientType === 'actual'
                    ? 'border-[#C97A73]/50 ring-1 ring-[#C97A73]/15'
                    : 'border-[#E5DCD0]'
                )}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                  {/* Columna Izquierda: Información del Paciente y Familia */}
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {req.patientType === 'actual' ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F5E4E2] text-[#A95B54]">
                          <UserCheck className="w-3.5 h-3.5" />
                          Etapa 1 · Paciente Actual (Prioridad Continuidad)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F2ECE1] text-[#6B5146]">
                          <UserPlus className="w-3.5 h-3.5" />
                          Etapa 2 · Paciente Nuevo (Primera vez)
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#F9F6F1] text-[#3D2B24] border border-[#E5DCD0]">
                        {req.modality === 'presencial' ? (
                          <>
                            <MapPin className="w-3 h-3 text-[#C97A73]" /> Presencial
                          </>
                        ) : (
                          <>
                            <Video className="w-3 h-3 text-[#C97A73]" /> Virtual
                          </>
                        )}
                      </span>

                      {req.keepHabitualSchedule && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                          Solicita conservar horario habitual
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-xl font-serif-editorial font-semibold text-[#3D2B24]">
                        {req.patientName}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#6B5146] mt-0.5">
                        Nac.: <strong>{formatDateAR(req.patientBirthDate)}</strong> ({age.label})
                        {req.schoolGrade ? ` · Escolaridad: ${req.schoolGrade}` : ''}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F9F6F1] border border-[#E5DCD0] text-xs text-[#6B5146]">
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-[#947B70] block">
                          Adulto Responsable
                        </span>
                        <strong className="text-[#3D2B24] text-sm">
                          {req.adultName}
                        </strong>{' '}
                        ({req.adultRelationship})
                        <div className="mt-0.5 font-mono-time text-[#3D2B24]">
                          📱 {req.adultWhatsapp}
                          {req.adultEmail ? ` · ✉️ ${req.adultEmail}` : ''}
                        </div>
                      </div>

                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-[#947B70] block">
                          Observación / Motivo General
                        </span>
                        <p className="text-[#3D2B24] mt-0.5">
                          {req.consultationReason ||
                            req.previousScheduleNote ||
                            'Sin observaciones adicionales.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Columna Derecha: Selector de Duración (40 / 60 / Custom), Detector de Colisión y Acciones */}
                  <div className="w-full lg:w-96 rounded-2xl bg-[#F9F6F1] border border-[#E5DCD0] p-4 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#3D2B24] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#C97A73]" />
                        Día solicitado: {DAY_LABELS[req.dayOfWeek]}
                      </span>
                      <span className="font-mono-time text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#3D2B24] text-white">
                        {startTime} – {computedEnd} ({durationMinutes}m)
                      </span>
                    </div>

                    {/* Ajuste fino de Inicio y Duración antes de aprobar */}
                    <div className="space-y-2 pt-1 border-t border-[#E5DCD0]">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-medium text-[#6B5146]">
                          Hora de inicio:
                        </label>
                        <input
                          type="time"
                          step={300}
                          value={startTime}
                          onChange={(e) =>
                            updateOverride(req, { startTime: e.target.value })
                          }
                          className="rounded-lg border border-[#E5DCD0] bg-white px-2.5 py-1 text-xs font-mono-time font-semibold text-[#3D2B24]"
                        />
                      </div>

                      <div>
                        <span className="block text-[11px] font-medium text-[#6B5146] mb-1">
                          Definir duración de sesión antes de confirmar:
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateOverride(req, { durationMinutes: 40 })}
                            className={cn(
                              'py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all',
                              durationMinutes === 40
                                ? 'bg-[#C97A73] text-white border-[#C97A73]'
                                : 'bg-white text-[#6B5146] border-[#E5DCD0] hover:bg-[#F2ECE1]'
                            )}
                          >
                            40 min
                          </button>
                          <button
                            type="button"
                            onClick={() => updateOverride(req, { durationMinutes: 60 })}
                            className={cn(
                              'py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all',
                              durationMinutes === 60
                                ? 'bg-[#C97A73] text-white border-[#C97A73]'
                                : 'bg-white text-[#6B5146] border-[#E5DCD0] hover:bg-[#F2ECE1]'
                            )}
                          >
                            60 min (Esp.)
                          </button>
                          <div className="flex items-center bg-white border border-[#E5DCD0] rounded-lg px-1.5">
                            <input
                              type="number"
                              min={20}
                              max={180}
                              step={5}
                              value={durationMinutes}
                              onChange={(e) =>
                                updateOverride(req, {
                                  durationMinutes: Math.max(15, Number(e.target.value) || 40),
                                })
                              }
                              className="w-full text-center font-mono-time text-xs font-semibold text-[#3D2B24] focus:outline-none"
                              title="Duración personalizada en minutos"
                            />
                            <span className="text-[10px] text-[#947B70] pr-1">m</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Estado de Colisión en Vivo */}
                    {!availability.valid ? (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold">Colisión de horario detectada</div>
                          <div className="text-[11px] mt-0.5">{availability.reason}</div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          Bloque <strong>{startTime}–{computedEnd}</strong> disponible. Próximo turno libre desde las{' '}
                          <strong className="font-mono-time">{computedEnd}</strong>.
                        </span>
                      </div>
                    )}

                    {/* Aviso si compite con otra solicitud pendiente */}
                    {competingPending.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                        <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <strong>Atención:</strong> Compite con {competingPending.length} solicitud(es) pendiente(s) en este bloque (
                          {competingPending.map((c) => c.patientName).join(', ')}).
                        </div>
                      </div>
                    )}

                    {/* Botonera de Decisión */}
                    <div className="flex flex-col gap-2 pt-1">
                      <button
                        type="button"
                        disabled={!availability.valid}
                        onClick={() => handleApprove(req)}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#C97A73] hover:bg-[#A95B54] disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirmar Turno Fijo ({startTime}–{computedEnd})
                      </button>

                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleReject(req, true)}
                          className="py-2 px-2 rounded-xl bg-[#FFFDFB] hover:bg-[#F2ECE1] text-[#3D2B24] border border-[#E5DCD0] text-[11px] font-medium flex items-center justify-center gap-1 transition-colors"
                          title="Mover a la Lista de Espera"
                        >
                          <ListPlus className="w-3.5 h-3.5 text-[#C97A73]" />
                          A Espera
                        </button>

                        {onEditAppointment && (
                          <button
                            type="button"
                            onClick={() => onEditAppointment(req)}
                            className="py-2 px-2 rounded-xl bg-[#FFFDFB] hover:bg-[#F2ECE1] text-[#3D2B24] border border-[#E5DCD0] text-[11px] font-medium flex items-center justify-center gap-1 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#6B5146]" />
                            Reprogramar
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleReject(req, false)}
                          className="py-2 px-2 rounded-xl bg-[#FFFDFB] hover:bg-rose-50 text-rose-700 border border-[#E5DCD0] text-[11px] font-medium flex items-center justify-center gap-1 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Rechazar
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
