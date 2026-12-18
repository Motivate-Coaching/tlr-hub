-- Let's Go! founding pilot: one month free (Stu, 16 Dec 2026).
-- The free month starts the first time a founding member signs in: the first call to lg_my_access()
-- sets free_until to one month from that day. Testers have no end date. A date already set is never changed.

create or replace function public.lg_my_access()
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  e text := lower(coalesce(auth.jwt() ->> 'email', ''));
  i public.lg_invites;
begin
  if e = '' then
    return jsonb_build_object('ok', false);
  end if;
  update public.lg_invites
     set free_until = (current_date + interval '1 month')::date
   where email = e and kind = 'founder' and free_until is null;
  select * into i from public.lg_invites where email = e;
  if not found then
    return jsonb_build_object('ok', false);
  end if;
  return jsonb_build_object('ok', true, 'kind', i.kind, 'free_until', i.free_until, 'name', i.name);
end
$$;
revoke all on function public.lg_my_access() from public, anon;
grant execute on function public.lg_my_access() to authenticated;
-- No founding member had signed in since the invites were made (checked 16 Dec 2026), so the old 28 Feb date was never shown: clear it.
update public.lg_invites set free_until = null where kind = 'founder' and free_until = '2027-02-28';
