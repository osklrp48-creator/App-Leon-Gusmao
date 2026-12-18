-- Léon Gusmão Fisioterapia — schema do banco na nuvem (Supabase)
--
-- Como usar: no painel do Supabase, vá em "SQL Editor" > "New query", cole
-- este arquivo inteiro e clique em "Run". Pode rodar de novo sem problema
-- (os comandos são idempotentes).
--
-- LGPD: cada linha pertence a um usuário (user_id = auth.uid()), preenchido
-- automaticamente pelo Supabase. As políticas de RLS abaixo garantem que
-- cada conta só enxerga os próprios dados — nem a chave pública do app
-- consegue ler dados de outra conta. Crie o projeto na região
-- "South America (São Paulo)" para que os dados fiquem no Brasil.

create table if not exists public.profile (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '',
  cpf text not null default '',
  crefito text not null default '',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  city text not null default '',
  pix_key text not null default '',
  monthly_goal numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.patients (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  phone text not null default '',
  birth_date text not null default '',
  cpf text not null default '',
  address text not null default '',
  address_notes text not null default '',
  profile text not null default 'Adulto',
  responsible_name text not null default '',
  responsible_phone text not null default '',
  notes text not null default '',
  consent_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  price numeric not null default 0,
  duration_min integer not null default 60,
  created_at timestamptz not null default now()
);

create table if not exists public.plans (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  patient_id text not null references public.patients (id) on delete cascade,
  service_id text,
  kind text not null default 'Pacote',
  description text not null default '',
  total_sessions integer not null default 0,
  price numeric not null default 0,
  start_date text not null,
  status text not null default 'Ativo',
  created_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  patient_id text not null references public.patients (id) on delete cascade,
  service_id text,
  plan_id text,
  series_id text,
  date text not null,
  time text not null,
  duration_min integer not null default 60,
  status text not null default 'Agendado',
  price numeric not null default 0,
  notes text not null default '',
  revenue_id text,
  notified_60 boolean not null default false,
  notified_30 boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.revenues (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  patient_id text references public.patients (id) on delete set null,
  appointment_id text,
  plan_id text,
  ref_month text,
  value numeric not null default 0,
  date text not null,
  paid_at text,
  payment_method text,
  status text not null default 'Pendente',
  description text not null default '',
  receipt_number integer,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date text not null,
  value numeric not null default 0,
  category text not null default 'Outros',
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.clinical_records (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  patient_id text not null references public.patients (id) on delete cascade,
  appointment_id text,
  kind text not null default 'Evolução',
  date text not null,
  pain integer check (pain is null or (pain between 0 and 10)),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Colunas adicionadas depois da primeira versão (seguro rodar de novo).
alter table public.profile add column if not exists monthly_goal numeric not null default 0;

create index if not exists profile_user_idx on public.profile (user_id);
create index if not exists patients_user_idx on public.patients (user_id);
create index if not exists services_user_idx on public.services (user_id);
create index if not exists plans_user_idx on public.plans (user_id);
create index if not exists appointments_user_idx on public.appointments (user_id, date);
create index if not exists revenues_user_idx on public.revenues (user_id, date);
create index if not exists expenses_user_idx on public.expenses (user_id, date);
create index if not exists clinical_user_idx on public.clinical_records (user_id, patient_id);

do $$
declare
  t text;
begin
  foreach t in array array['profile', 'patients', 'services', 'plans', 'appointments', 'revenues', 'expenses', 'clinical_records']
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists "select own" on public.%I', t);
    execute format('create policy "select own" on public.%I for select to authenticated using (user_id = auth.uid())', t);

    execute format('drop policy if exists "insert own" on public.%I', t);
    execute format('create policy "insert own" on public.%I for insert to authenticated with check (user_id = auth.uid())', t);

    execute format('drop policy if exists "update own" on public.%I', t);
    execute format('create policy "update own" on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);

    execute format('drop policy if exists "delete own" on public.%I', t);
    execute format('create policy "delete own" on public.%I for delete to authenticated using (user_id = auth.uid())', t);

    -- Realtime: sincroniza os aparelhos na hora (celular e computador).
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null; -- já estava habilitado
    end;
  end loop;
end $$;
