import {
  type Appointment,
  type BlockedSlot,
  type ClinicConfig,
  type ComputedTimeSlot,
  type CustomSlotPreset,
  type DayOfWeek,
  type ExcludedDate,
  type WaitlistEntry,
} from '../types/agenda';

const JS_DAY_TO_DAY_OF_WEEK: Record<number, DayOfWeek | undefined> = {
  0: undefined, // Domingo
  1: 'lunes',
  2: 'martes',
  3: 'miercoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sabado',
};

/**
 * Convierte una hora en formato "HH:mm" a minutos totales desde las 00:00.
 */
export function timeToMinutes(time: string): number {
  if (!time || !time.includes(':')) return 0;
  const [hoursStr, minutesStr] = time.split(':');
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return 0;
  return hours * 60 + minutes;
}

/**
 * Convierte minutos totales desde las 00:00 a formato "HH:mm".
 */
export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Calcula endTime = startTime + durationMinutes en formato "HH:mm".
 */
export function addMinutesToTime(startTime: string, durationMinutes: number): string {
  return minutesToTime(timeToMinutes(startTime) + durationMinutes);
}

/**
 * Determina si dos intervalos [startA, endA) y [startB, endB) se solapan.
 * Dos turnos consecutivos (ej. 14:00-14:40 y 14:40-15:20) NO se solapan.
 */
export function intervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return (
    timeToMinutes(startA) < timeToMinutes(endB) &&
    timeToMinutes(endA) > timeToMinutes(startB)
  );
}

/**
 * Valida si un intervalo [startTime, startTime + durationMinutes) está disponible
 * en el día indicado sin pisar turnos confirmados (o retenidos) ni bloqueos.
 */
export function validateIntervalAvailability(params: {
  dayOfWeek: DayOfWeek;
  startTime: string;
  durationMinutes: number;
  appointments: Appointment[];
  blockedSlots: BlockedSlot[];
  config: ClinicConfig;
  excludeAppointmentId?: string;
}): {
  valid: boolean;
  endTime: string;
  reason?: string;
  conflictingAppointment?: Appointment;
  conflictingBlock?: BlockedSlot;
} {
  const {
    dayOfWeek,
    startTime,
    durationMinutes,
    appointments,
    blockedSlots,
    config,
    excludeAppointmentId,
  } = params;

  const endTime = addMinutesToTime(startTime, durationMinutes);

  if (durationMinutes <= 0) {
    return {
      valid: false,
      endTime,
      reason: 'La duración del turno debe ser mayor a 0 minutos.',
    };
  }

  if (!config.activeDays.includes(dayOfWeek)) {
    return {
      valid: false,
      endTime,
      reason: 'El día seleccionado no se encuentra habilitado en la configuración de agenda.',
    };
  }

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  const dayStartMin = timeToMinutes(config.dayStartTime);
  const dayEndMin = timeToMinutes(config.dayEndTime);

  if (startMin < dayStartMin || endMin > dayEndMin) {
    return {
      valid: false,
      endTime,
      reason: `El intervalo ${startTime}–${endTime} está fuera del horario de atención (${config.dayStartTime}–${config.dayEndTime}).`,
    };
  }

  // Verificar colisión con turnos confirmados o cancelados que conservan su espacio fijo
  const occupyingAppointments = appointments.filter(
    (apt) =>
      apt.id !== excludeAppointmentId &&
      apt.dayOfWeek === dayOfWeek &&
      (apt.status === 'confirmado' ||
        (apt.status === 'cancelado' && apt.releaseSlotOnCancel === false))
  );

  for (const apt of occupyingAppointments) {
    if (intervalsOverlap(startTime, endTime, apt.startTime, apt.endTime)) {
      return {
        valid: false,
        endTime,
        reason: `Se superpone con el turno fijo de ${apt.patientName} (${apt.startTime}–${apt.endTime}).`,
        conflictingAppointment: apt,
      };
    }
  }

  // Verificar colisión con bloqueos horarios recurrentes del día
  const dayBlocks = blockedSlots.filter(
    (b) => b.dayOfWeek === dayOfWeek && (b.isRecurring || !b.specificDate)
  );

  for (const block of dayBlocks) {
    if (intervalsOverlap(startTime, endTime, block.startTime, block.endTime)) {
      return {
        valid: false,
        endTime,
        reason: `Se superpone con el horario bloqueado (${block.startTime}–${block.endTime}: ${block.reason}).`,
        conflictingBlock: block,
      };
    }
  }

  return { valid: true, endTime };
}

