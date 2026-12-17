-- Let's Go! paid access (Stu, 17 Dec 2026): anyone who pays through Stripe is let in.
-- The Stripe webhook (letsgo-stripe-webhook) adds the payer's email to lg_invites as kind 'paid' with their
-- subscription id and status, and keeps the status up to date. Founders and testers keep their kind; the
-- Stripe details are added alongside. A paid person is let in while the subscription is trialing, active or
-- past_due (Stripe is still retrying the card); once it is cancelled or unpaid the door shows again.

alter table public.lg_invites drop constraint if exists lg_invites_kind_check;
alter table public.lg_invites add constraint lg_invites_kind_check check (kind in ('founder', 'tester', 'paid'));
alter table public.lg_invites add column if not exists stripe_customer text;
alter table public.lg_invites add column if not exists stripe_subscription text;
alter table public.lg_invites add column if not exists plan text;
alter table public.lg_invites add column if not exists status text;
alter table public.lg_invites add column if not exists updated_at timestamptz not null default now();
create index if not exists lg_invites_sub_idx on public.lg_invites (stripe_subscription);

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
  if i.kind = 'paid' and coalesce(i.status, '') not in ('trialing', 'active', 'past_due') then
    return jsonb_build_object('ok', false, 'kind', 'paid', 'status', i.status);
  end if;
  return jsonb_build_object('ok', true, 'kind', i.kind, 'free_until', i.free_until, 'name', i.name, 'plan', i.plan, 'status', i.status);
end
$$;
revoke all on function public.lg_my_access() from public, anon;
grant execute on function public.lg_my_access() to authenticated;
