import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Inbox,
  Users,
  Settings,
  Lock,
  LogOut,
  Plus,
  FileSpreadsheet,
  Printer,
  Sparkles,
  CheckCircle2,
  Clock,
  ListChecks,
  ExternalLink,
  ShieldCheck,
  Database,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAgenda } from '@/context/AgendaContext';
import {
  DAY_LABELS,
  type Appointment,
  type DayOfWeek,
} from '@/types/agenda';
import { computeDayTimeline } from '@/lib/intervalEngine';
import { exportAgendaToExcelCSV } from '@/lib/whatsappAndExport';
import { calculateAge, cn, formatDateAR } from '@/lib/utils';
import { AppointmentFormModal } from './AppointmentFormModal';
import { PendingRequestsPanel } from './PendingRequestsPanel';
import { ScheduleViews } from './ScheduleViews';
import { PatientsAndPaymentsPanel } from './PatientsAndPaymentsPanel';
import { WaitlistAndConfigPanel } from './WaitlistAndConfigPanel';

export interface AdminDashboardProps {
  onSwitchToPublic?: () => void;
}

type AdminTab = 'agenda' | 'solicitudes' | 'pacientes' | 'espera_config';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onSwitchToPublic,
}) => {
  const {
    config,
    appointments,
    blockedSlots,
    waitlist,
    isSupabaseConnected,
    isAdminAuthenticated,
    loginAdmin,
    logoutAdmin,
  } = useAgenda();

  const [pinInput, setPinInput] = useState<string>('');
  const [activeTab, setActiveTab] = useState<AdminTab>('agenda');

  // Estado del modal de Crear / Editar / Reprogramar Turno
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingAppointment, setEditingAppointment] =
    useState<Appointment | null>(null);
  const [modalInitialDay, setModalInitialDay] = useState<DayOfWeek | undefined>(
    undefined
  );
  const [modalInitialStartTime, setModalInitialStartTime] = useState<
    string | undefined
  >(undefined);
  const [modalInitialDuration, setModalInitialDuration] = useState<
    number | undefined
  >(undefined);

  // KPIs calculados en tiempo real
  const kpis = useMemo(() => {
    const confirmed = appointments.filter((a) => a.status === 'confirmado');
    const pending = appointments.filter((a) => a.status === 'pendiente');
    const extended60Count = confirmed.filter(
      (a) => a.durationMinutes >= 60
    ).length;

    let availableCount = 0;
    for (const day of config.activeDays) {
      const timeline = computeDayTimeline(
        day,
        config,
        appointments,
        blockedSlots
      );
      availableCount += timeline.filter((s) => s.state === 'disponible').length;
    }

    const activeWaitlist = waitlist.filter((w) => w.status !== 'asignado').length;
    const totalMakeups = appointments.reduce(
      (acc, a) => acc + (a.pendingMakeups || 0),
      0
    );

    return {
      confirmedCount: confirmed.length,
      extended60Count,
      pendingCount: pending.length,
      availableCount,
      activeWaitlist,
      totalMakeups,
    };
  }, [appointments, blockedSlots, config, waitlist]);

  const handleOpenNewAppointment = (params?: {
    dayOfWeek?: DayOfWeek;
    startTime?: string;
    durationMinutes?: number;
  }) => {
    setEditingAppointment(null);
    setModalInitialDay(params?.dayOfWeek);
    setModalInitialStartTime(params?.startTime);
    setModalInitialDuration(params?.durationMinutes);
    setIsModalOpen(true);
  };

  const handleOpenEditAppointment = (appointment: Appointment) => {
    setEditingAppointment(appointment);
    setModalInitialDay(undefined);
    setModalInitialStartTime(undefined);
    setModalInitialDuration(undefined);
    setIsModalOpen(true);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = loginAdmin(pinInput);
    if (!ok) {
      toast.error('PIN incorrecto. Ingresá 2930 (Matrícula Profesional).');
      return;
    }
    setPinInput('');
    toast.success('Bienvenida, Lic. María Paulina Arias.');
  };

  // =========================================================================
  // PANTALLA DE ACCESO PRIVADO (PIN 2930)
  // =========================================================================
  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-[82vh] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] shadow-xl p-7 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-[#F5E4E2] text-[#A95B54] flex items-center justify-center mx-auto shadow-2xs">
              <Lock className="w-6 h-6" />
            </div>
            <span className="inline-block text-xs font-semibold uppercase tracking-widest text-[#C97A73]">
              Acceso Exclusivo Profesional
            </span>
            <h1 className="text-2xl font-serif-editorial font-semibold text-[#3D2B24]">
              Panel Privado · Agenda 2027
            </h1>
            <p className="text-xs sm:text-sm text-[#6B5146]">
              {config.professionalName} · {config.specialty} ({config.licenseNumber})
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#6B5146] mb-1.5">
                PIN de Matrícula o Clave de Gestión
              </label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Ingresá 2930"
                autoFocus
                className="w-full rounded-xl border border-[#E5DCD0] bg-[#F9F6F1] px-4 py-3 text-center font-mono-time text-lg tracking-widest text-[#3D2B24] focus:outline-none focus:ring-2 focus:ring-[#C97A73]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#3D2B24] hover:bg-[#6B5146] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              Ingresar al Panel de Administración
            </button>
          </form>

          <div className="pt-3 border-t border-[#E5DCD0] flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                loginAdmin('2930');
                toast.success('Acceso rápido activado · Bienvenida Paulina.');
              }}
              className="w-full py-2.5 rounded-xl bg-[#F5E4E2]/70 hover:bg-[#F5E4E2] text-[#A95B54] text-xs font-semibold transition-colors"
            >
              Acceso Rápido Demostración (PIN: 2930)
            </button>

            {onSwitchToPublic && (
              <button
                type="button"
                onClick={onSwitchToPublic}
                className="w-full py-2 text-xs text-[#6B5146] hover:text-[#3D2B24] underline"
              >
                ← Volver al Portal Público de Familias
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PANEL PRIVADO AUTENTICADO (PANTALLA D + SEGUNDA ETAPA COMPLETA)
  // =========================================================================
  return (
    <div className="space-y-6 pb-12">
      {/* Cabecera Principal del Dashboard (No-Print) */}
      <div className="no-print rounded-3xl bg-[#FFFDFB] border border-[#E5DCD0] p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F5E4E2] text-[#A95B54]">
                <Sparkles className="w-3.5 h-3.5" />
                Panel Privado Profesional · Ciclo 2027
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#F9F6F1] text-[#6B5146] border border-[#E5DCD0]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C97A73]" />
                {config.bookingStage === 'stage_1_current'
                  ? 'Etapa 1 Activa (Pacientes Actuales)'
                  : config.bookingStage === 'stage_2_all'
                    ? 'Etapa 2 Activa (Abierta a Nuevos)'
                    : 'Sólo Lista de Espera'}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Database className="w-3 h-3" />
                {isSupabaseConnected
                  ? 'Supabase Cloud + Local'
                  : 'Persistencia Local Activa'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-serif-editorial font-semibold text-[#3D2B24] pt-1">
              {config.professionalName}{' '}
              <span className="text-base sm:text-lg font-normal text-[#6B5146]">
                · {config.specialty} ({config.licenseNumber})
              </span>
            </h1>
          </div>

          {/* Botonera Global Superior */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenNewAppointment()}
              className="px-4 py-2.5 rounded-xl bg-[#C97A73] hover:bg-[#A95B54] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              Agendar Turno
            </button>

            <button
              type="button"
              onClick={() => {
                exportAgendaToExcelCSV(appointments, waitlist, config);
                toast.success('Planilla Excel / CSV descargada.');
              }}
              className="px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] hover:bg-[#F2ECE1] text-[#3D2B24] border border-[#E5DCD0] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              Excel
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] hover:bg-[#F2ECE1] text-[#3D2B24] border border-[#E5DCD0] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-[#6B5146]" />
              Imprimir / PDF
            </button>

            {onSwitchToPublic && (
              <button
                type="button"
                onClick={onSwitchToPublic}
                className="px-3.5 py-2.5 rounded-xl bg-[#F9F6F1] hover:bg-[#F2ECE1] text-[#6B5146] border border-[#E5DCD0] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Vista Familias
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                logoutAdmin();
                toast('Sesión de administración cerrada.');
              }}
              className="p-2.5 rounded-xl bg-[#F9F6F1] hover:bg-rose-50 text-[#6B5146] hover:text-rose-700 border border-[#E5DCD0] transition-colors"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* KPIs Superiores */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('agenda')}
            className="text-left p-4 rounded-2xl bg-[#F9F6F1] border border-[#E5DCD0] hover:border-[#C97A73] transition-all"
          >
            <div className="flex items-center justify-between text-xs font-medium text-[#6B5146]">
              <span>Turnos Fijos 2027</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-serif-editorial font-bold text-[#3D2B24] mt-1">
              {kpis.confirmedCount}
            </div>
            <div className="text-[11px] text-[#6B5146] mt-0.5">
              Incluye {kpis.extended60Count} sesión(es) de 60 min
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('solicitudes')}
            className={cn(
              'text-left p-4 rounded-2xl border transition-all',
              kpis.pendingCount > 0
                ? 'bg-amber-50/70 border-amber-300 hover:border-amber-400'
                : 'bg-[#F9F6F1] border-[#E5DCD0]'
            )}
          >
            <div className="flex items-center justify-between text-xs font-medium text-[#6B5146]">
              <span>Solicitudes Pendientes</span>
              <Inbox className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-serif-editorial font-bold text-[#3D2B24] mt-1">
              {kpis.pendingCount}
            </div>
            <div className="text-[11px] text-[#6B5146] mt-0.5">
              {kpis.pendingCount > 0
                ? 'Click para revisar y aprobar'
                : 'Bandeja al día'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('agenda')}
            className="text-left p-4 rounded-2xl bg-[#F9F6F1] border border-[#E5DCD0] hover:border-[#C97A73] transition-all"
          >
            <div className="flex items-center justify-between text-xs font-medium text-[#6B5146]">
              <span>Bloques Libres L-M-V</span>
              <Clock className="w-4 h-4 text-[#C97A73]" />
            </div>
            <div className="text-2xl font-serif-editorial font-bold text-[#3D2B24] mt-1">
              {kpis.availableCount}
            </div>
            <div className="text-[11px] text-[#6B5146] mt-0.5">
              Sin superposiciones (40 / 60 min)
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('espera_config')}
            className="text-left p-4 rounded-2xl bg-[#F9F6F1] border border-[#E5DCD0] hover:border-[#C97A73] transition-all"
          >
            <div className="flex items-center justify-between text-xs font-medium text-[#6B5146]">
              <span>Lista de Espera / Recup.</span>
              <ListChecks className="w-4 h-4 text-[#A95B54]" />
            </div>
            <div className="text-2xl font-serif-editorial font-bold text-[#3D2B24] mt-1">
              {kpis.activeWaitlist}{' '}
              <span className="text-sm font-normal text-[#6B5146]">
                en espera · {kpis.totalMakeups} recup.
              </span>
            </div>
            <div className="text-[11px] text-[#6B5146] mt-0.5">
              Cruce inteligente de vacantes
            </div>
          </button>
        </div>

        {/* Barra de Pestañas (Tabs) */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5DCD0]">
          <button
            type="button"
            onClick={() => setActiveTab('agenda')}
            className={cn(
              'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all',
              activeTab === 'agenda'
                ? 'bg-[#3D2B24] text-white shadow-xs'
                : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1]'
            )}
          >
            <Calendar className="w-4 h-4 text-[#C97A73]" />
            Agenda 2027 (Semanal / Diaria / Mensual)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('solicitudes')}
            className={cn(
              'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all',
              activeTab === 'solicitudes'
                ? 'bg-[#3D2B24] text-white shadow-xs'
                : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1]'
            )}
          >
            <Inbox className="w-4 h-4 text-[#C97A73]" />
            Solicitudes Pendientes
            {kpis.pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#C97A73] text-white">
                {kpis.pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pacientes')}
            className={cn(
              'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all',
              activeTab === 'pacientes'
                ? 'bg-[#3D2B24] text-white shadow-xs'
                : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1]'
            )}
          >
            <Users className="w-4 h-4 text-[#C97A73]" />
            Pacientes, Pagos y Recuperaciones
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('espera_config')}
            className={cn(
              'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all',
              activeTab === 'espera_config'
                ? 'bg-[#3D2B24] text-white shadow-xs'
                : 'bg-[#F9F6F1] text-[#6B5146] hover:bg-[#F2ECE1]'
            )}
          >
            <Settings className="w-4 h-4 text-[#C97A73]" />
            Lista de Espera y Configuración
          </button>
        </div>
      </div>

      {/* Contenido de la Pestaña Activa (No-Print) */}
      <div className="no-print">
        {activeTab === 'agenda' && (
          <ScheduleViews
            onOpenNewAppointment={handleOpenNewAppointment}
            onEditAppointment={handleOpenEditAppointment}
            onGoToPending={() => setActiveTab('solicitudes')}
          />
        )}

        {activeTab === 'solicitudes' && (
          <PendingRequestsPanel onEditAppointment={handleOpenEditAppointment} />
        )}

        {activeTab === 'pacientes' && (
          <PatientsAndPaymentsPanel
            onEditAppointment={handleOpenEditAppointment}
          />
        )}

        {activeTab === 'espera_config' && <WaitlistAndConfigPanel />}
      </div>

      {/* Modal de Alta / Edición / Reprogramación */}
      <AppointmentFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingAppointment={editingAppointment}
        initialDay={modalInitialDay}
        initialStartTime={modalInitialStartTime}
        initialDuration={modalInitialDuration}
      />

      {/* =====================================================================
          VISTA DE IMPRESIÓN / PDF LIMPIA (Sección 11)
      ===================================================================== */}
      <div className="hidden print-only space-y-6 p-4">
        <div className="border-b-2 border-[#3D2B24] pb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-serif-editorial font-bold text-[#3D2B24]">
              Agenda Semanal Fija 2027 · {config.professionalName}
            </h1>
            <p className="text-sm text-[#6B5146]">
              {config.specialty} · {config.licenseNumber} · Vigencia:{' '}
              {formatDateAR(config.periodStartDate)} al{' '}
              {formatDateAR(config.periodEndDate)}
            </p>
          </div>
          <div className="text-right text-xs text-[#6B5146]">
            Impreso el {formatDateAR(new Date().toISOString().slice(0, 10))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {config.activeDays.map((day) => {
            const slots = computeDayTimeline(
              day,
              config,
              appointments,
              blockedSlots
            );
            return (
              <div key={day} className="print-card rounded-xl p-3 space-y-2">
                <h2 className="text-base font-serif-editorial font-bold border-b pb-1">
                  {DAY_LABELS[day]} ({config.dayStartTime}–{config.dayEndTime})
                </h2>
                {slots.map((slot) => {
                  const apt = slot.confirmedAppointment;
                  return (
                    <div
                      key={slot.id}
                      className="text-xs py-1.5 border-b border-gray-200 last:border-0"
                    >
                      <div className="font-mono-time font-bold">
                        {slot.startTime} – {slot.endTime} ({slot.durationMinutes} min)
                      </div>
                      {apt ? (
                        <div>
                          <strong>{apt.patientName}</strong> (
                          {calculateAge(apt.patientBirthDate).label}) ·{' '}
                          {apt.modality}
                          <div className="text-[11px] text-gray-600">
                            Adulto: {apt.adultName} ({apt.adultWhatsapp})
                          </div>
                        </div>
                      ) : slot.state === 'bloqueado' ? (
                        <div className="italic text-gray-600">
                          Bloqueado: {slot.block?.reason}
                        </div>
                      ) : (
                        <div className="text-gray-400">Disponible</div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
