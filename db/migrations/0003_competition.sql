-- Economics Case Competition platform.
-- All access goes through server code that checks the caller's session; no
-- table is reachable from the browser.

-- One row: the competition and its live state.
create table if not exists comp_settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'SREI Economics Case Competition',
  event_date text not null default '[Competition date]',
  max_teams int not null default 10 check (max_teams between 1 and 50),
  registration_open boolean not null default true,
  access_code_hash text,                     -- sha256(pepper + normalized code); the code itself is never stored
  code_active boolean not null default false,
  code_required boolean not null default true,
  status text not null default 'setup' check (status in ('setup','live','paused','ended')),
  discussion_seconds int not null default 600 check (discussion_seconds between 60 and 7200),
  presentation_minutes int not null default 15 check (presentation_minutes between 1 and 240),
  lock_workspace_at_time_up boolean not null default true,
  results_finalized boolean not null default false,
  results_published boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into comp_settings (id) values (1) on conflict do nothing;

-- Uploaded images (founder/judge photos, signatures). Small files only.
create table if not exists comp_images (
  id uuid primary key default gen_random_uuid(),
  mime text not null check (mime in ('image/png','image/jpeg','image/webp')),
  data bytea not null check (octet_length(data) <= 1500000),
  is_public boolean not null default true,  -- signatures are private (organizer + certificates only)
  created_at timestamptz not null default now()
);

-- Founders and judges shown on the competition homepage and on certificates.
create table if not exists comp_people (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('founder','judge')),
  name text not null check (char_length(name) between 2 and 120),
  title text not null default '',
  photo_id uuid references comp_images(id) on delete set null,
  signature_id uuid references comp_images(id) on delete set null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists comp_teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  name_key text not null unique,               -- lower-case, spaces collapsed: blocks duplicate names
  grade text not null check (char_length(grade) between 1 and 30),
  contact_email text check (contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  join_key text not null unique,               -- secret in the teammates' invite link (shown only to that team)
  color int not null default 0,
  status text not null default 'registered' check (status in ('registered','removed')),
  access_granted_at timestamptz,               -- set when the team entered the competition code
  created_at timestamptz not null default now()
);

create table if not exists comp_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references comp_teams(id) on delete cascade,
  position int not null check (position between 1 and 3),  -- at most three members per team
  full_name text not null check (char_length(full_name) between 2 and 80),
  is_leader boolean not null default false,
  created_at timestamptz not null default now(),
  unique (team_id, position)
);
create unique index if not exists comp_members_name_uq on comp_members (team_id, lower(full_name));
create unique index if not exists comp_members_one_leader on comp_members (team_id) where is_leader;

