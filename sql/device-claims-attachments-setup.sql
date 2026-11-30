-- Advance Network: claim attachments (Stage 2)
-- Run in Supabase SQL Editor. Private bucket; access limited to verified admin.
create table if not exists public.device_claim_attachments (
 id uuid primary key default gen_random_uuid(),
 claim_id uuid not null references public.device_claims(id) on delete cascade,
 file_name text not null,
 storage_path text not null unique,
 content_type text,
 file_size bigint,
 created_at timestamptz not null default now()
);
create index if not exists device_claim_attachments_claim_idx on public.device_claim_attachments(claim_id,created_at);
alter table public.device_claim_attachments enable row level security;
grant select, insert, delete on public.device_claim_attachments to authenticated;
drop policy if exists "Verified admin manages claim attachment metadata" on public.device_claim_attachments;
create policy "Verified admin manages claim attachment metadata"
on public.device_claim_attachments for all to authenticated
using (auth.jwt()->>'email'='panya2009@gmail.com' and public.device_claim_admin_otp_valid())
with check (auth.jwt()->>'email'='panya2009@gmail.com' and public.device_claim_admin_otp_valid());

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('device-claims','device-claims',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf'];

drop policy if exists "Verified admin access claim files" on storage.objects;
create policy "Verified admin access claim files"
on storage.objects for all to authenticated
using (bucket_id='device-claims' and auth.jwt()->>'email'='panya2009@gmail.com' and public.device_claim_admin_otp_valid())
with check (bucket_id='device-claims' and auth.jwt()->>'email'='panya2009@gmail.com' and public.device_claim_admin_otp_valid());
