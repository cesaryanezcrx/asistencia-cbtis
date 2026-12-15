/**
 * Control de Asistencia - Frontend Controller
 */

// Estado global de la aplicación
const state = {
  periods: [],
  currentPeriod: '',
  groups: [],
  currentGroupFile: null,
  groupData: null,
  currentDate: getTodayDateString(),
  attendance: {}, // { student_id: '*' | '/' | 'R' | 'J' }
  hasUnsavedChanges: false,
  focusedIndex: -1,
  searchQuery: '',
  showHidden: false,
  studentToDelete: null,
  filterOnlyRisk: false,
  riskSearchQuery: '',
  riskViewMode: 'cards'
};

// ==========================================================================
// Utilidades de Fechas
// ==========================================================================
function getTodayDateString() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateDisplay(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

function generateRandomStudentId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 8; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ALU-2026-${rand}`;
}

// ==========================================================================
// Inicialización
// ==========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  try {
    initElements();
    setupEventListeners();
    if (!window.SupabaseAPI) {
      throw new Error('No se cargó supabase-api.js');
    }
    await window.SupabaseAPI.initAuth(async () => {
      await loadPeriods();
      await loadGroups();
    });
  } catch (err) {
    console.error('Error de inicialización:', err);
    const list = document.getElementById('studentsList');
    if (list) {
      list.innerHTML = `<div class="loading-state"><p style="color:#b91c1c;font-weight:600;">Error al iniciar: ${err.message}</p></div>`;
    }
  }
});

let dom = {};

function initElements() {
  dom = {
    periodSelect: document.getElementById('periodSelect'),
    periodBadgeHeader: document.getElementById('periodBadgeHeader'),
    btnOpenNewPeriodModal: document.getElementById('btnOpenNewPeriodModal'),
    newPeriodModal: document.getElementById('newPeriodModal'),
    btnCloseNewPeriodModal: document.getElementById('btnCloseNewPeriodModal'),
    btnCancelNewPeriod: document.getElementById('btnCancelNewPeriod'),
    btnSubmitNewPeriod: document.getElementById('btnSubmitNewPeriod'),
    newPeriodName: document.getElementById('newPeriodName'),
    sourcePeriodSelect: document.getElementById('sourcePeriodSelect'),
    sourcePeriodGroup: document.getElementById('sourcePeriodGroup'),
    radioPeriodCopy: document.getElementById('radioPeriodCopy'),
    radioPeriodBlank: document.getElementById('radioPeriodBlank'),

    // Modal: Crear Grupo Vacío
    createGroupModal: document.getElementById('createGroupModal'),
    createGroupPeriodLabel: document.getElementById('createGroupPeriodLabel'),
    btnCloseCreateGroupModal: document.getElementById('btnCloseCreateGroupModal'),
    btnCancelCreateGroup: document.getElementById('btnCancelCreateGroup'),
    btnSubmitCreateGroup: document.getElementById('btnSubmitCreateGroup'),
    inputNewGroupName: document.getElementById('inputNewGroupName'),

    groupSelect: document.getElementById('groupSelect'),
    attendanceDate: document.getElementById('attendanceDate'),
    btnPrevDay: document.getElementById('btnPrevDay'),
    btnNextDay: document.getElementById('btnNextDay'),
    btnToday: document.getElementById('btnToday'),
    btnSave: document.getElementById('btnSave'),
    btnExport: document.getElementById('btnExport'),
    
    statTotal: document.getElementById('statTotal'),
    statPresent: document.getElementById('statPresent'),
    statPresentPct: document.getElementById('statPresentPct'),
    statAbsent: document.getElementById('statAbsent'),
    statAbsentPct: document.getElementById('statAbsentPct'),
    cardRiskStudents: document.getElementById('cardRiskStudents'),
    statRisk: document.getElementById('statRisk'),
    statRiskPct: document.getElementById('statRiskPct'),
    badgeRiskStatus: document.getElementById('badgeRiskStatus'),
    saveStatusIndicator: document.getElementById('saveStatusIndicator'),

    riskSectionBanner: document.getElementById('riskSectionBanner'),
    riskBannerTitle: document.getElementById('riskBannerTitle'),
    riskBannerDesc: document.getElementById('riskBannerDesc'),
    btnViewRiskHistory: document.getElementById('btnViewRiskHistory'),
    btnFilterRiskToggle: document.getElementById('btnFilterRiskToggle'),
    btnFilterRiskIcon: document.getElementById('btnFilterRiskIcon'),
    btnFilterRiskText: document.getElementById('btnFilterRiskText'),

    btnAddStudent: document.getElementById('btnAddStudent'),
    btnAllPresent: document.getElementById('btnAllPresent'),
    btnAllAbsent: document.getElementById('btnAllAbsent'),
    btnInvert: document.getElementById('btnInvert'),
    btnToggleShowHidden: document.getElementById('btnToggleShowHidden'),
    iconShowHidden: document.getElementById('iconShowHidden'),
    textShowHidden: document.getElementById('textShowHidden'),
    badgeHiddenCount: document.getElementById('badgeHiddenCount'),
    btnFilterRiskToolbar: document.getElementById('btnFilterRiskToolbar'),
    toolbarRiskCount: document.getElementById('toolbarRiskCount'),
    btnOpenMatrix: document.getElementById('btnOpenMatrix'),
    searchInput: document.getElementById('searchInput'),
    btnClearSearch: document.getElementById('btnClearSearch'),

    studentsList: document.getElementById('studentsList'),

    // Modal: Agregar Alumno
    addStudentModal: document.getElementById('addStudentModal'),
    addStudentForm: document.getElementById('addStudentForm'),
    inputApPaterno: document.getElementById('inputApPaterno'),
    inputApMaterno: document.getElementById('inputApMaterno'),
    inputNombres: document.getElementById('inputNombres'),
    inputId: document.getElementById('inputId'),
    btnGenId: document.getElementById('btnGenId'),
    inputEmail: document.getElementById('inputEmail'),
    previewNum: document.getElementById('previewNum'),
    previewName: document.getElementById('previewName'),
    previewMeta: document.getElementById('previewMeta'),
    btnCloseAddModal: document.getElementById('btnCloseAddModal'),
    btnCancelAdd: document.getElementById('btnCancelAdd'),
    btnAddAndAnother: document.getElementById('btnAddAndAnother'),
    btnSubmitAdd: document.getElementById('btnSubmitAdd'),

    // Modal: Eliminar Alumno
    deleteStudentModal: document.getElementById('deleteStudentModal'),
    delStudentNum: document.getElementById('delStudentNum'),
    delStudentName: document.getElementById('delStudentName'),
    delStudentMeta: document.getElementById('delStudentMeta'),
    btnCloseDeleteModal: document.getElementById('btnCloseDeleteModal'),
    btnCancelDelete: document.getElementById('btnCancelDelete'),
    btnConfirmDelete: document.getElementById('btnConfirmDelete'),

    // Modal: Matriz General
    matrixModal: document.getElementById('matrixModal'),
    matrixModalTitle: document.getElementById('matrixModalTitle'),
    matrixTableContainer: document.getElementById('matrixTableContainer'),
    btnCloseMatrix: document.getElementById('btnCloseMatrix'),
    btnCloseMatrixBtn: document.getElementById('btnCloseMatrixBtn'),

    // Modal: Alumnos en Riesgo (< 80%)
    riskModal: document.getElementById('riskModal'),
    riskModalSubtitle: document.getElementById('riskModalSubtitle'),
    btnCloseRiskModal: document.getElementById('btnCloseRiskModal'),
    btnCloseRiskModalBtn: document.getElementById('btnCloseRiskModalBtn'),
    rssRiskCount: document.getElementById('rssRiskCount'),
    rssTotalClasses: document.getElementById('rssTotalClasses'),
    rssMinRequired: document.getElementById('rssMinRequired'),
    rssMaxAbsences: document.getElementById('rssMaxAbsences'),
    riskSearchInput: document.getElementById('riskSearchInput'),
    btnRiskViewCards: document.getElementById('btnRiskViewCards'),
    btnRiskViewTable: document.getElementById('btnRiskViewTable'),
    btnCopyRiskReport: document.getElementById('btnCopyRiskReport'),
    riskCardsContainer: document.getElementById('riskCardsContainer'),
    riskTableContainer: document.getElementById('riskTableContainer'),

    // Modal: Historial Individual Alumno
    studentHistoryModal: document.getElementById('studentHistoryModal'),
    singleStudentName: document.getElementById('singleStudentName'),
    singleStudentMeta: document.getElementById('singleStudentMeta'),
    singleStudentBody: document.getElementById('singleStudentBody'),
    btnCloseStudentHistory: document.getElementById('btnCloseStudentHistory'),
    btnCloseStudentHistoryBtn: document.getElementById('btnCloseStudentHistoryBtn'),

    // Modal: Configuración de Auto-registro
    btnOpenRegSettings: document.getElementById('btnOpenRegSettings'),
    regSettingsModal: document.getElementById('regSettingsModal'),
    regSettingsPeriodLabel: document.getElementById('regSettingsPeriodLabel'),
    btnCloseRegSettingsModal: document.getElementById('btnCloseRegSettingsModal'),
    btnCancelRegSettings: document.getElementById('btnCancelRegSettings'),
    btnSaveRegSettings: document.getElementById('btnSaveRegSettings'),
    chkRegOpen: document.getElementById('chkRegOpen'),
    selectRegGroup: document.getElementById('selectRegGroup'),
    regNewGroupWrapper: document.getElementById('regNewGroupWrapper'),
    inputRegNewGroup: document.getElementById('inputRegNewGroup'),
    inputRegCode: document.getElementById('inputRegCode'),
    inputRegUrl: document.getElementById('inputRegUrl'),
    btnCopyRegUrl: document.getElementById('btnCopyRegUrl'),

    toastContainer: document.getElementById('toastContainer'),
    filePathNote: document.getElementById('filePathNote')
  };

  // Asignar fecha de hoy
  dom.attendanceDate.value = state.currentDate;
}

function setupEventListeners() {
  // Cambio de periodo
  if (dom.periodSelect) {
    dom.periodSelect.addEventListener('change', (e) => switchPeriod(e.target.value));
  }
  if (dom.btnOpenNewPeriodModal) {
    dom.btnOpenNewPeriodModal.addEventListener('click', openNewPeriodModal);
  }
  if (dom.btnCloseNewPeriodModal) {
    dom.btnCloseNewPeriodModal.addEventListener('click', closeNewPeriodModal);
  }
  if (dom.btnCancelNewPeriod) {
    dom.btnCancelNewPeriod.addEventListener('click', closeNewPeriodModal);
  }
  if (dom.btnSubmitNewPeriod) {
    dom.btnSubmitNewPeriod.addEventListener('click', handleCreateNewPeriod);
  }
  if (dom.radioPeriodCopy) {
    dom.radioPeriodCopy.addEventListener('change', syncNewPeriodModeUI);
  }
  if (dom.radioPeriodBlank) {
    dom.radioPeriodBlank.addEventListener('change', syncNewPeriodModeUI);
  }
  if (dom.btnCloseCreateGroupModal) dom.btnCloseCreateGroupModal.addEventListener('click', closeCreateGroupModal);
  if (dom.btnCancelCreateGroup) dom.btnCancelCreateGroup.addEventListener('click', closeCreateGroupModal);
  if (dom.btnSubmitCreateGroup) dom.btnSubmitCreateGroup.addEventListener('click', handleCreateGroup);
  if (dom.inputNewGroupName) {
    dom.inputNewGroupName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleCreateGroup();
      }
    });
  }

  // Cambio de grupo
  dom.groupSelect.addEventListener('change', (e) => {
    if (state.hasUnsavedChanges) {
      if (!confirm('Tienes cambios sin guardar en la fecha actual. ¿Deseas cambiar de grupo sin guardar?')) {
        dom.groupSelect.value = state.currentGroupFile;
        return;
      }
    }
    selectGroup(e.target.value);
  });

  // Cambio de fecha
  dom.attendanceDate.addEventListener('change', (e) => {
    if (state.hasUnsavedChanges) {
      if (!confirm('Tienes cambios sin guardar. ¿Deseas cambiar de fecha sin guardar?')) {
        dom.attendanceDate.value = state.currentDate;
        return;
      }
    }
    state.currentDate = e.target.value;
    syncAttendanceWithDate();
  });

  // Botones de navegación de fecha
  dom.btnPrevDay.addEventListener('click', () => changeDateByDays(-1));
  dom.btnNextDay.addEventListener('click', () => changeDateByDays(1));
  dom.btnToday.addEventListener('click', () => {
    const today = getTodayDateString();
    if (state.currentDate !== today) {
      if (state.hasUnsavedChanges && !confirm('Tienes cambios sin guardar. ¿Deseas cambiar de fecha?')) {
        return;
      }
      state.currentDate = today;
      dom.attendanceDate.value = today;
      syncAttendanceWithDate();
    }
  });

  // Guardar en Excel
  dom.btnSave.addEventListener('click', saveAttendance);

  // Descargar Excel
  dom.btnExport.addEventListener('click', () => {
    if (!state.groupData) {
      showToast('Selecciona un grupo primero', 'warning');
      return;
    }
    try {
      window.SupabaseAPI.exportExcel(state.groupData, state.currentPeriod);
      showToast('✓ Archivo Excel generado y descargado', 'success');
    } catch (err) {
      showToast(`Error al exportar: ${err.message}`, 'error');
    }
  });

  // Acciones de Alumnos: Agregar y Mostrar Ocultos
  dom.btnAddStudent.addEventListener('click', openAddStudentModal);
  dom.btnToggleShowHidden.addEventListener('click', toggleShowHidden);

  // Sección y Alertas de Alumnos en Riesgo (< 80%)
  if (dom.cardRiskStudents) dom.cardRiskStudents.addEventListener('click', openRiskModal);
  if (dom.btnViewRiskHistory) dom.btnViewRiskHistory.addEventListener('click', openRiskModal);
  if (dom.btnFilterRiskToggle) dom.btnFilterRiskToggle.addEventListener('click', toggleFilterRisk);
  if (dom.btnFilterRiskToolbar) dom.btnFilterRiskToolbar.addEventListener('click', toggleFilterRisk);

  // Acciones rápidas de asistencia
  dom.btnAllPresent.addEventListener('click', () => markAll('*'));
  dom.btnAllAbsent.addEventListener('click', () => markAll('/'));
  dom.btnInvert.addEventListener('click', invertMarks);
  dom.btnOpenMatrix.addEventListener('click', openMatrixModal);

  // Búsqueda
  dom.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.toLowerCase().trim();
    dom.btnClearSearch.style.display = state.searchQuery ? 'block' : 'none';
    renderStudents();
  });

  dom.btnClearSearch.addEventListener('click', () => {
    dom.searchInput.value = '';
    state.searchQuery = '';
    dom.btnClearSearch.style.display = 'none';
    renderStudents();
  });

  // Modal: Agregar Alumno
  dom.btnCloseAddModal.addEventListener('click', closeAddStudentModal);
  dom.btnCancelAdd.addEventListener('click', closeAddStudentModal);
  dom.btnGenId.addEventListener('click', () => {
    dom.inputId.value = generateRandomStudentId();
    updateAddStudentPreview();
  });

  [dom.inputApPaterno, dom.inputApMaterno, dom.inputNombres, dom.inputId, dom.inputEmail].forEach(input => {
    input.addEventListener('input', updateAddStudentPreview);
  });

  dom.addStudentForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitAddStudent(false);
  });
  dom.btnAddAndAnother.addEventListener('click', () => {
    submitAddStudent(true);
  });

  // Modal: Eliminar Alumno
  dom.btnCloseDeleteModal.addEventListener('click', closeDeleteStudentModal);
  dom.btnCancelDelete.addEventListener('click', closeDeleteStudentModal);
  dom.btnConfirmDelete.addEventListener('click', confirmDeleteStudent);

  // Modal: Matriz General
  dom.btnCloseMatrix.addEventListener('click', closeMatrixModal);
  dom.btnCloseMatrixBtn.addEventListener('click', closeMatrixModal);

  // Modal: Configuración de Auto-registro
  if (dom.btnOpenRegSettings) dom.btnOpenRegSettings.addEventListener('click', openRegSettingsModal);
  if (dom.btnCloseRegSettingsModal) dom.btnCloseRegSettingsModal.addEventListener('click', closeRegSettingsModal);
  if (dom.btnCancelRegSettings) dom.btnCancelRegSettings.addEventListener('click', closeRegSettingsModal);
  if (dom.btnSaveRegSettings) dom.btnSaveRegSettings.addEventListener('click', saveRegSettings);
  if (dom.btnCopyRegUrl) dom.btnCopyRegUrl.addEventListener('click', copyRegUrl);
  if (dom.selectRegGroup) {
    dom.selectRegGroup.addEventListener('change', () => {
      const isNew = dom.selectRegGroup.value === '__NEW__';
      if (dom.regNewGroupWrapper) dom.regNewGroupWrapper.style.display = isNew ? 'block' : 'none';
      if (isNew && dom.inputRegNewGroup) setTimeout(() => dom.inputRegNewGroup.focus(), 50);
    });
  }

  // Modal: Alumnos en Riesgo (< 80%)
  if (dom.btnCloseRiskModal) dom.btnCloseRiskModal.addEventListener('click', closeRiskModal);
  if (dom.btnCloseRiskModalBtn) dom.btnCloseRiskModalBtn.addEventListener('click', closeRiskModal);
  if (dom.riskSearchInput) dom.riskSearchInput.addEventListener('input', onRiskSearchInput);
  if (dom.btnRiskViewCards) dom.btnRiskViewCards.addEventListener('click', () => setRiskViewMode('cards'));
  if (dom.btnRiskViewTable) dom.btnRiskViewTable.addEventListener('click', () => setRiskViewMode('table'));
  if (dom.btnCopyRiskReport) dom.btnCopyRiskReport.addEventListener('click', copyRiskReport);

  // Modal: Historial Individual Alumno
  if (dom.btnCloseStudentHistory) dom.btnCloseStudentHistory.addEventListener('click', closeStudentHistoryModal);
  if (dom.btnCloseStudentHistoryBtn) dom.btnCloseStudentHistoryBtn.addEventListener('click', closeStudentHistoryModal);

  // Clic fuera del contenido de modales
  window.addEventListener('click', (e) => {
    if (e.target === dom.newPeriodModal) closeNewPeriodModal();
    if (e.target === dom.matrixModal) closeMatrixModal();
    if (e.target === dom.addStudentModal) closeAddStudentModal();
    if (e.target === dom.deleteStudentModal) closeDeleteStudentModal();
    if (e.target === dom.riskModal) closeRiskModal();
    if (e.target === dom.studentHistoryModal) closeStudentHistoryModal();
  });

  // Atajos de teclado globales
  document.addEventListener('keydown', handleGlobalKeydown);

  // Advertencia antes de cerrar ventana con cambios pendientes
  window.addEventListener('beforeunload', (e) => {
    if (state.hasUnsavedChanges) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

function changeDateByDays(delta) {
  if (state.hasUnsavedChanges && !confirm('Tienes cambios sin guardar. ¿Deseas cambiar de fecha?')) {
    return;
  }
  const parts = state.currentDate.split('-');
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  d.setDate(d.getDate() + delta);
  
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  state.currentDate = `${year}-${month}-${day}`;
  dom.attendanceDate.value = state.currentDate;
  syncAttendanceWithDate();
}

// ==========================================================================
// Carga y Gestión de Periodos
// ==========================================================================
async function loadPeriods() {
  try {
    const data = await window.SupabaseAPI.getPeriods();
    state.periods = data.periods || [];
    state.currentPeriod = data.active_period || (state.periods[0] ? state.periods[0].name : '');

    renderPeriodsSelect();
    updatePeriodBadge();
  } catch (err) {
    console.error('Error al cargar periodos:', err);
    showToast(`Error al cargar periodos: ${err.message}`, 'error');
  }
}

function renderPeriodsSelect() {
  if (!dom.periodSelect) return;
  dom.periodSelect.innerHTML = '';

  if (state.periods.length === 0) {
    dom.periodSelect.innerHTML = '<option value="">Sin periodos</option>';
    return;
  }

  state.periods.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.name;
    const datesText = p.dates_count ? `${p.dates_count} fechas` : '0 fechas';
    opt.textContent = `${p.name} (${datesText})`;
    if (p.name === state.currentPeriod) {
      opt.selected = true;
    }
    dom.periodSelect.appendChild(opt);
  });

  if (dom.sourcePeriodSelect) {
    dom.sourcePeriodSelect.innerHTML = '';
    state.periods.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.name;
      opt.textContent = `${p.name} (${p.groups_count} grupos, ${p.total_students || 0} alumnos)`;
      if (p.name === state.currentPeriod) {
        opt.selected = true;
      }
      dom.sourcePeriodSelect.appendChild(opt);
    });
  }

  suggestNextPeriodName();
}

function updatePeriodBadge() {
  if (dom.periodBadgeHeader) {
    dom.periodBadgeHeader.textContent = state.currentPeriod || 'Periodo';
    dom.periodBadgeHeader.title = `Periodo activo actual: ${state.currentPeriod}`;
  }
}

function suggestNextPeriodName() {
  if (!dom.newPeriodName) return;
  const periodNames = state.periods.map(p => p.name.toLowerCase());
  if (periodNames.some(n => n.includes('1er') || n.includes('primer'))) {
    if (!periodNames.some(n => n.includes('2do') || n.includes('segundo'))) {
      dom.newPeriodName.value = '2do Parcial';
      return;
    } else if (!periodNames.some(n => n.includes('3er') || n.includes('tercer'))) {
      dom.newPeriodName.value = '3er Parcial';
      return;
    }
  }
  dom.newPeriodName.value = `Periodo ${state.periods.length + 1}`;
}

async function switchPeriod(newPeriod) {
  if (!newPeriod || newPeriod === state.currentPeriod) return;

  if (state.hasUnsavedChanges) {
    if (!confirm('Tienes cambios sin guardar en la fecha actual. ¿Deseas cambiar de periodo sin guardar?')) {
      if (dom.periodSelect) dom.periodSelect.value = state.currentPeriod;
      return;
    }
  }

  try {
    await window.SupabaseAPI.switchPeriod(newPeriod);
    state.currentPeriod = newPeriod;
    updatePeriodBadge();
    showToast(`Cambiado al periodo: ${newPeriod}`, 'info');
    await loadGroups();
  } catch (err) {
    showToast(`Error al cambiar periodo: ${err.message}`, 'error');
    if (dom.periodSelect) dom.periodSelect.value = state.currentPeriod;
  }
}

function syncNewPeriodModeUI() {
  const isCopy = dom.radioPeriodCopy ? dom.radioPeriodCopy.checked : true;
  if (dom.sourcePeriodGroup) {
    dom.sourcePeriodGroup.style.display = isCopy ? 'block' : 'none';
  }
}

function openNewPeriodModal() {
  suggestNextPeriodName();
  if (dom.radioPeriodCopy) dom.radioPeriodCopy.checked = true;
  syncNewPeriodModeUI();
  if (dom.sourcePeriodSelect && state.currentPeriod) {
    dom.sourcePeriodSelect.value = state.currentPeriod;
  }
  if (dom.newPeriodModal) {
    dom.newPeriodModal.classList.add('active');
  }
  if (dom.newPeriodName) {
    setTimeout(() => {
      dom.newPeriodName.focus();
      dom.newPeriodName.select();
    }, 100);
  }
}

function closeNewPeriodModal() {
  if (dom.newPeriodModal) {
    dom.newPeriodModal.classList.remove('active');
  }
}

async function handleCreateNewPeriod() {
  const name = dom.newPeriodName ? dom.newPeriodName.value.trim() : '';
  const sourcePeriod = dom.sourcePeriodSelect ? dom.sourcePeriodSelect.value : state.currentPeriod;
  const copyStudents = dom.radioPeriodCopy ? dom.radioPeriodCopy.checked : true;

  if (!name) {
    showToast('Por favor escribe un nombre para el nuevo periodo', 'warning');
    if (dom.newPeriodName) dom.newPeriodName.focus();
    return;
  }

  if (dom.btnSubmitNewPeriod) {
    dom.btnSubmitNewPeriod.disabled = true;
    dom.btnSubmitNewPeriod.textContent = 'Creando periodo...';
  }

  try {
    await window.SupabaseAPI.createPeriod(name, sourcePeriod, copyStudents);

    closeNewPeriodModal();
    showToast(
      copyStudents
        ? `¡Periodo "${name}" creado con éxito! Iniciando con 0 asistencias.`
        : `¡Periodo "${name}" creado en blanco! Ya puedes crear o habilitar grupos nuevos.`,
      'success'
    );

    await loadPeriods();
    await loadGroups();
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  } finally {
    if (dom.btnSubmitNewPeriod) {
      dom.btnSubmitNewPeriod.disabled = false;
      dom.btnSubmitNewPeriod.innerHTML = '<span>✨</span> Crear y Comenzar Periodo';
    }
  }
}

// ==========================================================================
// Carga de Datos desde la API
// ==========================================================================
async function loadGroups() {
  try {
    const groups = await window.SupabaseAPI.getGroups(state.currentPeriod);
    state.groups = groups;

    dom.groupSelect.innerHTML = '';
    if (groups.length === 0) {
      state.currentGroupFile = null;
      state.groupData = null;
      state.attendance = {};
      state.hasUnsavedChanges = false;
      updateSaveStatus(false);
      updateStats();

      dom.groupSelect.innerHTML = '<option value="">Sin grupos en este periodo</option>';
      dom.studentsList.innerHTML = `
        <div class="empty-period-state">
          <h3>El periodo "${escapeHtml(state.currentPeriod)}" aún no tiene grupos</h3>
          <p>Crea un grupo nuevo o habilita el auto-registro para que tus alumnos se den de alta directamente.</p>
          <div class="empty-period-actions">
            <button type="button" class="btn btn-primary" id="btnEmptyCreateGroup">Crear grupo nuevo</button>
            <button type="button" class="btn btn-outline-secondary" id="btnEmptyRegSettings">Configurar auto-registro</button>
          </div>
        </div>
      `;
      const btnEmptyCreate = document.getElementById('btnEmptyCreateGroup');
      const btnEmptyReg = document.getElementById('btnEmptyRegSettings');
      if (btnEmptyCreate) btnEmptyCreate.addEventListener('click', openCreateGroupModal);
      if (btnEmptyReg) btnEmptyReg.addEventListener('click', openRegSettingsModal);
      return;
    }

    groups.forEach((g) => {
      const opt = document.createElement('option');
      opt.value = g.filename;
      opt.textContent = `${g.group_name} (${g.total_students} alumnos)`;
      dom.groupSelect.appendChild(opt);
    });

    // Mantener selección si el grupo existe en este periodo, o tomar el primero
    let initialGroup = groups[0].filename;
    if (state.currentGroupFile && groups.some(g => g.filename === state.currentGroupFile)) {
      initialGroup = state.currentGroupFile;
    }
    dom.groupSelect.value = initialGroup;
    await selectGroup(initialGroup);
  } catch (err) {
    showToast(`Error al conectar con Supabase: ${err.message}`, 'error');
    if (dom.studentsList) {
      dom.studentsList.innerHTML = `<div class="loading-state"><p style="color:#b91c1c;font-weight:600;">Error al cargar grupos: ${err.message}</p></div>`;
    }
  }
}

async function selectGroup(filename) {
  state.currentGroupFile = filename;
  state.hasUnsavedChanges = false;
  state.filterOnlyRisk = false;
  updateSaveStatus(false);
  
  dom.studentsList.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Cargando alumnos de ${filename} (${state.currentPeriod})...</p>
    </div>
  `;

  try {
    const data = await window.SupabaseAPI.getGroup(filename, state.currentPeriod);
    state.groupData = data;
    syncAttendanceWithDate();
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
    dom.studentsList.innerHTML = `<div class="loading-state"><p style="color:var(--danger)">Error: ${err.message}</p></div>`;
  }
}