interface TimelineAnchor {
  startMin: number;
  endMin: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  kind: 'appointment' | 'block' | 'preset';
  appointment?: Appointment;
  block?: BlockedSlot;
  preset?: CustomSlotPreset;
}

/**
 * Genera dinámicamente la tira completa de intervalos del día desde config.dayStartTime
 * hasta config.dayEndTime SIN grilla rígida de 1 hora.
 *
 * Respeta como anclas fijas:
 * 1. Turnos confirmados (y cancelados con releaseSlotOnCancel === false)
 * 2. Bloqueos horarios del día
 * 3. Presets de duración especial (ej. 60 min) que no colisionen con turnos o bloqueos
 *
 * En los huecos libres entre anclas, empaqueta turnos consecutivos de
 * config.defaultDurationMinutes (40 min por defecto).
 */
export function computeDayTimeline(
  dayOfWeek: DayOfWeek,
  config: ClinicConfig,
  appointments: Appointment[],
  blockedSlots: BlockedSlot[]
): ComputedTimeSlot[] {
  const dayStartMin = timeToMinutes(config.dayStartTime);
  const dayEndMin = timeToMinutes(config.dayEndTime);
  const defaultDuration = config.defaultDurationMinutes > 0 ? config.defaultDurationMinutes : 40;

  if (dayEndMin <= dayStartMin) {
    return [];
  }

  const anchors: TimelineAnchor[] = [];

  // 1. Anclas de turnos confirmados (o retenidos)
  const confirmedDayAppointments = appointments
    .filter(
      (apt) =>
        apt.dayOfWeek === dayOfWeek &&
        (apt.status === 'confirmado' ||
          (apt.status === 'cancelado' && apt.releaseSlotOnCancel === false))
    )
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  for (const apt of confirmedDayAppointments) {
    const startMin = timeToMinutes(apt.startTime);
    const endMin = timeToMinutes(apt.endTime);
    if (endMin > startMin) {
      anchors.push({
        startMin,
        endMin,
        startTime: apt.startTime,
        endTime: apt.endTime,
        durationMinutes: apt.durationMinutes || endMin - startMin,
        kind: 'appointment',
        appointment: apt,
      });
    }
  }

  // 2. Anclas de bloqueos horarios recurrentes del día (si no pisan un turno confirmado)
  const recurringDayBlocks = blockedSlots
    .filter((b) => b.dayOfWeek === dayOfWeek && (b.isRecurring || !b.specificDate))
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  for (const block of recurringDayBlocks) {
    const startMin = timeToMinutes(block.startTime);
    const endMin = timeToMinutes(block.endTime);
    if (endMin <= startMin) continue;

    const overlapsExisting = anchors.some(
      (a) => startMin < a.endMin && endMin > a.startMin
    );
    if (!overlapsExisting) {
      anchors.push({
        startMin,
        endMin,
        startTime: block.startTime,
        endTime: block.endTime,
        durationMinutes: block.durationMinutes || endMin - startMin,
        kind: 'block',
        block,
      });
    }
  }

  // 3. Anclas de presets personalizados (ej. 60 min) que no pisen turnos ni bloqueos
  const dayPresets = (config.customSlotPresets || [])
    .filter((p) => p.dayOfWeek === dayOfWeek)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  for (const preset of dayPresets) {
    const startMin = timeToMinutes(preset.startTime);
    const endMin = startMin + preset.durationMinutes;
    if (startMin < dayStartMin || endMin > dayEndMin || preset.durationMinutes <= 0) {
      continue;
    }

    const overlapsExisting = anchors.some(
      (a) => startMin < a.endMin && endMin > a.startMin
    );
    if (!overlapsExisting) {
      anchors.push({
        startMin,
        endMin,
        startTime: preset.startTime,
        endTime: minutesToTime(endMin),
        durationMinutes: preset.durationMinutes,
        kind: 'preset',
        preset,
      });
    }
  }

  // Ordenar todas las anclas cronológicamente
  anchors.sort((a, b) => a.startMin - b.startMin);

  const rawSlots: ComputedTimeSlot[] = [];

  const packFreeGap = (gapStartMin: number, gapEndMin: number) => {
    let cursor = gapStartMin;
    while (cursor + defaultDuration <= gapEndMin) {
      const sTime = minutesToTime(cursor);
      const eTime = minutesToTime(cursor + defaultDuration);
      rawSlots.push({
        id: `slot-${dayOfWeek}-${sTime}-${eTime}`,
        dayOfWeek,
        startTime: sTime,
        endTime: eTime,
        durationMinutes: defaultDuration,
        state: 'disponible',
        pendingRequests: [],
      });
      cursor += defaultDuration;
    }

    // Si queda un remanente >= 30 min y < defaultDuration, se ofrece como intervalo válido
    const remainder = gapEndMin - cursor;
    if (remainder >= 30) {
      const sTime = minutesToTime(cursor);
      const eTime = minutesToTime(gapEndMin);
      rawSlots.push({
        id: `slot-${dayOfWeek}-${sTime}-${eTime}`,
        dayOfWeek,
        startTime: sTime,
        endTime: eTime,
        durationMinutes: remainder,
        state: 'disponible',
        pendingRequests: [],
      });
    }
  };

  let cursorMin = dayStartMin;

  for (const anchor of anchors) {
    if (anchor.startMin > cursorMin) {
      packFreeGap(cursorMin, Math.min(anchor.startMin, dayEndMin));
    }

    if (anchor.kind === 'appointment' && anchor.appointment) {
      rawSlots.push({
        id: `slot-${dayOfWeek}-${anchor.startTime}-${anchor.endTime}`,
        dayOfWeek,
        startTime: anchor.startTime,
        endTime: anchor.endTime,
        durationMinutes: anchor.durationMinutes,
        state: 'confirmado',
        confirmedAppointment: anchor.appointment,
        pendingRequests: [],
      });
    } else if (anchor.kind === 'block' && anchor.block) {
      rawSlots.push({
        id: `slot-${dayOfWeek}-${anchor.startTime}-${anchor.endTime}`,
        dayOfWeek,
        startTime: anchor.startTime,
        endTime: anchor.endTime,
        durationMinutes: anchor.durationMinutes,
        state: 'bloqueado',
        block: anchor.block,
        pendingRequests: [],
      });
    } else if (anchor.kind === 'preset' && anchor.preset) {
      rawSlots.push({
        id: `slot-${dayOfWeek}-${anchor.startTime}-${anchor.endTime}`,
        dayOfWeek,
        startTime: anchor.startTime,
        endTime: anchor.endTime,
        durationMinutes: anchor.durationMinutes,
        state: 'disponible',
        pendingRequests: [],
        isCustomPreset: true,
        presetLabel:
          anchor.preset.label || `Sesión extendida (${anchor.durationMinutes} min)`,
      });
    }

    cursorMin = Math.max(cursorMin, anchor.endMin);
  }

  if (cursorMin < dayEndMin) {
    packFreeGap(cursorMin, dayEndMin);
  }

  // Asociar solicitudes pendientes que se solapen con cada intervalo
  const pendingForDay = appointments
    .filter((apt) => apt.dayOfWeek === dayOfWeek && apt.status === 'pendiente')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return rawSlots.map((slot) => {
    const overlappingPending = pendingForDay.filter((req) =>
      intervalsOverlap(slot.startTime, slot.endTime, req.startTime, req.endTime)
    );

    const nextState =
      slot.state === 'confirmado' || slot.state === 'bloqueado'
        ? slot.state
        : overlappingPending.length > 0
          ? 'pendiente'
          : 'disponible';

    return {
      ...slot,
      state: nextState,
      pendingRequests: overlappingPending,
    };
  });
}

