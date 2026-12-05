-- Style is optional: most Philippine routes are sport, so a missing style
-- means "sport by default" rather than a validation error. Existing rows keep
-- their explicit value. Idempotent: both ALTERs are no-ops after the first run.

alter table public.routes alter column style drop not null;
alter table public.routes alter column style drop default;

comment on column public.routes.style is
  'Optional route style; NULL is treated as sport by the UI.';