function getStudentKey(st) {
  return st.student_id || `row_${st.row_num}`;
}

function syncAttendanceWithDate() {
  if (!state.groupData || !state.groupData.students) return;

  state.attendance = {};
  const currentTargetDate = state.currentDate;

  // Si la fecha ya existe en los registros del Excel para este grupo, cargar los datos
  state.groupData.students.forEach(st => {
    const key = getStudentKey(st);
    const existingMark = st.attendance ? st.attendance[currentTargetDate] : '';
    state.attendance[key] = existingMark || '';
  });

  state.hasUnsavedChanges = false;
  updateSaveStatus(false);
  renderStudents();
  updateStats();
}

// ==========================================================================
// Renderizado de Alumnos
// ==========================================================================
function renderStudents(highlightStudentId = null) {
  if (!state.groupData || !state.groupData.students) return;

  const students = state.groupData.students;
  const hiddenCount = students.filter(st => st.hidden).length;

  // Actualizar botón de Mostrar Ocultos y su contador
  if (hiddenCount > 0) {
    dom.badgeHiddenCount.style.display = 'inline-block';
    dom.badgeHiddenCount.textContent = hiddenCount;
  } else {
    dom.badgeHiddenCount.style.display = 'none';
  }

  if (state.showHidden) {
    dom.iconShowHidden.textContent = '🙈';
    dom.textShowHidden.textContent = 'Ocultar dados de baja';
    dom.btnToggleShowHidden.classList.add('btn-primary');
    dom.btnToggleShowHidden.classList.remove('btn-outline-secondary');
  } else {
    dom.iconShowHidden.textContent = '👁️';
    dom.textShowHidden.textContent = 'Mostrar Ocultos';
    dom.btnToggleShowHidden.classList.remove('btn-primary');
    dom.btnToggleShowHidden.classList.add('btn-outline-secondary');
  }

  // Fechas evaluadas y filtrado según búsqueda, alumnos ocultos y filtro de riesgo (<80%)
  const evaluatedDates = getEvaluatedDateColumns();

  const filtered = students.filter(st => {
    if (!state.showHidden && st.hidden) return false;

    if (state.filterOnlyRisk) {
      const stats = getStudentRiskStats(st, evaluatedDates);
      if (!stats.isRisk) return false;
    }

    if (!state.searchQuery) return true;
    const q = state.searchQuery;
    return st.nombre_completo.toLowerCase().includes(q) ||
           st.student_id.toLowerCase().includes(q) ||
           String(st.num).includes(q) ||
           (st.email && st.email.toLowerCase().includes(q));
  });

  if (filtered.length === 0) {
    const msg = state.filterOnlyRisk
      ? `🎉 ¡Excelente! No hay alumnos con menos del 80% de asistencia en este grupo.`
      : (state.searchQuery 
        ? `No se encontraron alumnos con el filtro "${state.searchQuery}".` 
        : (hiddenCount > 0 && !state.showHidden)
          ? `Todos los alumnos de este grupo están ocultos. Haz clic en "Mostrar Ocultos" para verlos.`
          : `No hay alumnos registrados en este grupo. Agrega uno con el botón "+ Agregar Alumno".`);

    dom.studentsList.innerHTML = `
      <div class="loading-state">
        <p>${msg}</p>
      </div>
    `;
    return;
  }

  // Generar HTML de cada fila de alumno
  const html = filtered.map((st, index) => {
    const key = getStudentKey(st);
    const mark = state.attendance[key] || '';
    const isHidden = !!st.hidden;
    const statusClass = mark === '*' ? 'status-p' : 
                        mark === '/' ? 'status-a' : 
                        mark === 'R' ? 'status-r' : 
                        mark === 'J' ? 'status-j' : '';

    const focusedClass = index === state.focusedIndex ? 'focused' : '';
    const hiddenClass = isHidden ? 'is-hidden' : '';
    const isHighlighted = (highlightStudentId && (st.student_id === highlightStudentId || key === highlightStudentId)) ? 'highlight-new' : '';

    const stats = getStudentRiskStats(st, evaluatedDates);
    const riskBadge = (stats.isRisk && !isHidden)
      ? `<span class="badge-risk-inline" title="Asistencia menor al 80% (${stats.pct}% en ${stats.totalDates} clases). Clic para ver historial">⚠️ ${stats.pct}%</span>`
      : '';

    const historyPills = renderHistoryPills(st);

    const emailDisplay = st.email ? `&bull; ${escapeHtml(st.email)}` : '';
    const hiddenBadge = isHidden ? `<span class="badge-hidden">Oculto / Inactivo</span>` : '';

    return `
      <div class="student-row ${statusClass} ${focusedClass} ${hiddenClass} ${isHighlighted}" 
           data-index="${index}" 
           data-id="${key}" 
           data-row="${st.row_num}"
           tabindex="0">
        <div class="col-num">${st.num}</div>
        <div class="col-info">
          <div class="student-name-row">
            <div class="student-name">${escapeHtml(st.apellido_paterno)} ${escapeHtml(st.apellido_materno)} ${escapeHtml(st.nombres)}</div>
            ${riskBadge}
            ${hiddenBadge}
          </div>
        </div>
        <div class="col-history" title="Historial de asistencia (${stats.pct}%). Clic para ver historial completo">
          ${historyPills}
        </div>
        <div class="col-actions">
          <div class="attendance-toggle-group">
            <button type="button" 
                    class="att-btn btn-p ${mark === '*' ? 'active' : ''}" 
                    data-mark="*" 
                    title="Presente (*)">
              <span>*</span> Presente
            </button>
            <button type="button" 
                    class="att-btn btn-a ${mark === '/' ? 'active' : ''}" 
                    data-mark="/" 
                    title="Falta (/)">
              <span>/</span> Falta
            </button>
          </div>
        </div>
        <div class="col-manage">
          <button type="button" 
                  class="btn-row-action btn-row-hide" 
                  data-action="toggle-hide"
                  title="${isHidden ? 'Mostrar / Reactivar alumno en la lista' : 'Ocultar alumno (dar de baja temporal)'}">
            ${isHidden ? '👁️' : '🙈'}
          </button>
          <button type="button" 
                  class="btn-row-action btn-row-delete" 
                  data-action="delete"
                  title="Eliminar alumno permanentemente del Excel">
            🗑️
          </button>
        </div>
      </div>
    `;
  }).join('');

  dom.studentsList.innerHTML = html;

  // Asignar eventos de clic a los botones de asistencia
  dom.studentsList.querySelectorAll('.att-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const row = btn.closest('.student-row');
      const studentId = row.getAttribute('data-id');
      const mark = btn.getAttribute('data-mark');
      
      const currentMark = state.attendance[studentId];
      const newMark = (currentMark === mark) ? '' : mark;
      
      setStudentMark(studentId, newMark);
    });
  });

  // Asignar eventos de gestión (Ocultar y Eliminar)
  dom.studentsList.querySelectorAll('.btn-row-action').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const row = btn.closest('.student-row');
      const studentKey = row.getAttribute('data-id');
      const student = state.groupData.students.find(s => getStudentKey(s) === studentKey);
      if (!student) return;

      const action = btn.getAttribute('data-action');
      if (action === 'toggle-hide') {
        toggleHideStudent(student);
      } else if (action === 'delete') {
        openDeleteStudentModal(student);
      }
    });
  });

  // Clic en historial o badge de riesgo para abrir historial individual del alumno
  dom.studentsList.querySelectorAll('.col-history, .badge-risk-inline').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const row = el.closest('.student-row');
      const studentKey = row.getAttribute('data-id');
      const student = state.groupData.students.find(s => getStudentKey(s) === studentKey);
      if (student) {
        openStudentHistoryModal(student);
      }
    });
  });

  // Foco al hacer clic en una fila
  dom.studentsList.querySelectorAll('.student-row').forEach((row, idx) => {
    row.addEventListener('click', () => {
      setFocusedIndex(idx);
    });
  });

  // Scroll al alumno resaltado si aplica
  if (highlightStudentId) {
    const highlightedRow = dom.studentsList.querySelector('.student-row.highlight-new');
    if (highlightedRow) {
      highlightedRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }
}

