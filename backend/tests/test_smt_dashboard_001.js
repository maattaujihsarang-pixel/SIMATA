/**
 * Automated Verification Suite — SMT-DASHBOARD-001 (?v=smt037)
 * Verifies Dashboard Utama Redesign (Variasi 1 — Opsi C Full-Width):
 * - Backend /api/v1/dashboard analytics payload (today_summary, class_breakdown, trend_7d, calendar)
 * - Static CSS/HTML/JS contracts & legacy rule preservation
 * - Dynamic VM runtime test of dashboard-home.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const http = require('http');
const app = require('../src/app');
const authService = require('../src/services/auth.service');
const testDbEngine = require('./test_db_engine');
const { setMockQueryHandler, setMockTransactionHandler } = require('../src/config/database');
const { hashPassword } = require('../src/utils/password.util');

function assertCssBalanced(css, name) {
  let depth = 0;
  for (const ch of css) {
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    assert.ok(depth >= 0, `${name} has unexpected closing brace`);
  }
  assert.strictEqual(depth, 0, `${name} CSS braces must remain balanced`);
}

function getJson(server, urlPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: '127.0.0.1', port: server.address().port, path: urlPath, method: 'GET', headers },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let body = null;
          try { body = JSON.parse(text); } catch (_) {}
          resolve({ status: res.statusCode, body });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

(async () => {
  console.log('\n=====================================================================');
  console.log('SMT-DASHBOARD-001: DASHBOARD UTAMA OPSI C VARIASI 1 FULL-WIDTH');
  console.log('=====================================================================');

  const rootDir = path.resolve(__dirname, '../..');
  const html = fs.readFileSync(path.join(rootDir, 'public/dashboard.html'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'public/css/dashboard-home.css'), 'utf8');
  const js = fs.readFileSync(path.join(rootDir, 'public/js/dashboard-home.js'), 'utf8');

  assertCssBalanced(css, 'public/css/dashboard-home.css');
  assert.ok(html.includes('/css/dashboard-home.css?v=smt043'), 'Missing dashboard-home.css?v=smt043');
  assert.ok(html.includes('/js/dashboard-home.js?v=smt042'), 'Missing dashboard-home.js?v=smt042');
  assert.ok(
    html.includes('id="dashV3StudentCovText"') &&
    html.includes('id="dashV3StudentCovFill"') &&
    html.includes('id="dashV3CalRatioText"') &&
    html.includes('id="dashV3CalRatioFill"'),
    'Missing SMT-DASHBOARD-006 coverage/effective ratio progress elements'
  );
  assert.ok(html.includes('id="dashV3GradesSummaryStrip"') && html.includes('id="dashV3CalActiveDate"'), 'Missing SMT-DASHBOARD-004 summary strip or compact date slot');
  assert.ok(
    html.indexOf('id="dashV3TrendCard"') < html.indexOf('id="dashV3CalendarSummaryCard"'),
    'Trend card must precede Calendar Summary card per SMT-DASHBOARD-005'
  );
  assert.ok(!html.includes('id="financeQuickAccessBanner"'), 'Duplicate financeQuickAccessBanner must be removed per SMT-DASHBOARD-002');
  assert.ok(!html.includes('Radar Kehadiran') && !html.includes('Ringkasan PKG Guru'), 'Radar Kehadiran & Ringkasan PKG Guru must NOT be added per user request');
  assert.ok(html.includes('/css/dashboard.css?v=bug67pb'), 'Legacy dashboard.css?v=bug67pb tag must remain preserved');
  assert.ok(
    html.indexOf('/css/grades.css') > html.indexOf('/css/dashboard.css'),
    'grades.css must stay loaded AFTER dashboard.css'
  );

  for (const id of [
    'id="dashHeroAcademicYear"',
    'id="dashHeroSubtitle"',
    'id="dashHeroStudents"',
    'id="dashHeroTeachers"',
    'id="dashHeroClasses"',
    'id="dashHeroResponderBtn"',
    'id="dashV3TodayCard"',
    'id="dashV3CalendarSummaryCard"',
    'id="dashV3TrendCard"',
    'id="dashV3QuickAccessCard"',
    'id="dashV3ShortcutSixth"',
    'id="dashV3LiveKbmCard"',
    'id="dashV3GradesProgressCard"',
    'id="dashV3ActivityFeedCard"',
    'id="dashAchievementsCard"',
    'id="dashCalendarCard"'
  ]) {
    assert.ok(html.includes(id), `dashboard.html must contain ${id}`);
  }

  assert.ok(css.includes('min-height: 158px;') && css.includes('padding: 28px 32px;'), 'Welcome card must use calibrated 90%-equivalent desktop sizing per SMT-DASHBOARD-007');
  assert.ok(
    css.includes('body.is-home-view .dashboard-layout .topbar') &&
    css.includes('.dash-v3-donut-wrap svg') &&
    css.includes('.dash-v3-trend-host svg'),
    'Missing SMT-DASHBOARD-007 desktop proportional calibration rules'
  );
  assert.ok(!/\bzoom\s*:/i.test(css), 'CSS zoom: must NOT be used for desktop scaling');
  assert.ok(css.includes('@media (max-width: 768px)') && css.includes('order: 5;'), 'Mobile layout order:5 must be defined for analytics cards');
  assert.ok(!/\bKsg\b/.test(js) && !/\bKsg\b/.test(css), 'Forbidden abbreviation Ksg found');
  assert.ok(!js.includes('google.script.run'), 'google.script.run forbidden in dashboard-home.js');

  // Compile all inline scripts + dashboard-home.js
  new vm.Script(js, { filename: 'dashboard-home.js' });
  const scriptRe = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  let idx = 0;
  while ((m = scriptRe.exec(html)) !== null) {
    if (!m[1].trim()) continue;
    new vm.Script(m[1], { filename: `dashboard-inline-${++idx}.js` });
  }
  console.log(`1. PASS: Static CSS/HTML/JS contracts & ${idx} inline script compilations verified.`);

  // 2. Dynamic VM DOM hydration check for dashboard-home.js
  {
    const els = {};
    const makeEl = (id) => {
      const el = {
        id,
        textContent: '',
        innerHTML: '',
        className: '',
        style: {},
        dataset: {},
        classList: { toggle: () => {} },
        addEventListener: () => {},
        querySelector: (sel) => (sel === '.dash-v3-qa-label' ? makeEl(`${id}_lbl`) : makeEl(`${id}_ico`))
      };
      els[id] = el;
      return el;
    };
    [
      'dashHeroAcademicYear', 'dashHeroSubtitle', 'dashHeroStudents', 'dashHeroTeachers', 'dashHeroClasses', 'dashHeroResponderBtn',
      'dashV3TodayModeBadge', 'dashV3HadirCount', 'dashV3IzinCount', 'dashV3SakitCount', 'dashV3AlpaCount',
      'dashV3DonutSvgHost', 'dashV3DonutPct', 'dashV3DonutLbl',
      'dashV3StudentCovText', 'dashV3StudentCovFill', 'dashV3TeacherStatText', 'dashV3TeacherProgressFill',
      'dashV3CalMonthEyebrow', 'dashV3CalHebBig', 'dashV3CalHolidayPill', 'dashV3CalAgendaCountPill',
      'dashV3CalRatioText', 'dashV3CalRatioFill',
      'dashV3CalActiveLabel', 'dashV3CalActiveTitle', 'dashV3CalActiveDate', 'dashV3CalActiveBadge',
      'dashV3TrendChartHost', 'dashV3ClassBarsHost', 'dashV3ShortcutSixth',
      'dashV3LiveKbmBadge', 'dashV3LiveKbmSub', 'dashV3LiveKbmList',
      'dashV3GradesPeriodLabel', 'dashV3GradesOverallBadge', 'dashV3GradesSummaryStrip', 'dashV3GradesProgressList',
      'dashV3ActivityFeedList'
    ].forEach(makeEl);

    const sandbox = {
      document: {
        getElementById: (id) => els[id] || null,
        querySelectorAll: () => []
      },
      Intl,
      Date,
      Math,
      Number,
      String,
      Array
    };
    sandbox.window = sandbox;
    vm.runInNewContext(js, sandbox);
    assert.strictEqual(typeof sandbox.__simataRenderDashboardHome, 'function');

    sandbox.__simataRenderDashboardHome({
      date: '2026-12-17',
      academic_year: { academic_year_id: '2026/2027' },
      user: { role: 'ADMIN', name: 'Imam' },
      counts: { students: 47, teachers: 19, classes: 3 },
      analytics: {
        today_summary: { hadir: 45, izin: 1, sakit: 1, alpa: 0, attendance_pct: 96, teachers_present: 16, total_teachers: 19 },
        class_breakdown: [{ class_id: 'C1', class_name: 'Kelas 10', total_students: 19, attendance_pct: 98 }],
        trend_7d: [
          { date: '2026-12-16', day_short: 'Rab', date_short: '16 Des', student_pct: 94, student_hadir: 44, student_total: 47, teacher_pct: 84, teacher_present: 16, teacher_total: 19 },
          { date: '2026-12-17', day_short: 'Kam', date_short: '17 Des', student_pct: 96, student_hadir: 45, student_total: 47, teacher_pct: 89, teacher_present: 17, teacher_total: 19 }
        ],
        calendar: {
          attendance_mode: 'DAILY_ONCE',
          month_effective_days: 15,
          month_holiday_days: 16,
          month_event_count: 3,
          active_event: { title: 'Ngaji Kitab Bersama', start_date: '2026-12-14', end_date: '2026-12-23', category_label: 'Pondok', is_today: true }
        },
        live_kbm: {
          status_type: 'LIVE',
          badge_text: 'Jam ke-3 • 08:20–09:00',
          subtitle: 'Kamis',
          rows: [{ class_name: 'Kelas 10', subject_name: 'Fiqih', teacher_name: 'Ust. Ahmad', status: 'RECORDED', status_label: 'Sedang Mengajar ✓' }]
        },
        grades_progress: {
          assessment_label: 'ASAS Ganjil',
          overall_pct: 79,
          subjects_total: 14,
          filled_total: 11,
          classes: [{ class_name: 'Kelas 10', filled_subjects: 11, total_subjects: 14, pct: 79 }]
        },
        recent_activities: [
          { time_label: '09:42', message: 'Ust. Ahmad mengisi presensi Kelas 10 (Jam ke-1)', category: 'Presensi Guru', tone: 'emerald' }
        ]
      }
    });

    assert.strictEqual(els.dashHeroStudents.textContent, '47');
    assert.strictEqual(els.dashV3DonutPct.textContent, '96%');
    assert.strictEqual(els.dashV3StudentCovText.textContent, '47 / 47 Siswa (100%)');
    assert.strictEqual(els.dashV3StudentCovFill.style.width, '100%');
    assert.strictEqual(els.dashV3CalRatioText.textContent, '15 / 31 hari (48%)');
    assert.strictEqual(els.dashV3CalRatioFill.style.width, '48%');
    assert.ok(els.dashV3TrendChartHost.innerHTML.includes('<svg'), 'Must render SVG trend chart');
    assert.ok(els.dashV3ClassBarsHost.innerHTML.includes('Kelas 10'), 'Must render class progress cards');
    assert.strictEqual(els.dashV3CalHolidayPill.textContent, '16 Libur');
    assert.strictEqual(els.dashV3CalAgendaCountPill.textContent, '3 Agenda');
    assert.strictEqual(els.dashV3CalActiveDate.textContent, '14 – 23 Des');
    assert.ok(els.dashV3GradesSummaryStrip.innerHTML.includes('11 / 14'), 'Must render grades summary strip');
    assert.ok(els.dashV3LiveKbmList.innerHTML.includes('Sedang Mengajar'), 'Must render live KBM row');
    assert.strictEqual(els.dashV3GradesOverallBadge.textContent, '79% Selesai');
    assert.ok(els.dashV3ActivityFeedList.innerHTML.includes('Ust. Ahmad'), 'Must render activity feed row');
    assert.strictEqual(els.dashV3ShortcutSixth.dataset.dashboardShortcut, 'menu-finance');

    // Guru role switches 6th shortcut to Prestasi Siswa
    sandbox.__simataRenderDashboardHome({
      date: '2026-12-17',
      academic_year: { academic_year_id: '2026/2027' },
      user: { role: 'GURU', name: 'Ustadz' },
      counts: { students: 47, teachers: 19, classes: 3 },
      analytics: { today_summary: {}, class_breakdown: [], trend_7d: [], calendar: {} }
    });
    assert.strictEqual(els.dashV3ShortcutSixth.dataset.dashboardShortcut, 'menu-achievements');
    console.log('2. PASS: Dynamic VM DOM hydration, SVG chart/donut rendering & Guru/Admin RBAC shortcut verified.');
  }

  // 3. Backend /api/v1/dashboard endpoint test
  await testDbEngine.reset();
  setMockQueryHandler((sql, params) => testDbEngine.handleQuery(sql, params));
  setMockTransactionHandler((cb) => testDbEngine.handleTransaction(cb));
  const adminHash = await hashPassword('pass1234');
  testDbEngine.users.push({
    user_id: 901,
    username: 'admin_dash_test',
    password_hash: adminHash,
    full_name: 'Admin Dash Test',
    role: 'ADMIN',
    status: 'Active'
  });
  const loginRes = await authService.login({ username: 'admin_dash_test', password: 'pass1234' });
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const res = await getJson(server, '/api/v1/dashboard?date=2026-12-18', {
      Authorization: `Bearer ${loginRes.token}`
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body && res.body.data, 'Must return data');
    assert.ok(res.body.data.analytics, 'Must include analytics object');
    assert.ok(res.body.data.analytics.today_summary, 'Must include today_summary');
    assert.ok(Array.isArray(res.body.data.analytics.class_breakdown), 'Must include class_breakdown array');
    assert.ok(Array.isArray(res.body.data.analytics.trend_7d), 'Must include trend_7d array');
    assert.ok(res.body.data.analytics.calendar, 'Must include calendar summary object');
    assert.ok(res.body.data.analytics.live_kbm, 'Must include live_kbm object');
    assert.ok(res.body.data.analytics.grades_progress, 'Must include grades_progress object');
    assert.ok(Array.isArray(res.body.data.analytics.recent_activities), 'Must include recent_activities array');
    console.log('3. PASS: Backend GET /api/v1/dashboard analytics contract verified cleanly.');
  } finally {
    await new Promise((r) => server.close(r));
  }

  console.log('\nALL SMT-DASHBOARD-001 TESTS PASSED.\n');
})();
