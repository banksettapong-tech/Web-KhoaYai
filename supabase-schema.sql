create table if not exists public.villa_votes (
  id bigint generated always as identity primary key,
  property_id text not null,
  name text not null,
  created_at timestamptz not null default now(),
  constraint villa_votes_property_name_unique unique (property_id, name)
);

create index if not exists villa_votes_property_id_idx
  on public.villa_votes (property_id);

alter table public.villa_votes enable row level security;
