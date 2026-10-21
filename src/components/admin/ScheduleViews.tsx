import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Plus,
  Lock,
  Unlock,
  MessageCircle,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  MapPin,
  Video,
  RotateCcw,
  FileText,
  ChevronLeft,
  ChevronRight,
  Ban,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAgenda } from '@/context/AgendaContext';
import {
  ALL_DAYS,
  DAY_LABELS,
  type Appointment,
  type ComputedTimeSlot,
  type DayOfWeek,
} from '@/types/agenda';
import {
  addMinutesToTime,
  computeDayTimeline,
  getMonthlyOccurrences2027,
} from '@/lib/intervalEngine';
import {
  buildWhatsAppConfirmationUrl,
  buildWhatsAppReminderUrl,
} from '@/lib/whatsappAndExport';
import { calculateAge, cn, formatDateAR } from '@/lib/utils';

export interface ScheduleViewsProps {
  onOpenNewAppointment: (params?: {
    dayOfWeek?: DayOfWeek;
    startTime?: string;
    durationMinutes?: number;
  }) => void;
  onEditAppointment: (appointment: Appointment) => void;
  onGoToPending?: () => void;
}

const MONTHS_2027 = [
  'Enero 2027',
  'Febrero 2027',
  'Marzo 2027',
  'Abril 2027',
  'Mayo 2027',
  'Junio 2027',
  'Julio 2027',
  'Agosto 2027',
  'Septiembre 2027',
  'Octubre 2027',
  'Noviembre 2027',
  'Diciembre 2027',
];

