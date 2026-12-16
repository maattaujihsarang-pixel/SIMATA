/**
 * Automated Verification Suite — SMT-NILAI-009
 * Skema Keamanan & Riwayat Audit Perubahan Nilai Siswa (Skema A, B, C)
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const http = require('http');
const app = require('../src/app');
const authService = require('../src/services/auth.service');
const testDbEngine = require('./test_db_engine');
const { setMockQueryHandler, setMockTransactionHandler } = require('../src/config/database');
const { hashPassword } = require('../src/utils/password.util');

function reqJson(server, method, urlPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const raw = body !== null && body !== undefined ? JSON.stringify(body) : null;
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
  console.log('SMT-NILAI-009: GRADE SECURITY, AUDIT LOG & TWO-WAY NOTIFICATIONS');
  console.log('=====================================================================');

  const rootDir = path.resolve(__dirname, '../..');
  const migSql = fs.readFileSync(path.join(rootDir, 'backend/migrations/016_grade_audit_logs.sql'), 'utf8');
  const dashHtml = fs.readFileSync(path.join(rootDir, 'public/dashboard.html'), 'utf8');
  const gradesCss = fs.readFileSync(path.join(rootDir, 'public/css/grades.css'), 'utf8');
  const gradesJs = fs.readFileSync(path.join(rootDir, 'public/js/grades-module.js'), 'utf8');
  const clientJs = fs.readFileSync(path.join(rootDir, 'public/js/simata-client.js'), 'utf8');

  // 1. Static assertions
  assert.ok(migSql.includes('CREATE TABLE IF NOT EXISTS grade_audit_logs'), 'Missing migration 016 table');
  assert.ok(/\/css\/grades\.css\?v=smt0\d+/.test(dashHtml), 'dashboard.html must reference versioned grades.css');
  assert.ok(/\/js\/grades-module\.js\?v=smt0\d+/.test(dashHtml), 'dashboard.html must reference versioned grades-module.js');
  assert.ok(/\/js\/simata-client\.js\?v=smt0\d+/.test(dashHtml), 'dashboard.html must reference versioned simata-client.js');
  assert.ok(dashHtml.includes('id="grdLegerPrintPaperModal"') && gradesJs.includes('330mm 215mm') && gradesCss.includes('is-f4-paper'), 'Missing F4 (330x215mm) paper size selection & Leger CSS');
  assert.ok(dashHtml.includes('id="grdEditReasonModal"'), 'dashboard.html must contain #grdEditReasonModal');
  assert.ok(dashHtml.includes('id="grdOpenAuditLogBtn"'), 'dashboard.html must contain #grdOpenAuditLogBtn emblem button');
  assert.ok(dashHtml.includes('id="grdMobOpenAuditItem"'), 'dashboard.html must contain #grdMobOpenAuditItem mobile menu item');
  assert.ok(dashHtml.includes('id="gradesAuditLogModal"'), 'dashboard.html must contain #gradesAuditLogModal');
  assert.ok(!dashHtml.includes('id="grdTabAudit"') && !dashHtml.includes('id="grdPanelAudit"'), 'grdTabAudit and grdPanelAudit must be removed from main tab bar');
  assert.ok(gradesCss.includes('#grdAuditPrintBtn') && gradesCss.includes('display: none !important'), 'grades.css must hide #grdAuditPrintBtn on mobile');
  assert.ok(gradesCss.includes('@container grd-input-grid (width < 640px)'), 'grades.css must preserve @container rule');
  assert.ok(clientJs.includes('getGradeAuditLogs'), 'simata-client.js must expose getGradeAuditLogs');
  assert.ok(!/\bKsg\b/.test(gradesJs) && !/\bKsg\b/.test(dashHtml), 'Zero Ksg abbreviations allowed');
  console.log('1. PASS: Migration 016 & Frontend static integrity verified (?v=smt016, emblem button, audit modal, mobile print hidden).');

  // Initialize mock DB engine
  await testDbEngine.reset();
  setMockQueryHandler((t, p) => testDbEngine.handleQuery(t, p));
  setMockTransactionHandler((cb) => testDbEngine.handleTransaction(cb));

  testDbEngine.students.push({
    student_id: 'STD-K10015',
    class_id: 'CLS-2627-10',
    name: 'Abdul Hamid Al Muthohhar',
    gender: 'L',
    nis: '131233170020260015',
    nisn: '3112968458',
    qr_code_id: 'SQR-K10015',
    status: 'Active'
  });

  const parentHash = await hashPassword('Parent123');
  testDbEngine.users.push({
    user_id: 10,
    username: 'wali_hamid',
    password_hash: parentHash,
    full_name: 'Wali Abdul Hamid',
    role: 'ORANG_TUA',
    status: 'Active',
    teacher_id: null,
    must_change_password: false
  });
  testDbEngine.parent_student_mappings.push({
    mapping_id: 1,
    parent_user_id: 10,
    student_id: 'STD-K10015',
    relationship_type: 'AYAH',
    created_at: new Date().toISOString()
  });

  const adminLogin = await authService.login({ username: 'Admin1', password: '12345' });
  const guruLogin = await authService.login({ username: 'Guru_001', password: 'Guru001' });
  const parentLogin = await authService.login({ username: 'wali_hamid', password: 'Parent123' });

  const adminAuth = { Authorization: `Bearer ${adminLogin.token}` };
  const guruAuth = { Authorization: `Bearer ${guruLogin.token}` };
  const parentAuth = { Authorization: `Bearer ${parentLogin.token}` };

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const testYear = '2026/2027';
    const testClass = 'CLS-2627-10';
    const testPeriod = 'ASAS_GANJIL';
    const targetSubj = 'FQ'; // Guru_001 teaches Fiqih (FQ) on CLS-2627-10
    const testStudent = 'STD-K10015';

    // 2. First-time input (empty -> 72) by Guru succeeds WITHOUT change_reason and creates 0 audit logs
    const firstSave = await reqJson(server, 'POST', '/api/v1/grades/batch', {
      academic_year_id: testYear,
      class_id: testClass,
      assessment_type: testPeriod,
      subject_code: targetSubj,
      kkm: 75,
      entries: [{ student_id: testStudent, score: 72, remarks: 'Input perdana' }]
    }, guruAuth);
    assert.strictEqual(firstSave.status, 200, `First-time input must succeed without reason (got ${firstSave.status}: ${firstSave.text})`);
    assert.strictEqual(firstSave.body.data.audit_logged_count, 0, 'First-time input must not create an edit audit log');
    console.log('2. PASS: First-time grade input (null -> 72) succeeded without reason & created 0 audit logs.');

    // 3. Modifying existing score (72 -> 84) WITHOUT change_reason MUST BE REJECTED (400)
    const editNoReason = await reqJson(server, 'POST', '/api/v1/grades/batch', {
      academic_year_id: testYear,
      class_id: testClass,
      assessment_type: testPeriod,
      subject_code: targetSubj,
      kkm: 75,
      entries: [{ student_id: testStudent, score: 84 }]
    }, guruAuth);
    assert.strictEqual(editNoReason.status, 400, 'Modifying existing score without change_reason must return 400');
    console.log('3. PASS: Modifying existing grade without change_reason rejected with HTTP 400.');

    // 4. Clearing existing score (72 -> null) WITHOUT change_reason MUST ALSO BE REJECTED (400)
    const clearNoReason = await reqJson(server, 'POST', '/api/v1/grades/batch', {
      academic_year_id: testYear,
      class_id: testClass,
      assessment_type: testPeriod,
      subject_code: targetSubj,
      kkm: 75,
      entries: [{ student_id: testStudent, score: null }]
    }, guruAuth);
    assert.strictEqual(clearNoReason.status, 400, 'Clearing existing score without change_reason must return 400');

    // 5. Modifying existing score (72 -> 84) WITH change_reason by Guru succeeds & logs immutable audit row
    const editByGuru = await reqJson(server, 'POST', '/api/v1/grades/batch', {
      academic_year_id: testYear,
      class_id: testClass,
      assessment_type: testPeriod,
      subject_code: targetSubj,
      kkm: 75,
      change_category: 'REMEDIAL',
      change_reason: 'Perbaikan nilai setelah remedial bab 3',
      source: 'MANUAL',
      entries: [{ student_id: testStudent, score: 84, remarks: 'Lulus remedial' }]
    }, guruAuth);
    assert.strictEqual(editByGuru.status, 200, `Guru edit with reason must succeed (got ${editByGuru.status})`);
    assert.strictEqual(editByGuru.body.data.audit_logged_count, 1, 'Must log exactly 1 audit record');
    const guruBatchId = editByGuru.body.data.batch_id;
    assert.ok(guruBatchId, 'Response must include batch_id');
    console.log('4. PASS: Guru edit with mandatory reason succeeded & created immutable audit log.');

    // 6. Publish period, then Admin edits same student's score (84 -> 90) -> post-publish flag TRUE
    await reqJson(server, 'PUT', '/api/v1/grades/publish', {
      academic_year_id: testYear,
      assessment_type: testPeriod,
      is_published: true
    }, adminAuth);

    const editByAdminPostPub = await reqJson(server, 'POST', '/api/v1/grades/batch', {
      academic_year_id: testYear,
      class_id: testClass,
      assessment_type: testPeriod,
      subject_code: targetSubj,
      kkm: 75,
      change_category: 'SALAH_KETIK',
      change_reason: 'Koreksi salah ketik pasca publikasi atas permintaan wali kelas',
      source: 'MANUAL',
      entries: [{ student_id: testStudent, score: 90 }]
    }, adminAuth);
    assert.strictEqual(editByAdminPostPub.status, 200);
    assert.strictEqual(editByAdminPostPub.body.data.is_post_publish, true);
    const adminBatchId = editByAdminPostPub.body.data.batch_id;
    console.log('5. PASS: Post-publish Admin edit logged with is_post_publish=true.');

    // 7. Verify Read-Only Audit API & RBAC (Admin=200, Guru=200, Parent=403, DELETE=404)
    const adminLogs = await reqJson(server, 'GET', `/api/v1/grades/audit-logs?academic_year_id=${encodeURIComponent(testYear)}&assessment_type=${testPeriod}&student_id=${testStudent}`, null, adminAuth);
    assert.strictEqual(adminLogs.status, 200);
    assert.strictEqual(adminLogs.body.data.logs.length, 2, 'Admin must see both audit rows');
    assert.strictEqual(adminLogs.body.data.logs[0].old_score, 84);
    assert.strictEqual(adminLogs.body.data.logs[0].new_score, 90);
    assert.strictEqual(adminLogs.body.data.logs[0].is_post_publish, true);

    const guruLogs = await reqJson(server, 'GET', `/api/v1/grades/audit-logs?academic_year_id=${encodeURIComponent(testYear)}&assessment_type=${testPeriod}&student_id=${testStudent}`, null, guruAuth);
    assert.strictEqual(guruLogs.status, 200);
    assert.strictEqual(guruLogs.body.data.logs.length, 2, 'Guru must see audit logs on their scheduled subject');

    const parentLogs = await reqJson(server, 'GET', '/api/v1/grades/audit-logs', null, parentAuth);
    assert.strictEqual(parentLogs.status, 403, 'ORANG_TUA must be forbidden from accessing audit logs');

    const delAttempt = await reqJson(server, 'DELETE', `/api/v1/grades/audit-logs/${adminLogs.body.data.logs[0].audit_id}`, null, adminAuth);
    assert.strictEqual(delAttempt.status, 404, 'No DELETE endpoint must exist for grade_audit_logs');
    console.log('6. PASS: Audit Log API is strictly read-only (DELETE=404, Parent=403, Admin/Guru=200).');

    // 8. Skema C: Verify Two-Way Notifications
    const adminNotif = await reqJson(server, 'GET', '/api/v1/notifications', null, adminAuth);
    assert.strictEqual(adminNotif.status, 200);
    const adminFeed = adminNotif.body.data.feed || [];
    const guruEditNotifForAdmin = adminFeed.find((n) => n.id === `grade-audit-${guruBatchId}`);
    const postPubNotifForAdmin = adminFeed.find((n) => n.id === `grade-audit-${adminBatchId}`);
    assert.ok(guruEditNotifForAdmin, 'Admin must receive notification when Guru edits existing grade');
    assert.strictEqual(guruEditNotifForAdmin.action_menu, 'menu-grades');
    assert.strictEqual(guruEditNotifForAdmin.action_payload.tab, 'audit');
    assert.ok(postPubNotifForAdmin && postPubNotifForAdmin.priority === 'urgent', 'Post-publish edit must trigger urgent notification');

    const guruNotif = await reqJson(server, 'GET', '/api/v1/notifications', null, guruAuth);
    assert.strictEqual(guruNotif.status, 200);
    const guruFeed = guruNotif.body.data.feed || [];
    const adminEditNotifForGuru = guruFeed.find((n) => n.id === `grade-audit-${adminBatchId}`);
    assert.ok(adminEditNotifForGuru, 'Guru must receive notification when Admin edits their scheduled subject');
    assert.strictEqual(adminEditNotifForGuru.priority, 'urgent');
    console.log('7. PASS: Two-way notifications verified (Guru -> Admin & Admin -> Subject Guru, urgent on post-publish).');

    console.log('=== ALL SMT-NILAI-009 TESTS PASSED ===\n');
    process.exitCode = 0;
  } catch (err) {
    console.error('TEST FAILED:', err);
    process.exitCode = 1;
  } finally {
    server.close();
  }
})();
