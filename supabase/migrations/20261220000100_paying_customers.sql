-- Paying customers (December 2026).
--
-- 1. Plans: "PottuPaarkalaam Plus" (monthly) and occasion packs (e.g. a
--    wedding pack), set by the admin. A plan is bought like a recharge, for
--    exactly its price; when the payment is approved its credits are added and
--    the account's Plus perks run until plus_until (extended, never shortened).
--    Perks: a 4th and 5th photo, HD pictures, pictures kept 30 days. No
--    automatic renewal: the customer buys again when they want.
-- 2. Blouse designs: the neck / sleeve style chosen for a try's blouse.
-- 3. Family: up to 3 family members join an account holder's family with
--    its code; the holder can send them paid credits.
-- 4. Gallery: a customer can offer one of their pictures for the public
--    gallery (with consent, withdrawable); the admin approves it.

-- 1. Plans -------------------------------------------------------------------
create table if not exists public.plans (
  code text primary key,
  name text not null,
  name_ta text not null default '',
  description text not null default '',
  description_ta text not null default '',
  price_inr integer not null,
  credits integer not null,
  days integer not null,
  active boolean not null default true,
  sort integer not null default 0,
  constraint plans_check check (code ~ '^[A-Z0-9_]{2,20}$' and length(name) between 1 and 60 and length(name_ta) <= 80
    and length(description) <= 300 and length(description_ta) <= 400
    and price_inr between 1 and 100000 and credits between 1 and 2000 and days between 1 and 366)
);
insert into public.plans (code, name, name_ta, description, description_ta, price_inr, credits, days, active, sort) values
  ('PLUS', 'PottuPaarkalaam Plus', 'PottuPaarkalaam Plus', '30 pictures, HD quality, pictures kept 30 days, 4th and 5th photo. For 30 days; renew when you like.', '30 படங்கள், HD தரம், படங்கள் 30 நாட்கள் வைக்கப்படும், 4-வது, 5-வது புகைப்படம். 30 நாட்களுக்கு; வேண்டும்போது புதுப்பிக்கலாம்.', 149, 30, 30, false, 1),
  ('WEDDING', 'Wedding pack', 'திருமணத் தொகுப்பு', '80 pictures for the whole family, with Plus for 60 days.', 'முழுக் குடும்பத்துக்கும் 80 படங்கள், 60 நாட்கள் Plus உடன்.', 349, 80, 60, false, 2)
on conflict (code) do nothing;

alter table public.recharges add column if not exists plan_code text references public.plans(code);
alter table public.accounts
  add column if not exists plus_until timestamptz,
  -- 3. The code family members use to join this account's family.
  add column if not exists family_code text;
update public.accounts set family_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)) where family_code is null;
alter table public.accounts alter column family_code set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
create unique index if not exists accounts_family_code_key on public.accounts (family_code);

-- Approving a plan's payment starts or extends its perks.
create or replace function public.apply_plan_on_approval()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_days integer;
begin
  if new.status = 'APPROVED' and old.status is distinct from 'APPROVED' and new.plan_code is not null and new.user_id is not null then
    select days into v_days from public.plans where code = new.plan_code;
    update public.accounts
      set plus_until = greatest(coalesce(plus_until, now()), now()) + make_interval(days => coalesce(v_days, 30)), updated_at = now()
      where user_id = new.user_id;
  end if;
  return new;
end $$;
drop trigger if exists recharges_apply_plan on public.recharges;
create trigger recharges_apply_plan after update of status on public.recharges
  for each row execute function public.apply_plan_on_approval();
-- (A recharge approved at once by a matching bank alert is inserted PENDING and
-- then updated by credit_recharge, so the trigger above sees it too.)