create table if not exists comp_judges (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  username text not null unique check (username ~ '^[a-z0-9._-]{3,32}$'),
  password_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Opaque session tokens (only their hashes are stored).
create table if not exists comp_sessions (
  token_hash text primary key,
  kind text not null check (kind in ('member','judge','organizer')),
  member_id uuid references comp_members(id) on delete cascade,
  judge_id uuid references comp_judges(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists comp_sessions_member_idx on comp_sessions (member_id);

create table if not exists comp_cases (
  round_number int primary key check (round_number between 1 and 3),
  title text not null,
  summary text not null default '',
  background text not null default '',
  indicators jsonb not null default '[]',      -- [{label, value}]
  population text not null default '',
  challenge text not null default '',
  questions jsonb not null default '[]',       -- ["...", ...]
  instructions text not null default '',
  judging_notes text not null default '',      -- organizer/judges only, never sent to teams
  updated_at timestamptz not null default now()
);

-- Server-authoritative round state.
create table if not exists comp_rounds (
  round_number int primary key check (round_number between 1 and 3),
  stage text not null default 'locked' check (stage in ('locked','unlocked','discussion','presentation','completed')),
  timer_ends_at timestamptz,                   -- running timer
  paused_remaining_ms int,                     -- paused timer
  presentation_ends_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into comp_rounds (round_number) values (1),(2),(3) on conflict do nothing;

create table if not exists comp_workspaces (
  team_id uuid not null references comp_teams(id) on delete cascade,
  round_number int not null references comp_rounds(round_number),
  fields jsonb not null default '{}',          -- {problem, causes, policies, outcomes, risks}
  field_updated jsonb not null default '{}',   -- {field: {at, by}}
  updated_at timestamptz not null default now(),
  primary key (team_id, round_number)
);

create table if not exists comp_submissions (
  team_id uuid not null references comp_teams(id) on delete cascade,
  round_number int not null references comp_rounds(round_number),
  main_problem text not null,
  policy text not null,
  reasoning text not null,
  outcomes text not null,
  limitations text not null,
  submitted_by uuid references comp_members(id) on delete set null,
  submitted_at timestamptz not null default now(),
  presentation_done boolean not null default false,
  primary key (team_id, round_number)
);

create table if not exists comp_scores (
  judge_id uuid not null references comp_judges(id) on delete cascade,
  team_id uuid not null references comp_teams(id) on delete cascade,
  round_number int not null references comp_rounds(round_number),
  understanding int not null check (understanding between 0 and 20),
  reasoning int not null check (reasoning between 0 and 25),
  feasibility int not null check (feasibility between 0 and 25),
  creativity int not null check (creativity between 0 and 15),
  presentation int not null check (presentation between 0 and 15),
  total int generated always as (understanding + reasoning + feasibility + creativity + presentation) stored,
  comments text not null default '',
  updated_at timestamptz not null default now(),
  primary key (judge_id, team_id, round_number)
);

create table if not exists comp_announcements (
  id bigserial primary key,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists comp_certificates (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references comp_members(id) on delete cascade,
  award text not null check (award in ('first','second','third','participation')),
  number text not null unique,
  issued_at timestamptz not null default now(),
  unique (member_id, award)
);

-- Placeholder cases (replace from the organizer dashboard).
insert into comp_cases (round_number, title, summary, background, indicators, population, challenge, questions, instructions, judging_notes) values
(1, '[Placeholder] The Remittance Squeeze',
 'A fictional country''s households depend heavily on money sent home by relatives working abroad. The host country''s currency has fallen sharply.',
 'Placeholder case for testing the platform. Replace this text with the real case before the competition. In the fictional country of Ardania, many families receive monthly transfers from relatives working abroad. This year the currency of the main destination country lost value, so each transfer buys less at home.',
 '[{"label":"Illustrative indicator A","value":"[value]"},{"label":"Illustrative indicator B","value":"[value]"},{"label":"Illustrative indicator C","value":"[value]"}]',
 'Families in rural regions where a large share of household income comes from relatives abroad.',
 'Propose policies that protect household welfare when remittance income falls, without creating long-term dependence.',
 '["What exactly is the problem, and who is most affected?","What are its main causes?","Which policies would you recommend, and why?","What could go wrong with your proposal?"]',
 'You have 10 minutes. Use the workspace to organise your thinking. The team leader submits the final recommendation and presents it to the judges.',
 'Placeholder judging notes: only organizers and judges can see this.'),
(2, '[Placeholder] Jobs at Home',
 'Young graduates leave because local jobs pay too little. Regions are losing skilled workers.',
 'Placeholder case for testing the platform. Replace this text with the real case before the competition.',
 '[{"label":"Illustrative indicator A","value":"[value]"},{"label":"Illustrative indicator B","value":"[value]"}]',
 'University graduates and the regions they leave.',
 'Design policies that make staying or returning an attractive option.',
 '["What is driving young people to leave?","What policies could change the incentives?","How would you measure success?"]',
 'You have 10 minutes. The team leader submits and presents.',
 'Placeholder judging notes.'),
(3, '[Placeholder] The Price of Imports',
 'A currency depreciation has made imported food and medicine more expensive.',
 'Placeholder case for testing the platform. Replace this text with the real case before the competition.',
 '[{"label":"Illustrative indicator A","value":"[value]"},{"label":"Illustrative indicator B","value":"[value]"}]',
 'Low-income urban households that spend a large share of income on imported goods.',
 'Recommend short- and long-term responses that protect vulnerable households.',
 '["Which households are hit hardest, and why?","What are the trade-offs of price controls versus targeted support?","What would you do in the first 30 days?"]',
 'You have 10 minutes. The team leader submits and presents.',
 'Placeholder judging notes.')
on conflict do nothing;
