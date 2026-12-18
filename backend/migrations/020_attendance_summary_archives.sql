-- =============================================================================
-- Migration 020: Monthly Attendance Summaries & Academic Year Cold Archives
-- Feature: SMT-PRESENSI-005 (Tahap 2 Penyederhanaan Presensi Jangka Panjang)
-- Keeps 100% of raw student_attendance & teacher_attendance rows intact while
-- maintaining fast monthly rollups and read-only academic year archive locks.
-- =============================================================================

CREATE TABLE IF NOT EXISTS student_attendance_monthly_summary (
    academic_year_id    VARCHAR(9) NOT NULL
                        REFERENCES academic_years(academic_year_id) ON DELETE CASCADE,
    summary_month       VARCHAR(7) NOT NULL,
    student_id          VARCHAR(50) NOT NULL
                        REFERENCES students(student_id) ON DELETE CASCADE,
    class_id            VARCHAR(50) NOT NULL
                        REFERENCES classes(class_id) ON DELETE CASCADE,
    total_days          INTEGER NOT NULL DEFAULT 0,
    kbm_days            INTEGER NOT NULL DEFAULT 0,
    daily_activity_days INTEGER NOT NULL DEFAULT 0,
    hadir_days          INTEGER NOT NULL DEFAULT 0,
    izin_days           INTEGER NOT NULL DEFAULT 0,
    sakit_days          INTEGER NOT NULL DEFAULT 0,
    alpa_days           INTEGER NOT NULL DEFAULT 0,
    total_jp            INTEGER NOT NULL DEFAULT 0,
    hadir_jp            INTEGER NOT NULL DEFAULT 0,
    izin_jp             INTEGER NOT NULL DEFAULT 0,
    sakit_jp            INTEGER NOT NULL DEFAULT 0,
    alpa_jp             INTEGER NOT NULL DEFAULT 0,
    raw_rows_count      INTEGER NOT NULL DEFAULT 0,
    is_locked           BOOLEAN NOT NULL DEFAULT FALSE,
    generated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (academic_year_id, summary_month, student_id, class_id)
);

CREATE TABLE IF NOT EXISTS teacher_attendance_monthly_summary (
    academic_year_id    VARCHAR(9) NOT NULL
                        REFERENCES academic_years(academic_year_id) ON DELETE CASCADE,
    summary_month       VARCHAR(7) NOT NULL,
    teacher_id          VARCHAR(50) NOT NULL
                        REFERENCES teachers(teacher_id) ON DELETE CASCADE,
    total_days          INTEGER NOT NULL DEFAULT 0,
    kbm_days            INTEGER NOT NULL DEFAULT 0,
    daily_activity_days INTEGER NOT NULL DEFAULT 0,
    hadir_days          INTEGER NOT NULL DEFAULT 0,
    izin_days           INTEGER NOT NULL DEFAULT 0,
    sakit_days          INTEGER NOT NULL DEFAULT 0,
    alpa_days           INTEGER NOT NULL DEFAULT 0,
    total_jp            INTEGER NOT NULL DEFAULT 0,
    hadir_jp            INTEGER NOT NULL DEFAULT 0,
    izin_jp             INTEGER NOT NULL DEFAULT 0,
    sakit_jp            INTEGER NOT NULL DEFAULT 0,
    alpa_jp             INTEGER NOT NULL DEFAULT 0,
    auto_alpa_jp        INTEGER NOT NULL DEFAULT 0,
    raw_rows_count      INTEGER NOT NULL DEFAULT 0,
    is_locked           BOOLEAN NOT NULL DEFAULT FALSE,
    generated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (academic_year_id, summary_month, teacher_id)
);

CREATE TABLE IF NOT EXISTS attendance_year_archives (
    academic_year_id      VARCHAR(9) PRIMARY KEY
                          REFERENCES academic_years(academic_year_id) ON DELETE CASCADE,
    is_archived           BOOLEAN NOT NULL DEFAULT FALSE,
    archived_at           TIMESTAMPTZ NULL,
    archived_by_user_id   INTEGER NULL
                          REFERENCES users(user_id) ON DELETE SET NULL,
    archive_note          TEXT NULL,
    student_raw_rows      INTEGER NOT NULL DEFAULT 0,
    teacher_raw_rows      INTEGER NOT NULL DEFAULT 0,
    student_summary_rows  INTEGER NOT NULL DEFAULT 0,
    teacher_summary_rows  INTEGER NOT NULL DEFAULT 0,
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_attendance_ay_date
    ON student_attendance (academic_year_id, attendance_date DESC, student_id);

CREATE INDEX IF NOT EXISTS idx_teacher_attendance_ay_date
    ON teacher_attendance (academic_year_id, attendance_date DESC, teacher_id);

CREATE INDEX IF NOT EXISTS idx_sam_summary_ay_month
    ON student_attendance_monthly_summary (academic_year_id, summary_month DESC);

CREATE INDEX IF NOT EXISTS idx_tam_summary_ay_month
    ON teacher_attendance_monthly_summary (academic_year_id, summary_month DESC);
