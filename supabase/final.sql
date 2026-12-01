-- Apply after backend.sql. Only the original reporter can resolve an incident.
begin;
create or replace function public.resolve_hazard(p_incident uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  perform 1 from public.incidents where id=p_incident and status='Active' for update;
  if not found then raise exception 'Incident unavailable'; end if;
  select user_id into owner_id from public.reports where incident_id=p_incident order by created_at, id limit 1;
  if owner_id is distinct from auth.uid() then raise exception 'Only the original reporter can resolve this incident'; end if;
  update public.incidents set status='Resolved', updated_at=now() where id=p_incident;
end;
$$;
revoke all on function public.resolve_hazard(uuid) from public, anon;
grant execute on function public.resolve_hazard(uuid) to authenticated;
create or replace function public.my_resolvable_hazards()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select i.id from public.incidents i where i.status='Active' and auth.uid() =
    (select r.user_id from public.reports r where r.incident_id=i.id order by r.created_at,r.id limit 1);
$$;
revoke all on function public.my_resolvable_hazards() from public, anon;
grant execute on function public.my_resolvable_hazards() to authenticated;
notify pgrst, 'reload schema';
commit;
