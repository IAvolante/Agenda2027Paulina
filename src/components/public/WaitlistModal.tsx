import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  Calendar,
  CheckCircle2,
  X,
  Sparkles,
  User,
  Phone,
  ShieldAlert,
  MessageCircle,
} from 'lucide-react';
import { useAgenda } from '@/context/AgendaContext';
import {
  DayOfWeek,
  DAY_LABELS,
  PatientType,
  Modality,
  AdultRelationship,
  WaitlistEntry,
} from '@/types/agenda';
import { calculateAge, cn } from '@/lib/utils';

export interface WaitlistPrefillData {
  patientName?: string;
  patientBirthDate?: string;
  patientType?: PatientType;
  adultName?: string;
  adultRelationship?: AdultRelationship;
  adultWhatsapp?: string;
  adultEmail?: string;
  modality?: Modality;
  requestedDuration?: number;
  consultationReason?: string;
}

interface WaitlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefillData?: WaitlistPrefillData;
  onSuccess?: (entry: WaitlistEntry) => void;
}

const TIME_RANGE_OPTIONS = [
  '14:00 a 16:00',
  '16:00 a 18:00',
  '18:00 a 20:00',
  'Cualquier horario de 14:00 a 20:00',
];

const RELATIONSHIP_OPTIONS: AdultRelationship[] = [
  'Madre',
  'Padre',
  'Tutor/a legal',
  'Otro',
];

