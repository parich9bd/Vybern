-- PostgreSQL-native catalogue search uses these trusted contrib extensions.
-- IF NOT EXISTS makes this safe for existing deployments where an operator
-- has already enabled either extension.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;