/**
 * Devuelve los intervalos disponibles para la vista pública de las familias.
 * Garantiza privacidad absoluta: jamás expone datos de pacientes ni solicitudes de terceros.
 */
export function getPublicAvailableSlots(
  dayOfWeek: DayOfWeek,
  config: ClinicConfig,
  appointments: Appointment[],
  blockedSlots: BlockedSlot[],
  requestedDuration?: number
): ComputedTimeSlot[] {
  if (!config.activeDays.includes(dayOfWeek)) {
    return [];
  }

  const timeline = computeDayTimeline(dayOfWeek, config, appointments, blockedSlots);

  // En la vista pública se muestran como seleccionables los huecos no confirmados ni bloqueados
  const candidateSlots = timeline.filter(
    (slot) => slot.state === 'disponible' || slot.state === 'pendiente'
  );

  const sanitized: ComputedTimeSlot[] = [];

  for (const slot of candidateSlots) {
    if (requestedDuration && requestedDuration !== slot.durationMinutes) {
      const check = validateIntervalAvailability({
        dayOfWeek,
        startTime: slot.startTime,
        durationMinutes: requestedDuration,
        appointments,
        blockedSlots,
        config,
      });
      if (!check.valid) {
        continue;
      }
      sanitized.push({
        id: `public-${dayOfWeek}-${slot.startTime}-${check.endTime}`,
        dayOfWeek,
        startTime: slot.startTime,
        endTime: check.endTime,
        durationMinutes: requestedDuration,
        state: slot.state,
        confirmedAppointment: undefined,
        pendingRequests: [],
        block: undefined,
        isCustomPreset: slot.isCustomPreset,
        presetLabel: slot.presetLabel,
      });
    } else {
      sanitized.push({
        ...slot,
        confirmedAppointment: undefined,
        pendingRequests: [],
        block: undefined,
      });
    }
  }

  return sanitized;
}

