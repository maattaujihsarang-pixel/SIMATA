-- Migration 017: Academic Calendar Events (SMT-KALENDER-001)
-- Supports Desktop & Mobile Kalender Akademik, Hijriah display, HEB calculation,
-- Auto-Alpa & Notifications holiday suppression, and Exam/Rapor milestones.

CREATE TABLE IF NOT EXISTS academic_calendar_events (
  event_id VARCHAR(64) PRIMARY KEY,
  academic_year_id VARCHAR(20) NOT NULL,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(30) NOT NULL CHECK (category IN ('LIBUR', 'UJIAN', 'KEGIATAN', 'RAPAT', 'PONDOK')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  start_time VARCHAR(10),
  end_time VARCHAR(10),
  location VARCHAR(120),
  description TEXT,
  disables_kbm BOOLEAN NOT NULL DEFAULT FALSE,
  is_full_holiday BOOLEAN NOT NULL DEFAULT FALSE,
  audience VARCHAR(20) NOT NULL DEFAULT 'ALL' CHECK (audience IN ('ALL', 'STAFF_ONLY')),
  linked_assessment_type VARCHAR(30),
  created_by_user_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_academic_calendar_date_range CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_cal_events_year_dates
  ON academic_calendar_events (academic_year_id, start_date, end_date);

CREATE INDEX IF NOT EXISTS idx_cal_events_disables_kbm
  ON academic_calendar_events (disables_kbm, start_date, end_date);

CREATE INDEX IF NOT EXISTS idx_cal_events_category
  ON academic_calendar_events (category);
