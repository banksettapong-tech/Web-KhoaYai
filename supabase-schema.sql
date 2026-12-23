create table if not exists public.villa_votes (
  id bigint generated always as identity primary key,
  property_id text not null,
  name text not null,
  created_at timestamptz not null default now(),
  user_id uuid
);

alter table public.villa_votes add column if not exists user_id uuid;
alter table public.villa_votes drop constraint if exists villa_votes_property_name_unique;
create unique index if not exists villa_votes_property_user_unique on public.villa_votes (property_id, user_id) where user_id is not null;

create index if not exists villa_votes_property_id_idx
  on public.villa_votes (property_id);

alter table public.villa_votes enable row level security;

create table if not exists public.villa_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.villa_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.villa_users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists villa_sessions_token_expiry_idx on public.villa_sessions (token_hash, expires_at);
alter table public.villa_users enable row level security;
alter table public.villa_sessions enable row level security;

-- Server functions use the Supabase secret key and authenticate every vote action.
grant select, insert, update, delete on table public.villa_votes, public.villa_users, public.villa_sessions to service_role;
grant usage, select on all sequences in schema public to service_role;
