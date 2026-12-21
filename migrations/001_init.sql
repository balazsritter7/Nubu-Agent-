create table if not exists leads (
  id text primary key,
  access_token_hash text not null,
  source text not null,
  environment text not null default 'local',
  status text not null,
  is_sample boolean not null default false,
  contact_name text,
  contact_email text,
  contact_phone text,
  furniture_type text,
  location text,
  project_size text,
  schedule text,
  plans_note text,
  budget_range text,
  budget_min_huf bigint,
  budget_max_huf bigint,
  front_material text,
  notes text,
  current_step integer not null default 0,
  qualification_score integer not null default 0,
  qualification_reasons jsonb not null default '[]'::jsonb,
  qualified boolean not null default false,
  inbound_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists messages (
  id text primary key,
  lead_id text not null references leads(id),
  role text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists uploads (
  id text primary key,
  lead_id text not null references leads(id),
  original_name text not null,
  stored_name text not null,
  mime_type text not null,
  byte_size integer not null,
  sha256 text not null,
  content bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists activity_log (
  id text primary key,
  lead_id text,
  kind text not null,
  message text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists notification_log (
  id text primary key,
  lead_id text not null references leads(id),
  channel text not null,
  target text not null,
  status text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists leads_status_idx on leads (status);
create index if not exists leads_created_idx on leads (created_at desc);
create index if not exists messages_lead_idx on messages (lead_id, created_at);
create index if not exists uploads_lead_idx on uploads (lead_id);
create index if not exists activity_lead_idx on activity_log (lead_id, created_at desc);
create index if not exists notification_lead_idx on notification_log (lead_id, created_at desc);