function renderHistoryPills(student) {
  if (!state.groupData || !state.groupData.date_columns) return '';
  const dates = state.groupData.date_columns.map(d => d.date);
  const pastDates = dates.filter(d => d !== state.currentDate).slice(-4);
  if (pastDates.length === 0) return '<span style="font-size:0.7rem; color:var(--text-muted);">Sin historial</span>';

  return pastDates.map(d => {
    const mark = student.attendance ? student.attendance[d] : '';
    let pillClass = 'empty';
    let label = '-';
    if (mark === '*') { pillClass = 'p'; label = '*'; }
    else if (mark === '/') { pillClass = 'a'; label = '/'; }
    else if (mark === 'R') { pillClass = 'r'; label = 'R'; }
    else if (mark === 'J') { pillClass = 'j'; label = 'J'; }
    return `<span class="history-pill ${pillClass}" title="${d}: ${mark || 'Sin registro'}">${label}</span>`;
  }).join('');
}

function setStudentMark(studentId, mark) {
  state.attendance[studentId] = mark;
  state.hasUnsavedChanges = true;
  updateSaveStatus(true);
  updateRowUI(studentId, mark);
  updateStats();
}

function updateRowUI(studentId, mark) {
  const row = dom.studentsList.querySelector(`.student-row[data-id="${studentId}"]`);
  if (!row) return;

  row.classList.remove('status-p', 'status-a', 'status-r', 'status-j');
  if (mark === '*') row.classList.add('status-p');
  else if (mark === '/') row.classList.add('status-a');
  else if (mark === 'R') row.classList.add('status-r');
  else if (mark === 'J') row.classList.add('status-j');

  row.querySelectorAll('.att-btn').forEach(btn => {
    const btnMark = btn.getAttribute('data-mark');
    if (btnMark === mark) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

function setFocusedIndex(idx) {
  const rows = dom.studentsList.querySelectorAll('.student-row');
  if (idx < 0 || idx >= rows.length) return;
  state.focusedIndex = idx;
  rows.forEach((r, i) => {
    if (i === idx) {
      r.classList.add('focused');
      r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else {
      r.classList.remove('focused');
    }
  });
}

// ==========================================================================
// Estadísticas en Vivo
// ==========================================================================
function updateStats() {
  if (!state.groupData || !state.groupData.students) {
    if (dom.statTotal) dom.statTotal.textContent = '0';
    if (dom.statPresent) dom.statPresent.textContent = '0';
    if (dom.statAbsent) dom.statAbsent.textContent = '0';
    if (dom.statPresentPct) dom.statPresentPct.textContent = '(0%)';
    if (dom.statAbsentPct) dom.statAbsentPct.textContent = '(0%)';
    if (dom.statRisk) dom.statRisk.textContent = '0';
    if (dom.statRiskPct) dom.statRiskPct.textContent = '(0%)';
    if (dom.riskSectionBanner) dom.riskSectionBanner.style.display = 'none';
    if (dom.btnFilterRiskToolbar) dom.btnFilterRiskToolbar.style.display = 'none';
    if (dom.badgeHiddenCount) dom.badgeHiddenCount.style.display = 'none';
    return;
  }

  const allStudents = state.groupData.students;
  const activeStudents = allStudents.filter(st => !st.hidden);
  const hiddenStudents = allStudents.filter(st => st.hidden);

  const total = allStudents.length;
  const activeTotal = activeStudents.length;

  let p = 0, a = 0;

  activeStudents.forEach(st => {
    const key = getStudentKey(st);
    const mark = state.attendance[key];
    if (mark === '*') p++;
    else if (mark === '/') a++;
  });

  if (hiddenStudents.length > 0) {
    dom.statTotal.innerHTML = `${total} <span style="font-size:0.75rem; font-weight:600; color:var(--text-muted);">(${activeTotal} act. / ${hiddenStudents.length} ocultos)</span>`;
  } else {
    dom.statTotal.textContent = total;
  }

  dom.statPresent.textContent = p;
  dom.statAbsent.textContent = a;

  const pPct = activeTotal > 0 ? Math.round((p / activeTotal) * 100) : 0;
  const aPct = activeTotal > 0 ? Math.round((a / activeTotal) * 100) : 0;

  dom.statPresentPct.textContent = `(${pPct}%)`;
  dom.statAbsentPct.textContent = `(${aPct}%)`;

  // Cálculo de alumnos en riesgo (< 80% de asistencia)
  const riskList = getRiskStudentsList();
  const riskCount = riskList.length;
  const riskPct = activeTotal > 0 ? Math.round((riskCount / activeTotal) * 100) : 0;

  if (dom.statRisk) dom.statRisk.textContent = riskCount;
  if (dom.statRiskPct) dom.statRiskPct.textContent = `(${riskPct}%)`;

  if (dom.cardRiskStudents) {
    if (riskCount > 0) {
      dom.cardRiskStudents.classList.add('has-risk');
      if (dom.badgeRiskStatus) {
        dom.badgeRiskStatus.textContent = `${riskCount} en riesgo`;
      }
    } else {
      dom.cardRiskStudents.classList.remove('has-risk');
      if (dom.badgeRiskStatus) {
        dom.badgeRiskStatus.textContent = 'Al corriente';
      }
    }
  }

  // Actualizar banner destacado de riesgo
  if (dom.riskSectionBanner) {
    if (riskCount > 0) {
      dom.riskSectionBanner.style.display = 'block';
      if (dom.riskBannerTitle) {
        dom.riskBannerTitle.textContent = `${riskCount} ${riskCount === 1 ? 'alumno' : 'alumnos'} con menos del 80% de asistencias`;
      }
      if (dom.toolbarRiskCount) dom.toolbarRiskCount.textContent = riskCount;
      if (dom.btnFilterRiskToolbar) dom.btnFilterRiskToolbar.style.display = 'inline-flex';
    } else {
      dom.riskSectionBanner.style.display = 'none';
      if (dom.btnFilterRiskToolbar) dom.btnFilterRiskToolbar.style.display = 'none';
    }
  }

  // Actualizar estado visual de los botones de filtro
  if (dom.btnFilterRiskToggle) {
    if (state.filterOnlyRisk) {
      dom.btnFilterRiskToggle.classList.add('active');
      if (dom.btnFilterRiskText) dom.btnFilterRiskText.textContent = 'Ver Todos';
      if (dom.btnFilterRiskIcon) dom.btnFilterRiskIcon.textContent = '👥';
    } else {
      dom.btnFilterRiskToggle.classList.remove('active');
      if (dom.btnFilterRiskText) dom.btnFilterRiskText.textContent = 'Filtrar en Lista';
      if (dom.btnFilterRiskIcon) dom.btnFilterRiskIcon.textContent = '🔍';
    }
  }
  if (dom.btnFilterRiskToolbar) {
    if (state.filterOnlyRisk) {
      dom.btnFilterRiskToolbar.classList.add('active');
    } else {
      dom.btnFilterRiskToolbar.classList.remove('active');
    }
  }
}

function updateSaveStatus(unsaved) {
  state.hasUnsavedChanges = unsaved;
  if (unsaved) {
    dom.saveStatusIndicator.className = 'save-status-indicator unsaved';
    dom.saveStatusIndicator.querySelector('.status-text').textContent = 'Cambios sin guardar';
  } else {
    dom.saveStatusIndicator.className = 'save-status-indicator';
    dom.saveStatusIndicator.querySelector('.status-text').textContent = 'Guardado';
  }
}

// ==========================================================================
// Acciones Rápidas
// ==========================================================================
function markAll(mark) {
  if (!state.groupData || !state.groupData.students) return;
  // Solo marcar alumnos activos (no ocultos)
  let count = 0;
  state.groupData.students.forEach(st => {
    if (!st.hidden) {
      const key = getStudentKey(st);
      state.attendance[key] = mark;
      count++;
    }
  });
  state.hasUnsavedChanges = true;
  updateSaveStatus(true);
  renderStudents();
  updateStats();
  const label = mark === '*' ? 'Presentes (*)' : 'Faltas (/)';
  showToast(`${count} alumnos activos marcados como ${label}`, 'info');
}

function invertMarks() {
  if (!state.groupData || !state.groupData.students) return;
  state.groupData.students.forEach(st => {
    if (!st.hidden) {
      const key = getStudentKey(st);
      const current = state.attendance[key];
      if (current === '*') state.attendance[key] = '/';
      else if (current === '/') state.attendance[key] = '*';
    }
  });
  state.hasUnsavedChanges = true;
  updateSaveStatus(true);
  renderStudents();
  updateStats();
  showToast('Se invirtieron las marcas de asistencia y falta', 'info');
}

function toggleShowHidden() {
  state.showHidden = !state.showHidden;
  renderStudents();
  if (state.showHidden) {
    showToast('Mostrando todos los alumnos (incluyendo inactivos/ocultos)', 'info');
  } else {
    showToast('Ocultando alumnos dados de baja', 'info');
  }
}

// ==========================================================================
// Gestión de Alumnos: Ocultar / Mostrar
// ==========================================================================
async function toggleHideStudent(student) {
  if (!state.currentGroupFile) return;

  const targetHidden = !student.hidden;
  const studentName = student.nombre_completo;

  try {
    await window.SupabaseAPI.toggleHideStudent(
      state.currentGroupFile,
      student.student_id,
      targetHidden,
      state.currentPeriod
    );

    student.hidden = targetHidden;
    renderStudents();
    updateStats();

    if (targetHidden) {
      showToast(`🙈 Alumno "${studentName}" ocultado de la lista activa`, 'info');
    } else {
      showToast(`👁️ Alumno "${studentName}" visible nuevamente`, 'success');
    }
  } catch (err) {
    showToast(`Error al ocultar/mostrar alumno: ${err.message}`, 'error');
  }
}

// ==========================================================================
// Gestión de Alumnos: Agregar Alumno (Modal y API)
// ==========================================================================
function openAddStudentModal() {
  if (!state.currentGroupFile) {
    showToast('Selecciona un grupo primero', 'error');
    return;
  }

  dom.addStudentForm.reset();
  dom.inputId.value = '';
  
  const nextNum = state.groupData && state.groupData.students ? state.groupData.students.length + 1 : 1;
  dom.previewNum.textContent = `#${nextNum}`;
  dom.previewName.textContent = 'Nombre del Alumno';
  if (dom.previewMeta) dom.previewMeta.style.display = 'none';

  dom.addStudentModal.classList.add('active');
  setTimeout(() => dom.inputApPaterno.focus(), 100);
}

function closeAddStudentModal() {
  dom.addStudentModal.classList.remove('active');
}

function updateAddStudentPreview() {
  const apPat = dom.inputApPaterno.value.trim();
  const apMat = dom.inputApMaterno.value.trim();
  const nombres = dom.inputNombres.value.trim();
  const idVal = dom.inputId.value.trim() || 'Auto-generada';
  const emailVal = dom.inputEmail.value.trim() || 'Sin correo';

  const full = [apPat, apMat, nombres].filter(Boolean).join(' ');
  dom.previewName.textContent = full || 'Nombre del Alumno';
  if (dom.previewMeta) dom.previewMeta.style.display = 'none';
}

async function submitAddStudent(stayOpen = false) {
  const apPat = dom.inputApPaterno.value.trim();
  const apMat = dom.inputApMaterno.value.trim();
  const nombres = dom.inputNombres.value.trim();
  const studentId = dom.inputId.value.trim();
  const email = dom.inputEmail.value.trim();

  if (!apPat || !nombres) {
    showToast('El Apellido Paterno y los Nombres son obligatorios', 'error');
    if (!apPat) dom.inputApPaterno.focus();
    else dom.inputNombres.focus();
    return;
  }

  dom.btnSubmitAdd.disabled = true;
  dom.btnAddAndAnother.disabled = true;

  try {
    const result = await window.SupabaseAPI.addStudent(
      state.currentGroupFile,
      {
        apellido_paterno: apPat,
        apellido_materno: apMat,
        nombres: nombres,
        student_id: studentId,
        email: email
      },
      state.currentPeriod
    );

    const createdStudent = result.student;
    state.groupData.students.push(createdStudent);
    state.attendance[getStudentKey(createdStudent)] = '';

    showToast(`✓ Alumno "${createdStudent.nombre_completo}" agregado`, 'success');
    renderStudents(createdStudent.student_id);
    updateStats();

    if (stayOpen) {
      dom.addStudentForm.reset();
      dom.inputId.value = '';
      const nextNum = state.groupData.students.length + 1;
      dom.previewNum.textContent = `#${nextNum}`;
      updateAddStudentPreview();
      dom.inputApPaterno.focus();
    } else {
      closeAddStudentModal();
    }
  } catch (err) {
    showToast(`Error al guardar alumno: ${err.message}`, 'error');
  } finally {
    dom.btnSubmitAdd.disabled = false;
    dom.btnAddAndAnother.disabled = false;
  }
}

// ==========================================================================
// Gestión de Alumnos: Eliminar Alumno (Modal y API)
// ==========================================================================
function openDeleteStudentModal(student) {
  state.studentToDelete = student;
  dom.delStudentNum.textContent = `#${student.num}`;
  dom.delStudentName.textContent = student.nombre_completo;
  if (dom.delStudentMeta) dom.delStudentMeta.style.display = 'none';
  
  dom.deleteStudentModal.classList.add('active');
}

function closeDeleteStudentModal() {
  state.studentToDelete = null;
  dom.deleteStudentModal.classList.remove('active');
}

async function confirmDeleteStudent() {
  if (!state.studentToDelete || !state.currentGroupFile) return;

  const student = state.studentToDelete;
  dom.btnConfirmDelete.disabled = true;

  try {
    await window.SupabaseAPI.deleteStudent(
      state.currentGroupFile,
      student.student_id,
      state.currentPeriod
    );

    // Eliminar de state en memoria y re-numerar
    const deletedIndex = state.groupData.students.findIndex(s => getStudentKey(s) === getStudentKey(student));
    if (deletedIndex !== -1) {
      state.groupData.students.splice(deletedIndex, 1);
    }
    delete state.attendance[getStudentKey(student)];

    // Re-indexar números de lista y row_nums
    state.groupData.students.forEach((st, idx) => {
      st.num = String(idx + 1);
      st.row_num = idx + 2;
    });

    closeDeleteStudentModal();
    showToast(`✓ Alumno "${student.nombre_completo}" eliminado permanentemente`, 'success');
    renderStudents();
    updateStats();
  } catch (err) {
    showToast(`Error al eliminar alumno: ${err.message}`, 'error');
  } finally {
    dom.btnConfirmDelete.disabled = false;
  }
}

// ==========================================================================
// Guardar Asistencia (API POST)
// ==========================================================================
async function saveAttendance() {
  if (!state.currentGroupFile) {
    showToast('Selecciona un grupo primero', 'error');
    return;
  }

  dom.saveStatusIndicator.className = 'save-status-indicator saving';
  dom.saveStatusIndicator.querySelector('.status-text').textContent = 'Guardando en Supabase...';
  dom.btnSave.disabled = true;

  try {
    const marksPayload = {};
    if (state.groupData && state.groupData.students) {
      state.groupData.students.forEach(st => {
        const key = getStudentKey(st);
        marksPayload[st.student_id] = state.attendance[key] || '';
      });
    }

    const result = await window.SupabaseAPI.saveAttendance(
      state.currentGroupFile,
      state.currentDate,
      marksPayload,
      state.currentPeriod
    );

    updateSaveStatus(false);
    showToast(`✓ Asistencia guardada en Supabase (${result.filename})`, 'success');

    // Actualizar datos del grupo en memoria
    if (state.groupData) {
      state.groupData.students.forEach(st => {
        if (!st.attendance) st.attendance = {};
        const key = getStudentKey(st);
        st.attendance[state.currentDate] = state.attendance[key];
      });

      // Añadir la columna de fecha a date_columns si era nueva
      const dateExists = state.groupData.date_columns.some(d => d.date === state.currentDate);
      if (!dateExists) {
        state.groupData.date_columns.push({
          col_letter: result.column,
          col_idx: 0,
          date: state.currentDate,
          raw_val: ''
        });
      }
    }

    renderStudents();
  } catch (err) {
    updateSaveStatus(true);
    showToast(`Error al guardar: ${err.message}`, 'error');
  } finally {
    dom.btnSave.disabled = false;
  }
}

// ==========================================================================
// Atajos de Teclado
// ==========================================================================
function handleGlobalKeydown(e) {
  // Si presiona Escape, cerrar cualquier modal activo
  if (e.key === 'Escape') {
    if (dom.addStudentModal.classList.contains('active')) {
      closeAddStudentModal();
      return;
    }
    if (dom.deleteStudentModal.classList.contains('active')) {
      closeDeleteStudentModal();
      return;
    }
    if (dom.matrixModal.classList.contains('active')) {
      closeMatrixModal();
      return;
    }
    if (dom.riskModal && dom.riskModal.classList.contains('active')) {
      closeRiskModal();
      return;
    }
    if (dom.studentHistoryModal && dom.studentHistoryModal.classList.contains('active')) {
      closeStudentHistoryModal();
      return;
    }
    if (dom.regSettingsModal && dom.regSettingsModal.classList.contains('active')) {
      closeRegSettingsModal();
      return;
    }
    if (dom.createGroupModal && dom.createGroupModal.classList.contains('active')) {
      closeCreateGroupModal();
      return;
    }
    if (dom.newPeriodModal && dom.newPeriodModal.classList.contains('active')) {
      closeNewPeriodModal();
      return;
    }
  }

  // Alt+A o Option+A para abrir Modal de Agregar Alumno
  if (e.altKey && (e.key === 'a' || e.key === 'A' || e.key === 'å')) {
    e.preventDefault();
    openAddStudentModal();
    return;
  }

  // Ignorar otros atajos si el usuario está dentro de un input o modal
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
    return;
  }

  // Ctrl+S o Cmd+S para Guardar
  if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
    e.preventDefault();
    saveAttendance();
    return;
  }

  const rows = dom.studentsList.querySelectorAll('.student-row');
  if (rows.length === 0) return;

  // Flecha Abajo
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    const nextIdx = (state.focusedIndex + 1) % rows.length;
    setFocusedIndex(nextIdx);
    return;
  }

  // Flecha Arriba
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    const prevIdx = state.focusedIndex <= 0 ? rows.length - 1 : state.focusedIndex - 1;
    setFocusedIndex(prevIdx);
    return;
  }

  // Marcar con teclas directas sobre el alumno seleccionado
  if (state.focusedIndex >= 0 && state.focusedIndex < rows.length) {
    const currentRow = rows[state.focusedIndex];
    const studentId = currentRow.getAttribute('data-id');

    let newMark = null;
    if (e.key === 'p' || e.key === 'P' || e.key === '*') {
      newMark = '*';
    } else if (e.key === 'f' || e.key === 'F' || e.key === '/') {
      newMark = '/';
    }

    if (newMark !== null) {
      e.preventDefault();
      setStudentMark(studentId, newMark);
      if (state.focusedIndex < rows.length - 1) {
        setFocusedIndex(state.focusedIndex + 1);
      }
    }
  }
}

