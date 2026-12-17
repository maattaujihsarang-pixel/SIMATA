const db = require('../config/database');
const masterService = require('./master.service');
const { BadRequestError, NotFoundError, ConflictError } = require('../errors');
const { generateUUID } = require('../utils/id-generator.util');
const { getTodayISODate } = require('../utils/date.util');

const VALID_CATEGORIES = ['LIBUR', 'UJIAN', 'KEGIATAN', 'RAPAT', 'PONDOK', 'LAINNYA'];
const VALID_AUDIENCES = ['ALL', 'STAFF_ONLY'];
const VALID_ATTENDANCE_MODES = ['KBM_NORMAL', 'DAILY_ONCE', 'HOLIDAY'];
const VALID_ATTENDANCE_TARGETS = ['ALL', 'TEACHERS_ONLY', 'STUDENTS_ONLY'];
const VALID_ASSESSMENT_TYPES = ['ASTS_GANJIL', 'ASAS_GANJIL', 'ASTS_GENAP', 'ASAS_GENAP', 'RAPOR'];

const CATEGORY_META = {
  LIBUR: { code: 'LIBUR', label: 'Libur / Non-KBM', tone: 'red', color: '#dc2626' },
  UJIAN: { code: 'UJIAN', label: 'Ujian ASTS/ASAS', tone: 'purple', color: '#7c3aed' },
  KEGIATAN: { code: 'KEGIATAN', label: 'Kegiatan Madrasah', tone: 'emerald', color: '#059669' },
  RAPAT: { code: 'RAPAT', label: 'Rapat Guru', tone: 'blue', color: '#2563eb' },
  PONDOK: { code: 'PONDOK', label: 'Pondok / Non-KBM', tone: 'amber', color: '#d97706' },
  LAINNYA: { code: 'LAINNYA', label: 'Lainnya', tone: 'slate', color: '#475569' },
  PRESTASI: { code: 'PRESTASI', label: 'Prestasi Siswa', tone: 'teal', color: '#0d9488' }
};

const ASSESSMENT_LABELS = {
  ASTS_GANJIL: 'ASTS Ganjil',
  ASAS_GANJIL: 'ASAS Ganjil',
  ASTS_GENAP: 'ASTS Genap',
  ASAS_GENAP: 'ASAS Genap',
  RAPOR: 'Pembagian Rapor'
};

const MONTH_NAMES_ID = [
  '',
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

const MONTH_SHORT_ID = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatDateIso(val) {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  return str;
}

function normalizeIsoDateStrict(raw, fieldLabel = 'Tanggal') {
  const str = String(raw || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    throw new BadRequestError(`${fieldLabel} wajib berformat YYYY-MM-DD.`);
  }
  const [y, m, d] = str.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    throw new BadRequestError(`${fieldLabel} '${str}' tidak valid.`);
  }
  return str;
}

