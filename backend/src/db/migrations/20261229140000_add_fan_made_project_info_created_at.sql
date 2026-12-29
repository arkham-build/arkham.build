-- migrate:up

alter table fan_made_project_info add column created_at timestamptz;

update fan_made_project_info
set created_at = coalesce(
  case
    when meta->>'date_updated' ~ '(Z|[+-]\d{2}:?\d{2})$'
      then (meta->>'date_updated')::timestamptz
    else (meta->>'date_updated')::timestamp at time zone 'UTC'
  end,
  now()
);

alter table fan_made_project_info
  alter column created_at set default now(),
  alter column created_at set not null;

-- migrate:down

alter table fan_made_project_info drop column created_at;
