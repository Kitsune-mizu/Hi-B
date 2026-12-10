-- Disable the unused pg_graphql extension.
-- Safe for environments where the extension is not installed.
DROP EXTENSION IF EXISTS pg_graphql;
