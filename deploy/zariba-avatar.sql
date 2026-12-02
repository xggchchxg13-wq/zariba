-- صورة الحساب: كل لاعب يختار حيوان من حيوانات اللعبة
alter table public.profiles add column if not exists avatar text
  check (avatar in ('rooster','goose','cat','dog','sheep','goat','donkey','pig','cow','horse','rat'));
grant update (avatar) on public.profiles to authenticated;
create policy "players set their own picture" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
