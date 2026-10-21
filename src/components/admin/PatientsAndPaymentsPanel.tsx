import React, { useState, useMemo } from 'react';
import {
  Search,
  Users,
  Wallet,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  Edit3,
  FileText,
  Sparkles,
  MapPin,
  Video,
  Plus,
  Minus,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAgenda } from '@/context/AgendaContext';
import {
  DAY_LABELS,
  type Appointment,
  type PaymentStatus,
} from '@/types/agenda';
import {
  buildWhatsAppConfirmationUrl,
  buildWhatsAppReminderUrl,
} from '@/lib/whatsappAndExport';
import {
  calculateAge,
  cn,
  formatCurrencyARS,
  formatDateAR,
} from '@/lib/utils';

export interface PatientsAndPaymentsPanelProps {
  onEditAppointment: (appointment: Appointment) => void;
}

const PAYMENT_LABELS: Record<
  PaymentStatus,
  { label: string; badgeClass: string }
> = {
  al_dia: {
    label: 'Al día',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  pendiente: {
    label: 'Pago pendiente',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  parcial: {
    label: 'Pago parcial',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-200',
  },
  becado: {
    label: 'Arancel diferencial',
    badgeClass: 'bg-[#F5E4E2] text-[#A95B54] border-[#C97A73]/30',
  },
};

export const PatientsAndPaymentsPanel: React.FC<
  PatientsAndPaymentsPanelProps
> = ({ onEditAppointment }) => {
  const { config, appointments, updatePaymentAndNotes } = useAgenda();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [patientTypeFilter, setPatientTypeFilter] = useState<
    'all' | 'actual' | 'nuevo'
  >('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>(
    'all'
  );
  const [onlyMakeups, setOnlyMakeups] = useState<boolean>(false);

  // Notas rápidas por paciente
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');

  // Pacientes activos o con turno en agenda (excluyendo rechazados)
  const directoryAppointments = useMemo(() => {
    return appointments
      .filter((a) => a.status !== 'rechazado')
      .sort((a, b) => a.patientName.localeCompare(b.patientName));
  }, [appointments]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directoryAppointments.filter((apt) => {
      if (patientTypeFilter !== 'all' && apt.patientType !== patientTypeFilter) {
        return false;
      }
      if (paymentFilter !== 'all' && apt.paymentStatus !== paymentFilter) {
        return false;
      }
      if (onlyMakeups && apt.pendingMakeups <= 0) {
        return false;
      }
      if (!q) return true;
      return (
        apt.patientName.toLowerCase().includes(q) ||
        apt.adultName.toLowerCase().includes(q) ||
        apt.adultWhatsapp.toLowerCase().includes(q) ||
        (apt.schoolGrade && apt.schoolGrade.toLowerCase().includes(q))
      );
    });
  }, [
    directoryAppointments,
    searchQuery,
    patientTypeFilter,
    paymentFilter,
    onlyMakeups,
  ]);

  // Métricas de Segunda Etapa: Honorarios y Recuperaciones
  const summaryMetrics = useMemo(() => {
    const confirmed = directoryAppointments.filter(
      (a) => a.status === 'confirmado'
    );
    const totalMonthlyExpected = confirmed.reduce(
      (acc, a) => acc + (a.monthlyFee || config.defaultSessionFee * 4),
      0
    );
    const paidCount = confirmed.filter(
      (a) => a.paymentStatus === 'al_dia'
    ).length;
    const pendingPaymentCount = confirmed.filter(
      (a) => a.paymentStatus === 'pendiente' || a.paymentStatus === 'parcial'
    ).length;
    const totalMakeups = directoryAppointments.reduce(
      (acc, a) => acc + (a.pendingMakeups || 0),
      0
    );

    return {
      totalPatients: confirmed.length,
      totalMonthlyExpected,
      paidCount,
      pendingPaymentCount,
      totalMakeups,
    };
  }, [directoryAppointments, config.defaultSessionFee]);

  const handleMarkPaidToday = (apt: Appointment) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    updatePaymentAndNotes(apt.id, {
      paymentStatus: 'al_dia',
      lastPaymentDate: todayStr,
    });
    toast.success(`Pago mensual registrado para ${apt.patientName}.`);
  };

  return (
    <div className="space-y-6">
      {/* Resumen Superior Segunda Etapa */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6B5146]">
            <span>Pacientes Confirmados</span>
            <Users className="w-4 h-4 text-[#C97A73]" />
          </div>
          <div className="text-2xl font-serif-editorial font-bold text-[#3D2B24] mt-1">
            {summaryMetrics.totalPatients}
          </div>
          <p className="text-[11px] text-[#6B5146] mt-0.5">
            En seguimiento activo ciclo 2027
          </p>
        </div>

        <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6B5146]">
            <span>Honorarios Mensuales Est.</span>
            <Wallet className="w-4 h-4 text-[#C97A73]" />
          </div>
          <div className="text-2xl font-serif-editorial font-bold text-[#3D2B24] mt-1">
            {formatCurrencyARS(summaryMetrics.totalMonthlyExpected)}
          </div>
          <p className="text-[11px] text-[#6B5146] mt-0.5">
            {summaryMetrics.paidCount} familias al día
          </p>
        </div>

        <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6B5146]">
            <span>Pagos Pendientes / Parciales</span>
            <AlertCircle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-serif-editorial font-bold text-amber-800 mt-1">
            {summaryMetrics.pendingPaymentCount}
          </div>
          <p className="text-[11px] text-[#6B5146] mt-0.5">
            Click en "Filtro Pendiente" para revisar
          </p>
        </div>

        <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6B5146]">
            <span>Sesiones a Recuperar</span>
            <RotateCcw className="w-4 h-4 text-[#A95B54]" />
          </div>
          <div className="text-2xl font-serif-editorial font-bold text-[#A95B54] mt-1">
            {summaryMetrics.totalMakeups}
          </div>
          <p className="text-[11px] text-[#6B5146] mt-0.5">
            Inasistencias con recuperación pendiente
          </p>
        </div>
      </div>

      {/* Buscador y Filtros */}
      <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C97A73]">
              <Sparkles className="w-3.5 h-3.5" />
              Segunda Etapa · Gestión Clínica y Administrativa
            </span>
            <h2 className="text-xl font-serif-editorial font-semibold text-[#3D2B24]">
              Directorio de Pacientes, Pagos y Recuperaciones
            </h2>
          </div>

          {/* Buscador por nombre */}
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-[#947B70] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar niño, adulto o WhatsApp..."
              className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] pl-10 pr-4 py-2 text-sm text-[#3D2B24] focus:outline-none focus:ring-2 focus:ring-[#C97A73]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5DCD0]">
          {/* Filtro Condición */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPatientTypeFilter('all')}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                patientTypeFilter === 'all'
                  ? 'bg-[#3D2B24] text-white border-[#3D2B24]'
                  : 'bg-[#F9F6F1] text-[#6B5146] border-[#E5DCD0]'
              )}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setPatientTypeFilter('actual')}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                patientTypeFilter === 'actual'
                  ? 'bg-[#C97A73] text-white border-[#C97A73]'
                  : 'bg-[#F9F6F1] text-[#6B5146] border-[#E5DCD0]'
              )}
            >
              Pacientes Actuales
            </button>
            <button
              type="button"
              onClick={() => setPatientTypeFilter('nuevo')}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                patientTypeFilter === 'nuevo'
                  ? 'bg-[#C97A73] text-white border-[#C97A73]'
                  : 'bg-[#F9F6F1] text-[#6B5146] border-[#E5DCD0]'
              )}
            >
              Nuevos Pacientes
            </button>
          </div>

          {/* Filtro Pagos y Recuperaciones */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={paymentFilter}
              onChange={(e) =>
                setPaymentFilter(e.target.value as 'all' | PaymentStatus)
              }
              className="rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-3 py-1.5 text-xs font-semibold text-[#3D2B24]"
            >
              <option value="all">Estado de pago: Todos</option>
              <option value="al_dia">Al día</option>
              <option value="pendiente">Pago pendiente</option>
              <option value="parcial">Pago parcial</option>
              <option value="becado">Arancel diferencial</option>
            </select>

            <button
              type="button"
              onClick={() => setOnlyMakeups((v) => !v)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors',
                onlyMakeups
                  ? 'bg-[#A95B54] text-white border-[#A95B54]'
                  : 'bg-[#F9F6F1] text-[#6B5146] border-[#E5DCD0]'
              )}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Con sesiones a recuperar
            </button>
          </div>
        </div>
      </div>

      {/* Lista de Pacientes */}
      {filteredList.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-10 text-center text-sm text-[#6B5146]">
          No se encontraron pacientes con los filtros seleccionados.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredList.map((apt) => {
            const age = calculateAge(apt.patientBirthDate);
            const payBadge = PAYMENT_LABELS[apt.paymentStatus];
            const isEditingNote = editingNoteId === apt.id;

            return (
              <div
                key={apt.id}
                className="rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                {/* Datos principales del paciente y su turno */}
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-serif-editorial font-semibold text-[#3D2B24]">
                      {apt.patientName}
                    </h3>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F2ECE1] text-[#6B5146] font-medium">
                      {age.label} ({formatDateAR(apt.patientBirthDate)})
                    </span>
                    <span
                      className={cn(
                        'text-xs px-2.5 py-0.5 rounded-full font-semibold',
                        apt.patientType === 'actual'
                          ? 'bg-[#F5E4E2] text-[#A95B54]'
                          : 'bg-[#F9F6F1] text-[#6B5146] border border-[#E5DCD0]'
                      )}
                    >
                      {apt.patientType === 'actual'
                        ? 'Paciente Actual'
                        : 'Paciente Nuevo'}
                    </span>
                    <span
                      className={cn(
                        'text-xs px-2.5 py-0.5 rounded-full border font-semibold',
                        payBadge.badgeClass
                      )}
                    >
                      {payBadge.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B5146]">
                    <span className="font-mono-time font-semibold text-[#3D2B24]">
                      📅 {DAY_LABELS[apt.dayOfWeek]} {apt.startTime}–{apt.endTime} (
                      {apt.durationMinutes} min)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {apt.modality === 'presencial' ? (
                        <>
                          <MapPin className="w-3.5 h-3.5 text-[#C97A73]" /> Presencial
                        </>
                      ) : (
                        <>
                          <Video className="w-3.5 h-3.5 text-[#C97A73]" /> Virtual
                        </>
                      )}
                    </span>
                    {apt.schoolGrade && <span>🏫 {apt.schoolGrade}</span>}
                    <span>
                      👤 Adulto: <strong>{apt.adultName}</strong> ({apt.adultRelationship}) ·{' '}
                      <span className="font-mono-time">{apt.adultWhatsapp}</span>
                    </span>
                  </div>

                  {/* Notas internas */}
                  {isEditingNote ? (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Observación administrativa o pedagógica..."
                        className="rounded-xl border border-[#C97A73] bg-[#F9F6F1] px-3 py-1 text-xs text-[#3D2B24] w-full max-w-md"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          updatePaymentAndNotes(apt.id, {
                            adminNotes: noteDraft.trim(),
                          });
                          setEditingNoteId(null);
                          toast.success('Nota actualizada.');
                        }}
                        className="px-3 py-1 rounded-xl bg-[#C97A73] text-white text-xs font-semibold"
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
                    <div className="flex items-center gap-2 text-xs text-[#6B5146]">
                      <FileText className="w-3.5 h-3.5 text-[#C97A73] shrink-0" />
                      <span>
                        {apt.adminNotes ||
                          apt.consultationReason ||
                          'Sin notas internas registradas.'}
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

                {/* Controles de Honorarios, Recuperaciones y WhatsApp */}
                <div className="flex flex-col sm:flex-row lg:items-center gap-3 bg-[#F9F6F1] p-3.5 rounded-2xl border border-[#E5DCD0]">
                  {/* Control de Pago Mensual */}
                  <div className="space-y-1.5 min-w-[180px]">
                    <div className="flex items-center justify-between text-[11px] text-[#6B5146]">
                      <span>Honorario mensual:</span>
                      <strong className="font-mono-time text-[#3D2B24]">
                        {formatCurrencyARS(apt.monthlyFee)}
                      </strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={apt.paymentStatus}
                        onChange={(e) =>
                          updatePaymentAndNotes(apt.id, {
                            paymentStatus: e.target.value as PaymentStatus,
                          })
                        }
                        className="flex-1 rounded-xl border border-[#E5DCD0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3D2B24]"
                      >
                        <option value="al_dia">Al día</option>
                        <option value="pendiente">Pendiente</option>
                        <option value="parcial">Parcial</option>
                        <option value="becado">Arancel dif.</option>
                      </select>

                      {apt.paymentStatus !== 'al_dia' && (
                        <button
                          type="button"
                          onClick={() => handleMarkPaidToday(apt)}
                          className="p-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white"
                          title="Registrar pago hoy"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {apt.lastPaymentDate && (
                      <div className="text-[10px] text-[#947B70]">
                        Últ. pago: {formatDateAR(apt.lastPaymentDate)}
                      </div>
                    )}
                  </div>

                  {/* Control de Cancelaciones y Recuperaciones */}
                  <div className="space-y-1.5 px-3 sm:border-l sm:border-r border-[#E5DCD0]">
                    <div className="text-[11px] text-[#6B5146]">
                      Inasistencias: <strong>{apt.cancellationsCount}</strong>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#3D2B24]">
                        A recuperar: {apt.pendingMakeups}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updatePaymentAndNotes(apt.id, {
                              pendingMakeups: Math.max(0, apt.pendingMakeups - 1),
                            })
                          }
                          disabled={apt.pendingMakeups <= 0}
                          className="p-1 rounded-lg bg-white border border-[#E5DCD0] text-[#3D2B24] disabled:opacity-40"
                          title="Restar sesión a recuperar"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updatePaymentAndNotes(apt.id, {
                              cancellationsCount: apt.cancellationsCount + 1,
                              pendingMakeups: apt.pendingMakeups + 1,
                            })
                          }
                          className="p-1 rounded-lg bg-white border border-[#E5DCD0] text-[#3D2B24]"
                          title="Sumar sesión a recuperar"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Acciones WhatsApp 1-click y Editar */}
                  <div className="flex items-center gap-1.5">
                    <a
                      href={
                        apt.status === 'confirmado'
                          ? buildWhatsAppReminderUrl(apt, config)
                          : buildWhatsAppConfirmationUrl(apt, config)
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      title="Contactar a la familia por WhatsApp"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => onEditAppointment(apt)}
                      className="p-2 rounded-xl bg-white hover:bg-[#F2ECE1] text-[#3D2B24] border border-[#E5DCD0] transition-colors"
                      title="Editar ficha y turno"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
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
