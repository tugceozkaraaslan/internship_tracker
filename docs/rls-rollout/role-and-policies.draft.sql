-- REVIEW ONLY. Do not apply without approval. Leaves the runtime role NOLOGIN.
BEGIN;
SET LOCAL lock_timeout = '5s';

LOCK TABLE internship_tracker.applications IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'internship_tracker_backend') THEN
        RAISE EXCEPTION 'Runtime role already exists; review the effective privileges first';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_class
        WHERE oid = 'internship_tracker.applications'::regclass AND relrowsecurity
    ) OR EXISTS (
        SELECT 1 FROM pg_policy WHERE polrelid = 'internship_tracker.applications'::regclass
    ) THEN
        RAISE EXCEPTION 'Unexpected RLS state; review before adding policies';
    END IF;
END;
$$;

CREATE ROLE internship_tracker_backend WITH
    NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT NOCREATEROLE NOCREATEDB NOREPLICATION;

DO $$
BEGIN
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO internship_tracker_backend', current_database());
END;
$$;

GRANT USAGE ON SCHEMA internship_tracker TO internship_tracker_backend;
GRANT SELECT, DELETE ON internship_tracker.applications TO internship_tracker_backend;
GRANT INSERT (id, user_id, company, position, country, date, status, url, notes, is_demo)
    ON internship_tracker.applications TO internship_tracker_backend;
GRANT UPDATE (company, position, country, date, status, url, notes, is_demo)
    ON internship_tracker.applications TO internship_tracker_backend;

CREATE POLICY applications_backend_select ON internship_tracker.applications
    FOR SELECT TO internship_tracker_backend
    USING (user_id = NULLIF(current_setting('internship_tracker.user_id', true), '')::uuid);

CREATE POLICY applications_backend_insert ON internship_tracker.applications
    FOR INSERT TO internship_tracker_backend
    WITH CHECK (user_id = NULLIF(current_setting('internship_tracker.user_id', true), '')::uuid);

CREATE POLICY applications_backend_update ON internship_tracker.applications
    FOR UPDATE TO internship_tracker_backend
    USING (user_id = NULLIF(current_setting('internship_tracker.user_id', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('internship_tracker.user_id', true), '')::uuid);

CREATE POLICY applications_backend_delete ON internship_tracker.applications
    FOR DELETE TO internship_tracker_backend
    USING (user_id = NULLIF(current_setting('internship_tracker.user_id', true), '')::uuid);

COMMIT;
