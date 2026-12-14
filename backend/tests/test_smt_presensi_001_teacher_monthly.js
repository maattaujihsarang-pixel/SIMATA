/**
 * Automated Verification Suite — SMT-PRESENSI-001
 * Rekap & Cetak Presensi Guru Bulanan (Semua Guru & Per Kelas)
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

function reqJson(server, method, urlPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const raw = body ? JSON.stringify(body) : null;
    const h = { ...headers };
    if (raw) {
      h['Content-Type'] = 'application/json';
      h['Content-Length'] = Buffer.byteLength(raw);
    }
    const req = http.request({
      hostname: '127.0.0.1',
      port: server.address().port,
      path: urlPath,
      method,
      headers: h
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(text); } catch (_) {}
        resolve({ status: res.statusCode, body: json, text });
      });
    });
    req.on('error', reject);
    if (raw) req.write(raw);
    req.end();
  });
}

(async () => {
  console.log('\n=====================================================================');
  console.log('SMT-PRESENSI-001: REKAP PRESENSI GURU BULANAN (SEMUA & PER KELAS)');
  console.log('=====================================================================');

  const rootDir = path.resolve(__dirname, '../..');
  const html = fs.readFileSync(path.join(rootDir, 'public/dashboard.html'), 'utf8');

  // 1. Validate all inline scripts in dashboard.html compile cleanly
  let m;
  let inlineCount = 0;
  const re = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = re.exec(html)) !== null) {
    inlineCount++;
    new vm.Script(m[1], { filename: `dashboard-inline-${inlineCount}.js` });
  }
  assert.ok(inlineCount >= 1, 'dashboard.html must have inline scripts');

  // 2. Verify setReportingCategory('GURU') enables Bulanan and keeps period choices unlocked
  const guruFnMatch = html.match(/function setReportingCategory\(category\)[\s\S]*?\n\}/);
  assert.ok(guruFnMatch, 'setReportingCategory must exist');
  const guruBranchMatch = guruFnMatch[0].match(/\} else if \(category === 'GURU'\) \{[\s\S]*?\} else if \(category === 'GABUNGAN'\) \{/);
  assert.ok(guruBranchMatch, 'GURU branch in setReportingCategory must exist');
  assert.ok(!guruBranchMatch[0].includes('b.disabled = true'), 'Bulanan button must NOT be disabled in GURU category');
  assert.ok(guruBranchMatch[0].includes('b.disabled = false'), 'Period buttons must be enabled in GURU category');

  // 3. Verify applyReportingFilter, monthly loaders, renderer & print support exist
  assert.ok(html.includes('loadReportTeacherMonthlyAll(monthVal, yearVal)'), 'applyReportingFilter must route GURU + BULANAN + SEMUA_GURU');
  assert.ok(html.includes('loadReportTeacherMonthlyPerClass(monthVal, yearVal, classVal)'), 'applyReportingFilter must route GURU + BULANAN + PER_KELAS');
  assert.ok(html.includes('function buildTeacherMonthlySummaryRows('), 'buildTeacherMonthlySummaryRows helper must exist');
  assert.ok(html.includes('function renderPreviewTeacherMonthly('), 'renderPreviewTeacherMonthly renderer must exist');
  assert.ok(html.includes("data.mode === 'GURU_BULANAN_SEMUA' || data.mode === 'GURU_BULANAN_KELAS'"), 'Print handler must support both GURU_BULANAN modes');
  console.log('1. PASS: Frontend inline scripts, enabled Bulanan toggle, loaders, preview & print branches verified.');

  // 4. Verify backend GET /api/v1/attendance/teachers returns multi-date monthly records
  await testDbEngine.reset();
  setMockQueryHandler((t, p) => testDbEngine.handleQuery(t, p));
  setMockTransactionHandler((cb) => testDbEngine.handleTransaction(cb));

  testDbEngine.teacher_attendance.push(
    {
      attendance_id: 'ATT-TCH-20261201-P1',
      teacher_id: 'TCH-001',
      class_id: 'CLS-2627-10',
      academic_year_id: '2026/2027',
      attendance_date: '2026-12-01',
      period: 1,
      subject: 'Fiqih',
      materi: 'Thaharah',
      status: 'Hadir',
      method: 'Camera',
      recorded_at: '2026-12-01T07:10:00.000Z',
      note: ''
    },
    {
      attendance_id: 'ATT-TCH-20261202-P2',
      teacher_id: 'TCH-001',
      class_id: 'CLS-2627-10',
      academic_year_id: '2026/2027',
      attendance_date: '2026-12-02',
      period: 2,
      subject: 'Fiqih',
      materi: 'Wudhu',
      status: 'TugasLuar',
      method: 'Admin',
      recorded_at: '2026-12-02T08:00:00.000Z',
      note: 'Rapat MGMP'
    },
    {
      attendance_id: 'ATT-TCH-20261125-P1',
      teacher_id: 'TCH-001',
      class_id: 'CLS-2627-11',
      academic_year_id: '2026/2027',
      attendance_date: '2026-11-25',
      period: 1,
      subject: 'Fiqih',
      materi: 'Bulan Lalu',
      status: 'Alpa',
      method: 'SystemAutoAlpa',
      recorded_at: '2026-11-25T23:30:00.000Z',
      note: ''
    }
  );

  const adminLogin = await authService.login({ username: 'Admin1', password: '12345' });
  const adminAuth = { Authorization: `Bearer ${adminLogin.token}` };

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const allRes = await reqJson(server, 'GET', '/api/v1/attendance/teachers', null, adminAuth);
    assert.strictEqual(allRes.status, 200);
    assert.strictEqual(allRes.body.data.length, 3, 'Unfiltered teacher attendance endpoint must return all dates for monthly filtering');

    const clsRes = await reqJson(server, 'GET', '/api/v1/attendance/teachers?class_id=CLS-2627-10', null, adminAuth);
    assert.strictEqual(clsRes.status, 200);
    assert.strictEqual(clsRes.body.data.length, 2, 'Class-filtered teacher attendance must return matching records across dates');
    console.log('2. PASS: Backend GET /api/v1/attendance/teachers unfiltered & class-filtered endpoints verified.');
    console.log('=== ALL SMT-PRESENSI-001 TESTS PASSED ===\n');
    process.exitCode = 0;
  } catch (err) {
    console.error('TEST FAILED:', err);
    process.exitCode = 1;
  } finally {
    server.close();
  }
})();