export const WaitlistModal: React.FC<WaitlistModalProps> = ({
  isOpen,
  onClose,
  prefillData,
  onSuccess,
}) => {
  const { config, submitWaitlistEntry } = useAgenda();

  const [patientName, setPatientName] = useState(prefillData?.patientName ?? '');
  const [patientBirthDate, setPatientBirthDate] = useState(
    prefillData?.patientBirthDate ?? ''
  );
  const [patientType, setPatientType] = useState<PatientType>(
    prefillData?.patientType ?? 'actual'
  );
  const [adultName, setAdultName] = useState(prefillData?.adultName ?? '');
  const [adultRelationship, setAdultRelationship] = useState<AdultRelationship>(
    prefillData?.adultRelationship ?? 'Madre'
  );
  const [adultWhatsapp, setAdultWhatsapp] = useState(
    prefillData?.adultWhatsapp ?? ''
  );
  const [adultEmail, setAdultEmail] = useState(prefillData?.adultEmail ?? '');
  const [modality, setModality] = useState<Modality>(
    prefillData?.modality ?? 'presencial'
  );
  const [preferredDays, setPreferredDays] = useState<DayOfWeek[]>(
    config.activeDays.length > 0 ? [...config.activeDays] : ['lunes', 'miercoles', 'viernes']
  );
  const [preferredTimeRange, setPreferredTimeRange] = useState<string>(
    TIME_RANGE_OPTIONS[3]
  );
  const [requestedDuration, setRequestedDuration] = useState<number>(
    prefillData?.requestedDuration ?? config.defaultDurationMinutes ?? 40
  );
  const [consultationReason, setConsultationReason] = useState(
    prefillData?.consultationReason ?? ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdEntry, setCreatedEntry] = useState<WaitlistEntry | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPatientName(prefillData?.patientName ?? '');
      setPatientBirthDate(prefillData?.patientBirthDate ?? '');
      setPatientType(prefillData?.patientType ?? 'actual');
      setAdultName(prefillData?.adultName ?? '');
      setAdultRelationship(prefillData?.adultRelationship ?? 'Madre');
      setAdultWhatsapp(prefillData?.adultWhatsapp ?? '');
      setAdultEmail(prefillData?.adultEmail ?? '');
      setModality(prefillData?.modality ?? 'presencial');
      setRequestedDuration(
        prefillData?.requestedDuration ?? config.defaultDurationMinutes ?? 40
      );
      setConsultationReason(prefillData?.consultationReason ?? '');
      setErrorMsg(null);
      setCreatedEntry(null);
    }
  }, [isOpen, prefillData, config.defaultDurationMinutes]);

  const toggleDay = (day: DayOfWeek) => {
    setPreferredDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!adultName.trim()) {
      setErrorMsg('Por favor ingresá el nombre y apellido del adulto responsable.');
      return;
    }
    if (!adultWhatsapp.trim() || adultWhatsapp.replace(/\D/g, '').length < 8) {
      setErrorMsg('Por favor ingresá un número de WhatsApp válido de contacto.');
      return;
    }
    if (!patientName.trim()) {
      setErrorMsg('Por favor ingresá el nombre y apellido del niño, niña o adolescente.');
      return;
    }
    if (!patientBirthDate) {
      setErrorMsg('Por favor indicá la fecha de nacimiento del paciente.');
      return;
    }
    if (preferredDays.length === 0) {
      setErrorMsg('Seleccioná al menos un día posible (Lunes, Miércoles o Viernes).');
      return;
    }

    const entry = submitWaitlistEntry({
      patientName: patientName.trim(),
      patientBirthDate,
      patientType,
      adultName: adultName.trim(),
      adultRelationship,
      adultWhatsapp: adultWhatsapp.trim(),
      adultEmail: adultEmail.trim() || undefined,
      modality,
      preferredDays,
      preferredTimeRange,
      requestedDuration,
      consultationReason: consultationReason.trim() || undefined,
      priority: patientType === 'actual' ? 'alta' : 'normal',
    });

    setCreatedEntry(entry);
    if (onSuccess) {
      onSuccess(entry);
    }
  };

  const ageInfo = patientBirthDate ? calculateAge(patientBirthDate) : null;

  const buildWaitlistWhatsAppLink = (entry: WaitlistEntry) => {
    const cleanPhone = config.professionalWhatsapp.replace(/\D/g, '');
    const daysText = entry.preferredDays.map((d) => DAY_LABELS[d]).join(', ');
    const text = [
      `Hola Lic. Paulina, soy *${entry.adultName}* (${entry.adultRelationship} de *${entry.patientName}*).`,
      `Me anoté en la *Lista de Espera Prioritaria 2027*.`,
      `• Condición: ${entry.patientType === 'actual' ? 'Paciente actual' : 'Primera vez'}`,
      `• Días posibles: ${daysText}`,
      `• Franja preferida: ${entry.preferredTimeRange}`,
      `• Modalidad: ${entry.modality === 'presencial' ? 'Presencial' : 'Virtual'}`,
      `¡Muchas gracias!`,
    ].join('\n');
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#3D2B24]/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="waitlist-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFDFB] border border-[#E6DDD1] shadow-2xl overflow-hidden text-[#3D2B24]"
          >
            {/* Cabecera */}
            <div className="flex items-start justify-between gap-3 px-6 py-5 bg-[#F9F6F1] border-b border-[#E6DDD1]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#F5E4E2] text-[#C97A73] flex items-center justify-center shrink-0">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#C97A73] bg-[#F5E4E2]/70 px-2.5 py-0.5 rounded-full mb-1">
                    Prioridad Ciclo 2027
                  </span>
                  <h2
                    id="waitlist-modal-title"
                    className="text-lg sm:text-xl font-bold text-[#3D2B24] leading-tight"
                  >
                    Lista de Espera Prioritaria 2027
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full text-[#6B5146] hover:text-[#3D2B24] hover:bg-[#F2ECE1] transition-colors"
                aria-label="Cerrar modal de lista de espera"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdEntry ? (
              <div className="p-6 sm:p-8 overflow-y-auto space-y-5 text-center">
                <div className="w-16 h-16 rounded-3xl bg-[#F5E4E2] text-[#C97A73] flex items-center justify-center mx-auto shadow-xs">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-[#3D2B24]">
                    ¡Solicitud registrada en Lista de Espera!
                  </h3>
                  <p className="text-sm text-[#6B5146] max-w-md mx-auto">
                    Guardamos las preferencias horarias de{' '}
                    <strong className="text-[#3D2B24]">{createdEntry.patientName}</strong>. Ni
                    bien se libere un lugar compatible en la agenda 2027, la Lic. María Paulina
                    Arias se comunicará por WhatsApp.
                  </p>
                </div>

                <div className="bg-[#F9F6F1] border border-[#E6DDD1] rounded-2xl p-4 text-left text-xs sm:text-sm space-y-2 text-[#6B5146]">
                  <div className="flex justify-between">
                    <span className="font-medium text-[#3D2B24]">Paciente:</span>
                    <span>{createdEntry.patientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium text-[#3D2B24]">Días posibles:</span>
                    <span>
                      {createdEntry.preferredDays.map((d) => DAY_LABELS[d]).join(', ')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium text-[#3D2B24]">Franja horaria:</span>
                    <span>{createdEntry.preferredTimeRange}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium text-[#3D2B24]">Prioridad asignada:</span>
                    <span className="font-semibold text-[#C97A73]">
                      {createdEntry.priority === 'alta'
                        ? 'Alta (Paciente actual)'
                        : 'Normal (Ingreso 2027)'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <a
                    href={buildWaitlistWhatsAppLink(createdEntry)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C97A73] hover:bg-[#b56962] text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Avisar por WhatsApp a Paulina
                  </a>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-3 rounded-xl border border-[#D8CBC0] text-sm font-medium text-[#6B5146] hover:bg-[#F2ECE1] transition-colors"
                  >
                    Finalizar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
                <p className="text-xs sm:text-sm text-[#6B5146] bg-[#F9F6F1] p-3.5 rounded-2xl border border-[#E6DDD1]">
                  Si los horarios disponibles actuales no se adaptan a la organización escolar o
                  familiar, podés dejar asentada tu disponibilidad para tener prioridad ante
                  liberaciones o aperturas de cupo.
                </p>

                {errorMsg && (
                  <div className="p-3.5 rounded-2xl bg-[#F5E4E2] border border-[#C97A73] text-xs sm:text-sm text-[#3D2B24] font-medium">
                    {errorMsg}
                  </div>
                )}

                {/* Días posibles */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B5146]">
                    1. Días posibles de asistencia *
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(['lunes', 'miercoles', 'viernes'] as DayOfWeek[]).map((day) => {
                      const isSelected = preferredDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleDay(day)}
                          className={cn(
                            'py-3 px-3 rounded-2xl border text-sm font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                            isSelected
                              ? 'bg-[#C97A73] text-white border-[#C97A73] shadow-xs'
                              : 'bg-[#F9F6F1] text-[#6B5146] border-[#E6DDD1] hover:bg-[#F2ECE1]'
                          )}
                        >
                          <Calendar className="w-4 h-4 shrink-0" />
                          <span>{DAY_LABELS[day]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Franja horaria */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B5146]">
                    2. Franja horaria preferida *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {TIME_RANGE_OPTIONS.map((range) => {
                      const active = preferredTimeRange === range;
                      return (
                        <button
                          key={range}
                          type="button"
                          onClick={() => setPreferredTimeRange(range)}
                          className={cn(
                            'px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-medium transition-all cursor-pointer flex items-center justify-between',
                            active
                              ? 'bg-[#F5E4E2] border-[#C97A73] text-[#3D2B24] font-semibold'
                              : 'bg-[#FFFDFB] border-[#E6DDD1] text-[#6B5146] hover:bg-[#F9F6F1]'
                          )}
                        >
                          <span>{range}</span>
                          {active && <Sparkles className="w-3.5 h-3.5 text-[#C97A73] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Condición y Modalidad */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#3D2B24] mb-1.5">
                      Condición del paciente *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'actual', label: 'Paciente actual' },
                          { id: 'nuevo', label: 'Primera vez' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPatientType(opt.id)}
                          className={cn(
                            'py-2 px-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                            patientType === opt.id
                              ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24]'
                              : 'bg-[#F9F6F1] text-[#6B5146] border-[#E6DDD1]'
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#3D2B24] mb-1.5">
                      Modalidad preferida *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'presencial', label: 'Presencial' },
                          { id: 'virtual', label: 'Virtual' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setModality(opt.id)}
                          className={cn(
                            'py-2 px-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                            modality === opt.id
                              ? 'bg-[#3D2B24] text-[#FFFDFB] border-[#3D2B24]'
                              : 'bg-[#F9F6F1] text-[#6B5146] border-[#E6DDD1]'
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Datos del niño y adulto */}
                <div className="space-y-3 pt-1 border-t border-[#E6DDD1]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1">
                        Nombre y apellido del paciente *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#6B5146] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value)}
                          placeholder="Ej. Bautista Gómez"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-[#3D2B24]">
                          Fecha de nacimiento *
                        </label>
                        {ageInfo && ageInfo.label !== 'Sin fecha' && (
                          <span className="text-[11px] font-semibold text-[#C97A73]">
                            {ageInfo.label}
                          </span>
                        )}
                      </div>
                      <input
                        type="date"
                        value={patientBirthDate}
                        onChange={(e) => setPatientBirthDate(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1">
                        Adulto responsable (Nombre y apellido) *
                      </label>
                      <input
                        type="text"
                        value={adultName}
                        onChange={(e) => setAdultName(e.target.value)}
                        placeholder="Ej. Carolina Pérez"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1">
                        Vínculo *
                      </label>
                      <select
                        value={adultRelationship}
                        onChange={(e) =>
                          setAdultRelationship(e.target.value as AdultRelationship)
                        }
                        className="w-full px-3 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                      >
                        {RELATIONSHIP_OPTIONS.map((rel) => (
                          <option key={rel} value={rel}>
                            {rel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1">
                        Teléfono / WhatsApp *
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#6B5146] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={adultWhatsapp}
                          onChange={(e) => setAdultWhatsapp(e.target.value)}
                          placeholder="Ej. 351 6123456"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#3D2B24] mb-1">
                        Correo electrónico (opcional)
                      </label>
                      <input
                        type="email"
                        value={adultEmail}
                        onChange={(e) => setAdultEmail(e.target.value)}
                        placeholder="familia@ejemplo.com"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#3D2B24] mb-1">
                      Aclaración horaria o comentario breve (opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={consultationReason}
                      onChange={(e) => setConsultationReason(e.target.value)}
                      placeholder="Ej. Sale del colegio a las 16:15 hs los lunes y miércoles..."
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F9F6F1] border border-[#E6DDD1] text-sm text-[#3D2B24] focus:outline-none focus:border-[#C97A73]"
                    />
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#6B5146]">
                      <ShieldAlert className="w-3.5 h-3.5 text-[#C97A73] shrink-0" />
                      Por privacidad, no incluyas diagnósticos clínicos ni informes médicos aquí.
                    </p>
                  </div>
                </div>

                <div className="pt-2 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-[#D8CBC0] text-sm font-medium text-[#6B5146] hover:bg-[#F2ECE1] transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#C97A73] hover:bg-[#b56962] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Anotarme en Lista de Espera
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
