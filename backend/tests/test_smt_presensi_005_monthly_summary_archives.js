'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const http = require('http');
const assert = require('assert');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-simata-presensi-005';

const ROOT_DIR = path.resolve(__dirname, '../..');
const MIGRATION_PATH = path.join(ROOT_DIR, 'backend/migrations/020_attendance_summary_archives.sql');
const DASHBOARD_PATH = path.join(ROOT_DIR, 'public/dashboard.html');
const CALENDAR_CSS_PATH = path.join(ROOT_DIR, 'public/css/calendar.css');
const CLIENT_JS_PATH = path.join(ROOT_DIR, 'public/js/simata-client.js');

const app = require('../src/app');
const authService = require('../src/services/auth.service');
const testDbEngine = require('./test_db_engine');
const { setMockQueryHandler } = require('../src/config/database');
const attendanceArchiveService = require('../src/services/attendance-archive.service');

function reqJson(server, method, urlPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const raw = body ? JSON.stringify(body) : null;
    const h = { ...headers };
    if (raw) {
      h['Content-Type'] = 'application/json';
      h['Content-Length'] = Buffer.byteLength(raw);
    }
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: server.address().port,
        path: urlPath,
        method,
        headers: h
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch (_) {}
          resolve({ status: res.statusCode, body: json, text });
        });
      }
    );
    req.on('error', reject);
    if (raw) req.write(raw);
    req.end();
  });
}

