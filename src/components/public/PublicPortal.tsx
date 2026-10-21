import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Clock,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  Phone,
  Mail,
  MapPin,
  Video,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  MessageCircle,
  BellPlus,
  BookOpen,
  AlertCircle,
  Lock,
  HeartHandshake,
  GraduationCap,
} from 'lucide-react';
import { useAgenda } from '@/context/AgendaContext';
import {
  DayOfWeek,
  DAY_LABELS,
  PatientType,
  Modality,
  AdultRelationship,
  Appointment,
} from '@/types/agenda';
import { calculateAge, formatDateAR, cn } from '@/lib/utils';
import { buildFamilyToProfessionalWhatsAppUrl } from '@/lib/whatsappAndExport';
import { PrivacyNoticeModal } from './PrivacyNoticeModal';
import { WaitlistModal } from './WaitlistModal';
import { SlotPickerGrid, SelectedPublicSlot } from './SlotPickerGrid';

interface PublicPortalProps {
  onSwitchToAdmin?: () => void;
}

type PortalStep = 'welcome' | 'form' | 'slots' | 'receipt';

const ADULT_RELATIONSHIPS: AdultRelationship[] = [
  'Madre',
  'Padre',
  'Tutor/a legal',
  'Otro',
];

export const PublicPortal: React.FC<PublicPortalProps> = ({ onSwitchToAdmin }) => {
  const { config, submitFamilyRequest } = useAgenda();

  const [step, setStep] = useState<PortalStep>('welcome');
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isWaitlistOpen, setIsWaitlistOpen] = useState(false);

  // Estado del formulario Pantalla B
  const [patientType, setPatientType] = useState<PatientType>('actual');
  const [keepHabitualSchedule, setKeepHabitualSchedule] = useState<boolean>(true);
  const [previousScheduleNote, setPreviousScheduleNote] = useState<string>('');
  const [patientName, setPatientName] = useState<string>('');
  const [patientBirthDate, setPatientBirthDate] = useState<string>('');
  const [schoolGrade, setSchoolGrade] = useState<string>('');
  const [modality, setModality] = useState<Modality>(
    config.allowedModalities.includes('presencial') ? 'presencial' : 'virtual'
  );
  const [consultationReason, setConsultationReason] = useState<string>('');
  const [adultName, setAdultName] = useState<string>('');
  const [adultRelationship, setAdultRelationship] =
    useState<AdultRelationship>('Madre');
  const [adultWhatsapp, setAdultWhatsapp] = useState<string>('');
  const [adultEmail, setAdultEmail] = useState<string>('');
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean>(false);

  // Estado de selección de turno Pantalla C
  const defaultDay: DayOfWeek =
    config.activeDays.length > 0 ? config.activeDays[0] : 'lunes';
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(defaultDay);
  const [selectedSlot, setSelectedSlot] = useState<SelectedPublicSlot | null>(null);
  const [requestedDurationFilter, setRequestedDurationFilter] = useState<
    number | undefined
  >(undefined);

  // Mensajes de validación y comprobante final
  const [formError, setFormError] = useState<string | null>(null);
  const [createdAppointment, setCreatedAppointment] = useState<Appointment | null>(
    null
  );

  const ageInfo = useMemo(() => {
    if (!patientBirthDate) return null;
    return calculateAge(patientBirthDate);
  }, [patientBirthDate]);

  const stageBanner = useMemo(() => {
    if (config.bookingStage === 'stage_1_current') {
      return {
        badge: 'Etapa 1 Activa · Continuidad',
        title: 'Prioridad para Pacientes Actuales',
        description:
          'En esta primera instancia organizamos la continuidad de los niños y adolescentes que ya asisten al espacio. Las familias que consultan por primera vez pueden anotarse en la Lista de Espera Prioritaria 2027.',
      };
    }
    if (config.bookingStage === 'stage_2_all') {
      return {
        badge: 'Etapa 2 Activa · Inscripción Abierta',
        title: 'Turnos Abiertos para Pacientes Actuales y Nuevos Ingresos',
        description:
          'Se encuentran habilitados los horarios disponibles del ciclo 2027 tanto para continuidad como para admisiones y primera vez.',
      };
    }
    return {
      badge: 'Cupos en Revisión · Lista de Espera',
      title: 'Inscripción en Lista de Espera Prioritaria 2027',
      description:
        'Actualmente los horarios fijos se encuentran en proceso de asignación. Podés registrar tus días y franjas posibles en la Lista de Espera.',
    };
  }, [config.bookingStage]);

  const validateStepB = (): boolean => {
    setFormError(null);

    if (!patientName.trim()) {
      setFormError('Por favor ingresá el nombre y apellido del niño, niña o adolescente.');
      return false;
    }
    if (!patientBirthDate) {
      setFormError('Por favor seleccioná la fecha de nacimiento del paciente.');
      return false;
    }
    if (!adultName.trim()) {
      setFormError('Por favor ingresá el nombre y apellido del adulto responsable.');
      return false;
    }
    if (!adultWhatsapp.trim() || adultWhatsapp.replace(/\D/g, '').length < 8) {
      setFormError('Por favor ingresá un teléfono con WhatsApp válido (mínimo 8 dígitos).');
      return false;
    }
    if (!privacyAccepted) {
      setFormError(
        'Debés leer y aceptar el Aviso de Privacidad y Confidencialidad para continuar.'
      );
      return false;
    }
    return true;
  };

  const handleContinueToSlots = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStepB()) return;
    setStep('slots');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmSlotRequest = () => {
    setFormError(null);
    if (!selectedSlot) {
      setFormError('Seleccioná un horario disponible de la grilla para continuar.');
      return;
    }

    const response = submitFamilyRequest({
      dayOfWeek: selectedSlot.dayOfWeek,
      startTime: selectedSlot.startTime,
      durationMinutes: selectedSlot.durationMinutes,
      patientType,
      keepHabitualSchedule:
        patientType === 'actual' ? keepHabitualSchedule : false,
      previousScheduleNote:
        patientType === 'actual' && previousScheduleNote.trim()
          ? previousScheduleNote.trim()
          : undefined,
      patientName: patientName.trim(),
      patientBirthDate,
      schoolGrade: schoolGrade.trim() || undefined,
      modality,
      consultationReason: consultationReason.trim() || undefined,
      adultName: adultName.trim(),
      adultRelationship,
      adultWhatsapp: adultWhatsapp.trim(),
      adultEmail: adultEmail.trim() || undefined,
      privacyAccepted,
      validFrom: config.periodStartDate,
      validUntil: config.periodEndDate,
    });

    if (!response.success || !response.appointment) {
      setFormError(
        response.error ||
          'El horario seleccionado ya no está disponible. Por favor elegí otra opción.'
      );
      return;
    }

    setCreatedAppointment(response.appointment);
    setStep('receipt');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetFlow = () => {
    setSelectedSlot(null);
    setCreatedAppointment(null);
    setFormError(null);
    setStep('welcome');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F9F6F1] text-[#3D2B24] flex flex-col">
      {/* Barra superior cálida */}
      <header className="sticky top-0 z-30 bg-[#FFFDFB]/95 backdrop-blur-md border-b border-[#E6DDD1]">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F5E4E2] border border-[#C97A73]/30 flex items-center justify-center text-[#C97A73] font-bold text-base shadow-2xs">
              PA
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-[#3D2B24] leading-tight">
                {config.professionalName}
              </h1>
              <p className="text-xs text-[#6B5146]">
                {config.specialty} ·{' '}
                <span className="font-semibold text-[#C97A73]">
                  {config.licenseNumber}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPrivacyOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F9F6F1] hover:bg-[#F2ECE1] border border-[#E6DDD1] text-xs font-medium text-[#6B5146] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#C97A73]" />
              <span className="hidden sm:inline">Privacidad</span>
            </button>

            {onSwitchToAdmin && (
              <button
                type="button"
                onClick={onSwitchToAdmin}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F2ECE1] hover:bg-[#E6DDD1] text-xs font-semibold text-[#3D2B24] transition-colors cursor-pointer"
                title="Acceso exclusivo para la profesional"
              >
                <Lock className="w-3.5 h-3.5 text-[#6B5146]" />
                <span>Acceso Profesional</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Contenido principal Mobile-First */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8">
        {/* Indicador de pasos cuando está en el formulario o grilla */}
        {(step === 'form' || step === 'slots') && (
          <div className="mb-6 bg-[#FFFDFB] p-4 rounded-2xl border border-[#E6DDD1] shadow-2xs">
            <div className="flex items-center justify-between text-xs font-semibold text-[#6B5146] mb-2">
              <span className={cn(step === 'form' && 'text-[#C97A73] font-bold')}>
                1. Datos de la Familia
              </span>
              <span className={cn(step === 'slots' && 'text-[#C97A73] font-bold')}>
                2. Selección de Turno Fijo
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#F2ECE1] overflow-hidden">
              <div
                className="h-full bg-[#C97A73] transition-all duration-300 rounded-full"
                style={{ width: step === 'form' ? '50%' : '100%' }}
              />
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          {/* =========================================================
              PANTALLA A: BIENVENIDA E INFORMACIÓN DEL CICLO 2027
             ========================================================= */}
          {step === 'welcome' && (
            <motion.section
              key="screen-a"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              {/* Hero Card Institucional */}
              <div className="rounded-3xl bg-[#FFFDFB] border border-[#E6DDD1] shadow-sm overflow-hidden">
                <div className="bg-linear-to-r from-[#F5E4E2]/80 via-[#F9F6F1] to-[#F2ECE1] px-6 py-6 sm:px-8 sm:py-8 border-b border-[#E6DDD1]">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDFB] border border-[#C97A73]/30 text-xs font-semibold text-[#C97A73] shadow-2xs mb-3">
                    <Sparkles className="w-3.5 h-3.5" />
                    Agenda Anual Psicopedagógica · Ciclo 2027
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#3D2B24] tracking-tight leading-snug">
                    Bienvenidos al Portal de Turnos de la {config.professionalName}
                  </h2>
                  <p className="mt-2 text-sm sm:text-base text-[#6B5146] leading-relaxed">
                    Espacio de acompañamiento psicopedagógico para niños, niñas,
                    adolescentes y sus familias ({config.licenseNumber}).
                  </p>
                </div>

                {/* Estado de Etapa Activa (Etapa 1 / Etapa 2 / Lista de espera) */}
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#F9F6F1] border border-[#C97A73]/35 flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#F5E4E2] text-[#C97A73] flex items-center justify-center shrink-0 mt-0.5">
                      <HeartHandshake className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#C97A73]">
                        {stageBanner.badge}
                      </span>
                      <h3 className="text-base font-bold text-[#3D2B24]">
                        {stageBanner.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#6B5146] leading-relaxed">
                        {stageBanner.description}
                      </p>
                    </div>
                  </div>

                  {/* Tarjetas informativas del ciclo 2027 */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="p-4 rounded-2xl bg-[#F9F6F1] border border-[#E6DDD1] space-y-1">
                      <div className="flex items-center gap-2 text-[#C97A73] font-semibold text-xs uppercase tracking-wider">
                        <Calendar className="w-4 h-4" />
                        <span>Días de Atención</span>
                      </div>
                      <p className="text-sm font-bold text-[#3D2B24]">
                        {config.activeDays.map((d) => DAY_LABELS[d]).join(', ')}
                      </p>
                      <p className="text-xs text-[#6B5146]">
                        Franja de {config.dayStartTime} a {config.dayEndTime} hs
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#F9F6F1] border border-[#E6DDD1] space-y-1">
                      <div className="flex items-center gap-2 text-[#C97A73] font-semibold text-xs uppercase tracking-wider">
                        <Clock className="w-4 h-4" />
                        <span>Duración de Sesión</span>
                      </div>
                      <p className="text-sm font-bold text-[#3D2B24]">
                        {config.defaultDurationMinutes} minutos fijos
                      </p>
                      <p className="text-xs text-[#6B5146]">
                        Y bloques especiales de 60 min según indicación
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#F9F6F1] border border-[#E6DDD1] space-y-1">
                      <div className="flex items-center gap-2 text-[#C97A73] font-semibold text-xs uppercase tracking-wider">
                        <MapPin className="w-4 h-4" />
                        <span>Vigencia Anual 2027</span>
                      </div>
                      <p className="text-sm font-bold text-[#3D2B24]">
                        {formatDateAR(config.periodStartDate)} al{' '}
                        {formatDateAR(config.periodEndDate)}
                      </p>
                      <p className="text-xs text-[#6B5146] truncate">
                        {config.clinicAddress}
                      </p>
                    </div>
                  </div>

                  {/* Sello de confidencialidad de menores */}
                  <div className="p-4 rounded-2xl bg-[#FFFDFB] border border-[#E6DDD1] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <ShieldCheck className="w-5 h-5 text-[#C97A73] shrink-0 mt-0.5" />
                      <p className="text-xs sm:text-sm text-[#6B5146]">
                        <strong className="text-[#3D2B24]">
                          Privacidad protegida (Ley 25.326):
                        </strong>{' '}
                        No solicitamos diagnósticos clínicos por este medio y ninguna familia
                        puede ver los horarios ocupados por otros pacientes.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPrivacyOpen(true)}
                      className="text-xs font-semibold text-[#C97A73] hover:underline shrink-0 cursor-pointer"
                    >
                      Leer aviso completo
                    </button>
                  </div>

                  {/* Botones de acción principal Mobile-First */}
                  <div className="pt-2 flex flex-col sm:flex-row gap-3">
                    {config.bookingStage !== 'waitlist_only' && (
                      <button
                        type="button"
                        onClick={() => {
                          setStep('form');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-[#C97A73] hover:bg-[#b56962] text-white text-base font-bold shadow-md transition-all cursor-pointer"
                      >
                        <span>Solicitar Turno Fijo 2027</span>
                        <ArrowRight className="w-5 h-5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsWaitlistOpen(true)}
                      className="inline-flex items-center justify-center gap-2 px-5 py-4 rounded-2xl bg-[#F2ECE1] hover:bg-[#E6DDD1] text-[#3D2B24] text-sm sm:text-base font-semibold transition-all cursor-pointer"
                    >
                      <BellPlus className="w-5 h-5 text-[#C97A73]" />
                      <span>Anotarme en Lista de Espera</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* =========================================================
              PANTALLA B: FORMULARIO DE ADULTO RESPONSABLE Y PACIENTE
             ========================================================= */}
          {step === 'form' && (
            <motion.section
              key="screen-b"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.25 }}
            >
              <form
                onSubmit={handleContinueToSlots}
                className="rounded-3xl bg-[#FFFDFB] border border-[#E6DDD1] shadow-sm p-5 sm:p-8 space-y-6"
              >
                <div className="flex items-center justify-between border-b border-[#E6DDD1] pb-4">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#C97A73]">
                      Paso 1 de 2
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#3D2B24]">
                      Datos del Paciente y Adulto Responsable
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('welcome')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#6B5146] hover:bg-[#F2ECE1] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Volver
                  </button>
                </div>

                {formError && (
                  <div className="p-4 rounded-2xl bg-[#F5E4E2] border border-[#C97A73] flex items-start gap-2.5 text-xs sm:text-sm text-[#3D2B24] font-medium">
                    <AlertCircle className="w-5 h-5 text-[#C97A73] shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* 1. Condición del paciente (Etapa 1 / Etapa 2) */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#6B5146]">
                    1. Condición para el Ciclo 2027 *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPatientType('actual')}
                      className={cn(
                        'p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3',
                        patientType === 'actual'
                          ? 'bg-[#F5E4E2]/60 border-2 border-[#C97A73] shadow-2xs'
                          : 'bg-[#F9F6F1] border-[#E6DDD1] hover:bg-[#F2ECE1]/70'
                      )}
                    >
                      <div>
                        <p className="font-bold text-sm sm:text-base text-[#3D2B24]">
                          Paciente actual (Continuidad)
                        </p>
                        <p className="text-xs text-[#6B5146] mt-0.5">
                          Ya asiste al consultorio y renueva su espacio para 2027.
                        </p>
                      </div>
                      <CheckCircle2
                        className={cn(
                          'w-5 h-5 shrink-0',
                          patientType === 'actual' ? 'text-[#C97A73]' : 'text-[#D8CBC0]'
                        )}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPatientType('nuevo')}
                      className={cn(
                        'p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3',
                        patientType === 'nuevo'
                          ? 'bg-[#F5E4E2]/60 border-2 border-[#C97A73] shadow-2xs'
                          : 'bg-[#F9F6F1] border-[#E6DDD1] hover:bg-[#F2ECE1]/70'
                      )}
                    >
                      <div>
                        <p className="font-bold text-sm sm:text-base text-[#3D2B24]">
                          Primera vez / Nuevo paciente
                        </p>
                        <p className="text-xs text-[#6B5146] mt-0.5">
                          Solicita admisión o inicia tratamiento psicopedagógico en 2027.
                        </p>
                      </div>
                      <CheckCircle2
                        className={cn(
                          'w-5 h-5 shrink-0',
                          patientType === 'nuevo' ? 'text-[#C97A73]' : 'text-[#D8CBC0]'
                        )}
                      />
                    </button>
                  </div>

                  {/* Aviso si está en Etapa 1 y elige Primera vez */}
                  {config.bookingStage === 'stage_1_current' && patientType === 'nuevo' && (
                    <div className="p-4 rounded-2xl bg-[#F5E4E2]/60 border border-[#C97A73]/50 space-y-2.5">
                      <p className="text-xs sm:text-sm text-[#3D2B24]">
                        <strong>Nota sobre la Etapa 1:</strong> En este momento tienen
                        prioridad los pacientes actuales para conservar su turno. Te
                        recomendamos anotarte en la{' '}
                        <strong>Lista de Espera Prioritaria 2027</strong> o continuar si la
                        Lic. Paulina ya te indicó elegir un horario.
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsWaitlistOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C97A73] text-white text-xs font-semibold cursor-pointer"
                      >
                        <BellPlus className="w-3.5 h-3.5" />
                        Anotarme en Lista de Espera Prioritaria
                      </button>
                    </div>
                  )}

                  {/* Opciones de continuidad para paciente actual */}
                  {patientType === 'actual' && (
                    <div className="p-4 rounded-2xl bg-[#F9F6F1] border border-[#E6DDD1] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-[#3D2B24]">
                          ¿Deseás conservar o priorizar el horario habitual que venían
                          teniendo?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setKeepHabitualSchedule(true)}
                            className={cn(
                              'px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                              keepHabitualSchedule
                                ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24]'
                                : 'bg-[#FFFDFB] text-[#6B5146] border-[#E6DDD1]'
                            )}
                          >
                            Sí, conservar o similar
                          </button>
                          <button
                            type="button"
                            onClick={() => setKeepHabitualSchedule(false)}
                            className={cn(
                              'px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                              !keepHabitualSchedule
                                ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24]'
                                : 'bg-[#FFFDFB] text-[#6B5146] border-[#E6DDD1]'
                            )}
                          >
                            Necesito cambiar de horario
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#6B5146] mb-1">
                          Recordanos brevemente tu horario anterior o preferencia (opcional):
                        </label>
                        <input
                          type="text"
                          value={previousScheduleNote}
                          onChange={(e) => setPreviousScheduleNote(e.target.value)}
                          placeholder="Ej. Asistía los miércoles a las 15:20 hs"
                          className="w-full px-3.5 py-2 rounded-xl bg-[#FFFDFB] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Datos del niño, niña o adolescente */}
                <div className="space-y-4 pt-2 border-t border-[#E6DDD1]">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-[#C97A73]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[#6B5146]">
                      2. Datos del Niño, Niña o Adolescente
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1.5">
                        Nombre y apellido del paciente *
                      </label>
                      <input
                        type="text"
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        placeholder="Ej. Sofía Martínez"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                        required
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-[#3D2B24]">
                          Fecha de nacimiento *
                        </label>
                        {ageInfo && ageInfo.label !== 'Sin fecha' && (
                          <span className="text-xs font-bold text-[#C97A73] bg-[#F5E4E2]/70 px-2 py-0.5 rounded-full">
                            Edad: {ageInfo.label}
                          </span>
                        )}
                      </div>
                      <input
                        type="date"
                        value={patientBirthDate}
                        onChange={(e) => setPatientBirthDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1.5">
                        Sala / Grado / Año escolar y turno (opcional)
                      </label>
                      <div className="relative">
                        <GraduationCap className="w-4 h-4 text-[#6B5146] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={schoolGrade}
                          onChange={(e) => setSchoolGrade(e.target.value)}
                          placeholder="Ej. 4.° grado · Turno Mañana"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1.5">
                        Modalidad de atención *
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setModality('presencial')}
                          className={cn(
                            'py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                            modality === 'presencial'
                              ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24]'
                              : 'bg-[#F9F6F1] text-[#6B5146] border-[#E6DDD1]'
                          )}
                        >
                          <MapPin className="w-4 h-4" />
                          <span>Presencial</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setModality('virtual')}
                          className={cn(
                            'py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                            modality === 'virtual'
                              ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24]'
                              : 'bg-[#F9F6F1] text-[#6B5146] border-[#E6DDD1]'
                          )}
                        >
                          <Video className="w-4 h-4" />
                          <span>Virtual</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#3D2B24] mb-1">
                      Comentario general o aclaración de organización familiar (opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={consultationReason}
                      onChange={(e) => setConsultationReason(e.target.value)}
                      placeholder="Ej. Preferimos después de las 15:20 hs por el horario de salida escolar..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                    />
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] sm:text-xs text-[#6B5146] bg-[#F5E4E2]/45 px-3 py-1.5 rounded-xl border border-[#C97A73]/25">
                      <Lock className="w-3.5 h-3.5 text-[#C97A73] shrink-0" />
                      <span>
                        <strong>Importante:</strong> Para cuidar la privacidad del menor, no
                        incluyas diagnósticos clínicos ni informes psicopedagógicos aquí.
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Datos del Adulto Responsable */}
                <div className="space-y-4 pt-2 border-t border-[#E6DDD1]">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#C97A73]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[#6B5146]">
                      3. Datos del Adulto Responsable
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1.5">
                        Nombre y apellido del adulto *
                      </label>
                      <input
                        type="text"
                        value={adultName}
                        onChange={(e) => setAdultName(e.target.value)}
                        placeholder="Ej. Mariana López"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1.5">
                        Vínculo con el paciente *
                      </label>
                      <select
                        value={adultRelationship}
                        onChange={(e) =>
                          setAdultRelationship(e.target.value as AdultRelationship)
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                      >
                        {ADULT_RELATIONSHIPS.map((rel) => (
                          <option key={rel} value={rel}>
                            {rel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1.5">
                        Teléfono / WhatsApp de contacto *
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#6B5146] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={adultWhatsapp}
                          onChange={(e) => setAdultWhatsapp(e.target.value)}
                          placeholder="Ej. 351 5123456"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1.5">
                        Correo electrónico (opcional)
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#6B5146] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          value={adultEmail}
                          onChange={(e) => setAdultEmail(e.target.value)}
                          placeholder="familia@ejemplo.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Consentimiento de Privacidad */}
                <div className="pt-2 border-t border-[#E6DDD1]">
                  <label className="flex items-start gap-3 p-4 rounded-2xl bg-[#F9F6F1] border border-[#E6DDD1] cursor-pointer hover:bg-[#F2ECE1]/60 transition-colors">
                    <input
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-[#C97A73] rounded-sm shrink-0"
                    />
                    <span className="text-xs sm:text-sm text-[#3D2B24] leading-relaxed">
                      Confirmo que soy el adulto responsable de{' '}
                      <strong>{patientName.trim() || 'el/la paciente'}</strong> y acepto el{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setIsPrivacyOpen(true);
                        }}
                        className="font-bold text-[#C97A73] underline cursor-pointer"
                      >
                        Aviso de Privacidad y Confidencialidad (Ley 25.326)
                      </button>
                      .
                    </span>
                  </label>
                </div>

                {/* Botón Continuar a Selección de Horario */}
                <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setIsWaitlistOpen(true)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-[#D8CBC0] text-xs sm:text-sm font-semibold text-[#6B5146] hover:bg-[#F2ECE1] transition-colors cursor-pointer"
                  >
                    <BellPlus className="w-4 h-4 text-[#C97A73]" />
                    Ir directo a Lista de Espera
                  </button>

                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-[#C97A73] hover:bg-[#b56962] text-white text-sm sm:text-base font-bold shadow-md transition-all cursor-pointer"
                  >
                    <span>Ver Horarios Disponibles</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </motion.section>
          )}

          {/* =========================================================
              PANTALLA C: SELECCIÓN DE TURNO SEMANAL FIJO (SlotPickerGrid)
             ========================================================= */}
          {step === 'slots' && (
            <motion.section
              key="screen-c"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.25 }}
              className="rounded-3xl bg-[#FFFDFB] border border-[#E6DDD1] shadow-sm p-5 sm:p-8 space-y-6"
            >
              <div className="flex items-center justify-between border-b border-[#E6DDD1] pb-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C97A73]">
                    Paso 2 de 2 · Turno Fijo Semanal 2027
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#3D2B24]">
                    Elegí el Día y Horario Disponible
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#6B5146] hover:bg-[#F2ECE1] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Editar datos
                </button>
              </div>

              {/* Resumen compacto del paciente */}
              <div className="p-3.5 rounded-2xl bg-[#F9F6F1] border border-[#E6DDD1] flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#C97A73]" />
                  <span>
                    Paciente: <strong className="text-[#3D2B24]">{patientName}</strong> (
                    {patientType === 'actual' ? 'Continuidad' : 'Primera vez'} ·{' '}
                    {modality === 'presencial' ? 'Presencial' : 'Virtual'})
                  </span>
                </div>
                <span className="text-xs text-[#6B5146]">
                  Adulto: <strong className="text-[#3D2B24]">{adultName}</strong>
                </span>
              </div>

              {/* Selector opcional de duración (40 min estándar vs ver todos incl. 60 min) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FFFDFB] p-3.5 rounded-2xl border border-[#F2ECE1]">
                <span className="text-xs font-semibold text-[#6B5146]">
                  Duración de sesión indicada por la profesional:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRequestedDurationFilter(undefined);
                      setSelectedSlot(null);
                    }}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                      requestedDurationFilter === undefined
                        ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24]'
                        : 'bg-[#F9F6F1] text-[#6B5146] border-[#E6DDD1]'
                    )}
                  >
                    Ver todos (40 y 60 min)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestedDurationFilter(40);
                      setSelectedSlot(null);
                    }}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                      requestedDurationFilter === 40
                        ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24]'
                        : 'bg-[#F9F6F1] text-[#6B5146] border-[#E6DDD1]'
                    )}
                  >
                    Solo 40 min
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestedDurationFilter(60);
                      setSelectedSlot(null);
                    }}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                      requestedDurationFilter === 60
                        ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24]'
                        : 'bg-[#F9F6F1] text-[#6B5146] border-[#E6DDD1]'
                    )}
                  >
                    Sesión 60 min
                  </button>
                </div>
              </div>

              {formError && (
                <div className="p-4 rounded-2xl bg-[#F5E4E2] border border-[#C97A73] flex items-start gap-2.5 text-xs sm:text-sm text-[#3D2B24] font-medium">
                  <AlertCircle className="w-5 h-5 text-[#C97A73] shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Grilla pública sin datos de otros pacientes */}
              <SlotPickerGrid
                selectedDay={selectedDay}
                onSelectDay={(day) => {
                  setSelectedDay(day);
                }}
                selectedSlot={selectedSlot}
                onSelectSlot={(slot) => {
                  setSelectedSlot(slot);
                  setFormError(null);
                }}
                onOpenWaitlist={() => setIsWaitlistOpen(true)}
                requestedDuration={requestedDurationFilter}
              />

              {/* Tarjeta de confirmación de horario seleccionado */}
              {selectedSlot && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-5 rounded-2xl bg-[#F5E4E2]/55 border-2 border-[#C97A73] space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#C97A73]">
                        Turno Semanal Seleccionado
                      </span>
                      <h3 className="text-lg font-bold text-[#3D2B24]">
                        Todos los {DAY_LABELS[selectedSlot.dayOfWeek]} de{' '}
                        {selectedSlot.startTime} a {selectedSlot.endTime} hs (
                        {selectedSlot.durationMinutes} min)
                      </h3>
                      <p className="text-xs text-[#6B5146]">
                        Vigencia ciclo lectivo: {formatDateAR(config.periodStartDate)} al{' '}
                        {formatDateAR(config.periodEndDate)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleConfirmSlotRequest}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#C97A73] hover:bg-[#b56962] text-white text-sm sm:text-base font-bold shadow-md transition-all cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Confirmar Solicitud 2027</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </motion.section>
          )}

          {/* =========================================================
              COMPROBANTE FINAL DE SOLICITUD
             ========================================================= */}
          {step === 'receipt' && createdAppointment && (
            <motion.section
              key="screen-receipt"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              className="rounded-3xl bg-[#FFFDFB] border border-[#E6DDD1] shadow-md p-6 sm:p-8 space-y-6 text-center"
            >
              <div className="w-16 h-16 rounded-3xl bg-[#F5E4E2] text-[#C97A73] flex items-center justify-center mx-auto shadow-xs">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div className="space-y-2">
                <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#C97A73] bg-[#F5E4E2]/70 px-3 py-1 rounded-full">
                  {createdAppointment.status === 'confirmado'
                    ? 'Turno Fijo Confirmado'
                    : 'Solicitud Recibida · Pendiente de Confirmación'}
                </span>
                <h2 className="text-2xl font-bold text-[#3D2B24]">
                  ¡Muchas gracias, {createdAppointment.adultName}!
                </h2>
                <p className="text-sm text-[#6B5146] max-w-lg mx-auto leading-relaxed">
                  {createdAppointment.status === 'confirmado'
                    ? `El turno fijo semanal 2027 de ${createdAppointment.patientName} quedó confirmado en la agenda.`
                    : `Registramos la solicitud de turno fijo semanal 2027 para ${createdAppointment.patientName}. La Lic. María Paulina Arias revisará la solicitud y te confirmará por WhatsApp.`}
                </p>
              </div>

              {/* Comprobante estructurado */}
              <div className="max-w-lg mx-auto rounded-2xl bg-[#F9F6F1] border border-[#E6DDD1] p-5 text-left space-y-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between border-b border-[#E6DDD1] pb-2.5">
                  <span className="font-semibold text-[#6B5146]">Paciente:</span>
                  <span className="font-bold text-[#3D2B24]">
                    {createdAppointment.patientName}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-[#E6DDD1] pb-2.5">
                  <span className="font-semibold text-[#6B5146]">Día fijo semanal:</span>
                  <span className="font-bold text-[#3D2B24]">
                    {DAY_LABELS[createdAppointment.dayOfWeek]}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-[#E6DDD1] pb-2.5">
                  <span className="font-semibold text-[#6B5146]">Horario reservado:</span>
                  <span className="font-bold text-[#C97A73]">
                    {createdAppointment.startTime} a {createdAppointment.endTime} hs (
                    {createdAppointment.durationMinutes} min)
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-[#E6DDD1] pb-2.5">
                  <span className="font-semibold text-[#6B5146]">Modalidad:</span>
                  <span className="font-medium text-[#3D2B24]">
                    {createdAppointment.modality === 'presencial'
                      ? `Presencial (${config.clinicAddress})`
                      : 'Encuentro Virtual'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#6B5146]">Vigencia 2027:</span>
                  <span className="text-[#3D2B24]">
                    {formatDateAR(createdAppointment.validFrom)} al{' '}
                    {formatDateAR(createdAppointment.validUntil)}
                  </span>
                </div>
              </div>

              <div className="max-w-lg mx-auto flex flex-col sm:flex-row gap-3 pt-2">
                <a
                  href={buildFamilyToProfessionalWhatsAppUrl(createdAppointment, config)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#C97A73] hover:bg-[#b56962] text-white text-sm sm:text-base font-bold shadow-md transition-colors"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>Enviar comprobante por WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleResetFlow}
                  className="px-5 py-3.5 rounded-2xl border border-[#D8CBC0] text-sm font-semibold text-[#6B5146] hover:bg-[#F2ECE1] transition-colors cursor-pointer"
                >
                  Volver al inicio
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Pie de página institucional */}
      <footer className="mt-auto border-t border-[#E6DDD1] bg-[#FFFDFB] py-5 px-4">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6B5146]">
          <p>
            <strong>{config.professionalName}</strong> · {config.specialty} (
            {config.licenseNumber})
          </p>
          <button
            type="button"
            onClick={() => setIsPrivacyOpen(true)}
            className="text-[#C97A73] hover:underline font-medium cursor-pointer"
          >
            Aviso de Privacidad y Protección de Datos (Ley 25.326)
          </button>
        </div>
      </footer>

      {/* Modal de Aviso de Privacidad */}
      <PrivacyNoticeModal
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
        onAccept={() => setPrivacyAccepted(true)}
      />

      {/* Modal de Lista de Espera Prioritaria */}
      <WaitlistModal
        isOpen={isWaitlistOpen}
        onClose={() => setIsWaitlistOpen(false)}
        prefillData={{
          patientName,
          patientBirthDate,
          patientType,
          adultName,
          adultRelationship,
          adultWhatsapp,
          adultEmail,
          modality,
          requestedDuration:
            requestedDurationFilter ?? config.defaultDurationMinutes,
          consultationReason,
        }}
      />
    </div>
  );
};
