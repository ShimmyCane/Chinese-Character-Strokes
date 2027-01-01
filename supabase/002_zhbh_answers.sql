-- 中文小测: every answer and tutor mark, one row each, in the Family project.
-- `who` is the family member's emoji (no names). No writing and no recordings are stored. Safe to re-run.

create table if not exists public.zhbh_answers (
  id text primary key,
  who text not null check (who in ('🐮', '🐶', '🐮🎀', '🐯')),
  skill text not null check (skill in ('listen', 'speak', 'read', 'write')),
  level int not null check (level between 1 and 10),
  score numeric not null check (score in (0, 0.5, 1)),
  source text not null default 'check' check (source in ('check', 'tutor')),
  item text not null default '',
  removed boolean not null default false,
  version text not null default '',
  answered_at timestamptz not null default now()
);

alter table public.zhbh_answers enable row level security;
revoke all on public.zhbh_answers from anon;
grant select, insert, update on public.zhbh_answers to authenticated;

drop policy if exists "Family can add zhbh_answers" on public.zhbh_answers;
create policy "Family can add zhbh_answers" on public.zhbh_answers for insert to authenticated with check (true);
drop policy if exists "Family can read zhbh_answers" on public.zhbh_answers;
create policy "Family can read zhbh_answers" on public.zhbh_answers for select to authenticated using (true);
drop policy if exists "Family can update zhbh_answers" on public.zhbh_answers;
create policy "Family can update zhbh_answers" on public.zhbh_answers for update to authenticated using (true) with check (true);

-- one line per person, skill and level
create or replace view public.zhbh_levels with (security_invoker = true) as
  select who, skill, level, count(*) as answers, round(avg(score), 2) as pass_rate, max(answered_at) as last_at
  from public.zhbh_answers where not removed
  group by who, skill, level;
revoke all on public.zhbh_levels from anon;
grant select on public.zhbh_levels to authenticated;

insert into public.app_table_registry (app, object_name, object_type, access, description, repo)
values ('chinese-strokes', 'zhbh_answers', 'table', 'owner', '中文小测 answers, by emoji (family)', 'ShimmyCane/Index'),
       ('chinese-strokes', 'zhbh_levels', 'view', 'owner', '中文小测 answers summed by person, skill and level', 'ShimmyCane/Index')
on conflict (app, object_name) do nothing;
