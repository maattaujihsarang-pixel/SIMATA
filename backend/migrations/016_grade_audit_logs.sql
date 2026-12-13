-- =========================================================================
-- Migration 016: Immutable Grade Audit Logs (SMT-NILAI-009)
-- Append-only permanent record of every modification/deletion of existing
-- student grades. No DELETE or UPDATE endpoints are exposed in the API.
-- =========================================================================

CREATE TABLE IF NOT EXISTS grade_audit_logs (
    audit_id VARCHAR(64) PRIMARY KEY,
    batch_id VARCHAR(64) NOT NULL,
    academic_year_id VARCHAR(20) NOT NULL,
    assessment_type VARCHAR(30) NOT NULL,
    class_id VARCHAR(50) NOT NULL,
    class_name VARCHAR(100),
    subject_code VARCHAR(30) NOT NULL,
    subject_name VARCHAR(120) NOT NULL,
    student_id VARCHAR(50) NOT NULL,
    student_name VARCHAR(150),
    student_nis VARCHAR(50),
    action_type VARCHAR(20) NOT NULL DEFAULT 'UPDATE',
    old_score NUMERIC(6,2),
    new_score NUMERIC(6,2),
    old_remarks TEXT,
    new_remarks TEXT,
    change_category VARCHAR(60) NOT NULL DEFAULT 'LAINNYA',
    change_reason TEXT NOT NULL,
    source VARCHAR(30) NOT NULL DEFAULT 'MANUAL',
    is_post_publish BOOLEAN NOT NULL DEFAULT FALSE,
    actor_user_id VARCHAR(50),
    actor_username VARCHAR(100),
    actor_name VARCHAR(150),
    actor_role VARCHAR(30),
    ip_address VARCHAR(80),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_grade_audit_year_created
    ON grade_audit_logs(academic_year_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_grade_audit_class_subj_created
    ON grade_audit_logs(class_id, subject_code, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_grade_audit_student_created
    ON grade_audit_logs(student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_grade_audit_batch
    ON grade_audit_logs(batch_id);

CREATE INDEX IF NOT EXISTS idx_grade_audit_actor_role_created
    ON grade_audit_logs(actor_role, created_at DESC);
