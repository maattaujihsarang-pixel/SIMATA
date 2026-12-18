'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-simata-presensi-003';

const ROOT_DIR = path.resolve(__dirname, '../..');
const DASHBOARD_PATH = path.join(ROOT_DIR, 'public/dashboard.html');
const CALENDAR_CSS_PATH = path.join(ROOT_DIR, 'public/css/calendar.css');
const CLIENT_JS_PATH = path.join(ROOT_DIR, 'public/js/simata-client.js');

const db = require('../src/config/database');
const studentAttRepo = require('../src/repositories/student-attendance.repository');
const teacherAttRepo = require('../src/repositories/teacher-attendance.repository');
const studentAttController = require('../src/controllers/student-attendance.controller');
const teacherAttController = require('../src/controllers/teacher-attendance.controller');

function createMockRes() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    }
  };
}

async function runTests() {
  console.log('=== TEST SMT-PRESENSI-003: GROUPED VIEW, DATE PRESETS, SERVER PAGINATION & MOBILE ===');

  // 1. Static Frontend & CSS Checks
  const stat = fs.statSync(DASHBOARD_PATH);
  assert.ok(stat.size > 2000000, `dashboard.html size too small: ${stat.size}`);

  const html = fs.readFileSync(DASHBOARD_PATH, 'utf8');
  assert.ok(html.includes('/css/calendar.css?v=smt031'), 'Missing calendar.css?v=smt031');
  assert.ok(html.includes('/js/simata-client.js?v=smt031'), 'Missing simata-client.js?v=smt031');
  assert.ok(html.includes('/js/calendar-module.js?v=smt031'), 'Missing calendar-module.js?v=smt031');

  // Scope bar anchors
  assert.ok(html.includes('id="studentAttScopeBar"'), 'Missing #studentAttScopeBar');
  assert.ok(html.includes('id="teacherAttScopeBar"'), 'Missing #teacherAttScopeBar');
  assert.ok(html.includes('setStudentAttendancePreset(\'7d\')'), 'Missing student preset 7d handler');
  assert.ok(html.includes('setStudentAttendanceViewMode(\'grouped\')'), 'Missing student grouped mode toggle');
  assert.ok(html.includes('setStudentAttendanceViewMode(\'detail\')'), 'Missing student detail mode toggle');
  assert.ok(html.includes('setTeacherAttendancePreset(\'7d\')'), 'Missing teacher preset 7d handler');
  assert.ok(html.includes('setTeacherAttendanceViewMode(\'grouped\')'), 'Missing teacher grouped mode toggle');
  assert.ok(html.includes('setTeacherAttendanceViewMode(\'detail\')'), 'Missing teacher detail mode toggle');

  // Shared helpers & mobile breakdown + SMT-PRESENSI-004 assertions
  assert.ok(html.includes('function resolveAttendancePresetRange('), 'Missing resolveAttendancePresetRange');
  assert.ok(html.includes('function toggleGroupedAttendanceDetail('), 'Missing toggleGroupedAttendanceDetail');
  assert.ok(html.includes('function flattenAttendanceMasterRecords('), 'Missing flattenAttendanceMasterRecords');
  assert.ok(html.includes('function buildGroupedPeriodTimeline('), 'Missing buildGroupedPeriodTimeline');
  assert.ok(html.includes('function renderGroupedSubRowsHtml('), 'Missing renderGroupedSubRowsHtml');
  assert.ok(html.includes('function renderMobileGroupedPeriodListHtml('), 'Missing renderMobileGroupedPeriodListHtml');
  assert.ok(html.includes('att-daily-mode-badge') && !html.includes('att-period-badge-daily'), 'Must use official .att-daily-mode-badge for Kegiatan 1x');
  assert.ok(html.includes('Harian (KBM)') && !html.includes('\\u2713 Hadir'), 'Must use simplified Hadir status and Harian (KBM) label');
  assert.ok(html.includes('is-nonkbm-info'), 'Missing is-nonkbm-info timeline support');
  assert.ok(html.includes('Ringkas Harian') && html.includes('Detail Per Jam'), 'Missing view mode labels');
  assert.ok(!/\bKsg\b/.test(html), 'Found forbidden abbreviation Ksg in dashboard.html');

  // Verify zero active (non-comment) google.script.run in HTML
  const strippedHtml = html.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.ok(!/google\.script\.run/i.test(strippedHtml), 'Found unexpected active google.script.run in dashboard.html');

  // Validate inline <script> blocks with vm.Script
  const scriptRegex = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  let scriptCount = 0;
  while ((match = scriptRegex.exec(html)) !== null) {
    scriptCount++;
    new vm.Script(match[1], { filename: `dashboard_inline_${scriptCount}.js` });
  }
  assert.ok(scriptCount >= 5, `Expected >= 5 inline scripts in dashboard.html, got ${scriptCount}`);
  console.log(`[PASS] Frontend HTML & ${scriptCount} inline <script> syntax checks passed`);

  // CSS Checks
  const css = fs.readFileSync(CALENDAR_CSS_PATH, 'utf8');
  assert.ok(css.includes('.att-scope-bar'), 'Missing .att-scope-bar in calendar.css');
  assert.ok(css.includes('.att-summary-pill'), 'Missing .att-summary-pill in calendar.css');
  assert.ok(css.includes('.att-group-detail-row.is-expanded'), 'Missing .att-group-detail-row.is-expanded in calendar.css');
  assert.ok(css.includes('.att-mobile-period-list'), 'Missing .att-mobile-period-list in calendar.css');
  assert.ok(css.includes('.att-group-subrow.is-nonkbm-info') && css.includes('.att-nonkbm-badge.is-pb'), 'Missing Non-KBM synthetic CSS classes in calendar.css');
  assert.ok(css.includes('td.att-mobile-col-name'), 'Missing mobile purple highlight for att-row-daily-mode in calendar.css');
  assert.ok(css.includes('att-group-detail-row') && css.includes('display: none !important;'), 'Mobile media query must hide desktop .att-group-detail-row');
  console.log('[PASS] calendar.css desktop & mobile rules passed');

  // simata-client.js Checks
  const clientCode = fs.readFileSync(CLIENT_JS_PATH, 'utf8');
  assert.ok(clientCode.includes("if (String(filters.mode || '').toLowerCase() === 'grouped')"), 'simata-client missing grouped mode branch');
  assert.ok(clientCode.includes("params.append('date_from'"), 'simata-client missing date_from param');
  assert.ok(clientCode.includes("params.append('page'"), 'simata-client missing page param');
  assert.ok(clientCode.includes('pagination: res.pagination || null'), 'simata-client missing pagination return');
  console.log('[PASS] simata-client.js checks passed');

  // 2. Backend Repository, Service & Controller Unit/Integration Checks (mocked db.query)
  const originalQuery = db.query;
  const capturedQueries = [];

  try {
    db.query = async (sql, params) => {
      capturedQueries.push({ sql, params });
      const s = String(sql);

      // Grouped count query
      if (s.includes('AS total_groups')) {
        return { rows: [{ total_groups: 14, total_raw_rows: 42 }] };
      }

      // Detail count query
      if (!s.includes('JSON_AGG(') && s.includes('COUNT(*)::int AS total')) {
        return { rows: [{ total: 14 }] };
      }

      // Student grouped paginated query
      if (s.includes('FROM student_attendance sa') && s.includes('JSON_AGG(')) {
        return {
          rows: [
            {
              attendance_date: '2026-12-17',
              student_id: 'SIS001',
              class_id: 'KLS10',
              student_name: 'Ahmad Kholis',
              student_nis: '2026001',
              class_name: 'Kelas 10',
              academic_year_id: '2026/2027',
              total_periods: 3,
              hadir_count: 3,
              izin_count: 0,
              sakit_count: 0,
              alpa_count: 0,
              is_daily_mode: false,
              canonical_status: 'Hadir',
              last_recorded_at: '2026-12-17T08:00:00.000Z',
              note_summary: '',
              primary_attendance_id: 'SA-1',
              records: [
                { attendance_id: 'SA-1', period: 1, status: 'Hadir', method: 'QR_BATCH', note: '', recorded_at: '2026-12-17T07:05:00.000Z', attendance_date: '2026-12-17' },
                { attendance_id: 'SA-2', period: 2, status: 'Hadir', method: 'QR_BATCH', note: '', recorded_at: '2026-12-17T07:45:00.000Z', attendance_date: '2026-12-17' }
              ]
            }
          ]
        };
      }

      // Student detail or raw list query
      if (s.includes('FROM student_attendance sa')) {
        return {
          rows: [
            {
              attendance_id: 'SA-1',
              student_id: 'SIS001',
              class_id: 'KLS10',
              academic_year_id: '2026/2027',
              attendance_date: '2026-12-17',
              period: 1,
              status: 'Hadir',
              method: 'QR_BATCH',
              note: '',
              recorded_at: '2026-12-17T07:05:00.000Z',
              student_name: 'Ahmad Kholis',
              student_nis: '2026001',
              class_name: 'Kelas 10'
            }
          ]
        };
      }

      // Teacher grouped paginated query
      if (s.includes('FROM teacher_attendance ta') && s.includes('JSON_AGG(')) {
        return {
          rows: [
            {
              attendance_date: '2026-12-17',
              teacher_id: 'GRU001',
              teacher_name: 'Ust. Mansur',
              academic_year_id: '2026/2027',
              classes_summary: 'Kelas 10, Kelas 11',
              subjects_summary: 'Fiqih',
              materi_summary: 'Bab Thaharah',
              total_periods: 4,
              hadir_count: 3,
              izin_count: 0,
              sakit_count: 0,
              alpa_count: 1,
              is_daily_mode: false,
              has_auto_alpa: true,
              has_koreksi: false,
              has_susulan: false,
              canonical_status: 'Hadir',
              last_recorded_at: '2026-12-17T09:15:00.000Z',
              note_summary: '',
              primary_attendance_id: 'TA-1',
              records: [
                { attendance_id: 'TA-1', period: 1, class_id: 'KLS10', class_name: 'Kelas 10', subject: 'Fiqih', materi: 'Bab Thaharah', status: 'Hadir', method: 'Foto & Jurnal', note: '', recorded_at: '2026-12-17T07:10:00.000Z', attendance_date: '2026-12-17' }
              ]
            }
          ]
        };
      }

      // Teacher detail or raw list query
      if (s.includes('FROM teacher_attendance ta')) {
        return {
          rows: [
            {
              attendance_id: 'TA-1',
              teacher_id: 'GRU001',
              class_id: 'KLS10',
              academic_year_id: '2026/2027',
              attendance_date: '2026-12-17',
              period: 1,
              subject: 'Fiqih',
              materi: 'Bab Thaharah',
              status: 'Hadir',
              method: 'Foto & Jurnal',
              note: '',
              recorded_at: '2026-12-17T07:10:00.000Z',
              teacher_name: 'Ust. Mansur',
              class_name: 'Kelas 10'
            }
          ]
        };
      }

      return { rows: [] };
    };

    // Test 2A: Student grouped paginated endpoint
    {
      const req = {
        query: {
          mode: 'grouped',
          page: '1',
          limit: '10',
          date_from: '2026-12-11',
          date_to: '2026-12-17',
          search: 'Ahmad'
        }
      };
      const res = createMockRes();
      await studentAttController.list(req, res, (err) => { throw err; });
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.payload.status, 'success');
      assert.ok(Array.isArray(res.payload.data) && res.payload.data.length === 1);
      assert.strictEqual(res.payload.data[0].student_name, 'Ahmad Kholis');
      assert.ok(Array.isArray(res.payload.data[0].records) && res.payload.data[0].records.length === 2);
      assert.deepStrictEqual(res.payload.pagination, { mode: 'grouped', page: 1, limit: 10, total: 14, total_pages: 2, total_raw_rows: 42 });
    }

    // Test 2B: Student detail paginated endpoint (page 2, limit 5)
    {
      const req = { query: { mode: 'detail', page: '2', limit: '5', sort_field: 'name', sort_dir: 'asc' } };
      const res = createMockRes();
      await studentAttController.list(req, res, (err) => { throw err; });
      assert.strictEqual(res.payload.pagination.page, 2);
      assert.strictEqual(res.payload.pagination.limit, 5);
      assert.strictEqual(res.payload.pagination.mode, 'detail');
      assert.strictEqual(res.payload.pagination.total_raw_rows, 14);
      const lastSql = capturedQueries[capturedQueries.length - 1].sql;
      assert.ok(lastSql.includes('ORDER BY s.name ASC'), 'Expected whitelisted sort_field=name ORDER BY');
    }

    // Test 2C: Backwards compatibility (no page/limit & no grouped mode -> raw array without pagination envelope)
    {
      const req = { query: { date: '2026-12-17' } };
      const res = createMockRes();
      await studentAttController.list(req, res, (err) => { throw err; });
      assert.strictEqual(res.payload.status, 'success');
      assert.ok(Array.isArray(res.payload.data) && res.payload.data[0].attendance_id === 'SA-1');
      assert.strictEqual(res.payload.pagination, undefined, 'Legacy unpaginated call must not alter shape');
    }

    // Test 2D: Teacher grouped paginated endpoint
    {
      const req = { query: { mode: 'grouped', page: '1', limit: '10', date_from: '2026-12-11', date_to: '2026-12-17' } };
      const res = createMockRes();
      await teacherAttController.list(req, res, (err) => { throw err; });
      assert.strictEqual(res.payload.status, 'success');
      assert.strictEqual(res.payload.data[0].teacher_name, 'Ust. Mansur');
      assert.strictEqual(res.payload.data[0].has_auto_alpa, true);
      assert.deepStrictEqual(res.payload.pagination, { mode: 'grouped', page: 1, limit: 10, total: 14, total_pages: 2, total_raw_rows: 42 });
    }

    // Test 2E: Teacher backwards compatibility (raw array)
    {
      const req = { query: { class_id: 'KLS10' } };
      const res = createMockRes();
      await teacherAttController.list(req, res, (err) => { throw err; });
      assert.strictEqual(res.payload.status, 'success');
      assert.ok(Array.isArray(res.payload.data) && res.payload.data[0].attendance_id === 'TA-1');
      assert.strictEqual(res.payload.pagination, undefined);
    }

    // Test 2F: SQL injection / invalid sortField whitelisting fallback
    {
      capturedQueries.length = 0;
      await studentAttRepo.findPaginated({ mode: 'grouped', sortField: 'DROP TABLE students;--', sortDir: 'DESC; DELETE' });
      const groupedSql = capturedQueries.find((q) => q.sql.includes('JSON_AGG(')).sql;
      assert.ok(!groupedSql.includes('DROP TABLE'), 'Sort field whitelist failed!');
      assert.ok(groupedSql.includes('ORDER BY sa.attendance_date DESC'), 'Expected safe fallback sort ORDER BY');

      capturedQueries.length = 0;
      await teacherAttRepo.findPaginated({ mode: 'grouped', sortField: '99999; DROP TABLE teachers;--', sortDir: 'ASC' });
      const tGroupedSql = capturedQueries.find((q) => q.sql.includes('JSON_AGG(')).sql;
      assert.ok(!tGroupedSql.includes('99999') && !tGroupedSql.includes('DROP TABLE'), 'Teacher sort field whitelist failed!');
    }

    console.log('[PASS] Student & Teacher grouped/detail pagination & backwards-compatibility controller tests passed');
  } finally {
    db.query = originalQuery;
  }

  console.log('=== ALL SMT-PRESENSI-003 TESTS PASSED ===');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
