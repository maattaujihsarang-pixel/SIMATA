/**
 * SIMATA Client REST Library (Modern REST Client for SIMATA)
 * Replaces legacy GAS google.script.run with direct Node.js Express REST API integration.
 * 
 * Supports both:
 * 1. Callback chaining: simataClient.withSuccessHandler(cb).withFailureHandler(errCb).method(...args)
 * 2. Modern Promises: await simataClient.method(...args)
 * 
 * Verified Inventory:
 * - 41 unique client functions
 * - Dual sessionStorage token support (SIMATA_TOKEN and simata_token)
 * - Base64 DataURL and Multipart Blob photo conversion for teacher attendance (F-P5-005)
 * - Complete normalization of camelCase <-> snake_case domain entities
 */
(function (window) {
  'use strict';

  const API_BASE = '/api/v1';
  const studentPhotoBlobCache = new Map();
  const teacherPhotoBlobCache = new Map();

  function clearEntityPhotoCache(cacheMap, id) {
    if (!id) return;
    const prefix = `${id}:`;
    for (const k of cacheMap.keys()) {
      if (k === id || k.startsWith(prefix)) {
        cacheMap.delete(k);
      }
    }
  }

  async function fetchProfilePhotoBlob(resource, label, cacheMap, id, options = {}) {
    const opts = (options && typeof options === 'object') ? options : {};
    const cacheKey = (opts.cacheKey !== undefined && opts.cacheKey !== null && opts.cacheKey !== '') ? String(opts.cacheKey) : '';
    const memKey = `${id}:${cacheKey}`;

    if (cacheKey && cacheMap.has(memKey)) {
      return cacheMap.get(memKey);
    }

    const token = getStoredToken();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const url = `${API_BASE}/${resource}/${encodeURIComponent(id)}/photo${cacheKey ? `?v=${encodeURIComponent(cacheKey)}` : ''}`;
    const res = await window.fetch(url, {
      method: 'GET',
      headers,
      signal: opts.signal
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Gagal memuat pasfoto ${label} (HTTP ${res.status})`);
    const blob = await res.blob();
    if (cacheKey) {
      clearEntityPhotoCache(cacheMap, id);
      cacheMap.set(memKey, blob);
    }
    return blob;
  }

  function getStoredToken() {
    try {
      return (
        window.sessionStorage.getItem('SIMATA_TOKEN') ||
        window.sessionStorage.getItem('simata_token') ||
        null
      );
    } catch (_) {
      return null;
    }
  }

  function setStoredToken(token) {
    try {
      if (token) {
        window.sessionStorage.setItem('SIMATA_TOKEN', token);
        window.sessionStorage.setItem('simata_token', token);
      } else {
        window.sessionStorage.removeItem('SIMATA_TOKEN');
        window.sessionStorage.removeItem('simata_token');
      }
    } catch (_) {}
  }

  function dataURLtoBlob(dataurl) {
    try {
      if (!dataurl || typeof dataurl !== 'string') return null;
      const parts = dataurl.split(',');
      if (parts.length < 2) return null;
      const mimeMatch = parts[0].match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const bstr = atob(parts[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      return new Blob([u8arr], { type: mime });
    } catch (e) {
      console.error('[SIMATA Client] dataURLtoBlob error:', e);
      return null;
    }
  }

  const SIMATA_WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

  function getWibTodayISODate(baseDate) {
    const d = baseDate instanceof Date ? baseDate : new Date();
    if (isNaN(d.getTime())) return '';
    const wib = new Date(d.getTime() + SIMATA_WIB_OFFSET_MS);
    const y = wib.getUTCFullYear();
    const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
    const day = String(wib.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function normalizeCalendarDate(val) {
    if (!val) return '';
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
        if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
          const d = new Date(trimmed);
          if (!isNaN(d.getTime())) {
            return getWibTodayISODate(d);
          }
        }
        return trimmed.substring(0, 10);
      }
      if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
        return trimmed.substring(0, 10);
      }
      const dmy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (dmy) {
        return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
      }
      return trimmed;
    }
    if (val instanceof Date && !isNaN(val.getTime())) {
      return getWibTodayISODate(val);
    }
    return String(val);
  }

  async function apiFetch(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const headers = options.headers || {};
    const token = getStoredToken();

    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const fetchConfig = {
      method: options.method || 'GET',
      headers,
      body: options.body
    };

    const response = await window.fetch(url, fetchConfig);
    const result = await response.json().catch(() => ({
      status: 'error',
      message: 'Respon server bukan format JSON yang valid'
    }));

    if (!response.ok) {
      const err = new Error(result.message || `HTTP Error ${response.status}`);
      err.status = response.status;
      err.code = result.code;
      err.details = result.details;
      throw err;
    }

    return result;
  }

  // Define client function implementations
  const functionDefinitions = {
    // 1. Auth: checkLogin
    checkLogin: async function (username, password) {
      try {
        const res = await apiFetch('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password })
        });
        if (res.data && res.data.token) {
          setStoredToken(res.data.token);
        }
        return {
          success: true,
          token: res.data.token,
          role: res.data.user.role,
          nama: res.data.user.full_name || res.data.user.username,
          user: res.data.user
        };
      } catch (err) {
        if (err.status === 401 || err.status === 400) {
          return {
            success: false,
            message: err.message || 'Username atau Password salah.'
          };
        }
        throw err;
      }
    },

    // 2. Auth: logout
    logout: async function (token) {
      try {
        await apiFetch('/auth/logout', { method: 'POST' });
      } catch (_) {
        // Continue clearing client token even if backend request fails
      } finally {
        setStoredToken(null);
      }
      return { success: true, message: 'Logout berhasil' };
    },

    // 3. Auth: validateSession
    validateSession: async function (token) {
      try {
        const res = await apiFetch('/auth/me');
        const user = res.data.user;
        return {
          valid: true,
          user: user,
          role: user.role,
          username: user.username,
          nama: user.full_name || user.username
        };
      } catch (e) {
        return { valid: false, error: e.message };
      }
    },

    // 4. Users: getAccounts
    getAccounts: async function (token) {
      let currentUsername = '';
      try {
        const meRes = await apiFetch('/auth/me');
        currentUsername = meRes.data.user.username;
      } catch (_) {}

      const res = await apiFetch('/users');
      const accounts = (res.data || []).map((u) => ({
        userId: u.user_id,
        username: u.username,
        role: u.role,
        name: u.full_name || u.username,
        fullName: u.full_name || u.username,
        teacherId: u.teacher_id || null,
        teacher_id: u.teacher_id || null,
        createdAt: u.created_at
      }));
      return {
        success: true,
        accounts: accounts,
        currentUsername: currentUsername
      };
    },

    // 5. Users: createAccount
    createAccount: async function (...args) {
      const data = args.find((a) => a && typeof a === 'object') || {};
      const body = {
        username: data.username,
        password: data.password,
        full_name: data.name || data.fullName || data.full_name,
        role: data.role,
        teacher_id: data.teacher_id || data.teacherId || null
      };
      const res = await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify(body)
      });
      return { success: true, message: res.message, user: res.data };
    },

    // 6. Users: updateAccount
    updateAccount: async function (...args) {
      const data = args.find((a) => a && typeof a === 'object') || {};
      const id = data.userId || data.user_id || data.originalUsername || data.username || data.id;
      const body = {
        username: data.username,
        full_name: data.name || data.fullName || data.full_name,
        role: data.role
      };
      if (data.password) {
        body.password = data.password;
      }
      if ('teacher_id' in data || 'teacherId' in data) {
        body.teacher_id = data.teacher_id || data.teacherId || null;
      }
      const res = await apiFetch(`/users/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(body)
      });
      return {
        success: true,
        message: res.message,
        user: res.data,
        requiresRelogin: Boolean(res.requires_relogin)
      };
    },

    // 7. Users: deleteAccount
    deleteAccount: async function (...args) {
      const targetId = args.length === 1 ? args[0] : args[args.length - 1];
      const res = await apiFetch(`/users/${encodeURIComponent(targetId)}`, { method: 'DELETE' });
      return { success: true, message: res.message };
    },

    // 8. Teachers: getTeachers
    getTeachers: async function (statusOrFilter) {
      let q = '';
      if (typeof statusOrFilter === 'string') {
        q = `?status=${encodeURIComponent(statusOrFilter)}`;
      } else if (typeof statusOrFilter === 'object' && statusOrFilter !== null) {
        const params = new URLSearchParams(statusOrFilter).toString();
        if (params) q = `?${params}`;
      }
      const res = await apiFetch(`/teachers${q}`);
      const teachers = (res.data || []).map((t) => {
        const birthDateClean = t.birth_date ? String(t.birth_date).split('T')[0] : (t.birthDate ? String(t.birthDate).split('T')[0] : null);
        return {
          ...t,
          teacherId: t.teacher_id || t.teacherId,
          teacher_id: t.teacher_id || t.teacherId,
          name: t.name || t.full_name || t.fullName,
          fullName: t.name || t.full_name || t.fullName,
          full_name: t.name || t.full_name || t.fullName,
          position: t.position || 'Guru Mapel',
          status: t.status || 'Active',
          subject: t.subject || t.subject_specialty || t.subjectSpecialty,
          subjectSpecialty: t.subject || t.subject_specialty || t.subjectSpecialty,
          subject_specialty: t.subject || t.subject_specialty || t.subjectSpecialty,
          gender: t.gender || null,
          nip: t.nip || null,
          nuptk: t.nuptk || null,
          nik: t.nik || null,
          qrCodeId: t.qr_code_id || t.qrCodeId || null,
          qr_code_id: t.qr_code_id || t.qrCodeId || null,
          birthPlace: t.birth_place || t.birthPlace || null,
          birth_place: t.birth_place || t.birthPlace || null,
          birthDate: birthDateClean,
          birth_date: birthDateClean,
          village: t.village || null,
          district: t.district || null,
          regency: t.regency || null,
          phone: t.phone || null,
          email: t.email || null,
          education: t.education || null,
          major: t.major || null,
          graduationYear: t.graduation_year || t.graduationYear || null,
          graduation_year: t.graduation_year || t.graduationYear || null,
          teachingHours: (t.teaching_hours !== undefined && t.teaching_hours !== null) ? t.teaching_hours : ((t.teachingHours !== undefined && t.teachingHours !== null) ? t.teachingHours : null),
          teaching_hours: (t.teaching_hours !== undefined && t.teaching_hours !== null) ? t.teaching_hours : ((t.teachingHours !== undefined && t.teachingHours !== null) ? t.teachingHours : null)
        };
      });
      return { success: true, teachers: teachers };
    },

    // 9. Teachers: getTeacherById
    getTeacherById: async function (teacherId) {
      const res = await apiFetch(`/teachers/${encodeURIComponent(teacherId)}`);
      const t = res.data;
      const birthDateClean = t.birth_date ? String(t.birth_date).split('T')[0] : (t.birthDate ? String(t.birthDate).split('T')[0] : null);
      const teacherObj = {
        ...t,
        teacherId: t.teacher_id || t.teacherId,
        teacher_id: t.teacher_id || t.teacherId,
        name: t.name || t.full_name || t.fullName,
        fullName: t.name || t.full_name || t.fullName,
        full_name: t.name || t.full_name || t.fullName,
        position: t.position || 'Guru Mapel',
        status: t.status || 'Active',
        subject: t.subject || t.subject_specialty || t.subjectSpecialty,
        subjectSpecialty: t.subject || t.subject_specialty || t.subjectSpecialty,
        subject_specialty: t.subject || t.subject_specialty || t.subjectSpecialty,
        gender: t.gender || null,
        nip: t.nip || null,
        nuptk: t.nuptk || null,
        nik: t.nik || null,
        qrCodeId: t.qr_code_id || t.qrCodeId || null,
        qr_code_id: t.qr_code_id || t.qrCodeId || null,
        birthPlace: t.birth_place || t.birthPlace || null,
        birth_place: t.birth_place || t.birthPlace || null,
        birthDate: birthDateClean,
        birth_date: birthDateClean,
        village: t.village || null,
        district: t.district || null,
        regency: t.regency || null,
        phone: t.phone || null,
        email: t.email || null,
        education: t.education || null,
        major: t.major || null,
        graduationYear: t.graduation_year || t.graduationYear || null,
        graduation_year: t.graduation_year || t.graduationYear || null,
        teachingHours: (t.teaching_hours !== undefined && t.teaching_hours !== null) ? t.teaching_hours : ((t.teachingHours !== undefined && t.teachingHours !== null) ? t.teachingHours : null),
        teaching_hours: (t.teaching_hours !== undefined && t.teaching_hours !== null) ? t.teaching_hours : ((t.teachingHours !== undefined && t.teachingHours !== null) ? t.teachingHours : null)
      };
      return { success: true, teacher: teacherObj };
    },

    // 10. Teachers: createTeacher
    createTeacher: async function (...args) {
      const data = args.find((a) => a && typeof a === 'object') || {};
      const payload = { ...data };
      delete payload.token;
      if (data.name || data.fullName || data.full_name) {
        payload.name = data.name || data.fullName || data.full_name;
        payload.full_name = payload.name;
      }
      if (data.subject || data.subjectSpecialty || data.subject_specialty) {
        payload.subject = data.subject || data.subjectSpecialty || data.subject_specialty;
        payload.subject_specialty = payload.subject;
      }
      if ('teacherId' in data && !('teacher_id' in payload)) payload.teacher_id = data.teacherId;
      if ('birthPlace' in data && !('birth_place' in payload)) payload.birth_place = data.birthPlace;
      if ('birthDate' in data && !('birth_date' in payload)) payload.birth_date = data.birthDate;
      if ('graduationYear' in data && !('graduation_year' in payload)) payload.graduation_year = data.graduationYear;
      if ('teachingHours' in data && !('teaching_hours' in payload)) payload.teaching_hours = data.teachingHours;
      if ('qrCodeId' in data && !('qr_code_id' in payload)) payload.qr_code_id = data.qrCodeId;
      if (!payload.position) payload.position = 'Guru Mapel';
      if (!payload.status) payload.status = 'Active';

      const res = await apiFetch('/teachers', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, teacher: res.data };
    },

    // 11. Teachers: updateTeacher
    updateTeacher: async function (...args) {
      const data = args.find((a) => a && typeof a === 'object') || {};
      const id = data.teacherId || data.teacher_id || data.id;
      const payload = { ...data };
      delete payload.token;
      delete payload.teacherId;
      delete payload.teacher_id;
      delete payload.id;
      if (data.name || data.fullName || data.full_name) {
        payload.name = data.name || data.fullName || data.full_name;
        payload.full_name = payload.name;
      }
      if (data.subject || data.subjectSpecialty || data.subject_specialty) {
        payload.subject = data.subject || data.subjectSpecialty || data.subject_specialty;
        payload.subject_specialty = payload.subject;
      }
      if ('birthPlace' in data && !('birth_place' in payload)) payload.birth_place = data.birthPlace;
      if ('birthDate' in data && !('birth_date' in payload)) payload.birth_date = data.birthDate;
      if ('graduationYear' in data && !('graduation_year' in payload)) payload.graduation_year = data.graduationYear;
      if ('teachingHours' in data && !('teaching_hours' in payload)) payload.teaching_hours = data.teachingHours;
      if ('qrCodeId' in data && !('qr_code_id' in payload)) payload.qr_code_id = data.qrCodeId;

      const res = await apiFetch(`/teachers/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, teacher: res.data };
    },

    // 12. Teachers: setTeacherStatus
    setTeacherStatus: async function (teacherId, status) {
      const res = await apiFetch(`/teachers/${encodeURIComponent(teacherId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      return { success: true, message: res.message, teacher: res.data };
    },

    // 13. Classes: getClasses
    getClasses: async function (statusOrFilter) {
      let q = '';
      if (typeof statusOrFilter === 'string') {
        q = `?status=${encodeURIComponent(statusOrFilter)}`;
      } else if (typeof statusOrFilter === 'object' && statusOrFilter !== null) {
        const params = new URLSearchParams(statusOrFilter).toString();
        if (params) q = `?${params}`;
      }
      const res = await apiFetch(`/classes${q}`);
      const classes = (res.data || []).map((c) => ({
        classId: c.class_id,
        className: c.class_name,
        level: c.level,
        academicYear: c.academic_year_id,
        homeroomTeacherId: c.homeroom_teacher_id,
        homeroomTeacherName: c.homeroom_teacher_name || null,
        status: c.status,
        ...c
      }));
      return { success: true, classes: classes };
    },

    // 14. Classes: getClassById
    getClassById: async function (classId) {
      const res = await apiFetch(`/classes/${encodeURIComponent(classId)}`);
      const c = res.data;
      const classObj = {
        classId: c.class_id,
        className: c.class_name,
        level: c.level,
        academicYear: c.academic_year_id,
        homeroomTeacherId: c.homeroom_teacher_id,
        homeroomTeacherName: c.homeroom_teacher_name || null,
        status: c.status,
        ...c
      };
      return { success: true, class: classObj, classObj: classObj };
    },

    // 15. Classes: createClass
    createClass: async function (...args) {
      const data = args.find((a) => a && typeof a === 'object') || {};
      const payload = {
        class_id: data.classId || data.class_id,
        class_name: data.className || data.class_name,
        level: data.level ? String(data.level) : '10',
        academic_year_id: data.academicYear || data.academic_year_id || '2026/2027',
        homeroom_teacher_id: data.homeroomTeacherId || data.homeroom_teacher_id || null,
        status: data.status || 'Active'
      };
      const res = await apiFetch('/classes', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, class: res.data };
    },

    // 16. Classes: updateClass
    updateClass: async function (...args) {
      const data = args.find((a) => a && typeof a === 'object') || {};
      const id = data.classId || data.class_id || data.id;
      const payload = {
        class_name: data.className || data.class_name,
        level: data.level ? String(data.level) : undefined,
        academic_year_id: data.academicYear || data.academic_year_id,
        homeroom_teacher_id: data.homeroomTeacherId || data.homeroom_teacher_id || null,
        status: data.status || 'Active'
      };
      const res = await apiFetch(`/classes/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, class: res.data };
    },

    // 17. Classes: setClassStatus
    setClassStatus: async function (classId, status) {
      const res = await apiFetch(`/classes/${encodeURIComponent(classId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      return { success: true, message: res.message, class: res.data };
    },

    // 18. Classes: getClassAttendanceRoster (BUG 29 & BUG 72 optional date)
    getClassAttendanceRoster: async function (...args) {
      let classId = null;
      let explicitDate = null;
      if (args.length >= 2) {
        classId = args[1];
        if (args.length >= 4 && typeof args[3] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args[3].trim())) {
          explicitDate = args[3].trim();
        }
      } else if (args.length === 1) {
        if (typeof args[0] === 'object' && args[0] !== null) {
          classId = args[0].class_id || args[0].classId;
          if (args[0].date && /^\d{4}-\d{2}-\d{2}$/.test(String(args[0].date).trim())) {
            explicitDate = String(args[0].date).trim();
          }
        } else {
          classId = args[0];
        }
      }
      const rosterUrl = explicitDate
        ? `/classes/${encodeURIComponent(classId)}/roster?date=${encodeURIComponent(explicitDate)}`
        : `/classes/${encodeURIComponent(classId)}/roster`;
      const [clsRes, rosterRes] = await Promise.all([
        apiFetch(`/classes/${encodeURIComponent(classId)}`),
        apiFetch(rosterUrl)
      ]);
      const cls = clsRes.data || {};
      const rosterRaw = rosterRes.data || [];
      const seenStudentIds = new Set();
      const roster = rosterRaw.filter((r) => {
        if (!r || !r.student_id || seenStudentIds.has(r.student_id)) return false;
        seenStudentIds.add(r.student_id);
        return true;
      });
      const targetDate = explicitDate || getWibTodayISODate();
      const students = roster.map((r) => ({
        studentId: r.student_id,
        name: r.name,
        nis: r.nis,
        status: r.attendance_status || 'Hadir'
      }));
      return {
        success: true,
        date: targetDate,
        class: {
          classId: cls.class_id || classId,
          className: cls.class_name || classId,
          academicYear: cls.academic_year_id || '2026/2027'
        },
        students: students,
        roster: roster,
        totalStudents: students.length
      };
    },

    // 19. Students: getStudents
    getStudents: async function (classIdOrFilters) {
      let q = '';
      if (typeof classIdOrFilters === 'string') {
        q = `?class_id=${encodeURIComponent(classIdOrFilters)}`;
      } else if (typeof classIdOrFilters === 'object' && classIdOrFilters !== null) {
        const params = new URLSearchParams();
        if (classIdOrFilters.class_id || classIdOrFilters.classId) {
          params.append('class_id', classIdOrFilters.class_id || classIdOrFilters.classId);
        }
        if (classIdOrFilters.search) params.append('search', classIdOrFilters.search);
        if (classIdOrFilters.status) params.append('status', classIdOrFilters.status);
        const qs = params.toString();
        if (qs) q = `?${qs}`;
      }
      const res = await apiFetch(`/students${q}`);
      const students = (res.data || []).map((s) => {
        const cleanBirthDate = s.birth_date ? normalizeCalendarDate(s.birth_date) : (s.birthDate ? normalizeCalendarDate(s.birthDate) : '');
        const cleanBirthPlace = s.birth_place || s.birthPlace || '';
        const cleanAddress = s.address || '';
        const cleanDormitory = s.dormitory || '';
        const cleanHasPhoto = Boolean(s.has_photo || s.hasPhoto);
        return {
          ...s,
          studentId: s.student_id,
          name: s.name,
          nis: s.nis,
          nisn: s.nisn,
          gender: s.gender,
          classId: s.class_id,
          className: s.class_name || '',
          status: s.status,
          qrCodeId: s.qr_code_id,
          birthDate: cleanBirthDate,
          birth_date: cleanBirthDate,
          birthPlace: cleanBirthPlace,
          birth_place: cleanBirthPlace,
          address: cleanAddress,
          dormitory: cleanDormitory,
          hasPhoto: cleanHasPhoto,
          has_photo: cleanHasPhoto
        };
      });
      return { success: true, students: students };
    },

    // 20. Students: getStudentById
    getStudentById: async function (studentId) {
      const res = await apiFetch(`/students/${encodeURIComponent(studentId)}`);
      const s = res.data;
      const cleanBirthDate = s.birth_date ? normalizeCalendarDate(s.birth_date) : (s.birthDate ? normalizeCalendarDate(s.birthDate) : '');
      const cleanBirthPlace = s.birth_place || s.birthPlace || '';
      const cleanAddress = s.address || '';
      const cleanDormitory = s.dormitory || '';
      const cleanHasPhoto = Boolean(s.has_photo || s.hasPhoto);
      const studentObj = {
        ...s,
        studentId: s.student_id,
        name: s.name,
        nis: s.nis,
        nisn: s.nisn,
        gender: s.gender,
        classId: s.class_id,
        className: s.class_name || '',
        status: s.status,
        qrCodeId: s.qr_code_id,
        birthDate: cleanBirthDate,
        birth_date: cleanBirthDate,
        birthPlace: cleanBirthPlace,
        birth_place: cleanBirthPlace,
        address: cleanAddress,
        dormitory: cleanDormitory,
        hasPhoto: cleanHasPhoto,
        has_photo: cleanHasPhoto
      };
      return { success: true, student: studentObj };
    },

    // 21. Students: createStudent
    createStudent: async function (...args) {
      const data = args.find((a) => a && typeof a === 'object') || {};
      const sId = data.studentId || data.student_id;
      const rawBirthPlace = data.birthPlace !== undefined ? data.birthPlace : data.birth_place;
      const payload = {
        student_id: sId,
        name: data.name,
        nis: data.nis || null,
        nisn: data.nisn || null,
        gender: data.gender || 'L',
        class_id: data.classId || data.class_id,
        qr_code_id: data.qrCodeId || data.qr_code_id || (sId ? `SQR-${sId}` : (data.nis ? `SQR-${data.nis}` : `SQR-${Date.now()}`)),
        status: data.status || 'Active',
        birth_date: data.birthDate || data.birth_date || null,
        birth_place: rawBirthPlace ? String(rawBirthPlace).trim() : null,
        address: data.address ? String(data.address).trim() : null,
        dormitory: data.dormitory ? String(data.dormitory).trim() : null
      };
      const res = await apiFetch('/students', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, student: res.data };
    },

    // 22. Students: updateStudent
    updateStudent: async function (...args) {
      let id = null;
      let data = {};
      if (args.length >= 3) {
        id = args[1];
        data = args[2] || {};
      } else if (args.length === 2) {
        if (typeof args[1] === 'object') {
          id = args[0];
          data = args[1];
        } else {
          id = args[1];
          data = {};
        }
      } else if (args.length === 1 && typeof args[0] === 'object') {
        data = args[0];
        id = data.studentId || data.student_id || data.id;
      }
      const rawBirthPlace = data.birthPlace !== undefined ? data.birthPlace : data.birth_place;
      const payload = {
        name: data.name,
        nis: data.nis !== undefined ? (data.nis || null) : undefined,
        nisn: data.nisn !== undefined ? (data.nisn || null) : undefined,
        gender: data.gender || undefined,
        class_id: data.classId || data.class_id || undefined,
        status: data.status || undefined,
        birth_date: (data.birthDate !== undefined || data.birth_date !== undefined) ? (data.birthDate || data.birth_date || null) : undefined,
        birth_place: rawBirthPlace !== undefined ? (rawBirthPlace ? String(rawBirthPlace).trim() : null) : undefined,
        address: data.address !== undefined ? (data.address ? String(data.address).trim() : null) : undefined,
        dormitory: data.dormitory !== undefined ? (data.dormitory ? String(data.dormitory).trim() : null) : undefined
      };
      const res = await apiFetch(`/students/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, student: res.data };
    },

    // 23. Students: setStudentStatus
    setStudentStatus: async function (studentId, status) {
      const res = await apiFetch(`/students/${encodeURIComponent(studentId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      return { success: true, message: res.message, student: res.data };
    },

    // 24. Students: lookupStudentByQr
    lookupStudentByQr: async function (...args) {
      const qrCodeId = args.length === 1 ? args[0] : args[args.length - 1];
      const res = await apiFetch(`/students/qr/${encodeURIComponent(qrCodeId)}`);
      const s = res.data;
      const studentObj = {
        studentId: s.student_id,
        name: s.name,
        nis: s.nis,
        nisn: s.nisn,
        gender: s.gender,
        classId: s.class_id,
        status: s.status,
        qrCodeId: s.qr_code_id,
        ...s
      };
      return { success: true, student: studentObj };
    },

    // 25. StudentAttendance: getStudentAttendance
    getStudentAttendance: async function (...args) {
      const filters = args.find((a) => a && typeof a === 'object') || {};
      const params = new URLSearchParams();
      if (filters.student_id || filters.studentId) params.append('student_id', filters.student_id || filters.studentId);
      if (filters.class_id || filters.classId) params.append('class_id', filters.class_id || filters.classId);
      if (filters.date || filters.attendance_date) params.append('date', normalizeCalendarDate(filters.date || filters.attendance_date));
      if (filters.date_from || filters.dateFrom) params.append('date_from', normalizeCalendarDate(filters.date_from || filters.dateFrom));
      if (filters.date_to || filters.dateTo) params.append('date_to', normalizeCalendarDate(filters.date_to || filters.dateTo));
      if (filters.period !== undefined && filters.period !== null && filters.period !== '') params.append('period', String(filters.period));
      if (filters.status) params.append('status', filters.status);
      if (filters.academic_year_id || filters.academicYear) params.append('academic_year_id', filters.academic_year_id || filters.academicYear);
      if (filters.search) params.append('search', String(filters.search).trim());
      if (filters.mode) params.append('mode', String(filters.mode).trim());
      if (filters.page !== undefined && filters.page !== null && filters.page !== '') params.append('page', String(filters.page));
      if (filters.limit !== undefined && filters.limit !== null && filters.limit !== '') params.append('limit', String(filters.limit));
      if (filters.sort_field || filters.sortField) params.append('sort_field', filters.sort_field || filters.sortField);
      if (filters.sort_dir || filters.sortDir) params.append('sort_dir', filters.sort_dir || filters.sortDir);

      const normalizeStudentRecord = (a) => {
        const ay = a.academic_year || a.academic_year_id || '';
        const normDate = normalizeCalendarDate(a.attendance_date || a.date);
        return {
          ...a,
          attendanceId: a.attendance_id || a.attendanceId,
          studentId: a.student_id || a.studentId,
          studentName: a.student_name || a.name || a.student_id,
          studentNis: a.student_nis || a.nis || '',
          classId: a.class_id || a.classId,
          className: a.class_name || a.class_id,
          academicYear: ay,
          academic_year_id: a.academic_year_id || ay,
          date: normDate,
          attendance_date: normDate,
          period: a.period,
          status: a.status,
          method: a.method,
          note: a.note || '',
          timestamp: a.recorded_at || a.timestamp
        };
      };

      const qs = params.toString();
      const res = await apiFetch(`/attendance/students${qs ? '?' + qs : ''}`);

      if (String(filters.mode || '').toLowerCase() === 'grouped') {
        const groupedList = (res.data || []).map((g) => {
          const ay = g.academic_year_id || g.academic_year || '';
          const normDate = normalizeCalendarDate(g.attendance_date || g.date);
          const normRecords = Array.isArray(g.records) ? g.records.map(normalizeStudentRecord) : [];
          return {
            ...g,
            isGrouped: true,
            date: normDate,
            attendance_date: normDate,
            studentId: g.student_id || g.studentId,
            studentName: g.student_name || g.name || g.student_id,
            studentNis: g.student_nis || g.nis || '',
            classId: g.class_id || g.classId,
            className: g.class_name || g.class_id,
            academicYear: ay,
            academic_year_id: ay,
            isDailyMode: Boolean(g.is_daily_mode),
            totalPeriods: Number(g.total_periods || normRecords.length || 0),
            hadirCount: Number(g.hadir_count || 0),
            izinCount: Number(g.izin_count || 0),
            sakitCount: Number(g.sakit_count || 0),
            alpaCount: Number(g.alpa_count || 0),
            canonicalStatus: g.canonical_status || 'Alpa',
            lastRecordedAt: g.last_recorded_at || g.first_recorded_at || '',
            noteSummary: g.note_summary || '',
            attendanceId: g.primary_attendance_id || (normRecords[0] ? normRecords[0].attendanceId : ''),
            records: normRecords
          };
        });
        return { success: true, attendances: groupedList, data: groupedList, pagination: res.pagination || null };
      }

      const list = (res.data || []).map(normalizeStudentRecord);
      return { success: true, attendances: list, data: list, pagination: res.pagination || null };
    },

    // 26. StudentAttendance: getStudentAttendanceById
    getStudentAttendanceById: async function (id) {
      const res = await apiFetch(`/attendance/students/${encodeURIComponent(id)}`);
      const a = res.data;
      const ay = a.academic_year || a.academic_year_id || '';
      const normDate = normalizeCalendarDate(a.attendance_date || a.date);
      const obj = {
        ...a,
        attendanceId: a.attendance_id || a.attendanceId,
        studentId: a.student_id || a.studentId,
        studentName: a.student_name || a.name,
        classId: a.class_id || a.classId,
        className: a.class_name,
        academicYear: ay,
        academic_year_id: a.academic_year_id || ay,
        date: normDate,
        attendance_date: normDate,
        period: a.period,
        status: a.status,
        method: a.method,
        note: a.note || '',
        timestamp: a.recorded_at || a.timestamp
      };
      return { success: true, attendance: obj };
    },

    // 27. StudentAttendance: createStudentAttendance
    createStudentAttendance: async function (data) {
      const payload = {
        student_id: data.studentId || data.student_id,
        attendance_date: data.date || data.attendance_date || getWibTodayISODate(),
        period: parseInt(data.period, 10),
        status: data.status || 'Hadir',
        method: data.method || 'MANUAL',
        note: data.note || null
      };
      const res = await apiFetch('/attendance/students', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },

    // 28. StudentAttendance: updateStudentAttendance
    updateStudentAttendance: async function (data) {
      const id = data.attendanceId || data.attendance_id || data.id;
      const payload = {
        status: data.status,
        note: data.note,
        period: data.period !== undefined ? parseInt(data.period, 10) : (data.periods ? parseInt(data.periods[0], 10) : undefined),
        attendance_date: data.date || data.attendance_date
      };
      const res = await apiFetch(`/attendance/students/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },

    // 29. StudentAttendance: recordStudentAttendanceFromQr
    recordStudentAttendanceFromQr: async function (...args) {
      let qrCodeId, status = 'Hadir', note = '', periods = [];
      if (args.length >= 6) {
        qrCodeId = args[2];
        status = args[3] || 'Hadir';
        note = args[4] || '';
        periods = args[5];
      } else if (args.length === 4) {
        qrCodeId = args[1];
        periods = [args[2]];
        note = args[3] || '';
      } else if (typeof args[0] === 'object') {
        const obj = args[0];
        qrCodeId = obj.qr_code_id || obj.qrCodeId;
        status = obj.status || 'Hadir';
        note = obj.note || '';
        periods = obj.periods || [obj.period];
      }

      if (!Array.isArray(periods)) {
        periods = [periods];
      }
      const cleanPeriods = Array.from(new Set(
        periods.map((p) => parseInt(p, 10)).filter((p) => !isNaN(p) && p >= 1 && p <= 10)
      )).sort((a, b) => a - b);

      const studentRes = await apiFetch(`/students/qr/${encodeURIComponent(qrCodeId)}`);
      const student = studentRes.data;

      const res = await apiFetch('/attendance/students/qr', {
        method: 'POST',
        body: JSON.stringify({
          qr_code_id: qrCodeId,
          period: cleanPeriods[0],
          periods: cleanPeriods,
          status,
          note
        })
      });

      const payloadData = res.data || {};
      const results = Array.isArray(payloadData.records) ? payloadData.records : [payloadData];

      return {
        success: true,
        message: `Presensi siswa berhasil dicatat untuk ${results.length} jam pelajaran.`,
        count: results.length,
        periods: cleanPeriods,
        attendance: results[0],
        attendances: results,
        student: {
          studentId: student.student_id,
          name: student.name,
          nis: student.nis,
          classId: student.class_id,
          status
        }
      };
    },

    // 30. StudentAttendance: recordBatchClassAttendance
    recordBatchClassAttendance: async function (...args) {
      const payload = args.find((a) => a && typeof a === 'object' && (a.classId || a.class_id || a.attendances)) || args[args.length - 1];
      const uniquePeriods = Array.from(new Set(
        (payload.periods || [])
          .map((p) => parseInt(p, 10))
          .filter((n) => !isNaN(n) && n >= 0 && n <= 10)
      ));
      const uniqueAttendancesMap = new Map();
      (payload.attendances || []).forEach((a) => {
        const sid = a && (a.student_id || a.studentId);
        if (!sid) return;
        uniqueAttendancesMap.set(String(sid).trim(), {
          student_id: String(sid).trim(),
          status: a.status || 'Hadir',
          note: a.note || ''
        });
      });
      const isDailyPayload = Boolean(payload.daily_mode || payload.dailyMode || (uniquePeriods.length === 1 && uniquePeriods[0] === 0));
      const targetPayload = {
        class_id: payload.class_id || payload.classId,
        attendance_date: payload.attendance_date || payload.date || getWibTodayISODate(),
        periods: uniquePeriods,
        attendances: Array.from(uniqueAttendancesMap.values()),
        method: payload.method || (isDailyPayload ? 'QR_KELAS_HARIAN' : 'QR_BATCH'),
        daily_mode: isDailyPayload,
        allow_upsert_daily: Boolean(payload.allow_upsert_daily || payload.allowUpsertDaily || isDailyPayload)
      };
      const res = await apiFetch('/attendance/students/batch', {
        method: 'POST',
        body: JSON.stringify(targetPayload)
      });
      return { success: true, message: res.message, data: res.data };
    },

    // 30b. Daily Attendance Progress (Active classes, missing students, missing teachers)
    getDailyAttendanceProgress: async function (date = null) {
      const qs = date ? `?date=${encodeURIComponent(normalizeCalendarDate(date))}` : '';
      const res = await apiFetch(`/attendance/students/daily-progress${qs}`);
      return { success: true, data: res.data || {} };
    },

    // 31. StudentAttendance: recordBatchAttendance (Alias)
    recordBatchAttendance: async function (...args) {
      return functionDefinitions.recordBatchClassAttendance(...args);
    },

    // 32. TeacherAttendance: getTeacherAttendance
    getTeacherAttendance: async function (...args) {
      const filters = args.find((a) => a && typeof a === 'object') || {};
      const params = new URLSearchParams();
      if (filters.teacher_id || filters.teacherId) params.append('teacher_id', filters.teacher_id || filters.teacherId);
      if (filters.class_id || filters.classId) params.append('class_id', filters.class_id || filters.classId);
      if (filters.date || filters.attendance_date) params.append('date', normalizeCalendarDate(filters.date || filters.attendance_date));
      if (filters.date_from || filters.dateFrom) params.append('date_from', normalizeCalendarDate(filters.date_from || filters.dateFrom));
      if (filters.date_to || filters.dateTo) params.append('date_to', normalizeCalendarDate(filters.date_to || filters.dateTo));
      if (filters.period !== undefined && filters.period !== null && filters.period !== '') params.append('period', String(filters.period));
      if (filters.status) params.append('status', filters.status);
      if (filters.subject) params.append('subject', filters.subject);
      if (filters.academic_year_id || filters.academicYear) params.append('academic_year_id', filters.academic_year_id || filters.academicYear);
      if (filters.search) params.append('search', String(filters.search).trim());
      if (filters.mode) params.append('mode', String(filters.mode).trim());
      if (filters.page !== undefined && filters.page !== null && filters.page !== '') params.append('page', String(filters.page));
      if (filters.limit !== undefined && filters.limit !== null && filters.limit !== '') params.append('limit', String(filters.limit));
      if (filters.sort_field || filters.sortField) params.append('sort_field', filters.sort_field || filters.sortField);
      if (filters.sort_dir || filters.sortDir) params.append('sort_dir', filters.sort_dir || filters.sortDir);

      const normalizeTeacherRecord = (a) => {
        const ay = a.academic_year || a.academic_year_id || '';
        const normDate = normalizeCalendarDate(a.attendance_date || a.date);
        return {
          ...a,
          attendanceId: a.attendance_id || a.attendanceId,
          teacherId: a.teacher_id || a.teacherId,
          teacherName: a.teacher_name || a.name || a.teacher_id,
          classId: a.class_id || a.classId,
          className: a.class_name || a.class_id,
          academicYear: ay,
          academic_year_id: a.academic_year_id || ay,
          date: normDate,
          attendance_date: normDate,
          period: a.period,
          subject: a.subject,
          materi: a.materi,
          status: a.status,
          note: a.note || '',
          timestamp: a.recorded_at || a.timestamp,
          recordedAt: a.recorded_at || a.recordedAt,
          evidenceUrl: a.evidence_url || a.file_url || ''
        };
      };

      const qs = params.toString();
      const res = await apiFetch(`/attendance/teachers${qs ? '?' + qs : ''}`);

      if (String(filters.mode || '').toLowerCase() === 'grouped') {
        const groupedList = (res.data || []).map((g) => {
          const ay = g.academic_year_id || g.academic_year || '';
          const normDate = normalizeCalendarDate(g.attendance_date || g.date);
          const normRecords = Array.isArray(g.records) ? g.records.map(normalizeTeacherRecord) : [];
          return {
            ...g,
            isGrouped: true,
            date: normDate,
            attendance_date: normDate,
            teacherId: g.teacher_id || g.teacherId,
            teacherName: g.teacher_name || g.name || g.teacher_id,
            classesSummary: g.classes_summary || '-',
            subjectsSummary: g.subjects_summary || '-',
            materiSummary: g.materi_summary || '-',
            academicYear: ay,
            academic_year_id: ay,
            isDailyMode: Boolean(g.is_daily_mode),
            totalPeriods: Number(g.total_periods || normRecords.length || 0),
            hadirCount: Number(g.hadir_count || 0),
            izinCount: Number(g.izin_count || 0),
            sakitCount: Number(g.sakit_count || 0),
            alpaCount: Number(g.alpa_count || 0),
            hasAutoAlpa: Boolean(g.has_auto_alpa),
            hasKoreksi: Boolean(g.has_koreksi),
            hasSusulan: Boolean(g.has_susulan),
            canonicalStatus: g.canonical_status || 'Alpa',
            lastRecordedAt: g.last_recorded_at || '',
            noteSummary: g.note_summary || '',
            attendanceId: g.primary_attendance_id || (normRecords[0] ? normRecords[0].attendanceId : ''),
            records: normRecords
          };
        });
        return { success: true, attendances: groupedList, data: groupedList, pagination: res.pagination || null };
      }

      const list = (res.data || []).map(normalizeTeacherRecord);
      return { success: true, attendances: list, data: list, pagination: res.pagination || null };
    },

    // 33. TeacherAttendance: getTeacherAttendanceById
    getTeacherAttendanceById: async function (id) {
      const res = await apiFetch(`/attendance/teachers/${encodeURIComponent(id)}`);
      const a = res.data;
      const ay = a.academic_year || a.academic_year_id || '';
      const normDate = normalizeCalendarDate(a.attendance_date || a.date);
      const obj = {
        ...a,
        attendanceId: a.attendance_id || a.attendanceId,
        teacherId: a.teacher_id || a.teacherId,
        teacherName: a.teacher_name || a.name,
        classId: a.class_id || a.classId,
        className: a.class_name,
        academicYear: ay,
        academic_year_id: a.academic_year_id || ay,
        date: normDate,
        attendance_date: normDate,
        period: a.period,
        subject: a.subject,
        materi: a.materi,
        status: a.status,
        note: a.note || '',
        timestamp: a.recorded_at || a.timestamp,
        recordedAt: a.recorded_at || a.recordedAt,
        evidenceUrl: a.evidence_url || a.file_url || ''
      };
      return { success: true, attendance: obj };
    },

    // 34. TeacherAttendance: updateTeacherAttendance
    updateTeacherAttendance: async function (data) {
      const id = data.attendanceId || data.attendance_id || data.id;
      const payload = {
        status: data.status,
        subject: data.subject,
        materi: data.materi,
        note: data.note,
        period: data.period !== undefined ? parseInt(data.period, 10) : undefined,
        class_id: data.classId !== undefined ? (data.classId || null) : (data.class_id !== undefined ? (data.class_id || null) : undefined),
        attendance_date: data.date || data.attendance_date,
        apply_to_same_day_auto_alpa: Boolean(data.apply_to_same_day_auto_alpa || data.applyToSameDayAutoAlpa)
      };
      const res = await apiFetch(`/attendance/teachers/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },

    // 35. TeacherAttendance: recordTeacherAttendanceFromResponder (Multi-Hour + Optional Photo for Leave/Admin Manual)
    recordTeacherAttendanceFromResponder: async function (...args) {
      const p = args.find((a) => a && typeof a === 'object' && (a.teacherId || a.teacher_id || a.photoDataUrl || a.photo)) || {};
      const teacherId = p.teacher_id || p.teacherId;
      const classId = p.class_id || p.classId;
      const periods = p.periods;
      const subject = p.subject;
      const materi = p.materi || '';
      const note = p.note || '';
      const status = p.status || 'Hadir';
      const attendanceDate = p.attendance_date || p.attendanceDate;
      const isAdminManual = Boolean(p.is_admin_manual || p.isAdminManual);
      const photoVal = p.photo || p.photoDataUrl;
      let sessionId = p.session_id || p.sessionId || '';

      const isDailyMode = Boolean(
        (Array.isArray(periods) && periods.length === 1 && parseInt(periods[0], 10) === 0) ||
        parseInt(periods, 10) === 0
      );

      if (!sessionId && window.currentResponderSession) {
        sessionId = window.currentResponderSession.sessionId || window.currentResponderSession.session_id || '';
      }

      const needsAutoSession = Boolean(photoVal) || (!isAdminManual && !isDailyMode && status === 'Hadir');
      if (!sessionId && needsAutoSession) {
        try {
          const sessRes = await apiFetch('/responder/sessions', { method: 'POST' });
          sessionId = sessRes.data.session_id;
        } catch (_) {}
      }

      const formData = new FormData();
      formData.append('teacher_id', teacherId);
      if (classId) formData.append('class_id', classId);
      formData.append('subject', subject);
      formData.append('materi', materi);
      formData.append('status', status);
      if (note) formData.append('note', note);
      if (attendanceDate) formData.append('attendance_date', attendanceDate);
      if (sessionId) formData.append('session_id', sessionId);
      if (p.method) formData.append('method', p.method);
      if (isAdminManual) formData.append('is_admin_manual', 'true');

      if (Array.isArray(periods)) {
        formData.append('periods', JSON.stringify(periods));
      } else if (periods !== undefined) {
        formData.append('periods', String(periods));
      }

      if (photoVal instanceof Blob) {
        formData.append('photo', photoVal, 'evidence.jpg');
      } else if (typeof photoVal === 'string' && photoVal.startsWith('data:image/')) {
        const blob = dataURLtoBlob(photoVal);
        if (blob) {
          formData.append('photo', blob, 'evidence.jpg');
        }
      }

      const res = await apiFetch('/attendance/teachers', {
        method: 'POST',
        body: formData
      });
      return { success: true, message: res.message, data: res.data };
    },

    // 35b. TeacherAttendance: createTeacherAttendance (Admin Susulan / Manual & Guru Leave)
    createTeacherAttendance: async function (data) {
      return this.recordTeacherAttendanceFromResponder(data);
    },

    // 35c. TeacherAttendance: runTeacherAutoAlpa (Admin on-demand Auto-Alpa sweep)
    runTeacherAutoAlpa: async function (payload = {}) {
      const res = await apiFetch('/attendance/teachers/auto-alpa', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    // 35d. TeacherAttendance: getTeacherAutoAlpaConfig
    getTeacherAutoAlpaConfig: async function () {
      const res = await apiFetch('/attendance/teachers/auto-alpa/config', {
        method: 'GET'
      });
      return { success: true, data: res.data };
    },

    // 35e. TeacherAttendance: updateTeacherAutoAlpaConfig
    updateTeacherAutoAlpaConfig: async function (payload = {}) {
      const res = await apiFetch('/attendance/teachers/auto-alpa/config', {
        method: 'PUT',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    // 36. Responder: createResponderSession
    createResponderSession: async function (token) {
      const res = await apiFetch('/responder/sessions', { method: 'POST' });
      const opId = res.data.operator_id || res.data.username || res.data.operator_user_id || res.data.created_by;
      return {
        success: true,
        sessionId: res.data.session_id,
        session: {
          sessionId: res.data.session_id,
          session_id: res.data.session_id,
          operatorId: opId,
          operator_id: opId,
          operatorUserId: res.data.operator_user_id,
          operatorName: res.data.operator_name,
          status: res.data.status,
          created_at: res.data.created_at
        }
      };
    },

    // 37. Responder: finishResponderSession
    finishResponderSession: async function (token, sessionId) {
      const sId = sessionId || token;
      const res = await apiFetch(`/responder/sessions/${encodeURIComponent(sId)}/finish`, { method: 'POST' });
      return { success: true, message: res.message, session: res.data };
    },

    // 38. Responder: cancelResponderSession
    cancelResponderSession: async function (token, sessionId) {
      const sId = sessionId || token;
      const res = await apiFetch(`/responder/sessions/${encodeURIComponent(sId)}/cancel`, { method: 'POST' });
      return { success: true, message: res.message, session: res.data };
    },

    // 39. Evidence: getTeacherPhotoEvidenceByDate
    getTeacherPhotoEvidenceByDate: async function (token, date) {
      const d = date || token;
      const res = await apiFetch(`/attendance/teachers?date=${encodeURIComponent(d)}`);
      const attendances = res.data || [];
      const records = attendances.map((a) => {
        const hasPhoto = Boolean(a.file_id || a.evidence_id || a.file_url);
        const nikDisplay = (a.nik && a.nik !== '-') ? a.nik : ((a.nip && a.nip !== '-') ? a.nip : ((a.nuptk && a.nuptk !== '-') ? a.nuptk : '-'));
        return {
          attendanceId: a.attendance_id,
          teacherId: a.teacher_id,
          teacherName: a.teacher_name || a.name || a.teacher_id,
          nik: nikDisplay,
          classId: a.class_id,
          className: a.class_name || a.class_id,
          period: a.period,
          date: normalizeCalendarDate(a.attendance_date || a.date),
          subject: a.subject,
          materi: a.materi,
          status: a.status,
          timestamp: a.recorded_at || a.timestamp || null,
          recordedAt: a.recorded_at || null,
          hasPhoto: hasPhoto,
          evidencePurgedAt: a.evidence_purged_at || null,
          fileId: a.file_id || a.evidence_id || null,
          fileUrl: a.file_url || null,
          evidenceId: a.evidence_id || null
        };
      });
      return {
        success: true,
        records: records,
        evidences: records
      };
    },

    // 40. Evidence: getTeacherPhotoDetail
    getTeacherPhotoDetail: async function (token, attendanceId) {
      const attId = attendanceId || token;
      const res = await apiFetch(`/evidences/attendance/${encodeURIComponent(attId)}`);
      const evidence = res.data;
      if (!evidence || !evidence.file_id) {
        return {
          success: false,
          message: 'Bukti foto tidak ditemukan untuk presensi ini.',
          evidence: null,
          photoDataUrl: ''
        };
      }
      return {
        success: true,
        photoDataUrl: `/api/v1/evidences/file/${evidence.file_id}`,
        evidence: evidence
      };
    },

    // 41. Dashboard: getDashboardData
    getDashboardData: async function (token, date) {
      const q = date ? `?date=${encodeURIComponent(date)}` : '';
      let currentUser = null;
      try {
        const meRes = await apiFetch('/auth/me');
        currentUser = meRes.data.user;
      } catch (_) {}

      const res = await apiFetch(`/dashboard${q}`);
      const d = res.data || {};
      const counts = d.counts || {};
      const att = d.student_attendance || {};

      return {
        success: true,
        data: d,
        user: {
          name: currentUser ? (currentUser.full_name || currentUser.username) : 'User SIMATA',
          full_name: currentUser ? (currentUser.full_name || currentUser.username) : 'User SIMATA',
          username: currentUser ? currentUser.username : '',
          role: currentUser ? currentUser.role : 'Guru',
          teacher_id: currentUser ? (currentUser.teacher_id || null) : null,
          teacherId: currentUser ? (currentUser.teacher_id || null) : null
        },
        statistics: {
          students: counts.students || 0,
          teachers: counts.teachers || 0,
          classes: counts.classes || 0,
          attendance: att.hadir || att.total_recorded || 0
        },
        ...d
      };
    },

    // 42. Chatbot: sendChatbotMessage
    sendChatbotMessage: async function (token, prompt, opts) {
      const p = typeof prompt === 'string' ? prompt : (token || '');
      const res = await apiFetch('/chatbot/message', {
        method: 'POST',
        body: JSON.stringify({ message: p })
      });
      return {
        success: true,
        reply: res.data.reply,
        response: res.data.reply,
        hasData: res.data.has_data || false,
        ...res.data
      };
    },

    // 43. Grades & Assessments (BUG 74 — ASTS / ASAS SIMATA & Portal RDM)
    getGradesOverview: async function (params = {}) {
      const qs = new URLSearchParams();
      if (params && params.academic_year_id) qs.set('academic_year_id', params.academic_year_id);
      if (params && params.assessment_type) qs.set('assessment_type', params.assessment_type);
      if (params && params.class_id) qs.set('class_id', params.class_id);
      const qStr = qs.toString();
      const res = await apiFetch('/grades/overview' + (qStr ? '?' + qStr : ''));
      return { success: true, data: res.data };
    },
    getStudentKhs: async function (studentId, params = {}) {
      const qs = new URLSearchParams();
      if (params && params.academic_year_id) qs.set('academic_year_id', params.academic_year_id);
      if (params && params.assessment_type) qs.set('assessment_type', params.assessment_type);
      const qStr = qs.toString();
      const res = await apiFetch(`/grades/student/${encodeURIComponent(studentId)}/khs` + (qStr ? '?' + qStr : ''));
      return { success: true, data: res.data };
    },
    saveBatchGrades: async function (payload = {}) {
      const res = await apiFetch('/grades/batch', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },
    getGradeAuditLogs: async function (params = {}) {
      const qs = new URLSearchParams();
      if (params && params.academic_year_id) qs.set('academic_year_id', params.academic_year_id);
      if (params && params.assessment_type && params.assessment_type !== 'ALL') qs.set('assessment_type', params.assessment_type);
      if (params && params.class_id && params.class_id !== 'ALL') qs.set('class_id', params.class_id);
      if (params && params.subject_code && params.subject_code !== 'ALL') qs.set('subject_code', params.subject_code);
      if (params && params.actor_role && params.actor_role !== 'ALL') qs.set('actor_role', params.actor_role);
      if (params && params.is_post_publish) qs.set('is_post_publish', 'true');
      if (params && params.search) qs.set('search', params.search);
      if (params && params.limit) qs.set('limit', String(params.limit));
      const qStr = qs.toString();
      const res = await apiFetch('/grades/audit-logs' + (qStr ? '?' + qStr : ''));
      return { success: true, data: res.data || {} };
    },
    updateSubjectKkm: async function (payload = {}) {
      const res = await apiFetch('/grades/kkm', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },
    updateGradesPublication: async function (payload = {}) {
      const res = await apiFetch('/grades/publish', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },
    updateStudentGradeNote: async function (payload = {}) {
      const res = await apiFetch('/grades/student-note', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },
    updateGradesPortalSettings: async function (payload = {}) {
      const res = await apiFetch('/grades/portal-settings', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },
    seedAstsGanjilGrades: async function () {
      const res = await apiFetch('/grades/seed-asts-ganjil', {
        method: 'POST',
        body: JSON.stringify({})
      });
      return { success: true, message: res.message, data: res.data };
    },
    getGradesAcademicYears: async function () {
      const res = await apiFetch('/grades/academic-years');
      return { success: true, data: res.data };
    },
    createGradesAcademicYear: async function (payload = {}) {
      const res = await apiFetch('/grades/academic-years', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },
    setGradesYearArchive: async function (payload = {}) {
      const res = await apiFetch('/grades/academic-years/archive', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },
    activateGradesAcademicYear: async function (payload = {}) {
      const res = await apiFetch('/grades/academic-years/activate', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },
    getGrades: async function (filters) {
      const res = await this.getGradesOverview(filters || {});
      return { success: true, grades: (res.data && res.data.matrix) || [], data: res.data };
    },
    getGradeById: async function () {
      return { success: false, message: 'Gunakan getGradesOverview atau getStudentKhs.' };
    },
    createGrade: async function (payload) {
      return this.saveBatchGrades(payload);
    },
    updateGrade: async function (payload) {
      return this.saveBatchGrades(payload);
    },

    // 42. Profile Photos: FEATURE 01
    getStudentPhotoBlob: async function (studentId, options = {}) {
      return fetchProfilePhotoBlob('students', 'siswa', studentPhotoBlobCache, studentId, options);
    },

    getTeacherPhotoBlob: async function (teacherId, options = {}) {
      return fetchProfilePhotoBlob('teachers', 'guru', teacherPhotoBlobCache, teacherId, options);
    },

    getStudentPhotoMeta: async function (studentId) {
      try {
        const res = await apiFetch(`/students/${encodeURIComponent(studentId)}/photo/meta`);
        return { success: true, data: res.data };
      } catch (err) {
        return { success: false, data: null };
      }
    },

    getTeacherPhotoMeta: async function (teacherId) {
      try {
        const res = await apiFetch(`/teachers/${encodeURIComponent(teacherId)}/photo/meta`);
        return { success: true, data: res.data };
      } catch (err) {
        return { success: false, data: null };
      }
    },

    updateStudentPhotoFraming: async function (studentId, framing) {
      const res = await apiFetch(`/students/${encodeURIComponent(studentId)}/photo/framing`, {
        method: 'PATCH',
        body: JSON.stringify({
          crop_scale: framing.crop_scale,
          crop_position_x: framing.crop_position_x,
          crop_position_y: framing.crop_position_y
        })
      });
      return { success: true, message: res.message, data: res.data };
    },

    updateTeacherPhotoFraming: async function (teacherId, framing) {
      const res = await apiFetch(`/teachers/${encodeURIComponent(teacherId)}/photo/framing`, {
        method: 'PATCH',
        body: JSON.stringify({
          crop_scale: framing.crop_scale,
          crop_position_x: framing.crop_position_x,
          crop_position_y: framing.crop_position_y
        })
      });
      return { success: true, message: res.message, data: res.data };
    },

    uploadStudentPhoto: async function (studentId, fileOrBlob, cropData = null) {
      const formData = new FormData();
      formData.append('photo', fileOrBlob, (fileOrBlob && fileOrBlob.name) || 'photo.jpg');
      if (cropData) {
        if (cropData.crop_scale !== undefined) formData.append('crop_scale', cropData.crop_scale);
        if (cropData.crop_position_x !== undefined) formData.append('crop_position_x', cropData.crop_position_x);
        if (cropData.crop_position_y !== undefined) formData.append('crop_position_y', cropData.crop_position_y);
      }
      const res = await apiFetch(`/students/${encodeURIComponent(studentId)}/photo`, {
        method: 'POST',
        body: formData
      });
      clearEntityPhotoCache(studentPhotoBlobCache, studentId);
      return { success: true, message: res.message, data: res.data };
    },

    uploadTeacherPhoto: async function (teacherId, fileOrBlob, cropData = null) {
      const formData = new FormData();
      formData.append('photo', fileOrBlob, (fileOrBlob && fileOrBlob.name) || 'photo.jpg');
      if (cropData) {
        if (cropData.crop_scale !== undefined) formData.append('crop_scale', cropData.crop_scale);
        if (cropData.crop_position_x !== undefined) formData.append('crop_position_x', cropData.crop_position_x);
        if (cropData.crop_position_y !== undefined) formData.append('crop_position_y', cropData.crop_position_y);
      }
      const res = await apiFetch(`/teachers/${encodeURIComponent(teacherId)}/photo`, {
        method: 'POST',
        body: formData
      });
      clearEntityPhotoCache(teacherPhotoBlobCache, teacherId);
      return { success: true, message: res.message, data: res.data };
    },

    downloadStudentPhoto: async function (studentId, studentName) {
      const token = getStoredToken();
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await window.fetch(`${API_BASE}/students/${encodeURIComponent(studentId)}/photo?download=1`, {
        method: 'GET',
        headers
      });
      if (!res.ok) throw new Error(`Gagal mengunduh pasfoto siswa (HTTP ${res.status})`);
      const disposition = res.headers.get('content-disposition') || '';
      let filename = `pasfoto_${studentId}.jpg`;
      const match = disposition.match(/filename="?([^";]+)"?/);
      if (match && match[1]) filename = match[1];
      const blob = await res.blob();
      const objUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(objUrl);
      }, 300);
      return { success: true, filename };
    },

    downloadTeacherPhoto: async function (teacherId, teacherName) {
      const token = getStoredToken();
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await window.fetch(`${API_BASE}/teachers/${encodeURIComponent(teacherId)}/photo?download=1`, {
        method: 'GET',
        headers
      });
      if (!res.ok) throw new Error(`Gagal mengunduh pasfoto guru (HTTP ${res.status})`);
      const disposition = res.headers.get('content-disposition') || '';
      let filename = `pasfoto_${teacherId}.jpg`;
      const match = disposition.match(/filename="?([^";]+)"?/);
      if (match && match[1]) filename = match[1];
      const blob = await res.blob();
      const objUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(objUrl);
      }, 300);
      return { success: true, filename };
    },

    deleteStudentPhoto: async function (studentId) {
      const res = await apiFetch(`/students/${encodeURIComponent(studentId)}/photo`, {
        method: 'DELETE'
      });
      clearEntityPhotoCache(studentPhotoBlobCache, studentId);
      return { success: true, message: res.message };
    },

    deleteTeacherPhoto: async function (teacherId) {
      const res = await apiFetch(`/teachers/${encodeURIComponent(teacherId)}/photo`, {
        method: 'DELETE'
      });
      clearEntityPhotoCache(teacherPhotoBlobCache, teacherId);
      return { success: true, message: res.message };
    },

    // ----------------------------------------------------
    // FEATURE 005-B: KEUANGAN (Fee Categories & Invoices)
    // ----------------------------------------------------
    getFeeCategories: async function (...args) {
      const params = args.find((a) => a && typeof a === 'object') || {};
      const qs = new URLSearchParams(params).toString();
      const res = await apiFetch(`/finance/fee-categories${qs ? '?' + qs : ''}`);
      return { success: true, data: res.data };
    },

    createFeeCategory: async function (...args) {
      const data = args.find((a) => a && typeof a === 'object') || {};
      const res = await apiFetch('/finance/fee-categories', {
        method: 'POST',
        body: JSON.stringify(data)
      });
      return { success: true, message: res.message, data: res.data };
    },

    updateFeeCategory: async function (id, data) {
      const res = await apiFetch(`/finance/fee-categories/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
      return { success: true, message: res.message, data: res.data };
    },

    toggleFeeCategoryStatus: async function (id, isActive) {
      const res = await apiFetch(`/finance/fee-categories/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: isActive })
      });
      return { success: true, message: res.message, data: res.data };
    },

    previewInvoices: async function (payload) {
      const res = await apiFetch('/finance/invoices/preview', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { success: true, data: res.data };
    },

    generateInvoices: async function (payload) {
      const res = await apiFetch('/finance/invoices/generate', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },

    getInvoices: async function (params = {}) {
      const qs = new URLSearchParams(params).toString();
      const res = await apiFetch(`/finance/invoices${qs ? '?' + qs : ''}`);
      return { success: true, data: res.data };
    },

    getInvoiceById: async function (id) {
      const res = await apiFetch(`/finance/invoices/${encodeURIComponent(id)}`);
      return { success: true, data: res.data };
    },

    cancelInvoice: async function (id, reason) {
      const res = await apiFetch(`/finance/invoices/${encodeURIComponent(id)}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ cancellation_reason: reason })
      });
      return { success: true, message: res.message, data: res.data };
    },

    getStudentInvoicesSummary: async function (studentId) {
      const res = await apiFetch(`/finance/invoices/students/${encodeURIComponent(studentId)}/summary`);
      return { success: true, data: res.data };
    },

    // =========================================================================
    // FEATURE 005-C: PAYMENTS & RECEIPTS
    // =========================================================================
    recordPayment: async function (payload, file = null) {
      let body;
      if (payload instanceof FormData) {
        body = payload;
      } else if (file) {
        body = new FormData();
        Object.entries(payload).forEach(([k, v]) => {
          if (v !== undefined && v !== null) {
            body.append(k, typeof v === 'object' ? JSON.stringify(v) : v);
          }
        });
        body.append('file', file);
      } else {
        body = JSON.stringify(payload);
      }

      const res = await apiFetch('/finance/payments', {
        method: 'POST',
        body
      });
      return { success: true, message: res.message, data: res.data };
    },

    getPayments: async function (params = {}) {
      const qs = new URLSearchParams(params).toString();
      const res = await apiFetch(`/finance/payments${qs ? '?' + qs : ''}`);
      return { success: true, data: res.data, pagination: res.pagination };
    },

    getPaymentById: async function (id) {
      const res = await apiFetch(`/finance/payments/${encodeURIComponent(id)}`);
      return { success: true, data: res.data };
    },

    allocatePayment: async function (id, allocations) {
      const res = await apiFetch(`/finance/payments/${encodeURIComponent(id)}/allocate`, {
        method: 'POST',
        body: JSON.stringify({ allocations })
      });
      return { success: true, message: res.message, data: res.data };
    },

    updatePayment: async function (id, payload) {
      const res = await apiFetch(`/finance/payments/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },

    voidPayment: async function (id, reason) {
      const res = await apiFetch(`/finance/payments/${encodeURIComponent(id)}/void`, {
        method: 'PATCH',
        body: JSON.stringify({ reason })
      });
      return { success: true, message: res.message, data: res.data };
    },

    getPaymentReceipt: async function (id) {
      const res = await apiFetch(`/finance/payments/${encodeURIComponent(id)}/receipt`);
      return { success: true, data: res.data };
    },

    // =========================================================================
    // FEATURE 005-C.1: FINANCE DASHBOARD, SETTINGS, AUDIT, & PARENT MAPPING
    // =========================================================================
    getFinanceOverview: async function () {
      const res = await apiFetch('/finance/dashboard/overview');
      return { success: true, data: res.data };
    },

    getFinanceAuditLogs: async function (params = {}) {
      const qs = new URLSearchParams(params).toString();
      const res = await apiFetch(`/finance/dashboard/audit-logs${qs ? '?' + qs : ''}`);
      return { success: true, data: res.data, pagination: res.pagination };
    },

    getFinanceSettings: async function () {
      const res = await apiFetch('/finance/settings');
      return { success: true, data: res.data };
    },

    updateFinanceSettings: async function (payload) {
      const res = await apiFetch('/finance/settings', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },

    getParentsList: async function (params = {}) {
      const qs = new URLSearchParams(params).toString();
      const res = await apiFetch(`/finance/parents${qs ? '?' + qs : ''}`);
      return { success: true, data: res.data };
    },

    linkParentStudent: async function (payload) {
      const res = await apiFetch('/finance/parents/link-student', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data };
    },

    unlinkParentStudent: async function (userId, studentId) {
      const res = await apiFetch(`/finance/parents/${encodeURIComponent(userId)}/unlink-student/${encodeURIComponent(studentId)}`, {
        method: 'DELETE'
      });
      return { success: true, message: res.message, data: res.data };
    },

    // 42. Evidence Storage & Retention Management (BUG 53)
    getEvidenceStorageOverview: async function () {
      const res = await apiFetch('/evidences/storage/overview');
      return { success: true, data: res.data };
    },

    updateEvidenceRetention: async function (retentionDays) {
      const res = await apiFetch('/evidences/storage/retention', {
        method: 'PUT',
        body: JSON.stringify({ retention_days: Number(retentionDays) })
      });
      return { success: true, message: res.message, data: res.data };
    },

    previewEvidenceCleanup: async function (payload) {
      const res = await apiFetch('/evidences/storage/cleanup/preview', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, data: res.data };
    },

    executeEvidenceCleanup: async function (payload) {
      const res = await apiFetch('/evidences/storage/cleanup', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    getAcademicReports: async function (params) {
      const p = params || {};
      const query = new URLSearchParams();
      if (p.preset) query.append('preset', p.preset);
      if (p.startDate) query.append('startDate', p.startDate);
      if (p.endDate) query.append('endDate', p.endDate);
      if (p.classId) query.append('classId', p.classId);
      const qs = query.toString();
      const res = await apiFetch('/reports/academic' + (qs ? '?' + qs : ''));
      return { success: true, data: res.data };
    },

    getStudentTazirHistory: async function (studentId) {
      const res = await apiFetch('/reports/tazir/' + encodeURIComponent(studentId));
      return { success: true, data: res.data };
    },

    recordStudentTazir: async function (payload) {
      const res = await apiFetch('/reports/tazir', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    deleteStudentTazir: async function (tazirId) {
      const res = await apiFetch('/reports/tazir/' + encodeURIComponent(tazirId), {
        method: 'DELETE'
      });
      return { success: true, message: res.message, data: res.data };
    },

    // ========================================================
    // JADWAL PELAJARAN (SCHEDULES & TIMETABLE MANAGEMENT)
    // ========================================================
    getScheduleOverview: async function (params = {}) {
      const qs = new URLSearchParams();
      if (params && params.academic_year_id) qs.set('academic_year_id', params.academic_year_id);
      if (params && params.semester) qs.set('semester', params.semester);
      const qStr = qs.toString();
      const res = await apiFetch('/schedules/overview' + (qStr ? '?' + qStr : ''));
      return { success: true, data: res.data };
    },

    getScheduleActiveNow: async function (params = {}) {
      const qs = new URLSearchParams();
      if (params && params.teacher_id) qs.set('teacher_id', params.teacher_id);
      if (params && params.day_of_week !== undefined && params.day_of_week !== null && params.day_of_week !== '') qs.set('day_of_week', String(params.day_of_week));
      if (params && params.time_wib) qs.set('time_wib', params.time_wib);
      if (params && params.date) qs.set('date', params.date);
      const qStr = qs.toString();
      const res = await apiFetch('/schedules/now' + (qStr ? '?' + qStr : ''));
      return { success: true, data: res.data };
    },

    upsertScheduleSlot: async function (payload) {
      const res = await apiFetch('/schedules/slots/upsert', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    clearScheduleCell: async function (payload) {
      const res = await apiFetch('/schedules/slots/clear', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    deleteScheduleSlot: async function (scheduleId) {
      const res = await apiFetch('/schedules/slots/' + encodeURIComponent(scheduleId), {
        method: 'DELETE'
      });
      return { success: true, message: res.message, data: res.data };
    },

    upsertScheduleSubject: async function (payload) {
      const res = await apiFetch('/schedules/subjects', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    deleteScheduleSubject: async function (subjectId) {
      const res = await apiFetch('/schedules/subjects/' + encodeURIComponent(subjectId), {
        method: 'DELETE'
      });
      return { success: true, message: res.message, data: res.data };
    },

    updateSchedulePeriods: async function (payload) {
      const res = await apiFetch('/schedules/periods', {
        method: 'PUT',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    updateTeacherScheduleCode: async function (payload) {
      const res = await apiFetch('/schedules/teacher-codes', {
        method: 'PUT',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    copyScheduleSemester: async function (payload) {
      const res = await apiFetch('/schedules/copy', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    importScheduleRows: async function (payload) {
      const res = await apiFetch('/schedules/import', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    seedDefaultSchedule: async function (payload) {
      const res = await apiFetch('/schedules/seed-default', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data };
    },

    // KTS (Kartu Tanda Siswa / Kartu Pelajar) Studio & Two-Way Excel Sync (BUG 65)
    downloadKtsTemplate: async function (classId) {
      const token = getStoredToken();
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const qs = classId ? `?class_id=${encodeURIComponent(classId)}` : '';
      const res = await window.fetch(`${API_BASE}/students/kts/template${qs}`, {
        method: 'GET',
        headers
      });
      if (!res.ok) {
        let msg = `Gagal mengunduh template KTS (HTTP ${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson && errJson.message) msg = errJson.message;
        } catch (_) {}
        throw new Error(msg);
      }
      const disposition = res.headers.get('content-disposition') || '';
      let filename = 'Template_Data_KTS_SIMATA.xlsx';
      const match = disposition.match(/filename="?([^";]+)"?/);
      if (match && match[1]) filename = match[1];
      const blob = await res.blob();
      const objUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(objUrl);
      }, 350);
      return { success: true, filename };
    },

    importKtsExcel: async function (fileOrRows) {
      const isBlob = typeof Blob !== 'undefined' && fileOrRows instanceof Blob;
      if (isBlob) {
        const formData = new FormData();
        formData.append('file', fileOrRows, fileOrRows.name || 'data_kts.xlsx');
        const res = await apiFetch('/students/kts/import', {
          method: 'POST',
          body: formData
        });
        return { success: true, message: res.message, data: res.data };
      }
      const rowsPayload = Array.isArray(fileOrRows)
        ? { rows: fileOrRows }
        : { rows: (fileOrRows && Array.isArray(fileOrRows.rows)) ? fileOrRows.rows : [] };
      const res = await apiFetch('/students/kts/import', {
        method: 'POST',
        body: JSON.stringify(rowsPayload)
      });
      return { success: true, message: res.message, data: res.data };
    },

    getKtsSettings: async function () {
      const res = await apiFetch('/students/kts/settings');
      return { success: true, data: res.data || {} };
    },

    updateKtsSettings: async function (settings) {
      const res = await apiFetch('/students/kts/settings', {
        method: 'PUT',
        body: JSON.stringify(settings || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    // =========================================================================
    // SMART NOTIFICATION CENTER & ALERTS (BUG 66)
    // =========================================================================
    getNotificationsFeed: async function (params = {}) {
      const qs = new URLSearchParams();
      if (params && params.date) qs.set('date', params.date);
      if (params && params.time_wib) qs.set('time_wib', params.time_wib);
      if (params && params.day_of_week !== undefined && params.day_of_week !== null && params.day_of_week !== '') {
        qs.set('day_of_week', String(params.day_of_week));
      }
      const query = qs.toString() ? `?${qs.toString()}` : '';
      const res = await apiFetch(`/notifications${query}`);
      return { success: true, data: res.data || {} };
    },

    getNotificationSettings: async function () {
      const res = await apiFetch('/notifications/settings');
      return { success: true, data: res.data || {} };
    },

    updateNotificationSettings: async function (settings) {
      const res = await apiFetch('/notifications/settings', {
        method: 'PUT',
        body: JSON.stringify(settings || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    createNotificationBroadcast: async function (payload) {
      const res = await apiFetch('/notifications/broadcasts', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    deleteNotificationBroadcast: async function (broadcastId) {
      const res = await apiFetch(`/notifications/broadcasts/${encodeURIComponent(broadcastId)}`, {
        method: 'DELETE'
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    logNotificationEvent: async function (payload) {
      const res = await apiFetch('/notifications/events', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, data: res.data || {} };
    },

    // 44. Global Flexible Print Settings
    getPrintSettings: async function () {
      const res = await apiFetch('/print-settings');
      return { success: true, data: res.data || {} };
    },
    updatePrintSettings: async function (payload = {}) {
      const res = await apiFetch('/print-settings', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      return { success: true, message: res.message, data: res.data || {} };
    },
    exportFormattedExcel: async function (payload = {}) {
      const token = getStoredToken();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await window.fetch(`${API_BASE}/print-settings/export-xlsx`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload || {})
      });
      if (!res.ok) {
        let msg = `Gagal mengekspor Excel .xlsx (HTTP ${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson && errJson.message) msg = errJson.message;
        } catch (_) {}
        throw new Error(msg);
      }
      const disposition = res.headers.get('content-disposition') || '';
      let filename = (payload && payload.filename) ? String(payload.filename) : 'Laporan_SIMATA.xlsx';
      const match = disposition.match(/filename="?([^";]+)"?/);
      if (match && match[1]) filename = match[1];
      if (!filename.toLowerCase().endsWith('.xlsx')) filename += '.xlsx';
      const blob = await res.blob();
      const objUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        window.URL.revokeObjectURL(objUrl);
      }, 350);
      return { success: true, filename };
    },

    // 45. Student Achievements (SMT-PRESTASI-001)
    getAchievementsOverview: async function (filters = {}) {
      const f = filters && typeof filters === 'object' ? filters : {};
      const params = new URLSearchParams();
      if (f.academic_year_id) params.append('academic_year_id', f.academic_year_id);
      if (f.class_id) params.append('class_id', f.class_id);
      if (f.student_id) params.append('student_id', f.student_id);
      if (f.coach_teacher_id) params.append('coach_teacher_id', f.coach_teacher_id);
      if (f.category) params.append('category', f.category);
      if (f.level) params.append('level', f.level);
      if (f.search) params.append('search', f.search);
      const qs = params.toString();
      const res = await apiFetch(`/achievements/overview${qs ? '?' + qs : ''}`);
      return { success: true, data: res.data || {} };
    },

    getStudentAchievements: async function (studentId, filters = {}) {
      const f = filters && typeof filters === 'object' ? filters : {};
      const params = new URLSearchParams();
      if (f.academic_year_id) params.append('academic_year_id', f.academic_year_id);
      const qs = params.toString();
      const res = await apiFetch(`/achievements/student/${encodeURIComponent(studentId)}${qs ? '?' + qs : ''}`);
      return { success: true, data: res.data || {} };
    },

    createAchievement: async function (payloadOrFormData) {
      const isForm = typeof FormData !== 'undefined' && payloadOrFormData instanceof FormData;
      const res = await apiFetch('/achievements', {
        method: 'POST',
        body: isForm ? payloadOrFormData : JSON.stringify(payloadOrFormData || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    updateAchievement: async function (achievementId, payloadOrFormData) {
      const isForm = typeof FormData !== 'undefined' && payloadOrFormData instanceof FormData;
      const res = await apiFetch(`/achievements/${encodeURIComponent(achievementId)}`, {
        method: 'PUT',
        body: isForm ? payloadOrFormData : JSON.stringify(payloadOrFormData || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    deleteAchievement: async function (achievementId) {
      const res = await apiFetch(`/achievements/${encodeURIComponent(achievementId)}`, {
        method: 'DELETE'
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    fetchAchievementCertificateBlob: async function (achievementId) {
      const token = getStoredToken();
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await window.fetch(`${API_BASE}/achievements/${encodeURIComponent(achievementId)}/certificate`, {
        method: 'GET',
        headers
      });
      if (!res.ok) {
        let msg = `Gagal memuat sertifikat prestasi (HTTP ${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson && errJson.message) msg = errJson.message;
        } catch (_) {}
        throw new Error(msg);
      }
      const disposition = res.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="?([^";]+)"?/);
      const filename = match && match[1] ? match[1] : `Sertifikat_${achievementId}`;
      const contentType = res.headers.get('content-type') || 'application/octet-stream';
      const blob = await res.blob();
      return { blob, contentType, filename };
    },

    // 46. Academic Calendar (SMT-KALENDER-001)
    getCalendarOverview: async function (filters = {}) {
      const f = filters && typeof filters === 'object' ? filters : {};
      const params = new URLSearchParams();
      if (f.academic_year_id) params.append('academic_year_id', f.academic_year_id);
      if (f.year) params.append('year', String(f.year));
      if (f.month) params.append('month', String(f.month));
      if (f.category) params.append('category', f.category);
      if (f.search) params.append('search', f.search);
      if (f.include_achievements !== undefined) {
        params.append('include_achievements', String(f.include_achievements));
      }
      const qs = params.toString();
      const res = await apiFetch(`/calendar/overview${qs ? '?' + qs : ''}`);
      return { success: true, data: res.data || {} };
    },

    createCalendarEvent: async function (payload = {}) {
      const res = await apiFetch('/calendar', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    updateCalendarEvent: async function (eventId, payload = {}) {
      const res = await apiFetch(`/calendar/${encodeURIComponent(eventId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    deleteCalendarEvent: async function (eventId) {
      const res = await apiFetch(`/calendar/${encodeURIComponent(eventId)}`, {
        method: 'DELETE'
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    seedCalendarTemplate: async function (payload = {}) {
      const res = await apiFetch('/calendar/seed-template', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    getCalendarDayPolicy: async function (date = null) {
      const qs = date ? `?date=${encodeURIComponent(normalizeCalendarDate(date))}` : '';
      const res = await apiFetch(`/calendar/day-policy${qs}`);
      return { success: true, data: res.data || {} };
    },

    quickDailyCalendarOverride: async function (payload = {}) {
      const res = await apiFetch('/calendar/quick-daily-override', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    // SMT-PRESENSI-005: Monthly Summary & Academic Year Archives
    getAttendanceArchiveYears: async function () {
      const res = await apiFetch('/attendance/archives/years');
      return { success: true, data: Array.isArray(res.data) ? res.data : [] };
    },

    getAttendanceArchiveOverview: async function () {
      const res = await apiFetch('/attendance/archives/overview');
      return { success: true, data: res.data || {} };
    },

    getAttendanceMonthlySummaryDetail: async function (params = {}) {
      const qs = new URLSearchParams();
      if (params.academic_year_id || params.academicYearId) qs.append('academic_year_id', params.academic_year_id || params.academicYearId);
      if (params.month) qs.append('month', params.month);
      if (params.type) qs.append('type', params.type);
      if (params.class_id || params.classId) qs.append('class_id', params.class_id || params.classId);
      const res = await apiFetch(`/attendance/archives/monthly-detail?${qs.toString()}`);
      return { success: true, data: res.data || {} };
    },

    rebuildAttendanceMonthlySummary: async function (payload = {}) {
      const res = await apiFetch('/attendance/archives/rebuild', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    archiveAttendanceAcademicYear: async function (academicYearId, payload = {}) {
      const res = await apiFetch(`/attendance/archives/years/${encodeURIComponent(academicYearId)}/archive`, {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    unarchiveAttendanceAcademicYear: async function (academicYearId) {
      const res = await apiFetch(`/attendance/archives/years/${encodeURIComponent(academicYearId)}/unarchive`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    // 47. PKG — Penilaian Kinerja Guru (SMT-PKG-001)
    getPkgCatalog: async function () {
      const res = await apiFetch('/pkg/catalog');
      return { success: true, data: res.data || {} };
    },

    getPkgOverview: async function (filters = {}) {
      const f = filters && typeof filters === 'object' ? filters : {};
      const qs = new URLSearchParams();
      if (f.academic_year_id) qs.append('academic_year_id', f.academic_year_id);
      if (f.primary_type) qs.append('primary_type', f.primary_type);
      if (f.additional_role) qs.append('additional_role', f.additional_role);
      if (f.assessment_kind) qs.append('assessment_kind', f.assessment_kind);
      if (f.status) qs.append('status', f.status);
      if (f.search) qs.append('search', f.search);
      const queryStr = qs.toString();
      const res = await apiFetch(`/pkg/overview${queryStr ? '?' + queryStr : ''}`);
      return { success: true, data: res.data || {} };
    },

    getPkgSettings: async function (academicYearId = '') {
      const qs = academicYearId ? `?academic_year_id=${encodeURIComponent(academicYearId)}` : '';
      const res = await apiFetch(`/pkg/settings${qs}`);
      return { success: true, data: res.data || {} };
    },

    savePkgSettings: async function (payload = {}) {
      const res = await apiFetch('/pkg/settings', {
        method: 'PUT',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    createPkgAssessment: async function (payload = {}) {
      const res = await apiFetch('/pkg/assessments', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    getPkgAssessmentDetail: async function (pkgId) {
      const res = await apiFetch(`/pkg/assessments/${encodeURIComponent(pkgId)}`);
      return { success: true, data: res.data || {} };
    },

    updatePkgAssessment: async function (pkgId, payload = {}) {
      const res = await apiFetch(`/pkg/assessments/${encodeURIComponent(pkgId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload || {})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    finalizePkgAssessment: async function (pkgId) {
      const res = await apiFetch(`/pkg/assessments/${encodeURIComponent(pkgId)}/finalize`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    reopenPkgAssessment: async function (pkgId) {
      const res = await apiFetch(`/pkg/assessments/${encodeURIComponent(pkgId)}/reopen`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      return { success: true, message: res.message, data: res.data || {} };
    },

    deletePkgAssessment: async function (pkgId) {
      const res = await apiFetch(`/pkg/assessments/${encodeURIComponent(pkgId)}`, {
        method: 'DELETE'
      });
      return { success: true, message: res.message, data: res.data || {} };
    }
  };

  /**
   * Dual-mode client proxy supporting:
   * 1. .withSuccessHandler(cb).withFailureHandler(errCb).method(...args)
   * 2. direct Promise calls: await simataClient.method(...args)
   */
  function createProxy(successHandler, failureHandler) {
    return new Proxy({}, {
      get: function (target, prop) {
        if (prop === 'withSuccessHandler') {
          return function (cb) {
            return createProxy(cb, failureHandler);
          };
        }
        if (prop === 'withFailureHandler') {
          return function (cb) {
            return createProxy(successHandler, cb);
          };
        }

        return function (...args) {
          const fn = functionDefinitions[prop];
          if (!fn) {
            const err = new Error(`Fungsi client '${String(prop)}' tidak dikenali di REST Adapter SIMATA.`);
            if (failureHandler) {
              queueMicrotask(() => {
                try { failureHandler(err); } catch (e) { console.error(e); }
              });
            } else {
              console.error(err);
            }
            return Promise.reject(err);
          }

          const promise = fn(...args);
          promise
            .then((result) => {
              if (successHandler) {
                try {
                  successHandler(result);
                } catch (e) {
                  console.error('[SIMATA SuccessHandler Error]:', e);
                }
              }
            })
            .catch((err) => {
              if (failureHandler) {
                try {
                  failureHandler(err);
                } catch (e) {
                  console.error('[SIMATA FailureHandler Error]:', e);
                }
              } else {
                console.error(`[SIMATA Client Error] ${String(prop)}:`, err);
              }
            });

          return promise;
        };
      }
    });
  }

  // Register modern first-class client on window object
  const clientProxy = createProxy();
  window.simataClient = clientProxy;
  window.SIMATA_CLIENT = {
    apiFetch,
    getStoredToken,
    setStoredToken,
    dataURLtoBlob,
    functionDefinitions,
    client: clientProxy
  };

  // Compatibility alias for transition
  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = clientProxy;

  console.info('[SIMATA] Modern REST Client (simata-client.js) initialized. Active functions ready.');
})(typeof window !== 'undefined' ? window : globalThis);
