
ALTER TABLE public.clients
  ADD COLUMN is_blacklisted boolean NOT NULL DEFAULT false,
  ADD COLUMN blacklist_reason text,
  ADD COLUMN blacklist_notes text,
  ADD COLUMN blacklisted_at timestamp with time zone,
  ADD COLUMN blacklisted_by text;

ALTER TABLE public.maids
  ADD COLUMN is_blacklisted boolean NOT NULL DEFAULT false,
  ADD COLUMN blacklist_reason text,
  ADD COLUMN blacklist_notes text,
  ADD COLUMN blacklisted_at timestamp with time zone,
  ADD COLUMN blacklisted_by text;