// ==========================================================================
// Modal: Matriz Completa de Asistencias
// ==========================================================================
function openMatrixModal() {
  if (!state.groupData || !state.groupData.students) {
    showToast('No hay datos del grupo cargados', 'error');
    return;
  }

  const students = state.groupData.students;
  const dateColumns = state.groupData.date_columns || [];
  
  dom.matrixModalTitle.textContent = `Historial de Asistencias - ${state.groupData.group_name}`;

  if (dateColumns.length === 0) {
    dom.matrixTableContainer.innerHTML = `
      <div style="padding: 24px; text-align: center; color: var(--text-muted);">
        Aún no hay fechas registradas en este archivo Excel. Guarda la primera fecha para ver el historial aquí.
      </div>
    `;
    dom.matrixModal.classList.add('active');
    return;
  }

  let tableHtml = `
    <table class="matrix-table">
      <thead>
        <tr>
          <th>Nº</th>
          <th class="th-student">Nombre del Alumno</th>
  `;

  dateColumns.forEach(d => {
    tableHtml += `<th>${formatDateDisplay(d.date)}</th>`;
  });

  tableHtml += `
          <th>Total %</th>
        </tr>
      </thead>
      <tbody>
  `;

  students.forEach(st => {
    let presentCount = 0;
    let totalDates = dateColumns.length;

    const isHidden = !!st.hidden;
    const hiddenStyle = isHidden ? 'style="opacity:0.6; text-decoration:line-through;"' : '';
    const hiddenTag = isHidden ? ' <span style="font-size:0.7rem; color:var(--text-muted);">(Oculto)</span>' : '';

    tableHtml += `
      <tr ${hiddenStyle}>
        <td>${st.num}</td>
        <td class="td-student">${escapeHtml(st.apellido_paterno)} ${escapeHtml(st.apellido_materno)} ${escapeHtml(st.nombres)}${hiddenTag}</td>
    `;

    dateColumns.forEach(d => {
      const mark = st.attendance ? st.attendance[d.date] : '';
      let markClass = '';
      if (mark === '*') { markClass = 'matrix-mark-p'; presentCount++; }
      else if (mark === '/') markClass = 'matrix-mark-a';
      else if (mark === 'R') { markClass = 'matrix-mark-r'; presentCount += 0.8; }
      else if (mark === 'J') { markClass = 'matrix-mark-j'; presentCount++; }

      tableHtml += `<td class="${markClass}">${mark || '-'}</td>`;
    });

    const pct = totalDates > 0 ? Math.round((presentCount / totalDates) * 100) : 0;
    tableHtml += `<td><strong>${pct}%</strong></td></tr>`;
  });

  tableHtml += `</tbody></table>`;
  dom.matrixTableContainer.innerHTML = tableHtml;
  dom.matrixModal.classList.add('active');
}

