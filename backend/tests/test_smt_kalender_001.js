/**
 * Automated Verification Suite — SMT-KALENDER-001 (?v=smt018)
 * Menu Kalender Akademik, Hijriah, Kalkulator HEB, Template Libur 1-Klik,
 * RBAC (Admin/Guru/Orang Tua), Auto-Alpa Hook, Notifikasi H-3/H-1 & Libur,
 * & Static Frontend Assertions.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const http = require('http');
const app = require('../src/app');
const authService = require('../src/services/auth.service');
const teacherAttendanceService = require('../src/services/teacher-attendance.service');
const studentAttendanceService = require('../src/services/student-attendance.service');
const schedulesService = require('../src/services/schedules.service');
const notificationsService = require('../src/services/notifications.service');
const testDbEngine = require('./test_db_engine');
const { setMockQueryHandler, setMockTransactionHandler } = require('../src/config/database');
const { hashPassword } = require('../src/utils/password.util');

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

(async () => {
  console.log('\n=====================================================================');
  console.log('SMT-KALENDER-001: MENU KALENDER AKADEMIK & INTEGRASI LINTAS MENU');
  console.log('=====================================================================');

  const rootDir = path.resolve(__dirname, '../..');
  const migrationSql = fs.readFileSync(path.join(rootDir, 'backend/migrations/017_academic_calendar.sql'), 'utf8');
  const migration018Sql = fs.readFileSync(path.join(rootDir, 'backend/migrations/018_academic_calendar_custom_category.sql'), 'utf8');
  const html = fs.readFileSync(path.join(rootDir, 'public/dashboard.html'), 'utf8');
  const calCss = fs.readFileSync(path.join(rootDir, 'public/css/calendar.css'), 'utf8');
  const styleCss = fs.readFileSync(path.join(rootDir, 'public/css/style.css'), 'utf8');
  const calJs = fs.readFileSync(path.join(rootDir, 'public/js/calendar-module.js'), 'utf8');
  const gradesJs = fs.readFileSync(path.join(rootDir, 'public/js/grades-module.js'), 'utf8');
  const clientJs = fs.readFileSync(path.join(rootDir, 'public/js/simata-client.js'), 'utf8');

  // 1. Static assertions: Migration, Inline scripts, Asset tags, Mobile order & Print Hiding, Zero Ksg, Zero GAS
  assert.ok(migrationSql.includes('CREATE TABLE IF NOT EXISTS academic_calendar_events'), 'Missing migration 017 table');
  assert.ok(migrationSql.includes('disables_kbm BOOLEAN NOT NULL DEFAULT FALSE'), 'Missing disables_kbm column');
  assert.ok(migrationSql.includes('chk_academic_calendar_date_range'), 'Missing date range check constraint');
  assert.ok(migration018Sql.includes("'LAINNYA'") && migration018Sql.includes('custom_category VARCHAR(60)'), 'Missing migration 018 LAINNYA constraint or custom_category column');

  let m;
  let inlineCount = 0;
  const re = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = re.exec(html)) !== null) {
    inlineCount++;
    new vm.Script(m[1], { filename: `dashboard-inline-${inlineCount}.js` });
  }
  assert.ok(inlineCount >= 1, 'dashboard.html must have inline scripts');

  assert.ok(html.includes('/css/calendar.css?v=smt036'), 'Missing calendar.css?v=smt036');
  assert.ok(html.includes('/js/calendar-module.js?v=smt036'), 'Missing calendar-module.js?v=smt036');
  assert.ok(!html.includes('cal-mob-topbar') && html.includes('cal-mob-toolbar') && html.includes('id="calMobTodayBtn"') && html.includes('id="calMobActionSheet"'), 'Missing SMT-KALENDER-010 mobile Opsi A markup or unremoved duplicate topbar');
  assert.ok(calCss.includes('.cal-mob-bar') && calCss.includes('.cal-mob-date-pill') && calCss.includes('padding-bottom: 108px') && calJs.includes('openMobileActionSheet'), 'Missing SMT-KALENDER-010 mobile Opsi A CSS/JS hooks');
  assert.ok(html.includes('value="LAINNYA"') && html.includes('id="calFormCustomCategoryInput"'), 'Missing Lainnya custom category dropdown option or input');
  assert.ok(html.includes('id="calFormAttendanceModeSelect"') && html.includes('id="batchDailyModeBanner"'), 'Missing SMT-KALENDER-005 3-mode & Responder daily anchors');
  assert.ok(html.includes('/js/simata-client.js?v=smt035'), 'Missing simata-client.js?v=smt035');

  // Revision assertions (SMT-KALENDER-008): existing attendance confirmation modal & QR Kelas correction mode
  assert.ok(html.includes('id="calExistingAttConfirmModal"') && html.includes('Perbarui Presensi Kelas'), 'Missing SMT-KALENDER-008 existing attendance modal or correction CTA');
  assert.ok(html.includes('resp-daily-correction-note') && calCss.includes('.resp-daily-correction-note') && calCss.includes('.cal-existing-warn-box'), 'Missing SMT-KALENDER-008 correction banner CSS');
  assert.ok(calJs.includes('CALENDAR_EXISTING_ATTENDANCE_WARNING') && html.includes('CALENDAR_EXISTING_ATTENDANCE_WARNING'), 'Frontend must handle CALENDAR_EXISTING_ATTENDANCE_WARNING confirmation');

  // Revision assertions (SMT-KALENDER-006/007): Kegiatan (1x) sorting, period=0 modals, & UI cleanup
  assert.ok(!html.includes('id="studentDailyQuickFilterBtn"') && !html.includes('id="teacherDailyQuickFilterBtn"'), 'Daily quick filter pill buttons must be removed per SMT-KALENDER-007');
  assert.ok(!html.includes('id="respDailyProgressCard"'), 'Cross-class progress card (#respDailyProgressCard) must be removed per SMT-KALENDER-007');
  assert.ok(html.includes('id="rg_noteFieldGroup"') && html.includes('responder-field-label-opt'), 'Responder daily form grid tidy classes must exist');
  assert.ok(html.includes('Pindai QR Code PER KELAS untuk mencatat presensi harian 1×') && !html.includes('atau klik pill kelas di atas'), 'Scanner description must not reference removed class pills');
  assert.ok(html.includes('name="sa_period" class="sa-period-checkbox" value="0"'), 'Missing Kegiatan (1x) checkbox in #sa_period_container');
  assert.ok(html.includes('name="ta_period_cb" class="ta-period-checkbox" value="0"'), 'Missing Kegiatan (1x) checkbox in #ta_period_container');
  assert.ok(html.includes('<option value="0">Kegiatan (1×)</option>'), 'Missing Kegiatan (1x) option in #ta_period');
  assert.ok(html.includes("Mode: <strong>Kegiatan (1×)</strong>"), 'Active filter chip must display Kegiatan (1x) instead of Ke-0');
  assert.ok(html.includes('const currentPeriod = (a.period !== undefined && a.period !== null'), 'openAttendanceModal must handle period=0 without falsy bug');
  assert.ok(html.includes('pField.value = (a.period !== undefined && a.period !== null'), 'openTeacherAttendanceModal must handle period=0 without falsy bug');
  assert.ok(!calCss.includes('.btn-daily-quick-filter') && !calCss.includes('.resp-daily-progress-card') && calCss.includes('.period-checkbox-daily') && calCss.includes('.responder-field-label-opt'), 'calendar.css must clean up removed pills/progress styles and define tidy form classes');
  assert.ok(clientJs.includes('data.classId !== undefined ? (data.classId || null)'), 'simata-client updateTeacherAttendance must support nullable class_id');

  // Dynamic VM unit test for sortStudentAttendanceRecords & sortTeacherAttendanceRecords (SMT-KALENDER-006)
  {
    const stSortMatch = html.match(/function sortStudentAttendanceRecords\([\s\S]*?\n\}/);
    const teSortMatch = html.match(/function sortTeacherAttendanceRecords\([\s\S]*?\n\}/);
    assert.ok(stSortMatch && teSortMatch, 'Could not extract attendance sort functions from dashboard.html');
    const sortCtx = vm.createContext({
      attendanceStudentLookup: {
        S1: { name: 'Zaid', nis: '001' },
        S2: { name: 'Ahmad', nis: '002' },
        S3: { name: 'Budi', nis: '003' }
      },
      attendanceTeacherLookup: {
        T1: 'Ustadz Zaid',
        T2: 'Ustadz Ahmad'
      },
      attendanceClassLookup: {
        C1: 'Kelas 10'
      }
    });
    vm.runInContext(`${stSortMatch[0]}\n${teSortMatch[0]}`, sortCtx);

    const stSample = [
      { studentId: 'S1', date: '2026-12-16', period: 10, classId: 'C1', status: 'Hadir' },
      { studentId: 'S2', date: '2026-12-16', period: 2, classId: 'C1', status: 'Hadir' },
      { studentId: 'S1', date: '2026-12-16', period: 0, classId: 'C1', status: 'Hadir' },
      { studentId: 'S2', date: '2026-12-16', period: 0, classId: 'C1', status: 'Hadir' },
      { studentId: 'S3', date: '2026-12-15', period: 0, classId: 'C1', status: 'Hadir' }
    ];
    const stDesc = sortCtx.sortStudentAttendanceRecords(stSample, 'date', 'desc');
    assert.strictEqual(stDesc[0].date, '2026-12-16');
    assert.strictEqual(stDesc[0].period, 0, 'period=0 must float to top row on date DESC');
    assert.strictEqual(stDesc[0].studentId, 'S2', 'Within same date & period=0, student names must sort ascending (Ahmad before Zaid)');
    assert.strictEqual(stDesc[1].period, 0);
    assert.strictEqual(stDesc[1].studentId, 'S1');
    assert.strictEqual(stDesc[2].period, 10);
    assert.strictEqual(stDesc[4].date, '2026-12-15');

    const stAsc = sortCtx.sortStudentAttendanceRecords(stSample, 'date', 'asc');
    assert.strictEqual(stAsc[0].date, '2026-12-15');
    assert.strictEqual(stAsc[1].period, 0, 'period=0 must also stay at top of its date on date ASC');

    const teSample = [
      { teacherId: 'T1', date: '2026-12-16', period: 8, classId: 'C1', subject: 'Fiqih' },
      { teacherId: 'T1', date: '2026-12-16', period: 0, classId: null, subject: 'Ngaji Kitab' },
      { teacherId: 'T2', date: '2026-12-16', period: 0, classId: null, subject: 'Ngaji Kitab' }
    ];
    const teDesc = sortCtx.sortTeacherAttendanceRecords(teSample, 'date', 'desc');
    assert.strictEqual(teDesc[0].period, 0, 'Teacher period=0 must float to top row on date DESC');
    assert.strictEqual(teDesc[0].teacherId, 'T2', 'Teacher names on period=0 must sort ascending');
  }
  assert.ok(/\/js\/grades-module\.js\?v=smt0\d+/.test(html), 'Missing versioned grades-module.js');
  assert.ok(html.includes('/css/style.css?v=smt034'), 'Missing style.css?v=smt034');

  // Revision assertions (SMT-KALENDER-002 & SMT-KALENDER-003): single-line pills & proportional layout
  assert.ok(!html.includes('id="calTemplateBtn"'), 'Template Libur button (#calTemplateBtn) must be removed');
  assert.ok(html.includes('<span>Tambah Agenda</span>') && !html.includes('<span>+ Tambah Agenda</span>'), 'Add Agenda button must not show double plus');
  assert.ok(html.includes('id="calDeleteConfirmModal" class="student-modal-backdrop"'), 'Missing SIMATA custom delete confirmation modal');
  assert.ok(!calJs.includes('window.confirm(') && !calJs.includes('window.alert('), 'calendar-module.js must use SIMATA modal/toast instead of window.confirm/alert');
  assert.ok(calCss.includes('align-items: stretch;') && calCss.includes('text-overflow: ellipsis;'), 'Missing proportional stretch & KPI ellipsis CSS');
  assert.ok(calCss.includes('.cal-col-nowrap') && calCss.includes('.cal-kbm-badge') && calJs.includes('cal-col-nowrap'), 'Missing single-line Kategori & Status KBM pill classes');

  // Ensure grades.css stays loaded AFTER dashboard.css
  const dashCssIdx = html.indexOf('/css/dashboard.css');
  const gradesCssIdx = html.indexOf('/css/grades.css');
  assert.ok(dashCssIdx > 0 && gradesCssIdx > dashCssIdx, 'grades.css must remain loaded AFTER dashboard.css');

  // Sidebar, Mobile Sheet, Dashboard Widget, Modals, Cross-Menu Banners
  assert.ok(html.includes('id="menu-calendar"') && html.includes('id="calendarContent"'), 'Missing sidebar #menu-calendar or #calendarContent');
  assert.ok(html.includes('id="sheetMenuCalendar"') && html.includes('id="dashCalendarCard"'), 'Missing mobile sheet or dashboard calendar widget');
  assert.ok(html.includes('id="calEventFormModal" class="student-modal-backdrop"'), 'Calendar modal must use student-modal-backdrop');
  assert.ok(html.includes('id="schedCalendarStatusBanner"') && html.includes('id="respCalendarStatusBanner"') && html.includes('id="grdCalendarExamBanner"'), 'Missing cross-menu status banners');
  assert.ok(html.includes('ensureSimataCalendarMonthHolidays'), 'Buku Absensi Siswa must hook ensureSimataCalendarMonthHolidays');

  // Mobile rules: order: 7 on #dashCalendarCard & print buttons hidden on <= 768px
  assert.ok(calCss.includes('#dashboardContent > #dashCalendarCard') && calCss.includes('order: 7'), 'Missing mobile flex order: 7 on #dashCalendarCard');
  assert.ok(calCss.includes('@media (max-width: 768px)') && calCss.includes('#calPrintBtn'), 'Missing mobile print hiding in calendar.css');
  assert.ok(styleCss.includes('#calPrintBtn') && styleCss.includes('.cal-print-btn'), 'Missing mobile print hiding in style.css');

  // Client & Grades assertions
  assert.ok(clientJs.includes('getCalendarOverview') && clientJs.includes('seedCalendarTemplate'), 'Missing calendar API methods in simata-client.js');
  assert.ok(gradesJs.includes('__simataSyncGradesCalendarBanner'), 'Missing calendar banner sync in grades-module.js');

  // Zero "Ksg" & Zero active google.script.run
  assert.ok(!/\bKsg\b/.test(calJs) && !/\bKsg\b/.test(html), 'Forbidden abbreviation Ksg found');
  assert.ok(!calJs.includes('google.script.run'), 'google.script.run forbidden in calendar-module.js');
  const activeGasInHtml = html
    .split('\n')
    .filter((l) => l.includes('google.script.run') && !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/*')).length;
  assert.strictEqual(activeGasInHtml, 0, 'Active google.script.run in dashboard.html must be 0');
  console.log('1. PASS: Schema, inline scripts, asset tags, mobile order/print-hide, cross-menu wiring, & zero Ksg/GAS checks cleared.');

  // 2. Setup mock DB with in-memory academic_calendar_events table
  await testDbEngine.reset();
  const calendarEvents = [];

  setMockQueryHandler(async (sql, params = []) => {
    const q = String(sql).replace(/\s+/g, ' ').trim();

    if (q.startsWith('CREATE TABLE IF NOT EXISTS academic_calendar_events') || q.startsWith('CREATE INDEX IF NOT EXISTS idx_cal_events_')) {
      return { rows: [], rowCount: 0 };
    }

    if (q.includes('INSERT INTO academic_calendar_events')) {
      const row = {
        event_id: params[0],
        academic_year_id: params[1],
        title: params[2],
        category: params[3],
        custom_category: params[4] || null,
        start_date: params[5],
        end_date: params[6],
        start_time: params[7],
        end_time: params[8],
        location: params[9],
        description: params[10],
        disables_kbm: Boolean(params[11]),
        is_full_holiday: Boolean(params[12]),
        attendance_mode: params[13] || 'KBM_NORMAL',
        attendance_target: params[14] || 'ALL',
        include_fridays: Boolean(params[15]),
        daily_auto_alpa: Boolean(params[16]),
        audience: params[17] || 'ALL',
        linked_assessment_type: params[18] || null,
        created_by_user_id: params[19] || null,
        created_by_name: 'Admin Tester',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      calendarEvents.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }

    if (q.includes('SELECT * FROM academic_calendar_events WHERE event_id = $1')) {
      const found = calendarEvents.find((e) => e.event_id === params[0]);
      return { rows: found ? [{ ...found }] : [], rowCount: found ? 1 : 0 };
    }

    if (q.startsWith('UPDATE academic_calendar_events')) {
      const idx = calendarEvents.findIndex((e) => e.event_id === params[0]);
      if (idx === -1) return { rows: [], rowCount: 0 };
      Object.assign(calendarEvents[idx], {
        academic_year_id: params[1],
        title: params[2],
        category: params[3],
        custom_category: params[4] || null,
        start_date: params[5],
        end_date: params[6],
        start_time: params[7],
        end_time: params[8],
        location: params[9],
        description: params[10],
        disables_kbm: Boolean(params[11]),
        is_full_holiday: Boolean(params[12]),
        attendance_mode: params[13] || 'KBM_NORMAL',
        attendance_target: params[14] || 'ALL',
        include_fridays: Boolean(params[15]),
        daily_auto_alpa: Boolean(params[16]),
        audience: params[17] || 'ALL',
        linked_assessment_type: params[18] || null,
        updated_at: new Date().toISOString()
      });
      return { rows: [{ ...calendarEvents[idx] }], rowCount: 1 };
    }

    if (q.startsWith('DELETE FROM academic_calendar_events WHERE event_id = $1')) {
      const idx = calendarEvents.findIndex((e) => e.event_id === params[0]);
      if (idx === -1) return { rows: [], rowCount: 0 };
      const removed = calendarEvents.splice(idx, 1)[0];
      return { rows: [{ event_id: removed.event_id, title: removed.title }], rowCount: 1 };
    }

    if (q.includes('FROM academic_calendar_events') && q.includes("IN ('HOLIDAY', 'DAILY_ONCE')") && q.includes('start_date <= $2')) {
      const s = params[0];
      const e = params[1];
      const rows = calendarEvents.filter((ev) => (ev.disables_kbm || ev.attendance_mode !== 'KBM_NORMAL') && ev.start_date <= e && ev.end_date >= s);
      return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
    }

    if (q.includes('FROM academic_calendar_events') && q.includes("= 'HOLIDAY'")) {
      const rows = calendarEvents.filter((ev) => ev.attendance_mode === 'HOLIDAY' || ev.is_full_holiday);
      return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
    }

    if (q.includes('FROM academic_calendar_events') && q.includes('start_date >= $1') && q.includes('start_date <= $2')) {
      const s = params[0];
      const e = params[1];
      const rows = calendarEvents.filter((ev) => ev.start_date >= s && ev.start_date <= e);
      return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
    }

    if (q.includes('FROM academic_calendar_events') && q.includes('SELECT title, start_date')) {
      const rows = calendarEvents.filter((ev) => ev.academic_year_id === params[0]);
      return { rows: rows.map((r) => ({ title: r.title, start_date: r.start_date })), rowCount: rows.length };
    }

    if (q.includes('FROM academic_calendar_events e') && q.includes('WHERE e.start_date <= $1 AND e.end_date >= $1')) {
      const target = params[0];
      const rows = calendarEvents.filter((ev) => ev.start_date <= target && ev.end_date >= target);
      return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
    }

    if (q.includes('FROM academic_calendar_events e') && q.includes('WHERE e.start_date <= $2 AND e.end_date >= $1')) {
      const s = params[0];
      const e = params[1];
      const rows = calendarEvents.filter((ev) => ev.start_date <= e && ev.end_date >= s);
      return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
    }

    if (q.includes('FROM academic_calendar_events e')) {
      const yearId = params[0];
      const staffExcluded = q.includes("e.audience = 'ALL'");
      const rows = calendarEvents.filter(
        (ev) => ev.academic_year_id === yearId && (!staffExcluded || ev.audience === 'ALL')
      );
      return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
    }

    if (q.includes('FROM student_attendance') && q.includes('period >= 1')) {
      const targetDates = Array.isArray(params[0]) ? params[0] : [];
      const rows = testDbEngine.student_attendance.filter((r) => targetDates.includes(String(r.attendance_date).slice(0, 10)));
      return {
        rows: [{
          kbm_cnt: rows.filter((r) => Number(r.period) >= 1).length,
          daily_cnt: rows.filter((r) => Number(r.period) === 0).length
        }],
        rowCount: 1
      };
    }

    if (q.includes('FROM teacher_attendance') && q.includes('period >= 1')) {
      const targetDates = Array.isArray(params[0]) ? params[0] : [];
      const rows = testDbEngine.teacher_attendance.filter((r) => targetDates.includes(String(r.attendance_date).slice(0, 10)));
      return {
        rows: [{
          kbm_cnt: rows.filter((r) => Number(r.period) >= 1).length,
          daily_cnt: rows.filter((r) => Number(r.period) === 0).length
        }],
        rowCount: 1
      };
    }

    return testDbEngine.handleQuery(sql, params);
  });
  setMockTransactionHandler((cb) => testDbEngine.handleTransaction(cb));

  // Seed users for Admin, Guru, Orang Tua
  const pwHash = await hashPassword('SimataTest123!');
  testDbEngine.users.push(
    { user_id: 101, username: 'admin_cal', full_name: 'Admin Kalender', role: 'ADMIN', status: 'Active', must_change_password: false, password_hash: pwHash },
    { user_id: 102, username: 'guru_cal', full_name: 'Guru Kalender', role: 'GURU', teacher_id: 'TCH-CAL-1', status: 'Active', must_change_password: false, password_hash: pwHash },
    { user_id: 103, username: 'wali_cal', full_name: 'Wali Santri', role: 'ORANG_TUA', status: 'Active', must_change_password: false, password_hash: pwHash }
  );

  const server = app.listen(0);
  try {
    const adminLogin = await authService.login({ username: 'admin_cal', password: 'SimataTest123!' });
    const guruLogin = await authService.login({ username: 'guru_cal', password: 'SimataTest123!' });
    const parentLogin = await authService.login({ username: 'wali_cal', password: 'SimataTest123!' });
    const adminHdr = { Authorization: `Bearer ${adminLogin.token}` };
    const guruHdr = { Authorization: `Bearer ${guruLogin.token}` };
    const parentHdr = { Authorization: `Bearer ${parentLogin.token}` };

    // 3. RBAC: Guru & Orang Tua must get 403 on write endpoints
    const guruCreate = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'Agenda Illegal Guru',
      category: 'KEGIATAN',
      start_date: '2026-12-16',
      end_date: '2026-12-16'
    }, guruHdr);
    assert.strictEqual(guruCreate.status, 403, 'Guru must receive 403 creating calendar event');

    const parentSeed = await reqJson(server, 'POST', '/api/v1/calendar/seed-template', { academic_year_id: '2026/2027' }, parentHdr);
    assert.strictEqual(parentSeed.status, 403, 'Parent must receive 403 seeding calendar template');
    console.log('2. PASS: RBAC protection verified (Admin-only write & seed-template).');

    // 4. Admin creates events (including STAFF_ONLY, multi-day disables_kbm, and UJIAN linked_assessment_type)
    const ev1 = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'Rapat Dewan Guru & Koreksi Nilai',
      category: 'RAPAT',
      start_date: '2026-12-14',
      end_date: '2026-12-14',
      start_time: '08:00',
      end_time: '11:30',
      location: 'Ruang Guru',
      disables_kbm: true,
      is_full_holiday: false,
      audience: 'STAFF_ONLY'
    }, adminHdr);
    assert.strictEqual(ev1.status, 201);
    const createdId = ev1.body.data.event_id;

    const ev2 = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'Libur Nasional & Cuti Bersama',
      category: 'LIBUR',
      start_date: '2026-12-24',
      end_date: '2026-12-25',
      disables_kbm: true,
      is_full_holiday: true,
      audience: 'ALL'
    }, adminHdr);
    assert.strictEqual(ev2.status, 201);

    // 5. Verify overview HEB calculation & ORANG_TUA audience filtering
    const adminOv = await reqJson(server, 'GET', '/api/v1/calendar/overview?academic_year_id=2026/2027&year=2026&month=12', null, adminHdr);
    assert.strictEqual(adminOv.status, 200);
    // Dec 2026 has 31 days: Fridays are 4, 11, 18, 25 (4 Fridays). 2026-12-24..25 is HOLIDAY (25 overlaps Friday!) -> unique non-effective = 5 days, effective = 26 days.
    // 2026-12-14 is DAILY_ONCE (school active non-KBM 1x), so daily_activity_days = 1.
    assert.strictEqual(adminOv.body.data.month_kpi.effective_days, 26, 'Dec 2026 HEB must count DAILY_ONCE as effective school day and avoid double-counting Dec 25 Friday overlap');
    assert.strictEqual(adminOv.body.data.month_kpi.holiday_non_kbm_days, 5, 'Dec 2026 holiday non-effective days must be 5');
    assert.strictEqual(adminOv.body.data.month_kpi.daily_activity_days, 1, 'Dec 2026 daily_activity_days must be 1');
    assert.strictEqual(adminOv.body.data.events.some((e) => e.event_id === createdId), true, 'Admin sees STAFF_ONLY event');

    const parentOv = await reqJson(server, 'GET', '/api/v1/calendar/overview?academic_year_id=2026/2027&year=2026&month=12', null, parentHdr);
    assert.strictEqual(parentOv.status, 200);
    assert.strictEqual(parentOv.body.data.events.some((e) => e.event_id === createdId), false, 'ORANG_TUA must NOT see STAFF_ONLY event');
    assert.strictEqual(parentOv.body.data.events.some((e) => e.title === 'Libur Nasional & Cuti Bersama'), true, 'ORANG_TUA must see ALL event');
    console.log('3. PASS: HEB calculation & ORANG_TUA STAFF_ONLY audience isolation verified.');

    // 6. Verify Update + Delete + Idempotent Seed Template
    const updRes = await reqJson(server, 'PUT', `/api/v1/calendar/${createdId}`, { location: 'Aula Madrasah' }, adminHdr);
    assert.strictEqual(updRes.status, 200);
    assert.strictEqual(updRes.body.data.location, 'Aula Madrasah');

    const seedRes1 = await reqJson(server, 'POST', '/api/v1/calendar/seed-template', { academic_year_id: '2026/2027' }, adminHdr);
    assert.strictEqual(seedRes1.status, 200);
    assert.ok(seedRes1.body.data.inserted_count >= 10, 'Template seed should insert standard Madrasah events');

    const seedRes2 = await reqJson(server, 'POST', '/api/v1/calendar/seed-template', { academic_year_id: '2026/2027' }, adminHdr);
    assert.strictEqual(seedRes2.status, 200);
    assert.strictEqual(seedRes2.body.data.inserted_count, 0, 'Second seed click must remain idempotent (0 duplicates)');
    console.log('4. PASS: Event CRUD & idempotent 1-click Madrasah template verified.');

    // 7. Verify Cross-Menu Hook: Auto-Alpa runtime holidayDates includes HOLIDAY dates, while DAILY_ONCE is exposed via getDayPolicy() + Friday auto-skip check
    const autoAlpaCfg = await teacherAttendanceService.getAutoAlpaRuntimeConfig();
    assert.ok(autoAlpaCfg.holidayDates.has('2026-12-24'), 'Auto-Alpa holidayDates must include calendar HOLIDAY start (2026-12-24)');
    const pol14 = await reqJson(server, 'GET', '/api/v1/calendar/day-policy?date=2026-12-14', null, adminHdr);
    assert.strictEqual(pol14.status, 200);
    assert.strictEqual(pol14.body.data.attendance_mode, 'DAILY_ONCE', '2026-12-14 must resolve to DAILY_ONCE mode');
    assert.strictEqual(pol14.body.data.attendance_target, 'TEACHERS_ONLY', 'RAPAT event must default attendance_target to TEACHERS_ONLY');

    // Verify Friday auto-skip on multi-day DAILY_ONCE event (ASAS spanning Friday 2026-12-04)
    const asasMulti = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'ASAS Ganjil (Tes Celah Jumat)',
      category: 'UJIAN',
      start_date: '2026-11-30',
      end_date: '2026-12-10',
      attendance_mode: 'DAILY_ONCE'
    }, adminHdr);
    assert.strictEqual(asasMulti.status, 201);
    const polFri = await reqJson(server, 'GET', '/api/v1/calendar/day-policy?date=2026-12-04', null, adminHdr);
    assert.strictEqual(polFri.body.data.attendance_mode, 'HOLIDAY', 'Friday 2026-12-04 inside multi-day ASAS must remain Libur Jumat unless include_fridays=true');
    const polThu = await reqJson(server, 'GET', '/api/v1/calendar/day-policy?date=2026-12-03', null, adminHdr);
    assert.strictEqual(polThu.body.data.attendance_mode, 'DAILY_ONCE', 'Thursday 2026-12-03 inside multi-day ASAS must resolve to DAILY_ONCE');
    await reqJson(server, 'DELETE', `/api/v1/calendar/${asasMulti.body.data.event_id}`, null, adminHdr);

    // 8. Verify Cross-Menu Hook: Notifications Feed pauses attendance alerts on calendar holiday & emits H-3/H-1 reminders
    const feedOnHol = await notificationsService.getNotificationsFeed({
      user: { user_id: 101, role: 'ADMIN' },
      date: '2026-12-24',
      time_wib: '10:00',
      day_of_week: 4
    });
    assert.strictEqual(feedOnHol.is_holiday, true, 'Notifications feed must recognize 2026-12-24 from Kalender Akademik as holiday');
    const holNotif = feedOnHol.feed.find((n) => n.id === 'holiday-2026-12-24');
    assert.ok(holNotif && holNotif.action_menu === 'menu-calendar', 'Holiday notification should link to menu-calendar');

    const feedBefore = await notificationsService.getNotificationsFeed({
      user: { user_id: 101, role: 'ADMIN' },
      date: '2026-12-22',
      time_wib: '09:00',
      day_of_week: 2
    });
    const h2Rem = feedBefore.feed.find((n) => String(n.id).startsWith('cal-rem-'));
    assert.ok(h2Rem && h2Rem.title.includes('H-2') && h2Rem.action_menu === 'menu-calendar', 'Notifications feed should emit H-2 reminder for Dec 24 event');

    const delRes = await reqJson(server, 'DELETE', `/api/v1/calendar/${createdId}`, null, adminHdr);
    assert.strictEqual(delRes.status, 200);
    console.log('5. PASS: Auto-Alpa holiday sync, Notifications holiday suppression + H-3/H-1 reminders, & delete verified.');

    // 9. Verify LAINNYA custom category validation, create, and update (SMT-KALENDER-004)
    const badCustom = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'Agenda Tanpa Label Kustom',
      category: 'LAINNYA',
      custom_category: '',
      start_date: '2026-12-28',
      end_date: '2026-12-28'
    }, adminHdr);
    assert.strictEqual(badCustom.status, 400, 'LAINNYA with blank custom_category must return 400');

    const okCustom = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'Wisuda Akbar Tahfidz',
      category: 'LAINNYA',
      custom_category: 'Wisuda Tahfidz',
      start_date: '2026-12-28',
      end_date: '2026-12-28'
    }, adminHdr);
    assert.strictEqual(okCustom.status, 201);
    assert.strictEqual(okCustom.body.data.custom_category, 'Wisuda Tahfidz');
    assert.strictEqual(okCustom.body.data.category_label, 'Wisuda Tahfidz');

    const updCustom = await reqJson(server, 'PUT', `/api/v1/calendar/${okCustom.body.data.event_id}`, {
      custom_category: 'Haflah & Wisuda'
    }, adminHdr);
    assert.strictEqual(updCustom.status, 200);
    assert.strictEqual(updCustom.body.data.category_label, 'Haflah & Wisuda');
    await reqJson(server, 'DELETE', `/api/v1/calendar/${okCustom.body.data.event_id}`, null, adminHdr);
    console.log('6. PASS: Custom category (LAINNYA) validation, create, update, and label verified.');

    // 10. SMT-KALENDER-008: 4-Layer Anti-Duplication & Mode Conflict Guards
    const kbmDate = '2026-11-10'; // Tue, no calendar event
    const dailyDate = '2026-11-11'; // Wed
    const tchOnlyDate = '2026-11-12'; // Thu
    const holDate = '2026-11-14'; // Sat

    // 10a. Quick Daily Override idempotency (calling twice must update same event, not create duplicate)
    const ov1 = await reqJson(server, 'POST', '/api/v1/calendar/quick-daily-override', {
      academic_year_id: '2026/2027',
      date: dailyDate,
      title: 'Ngaji Kitab Pagi',
      attendance_target: 'ALL'
    }, adminHdr);
    assert.strictEqual(ov1.status, 201);

    const ov2 = await reqJson(server, 'POST', '/api/v1/calendar/quick-daily-override', {
      academic_year_id: '2026/2027',
      date: dailyDate,
      title: 'Ngaji Kitab Pagi (Update)',
      attendance_target: 'ALL'
    }, adminHdr);
    assert.strictEqual(ov2.status, 201);
    const eventsOnDailyDate = calendarEvents.filter((e) => e.start_date === dailyDate);
    assert.strictEqual(eventsOnDailyDate.length, 1, 'Second quickDailyOverride must update existing DAILY_ONCE event without creating duplicate');
    assert.strictEqual(eventsOnDailyDate[0].title, 'Ngaji Kitab Pagi (Update)');

    // 10b. Duplicate title & mode conflict -> 409
    const dupTitleRes = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'ngaji kitab pagi (update)',
      category: 'KEGIATAN',
      start_date: dailyDate,
      end_date: dailyDate,
      attendance_mode: 'KBM_NORMAL'
    }, adminHdr);
    assert.strictEqual(dupTitleRes.status, 409);
    assert.strictEqual(dupTitleRes.body.code, 'CALENDAR_DUPLICATE_EVENT');

    const modeConflictRes = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'Agenda Mode Bentrok',
      category: 'LIBUR',
      start_date: dailyDate,
      end_date: dailyDate,
      attendance_mode: 'HOLIDAY'
    }, adminHdr);
    assert.strictEqual(modeConflictRes.status, 409);
    assert.strictEqual(modeConflictRes.body.code, 'CALENDAR_MODE_CONFLICT');

    // Create TEACHERS_ONLY DAILY_ONCE and HOLIDAY event
    const tchEv = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'Rapat Guru Bulanan',
      category: 'RAPAT',
      start_date: tchOnlyDate,
      end_date: tchOnlyDate,
      attendance_mode: 'DAILY_ONCE',
      attendance_target: 'TEACHERS_ONLY'
    }, adminHdr);
    assert.strictEqual(tchEv.status, 201);

    const holEv = await reqJson(server, 'POST', '/api/v1/calendar', {
      academic_year_id: '2026/2027',
      title: 'Libur Khusus Madrasah',
      category: 'LIBUR',
      start_date: holDate,
      end_date: holDate,
      attendance_mode: 'HOLIDAY'
    }, adminHdr);
    assert.strictEqual(holEv.status, 201);

    // 10c. Student & Teacher Calendar + Mode guards
    await assert.rejects(
      () => studentAttendanceService.recordBatchAttendance({
        class_id: 'CLS-2627-10',
        attendance_date: kbmDate,
        periods: [0],
        daily_mode: true,
        allow_upsert_daily: true,
        attendances: [{ student_id: 'STD-K10001', status: 'Hadir' }]
      }, 101, 'ADMIN'),
      (err) => err && err.statusCode === 409 && err.errorCode === 'CALENDAR_KBM_NORMAL_MODE_REQUIRED'
    );

    await assert.rejects(
      () => studentAttendanceService.recordBatchAttendance({
        class_id: 'CLS-2627-10',
        attendance_date: dailyDate,
        periods: [1],
        attendances: [{ student_id: 'STD-K10001', status: 'Hadir' }]
      }, 101, 'ADMIN'),
      (err) => err && err.statusCode === 409 && err.errorCode === 'CALENDAR_DAILY_ONCE_MODE_REQUIRED'
    );

    await assert.rejects(
      () => studentAttendanceService.recordBatchAttendance({
        class_id: 'CLS-2627-10',
        attendance_date: tchOnlyDate,
        periods: [0],
        daily_mode: true,
        allow_upsert_daily: true,
        attendances: [{ student_id: 'STD-K10001', status: 'Hadir' }]
      }, 101, 'ADMIN'),
      (err) => err && err.statusCode === 409 && err.errorCode === 'CALENDAR_TEACHERS_ONLY_DAY'
    );

    await assert.rejects(
      () => studentAttendanceService.recordBatchAttendance({
        class_id: 'CLS-2627-10',
        attendance_date: holDate,
        periods: [1],
        attendances: [{ student_id: 'STD-K10001', status: 'Hadir' }]
      }, 101, 'ADMIN'),
      (err) => err && err.statusCode === 409 && err.errorCode === 'CALENDAR_HOLIDAY_BLOCKED'
    );

    await assert.rejects(
      () => teacherAttendanceService.recordTeacherAttendanceWithEvidence({
        teacher_id: 'TCH-0001',
        attendance_date: kbmDate,
        periods: [0],
        subject: 'Kegiatan',
        materi: 'Tes',
        status: 'Hadir',
        is_admin_manual: true
      }, null, 101, 'ADMIN'),
      (err) => err && err.statusCode === 409 && err.errorCode === 'CALENDAR_KBM_NORMAL_MODE_REQUIRED'
    );

    await assert.rejects(
      () => teacherAttendanceService.recordTeacherAttendanceWithEvidence({
        teacher_id: 'TCH-0001',
        class_id: 'CLS-2627-10',
        attendance_date: dailyDate,
        periods: [1],
        subject: 'Fiqih',
        materi: 'Tes',
        status: 'Hadir',
        is_admin_manual: true
      }, null, 101, 'ADMIN'),
      (err) => err && err.statusCode === 409 && err.errorCode === 'CALENDAR_DAILY_ONCE_MODE_REQUIRED'
    );

    // 10d. Record valid KBM on kbmDate, test existing-attendance confirmation warning, then force override & test mixed-mode block + Auto-Alpa guard
    await studentAttendanceService.recordBatchAttendance({
      class_id: 'CLS-2627-10',
      attendance_date: kbmDate,
      periods: [1],
      attendances: [{ student_id: 'STD-K10001', status: 'Hadir' }]
    }, 101, 'ADMIN');

    await teacherAttendanceService.recordTeacherAttendanceWithEvidence({
      teacher_id: 'TCH-0001',
      class_id: 'CLS-2627-10',
      attendance_date: kbmDate,
      periods: [1],
      subject: 'Fiqih',
      materi: 'Bab Thaharah',
      status: 'Hadir',
      is_admin_manual: true
    }, null, 101, 'ADMIN');

    // Trying to switch kbmDate to DAILY_ONCE without force_confirm_existing must warn (409)
    const warnOv = await reqJson(server, 'POST', '/api/v1/calendar/quick-daily-override', {
      academic_year_id: '2026/2027',
      date: kbmDate,
      title: 'Kegiatan Mendadak'
    }, adminHdr);
    assert.strictEqual(warnOv.status, 409);
    assert.strictEqual(warnOv.body.code, 'CALENDAR_EXISTING_ATTENDANCE_WARNING');
    assert.ok(warnOv.body.details.conflict_count >= 2);

    // Even after forcing calendar override, mixed mode (period=0 on student/teacher who already has period=1) MUST be blocked (409 MIXED_ATTENDANCE_MODE_CONFLICT)
    const forcedOv = await reqJson(server, 'POST', '/api/v1/calendar/quick-daily-override', {
      academic_year_id: '2026/2027',
      date: kbmDate,
      title: 'Kegiatan Mendadak',
      force_confirm_existing: true
    }, adminHdr);
    assert.strictEqual(forcedOv.status, 201);

    await assert.rejects(
      () => studentAttendanceService.recordBatchAttendance({
        class_id: 'CLS-2627-10',
        attendance_date: kbmDate,
        periods: [0],
        daily_mode: true,
        allow_upsert_daily: true,
        attendances: [{ student_id: 'STD-K10001', status: 'Hadir' }]
      }, 101, 'ADMIN'),
      (err) => err && err.statusCode === 409 && err.errorCode === 'MIXED_ATTENDANCE_MODE_CONFLICT'
    );

    await assert.rejects(
      () => teacherAttendanceService.recordTeacherAttendanceWithEvidence({
        teacher_id: 'TCH-0001',
        attendance_date: kbmDate,
        periods: [0],
        subject: 'Kegiatan',
        materi: 'Mendadak',
        status: 'Hadir',
        is_admin_manual: true
      }, null, 101, 'ADMIN'),
      (err) => err && err.statusCode === 409 && err.errorCode === 'MIXED_ATTENDANCE_MODE_CONFLICT'
    );

    // Record valid DAILY_ONCE teacher attendance on dailyDate (TCH-0001), remove dailyDate event, and verify runAutoAlpaForDate skips TCH-0001
    await teacherAttendanceService.recordTeacherAttendanceWithEvidence({
      teacher_id: 'TCH-0001',
      attendance_date: dailyDate,
      periods: [0],
      subject: 'Ngaji Kitab',
      materi: 'Hadir 1x',
      status: 'Hadir',
      is_admin_manual: true
    }, null, 101, 'ADMIN');
    await reqJson(server, 'DELETE', `/api/v1/calendar/${ov1.body.data.event_id}`, null, adminHdr);

    const origGetActiveSched = schedulesService.getActiveNowForResponder;
    try {
      schedulesService.getActiveNowForResponder = async ({ date }) => ({
        date,
        is_school_day: true,
        day_label: 'Rabu',
        day_slots: [
          { period_number: 2, class_id: 'CLS-2627-10', subject_category: 'KBM', subject_code: 'FIQ', subject_name: 'Fiqih', teacher_id: 'TCH-0001' }
        ]
      });
      const autoRes = await teacherAttendanceService.runAutoAlpaForDate({ date: dailyDate, force: true, operatorUserId: 101 });
      assert.strictEqual(autoRes.created_count, 0, 'Auto-Alpa KBM Normal must skip teacher who already recorded period=0 on that date');
    } finally {
      schedulesService.getActiveNowForResponder = origGetActiveSched;
    }

    await reqJson(server, 'DELETE', `/api/v1/calendar/${tchEv.body.data.event_id}`, null, adminHdr);
    await reqJson(server, 'DELETE', `/api/v1/calendar/${holEv.body.data.event_id}`, null, adminHdr);
    await reqJson(server, 'DELETE', `/api/v1/calendar/${forcedOv.body.data.event_id}`, null, adminHdr);
    console.log('7. PASS: SMT-KALENDER-008 4-layer anti-duplication, mode guards, override idempotency, & Auto-Alpa guard verified.');

    console.log('\nALL SMT-KALENDER-001 TESTS PASSED CLEANLY.');
  } finally {
    server.close();
  }
})();
