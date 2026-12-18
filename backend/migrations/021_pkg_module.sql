-- =============================================================================
-- Migration 021: PKG (Penilaian Kinerja Guru Madrasah — Juknis 1843/2021)
-- Feature: SMT-PKG-001 (Admin-only internal teacher performance evaluation)
-- =============================================================================

CREATE TABLE IF NOT EXISTS pkg_settings (
    academic_year_id        VARCHAR(9) PRIMARY KEY
                            REFERENCES academic_years(academic_year_id) ON DELETE CASCADE,
    madrasah_name           VARCHAR(150) NOT NULL DEFAULT 'MA At-Taujih Sarang',
    madrasah_phone          VARCHAR(60) NULL,
    madrasah_kelurahan      VARCHAR(100) NULL,
    madrasah_kecamatan      VARCHAR(100) NULL,
    madrasah_kabupaten      VARCHAR(100) NULL,
    madrasah_provinsi       VARCHAR(100) NULL,
    kamad_name              VARCHAR(150) NULL,
    kamad_nip               VARCHAR(50) NULL,
    kamad_nuptk_nrg         VARCHAR(80) NULL,
    kamad_ttl               VARCHAR(120) NULL,
    kamad_golongan          VARCHAR(20) NOT NULL DEFAULT 'NON_ASN',
    kamad_pangkat_custom    VARCHAR(120) NULL,
    kamad_tmt               VARCHAR(60) NULL,
    kamad_masa_kerja        VARCHAR(60) NULL,
    kamad_gender            VARCHAR(20) NULL,
    kamad_education         VARCHAR(50) NULL,
    kamad_specialization    VARCHAR(120) NULL,
    kamad_prodi             VARCHAR(120) NULL,
    assessor_name           VARCHAR(150) NULL,
    assessor_nip            VARCHAR(50) NULL,
    assessor_golongan       VARCHAR(20) NOT NULL DEFAULT 'NON_ASN',
    assessor_pangkat_custom VARCHAR(120) NULL,
    assessor_sk_title       VARCHAR(120) NOT NULL DEFAULT 'Tim Penilai PKG',
    assessor_sk_number      VARCHAR(100) NULL,
    assessor_sk_date        VARCHAR(60) NULL,
    assessor_sk_valid_until VARCHAR(100) NULL,
    default_period_label    VARCHAR(120) NULL,
    default_assessment_kind VARCHAR(20) NOT NULL DEFAULT 'SUMATIF'
                            CHECK (default_assessment_kind IN ('FORMATIF', 'SUMATIF', 'KEMAJUAN')),
    updated_by_user_id      INTEGER NULL
                            REFERENCES users(user_id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pkg_assessments (
    pkg_id                      VARCHAR(64) PRIMARY KEY,
    academic_year_id            VARCHAR(9) NOT NULL
                                REFERENCES academic_years(academic_year_id) ON DELETE RESTRICT,
    teacher_id                  VARCHAR(20) NOT NULL
                                REFERENCES teachers(teacher_id) ON DELETE RESTRICT,
    assessment_kind             VARCHAR(20) NOT NULL DEFAULT 'SUMATIF'
                                CHECK (assessment_kind IN ('FORMATIF', 'SUMATIF', 'KEMAJUAN')),
    primary_type                VARCHAR(30) NOT NULL DEFAULT 'GURU_MAPEL'
                                CHECK (primary_type IN ('GURU_MAPEL', 'GURU_BK', 'GURU_TIK')),
    additional_role             VARCHAR(40) NOT NULL DEFAULT 'NONE'
                                CHECK (additional_role IN (
                                  'NONE',
                                  'WAKA_AKADEMIK',
                                  'WAKA_KESISWAAN',
                                  'WAKA_SARPRAS',
                                  'WAKA_HUMAS',
                                  'WAKA_ASRAMA',
                                  'KEPALA_PERPUSTAKAAN',
                                  'KEPALA_LABORATORIUM'
                                )),
    status                      VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
                                CHECK (status IN ('DRAFT', 'FINAL')),
    period_label                VARCHAR(120) NULL,
    assessment_date             DATE NOT NULL DEFAULT CURRENT_DATE,
    is_asn                      BOOLEAN NOT NULL DEFAULT FALSE,
    golongan                    VARCHAR(20) NOT NULL DEFAULT 'NON_ASN',
    pangkat_custom              VARCHAR(120) NULL,
    tmt_guru                    VARCHAR(60) NULL,
    tmt_additional              VARCHAR(60) NULL,
    masa_kerja                  VARCHAR(60) NULL,
    nuptk_nrg                   VARCHAR(80) NULL,
    specialization              VARCHAR(120) NULL,
    program_keahlian            VARCHAR(150) NULL,
    teaching_hours_jm           NUMERIC(5,2) NULL,
    mandatory_hours_jwm         NUMERIC(5,2) NOT NULL DEFAULT 24,
    assessor_override_json      JSONB NOT NULL DEFAULT '{}'::jsonb,
    primary_scores_json         JSONB NOT NULL DEFAULT '{}'::jsonb,
    additional_scores_json      JSONB NOT NULL DEFAULT '{}'::jsonb,
    computed_summary_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
    primary_raw_score           NUMERIC(6,2) NOT NULL DEFAULT 0,
    primary_max_score           NUMERIC(6,2) NOT NULL DEFAULT 56,
    primary_converted_score     NUMERIC(6,2) NOT NULL DEFAULT 0,
    primary_predicate           VARCHAR(30) NULL,
    additional_raw_score        NUMERIC(6,2) NULL,
    additional_max_score        NUMERIC(6,2) NULL,
    additional_converted_score  NUMERIC(6,2) NULL,
    additional_predicate        VARCHAR(30) NULL,
    final_score                 NUMERIC(6,2) NOT NULL DEFAULT 0,
    final_predicate             VARCHAR(30) NULL,
    ak_primary                  NUMERIC(8,3) NULL,
    ak_additional               NUMERIC(8,3) NULL,
    ak_final                    NUMERIC(8,3) NULL,
    evaluator_notes             TEXT NULL,
    finalized_at                TIMESTAMPTZ NULL,
    created_by_user_id          INTEGER NULL
                                REFERENCES users(user_id) ON DELETE SET NULL,
    updated_by_user_id          INTEGER NULL
                                REFERENCES users(user_id) ON DELETE SET NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_pkg_teacher_year_kind UNIQUE (academic_year_id, teacher_id, assessment_kind)
);

CREATE INDEX IF NOT EXISTS idx_pkg_assessments_ay_status
    ON pkg_assessments (academic_year_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_pkg_assessments_teacher
    ON pkg_assessments (teacher_id, academic_year_id);