function closeMatrixModal() {
  dom.matrixModal.classList.remove('active');
}

// ==========================================================================
// Alumnos en Riesgo (< 80% de Asistencias) y Cálculo de Estadísticas
// ==========================================================================
function getEvaluatedDateColumns() {
  if (!state.groupData || !state.groupData.date_columns) return [];
  const allCols = state.groupData.date_columns;
  const students = state.groupData.students || [];

  return allCols.filter(col => {
    // Verificar si algún alumno tiene una marca registrada para esta fecha en el Excel
    const hasStudentRecord = students.some(st => {
      const mark = st.attendance ? (st.attendance[col.date] || '').trim() : '';
      return mark !== '';
    });
    if (hasStudentRecord) return true;

    // Verificar si la fecha coincide con la actual en memoria y tiene alguna marca
    if (col.date === state.currentDate) {
      return Object.values(state.attendance).some(m => (m || '').trim() !== '');
    }

    return false;
  });
}

function getStudentRiskStats(student, evaluatedDates = null) {
  const dates = evaluatedDates || getEvaluatedDateColumns();
  const totalDates = dates.length;

  let presentCount = 0;
  let absentCount = 0;
  let excusedCount = 0;
  let lateCount = 0;
  let emptyCount = 0;

  const historyDetails = dates.map(col => {
    const dStr = col.date;
    const key = getStudentKey(student);
    let mark = '';
    if (dStr === state.currentDate && state.attendance[key] !== undefined) {
      mark = state.attendance[key];
    } else {
      mark = student.attendance ? (student.attendance[dStr] || '') : '';
    }
    mark = (mark || '').trim();

    let type = 'empty';
    let label = 'Sin registro';
    let markChar = '-';

    if (mark === '*') {
      type = 'p';
      label = 'Presente (*)';
      markChar = '*';
      presentCount += 1;
    } else if (mark === '/') {
      type = 'a';
      label = 'Falta (/)';
      markChar = '/';
      absentCount += 1;
    } else if (mark === 'J') {
      type = 'j';
      label = 'Justificada (J)';
      markChar = 'J';
      excusedCount += 1;
      presentCount += 1;
    } else if (mark === 'R') {
      type = 'r';
      label = 'Retardo (R)';
      markChar = 'R';
      lateCount += 1;
      presentCount += 0.8;
    } else {
      emptyCount += 1;
      absentCount += 1;
    }

    return {
      date: dStr,
      mark: mark || '-',
      markChar,
      type,
      label
    };
  });

  const effectivePresent = Math.round(presentCount * 10) / 10;
  const pct = totalDates > 0 ? Math.round((presentCount / totalDates) * 100) : 100;
  const isRisk = totalDates > 0 && pct < 80;

  const maxAllowedAbsences = Math.floor(totalDates * 0.2);
  const minRequiredPresent = Math.ceil(totalDates * 0.8);
  const excessAbsences = Math.max(0, absentCount - maxAllowedAbsences);

  return {
    student,
    totalDates,
    presentCount: effectivePresent,
    absentCount,
    excusedCount,
    lateCount,
    emptyCount,
    pct,
    isRisk,
    maxAllowedAbsences,
    minRequiredPresent,
    excessAbsences,
    historyDetails
  };
}

