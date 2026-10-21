import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Clock,
  Calendar,
  User,
  Users,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  MapPin,
  Video,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAgenda } from '@/context/AgendaContext';
import {
  ALL_DAYS,
  DAY_LABELS,
  type Appointment,
  type AdultRelationship,
  type DayOfWeek,
  type Modality,
  type PatientType,
  type PaymentStatus,
  type AppointmentStatus,
} from '@/types/agenda';
import {
  addMinutesToTime,
  computeDayTimeline,
  timeToMinutes,
} from '@/lib/intervalEngine';
import { buildWhatsAppConfirmationUrl } from '@/lib/whatsappAndExport';
import { calculateAge, cn, formatCurrencyARS } from '@/lib/utils';

export interface AppointmentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAppointment?: Appointment | null;
  initialDay?: DayOfWeek;
  initialStartTime?: string;
  initialDuration?: number;
  onSuccess?: (appointment: Appointment) => void;
}

const RELATIONSHIPS: AdultRelationship[] = ['Madre', 'Padre', 'Tutor/a legal', 'Otro'];

export const AppointmentFormModal: React.FC<AppointmentFormModalProps> = ({
  isOpen,
  onClose,
  editingAppointment,
  initialDay,
  initialStartTime,
  initialDuration,
  onSuccess,
}) => {
  const {
    config,
    appointments,
    blockedSlots,
    createOrUpdateAppointmentAdmin,
  } = useAgenda();

  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('lunes');
  const [startTime, setStartTime] = useState<string>('14:00');
  const [durationMode, setDurationMode] = useState<'40' | '60' | 'custom'>('40');
  const [customDuration, setCustomDuration] = useState<number>(50);

  const [patientType, setPatientType] = useState<PatientType>('actual');
  const [status, setStatus] = useState<AppointmentStatus>('confirmado');
  const [modality, setModality] = useState<Modality>('presencial');

  const [patientName, setPatientName] = useState<string>('');
  const [patientBirthDate, setPatientBirthDate] = useState<string>('2018-05-15');
  const [schoolGrade, setSchoolGrade] = useState<string>('');
  const [consultationReason, setConsultationReason] = useState<string>('');

  const [adultName, setAdultName] = useState<string>('');
  const [adultRelationship, setAdultRelationship] = useState<AdultRelationship>('Madre');
  const [adultWhatsapp, setAdultWhatsapp] = useState<string>('');
  const [adultEmail, setAdultEmail] = useState<string>('');

  const [validFrom, setValidFrom] = useState<string>(config.periodStartDate || '2027-03-01');
  const [validUntil, setValidUntil] = useState<string>(config.periodEndDate || '2027-12-17');
  const [monthlyFee, setMonthlyFee] = useState<number>(config.defaultSessionFee || 48000);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('al_dia');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [savedAppointment, setSavedAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSavedAppointment(null);
      return;
    }

    if (editingAppointment) {
      setDayOfWeek(editingAppointment.dayOfWeek);
      setStartTime(editingAppointment.startTime);
      if (editingAppointment.durationMinutes === 40) {
        setDurationMode('40');
      } else if (editingAppointment.durationMinutes === 60) {
        setDurationMode('60');
      } else {
        setDurationMode('custom');
        setCustomDuration(editingAppointment.durationMinutes);
      }
      setPatientType(editingAppointment.patientType);
      setStatus(editingAppointment.status);
      setModality(editingAppointment.modality);
      setPatientName(editingAppointment.patientName);
      setPatientBirthDate(editingAppointment.patientBirthDate || '2018-05-15');
      setSchoolGrade(editingAppointment.schoolGrade || '');
      setConsultationReason(editingAppointment.consultationReason || '');
      setAdultName(editingAppointment.adultName);
      setAdultRelationship(editingAppointment.adultRelationship || 'Madre');
      setAdultWhatsapp(editingAppointment.adultWhatsapp);
      setAdultEmail(editingAppointment.adultEmail || '');
      setValidFrom(editingAppointment.validFrom || config.periodStartDate);
      setValidUntil(editingAppointment.validUntil || config.periodEndDate);
      setMonthlyFee(editingAppointment.monthlyFee ?? config.defaultSessionFee);
      setPaymentStatus(editingAppointment.paymentStatus || 'al_dia');
      setAdminNotes(editingAppointment.adminNotes || '');
    } else {
      const targetDay = initialDay || config.activeDays[0] || 'lunes';
      setDayOfWeek(targetDay);
      setStartTime(initialStartTime || config.dayStartTime || '14:00');
      const dur = initialDuration || config.defaultDurationMinutes || 40;
      if (dur === 40) setDurationMode('40');
      else if (dur === 60) setDurationMode('60');
      else {
        setDurationMode('custom');
        setCustomDuration(dur);
      }
      setPatientType('actual');
      setStatus('confirmado');
      setModality('presencial');
      setPatientName('');
      setPatientBirthDate('2018-06-10');
      setSchoolGrade('');
      setConsultationReason('');
      setAdultName('');
      setAdultRelationship('Madre');
      setAdultWhatsapp('');
      setAdultEmail('');
      setValidFrom(config.periodStartDate || '2027-03-01');
      setValidUntil(config.periodEndDate || '2027-12-17');
      setMonthlyFee(config.defaultSessionFee || 48000);
      setPaymentStatus('al_dia');
      setAdminNotes('');
    }
  }, [
    isOpen,
    editingAppointment,
    initialDay,
    initialStartTime,
    initialDuration,
    config.activeDays,
    config.dayStartTime,
    config.defaultDurationMinutes,
    config.periodStartDate,
    config.periodEndDate,
    config.defaultSessionFee,
  ]);

  const effectiveDuration = useMemo(() => {
    if (durationMode === '40') return 40;
    if (durationMode === '60') return 60;
    return Math.max(15, Math.min(240, Number(customDuration) || 40));
  }, [durationMode, customDuration]);

  const calculatedEndTime = useMemo(() => {
    return addMinutesToTime(startTime, effectiveDuration);
  }, [startTime, effectiveDuration]);

  // Huecos sugeridos en el día seleccionado según motor no rígido
  const availableSlotsForDay = useMemo(() => {
    const timeline = computeDayTimeline(dayOfWeek, config, appointments, blockedSlots);
    return timeline.filter((slot) => slot.state === 'disponible' || slot.state === 'pendiente');
  }, [dayOfWeek, config, appointments, blockedSlots]);

  // Detector de superposición en vivo (contra turnos confirmados y bloqueos)
  const overlapAnalysis = useMemo(() => {
    const startMin = timeToMinutes(startTime);
    const endMin = timeToMinutes(calculatedEndTime);
    const dayOpenMin = timeToMinutes(config.dayStartTime);
    const dayCloseMin = timeToMinutes(config.dayEndTime);

    const conflicts: string[] = [];
    let outOfBoundsWarning: string | null = null;

    if (startMin < dayOpenMin || endMin > dayCloseMin) {
      outOfBoundsWarning = `El intervalo (${startTime}–${calculatedEndTime}) excede la franja habitual de consultorio (${config.dayStartTime}–${config.dayEndTime}).`;
    }

    appointments.forEach((apt) => {
      if (editingAppointment && apt.id === editingAppointment.id) return;
      if (apt.dayOfWeek !== dayOfWeek) return;
      if (apt.status !== 'confirmado') return;

      const aptStart = timeToMinutes(apt.startTime);
      const aptEnd = timeToMinutes(apt.endTime);

      if (startMin < aptEnd && endMin > aptStart) {
        conflicts.push(
          `Turno confirmado de ${apt.patientName} (${apt.startTime}–${apt.endTime} · ${apt.durationMinutes} min)`
        );
      }
    });

    blockedSlots.forEach((blk) => {
      if (blk.dayOfWeek !== dayOfWeek) return;
      const blkStart = timeToMinutes(blk.startTime);
      const blkEnd = timeToMinutes(blk.endTime);
      if (startMin < blkEnd && endMin > blkStart) {
        conflicts.push(`Horario bloqueado: "${blk.reason}" (${blk.startTime}–${blk.endTime})`);
      }
    });

    return {
      hasConflict: conflicts.length > 0,
      conflicts,
      outOfBoundsWarning,
    };
  }, [
    startTime,
    calculatedEndTime,
    config.dayStartTime,
    config.dayEndTime,
    appointments,
    blockedSlots,
    dayOfWeek,
    editingAppointment,
  ]);

  const ageInfo = useMemo(() => calculateAge(patientBirthDate), [patientBirthDate]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!patientName.trim()) {
      toast.error('Ingresá el nombre y apellido del paciente.');
      return;
    }
    if (!adultName.trim() || !adultWhatsapp.trim()) {
      toast.error('Completá el nombre y WhatsApp del adulto responsable.');
      return;
    }
    if (status === 'confirmado' && overlapAnalysis.hasConflict) {
      toast.error('No se puede confirmar un turno que se superpone con otro horario ocupado.');
      return;
    }

    const result = createOrUpdateAppointmentAdmin({
      id: editingAppointment?.id,
      dayOfWeek,
      startTime,
      durationMinutes: effectiveDuration,
      status,
      patientType,
      modality,
      patientName: patientName.trim(),
      patientBirthDate,
      schoolGrade: schoolGrade.trim() || undefined,
      consultationReason: consultationReason.trim() || undefined,
      adultName: adultName.trim(),
      adultRelationship,
      adultWhatsapp: adultWhatsapp.trim(),
      adultEmail: adultEmail.trim() || undefined,
      validFrom,
      validUntil,
      monthlyFee,
      paymentStatus,
      adminNotes: adminNotes.trim() || undefined,
    });

    if (!result.success || !result.appointment) {
      toast.error(result.error || 'No se pudo guardar el turno. Verificá que no haya superposición.');
      return;
    }

    toast.success(
      editingAppointment
        ? `Turno de ${result.appointment.patientName} actualizado (${result.appointment.startTime}–${result.appointment.endTime})`
        : `Turno fijo 2027 creado para ${result.appointment.patientName} (${result.appointment.startTime}–${result.appointment.endTime})`
    );

    setSavedAppointment(result.appointment);
    onSuccess?.(result.appointment);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D2B24]/50 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto no-print">
      <div className="relative w-full max-w-3xl rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#F9F6F1] border-b border-[#E5DCD0]">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#C97A73]">
              <Sparkles className="w-3.5 h-3.5" />
              {editingAppointment ? 'Edición / Reprogramación de Turno' : 'Alta Manual en Agenda 2027'}
            </span>
            <h2 className="text-xl font-serif-editorial font-semibold text-[#3D2B24] mt-0.5">
              {editingAppointment
                ? `Turno de ${editingAppointment.patientName}`
                : 'Asignar o Crear Turno Fijo Semanal'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-[#6B5146] hover:bg-[#F2ECE1] transition-colors"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Estado post-guardado con acción directa a WhatsApp */}
        {savedAppointment ? (
          <div className="p-8 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-serif-editorial font-semibold text-[#3D2B24]">
                ¡Turno guardado en la Agenda 2027!
              </h3>
              <p className="text-sm text-[#6B5146] max-w-md mx-auto">
                El horario de <strong>{savedAppointment.patientName}</strong> quedó registrado los{' '}
                <strong>{DAY_LABELS[savedAppointment.dayOfWeek]}</strong> de{' '}
                <span className="font-mono-time font-semibold text-[#3D2B24]">
                  {savedAppointment.startTime} a {savedAppointment.endTime}
                </span>{' '}
                ({savedAppointment.durationMinutes} min · {savedAppointment.modality}).
              </p>
            </div>

            <div className="bg-[#F9F6F1] border border-[#E5DCD0] rounded-2xl p-4 max-w-lg mx-auto text-left text-xs text-[#6B5146] space-y-1">
              <div>
                <strong>Adulto responsable:</strong> {savedAppointment.adultName} ({savedAppointment.adultRelationship})
              </div>
              <div>
                <strong>WhatsApp:</strong> {savedAppointment.adultWhatsapp}
              </div>
              <div>
                <strong>Vigencia 2027:</strong> {savedAppointment.validFrom} al {savedAppointment.validUntil}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href={buildWhatsAppConfirmationUrl(savedAppointment, config)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm shadow-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar confirmación por WhatsApp a la familia
              </a>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 rounded-xl bg-[#F2ECE1] hover:bg-[#E5DCD0] text-[#3D2B24] font-medium text-sm transition-colors"
              >
                Volver a la agenda
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
            {/* Bloque 1: Día, Horario y Motor de Intervalos (40 / 60 / Custom) */}
            <div className="p-4 rounded-2xl bg-[#F9F6F1] border border-[#E5DCD0] space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-semibold text-[#3D2B24] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#C97A73]" />
                  1. Configuración de Intervalo Horario (Sin grilla rígida)
                </h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-[#F5E4E2] text-[#A95B54] font-medium">
                  Cálculo dinámico inicio → fin
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Selector de Día */}
                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1.5">
                    Día de atención
                  </label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2.5 text-sm text-[#3D2B24] focus:outline-none focus:ring-2 focus:ring-[#C97A73]"
                  >
                    {ALL_DAYS.map((d) => (
                      <option key={d} value={d}>
                        {DAY_LABELS[d]} {config.activeDays.includes(d) ? '· Día activo' : '(Excepción)'}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Hora de inicio */}
                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1.5">
                    Hora de inicio
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    step={300}
                    required
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm font-mono-time text-[#3D2B24] focus:outline-none focus:ring-2 focus:ring-[#C97A73]"
                  />
                </div>

                {/* Vista previa de Hora de Fin */}
                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1.5">
                    Intervalo resultante
                  </label>
                  <div className="w-full rounded-xl border border-[#C97A73]/40 bg-[#F5E4E2]/60 px-3 py-2 text-sm font-mono-time font-semibold text-[#3D2B24] flex items-center justify-between">
                    <span>
                      {startTime} – {calculatedEndTime}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-md bg-[#C97A73] text-white">
                      {effectiveDuration} min
                    </span>
                  </div>
                </div>
              </div>

              {/* Selector de Duración: 40 min / 60 min / Personalizada */}
              <div>
                <label className="block text-xs font-medium text-[#6B5146] mb-1.5">
                  Duración de la sesión
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDurationMode('40')}
                    className={cn(
                      'px-3.5 py-2.5 rounded-xl border text-left transition-all',
                      durationMode === '40'
                        ? 'border-[#C97A73] bg-[#F5E4E2] text-[#3D2B24] shadow-xs'
                        : 'border-[#E5DCD0] bg-[#FFFDFB] text-[#6B5146] hover:bg-[#F2ECE1]/60'
                    )}
                  >
                    <div className="text-xs font-semibold">40 minutos (Estándar)</div>
                    <div className="text-[11px] opacity-80">Sesión psicopedagógica habitual</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDurationMode('60')}
                    className={cn(
                      'px-3.5 py-2.5 rounded-xl border text-left transition-all',
                      durationMode === '60'
                        ? 'border-[#C97A73] bg-[#F5E4E2] text-[#3D2B24] shadow-xs'
                        : 'border-[#E5DCD0] bg-[#FFFDFB] text-[#6B5146] hover:bg-[#F2ECE1]/60'
                    )}
                  >
                    <div className="text-xs font-semibold">60 minutos (Extendida)</div>
                    <div className="text-[11px] opacity-80">Casos especiales / evaluación</div>
                  </button>

                  <div
                    onClick={() => setDurationMode('custom')}
                    className={cn(
                      'px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-all',
                      durationMode === 'custom'
                        ? 'border-[#C97A73] bg-[#F5E4E2] text-[#3D2B24]'
                        : 'border-[#E5DCD0] bg-[#FFFDFB] text-[#6B5146]'
                    )}
                  >
                    <div>
                      <div className="text-xs font-semibold">Personalizada</div>
                      <div className="text-[11px] opacity-80">Minutos exactos</div>
                    </div>
                    <input
                      type="number"
                      min={15}
                      max={240}
                      step={5}
                      value={customDuration}
                      onChange={(e) => {
                        setDurationMode('custom');
                        setCustomDuration(Number(e.target.value));
                      }}
                      className="w-16 rounded-lg border border-[#C97A73]/50 bg-white px-2 py-1 text-center font-mono-time text-xs font-semibold text-[#3D2B24]"
                    />
                  </div>
                </div>
              </div>

              {/* Atajos rápidos a huecos disponibles del día */}
              {availableSlotsForDay.length > 0 && (
                <div>
                  <span className="block text-[11px] font-medium text-[#6B5146] mb-1.5">
                    Huecos disponibles en {DAY_LABELS[dayOfWeek]} (clic para autocompletar inicio):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {availableSlotsForDay.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          setStartTime(slot.startTime);
                          if (slot.durationMinutes === 60) setDurationMode('60');
                          else if (slot.durationMinutes === 40) setDurationMode('40');
                        }}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-mono-time border transition-colors',
                          startTime === slot.startTime
                            ? 'bg-[#3D2B24] text-white border-[#3D2B24]'
                            : 'bg-[#FFFDFB] text-[#3D2B24] border-[#E5DCD0] hover:border-[#C97A73]'
                        )}
                      >
                        {slot.startTime}–{slot.endTime} ({slot.durationMinutes}m)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Alerta en vivo de colisión o validez */}
              {overlapAnalysis.hasConflict ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold">
                      Superposición detectada en {DAY_LABELS[dayOfWeek]} ({startTime} a {calculatedEndTime}):
                    </div>
                    <ul className="list-disc list-inside space-y-0.5">
                      {overlapAnalysis.conflicts.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                    <div className="text-[11px] text-amber-800">
                      Elegí otro horario de inicio o ajustá la duración para evitar solapamientos.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Intervalo <strong>{startTime}–{calculatedEndTime}</strong> libre de superposiciones. El turno siguiente podrá iniciar a las{' '}
                      <strong className="font-mono-time">{calculatedEndTime}</strong>.
                    </span>
                  </div>
                </div>
              )}

              {overlapAnalysis.outOfBoundsWarning && (
                <div className="text-[11px] text-amber-700 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {overlapAnalysis.outOfBoundsWarning}
                </div>
              )}
            </div>

            {/* Bloque 2: Datos del Niño/Adolescente y Etapa */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[#3D2B24] flex items-center gap-2">
                <User className="w-4 h-4 text-[#C97A73]" />
                2. Datos del Niño / Adolescente
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Condición / Etapa
                  </label>
                  <select
                    value={patientType}
                    onChange={(e) => setPatientType(e.target.value as PatientType)}
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  >
                    <option value="actual">Paciente Actual (Etapa 1)</option>
                    <option value="nuevo">Paciente Nuevo (Etapa 2)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Modalidad
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setModality('presencial')}
                      className={cn(
                        'py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5',
                        modality === 'presencial'
                          ? 'bg-[#3D2B24] text-white border-[#3D2B24]'
                          : 'bg-[#FFFDFB] text-[#6B5146] border-[#E5DCD0]'
                      )}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Presencial
                    </button>
                    <button
                      type="button"
                      onClick={() => setModality('virtual')}
                      className={cn(
                        'py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5',
                        modality === 'virtual'
                          ? 'bg-[#3D2B24] text-white border-[#3D2B24]'
                          : 'bg-[#FFFDFB] text-[#6B5146] border-[#E5DCD0]'
                      )}
                    >
                      <Video className="w-3.5 h-3.5" />
                      Virtual
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Estado del turno
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  >
                    <option value="confirmado">Confirmado (Fijo 2027)</option>
                    <option value="pendiente">Pendiente de revisión</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Nombre y apellido del paciente *
                  </label>
                  <input
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="Ej: Valentín Gómez"
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Fecha de nacimiento ({ageInfo.label})
                  </label>
                  <input
                    type="date"
                    value={patientBirthDate}
                    onChange={(e) => setPatientBirthDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Año / Grado escolar (opcional)
                  </label>
                  <input
                    type="text"
                    value={schoolGrade}
                    onChange={(e) => setSchoolGrade(e.target.value)}
                    placeholder="Ej: 3° grado Primaria"
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>
              </div>
            </div>

            {/* Bloque 3: Adulto Responsable */}
            <div className="space-y-4 pt-2 border-t border-[#E5DCD0]">
              <h3 className="text-sm font-semibold text-[#3D2B24] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#C97A73]" />
                3. Datos del Adulto Responsable
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Nombre y apellido *
                  </label>
                  <input
                    type="text"
                    required
                    value={adultName}
                    onChange={(e) => setAdultName(e.target.value)}
                    placeholder="Ej: Laura Martínez"
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Vínculo
                  </label>
                  <select
                    value={adultRelationship}
                    onChange={(e) => setAdultRelationship(e.target.value as AdultRelationship)}
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  >
                    {RELATIONSHIPS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={adultWhatsapp}
                    onChange={(e) => setAdultWhatsapp(e.target.value)}
                    placeholder="Ej: 351 612-3456"
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Email (opcional)
                  </label>
                  <input
                    type="email"
                    value={adultEmail}
                    onChange={(e) => setAdultEmail(e.target.value)}
                    placeholder="familia@email.com"
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>
              </div>
            </div>

            {/* Bloque 4: Vigencia 2027, Honorarios y Notas Internas */}
            <div className="space-y-4 pt-2 border-t border-[#E5DCD0]">
              <h3 className="text-sm font-semibold text-[#3D2B24] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#C97A73]" />
                4. Vigencia Anual 2027, Honorarios y Notas Privadas
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Vigente desde
                  </label>
                  <input
                    type="date"
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Vigente hasta
                  </label>
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Honorario mensual ({formatCurrencyARS(monthlyFee)})
                  </label>
                  <input
                    type="number"
                    step={1000}
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Estado de pago
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  >
                    <option value="al_dia">Al día</option>
                    <option value="pendiente">Pendiente</option>
                    <option value="parcial">Pago parcial</option>
                    <option value="becado">Arancel diferencial / Becado</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1">
                    Motivo general de consulta (visible en ficha)
                  </label>
                  <input
                    type="text"
                    value={consultationReason}
                    onChange={(e) => setConsultationReason(e.target.value)}
                    placeholder="Ej: Seguimiento lectoescritura / continuidad 2026"
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6B5146] mb-1 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-[#C97A73]" />
                    Notas internas de la Lic. Paulina (Privado)
                  </label>
                  <input
                    type="text"
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Ej: Requiere sesión de 60 min · coordina con colegio"
                    className="w-full rounded-xl border border-[#E5DCD0] bg-[#FFFDFB] px-3 py-2 text-sm text-[#3D2B24]"
                  />
                </div>
              </div>
            </div>

            {/* Footer Botones */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5DCD0]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-[#E5DCD0] text-sm font-medium text-[#6B5146] hover:bg-[#F2ECE1] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={status === 'confirmado' && overlapAnalysis.hasConflict}
                className="px-6 py-2.5 rounded-xl bg-[#C97A73] hover:bg-[#A95B54] disabled:opacity-50 text-white text-sm font-medium shadow-sm transition-colors"
              >
                {editingAppointment ? 'Guardar Cambios' : 'Confirmar y Agendar Turno'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
