-- Platform: member experience, publishing, Research Forum, notifications and admin.
-- Additive only: no existing row is deleted. All access goes through server code.

-- Profiles: sign-up is one step now, so these details are optional (editable in settings).
alter table profiles alter column country drop not null;
alter table profiles alter column institution drop not null;
alter table profiles alter column education_level drop not null;

-- Per-member settings. Roles here are only 'member' or 'judge' and are changed
-- only from the admin dashboard; administrator access is never stored here.
create table if not exists member_settings (
  user_id text primary key references "user"(id) on delete cascade,
  notify_email boolean not null default true,
  notify_events boolean not null default true,
  notify_research boolean not null default true,
  role text not null default 'member' check (role in ('member','judge')),
  status text not null default 'active' check (status in ('active','suspended')),
  updated_at timestamptz not null default now()
);

-- Uploaded files: images (public) and research papers (private). Small files only.
create table if not exists media (
  id uuid primary key default gen_random_uuid(),
  filename text not null default '',
  mime text not null check (mime in ('image/png','image/jpeg','image/webp','application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  size int not null check (size > 0 and size <= 4200000),
  data bytea not null,
  is_public boolean not null default true,
  owner_user_id text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists post_categories (
  id serial primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '',
  sort int not null default 0,
  created_at timestamptz not null default now()
);
insert into post_categories (slug, name, sort) values
  ('migration-economics','Migration Economics',1),
  ('development-economics','Development Economics',2),
  ('international-trade','International Trade',3),
  ('monetary-economics','Monetary Economics',4),
  ('public-policy','Public Policy',5),
  ('central-asian-economies','Central Asian Economies',6),
  ('finance-and-banking','Finance and Banking',7),
  ('economic-history','Economic History',8),
  ('global-economic-affairs','Global Economic Affairs',9)
on conflict do nothing;

-- Articles, working papers and weekly briefs.
-- Visible to the public only when status = 'published' and published_at <= now()
-- (a future published_at is a scheduled post).
create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('article','paper','brief')),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,120}$'),
  title text not null check (char_length(title) between 2 and 220),
  subtitle text not null default '',
  summary text not null default '',
  body text not null default '',
  author text not null default '',
  category_id int references post_categories(id) on delete set null,
  cover_media_id uuid references media(id) on delete set null,
  cover_url text not null default '',
  cover_alt text not null default '',
  status text not null default 'draft' check (status in ('draft','published','deleted')),
  published_at timestamptz,
  featured boolean not null default false,
  refs jsonb not null default '[]',      -- ["Reference text", ...]
  tags jsonb not null default '[]',
  meta jsonb not null default '{}',      -- kind-specific fields (paper number, PDF, findings, part, number)
  sort_number int,
  created_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, slug)
);
create index if not exists posts_public_idx on posts (kind, status, published_at desc);

create table if not exists saved_items (
  user_id text not null references "user"(id) on delete cascade,
  kind text not null check (kind in ('article','paper','brief')),
  slug text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, slug)
);

create table if not exists post_views (
  user_id text not null references "user"(id) on delete cascade,
  kind text not null check (kind in ('article','paper','brief')),
  slug text not null,
  viewed_at timestamptz not null default now(),
  primary key (user_id, kind, slug)
);

