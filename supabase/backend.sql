-- Run once after schema.sql. Safe to rerun. Existing reports are preserved.
begin;
alter table public.incidents add column if not exists area text not null default 'Nagpur';
alter table public.incidents add column if not exists updated_at timestamptz not null default now();

grant usage on schema public to anon, authenticated;
grant select on public.incidents to anon, authenticated;
grant select on public.reports, public.verifications to authenticated;

-- Public photos are explicitly intended for display on the public hazard map.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hazard-photos', 'hazard-photos', true, 500000, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists hazard_photo_upload on storage.objects;
create policy hazard_photo_upload on storage.objects for insert to authenticated
with check (bucket_id = 'hazard-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists hazard_photo_delete on storage.objects;
create policy hazard_photo_delete on storage.objects for delete to authenticated
using (bucket_id = 'hazard-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Only expose aggregate counts, public incident details and a photo path, not reporter IDs.
create or replace function public.list_hazards()
returns table(id uuid, category text, description text, area text, severity text,
  latitude double precision, longitude double precision, observed_at timestamptz,
  report_count bigint, confirmation_count bigint, confirmed boolean, image_path text)
language sql stable security definer set search_path = '' as $$
  select i.id, i.category, i.description, i.area, i.severity,
    extensions.st_y(i.location::extensions.geometry), extensions.st_x(i.location::extensions.geometry),
    i.updated_at,
    (select count(*) from public.reports r where r.incident_id = i.id),
    (select count(*) from public.verifications v where v.incident_id = i.id),
    exists(select 1 from public.verifications v where v.incident_id = i.id and v.user_id = auth.uid()),
    (select r.image_path from public.reports r where r.incident_id = i.id and r.image_path is not null order by r.created_at limit 1)
  from public.incidents i where i.status = 'Active' order by i.updated_at desc limit 500;
$$;
revoke all on function public.list_hazards() from public;
grant execute on function public.list_hazards() to anon, authenticated;

-- Atomically create an incident and report, or attach a report to a matching incident.
create or replace function public.submit_hazard(p_category text, p_description text, p_area text,
  p_severity text, p_lat double precision, p_lng double precision,
  p_existing uuid default null, p_image_path text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); target uuid; point extensions.geography;
begin
  if actor is null then raise exception 'Sign in first'; end if;
  if p_category is null or p_category not in ('Waterlogging','Road accident','Road damage','Road blockage','Fallen tree','Fire','Electrical hazard','Infrastructure','Other')
    or p_severity is null or p_severity not in ('Low','Medium','High')
    or p_description is null or length(trim(p_description)) not between 8 and 500
    or p_area is null or length(trim(p_area)) not between 1 and 100
    or p_lat is null or p_lng is null or not (p_lat between -90 and 90 and p_lng between -180 and 180)
    then raise exception 'Invalid report details'; end if;
  if p_image_path is not null and (split_part(p_image_path,'/',1) <> actor::text or not exists(select 1 from storage.objects where bucket_id='hazard-photos' and name=p_image_path)) then
    raise exception 'Invalid photo'; end if;
  point := extensions.st_setsrid(extensions.st_makepoint(p_lng,p_lat),4326)::extensions.geography;
  if p_existing is not null then
    select i.id into target from public.incidents i where i.id=p_existing and i.status='Active'
      and i.category=p_category and i.updated_at >= now()-interval '24 hours'
      and extensions.st_dwithin(i.location,point,150) for update;
    if target is null then raise exception 'Matching incident changed; refresh and try again'; end if;
    update public.incidents set updated_at=now() where id=target;
  else
    insert into public.incidents(category,description,area,severity,location)
    values(p_category,trim(p_description),trim(p_area),p_severity,point) returning id into target;
  end if;
  insert into public.reports(user_id,incident_id,description,image_path,location)
  values(actor,target,trim(p_description),p_image_path,point);
  return target;
end;
$$;
revoke all on function public.submit_hazard(text,text,text,text,double precision,double precision,uuid,text) from public, anon;
grant execute on function public.submit_hazard(text,text,text,text,double precision,double precision,uuid,text) to authenticated;

create or replace function public.confirm_hazard(p_incident uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists(select 1 from public.incidents where id=p_incident and status='Active') then raise exception 'Incident unavailable'; end if;
  if exists(select 1 from public.reports where incident_id=p_incident and user_id=auth.uid()) then raise exception 'You cannot confirm your own report'; end if;
  insert into public.verifications(user_id,incident_id) values(auth.uid(),p_incident) on conflict do nothing;
end;
$$;
revoke all on function public.confirm_hazard(uuid) from public, anon;
grant execute on function public.confirm_hazard(uuid) to authenticated;
commit;
