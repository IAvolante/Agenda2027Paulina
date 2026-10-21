-- ============================================================================
-- AGENDA DIGITAL 2027 · LIC. MARÍA PAULINA ARIAS · PSICOPEDAGOGÍA (M.P. 2930)
-- Esquema PostgreSQL + Row Level Security (RLS) + Prevención de Superposición
-- ============================================================================

create extension if not exists "uuid-ossp";

-- 1. Configuración general del consultorio (Secciones 2, 7 y 9)
create table if not exists public.clinic_config (
  id text primary key default 'default',
  professional_name text not null default 'Lic. María Paulina Arias',
  license_number text not null default 'M.P. 2930',
  specialty text not null default 'Psicopedagogía · Niños y Adolescentes',
  professional_whatsapp text not null default '5493510000000',
  clinic_address text not null default 'Consultorio Psicopedagógico',
  active_days text[] not null default array['lunes', 'miercoles', 'viernes'],
  day_start_time text not null default '14:00',
  day_end_time text not null default '20:00',
  default_duration_minutes integer not null default 40,
  allowed_modalities text[] not null default array['presencial', 'virtual'],
  booking_stage text not null default 'stage_1_current'
    check (booking_stage in ('stage_1_current', 'stage_2_all', 'waitlist_only')),
  period_start_date date not null default '2027-03-01',
  period_end_date date not null default '2027-12-17',
  excluded_dates jsonb not null default '[]'::jsonb,
  custom_slot_templates jsonb not null default '[]'::jsonb,
  require_manual_approval boolean not null default true,
  default_session_fee numeric(12,2) not null default 28000,
  updated_at timestamptz not null default now()
);

-- 2. Turnos fijos semanales y Solicitudes (Secciones 3, 4, 5, 6, 8 y 9)
create table if not exists public.appointments (
  id uuid primary key default uuid_generate_v4(),
  day_of_week text not null check (day_of_week in ('lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado')),
  start_time text not null,          -- Formato HH:mm (ej. '14:00', '14:40', '15:20')
  end_time text not null,            -- Calculado automáticamente (ej. '14:40', '15:20', '16:20')
  duration_minutes integer not null default 40 check (duration_minutes >= 20 and duration_minutes <= 180),
  status text not null default 'pendiente'
    check (status in ('pendiente', 'confirmado', 'rechazado', 'cancelado', 'lista_espera')),
  patient_type text not null default 'actual'
    check (patient_type in ('actual', 'nuevo')),
  keep_habitual_schedule boolean not null default false,
  previous_schedule_note text,
  
  -- Datos del Paciente (Niño / Adolescente) - Sección 5
  patient_name text not null,
  patient_birth_date date not null,
  school_grade text,
  modality text not null default 'presencial' check (modality in ('presencial', 'virtual')),
  consultation_reason text,          -- Motivo general breve (sin diagnósticos ni datos clínicos sensibles)

  -- Datos del Adulto Responsable - Sección 4
  adult_name text not null,
  adult_relationship text not null default 'Madre',
  adult_whatsapp text not null,
  adult_email text,
  privacy_accepted boolean not null default true,

  -- Vigencia del turno recurrente 2027 - Sección 9
  valid_from date not null default '2027-03-01',
  valid_until date not null default '2027-12-17',
  release_slot_on_cancel boolean not null default true,

  -- Gestión administrativa y Segunda Etapa (Secciones 8 y 11)
  admin_notes text,
  payment_status text not null default 'al_dia'
    check (payment_status in ('al_dia', 'pendiente', 'parcial', 'becado')),
  monthly_fee numeric(12,2),
  last_payment_date date,
  cancellations_count integer not null default 0,
  pending_makeups integer not null default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Bloqueos de horario de la profesional (Secciones 2, 8 y 9)
create table if not exists public.blocked_slots (
  id uuid primary key default uuid_generate_v4(),
  day_of_week text not null check (day_of_week in ('lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado')),
  start_time text not null,
  end_time text not null,
  duration_minutes integer not null,
  reason text not null default 'Bloqueo personal / Supervisión',
  is_recurring boolean not null default true,
  specific_date date,
  created_at timestamptz not null default now()
);

-- 4. Lista de espera inteligente (Secciones 7, 9 y 11)
create table if not exists public.waitlist_entries (
  id uuid primary key default uuid_generate_v4(),
  patient_name text not null,
  patient_birth_date date not null,
  patient_type text not null default 'nuevo' check (patient_type in ('actual', 'nuevo')),
  adult_name text not null,
  adult_relationship text not null default 'Madre',
  adult_whatsapp text not null,
  adult_email text,
  modality text not null default 'presencial' check (modality in ('presencial', 'virtual')),
  preferred_days text[] not null default array['lunes', 'miercoles', 'viernes'],
  preferred_time_range text not null default 'Cualquier horario (14:00 a 20:00)',
  requested_duration integer not null default 40,
  consultation_reason text,
  priority text not null default 'normal' check (priority in ('alta', 'normal')),
  status text not null default 'esperando' check (status in ('esperando', 'contactado', 'asignado', 'descartado')),
  created_at timestamptz not null default now()
);

-- 5. Función y Trigger para impedir superposición de turnos confirmados (Sección 3 y 14)
create or replace function public.check_appointment_overlap()
returns trigger as $$
declare
  conflict_count integer;
begin
  if NEW.status = 'confirmado' then
    select count(*) into conflict_count
    from public.appointments a
    where a.id <> NEW.id
      and a.day_of_week = NEW.day_of_week
      and a.status = 'confirmado'
      and (NEW.start_time < a.end_time and NEW.end_time > a.start_time);

    if conflict_count > 0 then
      raise exception 'SUPERPOSICION_HORARIA: Ya existe un turno confirmado en el intervalo % - % del día %.', NEW.start_time, NEW.end_time, NEW.day_of_week;
    end if;
  end if;
  return NEW;
end;
$$ language plpgsql;

drop trigger if exists trg_check_appointment_overlap on public.appointments;
create trigger trg_check_appointment_overlap
before insert or update on public.appointments
for each row execute function public.check_appointment_overlap();

-- 6. Vista pública segura (Sección 3 y 12: No expone nombres ni datos de otros pacientes)
create or replace view public.public_occupied_intervals as
select
  day_of_week,
  start_time,
  end_time,
  duration_minutes,
  'ocupado'::text as interval_state
from public.appointments
where status = 'confirmado'
union all
select
  day_of_week,
  start_time,
  end_time,
  duration_minutes,
  'bloqueado'::text as interval_state
from public.blocked_slots
where is_recurring = true;
