-- Apply after schema.sql and admin-bootstrap.sql in the Supabase SQL editor.
-- INR prices are integer paise. UPI references are evidence for HUMAN review,
-- not proof of payment. This migration never contacts a payment provider.
begin;

create schema if not exists systemdesign_private;
revoke all on schema systemdesign_private from public, anon, authenticated;
create table if not exists systemdesign_private.monetization_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  price_paise integer not null default 9900 check (price_paise between 100 and 100000000),
  qr_data_url text check (octet_length(qr_data_url) <= 524288)
);
insert into systemdesign_private.monetization_settings (id) values (true) on conflict do nothing;

create table if not exists systemdesign_private.monetization_promos (
  code text primary key check (code ~ '^[A-Z0-9_-]{4,32}$'),
  kind text not null,
  amount integer not null,
  expires_at timestamptz,
  max_uses integer check (max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  check (max_uses is null or uses <= max_uses),
  check ((kind = 'full' and amount = 0) or (kind = 'fixed' and amount between 1 and 100000000) or (kind = 'percent' and amount between 1 and 99))
);
create table if not exists systemdesign_private.monetization_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  source text not null check (source in ('promo', 'payment')),
  granted_at timestamptz not null default now()
);
create table if not exists systemdesign_private.monetization_requests (
  id uuid primary key default gen_random_uuid(),
  -- Keep the request for audit and deduplication if an applicant later deletes their account.
  user_id uuid references auth.users(id) on delete set null,
  reference text not null unique check (reference ~ '^[A-Z0-9]{6,40}$'),
  promo_code text references systemdesign_private.monetization_promos(code),
  price_paise integer not null check (price_paise between 100 and 100000000),
  amount_paise integer not null check (amount_paise between 100 and price_paise),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer_id uuid references auth.users(id) on delete set null,
  check ((status = 'pending') = (reviewed_at is null))
);
create unique index if not exists systemdesign_one_pending_purchase
  on systemdesign_private.monetization_requests (user_id) where status = 'pending';
create index if not exists systemdesign_purchase_history
  on systemdesign_private.monetization_requests (user_id, created_at desc);
create index if not exists systemdesign_purchase_review_queue
  on systemdesign_private.monetization_requests (status, created_at);
alter table systemdesign_private.monetization_settings enable row level security;
alter table systemdesign_private.monetization_promos enable row level security;
alter table systemdesign_private.monetization_access enable row level security;
alter table systemdesign_private.monetization_requests enable row level security;
revoke all on table systemdesign_private.monetization_settings, systemdesign_private.monetization_promos,
  systemdesign_private.monetization_access, systemdesign_private.monetization_requests from public, anon, authenticated;

-- No discount can turn a manual UPI purchase into a free entitlement; use a full promo for that.
create or replace function systemdesign_private.discounted_paise(p_price integer, p_kind text, p_amount integer)
returns integer language sql immutable set search_path = ''
as $$
  select greatest(100, case p_kind
    when 'fixed' then p_price - p_amount
    when 'percent' then ((p_price::bigint * (100 - p_amount)) / 100)::integer
    else p_price end);
$$;
create or replace function systemdesign_private.valid_qr(p_url text)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare payload text; bytes bytea; mime text;
begin
  if p_url is null or octet_length(p_url) > 524288 or p_url !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' then
    return false;
  end if;
  payload := split_part(p_url, ',', 2);
  if length(payload) % 4 <> 0 then return false; end if;
  bytes := decode(payload, 'base64');
  mime := split_part(split_part(p_url, ':', 2), ';', 1);
  return case mime
    when 'image/png' then octet_length(bytes) > 32 and substring(bytes from 1 for 8) = decode('89504e470d0a1a0a', 'hex')
    when 'image/jpeg' then octet_length(bytes) > 12 and substring(bytes from 1 for 3) = decode('ffd8ff', 'hex')
    when 'image/webp' then octet_length(bytes) > 16 and substring(bytes from 1 for 4) = decode('52494646', 'hex')
      and substring(bytes from 9 for 4) = decode('57454250', 'hex')
    else false end;
