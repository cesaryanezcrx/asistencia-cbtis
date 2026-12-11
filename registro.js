/**
 * Control de Asistencia CBTis - Auto-registro público de alumnos (Supabase RPC)
 */

(function () {
  let sbClient = null;
  let requiresCode = false;

  function normalizeProjectUrl(rawUrl) {
    let url = (rawUrl || '').trim().replace(/\/+$/, '');
    if (url.endsWith('/rest/v1')) {
      url = url.slice(0, -'/rest/v1'.length);
    }
    return url;
  }

  function getClient() {
    if (sbClient) return sbClient;
    const cfg = window.SUPABASE_CONFIG || {};
    if (!cfg.url || !cfg.anonKey || cfg.url.includes('TU-PROYECTO')) {
      throw new Error('Configuración de Supabase incompleta en config.js.');
    }
    if (!window.supabase || !window.supabase.createClient) {
      throw new Error('No se pudo cargar el cliente de Supabase.');
    }
    sbClient = window.supabase.createClient(normalizeProjectUrl(cfg.url), cfg.anonKey.trim());
    return sbClient;
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const loadingEl = document.getElementById('regLoadingState');
    const closedEl = document.getElementById('regClosedState');
    const closedMsgEl = document.getElementById('regClosedMessage');
    const formEl = document.getElementById('registroForm');
    const successEl = document.getElementById('regSuccessState');
    const periodBadgeEl = document.getElementById('regPeriodBadge');

    const groupSelect = document.getElementById('regGroupSelect');
    const apPaternoInput = document.getElementById('regApPaterno');
    const apMaternoInput = document.getElementById('regApMaterno');
    const nombresInput = document.getElementById('regNombres');
    const studentIdInput = document.getElementById('regStudentId');
    const accessCodeField = document.getElementById('regAccessCodeField');
    const accessCodeInput = document.getElementById('regAccessCode');
    const errorBox = document.getElementById('regErrorBox');
    const submitBtn = document.getElementById('btnRegSubmit');
    const btnAnother = document.getElementById('btnRegAnother');

    function showError(msg) {
      errorBox.textContent = msg;
      errorBox.style.display = 'block';
    }

    function hideError() {
      errorBox.textContent = '';
      errorBox.style.display = 'none';
    }

    try {
      const sb = getClient();
      const { data: rows, error } = await sb.rpc('obtener_grupos_registro');
      if (error) throw error;

      loadingEl.style.display = 'none';

      if (!rows || rows.length === 0) {
        closedEl.style.display = 'block';
        return;
      }

      const first = rows[0];
      if (first.periodo_nombre) {
        periodBadgeEl.textContent = first.periodo_nombre;
        periodBadgeEl.style.display = 'inline-block';
      }

      requiresCode = Boolean(first.requiere_codigo);
      if (requiresCode) {
        accessCodeField.style.display = 'flex';
        accessCodeInput.required = true;
      } else {
        accessCodeField.style.display = 'none';
        accessCodeInput.required = false;
      }

      rows.forEach((g) => {
        const opt = document.createElement('option');
        opt.value = g.grupo_id;
        opt.textContent = g.grupo_nombre;
        groupSelect.appendChild(opt);
      });

      if (rows.length === 1) {
        groupSelect.value = rows[0].grupo_id;
      }

      formEl.style.display = 'flex';
    } catch (err) {
      loadingEl.style.display = 'none';
      closedMsgEl.textContent = 'No se pudo cargar el formulario: ' + err.message;
      closedEl.style.display = 'block';
      return;
    }

    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();

      const grupoId = groupSelect.value;
      const apPaterno = apPaternoInput.value.trim();
      const apMaterno = apMaternoInput.value.trim();
      const nombres = nombresInput.value.trim();
      const studentId = studentIdInput.value.trim();
      const codigo = requiresCode ? accessCodeInput.value.trim() : '';

      if (!grupoId) {
        showError('Selecciona tu grupo.');
        groupSelect.focus();
        return;
      }
      if (!apPaterno || !nombres) {
        showError('El Apellido Paterno y el Nombre(s) son obligatorios.');
        return;
      }
      if (requiresCode && !codigo) {
        showError('Ingresa el código de acceso proporcionado por tu docente.');
        accessCodeInput.focus();
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Guardando registro...';

      try {
        const sb = getClient();
        const { data, error } = await sb.rpc('registrar_alumno_publico', {
          p_grupo_id: grupoId,
          p_student_id: studentId,
          p_ap_paterno: apPaterno,
          p_ap_materno: apMaterno,
          p_nombres: nombres,
          p_codigo: codigo
        });

        if (error) throw error;

        const selectedOption = groupSelect.options[groupSelect.selectedIndex];
        document.getElementById('resStudentName').textContent = data.nombre_completo || `${apPaterno} ${apMaterno} ${nombres}`.trim();
        document.getElementById('resGroupName').textContent = selectedOption ? selectedOption.textContent : '';
        document.getElementById('resNumLista').textContent = `#${data.num_lista}`;
        document.getElementById('resStudentId').textContent = data.student_id || '';

        formEl.style.display = 'none';
        successEl.style.display = 'block';
      } catch (err) {
        showError(err.message || 'No se pudo completar el registro.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Registrarme en el Grupo';
      }
    });

    btnAnother.addEventListener('click', () => {
      const singleGroupVal = groupSelect.options.length === 2 ? groupSelect.options[1].value : '';
      formEl.reset();
      if (singleGroupVal) {
        groupSelect.value = singleGroupVal;
      }
      hideError();
      successEl.style.display = 'none';
      formEl.style.display = 'flex';
      if (singleGroupVal) {
        apPaternoInput.focus();
      } else {
        groupSelect.focus();
      }
    });
  });
})();
