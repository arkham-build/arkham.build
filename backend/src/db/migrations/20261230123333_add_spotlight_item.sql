-- migrate:up

create type spotlight_item_placement as enum ('news', 'spotlight');
create type spotlight_item_image_layout as enum ('banner', 'side');

create table spotlight_item (
  id uuid primary key default uuidv7(),
  placement spotlight_item_placement not null,
  title text not null,
  subtitle text,
  description text not null,
  link_url text not null,
  link_label text not null,
  image_url text,
  image_alt text,
  image_layout spotlight_item_image_layout not null default 'side',
  position integer not null default 0,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now(),

  constraint chk_spotlight_item_ends_after_starts
    check (ends_at is null or ends_at > starts_at)
);

-- migrate:down

drop table if exists spotlight_item;

drop type if exists spotlight_item_image_layout;
drop type if exists spotlight_item_placement;
