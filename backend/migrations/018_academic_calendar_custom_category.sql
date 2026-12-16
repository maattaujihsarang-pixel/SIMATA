-- Migration 018: Custom Category ('LAINNYA') Support for Academic Calendar (SMT-KALENDER-004)

ALTER TABLE academic_calendar_events
  DROP CONSTRAINT IF EXISTS academic_calendar_events_category_check;

ALTER TABLE academic_calendar_events
  ADD CONSTRAINT academic_calendar_events_category_check
  CHECK (category IN ('LIBUR', 'UJIAN', 'KEGIATAN', 'RAPAT', 'PONDOK', 'LAINNYA'));

ALTER TABLE academic_calendar_events
  ADD COLUMN IF NOT EXISTS custom_category VARCHAR(60);
