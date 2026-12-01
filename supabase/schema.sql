-- Run in a NEW Supabase project only. Public incident coordinates describe hazards, not users.
create extension if not exists postgis with schema extensions;
create table public.incidents(id uuid primary key default gen_random_uuid(), category text not null check(category in ('Waterlogging','Road accident','Road damage','Road blockage','Fallen tree','Fire','Electrical hazard','Infrastructure','Other')), description text not null check(length(description) between 8 and 500), severity text not null check(severity in ('Low','Medium','High')), location extensions.geography(Point,4326) not null, status text not null default 'Active' check(status in ('Active','Resolved')), created_at timestamptz not null default now());
create index incidents_geo on public.incidents using gist(location);
create table public.reports(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), incident_id uuid not null references public.incidents(id), description text not null check(length(description) between 8 and 500), image_path text, location extensions.geography(Point,4326) not null, created_at timestamptz not null default now());
create table public.verifications(user_id uuid references auth.users(id), incident_id uuid references public.incidents(id), created_at timestamptz not null default now(), primary key(user_id,incident_id));
alter table public.incidents enable row level security;
alter table public.reports enable row level security;
alter table public.verifications enable row level security;
create policy incidents_read on public.incidents for select using(true);
create policy reports_own_read on public.reports for select to authenticated using(auth.uid()=user_id);
create policy verify_own_read on public.verifications for select to authenticated using(auth.uid()=user_id);
-- No direct insert or update policies: writes should be implemented through validated server operations.
create function public.nearby_incidents(lat double precision,lng double precision,radius_m double precision default 2000) returns table(id uuid,category text,description text,severity text,latitude double precision,longitude double precision) language sql stable security invoker set search_path = '' as $$ select i.id,i.category,i.description,i.severity,extensions.st_y(i.location::extensions.geometry),extensions.st_x(i.location::extensions.geometry) from public.incidents i where i.status='Active' and extensions.st_dwithin(i.location,extensions.st_setsrid(extensions.st_makepoint(lng,lat),4326)::extensions.geography,least(greatest(radius_m,0),10000)) limit 500 $$;
