/**
 * Adaptador de API y Autenticación para Supabase (GitHub Pages).
 * Reemplaza las llamadas locales a /api/* de Python por consultas directas a Supabase.
 */

(function () {
  let sbClient = null;

  function normalizeProjectUrl(rawUrl) {
    let url = (rawUrl || '').trim().replace(/\/+$/, '');
    if (url.endsWith('/rest/v1')) {
      url = url.slice(0, -'/rest/v1'.length);
    }
    return url;
  }

  function isConfigured() {
    const cfg = window.SUPABASE_CONFIG || {};
    return (
      cfg.url &&
      cfg.anonKey &&
      !cfg.url.includes('TU-PROYECTO') &&
      !cfg.anonKey.includes('TU-ANON-KEY')
    );
  }

  function getClient() {
    if (sbClient) return sbClient;
    if (!isConfigured()) {
      throw new Error('Configura tu URL y anonKey en config.js antes de iniciar.');
    }
    const cfg = window.SUPABASE_CONFIG;
    sbClient = window.supabase.createClient(normalizeProjectUrl(cfg.url), cfg.anonKey.trim());
    return sbClient;
  }

  /**
   * Pagina automáticamente resultados de Supabase para evitar el límite por defecto de 1,000 filas.
   */
  async function fetchAllRows(buildQuery) {
    const pageSize = 1000;
    let from = 0;
    let all = [];
    while (true) {
      const { data, error } = await buildQuery().range(from, from + pageSize - 1);
      if (error) throw error;
      if (!data || data.length === 0) break;
      all = all.concat(data);
      if (data.length < pageSize) break;
      from += pageSize;
    }
    return all;
  }

  async function resolvePeriod(periodName) {
    const sb = getClient();
    if (periodName) {
      const { data, error } = await sb
        .from('periodos')
        .select('*')
        .eq('nombre', periodName)
        .single();
      if (error) throw error;
      return data;
    }
    const { data, error } = await sb
      .from('periodos')
      .select('*')
      .order('es_activo', { ascending: false })
      .order('orden', { ascending: true })
      .limit(1)
      .single();
    if (error) throw error;
    return data;
  }

  async function resolveGroup(groupName, periodName) {
    const sb = getClient();
    const cleanName = (groupName || '').replace(/\.xlsx$/i, '');
    const periodo = await resolvePeriod(periodName);
    const { data, error } = await sb
      .from('grupos')
      .select('*')
      .eq('periodo_id', periodo.id)
      .eq('nombre', cleanName)
      .single();
    if (error) throw error;
    return { periodo, grupo: data };
  }

  // ========================================================================
  // Autenticación (Login / Logout)
  // ========================================================================
  async function initAuth(onAuthenticated) {
    const overlay = document.getElementById('loginOverlay');
    const form = document.getElementById('loginForm');
    const emailInput = document.getElementById('loginEmail');
    const passInput = document.getElementById('loginPassword');
    const errBox = document.getElementById('loginError');
    const btnLogin = document.getElementById('btnLoginSubmit');
    const btnLogout = document.getElementById('btnLogout');
    const userBadge = document.getElementById('userEmailBadge');

    if (!isConfigured()) {
      overlay.classList.add('active');
      overlay.style.display = 'flex';
      errBox.textContent = 'Falta configurar config.js con tu Project URL y anon key de Supabase.';
      errBox.style.display = 'block';
      btnLogin.disabled = true;
      return;
    }

    try {
      console.log('[SupabaseAPI] Verificando SDK...');
      if (!window.supabase || !window.supabase.createClient) {
        throw new Error('No se pudo cargar el SDK de Supabase. Verifica tu conexión a internet.');
      }

      const sb = getClient();

      if (btnLogout) {
        btnLogout.addEventListener('click', async () => {
          await sb.auth.signOut();
          window.location.reload();
        });
      }

      console.log('[SupabaseAPI] Consultando sesión...');
      const sessionPromise = sb.auth.getSession();
      const timeoutPromise = new Promise((resolve) =>
        setTimeout(() => resolve({ data: { session: null }, error: null, timedOut: true }), 3000)
      );
      const { data: sessionData, error: sessionErr, timedOut } = await Promise.race([
        sessionPromise,
        timeoutPromise
      ]);
      console.log('[SupabaseAPI] Sesión resultado:', { hasSession: Boolean(sessionData && sessionData.session), timedOut, sessionErr });
      if (sessionErr) throw sessionErr;

      if (sessionData && sessionData.session && sessionData.session.user) {
        overlay.classList.remove('active');
        overlay.style.display = 'none';
        if (userBadge) userBadge.textContent = sessionData.session.user.email || '';
        if (btnLogout) btnLogout.style.display = 'inline-flex';
        await onAuthenticated(sessionData.session.user);
        return;
      }
    } catch (err) {
      console.error('[SupabaseAPI] Error en initAuth:', err);
      overlay.classList.add('active');
      overlay.style.display = 'flex';
      errBox.textContent = 'Error de conexión con Supabase: ' + err.message;
      errBox.style.display = 'block';
      return;
    }

    console.log('[SupabaseAPI] Mostrando pantalla de login...');
    overlay.classList.add('active');
    overlay.style.display = 'flex';
    setTimeout(() => emailInput && emailInput.focus(), 100);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.style.display = 'none';
      btnLogin.disabled = true;
      btnLogin.textContent = 'Ingresando...';

      try {
        const sb = getClient();
        const { data, error } = await sb.auth.signInWithPassword({
          email: emailInput.value.trim(),
          password: passInput.value
        });
        if (error) throw error;

        overlay.classList.remove('active');
        overlay.style.display = 'none';
        if (userBadge) userBadge.textContent = data.user.email || '';
        if (btnLogout) btnLogout.style.display = 'inline-flex';
        await onAuthenticated(data.user);
      } catch (err) {
        errBox.textContent = err.message === 'Invalid login credentials'
          ? 'Correo o contraseña incorrectos.'
          : err.message;
        errBox.style.display = 'block';
      } finally {
        btnLogin.disabled = false;
        btnLogin.textContent = 'Iniciar Sesión';
      }
    });
  }

  // ========================================================================
  // Endpoints equivalentes a app.py
  // ========================================================================
  async function getPeriods() {
    const sb = getClient();
    const { data: periodos, error: errP } = await sb
      .from('periodos')
      .select('*')
      .order('orden', { ascending: true })
      .order('created_at', { ascending: true });
    if (errP) throw errP;

    const grupos = await fetchAllRows(() => sb.from('grupos').select('id, periodo_id, nombre'));
    const alumnos = await fetchAllRows(() => sb.from('alumnos').select('id, grupo_id'));
    const asistencias = await fetchAllRows(() => sb.from('asistencias').select('alumno_id, fecha'));

    const grupoToPeriodo = {};
    const groupsCountByPeriodo = {};
    grupos.forEach((g) => {
      grupoToPeriodo[g.id] = g.periodo_id;
      groupsCountByPeriodo[g.periodo_id] = (groupsCountByPeriodo[g.periodo_id] || 0) + 1;
    });

    const alumnoToPeriodo = {};
    const studentsCountByPeriodo = {};
    alumnos.forEach((a) => {
      const pId = grupoToPeriodo[a.grupo_id];
      if (pId) {
        alumnoToPeriodo[a.id] = pId;
        studentsCountByPeriodo[pId] = (studentsCountByPeriodo[pId] || 0) + 1;
      }
    });

    const datesByPeriodo = {};
    asistencias.forEach((as) => {
      const pId = alumnoToPeriodo[as.alumno_id];
      if (pId) {
        if (!datesByPeriodo[pId]) datesByPeriodo[pId] = new Set();
        datesByPeriodo[pId].add(as.fecha);
      }
    });

    let activeName = '';
    const formatted = (periodos || []).map((p) => {
      if (p.es_activo) activeName = p.nombre;
      const datesArr = datesByPeriodo[p.id] ? Array.from(datesByPeriodo[p.id]).sort() : [];
      return {
        id: p.id,
        name: p.nombre,
        is_active: Boolean(p.es_activo),
        registro_abierto: Boolean(p.registro_abierto),
        codigo_registro: p.codigo_registro || '',
        registro_grupo_id: p.registro_grupo_id || '',
        groups_count: groupsCountByPeriodo[p.id] || 0,
        total_students: studentsCountByPeriodo[p.id] || 0,
        dates_count: datesArr.length,
        dates: datesArr
      };
    });

    if (!activeName && formatted.length > 0) {
      activeName = formatted[formatted.length - 1].name;
    }

    return { active_period: activeName, periods: formatted };
  }

  async function switchPeriod(periodName) {
    const sb = getClient();
    const { error: errReset } = await sb
      .from('periodos')
      .update({ es_activo: false })
      .neq('nombre', periodName);
    if (errReset) throw errReset;

    const { error: errSet } = await sb
      .from('periodos')
      .update({ es_activo: true })
      .eq('nombre', periodName);
    if (errSet) throw errSet;

    return { success: true, active_period: periodName };
  }

  async function createPeriod(name, sourcePeriod, copyStudents = true) {
    const sb = getClient();
    const { data: existing } = await sb
      .from('periodos')
      .select('id, orden')
      .order('orden', { ascending: false });

    const nextOrder = existing && existing.length > 0 ? (existing[0].orden || 0) + 1 : 1;

    await sb.from('periodos').update({ es_activo: false }).neq('id', '00000000-0000-0000-0000-000000000000');

    const { data: newPeriod, error: errNew } = await sb
      .from('periodos')
      .insert([{ nombre: name, es_activo: true, orden: nextOrder }])
      .select()
      .single();
    if (errNew) throw errNew;

    if (copyStudents && sourcePeriod) {
      const src = await resolvePeriod(sourcePeriod);
      const { data: srcGroups, error: errG } = await sb
        .from('grupos')
        .select('*')
        .eq('periodo_id', src.id)
        .order('nombre', { ascending: true });
      if (errG) throw errG;

      for (const g of srcGroups || []) {
        const { data: newGroup, error: errNG } = await sb
          .from('grupos')
          .insert([{ periodo_id: newPeriod.id, nombre: g.nombre }])
          .select()
          .single();
        if (errNG) throw errNG;

        const srcStudents = await fetchAllRows(() =>
          sb.from('alumnos').select('*').eq('grupo_id', g.id).order('num_lista', { ascending: true })
        );

        const activeStudents = srcStudents.filter((s) => !s.hidden);
        if (activeStudents.length > 0) {
          const toInsert = activeStudents.map((s, idx) => ({
            grupo_id: newGroup.id,
            num_lista: idx + 1,
            student_id: s.student_id,
            apellido_paterno: s.apellido_paterno,
            apellido_materno: s.apellido_materno || '',
            nombres: s.nombres,
            email: s.email || '',
            hidden: false
          }));
          const { error: errIns } = await sb.from('alumnos').insert(toInsert);
          if (errIns) throw errIns;
        }
      }
    }

    return { success: true, period: newPeriod };
  }

  async function createGroup(periodName, groupName) {
    const sb = getClient();
    const cleanName = (groupName || '').trim();
    if (!cleanName) throw new Error('El nombre del grupo es obligatorio.');

    const periodo = await resolvePeriod(periodName);
    const { data: existing, error: errCheck } = await sb
      .from('grupos')
      .select('id')
      .eq('periodo_id', periodo.id)
      .eq('nombre', cleanName)
      .maybeSingle();
    if (errCheck) throw errCheck;
    if (existing) {
      throw new Error(`El grupo "${cleanName}" ya existe en este periodo.`);
    }

    const { data: inserted, error: errIns } = await sb
      .from('grupos')
      .insert([{ periodo_id: periodo.id, nombre: cleanName }])
      .select()
      .single();
    if (errIns) throw errIns;

    return { success: true, group: inserted };
  }

  async function getGroups(periodName) {
    const sb = getClient();
    const periodo = await resolvePeriod(periodName);
    const { data: grupos, error: errG } = await sb
      .from('grupos')
      .select('*')
      .eq('periodo_id', periodo.id)
      .order('nombre', { ascending: true });
    if (errG) throw errG;

    const groupIds = (grupos || []).map((g) => g.id);
    if (groupIds.length === 0) return [];

    const alumnos = await fetchAllRows(() =>
      sb.from('alumnos').select('id, grupo_id').in('grupo_id', groupIds)
    );
    const countByGroup = {};
    alumnos.forEach((a) => {
      countByGroup[a.grupo_id] = (countByGroup[a.grupo_id] || 0) + 1;
    });

    return grupos.map((g) => ({
      id: g.id,
      filename: g.nombre,
      group_name: g.nombre,
      total_students: countByGroup[g.id] || 0,
      dates_recorded: []
    }));
  }

  async function getGroup(groupName, periodName) {
    const sb = getClient();
    const { grupo } = await resolveGroup(groupName, periodName);

    const alumnos = await fetchAllRows(() =>
      sb.from('alumnos').select('*').eq('grupo_id', grupo.id).order('num_lista', { ascending: true })
    );

    const alumnoIds = alumnos.map((a) => a.id);
    let asistencias = [];
    if (alumnoIds.length > 0) {
      asistencias = await fetchAllRows(() =>
        sb.from('asistencias').select('alumno_id, fecha, estado').in('alumno_id', alumnoIds)
      );
    }

    const datesSet = new Set();
    const attByAlumno = {};
    asistencias.forEach((row) => {
      datesSet.add(row.fecha);
      if (!attByAlumno[row.alumno_id]) attByAlumno[row.alumno_id] = {};
      attByAlumno[row.alumno_id][row.fecha] = row.estado;
    });

    const sortedDates = Array.from(datesSet).sort();
    const dateColumns = sortedDates.map((d, idx) => ({
      col_letter: '',
      col_idx: idx + 7,
      date: d,
      raw_val: d
    }));

    const students = alumnos.map((a, idx) => {
      const fullName = [a.apellido_paterno, a.apellido_materno, a.nombres]
        .filter(Boolean)
        .join(' ');
      return {
        db_id: a.id,
        row_num: idx + 2,
        num: String(a.num_lista),
        student_id: a.student_id,
        raw_student_id: a.student_id,
        apellido_paterno: a.apellido_paterno,
        apellido_materno: a.apellido_materno || '',
        nombres: a.nombres,
        nombre_completo: fullName,
        email: a.email || '',
        hidden: Boolean(a.hidden),
        attendance: attByAlumno[a.id] || {}
      };
    });

    return {
      filename: grupo.nombre,
      group_name: grupo.nombre,
      date_columns: dateColumns,
      students
    };
  }

  async function toggleHideStudent(groupName, studentId, hidden, periodName) {
    const sb = getClient();
    const { grupo } = await resolveGroup(groupName, periodName);
    const { error } = await sb
      .from('alumnos')
      .update({ hidden: Boolean(hidden) })
      .eq('grupo_id', grupo.id)
      .eq('student_id', studentId);
    if (error) throw error;
    return { success: true, hidden: Boolean(hidden) };
  }

  async function addStudent(groupName, payload, periodName) {
    const sb = getClient();
    const { grupo } = await resolveGroup(groupName, periodName);

    const existing = await fetchAllRows(() =>
      sb.from('alumnos').select('num_lista').eq('grupo_id', grupo.id)
    );
    const maxNum = existing.reduce((max, r) => Math.max(max, r.num_lista || 0), 0);
    const nextNum = maxNum + 1;

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let rand = '';
    for (let i = 0; i < 8; i++) rand += chars.charAt(Math.floor(Math.random() * chars.length));
    const finalStudentId = (payload.student_id || '').trim() || `ALU-2026-${rand}`;

    const { data: inserted, error } = await sb
      .from('alumnos')
      .insert([{
        grupo_id: grupo.id,
        num_lista: nextNum,
        student_id: finalStudentId,
        apellido_paterno: payload.apellido_paterno,
        apellido_materno: payload.apellido_materno || '',
        nombres: payload.nombres,
        email: payload.email || '',
        hidden: false
      }])
      .select()
      .single();
    if (error) throw error;

    const fullName = [inserted.apellido_paterno, inserted.apellido_materno, inserted.nombres]
      .filter(Boolean)
      .join(' ');

    return {
      success: true,
      student: {
        db_id: inserted.id,
        row_num: nextNum + 1,
        num: String(inserted.num_lista),
        student_id: inserted.student_id,
        raw_student_id: inserted.student_id,
        apellido_paterno: inserted.apellido_paterno,
        apellido_materno: inserted.apellido_materno || '',
        nombres: inserted.nombres,
        nombre_completo: fullName,
        email: inserted.email || '',
        hidden: false,
        attendance: {}
      }
    };
  }

  async function deleteStudent(groupName, studentId, periodName) {
    const sb = getClient();
    const { grupo } = await resolveGroup(groupName, periodName);

    const { error: errDel } = await sb
      .from('alumnos')
      .delete()
      .eq('grupo_id', grupo.id)
      .eq('student_id', studentId);
    if (errDel) throw errDel;

    // Renumerar num_lista de los alumnos restantes
    const remaining = await fetchAllRows(() =>
      sb.from('alumnos').select('id, num_lista').eq('grupo_id', grupo.id).order('num_lista', { ascending: true })
    );
    for (let i = 0; i < remaining.length; i++) {
      if (remaining[i].num_lista !== i + 1) {
        await sb.from('alumnos').update({ num_lista: i + 1 }).eq('id', remaining[i].id);
      }
    }

    return { success: true };
  }

  async function saveAttendance(groupName, dateStr, marks, periodName) {
    const sb = getClient();
    const { grupo } = await resolveGroup(groupName, periodName);

    const alumnos = await fetchAllRows(() =>
      sb.from('alumnos').select('id, student_id').eq('grupo_id', grupo.id)
    );

    const toUpsert = [];
    const toDeleteIds = [];

    alumnos.forEach((a) => {
      const mark = (marks[a.student_id] || '').trim();
      if (mark && ['*', '/', 'R', 'J'].includes(mark)) {
        toUpsert.push({
          alumno_id: a.id,
          fecha: dateStr,
          estado: mark
        });
      } else {
        toDeleteIds.push(a.id);
      }
    });

    if (toUpsert.length > 0) {
      const { error: errUp } = await sb
        .from('asistencias')
        .upsert(toUpsert, { onConflict: 'alumno_id,fecha' });
      if (errUp) throw errUp;
    }

    if (toDeleteIds.length > 0) {
      const { error: errDel } = await sb
        .from('asistencias')
        .delete()
        .eq('fecha', dateStr)
        .in('alumno_id', toDeleteIds);
      if (errDel) throw errDel;
    }

    return {
      success: true,
      filename: grupo.nombre,
      date: dateStr,
      column: 'Supabase'
    };
  }

  function exportExcel(groupData, periodName) {
    if (!window.XLSX) {
      throw new Error('No se cargó la librería SheetJS para exportar Excel.');
    }
    if (!groupData || !groupData.students) {
      throw new Error('No hay datos del grupo cargados.');
    }

    const dates = (groupData.date_columns || []).map((d) => d.date);
    const header = ['Nº', 'Matrícula', 'Apellido Paterno', 'Apellido Materno', 'Nombres', 'Correo', ...dates];
    const rows = [header];

    groupData.students.forEach((st) => {
      const attCells = dates.map((d) => (st.attendance && st.attendance[d]) || '');
      rows.push([
        Number(st.num) || st.num,
        st.student_id || '',
        st.apellido_paterno || '',
        st.apellido_materno || '',
        st.nombres || '',
        st.email || '',
        ...attCells
      ]);
    });

    const wb = window.XLSX.utils.book_new();
    const ws = window.XLSX.utils.aoa_to_sheet(rows);
    window.XLSX.utils.book_append_sheet(wb, ws, groupData.group_name || 'Lista');

    const safePeriod = (periodName || 'Asistencia').replace(/\s+/g, '_');
    const fileName = `${groupData.group_name || 'Grupo'}_${safePeriod}.xlsx`;
    window.XLSX.writeFile(wb, fileName);
  }

  async function updateRegistrationSettings(periodName, isOpen, accessCode, groupId, newGroupName) {
    const sb = getClient();
    let finalGroupId = groupId || null;
    let createdGroup = null;

    const cleanNewName = (newGroupName || '').trim();
    if (cleanNewName) {
      const periodo = await resolvePeriod(periodName);
      const { data: existingGroup, error: errFind } = await sb
        .from('grupos')
        .select('*')
        .eq('periodo_id', periodo.id)
        .eq('nombre', cleanNewName)
        .maybeSingle();
      if (errFind) throw errFind;

      if (existingGroup) {
        finalGroupId = existingGroup.id;
      } else {
        const { data: insertedGroup, error: errIns } = await sb
          .from('grupos')
          .insert([{ periodo_id: periodo.id, nombre: cleanNewName }])
          .select()
          .single();
        if (errIns) throw errIns;
        finalGroupId = insertedGroup.id;
        createdGroup = insertedGroup;
      }
    }

    const { error } = await sb
      .from('periodos')
      .update({
        registro_abierto: Boolean(isOpen),
        codigo_registro: (accessCode || '').trim(),
        registro_grupo_id: finalGroupId
      })
      .eq('nombre', periodName);
    if (error) throw error;
    return { success: true, group_id: finalGroupId, created_group: createdGroup };
  }

  window.SupabaseAPI = {
    initAuth,
    getPeriods,
    switchPeriod,
    createPeriod,
    createGroup,
    getGroups,
    getGroup,
    toggleHideStudent,
    addStudent,
    deleteStudent,
    saveAttendance,
    exportExcel,
    updateRegistrationSettings
  };
})();
