import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  INITIAL_APPOINTMENTS,
  INITIAL_BLOCKED_SLOTS,
  INITIAL_CLINIC_CONFIG,
  INITIAL_WAITLIST,
} from '../data/seedData';
import {
  addMinutesToTime,
  intervalsOverlap,
  timeToMinutes,
  validateIntervalAvailability,
} from '../lib/intervalEngine';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { generateId } from '../lib/utils';
import {
  type AdultRelationship,
  type Appointment,
  type AppointmentStatus,
  type BlockedSlot,
  type ClinicConfig,
  type DayOfWeek,
  type Modality,
  type PatientType,
  type PaymentStatus,
  type WaitlistEntry,
} from '../types/agenda';

const STORAGE_KEYS = {
  CONFIG: 'paulina_agenda_2027_config_v1',
  APPOINTMENTS: 'paulina_agenda_2027_appointments_v1',
  BLOCKED_SLOTS: 'paulina_agenda_2027_blocks_v1',
  WAITLIST: 'paulina_agenda_2027_waitlist_v1',
  ADMIN_AUTH: 'paulina_agenda_2027_admin_auth_v1',
} as const;

export interface FamilyRequestInput {
  dayOfWeek: DayOfWeek;
  startTime: string;
  durationMinutes?: number;
  patientType: PatientType;
  keepHabitualSchedule?: boolean;
  previousScheduleNote?: string;
  patientName: string;
  patientBirthDate: string;
  schoolGrade?: string;
  modality: Modality;
  consultationReason?: string;
  adultName: string;
  adultRelationship: AdultRelationship;
  adultWhatsapp: string;
  adultEmail?: string;
  privacyAccepted: boolean;
  validFrom?: string;
  validUntil?: string;
}

export interface WaitlistRequestInput {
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
  requestedDuration?: number;
  consultationReason?: string;
  priority?: 'alta' | 'normal';
}

export interface AdminAppointmentInput {
  id?: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  durationMinutes: number;
  status?: AppointmentStatus;
  patientType?: PatientType;
  keepHabitualSchedule?: boolean;
  previousScheduleNote?: string;
  patientName: string;
  patientBirthDate?: string;
  schoolGrade?: string;
  modality?: Modality;
  consultationReason?: string;
  adultName: string;
  adultRelationship?: AdultRelationship;
  adultWhatsapp: string;
  adultEmail?: string;
  validFrom?: string;
  validUntil?: string;
  releaseSlotOnCancel?: boolean;
  adminNotes?: string;
  paymentStatus?: PaymentStatus;
  monthlyFee?: number;
}

export interface AgendaContextValue {
  config: ClinicConfig;
  appointments: Appointment[];
  blockedSlots: BlockedSlot[];
  waitlist: WaitlistEntry[];
  isSupabaseConnected: boolean;
  isAdminAuthenticated: boolean;
  loginAdmin: (pinOrPassword: string) => boolean;
  logoutAdmin: () => void;
  updateConfig: (partial: Partial<ClinicConfig>) => void;
  submitFamilyRequest: (input: FamilyRequestInput) => {
    success: boolean;
    appointment?: Appointment;
    error?: string;
  };
  submitWaitlistEntry: (input: WaitlistRequestInput) => WaitlistEntry;
  approveAppointment: (
    appointmentId: string,
    customOptions?: {
      durationMinutes?: number;
      startTime?: string;
      dayOfWeek?: DayOfWeek;
      adminNotes?: string;
    }
  ) => {
    success: boolean;
    appointment?: Appointment;
    error?: string;
  };
  rejectAppointment: (appointmentId: string, moveToWaitlist?: boolean) => void;
  cancelAppointment: (
    appointmentId: string,
    releaseSlot: boolean,
    registerMakeup?: boolean
  ) => void;
  createOrUpdateAppointmentAdmin: (input: AdminAppointmentInput) => {
    success: boolean;
    appointment?: Appointment;
    error?: string;
  };
  deleteAppointment: (appointmentId: string) => void;
  updatePaymentAndNotes: (
    appointmentId: string,
    updates: Partial<
      Pick<
        Appointment,
        | 'paymentStatus'
        | 'monthlyFee'
        | 'lastPaymentDate'
        | 'adminNotes'
        | 'cancellationsCount'
        | 'pendingMakeups'
        | 'releaseSlotOnCancel'
        | 'validFrom'
        | 'validUntil'
      >
    >
  ) => void;
  addBlockedSlot: (
    payload: Omit<BlockedSlot, 'id' | 'endTime'> & { endTime?: string }
  ) => {
    success: boolean;
    block?: BlockedSlot;
    error?: string;
  };
  removeBlockedSlot: (blockId: string) => void;
  assignWaitlistToSlot: (
    waitlistId: string,
    dayOfWeek: DayOfWeek,
    startTime: string,
    durationMinutes?: number
  ) => {
    success: boolean;
    appointment?: Appointment;
    error?: string;
  };
  updateWaitlistStatus: (
    waitlistId: string,
    status: WaitlistEntry['status']
  ) => void;
  removeWaitlistEntry: (waitlistId: string) => void;
  resetDemoData: () => void;
}