async function runTests() {
  console.log('=== TEST SMT-PRESENSI-005: MONTHLY SUMMARIES & ACADEMIC YEAR ARCHIVES ===');

  // 1. Migration SQL Verification
  assert.ok(fs.existsSync(MIGRATION_PATH), 'Missing 020_attendance_summary_archives.sql');
  const migSql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  assert.ok(migSql.includes('CREATE TABLE IF NOT EXISTS student_attendance_monthly_summary'), 'Missing student summary table DDL');
  assert.ok(migSql.includes('CREATE TABLE IF NOT EXISTS teacher_attendance_monthly_summary'), 'Missing teacher summary table DDL');
  assert.ok(migSql.includes('CREATE TABLE IF NOT EXISTS attendance_year_archives'), 'Missing archive lock table DDL');
  assert.ok(migSql.includes('idx_student_attendance_ay_date'), 'Missing student archive index');
  assert.ok(migSql.includes('idx_teacher_attendance_ay_date'), 'Missing teacher archive index');
  assert.ok(migSql.includes('idx_sam_summary_ay_month'), 'Missing student summary index');
  assert.ok(migSql.includes('idx_tam_summary_ay_month'), 'Missing teacher summary index');
  console.log('[PASS] Migration 020 schema & 4 performance indexes verified');

  // 2. Frontend HTML, CSS, & Client JS Checks
  const stat = fs.statSync(DASHBOARD_PATH);
  assert.ok(stat.size > 2000000, `dashboard.html too small: ${stat.size}`);
  const html = fs.readFileSync(DASHBOARD_PATH, 'utf8');
  assert.ok(html.includes('/css/calendar.css?v=smt036'), 'Missing calendar.css?v=smt036');
  assert.ok(html.includes('/js/simata-client.js?v=smt035'), 'Missing simata-client.js?v=smt035');
  assert.ok(html.includes('/js/calendar-module.js?v=smt040'), 'Missing calendar-module.js?v=smt040');
  assert.ok(html.includes('id="settingsTab_arsip_presensi"'), 'Missing settingsTab_arsip_presensi');
  assert.ok(html.includes('id="settingsPanel_arsip_presensi"'), 'Missing settingsPanel_arsip_presensi');
  assert.ok(html.includes('id="attMonthlySummaryModal"'), 'Missing attMonthlySummaryModal');
  assert.ok(html.includes('id="studentArchiveYearBanner"') && html.includes('id="teacherArchiveYearBanner"'), 'Missing archive notice banners');
  assert.ok(html.includes('function loadAttendanceArchiveSettings('), 'Missing loadAttendanceArchiveSettings');
  assert.ok(html.includes('function toggleAcademicYearArchiveState('), 'Missing toggleAcademicYearArchiveState');
  assert.ok(!/\bKsg\b/.test(html), 'Found forbidden Ksg abbreviation');

  const strippedHtml = html.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.ok(!/google\.script\.run/i.test(strippedHtml), 'Found active google.script.run in dashboard.html');

  const scriptRegex = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  let scriptCount = 0;
  while ((match = scriptRegex.exec(html)) !== null) {
    scriptCount++;
    new vm.Script(match[1], { filename: `dashboard_inline_${scriptCount}.js` });
  }
  assert.ok(scriptCount >= 5, `Expected >= 5 inline scripts, got ${scriptCount}`);

  const css = fs.readFileSync(CALENDAR_CSS_PATH, 'utf8');
  assert.ok(css.includes('.att-archive-kpi-grid') && css.includes('.att-archive-excel-btn'), 'Missing archive CSS rules');

  const clientJs = fs.readFileSync(CLIENT_JS_PATH, 'utf8');
  ['getAttendanceArchiveYears', 'getAttendanceArchiveOverview', 'getAttendanceMonthlySummaryDetail', 'rebuildAttendanceMonthlySummary', 'archiveAttendanceAcademicYear', 'unarchiveAttendanceAcademicYear'].forEach((fn) => {
    assert.ok(clientJs.includes(`${fn}:`), `Missing ${fn} in simata-client.js`);
  });
  console.log(`[PASS] Frontend HTML (${scriptCount} inline scripts), CSS, and simata-client.js verified`);

  // 3. Backend HTTP RBAC, Service Endpoints & Archive Lock Guard
  const origValidateSession = authService.validateSession;
  let mockArchived = false;
  attendanceArchiveService._tablesEnsured = true;
  attendanceArchiveService.invalidateArchiveCache();

  authService.validateSession = async (token) => {
    if (token === 'admin-token') {
      return { user_id: 1, username: 'admin1', full_name: 'Admin SIMATA', role: 'ADMIN', teacher_id: null, must_change_password: false };
    }
    if (token === 'guru-token') {
      return { user_id: 2, username: 'guru1', full_name: 'Guru SIMATA', role: 'GURU', teacher_id: 'TCH-01', must_change_password: false };
    }
    throw new Error('Invalid test token');
  };

  setMockQueryHandler((sql, params = []) => {
    const s = String(sql);

    if (s.includes('SELECT is_archived FROM attendance_year_archives')) {
      return { rows: [{ is_archived: mockArchived }] };
    }
    if (s.includes('FROM academic_years WHERE is_active = TRUE')) {
      return { rows: [{ academic_year_id: '2026/2027', name: 'Tahun Ajaran 2026/2027', is_active: true }] };
    }
    if (s.includes('FROM academic_years') && s.includes('WHERE academic_year_id = $1')) {
      return params[0] === '2025/2026' || params[0] === '2026/2027'
        ? { rows: [{ academic_year_id: params[0], name: `Tahun Ajaran ${params[0]}`, is_active: params[0] === '2026/2027' }] }
        : { rows: [] };
    }
    if (s.includes('INSERT INTO student_attendance_monthly_summary')) {
      return { rows: [{ academic_year_id: '2026/2027', summary_month: '2026-12' }, { academic_year_id: '2026/2027', summary_month: '2026-11' }] };
    }
    if (s.includes('INSERT INTO teacher_attendance_monthly_summary')) {
      return { rows: [{ academic_year_id: '2026/2027', summary_month: '2026-12' }] };
    }
    if (s.includes('FROM academic_years ay') && s.includes('attendance_year_archives')) {
      return {
        rows: [
          { academic_year_id: '2026/2027', name: 'Tahun Ajaran 2026/2027', is_active: true, is_archived: false, student_raw_rows: 9725, teacher_raw_rows: 674, student_summary_rows: 94, teacher_summary_rows: 34 },
          { academic_year_id: '2025/2026', name: 'Tahun Ajaran 2025/2026', is_active: false, is_archived: mockArchived, student_raw_rows: 42000, teacher_raw_rows: 3100, student_summary_rows: 470, teacher_summary_rows: 170 }
        ]
      };
    }
    if (s.includes('pg_size_pretty')) {
      return { rows: [{ student_raw_rows: 9725, teacher_raw_rows: 674, student_summary_rows: 94, teacher_summary_rows: 34, student_raw_size: '3416 kB', teacher_raw_size: '408 kB', student_summary_size: '48 kB', teacher_summary_size: '32 kB' }] };
    }
    if (s.includes('WITH s_agg AS')) {
      return { rows: [{ academic_year_id: '2026/2027', summary_month: '2026-11', student_summary_rows: 47, student_raw_rows: 4226, student_hadir_days: 510, student_sakit_days: 5, student_izin_days: 8, student_alpa_days: 12, teacher_summary_rows: 17, teacher_raw_rows: 320, is_locked: true, last_generated_at: '2026-12-18T00:00:00.000Z' }] };
    }
    if (s.includes('FROM student_attendance_monthly_summary sam')) {
      return { rows: [{ academic_year_id: '2026/2027', summary_month: '2026-11', student_id: 'SIS01', student_name: 'Ahmad Kholis', student_nis: '2026001', class_id: 'KLS10', class_name: 'Kelas 10', total_days: 22, hadir_days: 21, izin_days: 1, sakit_days: 0, alpa_days: 0, total_jp: 198 }] };
    }
    if (s.includes('FROM teacher_attendance_monthly_summary tam')) {
      return { rows: [{ academic_year_id: '2026/2027', summary_month: '2026-11', teacher_id: 'TCH-01', teacher_name: 'Ust. Mansur', total_days: 20, hadir_days: 19, izin_days: 1, sakit_days: 0, alpa_days: 0, total_jp: 60, auto_alpa_jp: 2 }] };
    }
    if (s.includes('INSERT INTO attendance_year_archives')) {
      const isArch = Boolean(params[1]);
      mockArchived = isArch;
      return { rows: [{ academic_year_id: params[0], is_archived: isArch, student_raw_rows: 42000, teacher_raw_rows: 3100, student_summary_rows: 470, teacher_summary_rows: 170 }] };
    }
    if (s.includes('student_attendance WHERE academic_year_id')) {
      return { rows: [{ student_raw_rows: 42000, teacher_raw_rows: 3100, student_summary_rows: 470, teacher_summary_rows: 170 }] };
    }
    return testDbEngine.executeQuery(sql, params);
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const adminHdr = { Authorization: 'Bearer admin-token' };
    const guruHdr = { Authorization: 'Bearer guru-token' };

    // RBAC checks
    {
      const r1 = await reqJson(server, 'GET', '/api/v1/attendance/archives/years', null, guruHdr);
      assert.strictEqual(r1.status, 200, 'GURU should read archive year metadata for filters');

      const r2 = await reqJson(server, 'GET', '/api/v1/attendance/archives/overview', null, guruHdr);
      assert.strictEqual(r2.status, 403, 'GURU must receive 403 on archive overview');

      const r3 = await reqJson(server, 'POST', '/api/v1/attendance/archives/rebuild', {}, guruHdr);
      assert.strictEqual(r3.status, 403, 'GURU must receive 403 on summary rebuild');

      const r4 = await reqJson(server, 'POST', '/api/v1/attendance/archives/years/2025%2F2026/archive', {}, guruHdr);
      assert.strictEqual(r4.status, 403, 'GURU must receive 403 on archive year');
    }

    // Admin functional checks
    {
      const rOv = await reqJson(server, 'GET', '/api/v1/attendance/archives/overview', null, adminHdr);
      assert.strictEqual(rOv.status, 200);
      assert.strictEqual(rOv.body.data.storage_stats.student_raw_rows, 9725);
      assert.strictEqual(rOv.body.data.monthly_summaries[0].summary_month, '2026-11');

      const rDetS = await reqJson(server, 'GET', '/api/v1/attendance/archives/monthly-detail?academic_year_id=2026/2027&month=2026-11&type=students', null, adminHdr);
      assert.strictEqual(rDetS.status, 200);
      assert.strictEqual(rDetS.body.data.rows[0].student_name, 'Ahmad Kholis');

      const rDetT = await reqJson(server, 'GET', '/api/v1/attendance/archives/monthly-detail?academic_year_id=2026/2027&month=2026-11&type=teachers', null, adminHdr);
      assert.strictEqual(rDetT.status, 200);
      assert.strictEqual(rDetT.body.data.rows[0].teacher_name, 'Ust. Mansur');

      const rReb = await reqJson(server, 'POST', '/api/v1/attendance/archives/rebuild', {}, adminHdr);
      assert.strictEqual(rReb.status, 200);
      assert.strictEqual(rReb.body.data.rebuilt_student_rows, 2);

      const rArch = await reqJson(server, 'POST', '/api/v1/attendance/archives/years/2025%2F2026/archive', {}, adminHdr);
      assert.strictEqual(rArch.status, 200);
      assert.strictEqual(rArch.body.data.is_archived, true);

      // Guard must block mutations on archived year with 409 ATTENDANCE_YEAR_ARCHIVED
      await assert.rejects(
        () => attendanceArchiveService.assertYearNotArchived('2025/2026'),
        (err) => err && err.statusCode === 409 && err.errorCode === 'ATTENDANCE_YEAR_ARCHIVED'
      );

      // Unarchive
      const rUn = await reqJson(server, 'POST', '/api/v1/attendance/archives/years/2025%2F2026/unarchive', {}, adminHdr);
      assert.strictEqual(rUn.status, 200);
      assert.strictEqual(rUn.body.data.is_archived, false);

      await attendanceArchiveService.assertYearNotArchived('2025/2026');
    }

    console.log('[PASS] Archive RBAC, overview, monthly detail, rebuild, archive/unarchive & 409 guard passed');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    authService.validateSession = origValidateSession;
    setMockQueryHandler(null);
    attendanceArchiveService.invalidateArchiveCache();
  }

  console.log('=== ALL SMT-PRESENSI-005 TESTS PASSED ===');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