exception when invalid_parameter_value or data_exception then
  return false;
end;
$$;
revoke all on function systemdesign_private.discounted_paise(integer,text,integer), systemdesign_private.valid_qr(text)
  from public, anon, authenticated;

create or replace function public.monetization_offer(p_code text default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare settings systemdesign_private.monetization_settings;
  promo systemdesign_private.monetization_promos;
  normal_code text;
  uid uuid := auth.uid();
begin
  select * into strict settings from systemdesign_private.monetization_settings where id;
  if uid is not null and p_code is not null and octet_length(p_code) <= 64 then
    normal_code := upper(trim(p_code));
    if normal_code ~ '^[A-Z0-9_-]{4,32}$' then
      select * into promo from systemdesign_private.monetization_promos
      where code = normal_code and (expires_at is null or expires_at > now()) and (max_uses is null or uses < max_uses);
    end if;
  end if;
  return jsonb_build_object('enabled', settings.enabled,
    'price_paise', settings.price_paise,
    'payable_paise', case when promo.kind = 'full' then 0
             else systemdesign_private.discounted_paise(settings.price_paise, promo.kind, promo.amount) end,
    'qr_data_url', case when uid is not null and (settings.enabled or public.systemdesign_is_admin()) then settings.qr_data_url else null end,
    'promo_kind', promo.kind, 'promo_valid', promo.code is not null,
    'has_access', exists (select 1 from systemdesign_private.monetization_access where user_id = uid));
end;
$$;

create or replace function public.monetization_redeem(p_code text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); promo systemdesign_private.monetization_promos; inserted integer;
begin
  if uid is null then raise exception 'Sign in before redeeming a promo' using errcode = '42501'; end if;
  -- Serialize entitlement and pending-request actions for the same account.
  perform 1 from auth.users where id = uid for update;
  if not found then raise exception 'Sign in again' using errcode = '42501'; end if;
  if exists (select 1 from systemdesign_private.monetization_access where user_id = uid) then
    return jsonb_build_object('has_access', true);
  end if;
  if exists (select 1 from systemdesign_private.monetization_requests where user_id = uid and status = 'pending') then
    raise exception 'A payment request is already pending. Let it be reviewed before redeeming a promo.';
  end if;
  if p_code is null or octet_length(p_code) > 64 then raise exception 'This access code is unavailable'; end if;
  select * into promo from systemdesign_private.monetization_promos where code = upper(trim(p_code)) for update;
  if not found or promo.kind <> 'full' or (promo.expires_at is not null and promo.expires_at <= clock_timestamp())
    or (promo.max_uses is not null and promo.uses >= promo.max_uses) then
    raise exception 'This access code is unavailable';
  end if;
  insert into systemdesign_private.monetization_access(user_id, source) values (uid, 'promo') on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted = 1 then
    update systemdesign_private.monetization_promos set uses = uses + 1 where code = promo.code;
  end if;
  return jsonb_build_object('has_access', true);
end;
$$;

create or replace function public.monetization_submit(p_reference text, p_code text default null)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
  normalized_ref text;
  settings systemdesign_private.monetization_settings;
  promo systemdesign_private.monetization_promos;
  request systemdesign_private.monetization_requests;
begin
  if uid is null then raise exception 'Sign in before submitting a payment reference' using errcode = '42501'; end if;
  if p_reference is null or octet_length(p_reference) > 100 then
    raise exception 'Enter a valid UPI reference';
  end if;
  normalized_ref := upper(regexp_replace(trim(p_reference), '[[:space:]-]', '', 'g'));
  if normalized_ref !~ '^[A-Z0-9]{6,40}$' then raise exception 'Enter a valid UPI reference'; end if;
  perform 1 from auth.users where id = uid for update;
  if not found then raise exception 'Sign in again' using errcode = '42501'; end if;
  if exists (select 1 from systemdesign_private.monetization_access where user_id = uid) then
    raise exception 'This account already has full access';
  end if;
  if exists (select 1 from systemdesign_private.monetization_requests where user_id = uid and status = 'pending') then
    raise exception 'This account already has a pending payment request';
  end if;
  select * into strict settings from systemdesign_private.monetization_settings where id for share;
  if not settings.enabled or settings.qr_data_url is null then raise exception 'Manual UPI payments are currently disabled'; end if;
  if p_code is not null and trim(p_code) <> '' then
    if octet_length(p_code) > 64 then raise exception 'This discount code is unavailable'; end if;
    select * into promo from systemdesign_private.monetization_promos where code = upper(trim(p_code)) for update;
    if not found or promo.kind not in ('fixed','percent') or (promo.expires_at is not null and promo.expires_at <= clock_timestamp())
      or (promo.max_uses is not null and promo.uses >= promo.max_uses) then
      raise exception 'This discount code is unavailable. Ask the administrator before making any new payment.';
    end if;
  end if;
  insert into systemdesign_private.monetization_requests(user_id, reference, promo_code, price_paise, amount_paise)
    values (uid, normalized_ref, promo.code, settings.price_paise,
      systemdesign_private.discounted_paise(settings.price_paise, promo.kind, promo.amount)) returning * into request;
  if promo.code is not null then
    update systemdesign_private.monetization_promos set uses = uses + 1 where code = promo.code;
  end if;
  return jsonb_build_object('id', request.id, 'status', request.status, 'amount_paise', request.amount_paise);
exception when unique_violation then
  -- No details about a different buyer or duplicate transfer are returned.
  raise exception 'This request could not be accepted. Check the reference and your payment history.';
end;
$$;

create or replace function public.monetization_my_requests()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in to see your payment requests' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (
      select id, status, amount_paise, created_at, reference, promo_code, reviewed_at
      from systemdesign_private.monetization_requests where user_id = uid order by created_at desc limit 100
    ) r), '[]'::jsonb);
