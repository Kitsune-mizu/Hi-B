BEGIN;

-- New public tables must receive explicit API grants.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE SELECT, INSERT, UPDATE, DELETE
  ON TABLES FROM anon, authenticated, service_role;

-- New public sequences must receive explicit API grants.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE USAGE, SELECT
  ON SEQUENCES FROM anon, authenticated, service_role;

-- New public functions must receive explicit API grants.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE
  ON FUNCTIONS FROM anon, authenticated, service_role;

-- Undo the schema-specific PUBLIC grant captured by the reconcile migration.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Revoke PostgreSQL's global default EXECUTE grant on new functions.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

COMMIT;