import {
  DAY_LABELS,
  type Appointment,
  type BlockedSlot,
  type ClinicConfig,
  type ComputedTimeSlot,
  type WaitlistEntry,
} from '../types/agenda';
import { calculateAge, formatDateAR } from './utils';

/**
 * Normaliza un número telefónico para enlaces wa.me, asegurando el prefijo 549
 * para números móviles de Argentina (10 dígitos sin 0 ni 15).
 */
export function sanitizePhoneForWhatsApp(phone: string): string {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (digits.length === 10) {
    return `549${digits}`;
  }

  if (digits.length === 12 && digits.startsWith('54') && !digits.startsWith('549')) {
    return `549${digits.slice(2)}`;
  }

  return digits;
}

function createWaMeLink(phone: string, message: string): string {
  const cleanPhone = sanitizePhoneForWhatsApp(phone);
  const encodedText = encodeURIComponent(message);
  return `https://wa.me/${cleanPhone}?text=${encodedText}`;
}

/**
 * Enlace de WhatsApp para que la Lic. Paulina Arias envíe la confirmación del turno fijo 2027 a la familia.
 */
export function buildWhatsAppConfirmationUrl(
  appointment: Appointment,
  config: ClinicConfig
): string {
  const dayLabel = DAY_LABELS[appointment.dayOfWeek];
  const modalityLabel =
    appointment.modality === 'presencial' ? 'Presencial' : 'Virtual';
  const locationLine =
    appointment.modality === 'presencial'
      ? `\n📍 Consultorio: ${config.clinicAddress}`
      : '\n💻 Modalidad: Encuentro virtual';

  const message =
    `Hola ${appointment.adultName}, ¿cómo estás? Te escribe ${config.professionalName} (${config.specialty} · ${config.licenseNumber}).\n\n` +
    `Te confirmo que quedó agendado el *turno fijo semanal 2027* de *${appointment.patientName}*:\n` +
    `📅 Día: *${dayLabel}*\n` +
    `🕒 Horario: *${appointment.startTime} a ${appointment.endTime} hs* (${appointment.durationMinutes} min)\n` +
    `✨ Modalidad: *${modalityLabel}*${locationLine}\n` +
    `📆 Vigencia: ${formatDateAR(appointment.validFrom)} al ${formatDateAR(appointment.validUntil)}\n\n` +
    `Cualquier consulta quedo a disposición. ¡Muchas gracias!`;

  return createWaMeLink(appointment.adultWhatsapp, message);
}

/**
 * Enlace de WhatsApp para enviar recordatorio cálido de sesión a la familia.
 */
export function buildWhatsAppReminderUrl(
  appointment: Appointment,
  config: ClinicConfig
): string {
  const dayLabel = DAY_LABELS[appointment.dayOfWeek];
  const modalityLabel =
    appointment.modality === 'presencial' ? 'Presencial' : 'Virtual';

  const message =
    `Hola ${appointment.adultName}, ¿cómo estás? Te escribe ${config.professionalName}.\n\n` +
    `Te recuerdo el turno de *${appointment.patientName}* para el día *${dayLabel}* de *${appointment.startTime} a ${appointment.endTime} hs* (${appointment.durationMinutes} min · ${modalityLabel}).\n\n` +
    `¡Nos vemos pronto!`;

  return createWaMeLink(appointment.adultWhatsapp, message);
}

/**
 * Enlace de WhatsApp para ofrecer una vacante disponible a una familia en lista de espera.
 */
export function buildWhatsAppWaitlistOfferUrl(
  entry: WaitlistEntry,
  slot: ComputedTimeSlot,
  config: ClinicConfig
): string {
  const dayLabel = DAY_LABELS[slot.dayOfWeek];

  const message =
    `Hola ${entry.adultName}, ¿cómo estás? Te escribe ${config.professionalName} (${config.specialty} · ${config.licenseNumber}).\n\n` +
    `Me comunico porque se liberó un espacio en la Agenda 2027 compatible con tu búsqueda para *${entry.patientName}*:\n` +
    `📅 Día: *${dayLabel}*\n` +
    `🕒 Horario: *${slot.startTime} a ${slot.endTime} hs* (${slot.durationMinutes} min)\n\n` +
    `Avisame si les queda cómodo así lo reservamos como turno fijo semanal. ¡Muchas gracias!`;

  return createWaMeLink(entry.adultWhatsapp, message);
}

/**
 * Enlace de WhatsApp para que la familia envíe el comprobante de su solicitud a la profesional.
 */
