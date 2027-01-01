-- Which recorded voice played for an answer, and the 🚩 flags made in the check. Safe to re-run.
alter table public.zhbh_answers add column if not exists voice text;

create table if not exists public.zhbh_flags (
  id text primary key,
  who text not null check (who in ('🐮', '🐶', '🐮🎀', '🐯')),
  skill text not null default '',
  level int not null default 0,
  item text not null default '',
  voice text not null default '',
  tags text not null default '',
  note text not null default '',
  version text not null default '',
  flagged_at timestamptz not null default now()
);
alter table public.zhbh_flags enable row level security;
revoke all on public.zhbh_flags from anon;
grant select, insert on public.zhbh_flags to authenticated;
drop policy if exists "Family can add zhbh_flags" on public.zhbh_flags;
create policy "Family can add zhbh_flags" on public.zhbh_flags for insert to authenticated with check (true);
drop policy if exists "Family can read zhbh_flags" on public.zhbh_flags;
create policy "Family can read zhbh_flags" on public.zhbh_flags for select to authenticated using (true);

-- how often each recorded voice is heard and flagged
create or replace view public.zhbh_voices with (security_invoker = true) as
  select v.voice,
    (select count(*) from public.zhbh_answers a where a.voice = v.voice) as answers,
    (select count(*) from public.zhbh_flags f where f.voice = v.voice) as flags,
    (select count(*) from public.zhbh_flags f where f.voice = v.voice and f.tags ~ '(audio|reading)') as sound_flags
  from (select voice from public.zhbh_answers where voice is not null union select voice from public.zhbh_flags where voice <> '') v
  order by v.voice;
revoke all on public.zhbh_voices from anon;
grant select on public.zhbh_voices to authenticated;

insert into public.app_table_registry (app, object_name, object_type, access, description, repo)
values ('chinese-strokes', 'zhbh_flags', 'table', 'owner', '中文小测 flags on questions and audio', 'ShimmyCane/Index'),
       ('chinese-strokes', 'zhbh_voices', 'view', 'owner', '中文小测 answers and flags per recorded voice', 'ShimmyCane/Index')
on conflict (app, object_name) do nothing;
