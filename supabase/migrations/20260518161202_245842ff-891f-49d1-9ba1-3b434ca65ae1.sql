
-- ============ ENUMS ============
create type public.app_role as enum ('admin', 'operator');
create type public.equipment_condition as enum ('new', 'good', 'damaged', 'service');
create type public.equipment_status as enum ('available', 'rented', 'reserved', 'service', 'damaged');
create type public.rental_status as enum ('active', 'returned', 'overdue', 'partial');

-- ============ PROFILES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "Profiles viewable by authenticated" on public.profiles
  for select to authenticated using (true);
create policy "Users update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id);

-- ============ USER ROLES ============
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;

create policy "Roles viewable by authenticated" on public.user_roles
  for select to authenticated using (true);
create policy "Admins manage roles" on public.user_roles
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- ============ AUTO PROFILE + FIRST USER = ADMIN ============
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_count int;
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    new.email
  );

  select count(*) into user_count from auth.users;
  if user_count = 1 then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'operator');
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ CLIENTS ============
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_person text,
  phone text,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.clients enable row level security;
create policy "Clients all authenticated" on public.clients
  for all to authenticated using (true) with check (true);

-- ============ EQUIPMENT ============
create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  internal_id text unique,
  serial_number text,
  description text,
  category text,
  location text,
  quantity integer not null default 1 check (quantity >= 0),
  condition equipment_condition not null default 'good',
  status equipment_status not null default 'available',
  images text[] default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.equipment enable row level security;
create policy "Equipment select authenticated" on public.equipment
  for select to authenticated using (true);
create policy "Equipment insert authenticated" on public.equipment
  for insert to authenticated with check (true);
create policy "Equipment update authenticated" on public.equipment
  for update to authenticated using (true);
create policy "Equipment delete admin" on public.equipment
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- ============ RENTALS ============
create table public.rentals (
  id uuid primary key default gen_random_uuid(),
  rental_number text unique not null default ('R-' || to_char(now(), 'YYMMDD') || '-' || substr(gen_random_uuid()::text, 1, 4)),
  client_id uuid not null references public.clients(id) on delete restrict,
  checkout_date date not null,
  expected_return_date date not null,
  actual_return_date date,
  status rental_status not null default 'active',
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.rentals enable row level security;
create policy "Rentals all authenticated" on public.rentals
  for all to authenticated using (true) with check (true);

-- ============ RENTAL ITEMS ============
create table public.rental_items (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals(id) on delete cascade,
  equipment_id uuid not null references public.equipment(id) on delete restrict,
  quantity integer not null default 1 check (quantity > 0),
  condition_out equipment_condition not null default 'good',
  condition_in equipment_condition,
  images_out text[] default '{}',
  images_in text[] default '{}',
  notes_out text,
  notes_in text,
  returned boolean not null default false,
  returned_at timestamptz,
  damaged boolean not null default false,
  missing boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.rental_items enable row level security;
create policy "Rental items all authenticated" on public.rental_items
  for all to authenticated using (true) with check (true);

create index idx_rental_items_rental on public.rental_items(rental_id);
create index idx_rental_items_equipment on public.rental_items(equipment_id);
create index idx_rentals_status on public.rentals(status);

-- ============ STORAGE BUCKET ============
insert into storage.buckets (id, name, public)
values ('equipment-photos', 'equipment-photos', true);

create policy "Photos public read" on storage.objects
  for select using (bucket_id = 'equipment-photos');
create policy "Photos auth upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'equipment-photos');
create policy "Photos auth update" on storage.objects
  for update to authenticated using (bucket_id = 'equipment-photos');
create policy "Photos auth delete" on storage.objects
  for delete to authenticated using (bucket_id = 'equipment-photos');

-- ============ UPDATED_AT TRIGGERS ============
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger trg_equipment_touch before update on public.equipment
  for each row execute function public.touch_updated_at();
create trigger trg_clients_touch before update on public.clients
  for each row execute function public.touch_updated_at();
create trigger trg_rentals_touch before update on public.rentals
  for each row execute function public.touch_updated_at();
