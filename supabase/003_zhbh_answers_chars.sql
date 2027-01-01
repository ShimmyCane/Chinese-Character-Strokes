-- The character count stores its answers as skill 'chars' (level = frequency band).
alter table public.zhbh_answers drop constraint if exists zhbh_answers_skill_check;
alter table public.zhbh_answers add constraint zhbh_answers_skill_check check (skill in ('listen', 'speak', 'read', 'write', 'chars'));
