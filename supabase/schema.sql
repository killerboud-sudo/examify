-- Run once in Supabase > SQL Editor. Safe to re-run (also upgrades an older version of the table).
create table if not exists public.exams (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null default 'اختبار بدون اسم',
  data        jsonb not null,                 -- the whole Exam object (src/lib/schema.ts)
  version     int  not null default 1,        -- schema version, see migrate() in src/lib/exams.ts
  level       text not null default '',       -- copied from the exam header, used by the exam bank
  school_year text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.exams add column if not exists level text not null default '';
alter table public.exams add column if not exists school_year text not null default '';
create index if not exists exams_user_updated_idx on public.exams (user_id, updated_at desc);
create index if not exists exams_user_level_year_idx on public.exams (user_id, level, school_year);

-- Row Level Security: every user can only see and change their own exams.
alter table public.exams enable row level security;
drop policy if exists "exams_select_own" on public.exams;
drop policy if exists "exams_insert_own" on public.exams;
drop policy if exists "exams_update_own" on public.exams;
drop policy if exists "exams_delete_own" on public.exams;
create policy "exams_select_own" on public.exams for select using ((select auth.uid()) = user_id);
create policy "exams_insert_own" on public.exams for insert with check ((select auth.uid()) = user_id);
create policy "exams_update_own" on public.exams for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "exams_delete_own" on public.exams for delete using ((select auth.uid()) = user_id);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists exams_touch on public.exams;
create trigger exams_touch before update on public.exams for each row execute function public.touch_updated_at();
