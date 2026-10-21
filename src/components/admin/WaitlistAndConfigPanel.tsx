import React, { useState } from 'react';
import {
  ListChecks,
  Settings,
  Sparkles,
  MessageCircle,
  CalendarPlus,
  Trash2,
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Plus,
  Clock,
  CalendarOff,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAgenda } from '@/context/AgendaContext';
import {
  ALL_DAYS,
  DAY_LABELS,
  type BookingStage,
  type DayOfWeek,
  type ExcludedDate,
} from '@/types/agenda';
import { findCompatibleSlotsForWaitlist } from '@/lib/intervalEngine';
import {
  buildWhatsAppWaitlistOfferUrl,
  exportAgendaBackupJSON,
  exportAgendaToExcelCSV,
} from '@/lib/whatsappAndExport';
import { calculateAge, cn, formatDateAR, generateId } from '@/lib/utils';

export interface WaitlistAndConfigPanelProps {
  initialSubTab?: 'waitlist' | 'config';
}

export const WaitlistAndConfigPanel: React.FC<WaitlistAndConfigPanelProps> = ({
  initialSubTab = 'waitlist',
}) => {
  const {
    config,
    appointments,
    blockedSlots,
    waitlist,
    updateConfig,
    assignWaitlistToSlot,
    updateWaitlistStatus,
    removeWaitlistEntry,
    resetDemoData,
  } = useAgenda();

  const [subTab, setSubTab] = useState<'waitlist' | 'config'>(initialSubTab);

  // Estado para nuevo feriado / exclusión 2027
  const [newHolidayDate, setNewHolidayDate] = useState<string>('2027-05-25');
  const [newHolidayLabel, setNewHolidayLabel] = useState<string>('');
  const [newHolidayType, setNewHolidayType] =
    useState<ExcludedDate['type']>('feriado');

  // Estado para nuevo preset de 60 minutos
  const [presetDay, setPresetDay] = useState<DayOfWeek>('lunes');
  const [presetStartTime, setPresetStartTime] = useState<string>('15:20');
  const [presetDuration, setPresetDuration] = useState<number>(60);
  const [presetLabel, setPresetLabel] = useState<string>(
    'Sesión extendida (60 min)'
  );

  const handleToggleDay = (day: DayOfWeek) => {
    const exists = config.activeDays.includes(day);
    if (exists && config.activeDays.length <= 1) {
      toast.error('Debe haber al menos un día activo de atención.');
      return;
    }
    const nextDays = exists
      ? config.activeDays.filter((d) => d !== day)
      : [...config.activeDays, day];
    updateConfig({ activeDays: nextDays });
    toast.success('Días de atención actualizados.');
  };

  const handleStageChange = (stage: BookingStage) => {
    updateConfig({ bookingStage: stage });
    const stageNames: Record<BookingStage, string> = {
      stage_1_current: 'Etapa 1: Exclusivo Pacientes Actuales',
      stage_2_all: 'Etapa 2: Abierto a Pacientes Actuales y Nuevos',
      waitlist_only: 'Sólo Lista de Espera (Cupos cerrados)',
    };
    toast.success(`Etapa pública actualizada: ${stageNames[stage]}`);
  };

  const handleAssignFromWaitlist = (
    waitlistId: string,
    day: DayOfWeek,
    startTime: string,
    duration: number
  ) => {
    const res = assignWaitlistToSlot(waitlistId, day, startTime, duration);
    if (!res.success || !res.appointment) {
      toast.error(res.error || 'No se pudo asignar el turno.');
      return;
    }
    toast.success(
      `¡Turno fijo asignado a ${res.appointment.patientName} los ${DAY_LABELS[day]} de ${res.appointment.startTime} a ${res.appointment.endTime}!`
    );
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolidayDate || !newHolidayLabel.trim()) {
      toast.error('Completá la fecha y el motivo del feriado o receso.');
      return;
    }
    const item: ExcludedDate = {
      id: generateId('excl'),
      date: newHolidayDate,
      label: newHolidayLabel.trim(),
      type: newHolidayType,
    };
    updateConfig({
      excludedDates: [...config.excludedDates, item].sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
    });
    setNewHolidayLabel('');
    toast.success('Fecha sin atención agregada al calendario 2027.');
  };

  const handleRemoveHoliday = (id: string) => {
    updateConfig({
      excludedDates: config.excludedDates.filter((x) => x.id !== id),
    });
    toast.info('Fecha excluida eliminada.');
  };

  const handleAddPreset = (e: React.FormEvent) => {
    e.preventDefault();
    const newPreset = {
      id: generateId('preset'),
      dayOfWeek: presetDay,
      startTime: presetStartTime,
      durationMinutes: presetDuration,
      label: presetLabel.trim() || `Sesión especial (${presetDuration} min)`,
    };
    updateConfig({
      customSlotPresets: [...(config.customSlotPresets || []), newPreset],
    });
    toast.success(
      `Bloque especial de ${presetDuration} min configurado los ${DAY_LABELS[presetDay]} a las ${presetStartTime}.`
    );
  };

  const handleRemovePreset = (id: string) => {
    updateConfig({
      customSlotPresets: (config.customSlotPresets || []).filter(
        (p) => p.id !== id
      ),
    });
    toast.info('Bloque especial eliminado.');
  };

  return (
    <div className="space-y-6">
      {/* Selector Superior: Lista de Espera vs Configuración & Exportación */}
      <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('waitlist')}
            className={cn(
              'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all',
              subTab === 'waitlist'
                ? 'bg-[#3D2B24] text-white shadow-xs'
                : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1] border border-[#E5DCD0]'
            )}
          >
            <ListChecks className="w-4 h-4 text-[#C97A73]" />
            Lista de Espera Inteligente ({waitlist.length})
          </button>

          <button
            type="button"
            onClick={() => setSubTab('config')}
            className={cn(
              'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all',
              subTab === 'config'
                ? 'bg-[#3D2B24] text-white shadow-xs'
                : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1] border border-[#E5DCD0]'
            )}
          >
            <Settings className="w-4 h-4 text-[#C97A73]" />
            Configuración 2027, Etapas y Exportación
          </button>
        </div>

        {/* Botones rápidos de Exportación e Impresión */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              exportAgendaToExcelCSV(appointments, waitlist, config);
              toast.success('Archivo Excel (CSV UTF-8) descargado.');
            }}
            className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Exportar Excel / CSV
          </button>

          <button
            type="button"
            onClick={() => {
              exportAgendaBackupJSON({
                config,
                appointments,
                blockedSlots,
                waitlist,
              });
              toast.success('Respaldo completo JSON descargado.');
            }}
            className="px-3.5 py-2 rounded-xl bg-[#F9F6F1] hover:bg-[#F2ECE1] text-[#3D2B24] border border-[#E5DCD0] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#C97A73]" />
            Respaldo JSON
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-[#F9F6F1] hover:bg-[#F2ECE1] text-[#3D2B24] border border-[#E5DCD0] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-[#6B5146]" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      {/* =====================================================================
          SECCIÓN A: LISTA DE ESPERA INTELIGENTE CON CRUCE AUTOMÁTICO DE HUECOS
      ===================================================================== */}
      {subTab === 'waitlist' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 shadow-xs">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C97A73]">
              <Sparkles className="w-3.5 h-3.5" />
              Motor de Emparejamiento Automático
            </span>
            <h3 className="text-xl font-serif-editorial font-semibold text-[#3D2B24] mt-0.5">
              Familias en Lista de Espera y Vacantes Compatibles
            </h3>
            <p className="text-xs sm:text-sm text-[#6B5146] mt-1">
              El sistema cruza automáticamente los días preferidos de cada familia en espera con los intervalos libres reales de tu agenda para que puedas ofrecerles o asignarles un turno con un clic.
            </p>
          </div>

          {waitlist.length === 0 ? (
            <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-10 text-center text-sm text-[#6B5146]">
              No hay pacientes anotados en la Lista de Espera en este momento.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {waitlist.map((entry) => {
                const age = calculateAge(entry.patientBirthDate);
                const compatibleSlots = findCompatibleSlotsForWaitlist(
                  entry,
                  config,
                  appointments,
                  blockedSlots
                );

                return (
                  <div
                    key={entry.id}
                    className={cn(
                      'rounded-3xl bg-[#FFFDFB] border p-5 shadow-xs space-y-4',
                      entry.status === 'asignado'
                        ? 'border-emerald-200 bg-emerald-50/30 opacity-80'
                        : entry.priority === 'alta'
                          ? 'border-[#C97A73]/60'
                          : 'border-[#E5DCD0]'
                    )}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-lg font-serif-editorial font-semibold text-[#3D2B24]">
                            {entry.patientName}
                          </h4>
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F2ECE1] text-[#6B5146]">
                            {age.label} ({formatDateAR(entry.patientBirthDate)})
                          </span>
                          <span
                            className={cn(
                              'text-xs px-2.5 py-0.5 rounded-full font-semibold',
                              entry.priority === 'alta'
                                ? 'bg-[#F5E4E2] text-[#A95B54]'
                                : 'bg-[#F9F6F1] text-[#6B5146] border border-[#E5DCD0]'
                            )}
                          >
                            {entry.patientType === 'actual'
                              ? 'Prioridad Alta · Paciente Actual'
                              : 'Paciente Nuevo'}
                          </span>
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold uppercase">
                            {entry.status}
                          </span>
                        </div>

                        <p className="text-xs text-[#6B5146]">
                          Adulto: <strong>{entry.adultName}</strong> ({entry.adultRelationship}) · WhatsApp:{' '}
                          <span className="font-mono-time">{entry.adultWhatsapp}</span> · Modalidad:{' '}
                          <strong className="capitalize">{entry.modality}</strong>
                        </p>

                        <div className="text-xs text-[#3D2B24] bg-[#F9F6F1] px-3 py-2 rounded-xl border border-[#E5DCD0] inline-block">
                          <strong>Preferencia declarada:</strong>{' '}
                          {entry.preferredDays.map((d) => DAY_LABELS[d]).join(', ')} ·{' '}
                          {entry.preferredTimeRange} · Duración: {entry.requestedDuration} min
                          {entry.consultationReason
                            ? ` · Motivo: ${entry.consultationReason}`
                            : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={entry.status}
                          onChange={(e) =>
                            updateWaitlistStatus(
                              entry.id,
                              e.target.value as typeof entry.status
                            )
                          }
                          className="rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-1.5 text-xs font-semibold text-[#3D2B24]"
                        >
                          <option value="esperando">Esperando</option>
                          <option value="contactado">Contactado</option>
                          <option value="asignado">Asignado</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => {
                            removeWaitlistEntry(entry.id);
                            toast.info('Registro eliminado de la Lista de Espera.');
                          }}
                          className="p-2 rounded-xl text-rose-700 hover:bg-rose-50 border border-[#E5DCD0]"
                          title="Eliminar de la lista de espera"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Cruce inteligente de huecos disponibles compatibles */}
                    {entry.status !== 'asignado' && (
                      <div className="pt-3 border-t border-[#E5DCD0] space-y-2">
                        <span className="text-xs font-semibold text-[#3D2B24] flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Huecos libres compatibles en tus días solicitados (
                          {compatibleSlots.length}):
                        </span>

                        {compatibleSlots.length === 0 ? (
                          <p className="text-xs text-[#6B5146] italic">
                            No hay huecos libres en los días preferidos de esta familia por el momento.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {compatibleSlots.slice(0, 6).map((slot) => (
                              <div
                                key={slot.id}
                                className="p-3 rounded-2xl bg-[#F9F6F1] border border-[#E5DCD0] flex items-center justify-between gap-2"
                              >
                                <div>
                                  <div className="text-xs font-semibold text-[#3D2B24]">
                                    {DAY_LABELS[slot.dayOfWeek]}
                                  </div>
                                  <div className="font-mono-time text-xs text-[#6B5146]">
                                    {slot.startTime}–{slot.endTime} ({slot.durationMinutes}m)
                                  </div>
                                </div>

                                <div className="flex items-center gap-1">
                                  <a
                                    href={buildWhatsAppWaitlistOfferUrl(
                                      entry,
                                      slot,
                                      config
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() =>
                                      updateWaitlistStatus(entry.id, 'contactado')
                                    }
                                    className="px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                    title="Ofrecer este horario por WhatsApp"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    Ofrecer
                                  </a>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAssignFromWaitlist(
                                        entry.id,
                                        slot.dayOfWeek,
                                        slot.startTime,
                                        slot.durationMinutes
                                      )
                                    }
                                    className="px-2.5 py-1.5 rounded-xl bg-[#C97A73] hover:bg-[#A95B54] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                    title="Asignar directamente este turno fijo"
                                  >
                                    <CalendarPlus className="w-3 h-3" />
                                    Asignar
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          SECCIÓN B: CONFIGURACIÓN DE ETAPAS, HORARIOS, PRESETS Y FERIADOS 2027
      ===================================================================== */}
      {subTab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Control de Etapa de Reserva Pública (Sección 2 del documento) */}
          <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C97A73]">
              <ShieldCheck className="w-4 h-4" />
              Control de Prioridad y Acceso Público
            </div>
            <h3 className="text-lg font-serif-editorial font-semibold text-[#3D2B24]">
              Etapa Activa del Portal de Familias 2027
            </h3>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleStageChange('stage_1_current')}
                className={cn(
                  'w-full text-left p-4 rounded-2xl border transition-all',
                  config.bookingStage === 'stage_1_current'
                    ? 'border-[#C97A73] bg-[#F5E4E2]/60 ring-1 ring-[#C97A73]/30'
                    : 'border-[#E5DCD0] bg-[#F9F6F1]'
                )}
              >
                <div className="text-sm font-semibold text-[#3D2B24]">
                  Etapa 1 · Exclusiva para Pacientes Actuales
                </div>
                <p className="text-xs text-[#6B5146] mt-0.5">
                  Garantiza continuidad terapéutica. Los pacientes nuevos pueden anotarse en la Lista de Espera.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleStageChange('stage_2_all')}
                className={cn(
                  'w-full text-left p-4 rounded-2xl border transition-all',
                  config.bookingStage === 'stage_2_all'
                    ? 'border-[#C97A73] bg-[#F5E4E2]/60 ring-1 ring-[#C97A73]/30'
                    : 'border-[#E5DCD0] bg-[#F9F6F1]'
                )}
              >
                <div className="text-sm font-semibold text-[#3D2B24]">
                  Etapa 2 · Abierta a Pacientes Actuales y Nuevos
                </div>
                <p className="text-xs text-[#6B5146] mt-0.5">
                  Habilita los horarios libres restantes para admisiones y nuevos pacientes 2027.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleStageChange('waitlist_only')}
                className={cn(
                  'w-full text-left p-4 rounded-2xl border transition-all',
                  config.bookingStage === 'waitlist_only'
                    ? 'border-[#C97A73] bg-[#F5E4E2]/60 ring-1 ring-[#C97A73]/30'
                    : 'border-[#E5DCD0] bg-[#F9F6F1]'
                )}
              >
                <div className="text-sm font-semibold text-[#3D2B24]">
                  Agenda Completa · Sólo Lista de Espera
                </div>
                <p className="text-xs text-[#6B5146] mt-0.5">
                  Cierra la solicitud directa de turnos y recibe únicamente postulaciones en Lista de Espera.
                </p>
              </button>
            </div>
          </div>

          {/* 2. Días Activos, Franja Horaria y Duración Base */}
          <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C97A73]">
              <Clock className="w-4 h-4" />
              Parámetros Horarios del Consultorio
            </div>
            <h3 className="text-lg font-serif-editorial font-semibold text-[#3D2B24]">
              Días de Atención y Duración Predeterminada
            </h3>

            <div>
              <label className="block text-xs font-medium text-[#6B5146] mb-2">
                Días habilitados en la semana (Base: Lunes, Miércoles y Viernes)
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_DAYS.map((day) => {
                  const active = config.activeDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => handleToggleDay(day)}
                      className={cn(
                        'px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all',
                        active
                          ? 'bg-[#3D2B24] text-white border-[#3D2B24]'
                          : 'bg-[#F9F6F1] text-[#6B5146] border-[#E5DCD0]'
                      )}
                    >
                      {DAY_LABELS[day]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div>
                <label className="block text-xs font-medium text-[#6B5146] mb-1">
                  Inicio de jornada
                </label>
                <input
                  type="time"
                  value={config.dayStartTime}
                  onChange={(e) => updateConfig({ dayStartTime: e.target.value })}
                  className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-2 text-sm font-mono-time text-[#3D2B24]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6B5146] mb-1">
                  Fin de jornada
                </label>
                <input
                  type="time"
                  value={config.dayEndTime}
                  onChange={(e) => updateConfig({ dayEndTime: e.target.value })}
                  className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-2 text-sm font-mono-time text-[#3D2B24]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6B5146] mb-1">
                  Sesión estándar (min)
                </label>
                <input
                  type="number"
                  min={20}
                  max={120}
                  step={5}
                  value={config.defaultDurationMinutes}
                  onChange={(e) =>
                    updateConfig({
                      defaultDurationMinutes: Number(e.target.value) || 40,
                    })
                  }
                  className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-2 text-sm font-mono-time text-[#3D2B24]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-medium text-[#6B5146] mb-1">
                  Vigencia desde (Ciclo 2027)
                </label>
                <input
                  type="date"
                  value={config.periodStartDate}
                  onChange={(e) =>
                    updateConfig({ periodStartDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-2 text-sm text-[#3D2B24]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6B5146] mb-1">
                  Vigencia hasta (Ciclo 2027)
                </label>
                <input
                  type="date"
                  value={config.periodEndDate}
                  onChange={(e) =>
                    updateConfig({ periodEndDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-2 text-sm text-[#3D2B24]"
                />
              </div>
            </div>
          </div>

          {/* 3. Bloques Especiales Preconfigurados de 60 minutos */}
          <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-6 shadow-xs space-y-4">
            <h3 className="text-lg font-serif-editorial font-semibold text-[#3D2B24]">
              Bloques Preconfigurados de 60 min (Excepciones)
            </h3>
            <p className="text-xs text-[#6B5146]">
              Además de elegir 40 o 60 min al aprobar un turno, podés reservar franjas fijas de 60 minutos en el motor dinámico.
            </p>

            <form
              onSubmit={handleAddPreset}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-[#F9F6F1] p-3.5 rounded-2xl border border-[#E5DCD0]"
            >
              <select
                value={presetDay}
                onChange={(e) => setPresetDay(e.target.value as DayOfWeek)}
                className="rounded-xl border border-[#E5DCD0] bg-white px-2.5 py-2 text-xs text-[#3D2B24]"
              >
                {ALL_DAYS.map((d) => (
                  <option key={d} value={d}>
                    {DAY_LABELS[d]}
                  </option>
                ))}
              </select>

              <input
                type="time"
                step={300}
                value={presetStartTime}
                onChange={(e) => setPresetStartTime(e.target.value)}
                className="rounded-xl border border-[#E5DCD0] bg-white px-2.5 py-2 text-xs font-mono-time text-[#3D2B24]"
              />

              <input
                type="number"
                min={30}
                max={120}
                step={10}
                value={presetDuration}
                onChange={(e) => setPresetDuration(Number(e.target.value) || 60)}
                className="rounded-xl border border-[#E5DCD0] bg-white px-2.5 py-2 text-xs font-mono-time text-[#3D2B24]"
              />

              <button
                type="submit"
                className="rounded-xl bg-[#C97A73] hover:bg-[#A95B54] text-white text-xs font-semibold px-3 py-2 flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar
              </button>
            </form>

            <div className="space-y-2">
              {(config.customSlotPresets || []).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E5DCD0] text-xs"
                >
                  <div>
                    <strong className="text-[#3D2B24]">
                      {DAY_LABELS[p.dayOfWeek]} · {p.startTime} ({p.durationMinutes} min)
                    </strong>
                    {p.label && (
                      <span className="text-[#6B5146] ml-2">· {p.label}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePreset(p.id)}
                    className="text-rose-700 hover:underline text-[11px]"
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Feriados, Vacaciones y Fechas Excluidas 2027 */}
          <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-serif-editorial font-semibold text-[#3D2B24] flex items-center gap-2">
                <CalendarOff className="w-4 h-4 text-[#C97A73]" />
                Feriados y Recesos Excluidos 2027
              </h3>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  toast.success(
                    'Datos iniciales de demostración 2027 restaurados.'
                  );
                }}
                className="text-xs text-[#6B5146] hover:text-[#3D2B24] inline-flex items-center gap-1 underline"
              >
                <RotateCcw className="w-3 h-3" />
                Restaurar Demo 2027
              </button>
            </div>

            <form
              onSubmit={handleAddHoliday}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-[#F9F6F1] p-3.5 rounded-2xl border border-[#E5DCD0]"
            >
              <input
                type="date"
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
                className="rounded-xl border border-[#E5DCD0] bg-white px-2.5 py-2 text-xs text-[#3D2B24]"
              />
              <input
                type="text"
                placeholder="Motivo (ej: Feriado Nacional)"
                value={newHolidayLabel}
                onChange={(e) => setNewHolidayLabel(e.target.value)}
                className="sm:col-span-2 rounded-xl border border-[#E5DCD0] bg-white px-2.5 py-2 text-xs text-[#3D2B24]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#3D2B24] text-white text-xs font-semibold px-3 py-2"
              >
                + Excluir Fecha
              </button>
            </form>

            <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
              {config.excludedDates.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#F9F6F1] border border-[#E5DCD0] text-xs"
                >
                  <div>
                    <span className="font-mono-time font-semibold text-[#3D2B24]">
                      {formatDateAR(ex.date)}
                    </span>{' '}
                    <span className="text-[#6B5146]">— {ex.label}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveHoliday(ex.id)}
                    className="text-rose-700 hover:underline text-[11px]"
                  >
                    Eliminar
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
