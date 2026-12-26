-- REVIEW ONLY. Use only after an approved rollout and explicit rollback approval.
-- Stop the backend and drain/verify the runtime role's sessions first.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER ROLE internship_tracker_backend NOLOGIN;

DROP POLICY IF EXISTS applications_backend_select ON internship_tracker.applications;
DROP POLICY IF EXISTS applications_backend_insert ON internship_tracker.applications;
DROP POLICY IF EXISTS applications_backend_update ON internship_tracker.applications;
DROP POLICY IF EXISTS applications_backend_delete ON internship_tracker.applications;

REVOKE SELECT, DELETE ON internship_tracker.applications FROM internship_tracker_backend;
REVOKE INSERT (id, user_id, company, position, country, date, status, url, notes, is_demo)
    ON internship_tracker.applications FROM internship_tracker_backend;
REVOKE UPDATE (company, position, country, date, status, url, notes, is_demo)
    ON internship_tracker.applications FROM internship_tracker_backend;
REVOKE USAGE ON SCHEMA internship_tracker FROM internship_tracker_backend;

DO $$
BEGIN
    EXECUTE format('REVOKE CONNECT ON DATABASE %I FROM internship_tracker_backend', current_database());
END;
$$;

COMMIT;
