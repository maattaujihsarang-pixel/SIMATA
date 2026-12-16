const fs = require('fs');
const path = require('path');
const assert = require('assert');
const http = require('http');
const app = require('../src/app');
const authService = require('../src/services/auth.service');
const certStorage = require('../src/storage/achievement-certificate-storage.provider');
const testDbEngine = require('./test_db_engine');
const { setMockQueryHandler, setMockTransactionHandler } = require('../src/config/database');
const { hashPassword } = require('../src/utils/password.util');

function reqJson(server, method, reqPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const raw = body ? JSON.stringify(body) : null;
    const h = { ...headers };
    if (raw) {
      h['Content-Type'] = 'application/json';
      h['Content-Length'] = Buffer.byteLength(raw);
    }
    const req = http.request(
      { hostname: '127.0.0.1', port: server.address().port, path: reqPath, method, headers: h },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try { json = JSON.parse(text); } catch (_) {}
          resolve({ status: res.statusCode, body: json, text });
        });
      }
    );
    req.on('error', reject);
    if (raw) req.write(raw);
    req.end();
  });
}

async function runAchievementsTests() {
  console.log('\n=====================================================================');
  console.log('SMT-PRESTASI-001: MENU PRESTASI SISWA & INTEGRASI LINTAS MENU');
  console.log('=====================================================================');

  const rootDir = path.resolve(__dirname, '../..');
  const migrationSql = fs.readFileSync(path.join(rootDir, 'backend/migrations/015_student_achievements.sql'), 'utf8');
  const html = fs.readFileSync(path.join(rootDir, 'public/dashboard.html'), 'utf8');
  const achCss = fs.readFileSync(path.join(rootDir, 'public/css/achievements.css'), 'utf8');
  const achJs = fs.readFileSync(path.join(rootDir, 'public/js/achievements-module.js'), 'utf8');
  const gradesJs = fs.readFileSync(path.join(rootDir, 'public/js/grades-module.js'), 'utf8');
  const styleCss = fs.readFileSync(path.join(rootDir, 'public/css/style.css'), 'utf8');
  const clientJs = fs.readFileSync(path.join(rootDir, 'public/js/simata-client.js'), 'utf8');

  // 1. Static assertions: No Points, No Verification status, No Ksg, Mobile Print Hiding, Cross-menu wiring
  const sqlNoComments = migrationSql.replace(/--.*$/gm, '');
  const jsNoComments = achJs.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(migrationSql.includes('CREATE TABLE IF NOT EXISTS student_achievements'), 'Missing migration 015 table');
  assert.ok(!/\bpoints\b|\bpoin\b|verification_status/i.test(sqlNoComments), 'Schema must not include points or verification_status');
  assert.ok(html.includes('id="menu-achievements"') && html.includes('id="achievementsContent"'), 'Missing sidebar menu or main section');
  assert.ok(html.includes('id="sheetMenuAchievements"') && html.includes('id="dashAchievementsCard"'), 'Missing mobile sheet item or dashboard highlight card');
  assert.ok(html.includes('id="studentModalAchievementsSection"') && (html.match(/id="studentModalAchievementsSection"/g) || []).length === 1, 'studentModalAchievementsSection must appear exactly once');
  assert.ok(html.includes('/css/achievements.css?v=smt022') && html.includes('/js/achievements-module.js?v=smt022'), 'Missing smt022 achievements asset tags');
  assert.ok(html.includes('id="achFormFileBox"') && html.includes('class="ach-file-pick-btn"') && html.includes('class="ach-file-native"'), 'Missing clean SIMATA certificate upload card markup');
  assert.ok(achCss.includes('#dashboardContent > #dashAchievementsCard') && achCss.includes('order: 6'), 'Missing mobile flex order: 6 on #dashAchievementsCard');
  assert.ok(html.includes('data-ach-tab="coaches"') && html.includes('id="achDesktopCoachPanel"') && html.includes('id="achListPagination"'), 'Missing Variasi 1 full-width table pagination or Guru Pembimbing tab');
  assert.ok(html.includes('id="achFormModal" class="student-modal-backdrop"'), 'Prestasi form modal must use SIMATA Edit Siswa modal classes');
  assert.ok(!html.includes('Integrasi Aktif SIMATA'), 'Decorative Integrasi Aktif SIMATA box must be removed');
  assert.ok(!html.includes('data-dashboard-shortcut="menu-achievements"'), 'Dashboard Akses Cepat Prestasi shortcut must be removed');
  assert.ok(!html.includes('<span>Rekap Prestasi</span>'), 'Laporan Akademik Rekap Prestasi shortcut button must be removed');
  assert.ok(!/\bKsg\b/.test(achJs) && !/\bPoin\b/i.test(jsNoComments), 'achievements-module.js must not contain Ksg or Poin');
  assert.ok(!/\bVerifikasi\b|\bMenunggu\b/i.test(jsNoComments), 'achievements-module.js must not contain approval/verification labels');
  assert.ok(achCss.includes('@media (max-width: 768px)') && achCss.includes('#achPrintRekapBtn'), 'Missing mobile print hiding in achievements.css');
  assert.ok(styleCss.includes('#achPrintRekapBtn') && styleCss.includes('.ach-btn-print-cert'), 'Missing mobile print hiding in style.css');
  assert.ok(gradesJs.includes('buildKhsAchievementsCardHtml') && gradesJs.includes('buildMobileKhsAchievementsHtml') && gradesJs.includes('Catatan Prestasi Siswa'), 'Missing Prestasi integration in Rapor desktop/mobile/print');
  assert.ok(clientJs.includes('getAchievementsOverview') && clientJs.includes('createAchievement') && clientJs.includes('fetchAchievementCertificateBlob'), 'Missing Prestasi client methods');
  const activeGasInHtml = html.split('\n').filter((l) => l.includes('google.script.run') && !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/*')).length;
  assert.strictEqual(activeGasInHtml, 0, 'Active google.script.run in dashboard.html must be 0');
  assert.ok(!achJs.includes('google.script.run'), 'google.script.run must remain 0 in achievements-module.js');
  console.log('1. PASS: Static schema, cross-menu wiring, zero-points/zero-approval, & mobile print-hide checks cleared.');

  // 2. Storage magic-byte validation tests
  const jpgMeta = certStorage.detectMimeAndValidate(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]));
  assert.strictEqual(jpgMeta.mimeType, 'image/jpeg');
  const pngMeta = certStorage.detectMimeAndValidate(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  assert.strictEqual(pngMeta.mimeType, 'image/png');
  const pdfMeta = certStorage.detectMimeAndValidate(Buffer.from('%PDF-1.7\n'));
  assert.strictEqual(pdfMeta.mimeType, 'application/pdf');
  assert.throws(() => certStorage.detectMimeAndValidate(Buffer.from('<html>not a cert</html>')), /Format sertifikat tidak didukung/);
  assert.throws(() => certStorage.detectMimeAndValidate(Buffer.alloc(5 * 1024 * 1024 + 10, 0xff)), /melebihi batas maksimal 5 MB/);
  console.log('2. PASS: Certificate storage magic-byte & size validation checks cleared.');

  // 3. Runtime Express API integration tests
  await testDbEngine.reset();
  const achievementsStore = [];

  const parentHash = await hashPassword('Parent123');
  testDbEngine.users.push({
    user_id: 10,
    username: 'wali_faiz',
    password_hash: parentHash,
    full_name: 'Wali Ahmad Faiz',
    role: 'ORANG_TUA',
    status: 'Active',
    teacher_id: null,
    must_change_password: false
  });
  testDbEngine.parent_student_mappings.push({
    mapping_id: 1,
    parent_user_id: 10,
    student_id: 'STD-K10001',
    relationship_type: 'AYAH',
    created_at: new Date().toISOString()
  });

  setMockQueryHandler(async (text, params = []) => {
    const sql = String(text).replace(/\s+/g, ' ').trim();

    if (/^CREATE TABLE IF NOT EXISTS student_achievements/i.test(sql)) {
      return { rows: [], rowCount: 0 };
    }

    if (/^INSERT INTO student_achievements/i.test(sql)) {
      const row = {
        achievement_id: params[0],
        academic_year_id: params[1],
        student_id: params[2],
        class_id: params[3],
        title: params[4],
        category: params[5],
        level: params[6],
        rank_label: params[7],
        organizer: params[8],
        achievement_date: params[9],
        coach_teacher_id: params[10],
        description: params[11],
        certificate_file_name: params[12],
        certificate_original_name: params[13],
        certificate_mime_type: params[14],
        certificate_file_size: params[15],
        recorded_by_user_id: params[16],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      achievementsStore.push(row);
      return { rows: [row], rowCount: 1 };
    }

    if (/^UPDATE student_achievements SET/i.test(sql)) {
      const idx = achievementsStore.findIndex((r) => r.achievement_id === params[0]);
      if (idx === -1) return { rows: [], rowCount: 0 };
      const cur = achievementsStore[idx];
      achievementsStore[idx] = {
        ...cur,
        academic_year_id: params[1],
        student_id: params[2],
        class_id: params[3],
        title: params[4],
        category: params[5],
        level: params[6],
        rank_label: params[7],
        organizer: params[8],
        achievement_date: params[9],
        coach_teacher_id: params[10],
        description: params[11],
        certificate_file_name: params[12],
        certificate_original_name: params[13],
        certificate_mime_type: params[14],
        certificate_file_size: params[15],
        recorded_by_user_id: params[16] || cur.recorded_by_user_id,
        updated_at: new Date().toISOString()
      };
      return { rows: [achievementsStore[idx]], rowCount: 1 };
    }

    if (/^DELETE FROM student_achievements/i.test(sql)) {
      const idx = achievementsStore.findIndex((r) => r.achievement_id === params[0]);
      if (idx === -1) return { rows: [], rowCount: 0 };
      const [removed] = achievementsStore.splice(idx, 1);
      return { rows: [removed], rowCount: 1 };
    }

    if (/FROM student_achievements sa/i.test(sql)) {
      let rows = achievementsStore.slice();
      if (/WHERE sa\.achievement_id = \$1/i.test(sql)) {
        rows = rows.filter((r) => r.achievement_id === params[0]);
      } else if (/WHERE sa\.student_id = \$1 AND sa\.academic_year_id = \$2/i.test(sql)) {
        rows = rows.filter((r) => r.student_id === params[0] && r.academic_year_id === params[1]);
      } else if (/WHERE sa\.student_id = \$1/i.test(sql)) {
        rows = rows.filter((r) => r.student_id === params[0]);
      } else if (/WHERE 1 = 0/i.test(sql)) {
        rows = [];
      } else {
        if (/sa\.academic_year_id = \$1/i.test(sql)) {
          rows = rows.filter((r) => r.academic_year_id === params[0]);
        }
        if (/sa\.student_id = ANY/i.test(sql)) {
          const allowedArr = Array.isArray(params[params.length - 1]) ? params[params.length - 1] : [];
          rows = rows.filter((r) => allowedArr.includes(r.student_id));
        }
      }
      const enriched = rows.map((r) => {
        const stu = testDbEngine.students.find((s) => s.student_id === r.student_id) || {};
        const cls = testDbEngine.classes.find((c) => c.class_id === (r.class_id || stu.class_id)) || {};
        const tch = testDbEngine.teachers.find((t) => t.teacher_id === r.coach_teacher_id) || {};
        const usr = testDbEngine.users.find((u) => u.user_id === r.recorded_by_user_id) || {};
        return {
          ...r,
          student_name: stu.name || '-',
          student_nis: stu.nis || '',
          student_class_id: stu.class_id || null,
          class_name: cls.class_name || '-',
          coach_teacher_name: tch.name || '',
          recorded_by_name: usr.full_name || ''
        };
      });
      return { rows: enriched, rowCount: enriched.length };
    }

    if (/^SELECT \* FROM student_achievements WHERE achievement_id = \$1/i.test(sql)) {
      const row = achievementsStore.find((r) => r.achievement_id === params[0]);
      return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
    }

    if (/^SELECT student_id, class_id, name FROM students WHERE student_id = \$1/i.test(sql) ||
        /^SELECT student_id, class_id FROM students WHERE student_id = \$1/i.test(sql)) {
      const st = testDbEngine.students.find((s) => s.student_id === params[0]);
      return { rows: st ? [st] : [], rowCount: st ? 1 : 0 };
    }

    if (/^SELECT s\.student_id, s\.name, s\.nis, s\.class_id, c\.class_name FROM students s/i.test(sql)) {
      let list = testDbEngine.students.map((s) => {
        const cls = testDbEngine.classes.find((c) => c.class_id === s.class_id) || {};
        return { ...s, class_name: cls.class_name || '-' };
      });
      if (/WHERE s\.student_id = \$1/i.test(sql)) {
        list = list.filter((s) => s.student_id === params[0]);
      } else if (/s\.student_id = ANY/i.test(sql) && Array.isArray(params[0])) {
        list = list.filter((s) => params[0].includes(s.student_id));
      }
      return { rows: list, rowCount: list.length };
    }

    if (/^SELECT class_id, class_name, level FROM classes/i.test(sql)) {
      return { rows: testDbEngine.classes.filter((c) => c.status === 'Active'), rowCount: testDbEngine.classes.length };
    }

    if (/^SELECT teacher_id, name, position, subject FROM teachers/i.test(sql)) {
      return { rows: testDbEngine.teachers.filter((t) => t.status === 'Active'), rowCount: testDbEngine.teachers.length };
    }

    if (/^SELECT teacher_id FROM teachers WHERE teacher_id = \$1/i.test(sql)) {
      const t = testDbEngine.teachers.find((x) => x.teacher_id === params[0]);
      return { rows: t ? [t] : [], rowCount: t ? 1 : 0 };
    }

    if (/^SELECT academic_year_id, name, is_active FROM academic_years/i.test(sql)) {
      return { rows: testDbEngine.academic_years, rowCount: testDbEngine.academic_years.length };
    }

    return testDbEngine.handleQuery(text, params);
  });
  setMockTransactionHandler((cb) => testDbEngine.handleTransaction(cb));

  const adminLogin = await authService.login({ username: 'Admin1', password: '12345' });
  const guruLogin = await authService.login({ username: 'Guru_001', password: 'Guru001' });
  const parentLogin = await authService.login({ username: 'wali_faiz', password: 'Parent123' });

  const adminAuth = { Authorization: `Bearer ${adminLogin.token}` };
  const guruAuth = { Authorization: `Bearer ${guruLogin.token}` };
  const parentAuth = { Authorization: `Bearer ${parentLogin.token}` };

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));

  try {
    // A. Admin creates Kabupaten achievement for STD-K10001
    const c1 = await reqJson(server, 'POST', '/api/v1/achievements', {
      student_id: 'STD-K10001',
      title: 'Juara 1 KSM Fiqih',
      category: 'KEAGAMAAN',
      level: 'KABUPATEN',
      rank_label: 'Juara 1',
      organizer: 'Kemenag Rembang',
      achievement_date: '2026-10-15',
      coach_teacher_id: 'TCH-0001'
    }, adminAuth);
    assert.strictEqual(c1.status, 201, `Admin create failed: ${c1.text}`);
    assert.strictEqual(c1.body.data.points, undefined, 'API response must NOT expose points');
    assert.strictEqual(c1.body.data.verification_status, undefined, 'API response must NOT expose verification_status');

    // B. Guru creates Provinsi achievement for STD-K10002 (immediately valid, no approval)
    const c2 = await reqJson(server, 'POST', '/api/v1/achievements', {
      student_id: 'STD-K10002',
      title: 'Juara 2 Pidato Bahasa Arab',
      category: 'BAHASA_SENI',
      level: 'PROVINSI',
      rank_label: 'Juara 2',
      organizer: 'Kanwil Kemenag Jateng',
      achievement_date: '2026-11-02',
      coach_teacher_id: 'TCH-0002'
    }, guruAuth);
    assert.strictEqual(c2.status, 201, `Guru create failed: ${c2.text}`);

    // C. ORANG_TUA forbidden from creating achievements
    const cForbidden = await reqJson(server, 'POST', '/api/v1/achievements', {
      student_id: 'STD-K10001',
      title: 'Test Unauthorized',
      category: 'AKADEMIK',
      level: 'MADRASAH',
      achievement_date: '2026-11-05'
    }, parentAuth);
    assert.strictEqual(cForbidden.status, 403, 'ORANG_TUA must receive 403 on POST /achievements');

    // D. Overview leaderboard ranks Provinsi (#1 STD-K10002) ahead of Kabupaten (#2 STD-K10001) without points
    const ovRes = await reqJson(server, 'GET', '/api/v1/achievements/overview', null, adminAuth);
    assert.strictEqual(ovRes.status, 200);
    assert.strictEqual(ovRes.body.data.items.length, 2);
    assert.strictEqual(ovRes.body.data.leaderboard[0].student_id, 'STD-K10002');
    assert.strictEqual(ovRes.body.data.leaderboard[0].highest_level, 'PROVINSI');
    assert.strictEqual(ovRes.body.data.leaderboard[0].points, undefined);
    assert.strictEqual(ovRes.body.data.coach_leaderboard.length, 2);

    // E. ORANG_TUA overview strictly scoped to STD-K10001 only
    const pOvRes = await reqJson(server, 'GET', '/api/v1/achievements/overview', null, parentAuth);
    assert.strictEqual(pOvRes.status, 200);
    assert.strictEqual(pOvRes.body.data.items.length, 1);
    assert.strictEqual(pOvRes.body.data.items[0].student_id, 'STD-K10001');

    // F. ORANG_TUA blocked from viewing another student's achievements
    const pOther = await reqJson(server, 'GET', '/api/v1/achievements/student/STD-K10002', null, parentAuth);
    assert.strictEqual(pOther.status, 403);

    // G. Update & Delete by Guru/Admin
    const achId1 = c1.body.data.achievement_id;
    const u1 = await reqJson(server, 'PUT', `/api/v1/achievements/${achId1}`, {
      level: 'NASIONAL',
      title: 'Juara 1 KSM Fiqih Nasional'
    }, guruAuth);
    assert.strictEqual(u1.status, 200);
    assert.strictEqual(u1.body.data.level, 'NASIONAL');

    const d1 = await reqJson(server, 'DELETE', `/api/v1/achievements/${achId1}`, null, adminAuth);
    assert.strictEqual(d1.status, 200);

    const ovAfter = await reqJson(server, 'GET', '/api/v1/achievements/overview', null, adminAuth);
    assert.strictEqual(ovAfter.body.data.items.length, 1);

    console.log('3. PASS: Express REST CRUD, direct Guru/Admin entry, leaderboard ranking, & ORANG_TUA scoping verified.');
    console.log('\nALL SMT-PRESTASI-001 TESTS PASSED SUCCESSFULLY!\n');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

runAchievementsTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
