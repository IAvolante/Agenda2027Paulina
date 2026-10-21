import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  BellPlus,
  Info,
} from 'lucide-react';
import { useAgenda } from '@/context/AgendaContext';
import { getPublicAvailableSlots } from '@/lib/intervalEngine';
import { DayOfWeek, DAY_LABELS, ComputedTimeSlot } from '@/types/agenda';
import { cn } from '@/lib/utils';

export interface SelectedPublicSlot {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  presetLabel?: string;
}

interface SlotPickerGridProps {
  selectedDay: DayOfWeek;
  onSelectDay: (day: DayOfWeek) => void;
  selectedSlot: SelectedPublicSlot | null;
  onSelectSlot: (slot: SelectedPublicSlot) => void;
  onOpenWaitlist: () => void;
  requestedDuration?: number;
}

export const SlotPickerGrid: React.FC<SlotPickerGridProps> = ({
  selectedDay,
  onSelectDay,
  selectedSlot,
  onSelectSlot,
  onOpenWaitlist,
  requestedDuration,
}) => {
  const { config, appointments, blockedSlots } = useAgenda();

  const activeDays: DayOfWeek[] = useMemo(() => {
    return config.activeDays.length > 0
      ? config.activeDays
      : ['lunes', 'miercoles', 'viernes'];
  }, [config.activeDays]);

  // Calcula horarios disponibles por día sin exponer jamás datos de otros pacientes
  const slotsByDay = useMemo(() => {
    const map: Record<DayOfWeek, ComputedTimeSlot[]> = {
      lunes: [],
      martes: [],
      miercoles: [],
      jueves: [],
      viernes: [],
      sabado: [],
    };
    for (const day of activeDays) {
      map[day] = getPublicAvailableSlots(
        day,
        config,
        appointments,
        blockedSlots,
        requestedDuration
      );
    }
    return map;
  }, [activeDays, config, appointments, blockedSlots, requestedDuration]);

  const currentDaySlots = slotsByDay[selectedDay] || [];

  return (
    <div className="space-y-5">
      {/* Banner de privacidad garantizada */}
      <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F9F6F1] border border-[#E6DDD1] text-xs sm:text-sm text-[#6B5146]">
        <ShieldCheck className="w-5 h-5 text-[#C97A73] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-[#3D2B24]">
            Vista pública protegida:
          </span>{' '}
          Solo se muestran los intervalos disponibles para el ciclo 2027. Los turnos ya
          ocupados permanecen ocultos para resguardar la confidencialidad de cada familia.
        </div>
      </div>

      {/* Selector de días habilitados con contador de lugares disponibles */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B5146] mb-2.5">
          1. Elegí el día de la semana
        </label>
        <div className="grid grid-cols-3 gap-2.5">
          {activeDays.map((day) => {
            const count = (slotsByDay[day] || []).length;
            const isSelected = selectedDay === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => onSelectDay(day)}
                className={cn(
                  'relative flex flex-col items-center justify-center p-3.5 rounded-2xl border transition-all cursor-pointer text-center',
                  isSelected
                    ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24] shadow-md'
                    : 'bg-[#FFFDFB] text-[#3D2B24] border-[#E6DDD1] hover:bg-[#F9F6F1]'
                )}
              >
                <div className="flex items-center gap-1.5 font-bold text-sm sm:text-base">
                  <Calendar
                    className={cn(
                      'w-4 h-4',
                      isSelected ? 'text-[#F5E4E2]' : 'text-[#C97A73]'
                    )}
                  />
                  <span>{DAY_LABELS[day]}</span>
                </div>
                <span
                  className={cn(
                    'mt-1 text-[11px] font-medium px-2 py-0.5 rounded-full',
                    isSelected
                      ? 'bg-[#FFFDFB]/15 text-[#F5E4E2]'
                      : count > 0
                        ? 'bg-[#F5E4E2]/70 text-[#C97A73]'
                        : 'bg-[#F2ECE1] text-[#6B5146]'
                  )}
                >
                  {count === 0
                    ? 'Sin cupo'
                    : count === 1
                      ? '1 disponible'
                      : `${count} disponibles`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grilla de tarjetas táctiles de horarios disponibles */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B5146]">
            2. Horarios disponibles los {DAY_LABELS[selectedDay]}
          </label>
          <span className="text-xs text-[#6B5146]">
            Franja {config.dayStartTime} a {config.dayEndTime} hs
          </span>
        </div>

        {currentDaySlots.length === 0 ? (
          <div className="p-6 sm:p-8 rounded-3xl bg-[#F9F6F1] border border-[#E6DDD1] text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#F5E4E2] text-[#C97A73] flex items-center justify-center mx-auto">
              <Clock className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-[#3D2B24]">
              No quedan horarios libres los {DAY_LABELS[selectedDay]}
            </h4>
            <p className="text-xs sm:text-sm text-[#6B5146] max-w-md mx-auto">
              Podés consultar otro día de atención arriba o anotarte en la Lista de Espera
              Prioritaria 2027 para este día.
            </p>
            <button
              type="button"
              onClick={onOpenWaitlist}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C97A73] hover:bg-[#b56962] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <BellPlus className="w-4 h-4" />
              Sumarme a la Lista de Espera
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentDaySlots.map((slot) => {
              const isSelected =
                selectedSlot?.dayOfWeek === slot.dayOfWeek &&
                selectedSlot?.startTime === slot.startTime &&
                selectedSlot?.durationMinutes === slot.durationMinutes;

              const isExtended = slot.durationMinutes > config.defaultDurationMinutes;

              return (
                <motion.button
                  key={slot.id}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={() =>
                    onSelectSlot({
                      dayOfWeek: slot.dayOfWeek,
                      startTime: slot.startTime,
                      endTime: slot.endTime,
                      durationMinutes: slot.durationMinutes,
                      presetLabel: slot.presetLabel,
                    })
                  }
                  className={cn(
                    'w-full p-4 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer',
                    isSelected
                      ? 'bg-[#F5E4E2]/70 border-2 border-[#C97A73] shadow-sm'
                      : 'bg-[#FFFDFB] border-[#E6DDD1] hover:border-[#C97A73]/60 hover:bg-[#F9F6F1]'
                  )}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Clock
                        className={cn(
                          'w-4 h-4 shrink-0',
                          isSelected ? 'text-[#C97A73]' : 'text-[#6B5146]'
                        )}
                      />
                      <span className="text-base sm:text-lg font-bold text-[#3D2B24] tracking-tight">
                        {slot.startTime} – {slot.endTime}
                      </span>
                      <span
                        className={cn(
                          'text-xs font-semibold px-2 py-0.5 rounded-full',
                          isExtended
                            ? 'bg-[#3D2B24] text-[#FFFDFB]'
                            : 'bg-[#F2ECE1] text-[#6B5146]'
                        )}
                      >
                        {slot.durationMinutes} min
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pl-6">
                      <span className="text-xs text-[#6B5146]">
                        {slot.presetLabel
                          ? slot.presetLabel
                          : `Turno fijo semanal · ${DAY_LABELS[slot.dayOfWeek]}`}
                      </span>
                      {slot.state === 'pendiente' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C97A73] bg-[#F5E4E2]/80 px-2 py-0.5 rounded-full">
                          <Sparkles className="w-3 h-3" />
                          Disponible (sujeto a confirmación)
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className={cn(
                      'w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors',
                      isSelected
                        ? 'bg-[#C97A73] text-white'
                        : 'border border-[#D8CBC0] text-transparent'
                    )}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bloque inferior para abrir Lista de Espera si ningún horario se adapta */}
      <div className="p-4 rounded-2xl bg-[#F2ECE1]/70 border border-[#E6DDD1] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#C97A73] shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-[#6B5146]">
            <strong className="text-[#3D2B24]">
              ¿Ningún horario disponible se adapta a tu organización escolar o familiar?
            </strong>{' '}
            Podés anotarte sin compromiso en la Lista de Espera Prioritaria 2027.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenWaitlist}
          className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFFDFB] hover:bg-[#F5E4E2]/60 text-[#3D2B24] border border-[#C97A73]/50 text-xs font-semibold transition-colors cursor-pointer"
        >
          <BellPlus className="w-4 h-4 text-[#C97A73]" />
          Ir a Lista de Espera
        </button>
      </div>
    </div>
  );
};
