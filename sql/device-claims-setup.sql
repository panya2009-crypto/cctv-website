-- Advance Network RMA / Device Claim History
-- Run this script in Supabase SQL Editor.
create table if not exists public.device_claims (
 id uuid primary key default gen_random_uuid(),
 warranty_id uuid null references public.warranties(id) on delete set null,
 customer_name text,
 device_type text not null default 'Other',
 brand text,
 model text,
 old_serial text not null,
 new_serial text,
 received_date date,
 sent_date date,
 supplier text,
 rma_number text,
 replacement_date date,
 installed_date date,
 status text not null default 'รับอุปกรณ์แล้ว',
 issue text,
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists device_claims_old_serial_idx on public.device_claims(old_serial);
create index if not exists device_claims_new_serial_idx on public.device_claims(new_serial);
create index if not exists device_claims_warranty_idx on public.device_claims(warranty_id);
create index if not exists device_claims_created_idx on public.device_claims(created_at desc);
alter table public.device_claims enable row level security;
-- Explicit grants: table privileges are separate from RLS policies
 grant usage on schema public to authenticated;
 grant select, insert, update, delete on public.device_claims to authenticated;

-- Check recent OTP safely without requiring direct access to OTP table
create or replace function public.device_claim_admin_otp_valid()
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $func$
  select exists (
    select 1 from public.admin_email_otp o
    where o.user_id = auth.uid()
      and lower(o.email) = lower(auth.jwt()->>'email')
      and o.verified_at is not null
      and o.verified_at > now() - interval '30 minutes'
  );
$func$;
revoke all on function public.device_claim_admin_otp_valid() from public;
grant execute on function public.device_claim_admin_otp_valid() to authenticated;

drop policy if exists "Authenticated admins can manage device claims" on public.device_claims;
create policy "Authenticated admins can manage device claims"
on public.device_claims for all to authenticated
using (auth.jwt()->>'email'='panya2009@gmail.com' and public.device_claim_admin_otp_valid())
with check (auth.jwt()->>'email'='panya2009@gmail.com' and public.device_claim_admin_otp_valid());

-- Explicit, narrowly-scoped fallback permissions for OTP lookup by the signed-in user
-- The OTP table remains protected by RLS and users can only read their own rows.
grant select on public.admin_email_otp to authenticated;
drop policy if exists "Users can read their own OTP verification rows" on public.admin_email_otp;
create policy "Users can read their own OTP verification rows"
on public.admin_email_otp for select to authenticated
using (user_id = auth.uid());
