-- Migration 019: Calendar Daily Attendance Mode (1x Non-KBM), Friday Skip Rule, and Period=0 Support (SMT-KALENDER-005)
-- Enables 3 attendance modes on academic_calendar_events:
--   1. KBM_NORMAL  (Regular per-period KBM Jam 1..10)
--   2. DAILY_ONCE  (School active Non-KBM day, 1x daily attendance via period=0)
--   3. HOLIDAY     (Full holiday, attendance & Auto-Alpa disabled)

ALTER TABLE academic_calendar_events
  ADD COLUMN IF NOT EXISTS attendance_mode VARCHAR(20) NOT NULL DEFAULT 'KBM_NORMAL';

ALTER TABLE academic_calendar_events
  DROP CONSTRAINT IF EXISTS chk_cal_attendance_mode;

ALTER TABLE academic_calendar_events
  ADD CONSTRAINT chk_cal_attendance_mode
  CHECK (attendance_mode IN ('KBM_NORMAL', 'DAILY_ONCE', 'HOLIDAY'));

ALTER TABLE academic_calendar_events
  ADD COLUMN IF NOT EXISTS attendance_target VARCHAR(20) NOT NULL DEFAULT 'ALL';

ALTER TABLE academic_calendar_events
  DROP CONSTRAINT IF EXISTS chk_cal_attendance_target;

ALTER TABLE academic_calendar_events
  ADD CONSTRAINT chk_cal_attendance_target
  CHECK (attendance_target IN ('ALL', 'TEACHERS_ONLY', 'STUDENTS_ONLY'));

ALTER TABLE academic_calendar_events
  ADD COLUMN IF NOT EXISTS include_fridays BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE academic_calendar_events
  ADD COLUMN IF NOT EXISTS daily_auto_alpa BOOLEAN NOT NULL DEFAULT FALSE;

-- Backfill existing rows cleanly without losing meaning
UPDATE academic_calendar_events
SET attendance_mode = CASE
  WHEN is_full_holiday = TRUE OR category = 'LIBUR' THEN 'HOLIDAY'
  WHEN disables_kbm = TRUE THEN 'DAILY_ONCE'
  ELSE 'KBM_NORMAL'
END;

UPDATE academic_calendar_events
SET attendance_target = CASE
  WHEN category = 'RAPAT' AND attendance_mode = 'DAILY_ONCE' THEN 'TEACHERS_ONLY'
  ELSE 'ALL'
END
WHERE attendance_target IS NULL OR attendance_target = 'ALL';

-- Allow period = 0 ('Kegiatan / Non-KBM Harian 1x') in student_attendance
ALTER TABLE student_attendance
  DROP CONSTRAINT IF EXISTS student_attendance_period_check;

ALTER TABLE student_attendance
  ADD CONSTRAINT student_attendance_period_check
  CHECK (period >= 0 AND period <= 10);

-- Allow period = 0 and optional class_id in teacher_attendance
ALTER TABLE teacher_attendance
  DROP CONSTRAINT IF EXISTS teacher_attendance_period_check;

ALTER TABLE teacher_attendance
  ADD CONSTRAINT teacher_attendance_period_check
  CHECK (period >= 0 AND period <= 10);

ALTER TABLE teacher_attendance
  ALTER COLUMN class_id DROP NOT NULL;

ALTER TABLE teacher_attendance
  DROP CONSTRAINT IF EXISTS teacher_attendance_status_check;

ALTER TABLE teacher_attendance
  ADD CONSTRAINT teacher_attendance_status_check
  CHECK (status IN ('Hadir', 'Izin', 'Sakit', 'Alpa', 'TugasLuar'));
