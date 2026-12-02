-- المشاريع الجديدة في Supabase ما بتدّيش صلاحيات للجداول أوتوماتيك
grant usage on schema public to authenticated, service_role;
grant all on public.profiles, public.rooms, public.games, public.game_views to service_role;
grant select on public.profiles, public.rooms, public.games, public.game_views to authenticated;
