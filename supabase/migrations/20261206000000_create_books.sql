create table public.books (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
    title text not null check (length(btrim(title)) > 0),
    author text,
    cover_url text check (cover_url is null or cover_url ~ '^https?://'),
    location text,
    isbn text check (isbn is null or isbn ~ '^97[89][0-9]{10}$'),
    created_at timestamptz not null default now()
);

create index books_owner_isbn_idx on public.books (owner_id, isbn);

alter table public.books enable row level security;
revoke all on public.books from anon, authenticated;
grant select, insert, update, delete on public.books to authenticated;

create policy books_select_own on public.books
    for select to authenticated using ((select auth.uid()) = owner_id);
create policy books_insert_own on public.books
    for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy books_update_own on public.books
    for update to authenticated using ((select auth.uid()) = owner_id)
    with check ((select auth.uid()) = owner_id);
create policy books_delete_own on public.books
    for delete to authenticated using ((select auth.uid()) = owner_id);
