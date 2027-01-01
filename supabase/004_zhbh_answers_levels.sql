-- The check now has twelve levels (to the end of high school).
alter table public.zhbh_answers drop constraint if exists zhbh_answers_level_check;
alter table public.zhbh_answers add constraint zhbh_answers_level_check check (level between 1 and 13);