const AgendaContext = createContext<AgendaContextValue | undefined>(undefined);

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export const AgendaProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [config, setConfig] = useState<ClinicConfig>(() =>
    loadFromStorage(STORAGE_KEYS.CONFIG, INITIAL_CLINIC_CONFIG)
  );
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    loadFromStorage(STORAGE_KEYS.APPOINTMENTS, INITIAL_APPOINTMENTS)
  );
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlot[]>(() =>
    loadFromStorage(STORAGE_KEYS.BLOCKED_SLOTS, INITIAL_BLOCKED_SLOTS)
  );
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>(() =>
    loadFromStorage(STORAGE_KEYS.WAITLIST, INITIAL_WAITLIST)
  );
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() =>
    loadFromStorage(STORAGE_KEYS.ADMIN_AUTH, false)
  );
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(
    isSupabaseConfigured
  );

  // Persistencia automática en LocalStorage
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.CONFIG, config);
  }, [config]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.APPOINTMENTS, appointments);
  }, [appointments]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.BLOCKED_SLOTS, blockedSlots);
  }, [blockedSlots]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.WAITLIST, waitlist);
  }, [waitlist]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ADMIN_AUTH, isAdminAuthenticated);
  }, [isAdminAuthenticated]);

  // Sincronización híbrida opcional con Supabase si está configurado
  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;

    let active = true;
    const syncInitialFromSupabase = async () => {
      try {
        const { data: remoteAppts, error } = await client
          .from('appointments_2027')
          .select('*');
        if (error) {
          setIsSupabaseConnected(false);
          return;
        }
        if (active && Array.isArray(remoteAppts) && remoteAppts.length > 0) {
          setAppointments(remoteAppts as Appointment[]);
          setIsSupabaseConnected(true);
        }
      } catch {
        if (active) setIsSupabaseConnected(false);
      }
    };

    void syncInitialFromSupabase();
    return () => {
      active = false;
    };
  }, []);

  const loginAdmin = useCallback((pinOrPassword: string): boolean => {
    const clean = pinOrPassword.trim().toLowerCase();
    if (
      clean === '2930' ||
      clean === 'paulina' ||
      clean === 'paulina2027' ||
      clean === '2027' ||
      clean === 'admin'
    ) {
      setIsAdminAuthenticated(true);
      return true;
    }
    return false;
  }, []);

  const logoutAdmin = useCallback(() => {
    setIsAdminAuthenticated(false);
  }, []);

  const updateConfig = useCallback((partial: Partial<ClinicConfig>) => {
    setConfig((prev) => ({
      ...prev,
      ...partial,
    }));
  }, []);

  const submitFamilyRequest = useCallback(
    (
      input: FamilyRequestInput
    ): { success: boolean; appointment?: Appointment; error?: string } => {
      if (
        config.bookingStage === 'stage_1_current' &&
        input.patientType === 'nuevo'
      ) {
        return {
          success: false,
          error:
            'Actualmente la agenda se encuentra en la Etapa 1 (exclusiva para pacientes actuales). Podés registrarte en la Lista de Espera.',
        };
      }

      if (config.bookingStage === 'waitlist_only') {
        return {
          success: false,
          error:
            'Actualmente todos los cupos directos están completos. Por favor anotate en la Lista de Espera.',
        };
      }

      const durationMinutes =
        input.durationMinutes && input.durationMinutes > 0
          ? input.durationMinutes
          : config.defaultDurationMinutes;

      const validation = validateIntervalAvailability({
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        durationMinutes,
        appointments,
        blockedSlots,
        config,
      });

      if (!validation.valid) {
        return {
          success: false,
          error:
            validation.reason ||
            'El horario seleccionado ya no se encuentra disponible.',
        };
      }

      const status: AppointmentStatus = config.requireManualApproval
        ? 'pendiente'
        : 'confirmado';

      const newAppointment: Appointment = {
        id: generateId('apt'),
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: validation.endTime,
        durationMinutes,
        status,
        patientType: input.patientType,
        keepHabitualSchedule: input.keepHabitualSchedule ?? false,
        previousScheduleNote: input.previousScheduleNote?.trim() || undefined,
        patientName: input.patientName.trim(),
        patientBirthDate: input.patientBirthDate,
        schoolGrade: input.schoolGrade?.trim() || undefined,
        modality: input.modality,
        consultationReason: input.consultationReason?.trim() || undefined,
        adultName: input.adultName.trim(),
        adultRelationship: input.adultRelationship,
        adultWhatsapp: input.adultWhatsapp.trim(),
        adultEmail: input.adultEmail?.trim() || undefined,
        privacyAccepted: input.privacyAccepted,
        validFrom: input.validFrom || config.periodStartDate,
        validUntil: input.validUntil || config.periodEndDate,
        releaseSlotOnCancel: true,
        paymentStatus: 'pendiente',
        monthlyFee: config.defaultSessionFee * 4,
        cancellationsCount: 0,
        pendingMakeups: 0,
        createdAt: new Date().toISOString(),
      };

      setAppointments((prev) => [...prev, newAppointment]);

      if (isSupabaseConfigured && supabase) {
        void supabase.from('appointments_2027').upsert(newAppointment);
      }

      return { success: true, appointment: newAppointment };
    },
    [appointments, blockedSlots, config]
  );

  const submitWaitlistEntry = useCallback(
    (input: WaitlistRequestInput): WaitlistEntry => {
      const entry: WaitlistEntry = {
        id: generateId('wait'),
        patientName: input.patientName.trim(),
        patientBirthDate: input.patientBirthDate,
        patientType: input.patientType,
        adultName: input.adultName.trim(),
        adultRelationship: input.adultRelationship,
        adultWhatsapp: input.adultWhatsapp.trim(),
        adultEmail: input.adultEmail?.trim() || undefined,
        modality: input.modality,
        preferredDays:
          input.preferredDays.length > 0
            ? input.preferredDays
            : config.activeDays,
        preferredTimeRange:
          input.preferredTimeRange.trim() || 'Cualquier horario disponible',
        requestedDuration:
          input.requestedDuration || config.defaultDurationMinutes,
        consultationReason: input.consultationReason?.trim() || undefined,
        priority:
          input.priority || (input.patientType === 'actual' ? 'alta' : 'normal'),
        status: 'esperando',
        createdAt: new Date().toISOString(),
      };

      setWaitlist((prev) => [entry, ...prev]);
      return entry;
    },
    [config.activeDays, config.defaultDurationMinutes]
  );

  const approveAppointment = useCallback(
    (
      appointmentId: string,
      customOptions?: {
        durationMinutes?: number;
        startTime?: string;
        dayOfWeek?: DayOfWeek;
        adminNotes?: string;
      }
    ): { success: boolean; appointment?: Appointment; error?: string } => {
      const target = appointments.find((a) => a.id === appointmentId);
      if (!target) {
        return { success: false, error: 'No se encontró la solicitud indicada.' };
      }

      const dayOfWeek = customOptions?.dayOfWeek ?? target.dayOfWeek;
      const startTime = customOptions?.startTime ?? target.startTime;
      const durationMinutes =
        customOptions?.durationMinutes ?? target.durationMinutes;

      const validation = validateIntervalAvailability({
        dayOfWeek,
        startTime,
        durationMinutes,
        appointments,
        blockedSlots,
        config,
        excludeAppointmentId: appointmentId,
      });

      if (!validation.valid) {
        return {
          success: false,
          error:
            validation.reason ||
            'El intervalo se superpone con otro turno confirmado.',
        };
      }

      const updatedAppointment: Appointment = {
        ...target,
        dayOfWeek,
        startTime,
        endTime: validation.endTime,
        durationMinutes,
        status: 'confirmado',
        adminNotes:
          customOptions?.adminNotes !== undefined
            ? customOptions.adminNotes
            : target.adminNotes,
      };

      setAppointments((prev) =>
        prev.map((apt) =>
          apt.id === appointmentId ? updatedAppointment : apt
        )
      );

      return { success: true, appointment: updatedAppointment };
    },
    [appointments, blockedSlots, config]
  );

  const rejectAppointment = useCallback(
    (appointmentId: string, moveToWaitlist = false) => {
      const target = appointments.find((a) => a.id === appointmentId);
      if (!target) return;

      setAppointments((prev) =>
        prev.map((apt) =>
          apt.id === appointmentId
            ? {
                ...apt,
                status: moveToWaitlist ? 'lista_espera' : 'rechazado',
              }
            : apt
        )
      );

      if (moveToWaitlist) {
        const newWaitEntry: WaitlistEntry = {
          id: generateId('wait'),
          patientName: target.patientName,
          patientBirthDate: target.patientBirthDate,
          patientType: target.patientType,
          adultName: target.adultName,
          adultRelationship: target.adultRelationship,
          adultWhatsapp: target.adultWhatsapp,
          adultEmail: target.adultEmail,
          modality: target.modality,
          preferredDays: [target.dayOfWeek],
          preferredTimeRange: `Solicitó ${target.startTime}–${target.endTime} hs`,
          requestedDuration: target.durationMinutes,
          consultationReason: target.consultationReason,
          priority: target.patientType === 'actual' ? 'alta' : 'normal',
          status: 'esperando',
          createdAt: new Date().toISOString(),
        };
        setWaitlist((prev) => [newWaitEntry, ...prev]);
      }
    },
    [appointments]
  );

  const cancelAppointment = useCallback(
    (appointmentId: string, releaseSlot: boolean, registerMakeup = false) => {
      setAppointments((prev) =>
        prev.map((apt) => {
          if (apt.id !== appointmentId) return apt;
          return {
            ...apt,
            status: 'cancelado',
            releaseSlotOnCancel: releaseSlot,
            cancellationsCount: apt.cancellationsCount + 1,
            pendingMakeups: registerMakeup
              ? apt.pendingMakeups + 1
              : apt.pendingMakeups,
          };
        })
      );
    },
    []
  );

  const createOrUpdateAppointmentAdmin = useCallback(
    (
      input: AdminAppointmentInput
    ): { success: boolean; appointment?: Appointment; error?: string } => {
      const status = input.status ?? 'confirmado';
      const durationMinutes =
        input.durationMinutes > 0
          ? input.durationMinutes
          : config.defaultDurationMinutes;

      if (status === 'confirmado') {
        const validation = validateIntervalAvailability({
          dayOfWeek: input.dayOfWeek,
          startTime: input.startTime,
          durationMinutes,
          appointments,
          blockedSlots,
          config,
          excludeAppointmentId: input.id,
        });

        if (!validation.valid) {
          return {
            success: false,
            error: validation.reason,
          };
        }
      }

      const endTime = addMinutesToTime(input.startTime, durationMinutes);
      const existing = input.id
        ? appointments.find((a) => a.id === input.id)
        : undefined;

      const record: Appointment = {
        id: existing?.id ?? generateId('apt'),
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime,
        durationMinutes,
        status,
        patientType: input.patientType ?? existing?.patientType ?? 'actual',
        keepHabitualSchedule:
          input.keepHabitualSchedule ?? existing?.keepHabitualSchedule ?? true,
        previousScheduleNote:
          input.previousScheduleNote ?? existing?.previousScheduleNote,
        patientName: input.patientName.trim(),
        patientBirthDate:
          input.patientBirthDate ?? existing?.patientBirthDate ?? '2017-06-15',
        schoolGrade: input.schoolGrade ?? existing?.schoolGrade,
        modality: input.modality ?? existing?.modality ?? 'presencial',
        consultationReason:
          input.consultationReason ?? existing?.consultationReason,
        adultName: input.adultName.trim(),
        adultRelationship:
          input.adultRelationship ?? existing?.adultRelationship ?? 'Madre',
        adultWhatsapp: input.adultWhatsapp.trim(),
        adultEmail: input.adultEmail ?? existing?.adultEmail,
        privacyAccepted: true,
        validFrom:
          input.validFrom ?? existing?.validFrom ?? config.periodStartDate,
        validUntil:
          input.validUntil ?? existing?.validUntil ?? config.periodEndDate,
        releaseSlotOnCancel:
          input.releaseSlotOnCancel ?? existing?.releaseSlotOnCancel ?? true,
        adminNotes: input.adminNotes ?? existing?.adminNotes,
        paymentStatus:
          input.paymentStatus ?? existing?.paymentStatus ?? 'al_dia',
        monthlyFee:
          input.monthlyFee ??
          existing?.monthlyFee ??
          config.defaultSessionFee * 4,
        lastPaymentDate: existing?.lastPaymentDate,
        cancellationsCount: existing?.cancellationsCount ?? 0,
        pendingMakeups: existing?.pendingMakeups ?? 0,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };

      setAppointments((prev) => {
        if (existing) {
          return prev.map((a) => (a.id === existing.id ? record : a));
        }
        return [...prev, record];
      });

      return { success: true, appointment: record };
    },
    [appointments, blockedSlots, config]
  );

  const deleteAppointment = useCallback((appointmentId: string) => {
    setAppointments((prev) => prev.filter((a) => a.id !== appointmentId));
  }, []);

  const updatePaymentAndNotes = useCallback(
    (
      appointmentId: string,
      updates: Partial<
        Pick<
          Appointment,
          | 'paymentStatus'
          | 'monthlyFee'
          | 'lastPaymentDate'
          | 'adminNotes'
          | 'cancellationsCount'
          | 'pendingMakeups'
          | 'releaseSlotOnCancel'
          | 'validFrom'
          | 'validUntil'
        >
      >
    ) => {
      setAppointments((prev) =>
        prev.map((apt) =>
          apt.id === appointmentId ? { ...apt, ...updates } : apt
        )
      );
    },
    []
  );

  const addBlockedSlot = useCallback(
    (
      payload: Omit<BlockedSlot, 'id' | 'endTime'> & { endTime?: string }
    ): { success: boolean; block?: BlockedSlot; error?: string } => {
      const endTime =
        payload.endTime ||
        addMinutesToTime(payload.startTime, payload.durationMinutes);
      const durationMinutes =
        timeToMinutes(endTime) - timeToMinutes(payload.startTime);

      if (durationMinutes <= 0) {
        return {
          success: false,
          error: 'El horario de fin debe ser posterior al horario de inicio.',
        };
      }

      // Verificar que no pise un turno confirmado
      const conflictingApt = appointments.find(
        (apt) =>
          apt.dayOfWeek === payload.dayOfWeek &&
          apt.status === 'confirmado' &&
          intervalsOverlap(
            payload.startTime,
            endTime,
            apt.startTime,
            apt.endTime
          )
      );

      if (conflictingApt) {
        return {
          success: false,
          error: `No se puede bloquear porque existe el turno confirmado de ${conflictingApt.patientName} (${conflictingApt.startTime}–${conflictingApt.endTime}).`,
        };
      }

      const newBlock: BlockedSlot = {
        id: generateId('block'),
        dayOfWeek: payload.dayOfWeek,
        startTime: payload.startTime,
        endTime,
        durationMinutes,
        reason: payload.reason.trim() || 'Bloqueo de agenda',
        isRecurring: payload.isRecurring,
        specificDate: payload.specificDate,
      };

      setBlockedSlots((prev) => [...prev, newBlock]);
      return { success: true, block: newBlock };
    },
    [appointments]
  );

  const removeBlockedSlot = useCallback((blockId: string) => {
    setBlockedSlots((prev) => prev.filter((b) => b.id !== blockId));
  }, []);

  const assignWaitlistToSlot = useCallback(
    (
      waitlistId: string,
      dayOfWeek: DayOfWeek,
      startTime: string,
      durationMinutes?: number
    ): { success: boolean; appointment?: Appointment; error?: string } => {
      const entry = waitlist.find((w) => w.id === waitlistId);
      if (!entry) {
        return {
          success: false,
          error: 'No se encontró el registro en la lista de espera.',
        };
      }

      const duration =
        durationMinutes ||
        entry.requestedDuration ||
        config.defaultDurationMinutes;

      const validation = validateIntervalAvailability({
        dayOfWeek,
        startTime,
        durationMinutes: duration,
        appointments,
        blockedSlots,
        config,
      });

      if (!validation.valid) {
        return {
          success: false,
          error: validation.reason,
        };
      }

      const newAppointment: Appointment = {
        id: generateId('apt'),
        dayOfWeek,
        startTime,
        endTime: validation.endTime,
        durationMinutes: duration,
        status: 'confirmado',
        patientType: entry.patientType,
        keepHabitualSchedule: false,
        patientName: entry.patientName,
        patientBirthDate: entry.patientBirthDate,
        modality: entry.modality,
        consultationReason: entry.consultationReason,
        adultName: entry.adultName,
        adultRelationship: entry.adultRelationship,
        adultWhatsapp: entry.adultWhatsapp,
        adultEmail: entry.adultEmail,
        privacyAccepted: true,
        validFrom: config.periodStartDate,
        validUntil: config.periodEndDate,
        releaseSlotOnCancel: true,
        adminNotes: 'Asignado desde Lista de Espera.',
        paymentStatus: 'pendiente',
        monthlyFee: config.defaultSessionFee * 4,
        cancellationsCount: 0,
        pendingMakeups: 0,
        createdAt: new Date().toISOString(),
      };

      setAppointments((prev) => [...prev, newAppointment]);
      setWaitlist((prev) =>
        prev.map((w) =>
          w.id === waitlistId ? { ...w, status: 'asignado' } : w
        )
      );

      return { success: true, appointment: newAppointment };
    },
    [appointments, blockedSlots, config, waitlist]
  );

  const updateWaitlistStatus = useCallback(
    (waitlistId: string, status: WaitlistEntry['status']) => {
      setWaitlist((prev) =>
        prev.map((w) => (w.id === waitlistId ? { ...w, status } : w))
      );
    },
    []
  );

  const removeWaitlistEntry = useCallback((waitlistId: string) => {
    setWaitlist((prev) => prev.filter((w) => w.id !== waitlistId));
  }, []);

  const resetDemoData = useCallback(() => {
    setConfig(INITIAL_CLINIC_CONFIG);
    setAppointments(INITIAL_APPOINTMENTS);
    setBlockedSlots(INITIAL_BLOCKED_SLOTS);
    setWaitlist(INITIAL_WAITLIST);
  }, []);

  const value = useMemo<AgendaContextValue>(
    () => ({
      config,
      appointments,
      blockedSlots,
      waitlist,
      isSupabaseConnected,
      isAdminAuthenticated,
      loginAdmin,
      logoutAdmin,
      updateConfig,
      submitFamilyRequest,
      submitWaitlistEntry,
      approveAppointment,
      rejectAppointment,
      cancelAppointment,
      createOrUpdateAppointmentAdmin,
      deleteAppointment,
      updatePaymentAndNotes,
      addBlockedSlot,
      removeBlockedSlot,
      assignWaitlistToSlot,
      updateWaitlistStatus,
      removeWaitlistEntry,
      resetDemoData,
    }),
    [
      config,
      appointments,
      blockedSlots,
      waitlist,
      isSupabaseConnected,
      isAdminAuthenticated,
      loginAdmin,
      logoutAdmin,
      updateConfig,
      submitFamilyRequest,
      submitWaitlistEntry,
      approveAppointment,
      rejectAppointment,
      cancelAppointment,
      createOrUpdateAppointmentAdmin,
      deleteAppointment,
      updatePaymentAndNotes,
      addBlockedSlot,
      removeBlockedSlot,
      assignWaitlistToSlot,
      updateWaitlistStatus,
      removeWaitlistEntry,
      resetDemoData,
    ]
  );

  return (
    <AgendaContext.Provider value={value}>{children}</AgendaContext.Provider>
  );
};

export function useAgenda(): AgendaContextValue {
  const ctx = useContext(AgendaContext);
  if (!ctx) {
    throw new Error('useAgenda debe utilizarse dentro de un <AgendaProvider>');
  }
  return ctx;
}
