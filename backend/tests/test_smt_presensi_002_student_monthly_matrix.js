/**
 * Automated Verification Suite — SMT-PRESENSI-002
 * Rekapitulasi Presensi Bulanan Siswa Per Kelas (Matriks Buku Absensi Siswa)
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
  console.log('SMT-PRESENSI-002: BUKU ABSENSI SISWA BULANAN PER KELAS (MATRIKS)');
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

  // 2. Verify Buku Absensi Siswa matrix structure, Excel export & A4 Landscape print
  assert.ok(html.includes('function resolveStudentDailyMatrixStatus('), 'Missing resolveStudentDailyMatrixStatus helper');
  assert.ok(html.includes('window.exportStudentMonthlyClassExcel = function()'), 'Missing exportStudentMonthlyClassExcel');
  assert.ok(html.includes("title: 'BUKU ABSENSI SISWA'"), 'Print title must be BUKU ABSENSI SISWA');
  assert.ok(html.includes("orientation: 'landscape'"), 'SISWA_BULANAN_KELAS print must use landscape orientation');
  assert.ok(html.includes("const containerMaxW = orient === 'landscape' ? '281mm' : '190mm'"), 'buildStandardReportPrintHtml must support 281mm landscape width');
  assert.ok(html.includes('<th rowspan="2"') && html.includes('>TANGGAL</th>') && html.includes('>Jumlah</th>'), 'Matrix header must have 2-row merged NO./NAMA/TANGGAL/Jumlah');

  // 3. Unit-test resolveStudentDailyMatrixStatus directly from dashboard.html
  const fnMatch = html.match(/function resolveStudentDailyMatrixStatus\(periodRecords\) \{[\s\S]*?\n\}/);
  assert.ok(fnMatch, 'Could not extract resolveStudentDailyMatrixStatus');
  const ctx = {};
  vm.runInNewContext(fnMatch[0] + '\nthis.fn = resolveStudentDailyMatrixStatus;', ctx);
  assert.strictEqual(ctx.fn([]), '', 'Empty records -> empty');
  assert.strictEqual(ctx.fn([{ status: 'Hadir' }, { status: 'Alpa' }]), 'H', 'Any Hadir -> H');
  assert.strictEqual(ctx.fn([{ status: 'Sakit' }, { status: 'Izin' }]), 'S', 'Sakit tie Izin -> S');
  assert.strictEqual(ctx.fn([{ status: 'Izin' }, { status: 'Izin' }, { status: 'Sakit' }]), 'I', 'Majority Izin -> I');
  assert.strictEqual(ctx.fn([{ status: 'Alpa' }, { status: 'Alpa' }]), 'A', 'Alpa only -> A');
  console.log('1. PASS: Inline scripts, 2-row Buku Absensi matrix, Excel export, Landscape print, & daily status resolver verified.');

  // 4. Verify backend GET /api/v1/attendance/students?class_id=... returns multi-date monthly records
  await testDbEngine.reset();
  setMockQueryHandler((t, p) => testDbEngine.handleQuery(t, p));
  setMockTransactionHandler((cb) => testDbEngine.handleTransaction(cb));

  testDbEngine.students.push(
    { student_id: 'STD-K10001', class_id: 'CLS-2627-10', name: 'Adam Maulana', nis: '1001', status: 'Active' },
    { student_id: 'STD-K10002', class_id: 'CLS-2627-10', name: 'Ahmad Abdul Latif', nis: '1002', status: 'Active' }
  );
  testDbEngine.student_attendance.push(
    {
      attendance_id: 'ATT-STD-1',
      student_id: 'STD-K10001',
      class_id: 'CLS-2627-10',
      academic_year_id: '2026/2027',
      attendance_date: '2026-12-01',
      period: 1,
      status: 'Hadir',
      method: 'Manual',
      recorded_at: '2026-12-01T07:05:00.000Z'
    },
    {
      attendance_id: 'ATT-STD-2',
      student_id: 'STD-K10002',
      class_id: 'CLS-2627-10',
      academic_year_id: '2026/2027',
      attendance_date: '2026-12-02',
      period: 1,
      status: 'Sakit',
      method: 'Manual',
      recorded_at: '2026-12-02T07:05:00.000Z'
    }
  );

  const adminLogin = await authService.login({ username: 'Admin1', password: '12345' });
  const adminAuth = { Authorization: `Bearer ${adminLogin.token}` };

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const res = await reqJson(server, 'GET', '/api/v1/attendance/students?class_id=CLS-2627-10', null, adminAuth);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.length, 2, 'Class-filtered student attendance must return all dates for monthly matrix');
    console.log('2. PASS: Backend GET /api/v1/attendance/students?class_id=CLS-2627-10 verified.');
    console.log('=== ALL SMT-PRESENSI-002 TESTS PASSED ===\n');
    process.exitCode = 0;
  } catch (err) {
    console.error('TEST FAILED:', err);
    process.exitCode = 1;
  } finally {
    server.close();
  }
})();