function getRiskStudentsList() {
  if (!state.groupData || !state.groupData.students) return [];
  const evaluatedDates = getEvaluatedDateColumns();
  if (evaluatedDates.length === 0) return [];

  const students = state.groupData.students;
  const list = [];

  students.forEach(st => {
    if (!state.showHidden && st.hidden) return;

    const stats = getStudentRiskStats(st, evaluatedDates);
    if (stats.isRisk) {
      list.push(stats);
    }
  });

  // Ordenar por menor porcentaje de asistencia (más crítico primero)
  list.sort((a, b) => a.pct - b.pct);
  return list;
}

function toggleFilterRisk() {
  state.filterOnlyRisk = !state.filterOnlyRisk;
  renderStudents();
  updateStats();
  if (state.filterOnlyRisk) {
    showToast('Mostrando solo alumnos con menos del 80% de asistencia', 'info');
  } else {
    showToast('Mostrando todos los alumnos', 'info');
  }
}

// ==========================================================================
// Modal: Alumnos con Menos del 80% de Asistencias
// ==========================================================================
function openRiskModal() {
  if (!state.groupData || !state.groupData.students) {
    showToast('No hay datos del grupo cargados', 'error');
    return;
  }

  const evaluatedDates = getEvaluatedDateColumns();
  const riskList = getRiskStudentsList();
  const totalClasses = evaluatedDates.length;
  const minRequired = Math.ceil(totalClasses * 0.8);
  const maxAbsences = Math.floor(totalClasses * 0.2);

  if (dom.riskModalSubtitle) {
    dom.riskModalSubtitle.textContent = `Grupo: ${state.groupData.group_name} • ${riskList.length} ${riskList.length === 1 ? 'alumno' : 'alumnos'} con menos del 80% de asistencia`;
  }
  if (dom.rssRiskCount) dom.rssRiskCount.textContent = riskList.length;
  if (dom.rssTotalClasses) dom.rssTotalClasses.textContent = `${totalClasses} ${totalClasses === 1 ? 'clase' : 'clases'}`;
  if (dom.rssMinRequired) dom.rssMinRequired.textContent = `${minRequired} asist.`;
  if (dom.rssMaxAbsences) dom.rssMaxAbsences.textContent = `${maxAbsences} faltas máx.`;

  state.riskSearchQuery = '';
  if (dom.riskSearchInput) dom.riskSearchInput.value = '';

  renderRiskModalContent();
  dom.riskModal.classList.add('active');
}