export function buildFamilyToProfessionalWhatsAppUrl(
  appointment: Appointment,
  config: ClinicConfig
): string {
  const dayLabel = DAY_LABELS[appointment.dayOfWeek];
  const modalityLabel =
    appointment.modality === 'presencial' ? 'Presencial' : 'Virtual';
  const patientTypeLabel =
    appointment.patientType === 'actual' ? 'Paciente actual' : 'Nuevo paciente';

  const message =
    `Hola Paulina, soy *${appointment.adultName}* (${appointment.adultRelationship} de *${appointment.patientName}*).\n\n` +
    `Acabo de registrar mi solicitud en la *Agenda 2027*:\n` +
    `• Condición: ${patientTypeLabel}\n` +
    `• Día solicitado: *${dayLabel}*\n` +
    `• Horario: *${appointment.startTime} a ${appointment.endTime} hs* (${appointment.durationMinutes} min)\n` +
    `• Modalidad: ${modalityLabel}\n\n` +
    `Quedo al tanto de tu confirmación. ¡Muchas gracias!`;

  return createWaMeLink(config.professionalWhatsapp, message);
}

function escapeCsvCell(value: string | number | boolean | undefined | null): string {
  if (value === undefined || value === null) return '""';
  const str = String(value).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Descarga un archivo CSV con BOM UTF-8 (\uFEFF) optimizado para abrir directamente en Microsoft Excel en español.
 */
export function exportAgendaToExcelCSV(
  appointments: Appointment[],
  waitlist: WaitlistEntry[],
  config: ClinicConfig
): void {
  const headers = [
    'Tipo de Registro',
    'Estado',
    'Día',
    'Hora Inicio',
    'Hora Fin',
    'Duración (min)',
    'Paciente (Niño/Adolescente)',
    'Fecha de Nacimiento',
    'Edad Calculada',
    'Escolaridad / Año',
    'Condición Paciente',
    'Mantiene Horario Habitual',
    'Modalidad',
    'Adulto Responsable',
    'Vínculo',
    'WhatsApp Adulto',
    'Email Adulto',
    'Motivo General / Observación',
    'Vigencia Desde',
    'Vigencia Hasta',
    'Estado de Pago',
    'Honorario Mensual / Sesión',
    'Inasistencias',
    'Recuperaciones Pendientes',
    'Notas Internas',
  ];

  const rows: string[][] = [];

  for (const apt of appointments) {
    const ageInfo = calculateAge(apt.patientBirthDate);
    rows.push([
      'Turno Agenda 2027',
      apt.status.toUpperCase(),
      DAY_LABELS[apt.dayOfWeek],
      apt.startTime,
      apt.endTime,
      String(apt.durationMinutes),
      apt.patientName,
      formatDateAR(apt.patientBirthDate),
      ageInfo.label,
      apt.schoolGrade || '-',
      apt.patientType === 'actual' ? 'Paciente actual' : 'Nuevo paciente',
      apt.keepHabitualSchedule ? 'Sí' : 'No',
      apt.modality === 'presencial' ? 'Presencial' : 'Virtual',
      apt.adultName,
      apt.adultRelationship,
      apt.adultWhatsapp,
      apt.adultEmail || '-',
      apt.consultationReason || apt.previousScheduleNote || '-',
      formatDateAR(apt.validFrom),
      formatDateAR(apt.validUntil),
      apt.paymentStatus,
      String(apt.monthlyFee || config.defaultSessionFee),
      String(apt.cancellationsCount),
      String(apt.pendingMakeups),
      apt.adminNotes || '-',
    ]);
  }

  for (const w of waitlist) {
    const ageInfo = calculateAge(w.patientBirthDate);
    const daysText = w.preferredDays.map((d) => DAY_LABELS[d]).join(', ');
    rows.push([
      'Lista de Espera',
      w.status.toUpperCase(),
      daysText,
      w.preferredTimeRange,
      '-',
      String(w.requestedDuration),
      w.patientName,
      formatDateAR(w.patientBirthDate),
      ageInfo.label,
      '-',
      w.patientType === 'actual' ? 'Paciente actual' : 'Nuevo paciente',
      '-',
      w.modality === 'presencial' ? 'Presencial' : 'Virtual',
      w.adultName,
      w.adultRelationship,
      w.adultWhatsapp,
      w.adultEmail || '-',
      w.consultationReason || '-',
      formatDateAR(config.periodStartDate),
      formatDateAR(config.periodEndDate),
      '-',
      '-',
      '0',
      '0',
      `Prioridad: ${w.priority.toUpperCase()}`,
    ]);
  }

  const csvContent =
    '\uFEFF' +
    [
      headers.map(escapeCsvCell).join(';'),
      ...rows.map((row) => row.map(escapeCsvCell).join(';')),
    ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `agenda-2027-paulina-arias-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Descarga un archivo JSON con el respaldo completo de la configuración, turnos, bloqueos y lista de espera.
 */
export function exportAgendaBackupJSON(data: {
  config: ClinicConfig;
  appointments: Appointment[];
  blockedSlots: BlockedSlot[];
  waitlist: WaitlistEntry[];
}): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    system: 'Agenda Digital 2027 · Lic. María Paulina Arias (M.P. 2930)',
    ...data,
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `respaldo-agenda-2027-paulina-${dateStamp}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