function normalizeOptionalTime(raw, fieldLabel = 'Waktu') {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) {
    throw new BadRequestError(`${fieldLabel} wajib berformat HH:MM (contoh: 08:00).`);
  }
  const hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    throw new BadRequestError(`${fieldLabel} tidak valid (${s}).`);
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function addDaysIso(isoDate, deltaDays) {
  const [y, m, d] = String(isoDate).slice(0, 10).split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function diffDaysIso(fromIso, toIso) {
  const [y1, m1, d1] = String(fromIso).slice(0, 10).split('-').map((n) => parseInt(n, 10));
  const [y2, m2, d2] = String(toIso).slice(0, 10).split('-').map((n) => parseInt(n, 10));
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

function isIsoDateFriday(isoDate) {
  const s = formatDateIso(isoDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 5;
}

function eventAppliesToDate(ev, isoDate) {
  if (!ev || ev.is_overlay) return false;
  const d = formatDateIso(isoDate);
  const start = formatDateIso(ev.start_date);
  const end = formatDateIso(ev.end_date || ev.start_date);
  if (!d || !start || !end) return false;
  if (d < start || d > end) return false;
  if (isIsoDateFriday(d) && !ev.include_fridays) return false;
  return true;
}

function expandDateRange(startIso, endIso, maxDays = 366, includeFridays = true) {
  const start = formatDateIso(startIso);
  const end = formatDateIso(endIso || start);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return [];
  }
  const [y1, m1, d1] = start.split('-').map((n) => parseInt(n, 10));
  const [y2, m2, d2] = end.split('-').map((n) => parseInt(n, 10));
  let curMs = Date.UTC(y1, m1 - 1, d1);
  const endMs = Date.UTC(y2, m2 - 1, d2);
  if (endMs < curMs) return [];

  const dates = [];
  let count = 0;
  while (curMs <= endMs && count < maxDays) {
    const dt = new Date(curMs);
    if (includeFridays || dt.getUTCDay() !== 5) {
      dates.push(dt.toISOString().slice(0, 10));
    }
    curMs += 86400000;
    count++;
  }
  return dates;
}

function parseAcademicYearSpan(academicYearId) {
  const raw = String(academicYearId || '').trim();
  const match = raw.match(/^(\d{4})\/(\d{4})$/);
  if (match) {
    const startYear = parseInt(match[1], 10);
    const endYear = parseInt(match[2], 10);
    return {
      academic_year_id: raw,
      startYear,
      endYear,
      startDate: `${startYear}-07-01`,
      endDate: `${endYear}-06-30`
    };
  }
  const todayIso = getTodayISODate();
  const [curYear, curMonth] = todayIso.split('-').map((n) => parseInt(n, 10));
  const startYear = curMonth >= 7 ? curYear : curYear - 1;
  const endYear = startYear + 1;
  return {
    academic_year_id: `${startYear}/${endYear}`,
    startYear,
    endYear,
    startDate: `${startYear}-07-01`,
    endDate: `${endYear}-06-30`
  };
}

function computeMonthHeb(year, month, calendarHolidaySet, dailyActivitySet = null) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const yStr = String(year);
  const mStr = String(month).padStart(2, '0');
  let fridayDays = 0;
  let calendarHolidayDays = 0;
  let dailyActivityDays = 0;
  let nonEffectiveDays = 0;
  const holidayDatesInMonth = [];
  const dailyActivityDatesInMonth = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${yStr}-${mStr}-${String(day).padStart(2, '0')}`;
    const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 5 = Jumat
    const isFriday = dow === 5;
    const isCalHoliday = Boolean(calendarHolidaySet && calendarHolidaySet.has(iso));
    const isDailyAct = Boolean(dailyActivitySet && dailyActivitySet.has(iso) && !isCalHoliday);
    if (isFriday) fridayDays++;
    if (isCalHoliday) {
      calendarHolidayDays++;
      holidayDatesInMonth.push(iso);
    }
    if (isDailyAct) {
      dailyActivityDays++;
      dailyActivityDatesInMonth.push(iso);
    }
    if ((isFriday && !isDailyAct) || isCalHoliday) {
      nonEffectiveDays++;
    }
  }

  return {
    year,
    month,
    month_label: `${MONTH_NAMES_ID[month] || mStr} ${year}`,
    month_short: MONTH_SHORT_ID[month] || mStr,
    total_days: daysInMonth,
    friday_days: fridayDays,
    calendar_holiday_days: calendarHolidayDays,
    daily_activity_days: dailyActivityDays,
    non_effective_days: nonEffectiveDays,
    effective_days: Math.max(0, daysInMonth - nonEffectiveDays),
    holiday_dates: holidayDatesInMonth,
    daily_activity_dates: dailyActivityDatesInMonth
  };
}

function resolveEventAttendanceMode(row = {}) {
  const raw = String(row.attendance_mode || '').trim().toUpperCase();
  if (VALID_ATTENDANCE_MODES.includes(raw)) return raw;
  if (Boolean(row.is_full_holiday) || String(row.category || '').toUpperCase() === 'LIBUR') {
    return 'HOLIDAY';
  }
  if (Boolean(row.disables_kbm)) {
    return 'DAILY_ONCE';
  }
  return 'KBM_NORMAL';
}

function buildHolidaySetFromEvents(events = []) {
  const holidaySet = new Set();
  const holidayMetaMap = new Map();
  const dailyActivitySet = new Set();
  const dailyActivityMetaMap = new Map();

  events.forEach((ev) => {
    if (!ev || ev.is_overlay) return;
    const mode = resolveEventAttendanceMode(ev);
    if (mode === 'KBM_NORMAL') return;
    const dates = expandDateRange(ev.start_date, ev.end_date, 366, Boolean(ev.include_fridays));
    dates.forEach((d) => {
      if (mode === 'HOLIDAY') {
        holidaySet.add(d);
        if (!holidayMetaMap.has(d)) {
          holidayMetaMap.set(d, {
            event_id: ev.event_id,
            title: ev.title,
            category: ev.category,
            attendance_mode: 'HOLIDAY',
            attendance_target: 'ALL',
            is_full_holiday: true
          });
        }
      } else if (mode === 'DAILY_ONCE') {
        dailyActivitySet.add(d);
        if (!dailyActivityMetaMap.has(d)) {
          dailyActivityMetaMap.set(d, {
            event_id: ev.event_id,
            title: ev.title,
            category: ev.category,
            attendance_mode: 'DAILY_ONCE',
            attendance_target: ev.attendance_target || 'ALL',
            start_time: ev.start_time || null,
            end_time: ev.end_time || null,
            daily_auto_alpa: Boolean(ev.daily_auto_alpa),
            include_fridays: Boolean(ev.include_fridays),
            is_full_holiday: false
          });
        }
      }
    });
  });

  // Holiday always overrides daily activity if overlapping
  holidaySet.forEach((d) => {
    dailyActivitySet.delete(d);
    dailyActivityMetaMap.delete(d);
  });

  return { holidaySet, holidayMetaMap, dailyActivitySet, dailyActivityMetaMap };
}

function resolveDayPolicyFromEvents(isoDate, events = []) {
  const d = formatDateIso(isoDate) || getTodayISODate();
  const isFriday = isIsoDateFriday(d);
  const matching = (Array.isArray(events) ? events : []).filter((ev) => eventAppliesToDate(ev, d));
  const holidayEv = matching.find((ev) => resolveEventAttendanceMode(ev) === 'HOLIDAY') || null;
  const dailyEv = matching.find((ev) => resolveEventAttendanceMode(ev) === 'DAILY_ONCE') || null;

  if (holidayEv) {
    return {
      date: d,
      attendance_mode: 'HOLIDAY',
      attendance_target: 'ALL',
      is_friday: isFriday,
      is_holiday_or_non_kbm: true,
      is_full_holiday: true,
      holiday_title: holidayEv.title,
      daily_auto_alpa: false,
      event: holidayEv,
      daily_event: null,
      events: matching
    };
  }

  if (dailyEv) {
    return {
      date: d,
      attendance_mode: 'DAILY_ONCE',
      attendance_target: VALID_ATTENDANCE_TARGETS.includes(dailyEv.attendance_target)
        ? dailyEv.attendance_target
        : 'ALL',
      is_friday: isFriday,
      is_holiday_or_non_kbm: true,
      is_full_holiday: false,
      holiday_title: dailyEv.title,
      daily_auto_alpa: Boolean(dailyEv.daily_auto_alpa),
      event: dailyEv,
      daily_event: dailyEv,
      events: matching
    };
  }

  if (isFriday) {
    return {
      date: d,
      attendance_mode: 'HOLIDAY',
      attendance_target: 'ALL',
      is_friday: true,
      is_holiday_or_non_kbm: true,
      is_full_holiday: true,
      holiday_title: 'Libur Mingguan (Hari Jumat)',
      daily_auto_alpa: false,
      event: null,
      daily_event: null,
      events: []
    };
  }

  return {
    date: d,
    attendance_mode: 'KBM_NORMAL',
    attendance_target: 'ALL',
    is_friday: false,
    is_holiday_or_non_kbm: false,
    is_full_holiday: false,
    holiday_title: null,
    daily_auto_alpa: false,
    event: matching[0] || null,
    daily_event: null,
    events: matching
  };
}

function computeYearlyHeb(academicYearId, events = []) {
  const span = parseAcademicYearSpan(academicYearId);
  const { holidaySet, dailyActivitySet } = buildHolidaySetFromEvents(events);

  const monthsSpec = [
    { year: span.startYear, month: 7, semester: 'GANJIL' },
    { year: span.startYear, month: 8, semester: 'GANJIL' },
    { year: span.startYear, month: 9, semester: 'GANJIL' },
    { year: span.startYear, month: 10, semester: 'GANJIL' },
    { year: span.startYear, month: 11, semester: 'GANJIL' },
    { year: span.startYear, month: 12, semester: 'GANJIL' },
    { year: span.endYear, month: 1, semester: 'GENAP' },
    { year: span.endYear, month: 2, semester: 'GENAP' },
    { year: span.endYear, month: 3, semester: 'GENAP' },
    { year: span.endYear, month: 4, semester: 'GENAP' },
    { year: span.endYear, month: 5, semester: 'GENAP' },
    { year: span.endYear, month: 6, semester: 'GENAP' }
  ];

  const months = monthsSpec.map((spec) => {
    const base = computeMonthHeb(spec.year, spec.month, holidaySet, dailyActivitySet);
    const monthPrefix = `${spec.year}-${String(spec.month).padStart(2, '0')}`;
    const monthStart = `${monthPrefix}-01`;
    const monthEnd = `${monthPrefix}-${String(base.total_days).padStart(2, '0')}`;
    const eventCount = events.filter(
      (ev) => !ev.is_overlay && ev.start_date <= monthEnd && ev.end_date >= monthStart
    ).length;

    return {
      ...base,
      semester: spec.semester,
      event_count: eventCount
    };
  });

  const sumReducer = (list) =>
    list.reduce(
      (acc, m) => {
        acc.total_days += m.total_days;
        acc.friday_days += m.friday_days;
        acc.calendar_holiday_days += m.calendar_holiday_days;
        acc.daily_activity_days += (m.daily_activity_days || 0);
        acc.non_effective_days += m.non_effective_days;
        acc.effective_days += m.effective_days;
        acc.event_count += m.event_count;
        return acc;
      },
      {
        total_days: 0,
        friday_days: 0,
        calendar_holiday_days: 0,
        daily_activity_days: 0,
        non_effective_days: 0,
        effective_days: 0,
        event_count: 0
      }
    );

  const ganjil = sumReducer(months.filter((m) => m.semester === 'GANJIL'));
  const genap = sumReducer(months.filter((m) => m.semester === 'GENAP'));
  const totalYear = sumReducer(months);

  return {
    academic_year_id: span.academic_year_id,
    months,
    semester_ganjil: ganjil,
    semester_genap: genap,
    total_year: totalYear
  };
}

function mapEventRow(row) {
  const cat = String(row.category || 'KEGIATAN').toUpperCase();
  const catMeta = CATEGORY_META[cat] || CATEGORY_META.KEGIATAN;
  const customCat = cat === 'LAINNYA' && row.custom_category ? String(row.custom_category).trim() : null;
  const startIso = formatDateIso(row.start_date);
  const endIso = formatDateIso(row.end_date || row.start_date);
  const assessmentType = row.linked_assessment_type ? String(row.linked_assessment_type).toUpperCase() : null;
  const attendanceMode = resolveEventAttendanceMode(row);
  const targetRaw = String(row.attendance_target || 'ALL').trim().toUpperCase();
  const attendanceTarget = VALID_ATTENDANCE_TARGETS.includes(targetRaw) ? targetRaw : 'ALL';
  return {
    event_id: row.event_id,
    academic_year_id: row.academic_year_id,
    title: row.title,
    category: cat,
    custom_category: customCat,
    category_label: customCat || catMeta.label,
    category_tone: catMeta.tone,
    category_color: catMeta.color,
    start_date: startIso,
    end_date: endIso,
    start_time: row.start_time || null,
    end_time: row.end_time || null,
    location: row.location || '',
    description: row.description || '',
    disables_kbm: attendanceMode !== 'KBM_NORMAL',
    is_full_holiday: attendanceMode === 'HOLIDAY',
    attendance_mode: attendanceMode,
    attendance_target: attendanceTarget,
    include_fridays: Boolean(row.include_fridays),
    daily_auto_alpa: Boolean(row.daily_auto_alpa),
    audience: String(row.audience || 'ALL').toUpperCase() === 'STAFF_ONLY' ? 'STAFF_ONLY' : 'ALL',
    linked_assessment_type: assessmentType,
    linked_assessment_label: assessmentType ? (ASSESSMENT_LABELS[assessmentType] || assessmentType) : null,
    created_by_user_id: row.created_by_user_id || null,
    created_by_name: row.created_by_name || '',
    created_at: row.created_at || null,
    updated_at: row.updated_at || null,
    is_overlay: false
  };
}

class CalendarService {
  constructor() {
    this._schemaReadyPromise = null;
  }

  async ensureSchemaReady() {
    if (this._schemaReadyPromise) return this._schemaReadyPromise;
    this._schemaReadyPromise = (async () => {
      try {
        await db.query(`
          CREATE TABLE IF NOT EXISTS academic_calendar_events (
            event_id VARCHAR(64) PRIMARY KEY,
            academic_year_id VARCHAR(20) NOT NULL,
            title VARCHAR(160) NOT NULL,
            category VARCHAR(30) NOT NULL CHECK (category IN ('LIBUR', 'UJIAN', 'KEGIATAN', 'RAPAT', 'PONDOK', 'LAINNYA')),
            custom_category VARCHAR(60),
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
          )
        `);
        await db.query(
          `CREATE INDEX IF NOT EXISTS idx_cal_events_year_dates ON academic_calendar_events (academic_year_id, start_date, end_date)`
        );
        await db.query(
          `CREATE INDEX IF NOT EXISTS idx_cal_events_disables_kbm ON academic_calendar_events (disables_kbm, start_date, end_date)`
        );
        await db.query(
          `CREATE INDEX IF NOT EXISTS idx_cal_events_category ON academic_calendar_events (category)`
        );
        await db.query(
          `ALTER TABLE academic_calendar_events ADD COLUMN IF NOT EXISTS custom_category VARCHAR(60)`
        );
        await db.query(
          `ALTER TABLE academic_calendar_events ADD COLUMN IF NOT EXISTS attendance_mode VARCHAR(20) NOT NULL DEFAULT 'KBM_NORMAL'`
        );
        await db.query(
          `ALTER TABLE academic_calendar_events ADD COLUMN IF NOT EXISTS attendance_target VARCHAR(20) NOT NULL DEFAULT 'ALL'`
        );
        await db.query(
          `ALTER TABLE academic_calendar_events ADD COLUMN IF NOT EXISTS include_fridays BOOLEAN NOT NULL DEFAULT FALSE`
        );
        await db.query(
          `ALTER TABLE academic_calendar_events ADD COLUMN IF NOT EXISTS daily_auto_alpa BOOLEAN NOT NULL DEFAULT FALSE`
        );
      } catch (_) {
        // Ignore in lightweight unit-test DB mocks or when migration already created schema
      }
    })();
    return this._schemaReadyPromise;
  }

  async resolveAcademicYear(requestedYearId) {
    let allYears = [];
    try {
      allYears = await masterService.getAllAcademicYears();
    } catch (_) {
      allYears = [];
    }
    if (!Array.isArray(allYears) || allYears.length === 0) {
      allYears = [{ academic_year_id: '2026/2027', name: 'Tahun Ajaran 2026/2027', is_active: true }];
    }
    const reqClean = String(requestedYearId || '').trim();
    const activeYear =
      allYears.find((y) => y.is_active) ||
      allYears[0] ||
      { academic_year_id: '2026/2027', name: 'Tahun Ajaran 2026/2027', is_active: true };
    const selectedYear = allYears.find((y) => y.academic_year_id === reqClean) || activeYear;
    return {
      allYears,
      activeYear,
      selectedYearId: reqClean && reqClean !== 'ALL' ? reqClean : selectedYear.academic_year_id
    };
  }

  async getAllActiveHolidayDates() {
    const holidaySet = new Set();
    try {
      await this.ensureSchemaReady();
      const res = await db.query(
        `SELECT start_date, end_date, include_fridays, attendance_mode, is_full_holiday, category
         FROM academic_calendar_events
         WHERE COALESCE(attendance_mode, CASE WHEN is_full_holiday = TRUE OR category = 'LIBUR' THEN 'HOLIDAY' ELSE 'KBM_NORMAL' END) = 'HOLIDAY'`
      );
      (res.rows || []).forEach((row) => {
        const dates = expandDateRange(row.start_date, row.end_date, 366, Boolean(row.include_fridays));
        dates.forEach((d) => holidaySet.add(d));
      });
    } catch (_) {
      return new Set();
    }
    return holidaySet;
  }

  async getHolidayMapForRange(startIso, endIso) {
    const holidayMap = new Map();
    try {
      await this.ensureSchemaReady();
      const s = formatDateIso(startIso);
      const e = formatDateIso(endIso || startIso);
      if (!s || !e) return holidayMap;
      const res = await db.query(
        `SELECT event_id, title, category, start_date, end_date, start_time, end_time,
                is_full_holiday, disables_kbm, attendance_mode, attendance_target,
                include_fridays, daily_auto_alpa
         FROM academic_calendar_events
         WHERE (disables_kbm = TRUE OR COALESCE(attendance_mode, 'KBM_NORMAL') IN ('HOLIDAY', 'DAILY_ONCE'))
           AND start_date <= $2
           AND end_date >= $1
         ORDER BY is_full_holiday DESC, start_date ASC`,
        [s, e]
      );
      (res.rows || []).forEach((row) => {
        const mode = resolveEventAttendanceMode(row);
        if (mode === 'KBM_NORMAL') return;
        const dates = expandDateRange(row.start_date, row.end_date, 366, Boolean(row.include_fridays));
        dates.forEach((d) => {
          if (d >= s && d <= e) {
            const existing = holidayMap.get(d);
            if (!existing || (existing.attendance_mode !== 'HOLIDAY' && mode === 'HOLIDAY')) {
              holidayMap.set(d, {
                event_id: row.event_id,
                title: row.title,
                category: row.category,
                attendance_mode: mode,
                attendance_target: row.attendance_target || 'ALL',
                start_time: row.start_time || null,
                end_time: row.end_time || null,
                daily_auto_alpa: Boolean(row.daily_auto_alpa),
                include_fridays: Boolean(row.include_fridays),
                is_full_holiday: mode === 'HOLIDAY'
              });
            }
          }
        });
      });
    } catch (_) {
      return new Map();
    }
    return holidayMap;
  }

  async getDayPolicy(isoDate = null) {
    const target = formatDateIso(isoDate) || getTodayISODate();
    try {
      await this.ensureSchemaReady();
      const res = await db.query(
        `SELECT e.*, u.full_name AS created_by_name
         FROM academic_calendar_events e
         LEFT JOIN users u ON u.user_id = e.created_by_user_id
         WHERE e.start_date <= $1 AND e.end_date >= $1
         ORDER BY e.is_full_holiday DESC, COALESCE(e.start_time, '00:00') ASC, e.created_at ASC`,
        [target]
      );
      const mapped = (res.rows || []).map(mapEventRow);
      return resolveDayPolicyFromEvents(target, mapped);
    } catch (_) {
      return resolveDayPolicyFromEvents(target, []);
    }
  }

  async getDayPolicyMapForRange(startIso, endIso) {
    const map = new Map();
    const s = formatDateIso(startIso);
    const e = formatDateIso(endIso || startIso);
    if (!s || !e) return map;
    try {
      await this.ensureSchemaReady();
      const res = await db.query(
        `SELECT e.*, u.full_name AS created_by_name
         FROM academic_calendar_events e
         LEFT JOIN users u ON u.user_id = e.created_by_user_id
         WHERE e.start_date <= $2 AND e.end_date >= $1
         ORDER BY e.is_full_holiday DESC, COALESCE(e.start_time, '00:00') ASC, e.created_at ASC`,
        [s, e]
      );
      const mapped = (res.rows || []).map(mapEventRow);
      const dates = expandDateRange(s, e, 366, true);
      dates.forEach((d) => {
        map.set(d, resolveDayPolicyFromEvents(d, mapped));
      });
    } catch (_) {}
    return map;
  }

  async getUpcomingRemindersForDate(targetDate, maxDaysAhead = 3) {
    try {
      await this.ensureSchemaReady();
      const today = formatDateIso(targetDate) || getTodayISODate();
      const maxDate = addDaysIso(today, Math.max(0, Number(maxDaysAhead) || 3));
      const res = await db.query(
        `SELECT event_id, academic_year_id, title, category, custom_category, start_date, end_date, start_time, end_time,
                location, description, disables_kbm, is_full_holiday, attendance_mode, attendance_target,
                include_fridays, daily_auto_alpa, audience, linked_assessment_type
         FROM academic_calendar_events
         WHERE start_date >= $1
           AND start_date <= $2
         ORDER BY start_date ASC, created_at ASC`,
        [today, maxDate]
      );
      return (res.rows || []).map((row) => {
        const mapped = mapEventRow(row);
        return {
          ...mapped,
          days_until: Math.max(0, diffDaysIso(today, mapped.start_date))
        };
      });
    } catch (_) {
      return [];
    }
  }

  async getOverview(params = {}, user = null) {
    await this.ensureSchemaReady();
    const roleUpper = String(user?.role || '').toUpperCase();
    const isAdmin = roleUpper === 'ADMIN';
    const isParent = roleUpper === 'ORANG_TUA';

    const { allYears, activeYear, selectedYearId } = await this.resolveAcademicYear(params.academic_year_id);
    const todayIso = getTodayISODate();
    const [todayY, todayM] = todayIso.split('-').map((n) => parseInt(n, 10));

    let viewYear = parseInt(params.year, 10);
    let viewMonth = parseInt(params.month, 10);
    if (!Number.isInteger(viewYear) || viewYear < 2020 || viewYear > 2100) viewYear = todayY;
    if (!Number.isInteger(viewMonth) || viewMonth < 1 || viewMonth > 12) viewMonth = todayM;

    const where = ['e.academic_year_id = $1'];
    const queryParams = [selectedYearId];
    if (isParent) {
      where.push(`e.audience = 'ALL'`);
    }

    const eventsRes = await db.query(
      `SELECT e.*, u.full_name AS created_by_name
       FROM academic_calendar_events e
       LEFT JOIN users u ON u.user_id = e.created_by_user_id
       WHERE ${where.join(' AND ')}
       ORDER BY e.start_date ASC, COALESCE(e.start_time, '00:00') ASC, e.created_at ASC`,
      queryParams
    );
    const allYearEvents = (eventsRes.rows || []).map(mapEventRow);

    // Optional student_achievements overlay (read-only overlay, never mutates calendar table)
    let achievementEvents = [];
    const includeAchievements = String(params.include_achievements || 'true').toLowerCase() !== 'false';
    if (includeAchievements) {
      try {
        let achSql = `
          SELECT sa.achievement_id, sa.academic_year_id, sa.title, sa.rank_label,
                 sa.organizer, sa.achievement_date, sa.level, sa.category,
                 s.name AS student_name, c.class_name
          FROM student_achievements sa
          INNER JOIN students s ON s.student_id = sa.student_id
          LEFT JOIN classes c ON c.class_id = COALESCE(sa.class_id, s.class_id)
          WHERE sa.academic_year_id = $1
        `;
        const achParams = [selectedYearId];
        if (isParent && user?.user_id) {
          achSql += ` AND sa.student_id IN (SELECT student_id FROM parent_student_mappings WHERE parent_user_id = $2)`;
          achParams.push(user.user_id);
        }
        achSql += ` ORDER BY sa.achievement_date DESC`;
        const achRes = await db.query(achSql, achParams);
        achievementEvents = (achRes.rows || []).map((r) => {
          const dt = formatDateIso(r.achievement_date);
          return {
            event_id: `ACH-${r.achievement_id}`,
            academic_year_id: r.academic_year_id,
            title: `${r.rank_label || 'Prestasi'} — ${r.title}`,
            category: 'PRESTASI',
            category_label: CATEGORY_META.PRESTASI.label,
            category_tone: CATEGORY_META.PRESTASI.tone,
            category_color: CATEGORY_META.PRESTASI.color,
            start_date: dt,
            end_date: dt,
            start_time: null,
            end_time: null,
            location: r.organizer || '',
            description: `${r.student_name || '-'}${r.class_name ? ` (${r.class_name})` : ''} • Tingkat ${r.level || 'Madrasah'}`,
            disables_kbm: false,
            is_full_holiday: false,
            audience: 'ALL',
            linked_assessment_type: null,
            linked_assessment_label: null,
            is_overlay: true
          };
        });
      } catch (_) {
        achievementEvents = [];
      }
    }

    const { holidaySet, holidayMetaMap, dailyActivityMetaMap, dailyActivitySet } = buildHolidaySetFromEvents(allYearEvents);
    const monthHeb = computeMonthHeb(viewYear, viewMonth, holidaySet, dailyActivitySet);
    const yearlyHeb = computeYearlyHeb(selectedYearId, allYearEvents);

    const monthPrefix = `${viewYear}-${String(viewMonth).padStart(2, '0')}`;
    const monthStart = `${monthPrefix}-01`;
    const monthEnd = `${monthPrefix}-${String(monthHeb.total_days).padStart(2, '0')}`;

    const monthCalendarEvents = allYearEvents.filter(
      (ev) => ev.start_date <= monthEnd && ev.end_date >= monthStart
    );

    const catFilter = String(params.category || '').trim().toUpperCase();
    const searchFilter = String(params.search || '').trim().toLowerCase();

    let combinedEvents = [...allYearEvents, ...achievementEvents];
    if (catFilter && catFilter !== 'ALL') {
      combinedEvents = combinedEvents.filter((ev) => ev.category === catFilter);
    }
    if (searchFilter) {
      combinedEvents = combinedEvents.filter(
        (ev) =>
          String(ev.title || '').toLowerCase().includes(searchFilter) ||
          String(ev.location || '').toLowerCase().includes(searchFilter) ||
          String(ev.description || '').toLowerCase().includes(searchFilter) ||
          String(ev.custom_category || '').toLowerCase().includes(searchFilter)
      );
    }

    // Closest upcoming milestone from today (preferring UJIAN / KEGIATAN / LIBUR)
    const upcomingEvents = allYearEvents
      .filter((ev) => ev.end_date >= todayIso)
      .sort((a, b) => a.start_date.localeCompare(b.start_date));

    const priorityUpcoming =
      upcomingEvents.find((ev) => ev.category === 'UJIAN' || ev.linked_assessment_type) ||
      upcomingEvents[0] ||
      null;

    const nextCountdown = priorityUpcoming
      ? {
          event_id: priorityUpcoming.event_id,
          title: priorityUpcoming.title,
          category: priorityUpcoming.category,
          start_date: priorityUpcoming.start_date,
          days_until: Math.max(0, diffDaysIso(todayIso, priorityUpcoming.start_date)),
          label:
            diffDaysIso(todayIso, priorityUpcoming.start_date) <= 0
              ? `Hari Ini • ${priorityUpcoming.title}`
              : `H-${diffDaysIso(todayIso, priorityUpcoming.start_date)} ${priorityUpcoming.title}`
        }
      : null;

    // Today's global status banner for Dashboard, Jadwal, Responder
    const todayStatus = resolveDayPolicyFromEvents(todayIso, allYearEvents);

    // Exam & Rapor banners for Menu Nilai
    const examBanners = allYearEvents
      .filter((ev) => ev.linked_assessment_type && ev.end_date >= todayIso)
      .slice(0, 8)
      .map((ev) => ({
        event_id: ev.event_id,
        title: ev.title,
        assessment_type: ev.linked_assessment_type,
        assessment_label: ev.linked_assessment_label,
        start_date: ev.start_date,
        end_date: ev.end_date,
        days_until: Math.max(0, diffDaysIso(todayIso, ev.start_date))
      }));

    // Holiday & Daily Activity maps for the active viewed month (consumed by Buku Absensi Siswa)
    const holidayDatesInMonth = {};
    monthHeb.holiday_dates.forEach((d) => {
      const meta = holidayMetaMap.get(d);
      if (meta) {
        holidayDatesInMonth[d] = meta;
      }
    });
    const dailyActivityDatesInMonth = {};
    (monthHeb.daily_activity_dates || []).forEach((d) => {
      const meta = dailyActivityMetaMap.get(d);
      if (meta) {
        dailyActivityDatesInMonth[d] = meta;
      }
    });

    return {
      academic_years: allYears,
      active_academic_year: activeYear,
      selected_academic_year_id: selectedYearId,
      today: todayIso,
      view_year: viewYear,
      view_month: viewMonth,
      view_month_label: monthHeb.month_label,
      month_kpi: {
        effective_days: monthHeb.effective_days,
        holiday_non_kbm_days: monthHeb.non_effective_days,
        friday_days: monthHeb.friday_days,
        calendar_holiday_days: monthHeb.calendar_holiday_days,
        daily_activity_days: monthHeb.daily_activity_days,
        month_event_count: monthCalendarEvents.length,
        next_countdown: nextCountdown
      },
      today_status: todayStatus,
      holiday_dates_in_month: holidayDatesInMonth,
      daily_activity_dates_in_month: dailyActivityDatesInMonth,
      yearly_heb: yearlyHeb,
      events: combinedEvents,
      upcoming_events: upcomingEvents.slice(0, 8),
      exam_banners: examBanners,
      categories: Object.values(CATEGORY_META),
      permissions: {
        can_manage: isAdmin,
        role: roleUpper || 'GURU'
      }
    };
  }

  validateAndNormalizePayload(payload = {}) {
    const title = String(payload.title || '').trim();
    if (!title || title.length > 160) {
      throw new BadRequestError('Judul agenda wajib diisi (maksimal 160 karakter).');
    }

    const category = String(payload.category || '').trim().toUpperCase();
    if (!VALID_CATEGORIES.includes(category)) {
      throw new BadRequestError('Kategori agenda tidak valid. Pilih LIBUR, UJIAN, KEGIATAN, RAPAT, PONDOK, atau LAINNYA.');
    }

    let customCategory = null;
    if (category === 'LAINNYA') {
      customCategory = String(payload.custom_category || '').trim();
      if (!customCategory || customCategory.length > 60) {
        throw new BadRequestError('Nama kategori kustom wajib diisi saat memilih Lainnya (maksimal 60 karakter).');
      }
    }

    const startDate = normalizeIsoDateStrict(payload.start_date, 'Tanggal mulai');
    const endDate = payload.end_date
      ? normalizeIsoDateStrict(payload.end_date, 'Tanggal selesai')
      : startDate;
    if (endDate < startDate) {
      throw new BadRequestError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
    }

    const startTime = normalizeOptionalTime(payload.start_time, 'Jam mulai');
    const endTime = normalizeOptionalTime(payload.end_time, 'Jam selesai');
    if (startTime && endTime && endTime < startTime) {
      throw new BadRequestError('Jam selesai tidak boleh lebih awal dari jam mulai.');
    }

    const audienceRaw = String(payload.audience || 'ALL').trim().toUpperCase();
    const audience = VALID_AUDIENCES.includes(audienceRaw) ? audienceRaw : 'ALL';

    let linkedAssessmentType = payload.linked_assessment_type
      ? String(payload.linked_assessment_type).trim().toUpperCase()
      : null;
    if (linkedAssessmentType && !VALID_ASSESSMENT_TYPES.includes(linkedAssessmentType)) {
      throw new BadRequestError('Jenis penilaian terhubung tidak valid.');
    }

    // Resolve 3 Attendance Modes cleanly (keeping backwards compatibility with disables_kbm / is_full_holiday)
    let attendanceMode = String(payload.attendance_mode || '').trim().toUpperCase();
    if (!VALID_ATTENDANCE_MODES.includes(attendanceMode)) {
      const flagFull = payload.is_full_holiday === true || payload.is_full_holiday === 'true';
      const flagDisables = payload.disables_kbm === true || payload.disables_kbm === 'true';
      if (flagFull || (category === 'LIBUR' && payload.is_full_holiday === undefined && payload.attendance_mode === undefined)) {
        attendanceMode = 'HOLIDAY';
      } else if (flagDisables) {
        attendanceMode = 'DAILY_ONCE';
      } else {
        attendanceMode = 'KBM_NORMAL';
      }
    }

    const disablesKbm = attendanceMode !== 'KBM_NORMAL';
    const isFullHoliday = attendanceMode === 'HOLIDAY';

    let attendanceTargetRaw = String(payload.attendance_target || '').trim().toUpperCase();
    let attendanceTarget = VALID_ATTENDANCE_TARGETS.includes(attendanceTargetRaw)
      ? attendanceTargetRaw
      : (category === 'RAPAT' && attendanceMode === 'DAILY_ONCE' ? 'TEACHERS_ONLY' : 'ALL');
    if (attendanceMode !== 'DAILY_ONCE') {
      attendanceTarget = 'ALL';
    }

    const includeFridays =
      payload.include_fridays !== undefined
        ? Boolean(payload.include_fridays === true || payload.include_fridays === 'true')
        : (startDate === endDate && isIsoDateFriday(startDate));

    const dailyAutoAlpa =
      attendanceMode === 'DAILY_ONCE'
        ? Boolean(payload.daily_auto_alpa === true || payload.daily_auto_alpa === 'true')
        : false;

    const location = String(payload.location || '').trim().slice(0, 120);
    const description = String(payload.description || '').trim();

    return {
      title,
      category,
      custom_category: customCategory,
      start_date: startDate,
      end_date: endDate,
      start_time: startTime,
      end_time: endTime,
      location,
      description,
      disables_kbm: disablesKbm,
      is_full_holiday: isFullHoliday,
      attendance_mode: attendanceMode,
      attendance_target: attendanceTarget,
      include_fridays: includeFridays,
      daily_auto_alpa: dailyAutoAlpa,
      audience,
      linked_assessment_type: linkedAssessmentType
    };
  }

  async assertNoOverlapOrDuplicate(data, excludeEventId = null) {
    const res = await db.query(
      `SELECT e.*
       FROM academic_calendar_events e
       WHERE e.start_date <= $2 AND e.end_date >= $1`,
      [data.start_date, data.end_date]
    );
    const existingList = (res && Array.isArray(res.rows)) ? res.rows : [];
    const candidateDates = new Set(expandDateRange(data.start_date, data.end_date, 366, Boolean(data.include_fridays)));
    const normalizedTitle = String(data.title || '').trim().toLowerCase();

    for (const ev of existingList) {
      if (excludeEventId && String(ev.event_id) === String(excludeEventId)) continue;
      const evDates = expandDateRange(ev.start_date, ev.end_date, 366, Boolean(ev.include_fridays));
      const sharedDate = evDates.find((d) => candidateDates.has(d));
      if (!sharedDate) continue;

      if (normalizedTitle && String(ev.title || '').trim().toLowerCase() === normalizedTitle) {
        throw new ConflictError(
          `Agenda "${data.title}" sudah terdaftar pada tanggal ${sharedDate}.`,
          'CALENDAR_DUPLICATE_EVENT',
          { shared_date: sharedDate, conflicting_event_id: ev.event_id }
        );
      }

      const evMode = resolveEventAttendanceMode(ev);
      if (data.attendance_mode !== 'KBM_NORMAL' && evMode !== 'KBM_NORMAL') {
        const modeLabel = evMode === 'HOLIDAY' ? 'Libur Penuh' : 'Kegiatan 1×';
        throw new ConflictError(
          `Tanggal ${sharedDate} sudah memiliki agenda mode ${modeLabel} ("${ev.title}"). Edit atau hapus agenda tersebut terlebih dahulu agar tidak bentrok.`,
          'CALENDAR_MODE_CONFLICT',
          { shared_date: sharedDate, conflicting_event_id: ev.event_id, conflicting_mode: evMode }
        );
      }
    }
  }

  async checkExistingAttendanceForDates(dates = []) {
    const cleanDates = Array.isArray(dates)
      ? [...new Set(dates.map((d) => formatDateIso(d)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))]
      : [];
    const empty = {
      student_kbm_count: 0,
      student_daily_count: 0,
      teacher_kbm_count: 0,
      teacher_daily_count: 0,
      total_count: 0
    };
    if (cleanDates.length === 0) return empty;

    try {
      const [sRes, tRes] = await Promise.all([
        db.query(
          `SELECT
             COUNT(*) FILTER (WHERE period >= 1)::int AS kbm_cnt,
             COUNT(*) FILTER (WHERE period = 0)::int AS daily_cnt
           FROM student_attendance
           WHERE attendance_date = ANY($1::date[])`,
          [cleanDates]
        ),
        db.query(
          `SELECT
             COUNT(*) FILTER (WHERE period >= 1)::int AS kbm_cnt,
             COUNT(*) FILTER (WHERE period = 0)::int AS daily_cnt
           FROM teacher_attendance
           WHERE attendance_date = ANY($1::date[])`,
          [cleanDates]
        )
      ]);
      const sRow = (sRes && sRes.rows && sRes.rows[0]) || {};
      const tRow = (tRes && tRes.rows && tRes.rows[0]) || {};
      const studentKbm = Number(sRow.kbm_cnt || 0);
      const studentDaily = Number(sRow.daily_cnt || 0);
      const teacherKbm = Number(tRow.kbm_cnt || 0);
      const teacherDaily = Number(tRow.daily_cnt || 0);
      return {
        student_kbm_count: studentKbm,
        student_daily_count: studentDaily,
        teacher_kbm_count: teacherKbm,
        teacher_daily_count: teacherDaily,
        total_count: studentKbm + studentDaily + teacherKbm + teacherDaily
      };
    } catch (_) {
      return empty;
    }
  }

  async assertExistingAttendanceConfirmed(data, forceConfirm = false) {
    if (forceConfirm || data.attendance_mode === 'KBM_NORMAL') return;
    const activeDates = expandDateRange(data.start_date, data.end_date, 366, Boolean(data.include_fridays));
    const existingAtt = await this.checkExistingAttendanceForDates(activeDates);
    const conflictCount = data.attendance_mode === 'DAILY_ONCE'
      ? (existingAtt.student_kbm_count + existingAtt.teacher_kbm_count)
      : existingAtt.total_count;

    if (conflictCount > 0) {
      const modeLabel = data.attendance_mode === 'HOLIDAY' ? 'Libur Penuh' : 'Kegiatan 1×';
      throw new ConflictError(
        `Rentang tanggal tersebut sudah memiliki ${conflictCount} rekaman presensi tercatat. Konfirmasi bila tetap ingin mengaktifkan mode ${modeLabel}.`,
        'CALENDAR_EXISTING_ATTENDANCE_WARNING',
        {
          requires_confirmation: true,
          existing_attendance: existingAtt,
          conflict_count: conflictCount
        }
      );
    }
  }

  async createEvent(payload = {}, user = null) {
    await this.ensureSchemaReady();
    const { selectedYearId } = await this.resolveAcademicYear(payload.academic_year_id);
    const data = this.validateAndNormalizePayload(payload);
    await this.assertNoOverlapOrDuplicate(data, null);
    await this.assertExistingAttendanceConfirmed(data, Boolean(payload.force_confirm_existing));
    const eventId = `CAL-${generateUUID().slice(0, 12).toUpperCase()}`;

    const res = await db.query(
      `INSERT INTO academic_calendar_events (
         event_id, academic_year_id, title, category, custom_category, start_date, end_date,
         start_time, end_time, location, description, disables_kbm, is_full_holiday,
         attendance_mode, attendance_target, include_fridays, daily_auto_alpa,
         audience, linked_assessment_type, created_by_user_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
       RETURNING *`,
      [
        eventId,
        selectedYearId,
        data.title,
        data.category,
        data.custom_category,
        data.start_date,
        data.end_date,
        data.start_time,
        data.end_time,
        data.location,
        data.description,
        data.disables_kbm,
        data.is_full_holiday,
        data.attendance_mode,
        data.attendance_target,
        data.include_fridays,
        data.daily_auto_alpa,
        data.audience,
        data.linked_assessment_type,
        user?.user_id || null
      ]
    );

    return mapEventRow((res.rows && res.rows[0]) || { event_id: eventId, academic_year_id: selectedYearId, ...data });
  }

  async updateEvent(eventId, payload = {}, user = null) {
    await this.ensureSchemaReady();
    const cleanId = String(eventId || '').trim();
    if (!cleanId) {
      throw new BadRequestError('ID agenda kalender wajib diisi.');
    }

    const existingRes = await db.query(
      `SELECT * FROM academic_calendar_events WHERE event_id = $1 LIMIT 1`,
      [cleanId]
    );
    const existing = existingRes.rows && existingRes.rows[0];
    if (!existing) {
      throw new NotFoundError('Agenda kalender akademik tidak ditemukan.');
    }

    const merged = {
      title: payload.title !== undefined ? payload.title : existing.title,
      category: payload.category !== undefined ? payload.category : existing.category,
      custom_category: payload.custom_category !== undefined ? payload.custom_category : existing.custom_category,
      start_date: payload.start_date !== undefined ? payload.start_date : formatDateIso(existing.start_date),
      end_date: payload.end_date !== undefined ? payload.end_date : formatDateIso(existing.end_date),
      start_time: payload.start_time !== undefined ? payload.start_time : existing.start_time,
      end_time: payload.end_time !== undefined ? payload.end_time : existing.end_time,
      location: payload.location !== undefined ? payload.location : existing.location,
      description: payload.description !== undefined ? payload.description : existing.description,
      disables_kbm: payload.disables_kbm !== undefined ? payload.disables_kbm : existing.disables_kbm,
      is_full_holiday: payload.is_full_holiday !== undefined ? payload.is_full_holiday : existing.is_full_holiday,
      attendance_mode: payload.attendance_mode !== undefined ? payload.attendance_mode : existing.attendance_mode,
      attendance_target: payload.attendance_target !== undefined ? payload.attendance_target : existing.attendance_target,
      include_fridays: payload.include_fridays !== undefined ? payload.include_fridays : existing.include_fridays,
      daily_auto_alpa: payload.daily_auto_alpa !== undefined ? payload.daily_auto_alpa : existing.daily_auto_alpa,
      audience: payload.audience !== undefined ? payload.audience : existing.audience,
      linked_assessment_type:
        payload.linked_assessment_type !== undefined
          ? payload.linked_assessment_type
          : existing.linked_assessment_type
    };
    const data = this.validateAndNormalizePayload(merged);
    await this.assertNoOverlapOrDuplicate(data, cleanId);
    await this.assertExistingAttendanceConfirmed(data, Boolean(payload.force_confirm_existing));
    const academicYearId = payload.academic_year_id
      ? String(payload.academic_year_id).trim()
      : existing.academic_year_id;

    const res = await db.query(
      `UPDATE academic_calendar_events
       SET academic_year_id = $2,
           title = $3,
           category = $4,
           custom_category = $5,
           start_date = $6,
           end_date = $7,
           start_time = $8,
           end_time = $9,
           location = $10,
           description = $11,
           disables_kbm = $12,
           is_full_holiday = $13,
           attendance_mode = $14,
           attendance_target = $15,
           include_fridays = $16,
           daily_auto_alpa = $17,
           audience = $18,
           linked_assessment_type = $19,
           updated_at = CURRENT_TIMESTAMP
       WHERE event_id = $1
       RETURNING *`,
      [
        cleanId,
        academicYearId,
        data.title,
        data.category,
        data.custom_category,
        data.start_date,
        data.end_date,
        data.start_time,
        data.end_time,
        data.location,
        data.description,
        data.disables_kbm,
        data.is_full_holiday,
        data.attendance_mode,
        data.attendance_target,
        data.include_fridays,
        data.daily_auto_alpa,
        data.audience,
        data.linked_assessment_type
      ]
    );

    return mapEventRow((res.rows && res.rows[0]) || { event_id: cleanId, academic_year_id: academicYearId, ...data });
  }

  async quickDailyOverride(payload = {}, user = null) {
    await this.ensureSchemaReady();
    const targetDate = payload.date ? normalizeIsoDateStrict(payload.date, 'Tanggal') : getTodayISODate();
    const title = String(payload.title || 'Kegiatan Madrasah (Presensi 1×)').trim().slice(0, 160);
    const category = VALID_CATEGORIES.includes(String(payload.category || '').toUpperCase())
      ? String(payload.category).toUpperCase()
      : 'KEGIATAN';

    const existingRes = await db.query(
      `SELECT e.*
       FROM academic_calendar_events e
       WHERE e.start_date <= $2 AND e.end_date >= $1`,
      [targetDate, targetDate]
    );
    const existingList = (existingRes && Array.isArray(existingRes.rows)) ? existingRes.rows : [];
    const existingDaily = existingList.find(
      (ev) => eventAppliesToDate(ev, targetDate) && resolveEventAttendanceMode(ev) === 'DAILY_ONCE'
    );

    if (existingDaily) {
      const sDate = formatDateIso(existingDaily.start_date);
      const eDate = formatDateIso(existingDaily.end_date || existingDaily.start_date);
      if (sDate === targetDate && eDate === targetDate) {
        return this.updateEvent(
          existingDaily.event_id,
          {
            title,
            category,
            custom_category: category === 'LAINNYA' ? (payload.custom_category || 'Kegiatan Khusus') : null,
            start_time: payload.start_time || existingDaily.start_time || '07:30',
            end_time: payload.end_time || existingDaily.end_time || '12:00',
            location: payload.location || existingDaily.location || 'Area Madrasah',
            description: payload.description || 'Diperbarui ke Mode Presensi Harian (1×) melalui Override Cepat Admin.',
            attendance_mode: 'DAILY_ONCE',
            attendance_target: payload.attendance_target || existingDaily.attendance_target || 'ALL',
            include_fridays: isIsoDateFriday(targetDate),
            daily_auto_alpa: Boolean(payload.daily_auto_alpa === true || payload.daily_auto_alpa === 'true'),
            audience: payload.audience || existingDaily.audience || 'ALL',
            force_confirm_existing: Boolean(payload.force_confirm_existing)
          },
          user
        );
      }
      return {
        ...mapEventRow(existingDaily),
        already_active: true
      };
    }

    return this.createEvent(
      {
        academic_year_id: payload.academic_year_id,
        title,
        category,
        custom_category: category === 'LAINNYA' ? (payload.custom_category || 'Kegiatan Khusus') : null,
        start_date: targetDate,
        end_date: targetDate,
        start_time: payload.start_time || '07:30',
        end_time: payload.end_time || '12:00',
        location: payload.location || 'Area Madrasah',
        description: payload.description || 'Dialihkan ke Mode Presensi Harian (1×) melalui Override Cepat Admin.',
        attendance_mode: 'DAILY_ONCE',
        attendance_target: payload.attendance_target || 'ALL',
        include_fridays: isIsoDateFriday(targetDate),
        daily_auto_alpa: Boolean(payload.daily_auto_alpa === true || payload.daily_auto_alpa === 'true'),
        audience: payload.audience || 'ALL',
        force_confirm_existing: Boolean(payload.force_confirm_existing)
      },
      user
    );
  }

  async deleteEvent(eventId) {
    await this.ensureSchemaReady();
    const cleanId = String(eventId || '').trim();
    if (!cleanId) {
      throw new BadRequestError('ID agenda kalender wajib diisi.');
    }

    const res = await db.query(
      `DELETE FROM academic_calendar_events WHERE event_id = $1 RETURNING event_id, title`,
      [cleanId]
    );
    if (!res.rows || res.rows.length === 0) {
      throw new NotFoundError('Agenda kalender akademik tidak ditemukan.');
    }
    return res.rows[0];
  }

  async seedMadrasahTemplate(payload = {}, user = null) {
    await this.ensureSchemaReady();
    const { selectedYearId } = await this.resolveAcademicYear(payload.academic_year_id);
    const span = parseAcademicYearSpan(selectedYearId);
    const y1 = span.startYear;
    const y2 = span.endYear;

    const templateEvents = [
      {
        title: 'MATSAMA & Masa Taaruf Siswa Baru',
        category: 'KEGIATAN',
        start_date: `${y1}-07-13`,
        end_date: `${y1}-07-15`,
        start_time: '07:30',
        end_time: '12:00',
        location: 'Halaman MA At-Taujih',
        description: 'Pengenalan lingkungan madrasah dan tata tertib siswa baru.',
        disables_kbm: true,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: null
      },
      {
        title: 'Upacara & Peringatan HUT Kemerdekaan RI',
        category: 'LIBUR',
        start_date: `${y1}-08-17`,
        end_date: `${y1}-08-17`,
        start_time: '07:30',
        end_time: '10:00',
        location: 'Lapangan Madrasah',
        description: 'Hari Libur Nasional Kemerdekaan RI (KBM diliburkan, Auto-Alpa nonaktif).',
        disables_kbm: true,
        is_full_holiday: true,
        audience: 'ALL',
        linked_assessment_type: null
      },
      {
        title: 'Pelaksanaan ASTS Semester Ganjil',
        category: 'UJIAN',
        start_date: `${y1}-09-21`,
        end_date: `${y1}-09-26`,
        start_time: '07:30',
        end_time: '12:00',
        location: 'Seluruh Ruang Kelas',
        description: 'Asesmen Sumatif Tengah Semester Ganjil MA At-Taujih.',
        disables_kbm: false,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: 'ASTS_GANJIL'
      },
      {
        title: 'Peringatan Hari Santri Nasional',
        category: 'KEGIATAN',
        start_date: `${y1}-10-22`,
        end_date: `${y1}-10-22`,
        start_time: '07:30',
        end_time: '11:30',
        location: 'Halaman Madrasah & Pondok',
        description: 'Apel Hari Santri Nasional dan kirab santri At-Taujih.',
        disables_kbm: true,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: null
      },
      {
        title: 'Pelaksanaan ASAS Semester Ganjil',
        category: 'UJIAN',
        start_date: `${y1}-12-07`,
        end_date: `${y1}-12-12`,
        start_time: '07:30',
        end_time: '12:00',
        location: 'Seluruh Kelas',
        description: 'Asesmen Sumatif Akhir Semester Ganjil.',
        disables_kbm: false,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: 'ASAS_GANJIL'
      },
      {
        title: 'Rapat Dewan Guru & Pleno Nilai Ganjil',
        category: 'RAPAT',
        start_date: `${y1}-12-14`,
        end_date: `${y1}-12-14`,
        start_time: '08:00',
        end_time: '11:30',
        location: 'Ruang Guru',
        description: 'Koreksi nilai akhir, rekap kehadiran, dan penetapan nilai rapor.',
        disables_kbm: true,
        is_full_holiday: false,
        audience: 'STAFF_ONLY',
        linked_assessment_type: null
      },
      {
        title: 'Classmeeting & Lomba Antar Kelas',
        category: 'KEGIATAN',
        start_date: `${y1}-12-15`,
        end_date: `${y1}-12-17`,
        start_time: '08:00',
        end_time: '12:00',
        location: 'Area Madrasah',
        description: 'Kegiatan pengembangan minat dan bakat pasca ASAS.',
        disables_kbm: true,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: null
      },
      {
        title: 'Pembagian Rapor Semester Ganjil',
        category: 'KEGIATAN',
        start_date: `${y1}-12-19`,
        end_date: `${y1}-12-19`,
        start_time: '08:00',
        end_time: '11:30',
        location: 'Wali Kelas Masing-masing',
        description: 'Penyerahan hasil belajar Semester Ganjil kepada Orang Tua/Wali.',
        disables_kbm: true,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: 'RAPOR'
      },
      {
        title: 'Istighotsah & Haflah Akhirussanah Pondok',
        category: 'PONDOK',
        start_date: `${y1}-12-20`,
        end_date: `${y1}-12-20`,
        start_time: '08:00',
        end_time: '12:00',
        location: 'Aula Utama Pondok',
        description: 'Kegiatan bersama pesantren dan madrasah.',
        disables_kbm: true,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: null
      },
      {
        title: 'Libur Nasional & Cuti Bersama Akhir Tahun',
        category: 'LIBUR',
        start_date: `${y1}-12-25`,
        end_date: `${y1}-12-25`,
        start_time: null,
        end_time: null,
        location: 'Nasional',
        description: 'Hari Libur Nasional (Auto-Alpa & pengingat presensi nonaktif).',
        disables_kbm: true,
        is_full_holiday: true,
        audience: 'ALL',
        linked_assessment_type: null
      },
      {
        title: 'Libur Semester Ganjil & Tahun Baru',
        category: 'LIBUR',
        start_date: `${y1}-12-26`,
        end_date: `${y2}-01-02`,
        start_time: null,
        end_time: null,
        location: 'Libur Semester',
        description: 'Masa libur pergantian semester ganjil ke genap.',
        disables_kbm: true,
        is_full_holiday: true,
        audience: 'ALL',
        linked_assessment_type: null
      },
      {
        title: 'Pelaksanaan ASTS Semester Genap',
        category: 'UJIAN',
        start_date: `${y2}-03-09`,
        end_date: `${y2}-03-14`,
        start_time: '07:30',
        end_time: '12:00',
        location: 'Seluruh Ruang Kelas',
        description: 'Asesmen Sumatif Tengah Semester Genap.',
        disables_kbm: false,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: 'ASTS_GENAP'
      },
      {
        title: 'Hari Pendidikan Nasional',
        category: 'KEGIATAN',
        start_date: `${y2}-05-02`,
        end_date: `${y2}-05-02`,
        start_time: '07:30',
        end_time: '09:30',
        location: 'Halaman Madrasah',
        description: 'Upacara Hari Pendidikan Nasional dilanjutkan KBM kondisional.',
        disables_kbm: false,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: null
      },
      {
        title: 'Pelaksanaan ASAS / PAT Semester Genap',
        category: 'UJIAN',
        start_date: `${y2}-06-01`,
        end_date: `${y2}-06-06`,
        start_time: '07:30',
        end_time: '12:00',
        location: 'Seluruh Kelas',
        description: 'Penilaian Akhir Tahun / Asesmen Sumatif Akhir Semester Genap.',
        disables_kbm: false,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: 'ASAS_GENAP'
      },
      {
        title: 'Pembagian Rapor Kenaikan Kelas',
        category: 'KEGIATAN',
        start_date: `${y2}-06-20`,
        end_date: `${y2}-06-20`,
        start_time: '08:00',
        end_time: '11:30',
        location: 'Wali Kelas Masing-masing',
        description: 'Pembagian Rapor Semester Genap dan pengumuman kenaikan kelas.',
        disables_kbm: true,
        is_full_holiday: false,
        audience: 'ALL',
        linked_assessment_type: 'RAPOR'
      }
    ];

    const existingRes = await db.query(
      `SELECT title, start_date FROM academic_calendar_events WHERE academic_year_id = $1`,
      [selectedYearId]
    );
    const existingKeys = new Set(
      (existingRes.rows || []).map(
        (r) => `${String(r.title || '').trim().toLowerCase()}|${formatDateIso(r.start_date)}`
      )
    );

    let insertedCount = 0;
    let skippedCount = 0;
    const insertedEvents = [];

    for (const item of templateEvents) {
      const key = `${item.title.trim().toLowerCase()}|${item.start_date}`;
      if (existingKeys.has(key)) {
        skippedCount++;
        continue;
      }
      try {
        const created = await this.createEvent(
          {
            ...item,
            academic_year_id: selectedYearId,
            force_confirm_existing: true
          },
          user
        );
        insertedEvents.push(created);
        existingKeys.add(key);
        insertedCount++;
      } catch (err) {
        if (err && err.statusCode === 409) {
          skippedCount++;
          continue;
        }
        throw err;
      }
    }

    return {
      academic_year_id: selectedYearId,
      inserted_count: insertedCount,
      skipped_count: skippedCount,
      inserted_events: insertedEvents
    };
  }
}

module.exports = new CalendarService();