function closeRiskModal() {
  dom.riskModal.classList.remove('active');
}

function setRiskViewMode(mode) {
  state.riskViewMode = mode;
  if (mode === 'cards') {
    if (dom.btnRiskViewCards) dom.btnRiskViewCards.classList.add('active');
    if (dom.btnRiskViewTable) dom.btnRiskViewTable.classList.remove('active');
    if (dom.riskCardsContainer) dom.riskCardsContainer.style.display = 'flex';
    if (dom.riskTableContainer) dom.riskTableContainer.style.display = 'none';
  } else {
    if (dom.btnRiskViewCards) dom.btnRiskViewCards.classList.remove('active');
    if (dom.btnRiskViewTable) dom.btnRiskViewTable.classList.add('active');
    if (dom.riskCardsContainer) dom.riskCardsContainer.style.display = 'none';
    if (dom.riskTableContainer) dom.riskTableContainer.style.display = 'block';
  }
  renderRiskModalContent();
}

function onRiskSearchInput(e) {
  state.riskSearchQuery = (e.target.value || '').toLowerCase().trim();
  renderRiskModalContent();
}

function renderRiskModalContent() {
  const evaluatedDates = getEvaluatedDateColumns();
  let riskList = getRiskStudentsList();

  if (state.riskSearchQuery) {
    const q = state.riskSearchQuery;
    riskList = riskList.filter(item => {
      const st = item.student;
      return st.nombre_completo.toLowerCase().includes(q) ||
             st.student_id.toLowerCase().includes(q) ||
             String(st.num).includes(q);
    });
  }

  if (riskList.length === 0) {
    const emptyMsg = state.riskSearchQuery
      ? `<div style="text-align: center; padding: 24px; color: var(--text-muted);"><p>No se encontraron alumnos en riesgo que coincidan con "${escapeHtml(state.riskSearchQuery)}".</p></div>`
      : `
        <div style="text-align: center; padding: 40px 20px;">
          <div style="font-size: 3.5rem; margin-bottom: 12px;">🎉</div>
          <h3 style="color: var(--success); font-size: 1.3rem; margin-bottom: 8px;">¡Excelente! Ningún alumno tiene menos del 80% de asistencias</h3>
          <p style="color: var(--text-muted); max-width: 520px; margin: 0 auto;">
            Todos los alumnos activos de este grupo cumplen con el 80% de asistencias mínimas requeridas sobre las ${evaluatedDates.length} fechas registradas.
          </p>
        </div>
      `;
    dom.riskCardsContainer.innerHTML = emptyMsg;
    dom.riskTableContainer.innerHTML = emptyMsg;
    return;
  }

  // Renderizar vista de tarjetas con desglose cronológico
  dom.riskCardsContainer.innerHTML = riskList.map(item => {
    const st = item.student;
    const isSevere = item.pct < 65;
    const riskLevelClass = isSevere ? 'severe-risk' : 'moderate-risk';
    const pillClass = isSevere ? 'severe' : 'moderate';
    const fillClass = isSevere ? 'severe' : 'moderate';
    const hiddenTag = st.hidden ? '<span class="badge-hidden">Oculto / Baja</span>' : '';

    const chipsHtml = item.historyDetails.map(h => {
      return `<span class="risk-chip chip-${h.type}" title="${formatDateDisplay(h.date)}: ${h.label}">
        <strong>${formatDateDisplay(h.date).slice(0, 5)}</strong> ${h.markChar}
      </span>`;
    }).join('');

    return `
      <div class="risk-card ${riskLevelClass}">
        <div class="risk-card-top">
          <div class="risk-student-meta">
            <div class="risk-student-num">#${st.num}</div>
            <div>
              <div class="risk-student-name">${escapeHtml(st.apellido_paterno)} ${escapeHtml(st.apellido_materno)} ${escapeHtml(st.nombres)}</div>
              <div class="risk-student-badges">
                ${hiddenTag}
              </div>
            </div>
          </div>
          <div class="risk-pct-pill ${pillClass}">
            <span>⚠️</span> ${item.pct}% Asistencia
          </div>
        </div>

        <div class="risk-progress-wrapper">
          <div class="risk-progress-bar-bg">
            <div class="risk-progress-fill ${fillClass}" style="width: ${Math.min(100, item.pct)}%"></div>
            <div class="risk-threshold-marker">
              <span class="risk-threshold-label">80% Mínimo</span>
            </div>
            <div class="risk-threshold-line"></div>
          </div>
        </div>

        <div class="risk-counts-row">
          <div class="risk-count-item">
            <span>Asistencias:</span>
            <strong>${item.presentCount} / ${item.totalDates}</strong>
          </div>
          <div class="risk-count-item" style="color: var(--danger);">
            <span>Faltas:</span>
            <strong>${item.absentCount}</strong>
          </div>
          <div class="risk-count-item" style="color: var(--warning);">
            <span>Faltas permitidas:</span>
            <strong>${item.maxAllowedAbsences}</strong>
          </div>
          <div class="risk-count-item" style="color: var(--danger);">
            <span>Exceso sobre límite:</span>
            <strong>${item.excessAbsences} faltas</strong>
          </div>
        </div>

        <div class="risk-timeline-container">
          <div class="risk-timeline-header">
            <span>Historial completo de asistencias (${item.historyDetails.length} fechas evaluadas):</span>
          </div>
          <div class="risk-timeline-chips">
            ${chipsHtml}
          </div>
        </div>

        <div class="risk-card-footer">
          <button type="button" class="btn btn-sm btn-outline-secondary btn-goto-student" data-id="${getStudentKey(st)}">
            🔍 Ir a este alumno en la lista
          </button>
        </div>
      </div>
    `;
  }).join('');

  // Eventos de botones "Ir a este alumno en la lista"
  dom.riskCardsContainer.querySelectorAll('.btn-goto-student').forEach(btn => {
    btn.addEventListener('click', () => {
      const studentId = btn.getAttribute('data-id');
      closeRiskModal();
      state.filterOnlyRisk = false;
      renderStudents(studentId);
      updateStats();
      const row = dom.studentsList.querySelector(`.student-row[data-id="${studentId}"]`);
      if (row) {
        row.scrollIntoView({ block: 'center', behavior: 'smooth' });
        row.classList.add('focused', 'highlight-new');
        setTimeout(() => row.classList.remove('highlight-new'), 2500);
      }
    });
  });

  // Renderizar vista de tabla compacta
  let tableHtml = `
    <table class="matrix-table">
      <thead>
        <tr>
          <th>Nº</th>
          <th class="th-student">Alumno</th>
          <th>% Asistencia</th>
          <th>Asistencias</th>
          <th>Faltas</th>
  `;

  evaluatedDates.forEach(d => {
    tableHtml += `<th>${formatDateDisplay(d.date)}</th>`;
  });

  tableHtml += `</tr></thead><tbody>`;

  riskList.forEach(item => {
    const st = item.student;
    const isSevere = item.pct < 65;
    const pctColor = isSevere ? '#be123c' : '#b45309';

    tableHtml += `
      <tr>
        <td>${st.num}</td>
        <td class="td-student">
          <strong>${escapeHtml(st.apellido_paterno)} ${escapeHtml(st.apellido_materno)} ${escapeHtml(st.nombres)}</strong>
        </td>
        <td style="color:${pctColor}; font-weight:800;">${item.pct}%</td>
        <td>${item.presentCount}</td>
        <td style="color:var(--danger); font-weight:700;">${item.absentCount}</td>
    `;

    evaluatedDates.forEach(d => {
      const match = item.historyDetails.find(h => h.date === d.date);
      const markChar = match ? match.markChar : '-';
      const markType = match ? match.type : 'empty';
      let markClass = '';
      if (markType === 'p') markClass = 'matrix-mark-p';
      else if (markType === 'a') markClass = 'matrix-mark-a';
      else if (markType === 'j') markClass = 'matrix-mark-j';
      else if (markType === 'r') markClass = 'matrix-mark-r';

      tableHtml += `<td class="${markClass}">${markChar}</td>`;
    });

    tableHtml += `</tr>`;
  });

  tableHtml += `</tbody></table>`;
  dom.riskTableContainer.innerHTML = tableHtml;
}

function copyRiskReport() {
  const evaluatedDates = getEvaluatedDateColumns();
  const riskList = getRiskStudentsList();
  const groupName = state.groupData ? state.groupData.group_name : 'Sin grupo';
  const totalClasses = evaluatedDates.length;
  const minRequired = Math.ceil(totalClasses * 0.8);
  const maxAbsences = Math.floor(totalClasses * 0.2);

  if (riskList.length === 0) {
    showToast('No hay alumnos con menos del 80% de asistencia para reportar', 'info');
    return;
  }

  let text = `==========================================================\n`;
  text += `REPORTE DE ALUMNOS EN RIESGO DE ASISTENCIA (< 80%)\n`;
  text += `Grupo: ${groupName}\n`;
  text += `Total de sesiones evaluadas: ${totalClasses}\n`;
  text += `Mínimo de asistencias reglamentarias (80%): ${minRequired}\n`;
  text += `Máximo de inasistencias permitidas (20%): ${maxAbsences}\n`;
  text += `Fecha de reporte: ${formatDateDisplay(getTodayDateString())}\n`;
  text += `==========================================================\n\n`;
  text += `Alumnos en riesgo detectados (${riskList.length}):\n\n`;

  riskList.forEach((item, idx) => {
    const st = item.student;
    text += `${idx + 1}. ${st.apellido_paterno} ${st.apellido_materno} ${st.nombres}\n`;
    text += `   Asistencia: ${item.pct}% (${item.presentCount} asistencias de ${totalClasses} clases)\n`;
    text += `   Faltas: ${item.absentCount} (excede el límite por ${item.excessAbsences} faltas)\n`;
    text += `\n`;
  });

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('Reporte copiado al portapapeles con éxito', 'success');
    }).catch(() => {
      showToast('Reporte generado en portapapeles', 'info');
    });
  } else {
    showToast('Portapapeles no soportado en este navegador', 'warning');
  }
}

