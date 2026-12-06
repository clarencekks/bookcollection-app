create table public.member_settings (
    user_id uuid primary key references auth.users(id) on delete cascade,
    theme text not null check (theme in ('light', 'dark'))
);

alter table public.member_settings enable row level security;
revoke all on public.member_settings from anon, authenticated;
grant select, insert, update on public.member_settings to authenticated;

create policy member_settings_select_own on public.member_settings
    for select to authenticated using ((select auth.uid()) = user_id);
create policy member_settings_insert_own on public.member_settings
    for insert to authenticated with check ((select auth.uid()) = user_id);
create policy member_settings_update_own on public.member_settings
    for update to authenticated using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);
