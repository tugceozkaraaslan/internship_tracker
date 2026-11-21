-- Review before applying.
-- This migration makes no changes to existing row values.

BEGIN;

SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'internship_tracker'
          AND tablename = 'applications'
    ) THEN
        RAISE EXCEPTION
        'Review existing applications RLS policies before applying ownership migration';
    END IF;
END;
$$;

ALTER TABLE internship_tracker.applications
    ADD COLUMN IF NOT EXISTS user_id uuid;

ALTER TABLE internship_tracker.applications
    ADD CONSTRAINT applications_user_id_fkey
        FOREIGN KEY (user_id)
        REFERENCES auth.users (id)
        ON DELETE RESTRICT,
    ADD CONSTRAINT applications_owner_required
        CHECK (user_id IS NOT NULL) NOT VALID;

CREATE INDEX applications_user_order_idx
    ON internship_tracker.applications (user_id, created_order);

REVOKE ALL ON TABLE internship_tracker.applications
    FROM PUBLIC, anon, authenticated;

ALTER TABLE internship_tracker.applications
    ENABLE ROW LEVEL SECURITY;

COMMIT;