-- Multiple administrators. Each admin row is tied to an existing account (user_id),
-- so an email address alone never grants access (sign-up does not verify emails).
-- The owner row (is_owner) is kept by email as well and can never be removed in the app.
alter table admin_users add column if not exists user_id text references "user"(id) on delete set null;
alter table admin_users add column if not exists is_owner boolean not null default false;
alter table admin_users add column if not exists added_by text not null default '';
alter table admin_users add column if not exists created_at timestamptz not null default now();

insert into admin_users (email, is_owner) values ('ulashovmuhammadjon1@gmail.com', true)
  on conflict (email) do update set is_owner = true;

-- Rows from before this migration were all the owner's seed; bind them to their accounts.
update admin_users a set user_id = u.id from "user" u where a.user_id is null and lower(u.email) = a.email;

create unique index if not exists admin_users_user_id_key on admin_users (user_id) where user_id is not null;
