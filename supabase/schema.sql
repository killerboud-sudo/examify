-- Run once in Supabase > SQL Editor.
create table if not exists public.exams (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null default 'اختبار بدون اسم',
  data        jsonb not null,                 -- the whole Exam object (src/lib/schema.ts)
  version     int  not null default 1,        -- schema version, see migrate() in src/lib/exams.ts
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists exams_user_updated_idx on public.exams (user_id, updated_at desc);

-- Row Level Security: every user can only see and change their own exams.
alter table public.exams enable row level security;
create policy "exams_select_own" on public.exams for select using ((select auth.uid()) = user_id);
create policy "exams_insert_own" on public.exams for insert with check ((select auth.uid()) = user_id);
create policy "exams_update_own" on public.exams for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "exams_delete_own" on public.exams for delete using ((select auth.uid()) = user_id);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists exams_touch on public.exams;
create trigger exams_touch before update on public.exams for each row execute function public.touch_updated_at();