create table if not exists notifications (
  id bigserial primary key,
  user_id text not null references "user"(id) on delete cascade,
  category text not null default 'account' check (category in ('account','events','research')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '',
  link text not null default '',
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
create unique index if not exists notifications_dedupe_uq on notifications (user_id, dedupe_key) where dedupe_key is not null;

create table if not exists site_announcements (
  id bigserial primary key,
  title text not null check (char_length(title) between 2 and 160),
  body text not null default '',
  link text not null default '',
  placement text not null default 'dashboard' check (placement in ('dashboard','forum','competition','all')),
  active boolean not null default true,
  created_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Research Forum editions. The current edition's details come from content/forum.json.
create table if not exists forum_editions (
  id serial primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  season text not null default '',
  edition_label text not null default '',
  theme text not null default '',
  intro text not null default '',
  dates_text text not null default '',
  starts_on date,
  ends_on date,
  submission_deadline timestamptz,
  eligibility text not null default '',
  format text not null default '',
  instructions text not null default '',
  requirements text not null default '',
  themes jsonb not null default '[]',
  timeline jsonb not null default '[]',
  rubric jsonb not null default '[]',
  awards jsonb not null default '[]',
  faq jsonb not null default '[]',        -- [{q, a}]
  categories jsonb not null default '[]', -- submission categories
  status text not null default 'upcoming' check (status in ('draft','upcoming','open','closed','archived')),
  submissions_open boolean not null default false,
  is_current boolean not null default false,
  summary text not null default '',       -- shown in the archive after the edition
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists forum_editions_one_current on forum_editions (is_current) where is_current;

create table if not exists forum_submissions (
  id uuid primary key default gen_random_uuid(),
  edition_id int not null references forum_editions(id) on delete cascade,
  user_id text not null references "user"(id) on delete cascade,
  title text not null default '',
  abstract text not null default '',
  category text not null default '',
  author_name text not null default '',
  co_authors text not null default '',
  institution text not null default '',
  extra text not null default '',
  file_id uuid references media(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','submitted','under_review','revision_requested','accepted','rejected')),
  feedback text not null default '',
  reopened boolean not null default false,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (edition_id, user_id)
);

-- Admin step-up: tied to one sign-in session, expires.
create table if not exists admin_elevations (
  session_id text primary key,
  user_id text not null references "user"(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists activity_log (
  id bigserial primary key,
  actor_user_id text,
  actor_email text not null default '',
  action text not null,
  record text not null default '',
  result text not null default 'ok',
  created_at timestamptz not null default now()
);
create index if not exists activity_log_time_idx on activity_log (created_at desc);

create table if not exists platform_settings (
  id int primary key default 1 check (id = 1),
  signups_open boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into platform_settings (id) values (1) on conflict do nothing;

-- Competition: link teams to accounts, team identifiers, approval and waitlist,
-- and scoring categories that the organizer can configure.
alter table comp_teams add column if not exists owner_user_id text references "user"(id) on delete set null;
alter table comp_teams add column if not exists team_code text;
create unique index if not exists comp_teams_code_uq on comp_teams (team_code) where team_code is not null;
alter table comp_teams drop constraint if exists comp_teams_status_check;
alter table comp_teams add constraint comp_teams_status_check
  check (status in ('registered','pending','waitlist','rejected','removed'));
alter table comp_members add column if not exists user_id text references "user"(id) on delete set null;
create unique index if not exists comp_members_user_uq on comp_members (user_id) where user_id is not null;

alter table comp_settings add column if not exists require_approval boolean not null default false;
alter table comp_settings add column if not exists criteria jsonb not null default
  '[{"key":"understanding","label":"Understanding of the economic problem","max":20},
    {"key":"reasoning","label":"Economic reasoning and analytical depth","max":25},
    {"key":"feasibility","label":"Feasibility of proposed policies","max":25},
    {"key":"creativity","label":"Creativity and originality","max":15},
    {"key":"presentation","label":"Presentation and communication","max":15}]';
alter table comp_scores drop constraint if exists comp_scores_understanding_check;
alter table comp_scores drop constraint if exists comp_scores_reasoning_check;
alter table comp_scores drop constraint if exists comp_scores_feasibility_check;
alter table comp_scores drop constraint if exists comp_scores_creativity_check;
alter table comp_scores drop constraint if exists comp_scores_presentation_check;
alter table comp_scores add constraint comp_scores_marks_range check (
  understanding between 0 and 100 and reasoning between 0 and 100 and feasibility between 0 and 100
  and creativity between 0 and 100 and presentation between 0 and 100);

-- Give existing teams an identifier.
with numbered as (
  select id, row_number() over (order by created_at) as n from comp_teams where team_code is null
)
update comp_teams t set team_code = 'SREI-' || lpad(numbered.n::text, 3, '0')
from numbered where t.id = numbered.id
  and not exists (select 1 from comp_teams x where x.team_code = 'SREI-' || lpad(numbered.n::text, 3, '0'));
