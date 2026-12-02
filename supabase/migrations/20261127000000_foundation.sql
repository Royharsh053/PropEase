-- PropEase foundation: owner-managed properties and renter assignments.
-- Access rules must be exercised against a Supabase test project before launch.
create table public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  name text not null check (length(trim(name)) > 0),
  address text not null default '',
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null,
  owner_id uuid not null references auth.users(id),
  name text not null check (length(trim(name)) > 0),
  floor_name text,
  created_at timestamptz not null default now(),
  foreign key (property_id, owner_id) references public.properties(id, owner_id),
  unique (id, owner_id),
  unique (property_id, name)
);

create table public.tenancies (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null,
  owner_id uuid not null references auth.users(id),
  renter_id uuid not null references auth.users(id),
  rent_paise bigint not null check (rent_paise >= 0),
  electricity_rate_paise numeric(12, 4) not null check (electricity_rate_paise >= 0),
  deposit_paise bigint not null default 0 check (deposit_paise >= 0),
  starts_on date not null,
  ends_on date,
  created_at timestamptz not null default now(),
  foreign key (unit_id, owner_id) references public.units(id, owner_id),
  check (ends_on is null or ends_on >= starts_on),
  check (owner_id <> renter_id)
);

create index units_owner_id_idx on public.units(owner_id);
create index tenancies_owner_id_idx on public.tenancies(owner_id);
create index tenancies_renter_id_idx on public.tenancies(renter_id);
create index tenancies_unit_id_idx on public.tenancies(unit_id);

alter table public.properties enable row level security;
alter table public.units enable row level security;
alter table public.tenancies enable row level security;
revoke all on public.properties, public.units, public.tenancies from anon, authenticated;
grant select, insert, update on public.properties, public.units, public.tenancies to authenticated;

create policy properties_owner_read on public.properties for select to authenticated using (owner_id = (select auth.uid()));
create policy properties_owner_insert on public.properties for insert to authenticated with check (owner_id = (select auth.uid()));
create policy properties_owner_update on public.properties for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy units_owner_read on public.units for select to authenticated using (owner_id = (select auth.uid()));
create policy units_owner_insert on public.units for insert to authenticated with check (owner_id = (select auth.uid()));
create policy units_owner_update on public.units for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy tenancies_owner_read on public.tenancies for select to authenticated using (owner_id = (select auth.uid()));
create policy tenancies_owner_insert on public.tenancies for insert to authenticated with check (owner_id = (select auth.uid()));
create policy tenancies_owner_update on public.tenancies for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy tenancies_renter_read on public.tenancies for select to authenticated using (renter_id = (select auth.uid()));
create policy units_renter_read on public.units for select to authenticated using (
  exists (select 1 from public.tenancies where tenancies.unit_id = units.id and tenancies.renter_id = (select auth.uid()))
);
create policy properties_renter_read on public.properties for select to authenticated using (
  exists (select 1 from public.units join public.tenancies on tenancies.unit_id = units.id where units.property_id = properties.id and tenancies.renter_id = (select auth.uid()))
);
