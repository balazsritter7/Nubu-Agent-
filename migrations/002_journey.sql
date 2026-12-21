alter table leads add column if not exists journey jsonb not null default '{}'::jsonb;