export const ScheduleViews: React.FC<ScheduleViewsProps> = ({
  onOpenNewAppointment,
  onEditAppointment,
  onGoToPending,
}) => {
  const {
    config,
    appointments,
    blockedSlots,
    approveAppointment,
    cancelAppointment,
    updatePaymentAndNotes,
    addBlockedSlot,
    removeBlockedSlot,
  } = useAgenda();

  const [viewMode, setViewMode] = useState<'semanal' | 'diaria' | 'mensual'>('semanal');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(
    config.activeDays[0] || 'lunes'
  );
  // Marzo 2027 (índice 2) por defecto, inicio del ciclo lectivo
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(2);

  // Estado para edición rápida de notas en Vista Diaria
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');

  // Modal de Cancelación con decisión de liberar o retener el horario (Sección 9)
  const [cancellingAppointment, setCancellingAppointment] =
    useState<Appointment | null>(null);

  // Modal de Bloqueo de Horario
  const [isBlockModalOpen, setIsBlockModalOpen] = useState<boolean>(false);
  const [blockDay, setBlockDay] = useState<DayOfWeek>('lunes');
  const [blockStartTime, setBlockStartTime] = useState<string>('18:40');
  const [blockDuration, setBlockDuration] = useState<number>(40);
  const [blockReason, setBlockReason] = useState<string>(
    'Reunión escolar / Supervisión clínica'
  );

  // Días visibles en la Vista Semanal Fija
  const visibleDays = useMemo(() => {
    return config.activeDays.length > 0
      ? config.activeDays
      : (['lunes', 'miercoles', 'viernes'] as DayOfWeek[]);
  }, [config.activeDays]);

  // Timelines por día para la Vista Semanal
  const weeklyTimelines = useMemo(() => {
    const map: Record<string, ComputedTimeSlot[]> = {};
    for (const day of visibleDays) {
      map[day] = computeDayTimeline(day, config, appointments, blockedSlots);
    }
    return map;
  }, [visibleDays, config, appointments, blockedSlots]);

  // Timeline del día activo para la Vista Diaria
  const dailyTimeline = useMemo(() => {
    return computeDayTimeline(selectedDay, config, appointments, blockedSlots);
  }, [selectedDay, config, appointments, blockedSlots]);

  // Ocurrencias del mes 2027 para la Vista Mensual
  const monthlyData = useMemo(() => {
    return getMonthlyOccurrences2027(
      2027,
      selectedMonthIdx,
      config,
      appointments,
      blockedSlots
    );
  }, [selectedMonthIdx, config, appointments, blockedSlots]);

  // Offset de día de semana para el 1° del mes (Lunes = 0 ... Domingo = 6)
  const firstDayOffsetMondayFirst = useMemo(() => {
    const jsDay = new Date(2027, selectedMonthIdx, 1).getDay(); // 0 Dom .. 6 Sab
    return jsDay === 0 ? 6 : jsDay - 1;
  }, [selectedMonthIdx]);

  const openBlockModalAt = (
    day?: DayOfWeek,
    startTime?: string,
    duration?: number
  ) => {
    setBlockDay(day || selectedDay || 'lunes');
    setBlockStartTime(startTime || '18:40');
    setBlockDuration(duration || config.defaultDurationMinutes || 40);
    setBlockReason('Coordinación escolar / Bloqueo personal');
    setIsBlockModalOpen(true);
  };

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addBlockedSlot({
      dayOfWeek: blockDay,
      startTime: blockStartTime,
      durationMinutes: blockDuration,
      reason: blockReason.trim() || 'Horario bloqueado',
      isRecurring: true,
    });

    if (!res.success) {
      toast.error(res.error || 'No se pudo bloquear ese horario.');
      return;
    }

    toast.success(
      `Horario bloqueado en ${DAY_LABELS[blockDay]} (${blockStartTime}–${addMinutesToTime(
        blockStartTime,
        blockDuration
      )}).`
    );
    setIsBlockModalOpen(false);
  };

  const handleConfirmCancellation = (releaseSlot: boolean) => {
    if (!cancellingAppointment) return;
    cancelAppointment(cancellingAppointment.id, releaseSlot, !releaseSlot);

    if (releaseSlot) {
      toast.success(
        `Turno de ${cancellingAppointment.patientName} dado de baja. El horario ${cancellingAppointment.startTime}–${cancellingAppointment.endTime} quedó disponible.`
      );
    } else {
      toast.info(
        `Ausencia registrada para ${cancellingAppointment.patientName}. Se sumó 1 sesión a recuperar y se conserva su horario fijo anual.`
      );
    }
    setCancellingAppointment(null);
  };

  const handleQuickApprove = (req: Appointment, customDuration?: number) => {
    const res = approveAppointment(req.id, {
      durationMinutes: customDuration || req.durationMinutes,
    });
    if (!res.success) {
      toast.error(res.error || 'No se pudo aprobar la solicitud.');
      return;
    }
    toast.success(`Turno confirmado para ${req.patientName}.`);
  };

  return (
    <div className="space-y-6">
      {/* Barra Superior de Selector de Vista (Semanal / Diaria / Mensual 2027) y Acciones Rápidas */}
      <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('semanal')}
            className={cn(
              'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2',
              viewMode === 'semanal'
                ? 'bg-[#3D2B24] text-white shadow-xs'
                : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1] border border-[#E5DCD0]'
            )}
          >
            <CalendarIcon className="w-4 h-4 text-[#C97A73]" />
            Vista Semanal Fija 2027
          </button>

          <button
            type="button"
            onClick={() => setViewMode('diaria')}
            className={cn(
              'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2',
              viewMode === 'diaria'
                ? 'bg-[#3D2B24] text-white shadow-xs'
                : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1] border border-[#E5DCD0]'
            )}
          >
            <Clock className="w-4 h-4 text-[#C97A73]" />
            Vista Diaria y Recuperaciones
          </button>

          <button
            type="button"
            onClick={() => setViewMode('mensual')}
            className={cn(
              'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2',
              viewMode === 'mensual'
                ? 'bg-[#3D2B24] text-white shadow-xs'
                : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1] border border-[#E5DCD0]'
            )}
          >
            <Sparkles className="w-4 h-4 text-[#C97A73]" />
            Calendario Mensual 2027
          </button>
        </div>

        {/* Acciones de Agenda */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openBlockModalAt()}
            className="px-3.5 py-2.5 rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] hover:bg-[#F2ECE1] text-[#3D2B24] text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Lock className="w-3.5 h-3.5 text-[#6B5146]" />
            Bloquear Horario
          </button>

          <button
            type="button"
            onClick={() => onOpenNewAppointment()}
            className="px-4 py-2.5 rounded-xl bg-[#C97A73] hover:bg-[#A95B54] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nuevo Turno Manual (40 / 60 min)
          </button>
        </div>
      </div>

      {/* Referencia cromática y de duraciones */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-[#6B5146]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-600/80" />
            Confirmado (40 min estándar)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#C97A73]" />
            Confirmado 60 min (Sesión extendida)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-amber-500" />
            Solicitud pendiente
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#FFFDFB] border border-[#C97A73]" />
            Disponible
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#947B70]" />
            Bloqueado
          </span>
        </div>
        <div className="font-mono-time text-[11px]">
          Jornada base: {config.dayStartTime} a {config.dayEndTime} hs · Vigencia:{' '}
          {formatDateAR(config.periodStartDate)} – {formatDateAR(config.periodEndDate)}
        </div>
      </div>

      {/* =====================================================================
          1. VISTA SEMANAL FIJA 2027 (L-M-V 14:00 A 20:00 · BLOQUES PROPORCIONALES)
      ===================================================================== */}
      {viewMode === 'semanal' && (
        <div
          className={cn(
            'grid grid-cols-1 gap-5',
            visibleDays.length === 3
              ? 'lg:grid-cols-3'
              : visibleDays.length >= 4
                ? 'lg:grid-cols-4'
                : 'lg:grid-cols-2'
          )}
        >
          {visibleDays.map((day) => {
            const slots = weeklyTimelines[day] || [];
            const confirmedCount = slots.filter((s) => s.state === 'confirmado').length;
            const freeCount = slots.filter((s) => s.state === 'disponible').length;

            return (
              <div
                key={day}
                className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] shadow-xs overflow-hidden flex flex-col"
              >
                {/* Cabecera de Columna del Día */}
                <div className="p-4 bg-[#F9F6F1] border-b border-[#E5DCD0] flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-serif-editorial font-semibold text-[#3D2B24]">
                      {DAY_LABELS[day]}
                    </h3>
                    <p className="text-xs text-[#6B5146] font-mono-time">
                      {config.dayStartTime} – {config.dayEndTime} hs
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                      {confirmedCount} fijos
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#F2ECE1] text-[#6B5146] font-medium">
                      {freeCount} libres
                    </span>
                  </div>
                </div>

                {/* Tira de Bloques Proporcionales del Día */}
                <div className="p-3.5 space-y-2.5 flex-1">
                  {slots.map((slot) => {
                    const isExtended = slot.durationMinutes >= 60;
                    const apt = slot.confirmedAppointment;

                    // Caso A: Turno Confirmado (o retenido)
                    if (slot.state === 'confirmado' && apt) {
                      const age = calculateAge(apt.patientBirthDate);
                      const isRetainedCancel =
                        apt.status === 'cancelado' && !apt.releaseSlotOnCancel;

                      return (
                        <div
                          key={slot.id}
                          style={{
                            minHeight: isExtended ? '132px' : '96px',
                          }}
                          className={cn(
                            'rounded-2xl p-3.5 border transition-all flex flex-col justify-between',
                            isRetainedCancel
                              ? 'bg-amber-50/70 border-amber-300'
                              : isExtended
                                ? 'bg-[#F5E4E2]/75 border-[#C97A73]'
                                : 'bg-emerald-50/70 border-emerald-300/80'
                          )}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-time text-xs font-bold text-[#3D2B24]">
                                {slot.startTime} – {slot.endTime}
                              </span>
                              <div className="flex items-center gap-1">
                                <span
                                  className={cn(
                                    'text-[10px] font-semibold px-2 py-0.5 rounded-full',
                                    isExtended
                                      ? 'bg-[#C97A73] text-white'
                                      : 'bg-emerald-700 text-white'
                                  )}
                                >
                                  {slot.durationMinutes} min
                                  {isExtended ? ' · Extendida' : ''}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-baseline justify-between gap-2 pt-0.5">
                              <h4 className="text-sm font-semibold text-[#3D2B24]">
                                {apt.patientName}
                              </h4>
                              <span className="text-[11px] text-[#6B5146]">
                                {age.label}
                              </span>
                            </div>

                            <div className="text-[11px] text-[#6B5146] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span>
                                Adulto: <strong>{apt.adultName}</strong> ({apt.adultRelationship})
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5">
                                {apt.modality === 'presencial' ? (
                                  <>
                                    <MapPin className="w-3 h-3 text-[#C97A73]" /> Presencial
                                  </>
                                ) : (
                                  <>
                                    <Video className="w-3 h-3 text-[#C97A73]" /> Virtual
                                  </>
                                )}
                              </span>
                            </div>

                            {isRetainedCancel && (
                              <div className="text-[11px] font-medium text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md inline-block mt-1">
                                Ausencia registrada · Conserva su horario fijo
                              </div>
                            )}

                            {apt.pendingMakeups > 0 && (
                              <div className="text-[11px] font-medium text-[#A95B54] flex items-center gap-1 mt-0.5">
                                <RotateCcw className="w-3 h-3" />
                                {apt.pendingMakeups} sesión(es) pendiente(s) de recuperar
                              </div>
                            )}
                          </div>

                          {/* Acciones rápidas en la tarjeta */}
                          <div className="flex items-center justify-between gap-1.5 pt-2.5 mt-2 border-t border-[#3D2B24]/10">
                            <div className="flex items-center gap-1">
                              <a
                                href={buildWhatsAppReminderUrl(apt, config)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-1 rounded-lg bg-white/90 hover:bg-white text-emerald-800 border border-emerald-200 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                                title="Enviar recordatorio o mensaje por WhatsApp"
                              >
                                <MessageCircle className="w-3 h-3" />
                                WhatsApp
                              </a>
                              <button
                                type="button"
                                onClick={() => onEditAppointment(apt)}
                                className="px-2 py-1 rounded-lg bg-white/90 hover:bg-white text-[#3D2B24] border border-[#E5DCD0] text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                                title="Editar horario, duración o datos"
                              >
                                <Edit3 className="w-3 h-3" />
                                Editar
                              </button>
                            </div>

                            {isRetainedCancel ? (
                              <button
                                type="button"
                                onClick={() => {
                                  approveAppointment(apt.id);
                                  toast.success(`Turno de ${apt.patientName} reactivado.`);
                                }}
                                className="px-2 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-medium"
                              >
                                Reactivar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setCancellingAppointment(apt)}
                                className="p-1 rounded-lg text-rose-700 hover:bg-rose-100/70 transition-colors"
                                title="Cancelar o registrar ausencia (con opción de liberar o conservar el horario)"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }

                    // Caso B: Solicitud(es) Pendiente(s) en este bloque
                    if (slot.state === 'pendiente' && slot.pendingRequests.length > 0) {
                      return (
                        <div
                          key={slot.id}
                          style={{
                            minHeight: isExtended ? '124px' : '92px',
                          }}
                          className="rounded-2xl p-3.5 border border-amber-300 bg-amber-50/85 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono-time text-xs font-bold text-amber-950">
                              {slot.startTime} – {slot.endTime} ({slot.durationMinutes}m)
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500 text-white">
                              {slot.pendingRequests.length} Pendiente(s)
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {slot.pendingRequests.map((req) => (
                              <div
                                key={req.id}
                                className="p-2 rounded-xl bg-white border border-amber-200 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[#3D2B24] truncate">
                                    {req.patientName}{' '}
                                    <span className="text-[10px] font-normal text-[#6B5146]">
                                      ({req.patientType === 'actual' ? 'Actual' : 'Nuevo'} ·{' '}
                                      {req.durationMinutes}m)
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-[#6B5146] truncate">
                                    Adulto: {req.adultName}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleQuickApprove(req, 40)}
                                    className="px-2 py-1 rounded-lg bg-[#C97A73] hover:bg-[#A95B54] text-white text-[10px] font-semibold"
                                    title="Confirmar con 40 min"
                                  >
                                    Aprobar
                                  </button>
                                  {onGoToPending && (
                                    <button
                                      type="button"
                                      onClick={onGoToPending}
                                      className="px-1.5 py-1 rounded-lg bg-[#F2ECE1] text-[#3D2B24] text-[10px]"
                                    >
                                      Ver
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    // Caso C: Horario Bloqueado
                    if (slot.state === 'bloqueado' && slot.block) {
                      return (
                        <div
                          key={slot.id}
                          className="rounded-2xl p-3 border border-[#E5DCD0] bg-[#F2ECE1]/90 flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-[#6B5146]" />
                              <span className="font-mono-time text-xs font-semibold text-[#3D2B24]">
                                {slot.startTime} – {slot.endTime} ({slot.durationMinutes}m)
                              </span>
                            </div>
                            <p className="text-xs text-[#6B5146] mt-0.5">
                              {slot.block.reason}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              removeBlockedSlot(slot.block!.id);
                              toast.success('Bloqueo eliminado. El horario volvió a estar disponible.');
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#FFFDFB] text-[#3D2B24] border border-[#E5DCD0] text-[11px] font-medium inline-flex items-center gap-1 shrink-0"
                          >
                            <Unlock className="w-3 h-3 text-[#C97A73]" />
                            Liberar
                          </button>
                        </div>
                      );
                    }

                    // Caso D: Intervalo Disponible
                    return (
                      <div
                        key={slot.id}
                        style={{
                          minHeight: isExtended ? '84px' : '64px',
                        }}
                        className={cn(
                          'rounded-2xl p-3 border border-dashed transition-all flex items-center justify-between gap-2 group',
                          slot.isCustomPreset
                            ? 'border-[#C97A73] bg-[#F5E4E2]/30 hover:bg-[#F5E4E2]/55'
                            : 'border-[#D5C7B8] bg-[#F9F6F1]/60 hover:bg-[#F2ECE1]/70'
                        )}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-time text-xs font-semibold text-[#3D2B24]">
                              {slot.startTime} – {slot.endTime}
                            </span>
                            <span
                              className={cn(
                                'text-[10px] px-2 py-0.5 rounded-full font-medium',
                                slot.isCustomPreset
                                  ? 'bg-[#F5E4E2] text-[#A95B54]'
                                  : 'bg-[#F2ECE1] text-[#6B5146]'
                              )}
                            >
                              {slot.durationMinutes} min disponible
                            </span>
                          </div>
                          {slot.presetLabel && (
                            <div className="text-[11px] text-[#A95B54] mt-0.5">
                              {slot.presetLabel}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenNewAppointment({
                                dayOfWeek: day,
                                startTime: slot.startTime,
                                durationMinutes: slot.durationMinutes,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-[#FFFDFB] hover:bg-[#C97A73] hover:text-white text-[#3D2B24] border border-[#E5DCD0] text-xs font-medium inline-flex items-center gap-1 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Agendar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openBlockModalAt(
                                day,
                                slot.startTime,
                                slot.durationMinutes
                              )
                            }
                            className="p-1.5 rounded-xl text-[#947B70] hover:text-[#3D2B24] hover:bg-white transition-colors"
                            title="Bloquear este intervalo"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          2. VISTA DIARIA (CRONOGRAMA DETALLADO + RECUPERACIONES Y NOTAS RÁPIDAS)
      ===================================================================== */}
      {viewMode === 'diaria' && (
        <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5DCD0]">
            <div>
              <h3 className="text-xl font-serif-editorial font-semibold text-[#3D2B24]">
                Cronograma Diario · {DAY_LABELS[selectedDay]}
              </h3>
              <p className="text-xs text-[#6B5146]">
                Secuencia exacta de sesiones consecutivas (40 y 60 min), control de recuperaciones y notas de sesión.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {ALL_DAYS.filter(
                (d) =>
                  config.activeDays.includes(d) ||
                  appointments.some((a) => a.dayOfWeek === d)
              ).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDay(d)}
                  className={cn(
                    'px-3.5 py-2 rounded-xl text-xs font-semibold transition-all',
                    selectedDay === d
                      ? 'bg-[#C97A73] text-white'
                      : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1] border border-[#E5DCD0]'
                  )}
                >
                  {DAY_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {dailyTimeline.map((slot) => {
              const apt = slot.confirmedAppointment;
              if (slot.state === 'confirmado' && apt) {
                const age = calculateAge(apt.patientBirthDate);
                const isEditingThisNote = editingNoteId === apt.id;

                return (
                  <div
                    key={slot.id}
                    className="rounded-2xl bg-[#F9F6F1] border border-[#E5DCD0] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      <div className="px-3 py-2.5 rounded-2xl bg-[#3D2B24] text-white text-center min-w-[110px]">
                        <div className="font-mono-time text-xs font-bold">
                          {slot.startTime} – {slot.endTime}
                        </div>
                        <div className="text-[10px] text-[#F5E4E2] mt-0.5">
                          {slot.durationMinutes} minutos
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-serif-editorial font-semibold text-[#3D2B24]">
                            {apt.patientName}
                          </h4>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[#F2ECE1] text-[#6B5146]">
                            {age.label}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[#F5E4E2] text-[#A95B54] font-medium">
                            {apt.modality === 'presencial' ? 'Presencial' : 'Virtual'}
                          </span>
                        </div>

                        <p className="text-xs text-[#6B5146]">
                          Adulto: <strong>{apt.adultName}</strong> ({apt.adultRelationship}) · WhatsApp:{' '}
                          <span className="font-mono-time">{apt.adultWhatsapp}</span>
                          {apt.schoolGrade ? ` · ${apt.schoolGrade}` : ''}
                        </p>

                        {/* Nota privada rápida */}
                        {isEditingThisNote ? (
                          <div className="flex items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="Escribir nota interna..."
                              className="rounded-lg border border-[#C97A73] bg-white px-2.5 py-1 text-xs text-[#3D2B24] w-64"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                updatePaymentAndNotes(apt.id, {
                                  adminNotes: noteDraft.trim(),
                                });
                                setEditingNoteId(null);
                                toast.success('Nota interna guardada.');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#C97A73] text-white text-xs font-medium"
                            >
                              Guardar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="text-xs text-[#6B5146]"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 pt-0.5">
                            <span className="text-xs text-[#6B5146] italic">
                              <FileText className="w-3 h-3 inline mr-1 text-[#C97A73]" />
                              {apt.adminNotes || 'Sin notas internas.'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(apt.id);
                                setNoteDraft(apt.adminNotes || '');
                              }}
                              className="text-[11px] text-[#C97A73] hover:underline font-medium"
                            >
                              Editar nota
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Controles de Recuperaciones y Acciones en Vista Diaria */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-[#E5DCD0] text-xs">
                        <span className="text-[#6B5146]">
                          A recuperar:{' '}
                          <strong className="text-[#3D2B24]">{apt.pendingMakeups}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updatePaymentAndNotes(apt.id, {
                              cancellationsCount: apt.cancellationsCount + 1,
                              pendingMakeups: apt.pendingMakeups + 1,
                            })
                          }
                          className="px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold text-[11px]"
                          title="Sumar 1 ausencia con sesión pendiente de recuperación"
                        >
                          +1 Ausencia
                        </button>
                        {apt.pendingMakeups > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              updatePaymentAndNotes(apt.id, {
                                pendingMakeups: Math.max(0, apt.pendingMakeups - 1),
                              })
                            }
                            className="px-2 py-0.5 rounded-md bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-semibold text-[11px]"
                            title="Marcar 1 sesión como recuperada"
                          >
                            ✓ Recuperó
                          </button>
                        )}
                      </div>

                      <a
                        href={buildWhatsAppConfirmationUrl(apt, config)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>

                      <button
                        type="button"
                        onClick={() => onEditAppointment(apt)}
                        className="px-3 py-2 rounded-xl bg-white hover:bg-[#F2ECE1] text-[#3D2B24] border border-[#E5DCD0] text-xs font-medium inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Reprogramar
                      </button>

                      <button
                        type="button"
                        onClick={() => setCancellingAppointment(apt)}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-medium inline-flex items-center gap-1"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        Cancelar
                      </button>
                    </div>
                  </div>
                );
              }

              // Hueco libre o bloqueado en Vista Diaria
              return (
                <div
                  key={slot.id}
                  className="rounded-2xl bg-[#FFFDFB] border border-dashed border-[#E5DCD0] p-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono-time text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#F2ECE1] text-[#3D2B24]">
                      {slot.startTime} – {slot.endTime} ({slot.durationMinutes}m)
                    </span>
                    <span className="text-xs text-[#6B5146]">
                      {slot.state === 'bloqueado'
                        ? `Bloqueado: ${slot.block?.reason}`
                        : slot.state === 'pendiente'
                          ? `${slot.pendingRequests.length} solicitud(es) esperando revisión`
                          : 'Horario disponible para asignar'}
                    </span>
                  </div>

                  {slot.state === 'disponible' && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenNewAppointment({
                          dayOfWeek: selectedDay,
                          startTime: slot.startTime,
                          durationMinutes: slot.durationMinutes,
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-[#C97A73] text-white text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Asignar Turno Aquí
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          3. VISTA MENSUAL (CALENDARIO 2027 CON FERIADOS Y VIGENCIA)
      ===================================================================== */}
      {viewMode === 'mensual' && (
        <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-serif-editorial font-semibold text-[#3D2B24]">
                Calendario Anual 2027 · {MONTHS_2027[selectedMonthIdx]}
              </h3>
              <p className="text-xs text-[#6B5146]">
                Visualización de jornadas efectivas de consultorio, turnos fijos vigentes y feriados / vacaciones excluidos.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedMonthIdx((m) => Math.max(0, m - 1))}
                disabled={selectedMonthIdx === 0}
                className="p-2 rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] hover:bg-[#F2ECE1] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4 text-[#3D2B24]" />
              </button>

              <select
                value={selectedMonthIdx}
                onChange={(e) => setSelectedMonthIdx(Number(e.target.value))}
                className="rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#3D2B24]"
              >
                {MONTHS_2027.map((label, idx) => (
                  <option key={label} value={idx}>
                    {label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSelectedMonthIdx((m) => Math.min(11, m + 1))}
                disabled={selectedMonthIdx === 11}
                className="p-2 rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] hover:bg-[#F2ECE1] disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4 text-[#3D2B24]" />
              </button>
            </div>
          </div>

          {/* Cabecera Lunes a Domingo */}
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-[#6B5146] pb-1">
            <div>Lun</div>
            <div>Mar</div>
            <div>Mié</div>
            <div>Jue</div>
            <div>Vie</div>
            <div>Sáb</div>
            <div>Dom</div>
          </div>

          {/* Grilla del Mes */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {Array.from({ length: firstDayOffsetMondayFirst }).map((_, i) => (
              <div
                key={`empty-${i}`}
                className="hidden lg:block rounded-2xl bg-[#F9F6F1]/40 border border-transparent min-h-[110px]"
              />
            ))}

            {monthlyData.map((day) => {
              return (
                <div
                  key={day.dateStr}
                  className={cn(
                    'rounded-2xl p-2.5 border min-h-[115px] flex flex-col justify-between transition-all',
                    day.isExcluded
                      ? 'bg-[#F5E4E2]/60 border-[#C97A73]/50'
                      : day.isWorkingDay
                        ? 'bg-[#FFFDFB] border-[#E5DCD0] shadow-2xs'
                        : 'bg-[#F9F6F1]/60 border-[#E5DCD0]/50 opacity-65'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono-time text-xs font-bold text-[#3D2B24]">
                        {day.dayNumber}
                      </span>
                      {day.isExcluded && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#C97A73] text-white font-semibold">
                          Sin atención
                        </span>
                      )}
                      {!day.isExcluded && day.isWorkingDay && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-medium">
                          {day.confirmedAppointments.length} turnos
                        </span>
                      )}
                    </div>

                    {day.isExcluded && day.excludedInfo && (
                      <div className="mt-2 text-[11px] font-medium text-[#A95B54] leading-snug">
                        {day.excludedInfo.label}
                      </div>
                    )}

                    {day.isWorkingDay && (
                      <div className="mt-1.5 space-y-1">
                        {day.confirmedAppointments.slice(0, 4).map((apt) => (
                          <div
                            key={apt.id}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-[#F9F6F1] border border-[#E5DCD0] text-[#3D2B24] truncate font-medium"
                          >
                            <span className="font-mono-time font-semibold">
                              {apt.startTime}
                            </span>{' '}
                            {apt.patientName}
                            {apt.durationMinutes >= 60 ? ' (60m)' : ''}
                          </div>
                        ))}
                        {day.confirmedAppointments.length > 4 && (
                          <div className="text-[10px] text-[#6B5146] pl-1">
                            + {day.confirmedAppointments.length - 4} más...
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {!day.isWithinValidityPeriod && (
                    <span className="text-[10px] text-[#947B70] mt-2">
                      Fuera de período lectivo
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          4. MODAL DE CANCELACIÓN: ¿LIBERAR HORARIO O CONSERVAR ESPACIO FIJO?
      ===================================================================== */}
      {cancellingAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D2B24]/50 backdrop-blur-xs p-4 no-print">
          <div className="w-full max-w-lg rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-serif-editorial font-semibold text-[#3D2B24]">
                    Cancelar o Registrar Ausencia
                  </h3>
                  <p className="text-xs text-[#6B5146]">
                    {cancellingAppointment.patientName} ·{' '}
                    {DAY_LABELS[cancellingAppointment.dayOfWeek]}{' '}
                    {cancellingAppointment.startTime}–{cancellingAppointment.endTime}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCancellingAppointment(null)}
                className="text-xs text-[#6B5146] hover:text-[#3D2B24]"
              >
                Cerrar
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#6B5146] leading-relaxed">
              Elegí cómo deseás impactar este horario en la Agenda 2027 según si se trata de una inasistencia puntual o una baja definitiva del turno fijo:
            </p>

            <div className="space-y-3">
              {/* Opción 1: Conservar horario fijo */}
              <button
                type="button"
                onClick={() => handleConfirmCancellation(false)}
                className="w-full text-left p-4 rounded-2xl border border-[#C97A73] bg-[#F5E4E2]/40 hover:bg-[#F5E4E2]/80 transition-all space-y-1"
              >
                <div className="text-sm font-semibold text-[#3D2B24] flex items-center justify-between">
                  <span>1. Ausencia Puntual (Conservar su horario fijo anual)</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#C97A73] text-white">
                    Recomendado
                  </span>
                </div>
                <p className="text-xs text-[#6B5146]">
                  Registra la inasistencia y suma <strong>+1 sesión a recuperar</strong>, pero <strong>NO libera el horario</strong> en la vista pública para que otra familia no ocupe su turno anual.
                </p>
              </button>

              {/* Opción 2: Liberar horario definitivamente */}
              <button
                type="button"
                onClick={() => handleConfirmCancellation(true)}
                className="w-full text-left p-4 rounded-2xl border border-rose-200 bg-rose-50/50 hover:bg-rose-50 transition-all space-y-1"
              >
                <div className="text-sm font-semibold text-rose-900">
                  2. Baja Definitiva del Turno (Liberar el horario)
                </div>
                <p className="text-xs text-rose-800">
                  Cancela el turno fijo y <strong>libera inmediatamente el bloque {cancellingAppointment.startTime}–{cancellingAppointment.endTime}</strong> para nuevos pacientes o Lista de Espera.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          5. MODAL DE BLOQUEAR HORARIO PERSONAL / SUPERVISIÓN
      ===================================================================== */}
      {isBlockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D2B24]/50 backdrop-blur-xs p-4 no-print">
          <form
            onSubmit={handleCreateBlock}
            className="w-full max-w-md rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-serif-editorial font-semibold text-[#3D2B24] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#C97A73]" />
                Bloquear Horario en Agenda
              </h3>
              <button
                type="button"
                onClick={() => setIsBlockModalOpen(false)}
                className="text-xs text-[#6B5146]"
              >
                Cerrar
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6B5146] mb-1">
                  Día
                </label>
                <select
                  value={blockDay}
                  onChange={(e) => setBlockDay(e.target.value as DayOfWeek)}
                  className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-2 text-sm text-[#3D2B24]"
                >
                  {ALL_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {DAY_LABELS[d]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6B5146] mb-1">
                  Hora de inicio
                </label>
                <input
                  type="time"
                  step={300}
                  value={blockStartTime}
                  onChange={(e) => setBlockStartTime(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-2 text-sm font-mono-time text-[#3D2B24]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#6B5146] mb-1">
                Duración del bloqueo ({blockStartTime} a{' '}
                {addMinutesToTime(blockStartTime, blockDuration)})
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[40, 60, 80].map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => setBlockDuration(min)}
                    className={cn(
                      'py-2 rounded-xl text-xs font-semibold border',
                      blockDuration === min
                        ? 'bg-[#3D2B24] text-white border-[#3D2B24]'
                        : 'bg-[#F9F6F1] text-[#6B5146] border-[#E5DCD0]'
                    )}
                  >
                    {min} min
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#6B5146] mb-1">
                Motivo del bloqueo (Privado)
              </label>
              <input
                type="text"
                required
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Ej: Reunión con colegio / Descanso"
                className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-2 text-sm text-[#3D2B24]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsBlockModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E5DCD0] text-xs font-medium text-[#6B5146]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#3D2B24] hover:bg-[#6B5146] text-white text-xs font-semibold"
              >
                Confirmar Bloqueo
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
