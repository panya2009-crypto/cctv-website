-- Advance Network: encrypted device credentials, separate from warranties.
-- This migration creates a new table only; it does not modify or delete existing warranty records.
create table if not exists public.admin_device_credentials (
  id uuid primary key default gen_random_uuid(),
  warranty_id uuid not null references public.warranties(id) on delete cascade,
  equipment_index integer not null check (equipment_index >= 0),
  ip_ciphertext text,
  ip_iv text,
  username_ciphertext text,
  username_iv text,
  password_ciphertext text,
  password_iv text,
  updated_at timestamptz not null default now(),
  unique(warranty_id, equipment_index)
);
alter table public.admin_device_credentials enable row level security;
revoke all on public.admin_device_credentials from anon, authenticated, public;
-- No client roles receive direct access. The Edge Function uses service-role access only.