// ==========================================================================
// Modal: Historial Individual de un Alumno
// ==========================================================================
function openStudentHistoryModal(student) {
  const evaluatedDates = getEvaluatedDateColumns();
  const stats = getStudentRiskStats(student, evaluatedDates);

  if (dom.singleStudentName) {
    dom.singleStudentName.textContent = `${student.apellido_paterno} ${student.apellido_materno} ${student.nombres}`;
  }
  if (dom.singleStudentMeta) {
    dom.singleStudentMeta.textContent = `Grupo: ${state.groupData ? state.groupData.group_name : ''}`;
  }

  const isSevere = stats.pct < 65;
  const statusBadge = stats.isRisk
    ? `<span class="risk-pct-pill ${isSevere ? 'severe' : 'moderate'}">⚠️ Riesgo (${stats.pct}% Asistencia)</span>`
    : `<span class="risk-chip chip-p" style="font-size:0.85rem; padding:4px 10px;">✓ Al Corriente (${stats.pct}% Asistencia)</span>`;

  const chipsHtml = stats.historyDetails.map(h => {
    return `<span class="risk-chip chip-${h.type}" title="${formatDateDisplay(h.date)}: ${h.label}">
      <strong>${formatDateDisplay(h.date)}</strong> ${h.markChar}
    </span>`;
  }).join('');

  if (dom.singleStudentBody) {
    dom.singleStudentBody.innerHTML = `
      <div class="student-history-modal-content">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span style="font-size:0.9rem; font-weight:600; color:var(--secondary);">Estado reglamentario:</span>
          ${statusBadge}
        </div>

        <div class="risk-progress-wrapper" style="margin-top:6px;">
          <div class="risk-progress-bar-bg">
            <div class="risk-progress-fill ${stats.isRisk ? (isSevere ? 'severe' : 'moderate') : 'safe'}" style="width: ${Math.min(100, stats.pct)}%"></div>
            <div class="risk-threshold-marker">
              <span class="risk-threshold-label">80% Mínimo</span>
            </div>
            <div class="risk-threshold-line"></div>
          </div>
        </div>

        <div class="student-history-stats-banner">
          <div class="shs-item">
            <span class="shs-label">Asistencias</span>
            <span class="shs-val" style="color:var(--success);">${stats.presentCount}</span>
          </div>
          <div class="shs-item">
            <span class="shs-label">Faltas</span>
            <span class="shs-val" style="color:var(--danger);">${stats.absentCount}</span>
          </div>
          <div class="shs-item">
            <span class="shs-label">Retardos</span>
            <span class="shs-val" style="color:var(--warning);">${stats.lateCount}</span>
          </div>
          <div class="shs-item">
            <span class="shs-label">Total Clases</span>
            <span class="shs-val">${stats.totalDates}</span>
          </div>
        </div>

        <div class="risk-timeline-container">
          <div class="risk-timeline-header">
            <span>Historial fecha por fecha (${stats.historyDetails.length} registros):</span>
          </div>
          <div class="risk-timeline-chips">
            ${chipsHtml || '<p style="color:var(--text-muted);">Sin fechas registradas aún.</p>'}
          </div>
        </div>
      </div>
    `;
  }

  dom.studentHistoryModal.classList.add('active');
}

function closeStudentHistoryModal() {
  dom.studentHistoryModal.classList.remove('active');
}

// ==========================================================================
// Toast Notifications
// ==========================================================================
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;

  dom.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease-out';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}


// ==========================================================================
// Configuración de Auto-registro Público de Alumnos
// ==========================================================================
function openRegSettingsModal() {
  if (!state.currentPeriod) {
    showToast('Selecciona un periodo primero', 'warning');
    return;
  }

  const periodObj = state.periods.find(p => p.name === state.currentPeriod);
  if (dom.regSettingsPeriodLabel) {
    dom.regSettingsPeriodLabel.textContent = `Periodo: ${state.currentPeriod}`;
  }
  if (dom.chkRegOpen) {
    dom.chkRegOpen.checked = Boolean(periodObj && periodObj.registro_abierto);
  }
  if (dom.selectRegGroup) {
    dom.selectRegGroup.innerHTML = '<option value="">Todos los grupos del periodo</option>';
    (state.groups || []).forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = g.group_name;
      dom.selectRegGroup.appendChild(opt);
    });
    const newOpt = document.createElement('option');
    newOpt.value = '__NEW__';
    newOpt.textContent = '+ Crear grupo nuevo...';
    dom.selectRegGroup.appendChild(newOpt);

    if ((state.groups || []).length === 0) {
      dom.selectRegGroup.value = '__NEW__';
    } else {
      dom.selectRegGroup.value = (periodObj && periodObj.registro_grupo_id) || '';
    }
    const isNew = dom.selectRegGroup.value === '__NEW__';
    if (dom.regNewGroupWrapper) dom.regNewGroupWrapper.style.display = isNew ? 'block' : 'none';
    if (dom.inputRegNewGroup) dom.inputRegNewGroup.value = '';
  }
  if (dom.inputRegCode) {
    dom.inputRegCode.value = (periodObj && periodObj.codigo_registro) || '';
  }
  if (dom.inputRegUrl) {
    const url = new URL('registro.html', window.location.href);
    dom.inputRegUrl.value = url.href;
  }

  if (dom.regSettingsModal) {
    dom.regSettingsModal.classList.add('active');
  }
}

function closeRegSettingsModal() {
  if (dom.regSettingsModal) {
    dom.regSettingsModal.classList.remove('active');
  }
}

async function copyRegUrl() {
  if (!dom.inputRegUrl) return;
  try {
    await navigator.clipboard.writeText(dom.inputRegUrl.value);
    showToast('Enlace de auto-registro copiado', 'success');
  } catch (err) {
    dom.inputRegUrl.select();
    document.execCommand('copy');
    showToast('Enlace de auto-registro copiado', 'success');
  }
}

async function saveRegSettings() {
  if (!state.currentPeriod) return;
  const isOpen = dom.chkRegOpen ? dom.chkRegOpen.checked : false;
  const selectedVal = dom.selectRegGroup ? dom.selectRegGroup.value : '';
  const isNewGroup = selectedVal === '__NEW__';
  const newGroupName = isNewGroup && dom.inputRegNewGroup ? dom.inputRegNewGroup.value.trim() : '';
  const groupId = isNewGroup ? '' : selectedVal;
  const accessCode = dom.inputRegCode ? dom.inputRegCode.value.trim() : '';

  if (isNewGroup && !newGroupName) {
    showToast('Escribe el nombre del nuevo grupo', 'warning');
    if (dom.inputRegNewGroup) dom.inputRegNewGroup.focus();
    return;
  }

  if (dom.btnSaveRegSettings) {
    dom.btnSaveRegSettings.disabled = true;
    dom.btnSaveRegSettings.textContent = 'Guardando...';
  }

  try {
    const res = await window.SupabaseAPI.updateRegistrationSettings(
      state.currentPeriod,
      isOpen,
      accessCode,
      groupId,
      newGroupName
    );
    const periodObj = state.periods.find(p => p.name === state.currentPeriod);
    if (periodObj) {
      periodObj.registro_abierto = isOpen;
      periodObj.registro_grupo_id = res.group_id || '';
      periodObj.codigo_registro = accessCode;
    }
    if (res.created_group) {
      await loadGroups();
    }
    closeRegSettingsModal();
    showToast(
      isOpen
        ? `Auto-registro habilitado para ${state.currentPeriod}`
        : `Auto-registro cerrado para ${state.currentPeriod}`,
      'success'
    );
  } catch (err) {
    showToast(`Error al guardar configuración: ${err.message}`, 'error');
  } finally {
    if (dom.btnSaveRegSettings) {
      dom.btnSaveRegSettings.disabled = false;
      dom.btnSaveRegSettings.textContent = 'Guardar configuración';
    }
  }
}


// ==========================================================================
// Crear Grupo Vacío en Periodo Activo
// ==========================================================================
function openCreateGroupModal() {
  if (!state.currentPeriod) {
    showToast('Selecciona un periodo primero', 'warning');
    return;
  }
  if (dom.createGroupPeriodLabel) {
    dom.createGroupPeriodLabel.textContent = `Periodo: ${state.currentPeriod}`;
  }
  if (dom.inputNewGroupName) {
    dom.inputNewGroupName.value = '';
  }
  if (dom.createGroupModal) {
    dom.createGroupModal.classList.add('active');
  }
  if (dom.inputNewGroupName) {
    setTimeout(() => dom.inputNewGroupName.focus(), 80);
  }
}

function closeCreateGroupModal() {
  if (dom.createGroupModal) {
    dom.createGroupModal.classList.remove('active');
  }
}

async function handleCreateGroup() {
  if (!state.currentPeriod) return;
  const groupName = dom.inputNewGroupName ? dom.inputNewGroupName.value.trim() : '';
  if (!groupName) {
    showToast('Escribe el nombre del grupo', 'warning');
    if (dom.inputNewGroupName) dom.inputNewGroupName.focus();
    return;
  }

  if (dom.btnSubmitCreateGroup) {
    dom.btnSubmitCreateGroup.disabled = true;
    dom.btnSubmitCreateGroup.textContent = 'Creando...';
  }

  try {
    await window.SupabaseAPI.createGroup(state.currentPeriod, groupName);
    state.currentGroupFile = groupName;
    closeCreateGroupModal();
    showToast(`Grupo "${groupName}" creado en ${state.currentPeriod}`, 'success');
    await loadPeriods();
    await loadGroups();
  } catch (err) {
    showToast(`Error al crear grupo: ${err.message}`, 'error');
  } finally {
    if (dom.btnSubmitCreateGroup) {
      dom.btnSubmitCreateGroup.disabled = false;
      dom.btnSubmitCreateGroup.textContent = 'Crear Grupo';
    }
  }
}