end;
$$;

create or replace function public.monetization_admin_settings(p_price_paise integer, p_qr_data_url text, p_enabled boolean)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare settings systemdesign_private.monetization_settings;
begin
  if public.systemdesign_is_admin() is distinct from true then raise exception 'Administrator access required' using errcode = '42501'; end if;
  if p_price_paise is null or p_price_paise not between 100 and 100000000 or p_enabled is null then
    raise exception 'Set an INR price between 1 rupee and 10 lakh rupees';
  end if;
  if (p_enabled or p_qr_data_url is not null) and not systemdesign_private.valid_qr(p_qr_data_url) then
    raise exception 'Upload a PNG, JPEG or WebP image no larger than 512 KiB as an encoded data URL';
  end if;
  update systemdesign_private.monetization_settings
    set price_paise = p_price_paise, qr_data_url = p_qr_data_url, enabled = p_enabled where id
    returning * into strict settings;
  return jsonb_build_object('enabled', settings.enabled, 'price_paise', settings.price_paise, 'qr_data_url', settings.qr_data_url);
end;
$$;

create or replace function public.monetization_admin_promo(p_code text, p_kind text, p_amount integer, p_expires_at timestamptz, p_max_uses integer)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare promo systemdesign_private.monetization_promos; normal_code text;
begin
  if public.systemdesign_is_admin() is distinct from true then raise exception 'Administrator access required' using errcode = '42501'; end if;
  if p_code is null or octet_length(p_code) > 64 then raise exception 'Use a 4–32 character promo code'; end if;
  normal_code := upper(trim(p_code));
  if normal_code !~ '^[A-Z0-9_-]{4,32}$' then raise exception 'Use 4–32 letters, digits, underscores or hyphens'; end if;
  if p_kind is null or p_amount is null or not ((p_kind = 'full' and p_amount = 0)
      or (p_kind = 'fixed' and p_amount between 1 and 100000000)
      or (p_kind = 'percent' and p_amount between 1 and 99)) then
    raise exception 'Choose full access, a discount in paise, or a percentage from 1 to 99';
  end if;
  if p_max_uses is not null and p_max_uses <= 0 then raise exception 'Set a positive maximum usage count or leave it blank'; end if;
  insert into systemdesign_private.monetization_promos as current(code, kind, amount, expires_at, max_uses)
    values (normal_code, p_kind, p_amount, p_expires_at, p_max_uses)
    on conflict (code) do update set kind = excluded.kind, amount = excluded.amount,
      expires_at = excluded.expires_at, max_uses = excluded.max_uses
    where excluded.max_uses is null or excluded.max_uses >= current.uses
    returning * into promo;
  if not found then raise exception 'Maximum uses cannot be below the uses already reserved or redeemed'; end if;
  return jsonb_build_object('code', promo.code, 'kind', promo.kind, 'amount', promo.amount,
    'expires_at', promo.expires_at, 'max_uses', promo.max_uses, 'uses', promo.uses);
