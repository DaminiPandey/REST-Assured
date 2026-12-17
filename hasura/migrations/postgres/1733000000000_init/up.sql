-- Initial schema for the REST-Assured platform database.
-- Reconstructed from hasura/metadata and the GraphQL queries used by the
-- backend and frontend packages.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.set_current_timestamp_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- users ---------------------------------------------------------------------
CREATE TABLE public.users (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        NOT NULL,
  email       text        NOT NULL UNIQUE,
  password    text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- applications --------------------------------------------------------------
CREATE TABLE public.applications (
  id          serial      PRIMARY KEY,
  name        text        NOT NULL,
  description text,
  status      text        DEFAULT 'pending',
  file_path   text,
  user_id     uuid        NOT NULL REFERENCES public.users (id)
                            ON UPDATE CASCADE ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX applications_user_id_idx ON public.applications (user_id);

-- application_draft_schemas -------------------------------------------------
CREATE TABLE public.application_draft_schemas (
  id             serial  PRIMARY KEY,
  application_id integer NOT NULL REFERENCES public.applications (id)
                           ON UPDATE CASCADE ON DELETE CASCADE,
  json           jsonb,
  status         text    DEFAULT 'draft'
);
CREATE INDEX application_draft_schemas_application_id_idx
  ON public.application_draft_schemas (application_id);

-- application_schemas -------------------------------------------------------
CREATE TABLE public.application_schemas (
  id             serial      PRIMARY KEY,
  application_id integer     NOT NULL REFERENCES public.applications (id)
                               ON UPDATE CASCADE ON DELETE CASCADE,
  name           text        NOT NULL,
  route_name     text,
  json           jsonb,
  status         text,
  model_path     text,
  ddl_path       text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX application_schemas_application_id_idx
  ON public.application_schemas (application_id);

-- operations ----------------------------------------------------------------
CREATE TABLE public.operations (
  id                    serial      PRIMARY KEY,
  application_schema_id integer     NOT NULL REFERENCES public.application_schemas (id)
                                      ON UPDATE CASCADE ON DELETE CASCADE,
  name                  text        NOT NULL,
  is_async              boolean     NOT NULL DEFAULT false,
  is_authenticated      boolean     NOT NULL DEFAULT false,
  is_media              boolean     NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX operations_application_schema_id_idx
  ON public.operations (application_schema_id);

-- deployments ---------------------------------------------------------------
CREATE TABLE public.deployments (
  id             serial      PRIMARY KEY,
  application_id integer     NOT NULL REFERENCES public.applications (id)
                               ON UPDATE CASCADE ON DELETE CASCADE,
  status         text        DEFAULT 'pending',
  log_json       jsonb,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX deployments_application_id_idx ON public.deployments (application_id);

-- keep updated_at current ---------------------------------------------------
CREATE TRIGGER set_users_updated_at BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
CREATE TRIGGER set_applications_updated_at BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
CREATE TRIGGER set_application_schemas_updated_at BEFORE UPDATE ON public.application_schemas
  FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
CREATE TRIGGER set_operations_updated_at BEFORE UPDATE ON public.operations
  FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
CREATE TRIGGER set_deployments_updated_at BEFORE UPDATE ON public.deployments
  FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
