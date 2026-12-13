-- =============================================================================
-- Migration 015: Menu Prestasi Siswa (SMT-PRESTASI-001)
-- Direct entry by ADMIN / GURU (langsung sah, tanpa alur verifikasi/poin).
-- =============================================================================

CREATE TABLE IF NOT EXISTS student_achievements (
    achievement_id            VARCHAR(40) PRIMARY KEY,
    academic_year_id          VARCHAR(9) NOT NULL REFERENCES academic_years(academic_year_id) ON DELETE RESTRICT,
    student_id                VARCHAR(20) NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    class_id                  VARCHAR(20) NULL REFERENCES classes(class_id) ON DELETE SET NULL,
    title                     VARCHAR(200) NOT NULL,
    category                  VARCHAR(40) NOT NULL CHECK (category IN (
                                  'AKADEMIK',
                                  'KEAGAMAAN',
                                  'BAHASA_SENI',
                                  'OLAHRAGA',
                                  'ORGANISASI',
                                  'RISET_TEKNOLOGI',
                                  'LAINNYA'
                              )),
    level                     VARCHAR(30) NOT NULL CHECK (level IN (
                                  'MADRASAH',
                                  'KECAMATAN',
                                  'KABUPATEN',
                                  'PROVINSI',
                                  'NASIONAL',
                                  'INTERNASIONAL'
                              )),
    rank_label                VARCHAR(60) NOT NULL DEFAULT 'Juara 1',
    organizer                 VARCHAR(160) NOT NULL DEFAULT '',
    achievement_date          DATE NOT NULL,
    coach_teacher_id          VARCHAR(20) NULL REFERENCES teachers(teacher_id) ON DELETE SET NULL,
    description               TEXT NOT NULL DEFAULT '',
    certificate_file_name     VARCHAR(160) NULL,
    certificate_original_name VARCHAR(200) NULL,
    certificate_mime_type     VARCHAR(60) NULL,
    certificate_file_size     INTEGER NULL,
    recorded_by_user_id       INTEGER NULL REFERENCES users(user_id) ON DELETE SET NULL,
    created_at                TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_achievements_year_date
    ON student_achievements(academic_year_id, achievement_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_achievements_student
    ON student_achievements(student_id, academic_year_id);

CREATE INDEX IF NOT EXISTS idx_student_achievements_coach
    ON student_achievements(coach_teacher_id);

CREATE INDEX IF NOT EXISTS idx_student_achievements_cat_lvl
    ON student_achievements(category, level);