end;
$$;

create or replace function public.monetization_admin_requests()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.systemdesign_is_admin() is distinct from true then raise exception 'Administrator access required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(r) order by (r.status <> 'pending'), r.created_at) from (
    select id, user_id, status, reference, promo_code, price_paise, amount_paise, created_at, reviewed_at, reviewer_id
      from systemdesign_private.monetization_requests order by (status <> 'pending'), created_at limit 200
  ) r), '[]'::jsonb);
end;
$$;

create or replace function public.monetization_admin_decide(p_id uuid, p_approve boolean)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare request systemdesign_private.monetization_requests; buyer uuid; reviewer uuid := auth.uid();
begin
  if public.systemdesign_is_admin() is distinct from true then raise exception 'Administrator access required' using errcode = '42501'; end if;
  if p_id is null or p_approve is null then raise exception 'Choose a request and a decision'; end if;
  select user_id into buyer from systemdesign_private.monetization_requests where id = p_id;
  if not found then raise exception 'Payment request not found'; end if;
  if buyer is not null then
    perform 1 from auth.users where id = buyer for update;
  end if;
  select * into strict request from systemdesign_private.monetization_requests where id = p_id for update;
  if request.status <> 'pending' then raise exception 'This payment request has already been reviewed'; end if;
  if request.user_id = reviewer then raise exception 'An administrator cannot review their own payment request'; end if;
  if p_approve then
    if request.user_id is null then raise exception 'The buyer account no longer exists'; end if;
    -- Call only after reviewing the real transfer in the administrator's UPI account.
    insert into systemdesign_private.monetization_access(user_id, source) values (request.user_id, 'payment') on conflict do nothing;
  elsif request.promo_code is not null then
    update systemdesign_private.monetization_promos set uses = uses - 1
      where code = request.promo_code and uses > 0;
  end if;
  update systemdesign_private.monetization_requests set status = case when p_approve then 'approved' else 'rejected' end,
    reviewed_at = clock_timestamp(), reviewer_id = reviewer where id = p_id returning * into strict request;
  return jsonb_build_object('id', request.id, 'status', request.status, 'amount_paise', request.amount_paise);
end;
$$;

revoke all on function public.monetization_offer(text),
  public.monetization_redeem(text), public.monetization_submit(text,text), public.monetization_my_requests(),
  public.monetization_admin_settings(integer,text,boolean), public.monetization_admin_promo(text,text,integer,timestamptz,integer),
  public.monetization_admin_requests(), public.monetization_admin_decide(uuid,boolean) from public, anon, authenticated;
grant execute on function public.monetization_offer(text) to anon, authenticated;
grant execute on function public.monetization_redeem(text), public.monetization_submit(text,text), public.monetization_my_requests(),
  public.monetization_admin_settings(integer,text,boolean), public.monetization_admin_promo(text,text,integer,timestamptz,integer),
  public.monetization_admin_requests(), public.monetization_admin_decide(uuid,boolean) to authenticated;

commit;