/**
 * Cruza los días preferidos de un paciente en lista de espera con los intervalos disponibles.
 */
export function findCompatibleSlotsForWaitlist(
  entry: WaitlistEntry,
  config: ClinicConfig,
  appointments: Appointment[],
  blockedSlots: BlockedSlot[]
): ComputedTimeSlot[] {
  const targetDays =
    entry.preferredDays && entry.preferredDays.length > 0
      ? entry.preferredDays.filter((d) => config.activeDays.includes(d))
      : config.activeDays;

  const compatible: ComputedTimeSlot[] = [];

  for (const day of targetDays) {
    const daySlots = computeDayTimeline(day, config, appointments, blockedSlots);
    for (const slot of daySlots) {
      if (slot.state !== 'disponible') continue;

      if (
        entry.requestedDuration &&
        entry.requestedDuration > slot.durationMinutes
      ) {
        const validation = validateIntervalAvailability({
          dayOfWeek: day,
          startTime: slot.startTime,
          durationMinutes: entry.requestedDuration,
          appointments,
          blockedSlots,
          config,
        });
        if (validation.valid) {
          compatible.push({
            ...slot,
            endTime: validation.endTime,
            durationMinutes: entry.requestedDuration,
          });
        }
      } else {
        compatible.push(slot);
      }
    }
  }

  return compatible;
}

/**
 * Genera el detalle día por día de un mes del ciclo 2027, contemplando período de vigencia,
 * días activos de consultorio, feriados/exclusiones y turnos fijos vigentes.
 */
export function getMonthlyOccurrences2027(
  year: number,
  monthZeroIndexed: number,
  config: ClinicConfig,
  appointments: Appointment[],
  blockedSlots: BlockedSlot[]
): Array<{
  dateStr: string;
  dayNumber: number;
  dayOfWeek?: DayOfWeek;
  isWorkingDay: boolean;
  isWithinValidityPeriod: boolean;
  isExcluded: boolean;
  excludedInfo?: ExcludedDate;
  confirmedAppointments: Appointment[];
  blocks: BlockedSlot[];
}> {
  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  const result: Array<{
    dateStr: string;
    dayNumber: number;
    dayOfWeek?: DayOfWeek;
    isWorkingDay: boolean;
    isWithinValidityPeriod: boolean;
    isExcluded: boolean;
    excludedInfo?: ExcludedDate;
    confirmedAppointments: Appointment[];
    blocks: BlockedSlot[];
  }> = [];

  for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
    const dateStr = `${year}-${String(monthZeroIndexed + 1).padStart(2, '0')}-${String(
      dayNumber
    ).padStart(2, '0')}`;
    const jsDay = new Date(year, monthZeroIndexed, dayNumber).getDay();
    const dayOfWeek = JS_DAY_TO_DAY_OF_WEEK[jsDay];

    const isWithinValidityPeriod =
      dateStr >= config.periodStartDate && dateStr <= config.periodEndDate;

    const excludedInfo = config.excludedDates.find((ex) => ex.date === dateStr);
    const isExcluded = Boolean(excludedInfo);

    const isWorkingDay = Boolean(
      dayOfWeek &&
        config.activeDays.includes(dayOfWeek) &&
        isWithinValidityPeriod &&
        !isExcluded
    );

    const confirmedAppointments = isWorkingDay && dayOfWeek
      ? appointments
          .filter(
            (apt) =>
              apt.dayOfWeek === dayOfWeek &&
              apt.status === 'confirmado' &&
              dateStr >= apt.validFrom &&
              dateStr <= apt.validUntil
          )
          .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
      : [];

    const blocks = dayOfWeek
      ? blockedSlots
          .filter(
            (b) =>
              (b.dayOfWeek === dayOfWeek && b.isRecurring && isWorkingDay) ||
              b.specificDate === dateStr
          )
          .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
      : [];

    result.push({
      dateStr,
      dayNumber,
      dayOfWeek,
      isWorkingDay,
      isWithinValidityPeriod,
      isExcluded,
      excludedInfo,
      confirmedAppointments,
      blocks,
    });
  }

  return result;
}