-- As in 20261029000900_extra_photos.sql, plus: Plus members may always add a
-- 4th and 5th photo.
create or replace function public.paid_this_month(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.recharges
    where user_id = p_user_id and status = 'APPROVED'
      and coalesce(reviewed_at, created_at) >= (date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')
  ) or exists (select 1 from public.accounts where user_id = p_user_id and plus_until > now())
$$;

-- As in 20261112000100_engagement.sql, plus plans.
drop function if exists public.submit_recharge(uuid, text, integer, text);
create or replace function public.submit_recharge(
  p_user_id uuid, p_email text, p_amount_inr integer, p_utr text, p_plan_code text default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_settings public.app_settings;
  v_account public.accounts;
  v_existing public.recharges;
  v_recharge public.recharges;
  v_alert public.payment_alerts;
  v_rate integer;
  v_pending integer;
  v_starter boolean;
  v_credits integer;
  v_plan public.plans;
begin
  if p_utr is null or p_utr !~ '^[0-9]{12}$' then
    return jsonb_build_object('error', 'INVALID_UTR');
  end if;
  select * into v_settings from public.app_settings where id;
  -- A plan (Plus or an occasion pack): exactly its price, for its credits.
  if p_plan_code is not null then
    select * into v_plan from public.plans where code = p_plan_code and active;
    if not found then return jsonb_build_object('error', 'UNKNOWN_PLAN'); end if;
    if p_amount_inr is distinct from v_plan.price_inr then
      return jsonb_build_object('error', 'PLAN_AMOUNT', 'price', v_plan.price_inr);
    end if;
  end if;
  -- The starter pack: once per account (no earlier recharge waiting or added).
  v_starter := p_plan_code is null and v_settings.starter_pack_inr > 0 and v_settings.starter_pack_credits > 0
    and p_amount_inr = v_settings.starter_pack_inr
    and not exists (select 1 from public.recharges where user_id = p_user_id and status in ('PENDING', 'APPROVED'));
  if p_plan_code is not null then
    v_rate := ceil(v_plan.price_inr::numeric / v_plan.credits)::integer;
    v_credits := v_plan.credits;
  elsif v_starter then
    v_rate := ceil(v_settings.starter_pack_inr::numeric / v_settings.starter_pack_credits)::integer;
    v_credits := v_settings.starter_pack_credits;
  else
    if p_amount_inr is null or p_amount_inr < v_settings.min_recharge_inr or p_amount_inr > v_settings.max_recharge_inr then
      return jsonb_build_object('error', 'INVALID_AMOUNT', 'min', v_settings.min_recharge_inr, 'max', v_settings.max_recharge_inr);
    end if;
    v_rate := case when p_amount_inr >= v_settings.bulk_min_recharge_inr then v_settings.bulk_rate_inr else v_settings.standard_rate_inr end;
    if p_amount_inr % v_rate <> 0 then
      return jsonb_build_object('error', 'INVALID_AMOUNT_STEP', 'step', v_rate);
    end if;
    v_credits := p_amount_inr / v_rate;
  end if;

  v_account := public.lock_account(p_user_id);
  -- The same UTR again from the same person: answer with what is there.
  select * into v_existing from public.recharges
    where utr = p_utr and status in ('PENDING', 'APPROVED');
  if found then
    if v_existing.user_id = p_user_id and v_existing.amount_inr = p_amount_inr then
      return jsonb_build_object('recharge', to_jsonb(v_existing) - 'user_email', 'repeat', true);
    end if;
    return jsonb_build_object('error', 'UTR_ALREADY_USED');
  end if;
  select count(*) into v_pending from public.recharges where user_id = p_user_id and status = 'PENDING';
  if v_pending >= 5 then
    return jsonb_build_object('error', 'TOO_MANY_PENDING');
  end if;

  insert into public.recharges (user_id, user_email, amount_inr, utr, rate_inr, credits, starter, plan_code)
  values (p_user_id, left(p_email, 320), p_amount_inr, p_utr, v_rate, v_credits, coalesce(v_starter, false), p_plan_code)
  returning * into v_recharge;

  select * into v_alert from public.payment_alerts where utr = p_utr and recharge_id is null for update;
  if found and v_alert.amount_inr = p_amount_inr then
    perform public.credit_recharge(v_recharge, null, true, v_alert.id);
    select * into v_recharge from public.recharges where id = v_recharge.id;
  end if;

  return jsonb_build_object('recharge', to_jsonb(v_recharge) - 'user_email');
end $$;

-- 2. Blouse designs and HD pictures -------------------------------------------
alter table public.try_on_batches add column if not exists blouse_design text;
alter table public.try_on_batches drop constraint if exists try_on_batches_blouse_design_check;
alter table public.try_on_batches add constraint try_on_batches_blouse_design_check
  check (blouse_design is null or blouse_design ~ '^[A-Z_]{2,30}$');
alter table public.looks add column if not exists hd boolean not null default false;

-- 3. Family -----------------------------------------------------------------
create table if not exists public.family_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  constraint family_not_self check (user_id <> owner_id)
);
create index if not exists family_members_owner_idx on public.family_members (owner_id);

alter table public.credit_ledger drop constraint if exists credit_ledger_kind_check;
alter table public.credit_ledger add constraint credit_ledger_kind_check
  check (kind in ('RECHARGE', 'TRY_ON', 'REFUND', 'ADJUSTMENT', 'REFERRAL', 'FAMILY'));

create or replace function public.join_family(p_user_id uuid, p_code text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_owner uuid;
  v_count integer;
begin
  select user_id into v_owner from public.accounts where family_code = upper(btrim(coalesce(p_code, '')));
  if v_owner is null then return jsonb_build_object('error', 'UNKNOWN_CODE'); end if;
  if v_owner = p_user_id then return jsonb_build_object('error', 'OWN_CODE'); end if;
  perform public.lock_account(v_owner);
  if exists (select 1 from public.family_members where user_id = p_user_id) then return jsonb_build_object('error', 'ALREADY_IN_FAMILY'); end if;
  if exists (select 1 from public.family_members where owner_id = p_user_id) then return jsonb_build_object('error', 'HAS_FAMILY'); end if;
  if exists (select 1 from public.family_members where user_id = v_owner) then return jsonb_build_object('error', 'NOT_HOLDER'); end if;
  select count(*) into v_count from public.family_members where owner_id = v_owner;
  if v_count >= 3 then return jsonb_build_object('error', 'FAMILY_FULL'); end if;
  insert into public.family_members (user_id, owner_id) values (p_user_id, v_owner);
  return jsonb_build_object('joined', true);
end $$;

-- The account holder sends paid credits to a family member (both ledgers).
create or replace function public.send_family_credits(p_owner uuid, p_member uuid, p_credits integer)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_owner public.accounts;
  v_member public.accounts;
begin
  if p_credits is null or p_credits < 1 or p_credits > 1000 then return jsonb_build_object('error', 'INVALID_AMOUNT'); end if;
  if not exists (select 1 from public.family_members where user_id = p_member and owner_id = p_owner) then
    return jsonb_build_object('error', 'NOT_IN_FAMILY');
  end if;
  -- Lock in a fixed order (by id) so two transfers cannot deadlock.
  if p_owner < p_member then
    v_owner := public.lock_account(p_owner); v_member := public.lock_account(p_member);
  else
    v_member := public.lock_account(p_member); v_owner := public.lock_account(p_owner);
  end if;
  if v_owner.credits < p_credits then return jsonb_build_object('error', 'NOT_ENOUGH_CREDITS', 'credits', v_owner.credits); end if;
  update public.accounts set credits = credits - p_credits, updated_at = now() where user_id = p_owner returning * into v_owner;
  update public.accounts set credits = credits + p_credits, updated_at = now() where user_id = p_member returning * into v_member;
  insert into public.credit_ledger (user_id, kind, credits, balance_after, reason, actor_id)
  values (p_owner, 'FAMILY', -p_credits, v_owner.credits, 'Sent to family', p_owner),
         (p_member, 'FAMILY', p_credits, v_member.credits, 'From family', p_owner);
  return jsonb_build_object('sent', p_credits, 'account', public.account_json(v_owner));
end $$;

-- 4. Gallery ------------------------------------------------------------------
create table if not exists public.showcase (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  look_id uuid unique,
  path text not null,
  status text not null default 'PENDING',
  consent_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint showcase_check check (status in ('PENDING', 'APPROVED', 'REJECTED'))
);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('showcase', 'showcase', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- The Google rating shown on the welcome page (typed by the admin from the
-- Google Business Profile; empty: not shown).
alter table public.app_settings
  add column if not exists google_rating numeric(2,1),
  add column if not exists google_rating_count integer;
alter table public.app_settings drop constraint if exists app_settings_rating_check;
alter table public.app_settings add constraint app_settings_rating_check check (
  (google_rating is null or google_rating between 1 and 5) and (google_rating_count is null or google_rating_count >= 0)
);

alter table public.plans enable row level security;
alter table public.family_members enable row level security;
alter table public.showcase enable row level security;
revoke all on table public.plans, public.family_members, public.showcase from public, anon, authenticated;
grant select, insert, update, delete on table public.plans, public.family_members, public.showcase to service_role;

-- As in 20261114000100_compliance.sql, plus Plus, the family and its code.
create or replace function public.account_json(p_account public.accounts)
returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'credits', p_account.credits,
    'freeCreditsPerMonth', s.free_credits_per_month,
    'freeLeft', public.free_left(p_account, s),
    'termsVersion', p_account.terms_version,
    'termsAcceptedAt', p_account.terms_accepted_at,
    'phone', p_account.phone,
    'phoneVerified', p_account.phone_verified_at is not null,
    'offersOk', p_account.offers_ok,
    'phoneAskedAt', p_account.phone_asked_at,
    'coupleOptIn', p_account.couple_opt_in,
    'paidThisMonth', public.paid_this_month(p_account.user_id),
    'emailOffersOk', p_account.email_offers_ok,
    'monthlyEmailOk', not p_account.monthly_email_opt_out,
    'referralCode', p_account.referral_code,
    'referralCredits', s.referral_credits,
    'friendsJoined', (select count(*) from public.referrals r where r.referrer_user_id = p_account.user_id and r.rewarded_at is not null),
    'starterAvailable', not exists (select 1 from public.recharges r where r.user_id = p_account.user_id and r.status in ('PENDING', 'APPROVED')),
    'completedPictures', (select count(*) from public.looks l where l.user_id = p_account.user_id and l.status = 'COMPLETED'),
    'blocked', p_account.blocked_at is not null,
    'blockedReason', p_account.blocked_reason,
    'dataConsentAt', p_account.data_consent_at,
    'plusUntil', case when p_account.plus_until > now() then p_account.plus_until end,
    'familyOwnerId', (select owner_id from public.family_members f where f.user_id = p_account.user_id),
    'familyCode', p_account.family_code
  )
  from public.app_settings s where s.id
$$;

revoke all on function public.apply_plan_on_approval() from public, anon, authenticated;
revoke all on function public.submit_recharge(uuid, text, integer, text, text) from public, anon, authenticated;
revoke all on function public.join_family(uuid, text) from public, anon, authenticated;
revoke all on function public.send_family_credits(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.paid_this_month(uuid) from public, anon, authenticated;
grant execute on function public.submit_recharge(uuid, text, integer, text, text) to service_role;
grant execute on function public.join_family(uuid, text) to service_role;
grant execute on function public.send_family_credits(uuid, uuid, integer) to service_role;
grant execute on function public.paid_this_month(uuid) to service_role;

notify pgrst, 'reload schema';
