-- Preserve baseline extension and reserved schema declarations.
-- pg_cron scheduling and cleanup automation remain intentionally disabled.

begin;

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

create schema if not exists private_admin;

revoke all on schema private_admin
from public, anon, authenticated, service_role;

grant usage on schema private_admin to service_role;

commit;
