-- Enable required extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";   -- for full-text search

-- ─── LINKS ────────────────────────────────────────────────────────────────────
create table public.links (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  url           text not null,
  title         text,
  description   text,
  image_url     text,
  site_name     text,
  favicon_url   text,
  reader_html   text,          -- cached readability output
  is_read       boolean not null default false,
  is_archived   boolean not null default false,
  read_at       timestamptz,
  sr_due_at     timestamptz,   -- spaced-repetition next review date
  sr_interval   int default 1, -- days until next review
  sr_ease       float default 2.5,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- full-text search vector
  fts           tsvector generated always as (
    to_tsvector('english',
      coalesce(title, '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(url, '')
    )
  ) stored
);

create index links_user_id_idx   on public.links(user_id);
create index links_fts_idx       on public.links using gin(fts);
create index links_sr_due_idx    on public.links(sr_due_at) where sr_due_at is not null;
create index links_created_idx   on public.links(created_at desc);

-- ─── TAGS ─────────────────────────────────────────────────────────────────────
create table public.tags (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  color      text not null default '#6366f1',
  created_at timestamptz not null default now(),
  unique(user_id, name)
);

create index tags_user_id_idx on public.tags(user_id);

-- ─── LINK TAGS (join table) ───────────────────────────────────────────────────
create table public.link_tags (
  link_id uuid not null references public.links(id) on delete cascade,
  tag_id  uuid not null references public.tags(id)  on delete cascade,
  primary key (link_id, tag_id)
);

create index link_tags_tag_id_idx on public.link_tags(tag_id);

-- ─── SR REVIEW LOG ────────────────────────────────────────────────────────────
create table public.sr_reviews (
  id          uuid primary key default uuid_generate_v4(),
  link_id     uuid not null references public.links(id) on delete cascade,
  user_id     uuid not null references auth.users(id)   on delete cascade,
  rating      int not null check (rating between 1 and 5),
  reviewed_at timestamptz not null default now()
);

-- ─── ROW LEVEL SECURITY ───────────────────────────────────────────────────────
alter table public.links     enable row level security;
alter table public.tags      enable row level security;
alter table public.link_tags enable row level security;
alter table public.sr_reviews enable row level security;

-- links
create policy "Users see own links"
  on public.links for select using (auth.uid() = user_id);
create policy "Users insert own links"
  on public.links for insert with check (auth.uid() = user_id);
create policy "Users update own links"
  on public.links for update using (auth.uid() = user_id);
create policy "Users delete own links"
  on public.links for delete using (auth.uid() = user_id);

-- tags
create policy "Users see own tags"
  on public.tags for select using (auth.uid() = user_id);
create policy "Users insert own tags"
  on public.tags for insert with check (auth.uid() = user_id);
create policy "Users update own tags"
  on public.tags for update using (auth.uid() = user_id);
create policy "Users delete own tags"
  on public.tags for delete using (auth.uid() = user_id);

-- link_tags (derive permission from the linked link)
create policy "Users see own link_tags"
  on public.link_tags for select
  using (exists (select 1 from public.links l where l.id = link_id and l.user_id = auth.uid()));
create policy "Users insert own link_tags"
  on public.link_tags for insert
  with check (exists (select 1 from public.links l where l.id = link_id and l.user_id = auth.uid()));
create policy "Users delete own link_tags"
  on public.link_tags for delete
  using (exists (select 1 from public.links l where l.id = link_id and l.user_id = auth.uid()));

-- sr_reviews
create policy "Users see own reviews"
  on public.sr_reviews for select using (auth.uid() = user_id);
create policy "Users insert own reviews"
  on public.sr_reviews for insert with check (auth.uid() = user_id);

-- ─── UPDATED_AT TRIGGER ───────────────────────────────────────────────────────
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger links_updated_at
  before update on public.links
  for each row execute procedure public.handle_updated_at();

-- ─── FULL-TEXT SEARCH FUNCTION ────────────────────────────────────────────────
create or replace function public.search_links(
  p_user_id uuid,
  p_query   text,
  p_limit   int  default 20,
  p_offset  int  default 0
)
returns table (
  id uuid, url text, title text, description text,
  image_url text, site_name text, favicon_url text,
  is_read bool, is_archived bool, created_at timestamptz,
  rank float4
)
language sql stable as $$
  select
    l.id, l.url, l.title, l.description,
    l.image_url, l.site_name, l.favicon_url,
    l.is_read, l.is_archived, l.created_at,
    ts_rank(l.fts, websearch_to_tsquery('english', p_query)) as rank
  from public.links l
  where l.user_id = p_user_id
    and l.fts @@ websearch_to_tsquery('english', p_query)
  order by rank desc, l.created_at desc
  limit p_limit offset p_offset;
$$;
