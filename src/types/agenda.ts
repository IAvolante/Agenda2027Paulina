export type DayOfWeek = 'lunes' | 'martes' | 'miercoles' | 'jueves' | 'viernes' | 'sabado';

export type AppointmentStatus =
  | 'pendiente'
  | 'confirmado'
  | 'rechazado'
  | 'cancelado'
  | 'lista_espera';

export type PatientType = 'actual' | 'nuevo';

export type Modality = 'presencial' | 'virtual';

export type AdultRelationship = 'Madre' | 'Padre' | 'Tutor/a legal' | 'Otro';

export type PaymentStatus = 'al_dia' | 'pendiente' | 'parcial' | 'becado';

export type BookingStage = 'stage_1_current' | 'stage_2_all' | 'waitlist_only';

export interface ExcludedDate {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
  type: 'feriado' | 'vacaciones' | 'personal';
}

export interface CustomSlotPreset {
  id: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm
  durationMinutes: number; // e.g. 60
  label?: string; // e.g. "Sesión extendida (60 min)"
}

export interface ClinicConfig {
  professionalName: string;
  licenseNumber: string;
  specialty: string;
  professionalWhatsapp: string;
  clinicAddress: string;
  activeDays: DayOfWeek[];
  dayStartTime: string; // "14:00"
  dayEndTime: string;   // "20:00"
  defaultDurationMinutes: number; // 40
  allowedModalities: Modality[];
  bookingStage: BookingStage;
  periodStartDate: string; // "2027-03-01"
  periodEndDate: string;   // "2027-12-17"
  excludedDates: ExcludedDate[];
  customSlotPresets: CustomSlotPreset[];
  requireManualApproval: boolean;
  defaultSessionFee: number;
}

export interface Appointment {
  id: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // "14:00"
  endTime: string;   // "14:40" or "16:20"
  durationMinutes: number; // 40, 60, etc.
  status: AppointmentStatus;
  patientType: PatientType;
  keepHabitualSchedule?: boolean;
  previousScheduleNote?: string;

  // Datos del niño/adolescente (Sección 5)
  patientName: string;
  patientBirthDate: string; // YYYY-MM-DD
  schoolGrade?: string;
  modality: Modality;
  consultationReason?: string; // Breve motivo general sin datos clínicos sensibles

  // Datos del adulto responsable (Sección 4)
  adultName: string;
  adultRelationship: AdultRelationship;
  adultWhatsapp: string;
  adultEmail?: string;
  privacyAccepted: boolean;

  // Vigencia del turno fijo semanal 2027 (Sección 9)
  validFrom: string;  // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD
  releaseSlotOnCancel: boolean;

  // Administración y Segunda Etapa (Secciones 8 y 11)
  adminNotes?: string;
  paymentStatus: PaymentStatus;
  monthlyFee: number;
  lastPaymentDate?: string;
  cancellationsCount: number;
  pendingMakeups: number;
  createdAt: string;
}

export interface BlockedSlot {
  id: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  durationMinutes: number;
  reason: string;
  isRecurring: boolean;
  specificDate?: string; // YYYY-MM-DD si es bloqueo de un único día
}

export interface WaitlistEntry {
  id: string;
  patientName: string;
  patientBirthDate: string;
  patientType: PatientType;
  adultName: string;
  adultRelationship: AdultRelationship;
  adultWhatsapp: string;
  adultEmail?: string;
  modality: Modality;
  preferredDays: DayOfWeek[];
  preferredTimeRange: string;
  requestedDuration: number;
  consultationReason?: string;
  priority: 'alta' | 'normal';
  status: 'esperando' | 'contactado' | 'asignado';
  createdAt: string;
}

export interface ComputedTimeSlot {
  id: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  state: 'disponible' | 'confirmado' | 'pendiente' | 'bloqueado';
  confirmedAppointment?: Appointment;
  pendingRequests: Appointment[];
  block?: BlockedSlot;
  isCustomPreset?: boolean;
  presetLabel?: string;
}

export const DAY_LABELS: Record<DayOfWeek, string> = {
  lunes: 'Lunes',
  martes: 'Martes',
  miercoles: 'Miércoles',
  jueves: 'Jueves',
  viernes: 'Viernes',
  sabado: 'Sábado',
};

export const DAY_SHORT_LABELS: Record<DayOfWeek, string> = {
  lunes: 'Lun',
  martes: 'Mar',
  miercoles: 'Mié',
  jueves: 'Jue',
  viernes: 'Vie',
  sabado: 'Sáb',
};

export const ALL_DAYS: DayOfWeek[] = [
  'lunes',
  'martes',
  'miercoles',
  'jueves',
  'viernes',
  'sabado',
];
