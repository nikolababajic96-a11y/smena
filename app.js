(() => {
  'use strict';

  const STORAGE_KEY = 'smena_app_state_v1';

  const SR_MONTHS = [
    'Januar', 'Februar', 'Mart', 'April', 'Maj', 'Jun',
    'Jul', 'Avgust', 'Septembar', 'Oktobar', 'Novembar', 'Decembar'
  ];

  const SR_MONTHS_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun',
    'Jul', 'Avg', 'Sep', 'Okt', 'Nov', 'Dec'
  ];

  const SR_MONTHS_GEN = [
    'januar', 'februar', 'mart', 'april', 'maj', 'jun',
    'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'
  ];

  const SR_DAYS_SHORT = ['Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub', 'Ned'];
  const SR_DAYS_FULL = [
    'Nedelja', 'Ponedeljak', 'Utorak', 'Sreda', 'Četvrtak', 'Petak', 'Subota'
  ];

  // Državni praznici u Republici Srbiji (fiksni + Vaskrs za 2025–2028)
  const FIXED_HOLIDAYS = {
    '01-01': 'Nova godina',
    '01-02': 'Nova godina (2. dan)',
    '01-07': 'Božić',
    '02-15': 'Dan državnosti — Sretenje',
    '02-16': 'Dan državnosti (2. dan)',
    '05-01': 'Praznik rada',
    '05-02': 'Praznik rada (2. dan)',
    '11-11': 'Dan primirja u Prvom svetskom ratu'
  };

  const MOVABLE_HOLIDAYS = {
    '2025-04-18': 'Veliki petak',
    '2025-04-20': 'Vaskrs',
    '2025-04-21': 'Vaskršnji ponedeljak',
    '2026-04-10': 'Veliki petak',
    '2026-04-12': 'Vaskrs',
    '2026-04-13': 'Vaskršnji ponedeljak',
    '2027-04-30': 'Veliki petak',
    '2027-05-02': 'Vaskrs',
    '2027-05-03': 'Vaskršnji ponedeljak',
    '2028-04-14': 'Veliki petak',
    '2028-04-16': 'Vaskrs',
    '2028-04-17': 'Vaskršnji ponedeljak'
  };

  const DEFAULT_SHIFTS = [
    { id: 'prva', name: 'Prva smena', code: 'I', start: '06:00', end: '14:00', hours: 8, nightHours: 0, color: '#F59E0B', isWork: true },
    { id: 'druga', name: 'Druga smena', code: 'II', start: '14:00', end: '22:00', hours: 8, nightHours: 0, color: '#F97316', isWork: true },
    { id: 'treca', name: 'Treća (noćna)', code: 'III', start: '22:00', end: '06:00', hours: 8, nightHours: 8, color: '#38BDF8', isWork: true },
    { id: 'slobodan', name: 'Slobodan dan', code: 'SL', start: '', end: '', hours: 0, nightHours: 0, color: '#34D399', isWork: false },
    { id: 'odmor', name: 'Godišnji odmor', code: 'GO', start: '', end: '', hours: 0, nightHours: 0, color: '#2DD4BF', isWork: false, isLeave: true },
    { id: 'bolovanje', name: 'Bolovanje', code: 'BOL', start: '', end: '', hours: 0, nightHours: 0, color: '#FB7185', isWork: false }
  ];

  const ROTATION_PRESETS = [
    {
      name: '4-brigadni sistem (2-2-2-2)',
      desc: '2 prve, 2 druge, 2 treće, 2 slobodna dana',
      pattern: ['prva', 'prva', 'druga', 'druga', 'treca', 'treca', 'slobodan', 'slobodan']
    },
    {
      name: 'Nedeljna rotacija (I → II → III)',
      desc: 'Po 5 radnih dana u smeni + slobodan vikend',
      pattern: [
        'prva', 'prva', 'prva', 'prva', 'prva', 'slobodan', 'slobodan',
        'druga', 'druga', 'druga', 'druga', 'druga', 'slobodan', 'slobodan',
        'treca', 'treca', 'treca', 'treca', 'treca', 'slobodan', 'slobodan'
      ]
    },
    {
      name: 'Kontinualni (3-3-3-3)',
      desc: '3 prve, 1 sl, 3 druge, 1 sl, 3 treće, 2 sl',
      pattern: [
        'prva', 'prva', 'prva', 'slobodan',
        'druga', 'druga', 'druga', 'slobodan',
        'treca', 'treca', 'treca', 'slobodan', 'slobodan'
      ]
    },
    {
      name: 'Standardno (Pon – Pet prva)',
      desc: '5 prvih smena + 2 slobodna dana',
      pattern: ['prva', 'prva', 'prva', 'prva', 'prva', 'slobodan', 'slobodan']
    }
  ];

  const AUTO_BACKUP_KEY = 'smena_auto_backups_v1';
  const BACKUP_META_KEY = 'smena_backup_meta_v1';
  const MAX_AUTO_BACKUPS = 7;

  // Safe localStorage helpers
  function safeLoad() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function safeSave(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota / sandbox restrictions
    }
    mirrorToIndexedDB(data);
  }

  function loadBackups() {
    try {
      const raw = localStorage.getItem(AUTO_BACKUP_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function saveBackups(list) {
    try {
      localStorage.setItem(AUTO_BACKUP_KEY, JSON.stringify(list.slice(0, MAX_AUTO_BACKUPS)));
    } catch {
      // Ignore storage quota restrictions
    }
  }

  function loadBackupMeta() {
    try {
      const raw = localStorage.getItem(BACKUP_META_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveBackupMeta(meta) {
    try {
      localStorage.setItem(BACKUP_META_KEY, JSON.stringify(meta));
    } catch {
      // Ignore
    }
  }

  // Resilient IndexedDB mirror so data survives aggressive browser cache cleanup
  function openBackupDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('no-idb'));
      const req = indexedDB.open('smena_local_db', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function mirrorToIndexedDB(data) {
    openBackupDB().then(db => {
      const tx = db.transaction('snapshots', 'readwrite');
      tx.objectStore('snapshots').put({ id: 'latest', savedAt: new Date().toISOString(), data });
    }).catch(() => {});
  }

  function tryRecoverFromIndexedDB(onRecovered) {
    openBackupDB().then(db => {
      const tx = db.transaction('snapshots', 'readonly');
      const req = tx.objectStore('snapshots').get('latest');
      req.onsuccess = () => {
        if (req.result && req.result.data && req.result.data.entries) {
          onRecovered(req.result.data);
        } else {
          onRecovered(null);
        }
      };
      req.onerror = () => onRecovered(null);
    }).catch(() => onRecovered(null));
  }

  function createAutoBackup(reason, targetState = null) {
    const snapState = targetState || state;
    if (!snapState || !snapState.entries) return;
    const list = loadBackups();
    const entryCount = Object.keys(snapState.entries).length;
    const now = new Date();
    const snapshot = {
      id: `${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now.toISOString(),
      reason,
      entryCount,
      data: JSON.parse(JSON.stringify(snapState))
    };
    list.unshift(snapshot);
    saveBackups(list);
    const meta = loadBackupMeta();
    meta.lastAutoBackupAt = now.toISOString();
    meta.lastAutoBackupDay = toKey(now);
    saveBackupMeta(meta);
  }

  function ensureDailyAutoBackup() {
    const meta = loadBackupMeta();
    const todayStr = toKey(new Date());
    const existing = loadBackups();
    if (existing.length === 0 || meta.lastAutoBackupDay !== todayStr) {
      createAutoBackup(existing.length === 0 ? 'Početni automatski bekap' : 'Dnevni automatski bekap');
    }
  }

  function formatBackupTimestamp(isoStr) {
    if (!isoStr) return 'Nikad';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return 'Nepoznato';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${d.getDate()}. ${SR_MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}. u ${hh}:${mm}`;
  }

  // Date Utilities
  function toKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function fromKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function getTodayDate() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function getHolidayName(key) {
    if (MOVABLE_HOLIDAYS[key]) return MOVABLE_HOLIDAYS[key];
    const mmdd = key.slice(5);
    return FIXED_HOLIDAYS[mmdd] || null;
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return `rgba(45, 212, 191, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function formatDateSr(date) {
    return `${date.getDate()}. ${SR_MONTHS_GEN[date.getMonth()]} ${date.getFullYear()}.`;
  }

  function formatShortRangeSr(startKey, endKey) {
    const s = fromKey(startKey);
    const e = fromKey(endKey);
    if (startKey === endKey) {
      return `${s.getDate()}. ${SR_MONTHS_SHORT[s.getMonth()]} ${s.getFullYear()}.`;
    }
    if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
      return `${s.getDate()}–${e.getDate()}. ${SR_MONTHS_SHORT[s.getMonth()]} ${s.getFullYear()}.`;
    }
    return `${s.getDate()}. ${SR_MONTHS_SHORT[s.getMonth()]} – ${e.getDate()}. ${SR_MONTHS_SHORT[e.getMonth()]} ${e.getFullYear()}.`;
  }

  function calcDurationHours(start, end) {
    if (!start || !end) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    let diff = (eh * 60 + em) - (sh * 60 + sm);
    if (diff <= 0) diff += 24 * 60;
    return Math.round((diff / 60) * 10) / 10;
  }

  function calcNightHours(start, end) {
    if (!start || !end) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const sMin = sh * 60 + sm;
    let eMin = eh * 60 + em;
    if (eMin <= sMin) eMin += 24 * 60;
    // Standard night window 22:00–06:00 across day boundaries
    const windows = [
      [0, 360],
      [1320, 1800],
      [2760, 3240]
    ];
    let overlap = 0;
    for (const [ws, we] of windows) {
      const a = Math.max(sMin, ws);
      const b = Math.min(eMin, we);
      if (b > a) overlap += (b - a);
    }
    return Math.round((overlap / 60) * 10) / 10;
  }

  // Generate realistic preloaded Serbian demo data around today's date
  function buildDemoState() {
    const today = getTodayDate();
    const year = today.getFullYear();
    const month = today.getMonth();
    const entries = {};

    // Fill current month & next month with a realistic 4-brigade rotation
    const pattern = ['prva', 'prva', 'druga', 'druga', 'treca', 'treca', 'slobodan', 'slobodan'];
    const startFill = new Date(year, month - 2, 1);
    const endFill = new Date(year, month + 2, 0);

    let idx = 0;
    for (let d = new Date(startFill); d <= endFill; d.setDate(d.getDate() + 1)) {
      const key = toKey(d);
      const shiftId = pattern[idx % pattern.length];
      entries[key] = { shiftId, overtime: 0, note: '' };
      idx++;
    }

    // Add realistic summer annual leave earlier in the year (Iskorišćeno)
    const pastLeaveMonth = month >= 7 ? 6 : Math.max(0, month - 1);
    let pastAdded = 0;
    for (let day = 6; day <= 20 && pastAdded < 8; day++) {
      const d = new Date(year, pastLeaveMonth, day);
      if (d < today && d.getDay() !== 0 && d.getDay() !== 6) {
        entries[toKey(d)] = { shiftId: 'odmor', overtime: 0, note: 'Letnji godišnji odmor' };
        pastAdded++;
      }
    }

    // Add planned future annual leave days visible in the current month (e.g. Dec 30-31) and next week
    let plannedAdded = 0;
    const planStart = new Date(today);
    planStart.setDate(planStart.getDate() + 2);
    for (let i = 0; i < 10 && plannedAdded < 4; i++) {
      const d = new Date(planStart);
      d.setDate(planStart.getDate() + i);
      if (d.getDay() !== 0 && d.getDay() !== 6 && !getHolidayName(toKey(d))) {
        entries[toKey(d)] = { shiftId: 'odmor', overtime: 0, note: 'Novogodišnji / zimski odmor' };
        plannedAdded++;
      }
    }

    // Add realistic notes & overtime on a few days in the current month
    const todayKey = toKey(today);
    if (entries[todayKey]) {
      entries[todayKey].shiftId = 'prva';
      entries[todayKey].note = 'Redovna smena — predaja izveštaja';
    }
    const prevWork = new Date(today);
    prevWork.setDate(today.getDate() - 3);
    entries[toKey(prevWork)] = { shiftId: 'druga', overtime: 2, note: 'Produžetak zbog popisa' };

    const nextSwap = new Date(today);
    nextSwap.setDate(today.getDate() + 1);
    entries[toKey(nextSwap)] = { shiftId: 'treca', overtime: 0, note: 'Zamena smene sa Markom' };

    const extraOt = new Date(today);
    extraOt.setDate(today.getDate() - 8);
    if (entries[toKey(extraOt)]) {
      entries[toKey(extraOt)].overtime = 4;
      entries[toKey(extraOt)].note = 'Vanredno dežurstvo';
    }

    return {
      shifts: DEFAULT_SHIFTS.map(s => ({ ...s })),
      entries,
      leaveConfig: {
        annualDays: 22,
        carriedOver: 3,
        earnedFreeDays: 2
      },
      settings: {
        showHolidays: true,
        wideMode: false
      },
      salaryConfig: createDefaultSalaryConfig(),
      salaryMonths: {}
    };
  }

  // Application State
  let state = safeLoad() || buildDemoState();
  const today = getTodayDate();
  const todayKey = toKey(today);

  let ui = {
    activeTab: 'calendar',
    viewYear: today.getFullYear(),
    viewMonth: today.getMonth(),
    filterShiftId: null,
    paintMode: false,
    paintBrush: 'prva',
    editingDateKey: null,
    draftShiftId: null,
    draftOvertime: 0,
    draftNote: '',
    rotationSeq: ['prva', 'prva', 'druga', 'druga', 'treca', 'treca', 'slobodan', 'slobodan'],
    undoSnapshot: null
  };

  let snackTimer = null;

  // Helpers to access shift definitions
  function getShift(id) {
    return state.shifts.find(s => s.id === id) || null;
  }

  function saveState() {
    safeSave(state);
  }

  function showSnackbar(message, allowUndo = false) {
    const el = document.getElementById('sm-snackbar');
    const msg = document.getElementById('sm-snack-msg');
    const undoBtn = document.getElementById('sm-snack-undo');
    msg.textContent = message;
    undoBtn.style.display = allowUndo && ui.undoSnapshot ? 'inline-block' : 'none';
    el.classList.add('show');
    clearTimeout(snackTimer);
    snackTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 3600);
  }

  function pushUndo() {
    ui.undoSnapshot = JSON.parse(JSON.stringify(state.entries));
  }

  function performUndo() {
    if (!ui.undoSnapshot) return;
    state.entries = ui.undoSnapshot;
    ui.undoSnapshot = null;
    saveState();
    renderAll();
    showSnackbar('Poslednja izmena je poništena');
  }

  // Tab switching
  function switchTab(tabName) {
    ui.activeTab = tabName;
    document.querySelectorAll('.sm-tab-panel').forEach(p => {
      p.classList.toggle('active', p.dataset.tab === tabName);
    });
    document.querySelectorAll('.sm-nav-item').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabName);
      b.setAttribute('aria-selected', b.dataset.tab === tabName ? 'true' : 'false');
    });
    if (tabName === 'leave') renderLeaveTab();
    if (tabName === 'stats') renderStatsTab();
    if (tabName === 'salary') renderSalaryTab();
    if (tabName === 'settings') renderSettingsTab();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Render Today Banner
  function renderTodayBanner() {
    const banner = document.getElementById('today-banner');
    const entry = state.entries[todayKey];
    const shift = entry ? getShift(entry.shiftId) : null;
    const holiday = state.settings.showHolidays ? getHolidayName(todayKey) : null;

    const dayName = SR_DAYS_FULL[today.getDay()];
    const dateLabel = `Danas • ${dayName}, ${today.getDate()}. ${SR_MONTHS_SHORT[today.getMonth()]}`;

    if (shift) {
      const hoursText = shift.start && shift.end
        ? `${shift.start} – ${shift.end}${entry.overtime ? ` (+${entry.overtime}h prekovremeno)` : ''}`
        : (entry.note || 'Neradni dan');

      banner.innerHTML = `
        <div class="sm-today-left">
          <div class="sm-shift-avatar" style="background:${hexToRgba(shift.color, 0.18)};color:${shift.color}">
            ${escapeHtml(shift.code)}
          </div>
          <div class="sm-today-meta">
            <div class="sm-today-label">
              <span>${dateLabel}</span>
              ${holiday ? `<span style="color:#FDA4AF">• ${escapeHtml(holiday)}</span>` : ''}
            </div>
            <div class="sm-today-shift">${escapeHtml(shift.name)}</div>
            <div class="sm-today-hours">${escapeHtml(hoursText)}</div>
          </div>
        </div>
        <span class="sm-pill-btn" style="pointer-events:none;height:32px;padding:0 11px;">Izmeni</span>
      `;
    } else {
      banner.innerHTML = `
        <div class="sm-today-left">
          <div class="sm-shift-avatar" style="background:var(--sm-surface-2);color:var(--sm-text-sec)">+</div>
          <div class="sm-today-meta">
            <div class="sm-today-label">${dateLabel}</div>
            <div class="sm-today-shift">Nije uneta smena za danas</div>
            <div class="sm-today-hours">Dodirni za brzi unos</div>
          </div>
        </div>
        <span class="sm-pill-btn" style="pointer-events:none;height:32px;padding:0 11px;">Dodaj</span>
      `;
    }
  }

  // Render Paint Mode Brush Bar
  function renderPaintBar() {
    const bar = document.getElementById('paint-bar');
    const toggleBtn = document.getElementById('btn-paint-toggle');
    bar.classList.toggle('visible', ui.paintMode);
    toggleBtn.classList.toggle('active', ui.paintMode);

    if (!ui.paintMode) return;

    const container = document.getElementById('paint-brushes');
    let html = state.shifts.map(s => `
      <button type="button" class="sm-brush-chip ${ui.paintBrush === s.id ? 'selected' : ''}"
        style="--brush-color:${s.color}" data-brush="${s.id}">
        <span class="sm-dot" style="background:${s.color}"></span>
        <span>${escapeHtml(s.code)} · ${escapeHtml(s.name.split(' ')[0])}</span>
      </button>
    `).join('');

    html += `
      <button type="button" class="sm-brush-chip ${ui.paintBrush === '__clear__' ? 'selected' : ''}"
        style="--brush-color:#94A3B8" data-brush="__clear__">
        <span class="sm-dot" style="background:#64748B"></span>
        <span>Obriši</span>
      </button>
    `;
    container.innerHTML = html;

    container.querySelectorAll('.sm-brush-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.paintBrush = btn.dataset.brush;
        renderPaintBar();
      });
    });
  }

  // Render Calendar Grid & Legend
  function renderCalendar() {
    document.getElementById('cal-month-title').textContent = `${SR_MONTHS[ui.viewMonth]} ${ui.viewYear}`;

    const grid = document.getElementById('cal-days-grid');
    const firstOfMonth = new Date(ui.viewYear, ui.viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(ui.viewYear, ui.viewMonth, 1 - startOffset);

    const daysInMonth = new Date(ui.viewYear, ui.viewMonth + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const counts = {};
    state.shifts.forEach(s => { counts[s.id] = 0; });

    const cellsHtml = [];
    const monthNotes = [];

    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(gridStart);
      cellDate.setDate(gridStart.getDate() + i);
      const key = toKey(cellDate);
      const inMonth = cellDate.getMonth() === ui.viewMonth;
      const isToday = key === todayKey;
      const entry = state.entries[key];
      const shift = entry ? getShift(entry.shiftId) : null;
      const holiday = state.settings.showHolidays ? getHolidayName(key) : null;

      if (inMonth && shift) {
        counts[shift.id] = (counts[shift.id] || 0) + 1;
      }
      if (inMonth && ((entry && (entry.note || entry.overtime > 0)) || holiday)) {
        monthNotes.push({ key, date: cellDate, entry, shift, holiday });
      }

      const dimmed = ui.filterShiftId && (!shift || shift.id !== ui.filterShiftId);
      const classes = ['sm-day-cell'];
      if (!inMonth) classes.push('outside');
      if (isToday) classes.push('today');
      if (shift) classes.push('has-shift');
      if (dimmed) classes.push('dimmed');

      const styleStr = shift
        ? `--cell-bg:${hexToRgba(shift.color, 0.12)};--badge-bg:${hexToRgba(shift.color, 0.24)};--badge-fg:${shift.color};`
        : '';

      const aria = `${formatDateSr(cellDate)}${shift ? ', ' + shift.name : ''}${holiday ? ', ' + holiday : ''}`;

      cellsHtml.push(`
        <button type="button" class="${classes.join(' ')}" style="${styleStr}" data-date="${key}" aria-label="${escapeHtml(aria)}">
          <div class="sm-day-num-row">
            <span class="sm-day-num">${cellDate.getDate()}</span>
            ${holiday ? '<span class="sm-holiday-star" title="Državni praznik"></span>' : ''}
          </div>
          ${shift
            ? `<span class="sm-shift-badge">${escapeHtml(shift.code)}</span>`
            : `<span style="height:17px"></span>`}
          <div class="sm-day-meta-dots">
            ${entry && entry.note ? '<span class="sm-meta-dot note" title="Beleška"></span>' : ''}
            ${entry && entry.overtime > 0 ? '<span class="sm-meta-dot ot" title="Prekovremeno"></span>' : ''}
          </div>
        </button>
      `);
    }

    grid.innerHTML = cellsHtml.join('');

    grid.querySelectorAll('.sm-day-cell').forEach(cell => {
      cell.addEventListener('click', () => handleDayClick(cell.dataset.date));
    });

    // Render interactive legend strip
    const legend = document.getElementById('cal-legend');
    legend.innerHTML = state.shifts.map(s => {
      const isActive = ui.filterShiftId === s.id;
      return `
        <button type="button" class="sm-legend-pill ${isActive ? 'active' : ''}"
          style="--pill-color:${s.color}" data-filter="${s.id}">
          <span class="sm-dot" style="background:${s.color}"></span>
          <span>${escapeHtml(s.name.split(' ')[0])}</span>
          <strong>${counts[s.id] || 0}</strong>
        </button>
      `;
    }).join('');

    legend.querySelectorAll('.sm-legend-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.filter;
        ui.filterShiftId = ui.filterShiftId === id ? null : id;
        renderCalendar();
      });
    });

    // Render monthly notes & holidays card
    const notesCard = document.getElementById('cal-notes-card');
    const notesList = document.getElementById('cal-notes-list');
    if (monthNotes.length === 0) {
      notesCard.style.display = 'none';
    } else {
      notesCard.style.display = 'block';
      notesList.innerHTML = monthNotes.slice(0, 6).map(item => {
        const parts = [];
        if (item.holiday) parts.push(`Praznik: ${item.holiday}`);
        if (item.entry && item.entry.overtime > 0) parts.push(`+${item.entry.overtime}h prekovremeno`);
        if (item.entry && item.entry.note) parts.push(item.entry.note);
        const dotColor = item.shift ? item.shift.color : '#F43F5E';
        return `
          <div class="sm-mini-item" data-jump="${item.key}">
            <div class="sm-mini-item-left">
              <span class="sm-dot" style="background:${dotColor}"></span>
              <span class="sm-mini-date">${item.date.getDate()}. ${SR_MONTHS_SHORT[item.date.getMonth()]}</span>
              <span class="sm-mini-text">${escapeHtml(parts.join(' · '))}</span>
            </div>
            ${item.shift ? `<span class="sm-badge-inline" style="background:${hexToRgba(item.shift.color, 0.18)};color:${item.shift.color}">${escapeHtml(item.shift.code)}</span>` : ''}
          </div>
        `;
      }).join('');

      notesList.querySelectorAll('.sm-mini-item').forEach(el => {
        el.addEventListener('click', () => openDaySheet(el.dataset.jump));
      });
    }
  }

  function handleDayClick(key) {
    if (ui.paintMode) {
      pushUndo();
      if (ui.paintBrush === '__clear__') {
        delete state.entries[key];
      } else {
        const prev = state.entries[key] || { overtime: 0, note: '' };
        state.entries[key] = { ...prev, shiftId: ui.paintBrush };
      }
      saveState();
      renderCalendar();
      renderTodayBanner();
      return;
    }
    openDaySheet(key);
  }

  // Day Editor Bottom Sheet
  function openDaySheet(key) {
    ui.editingDateKey = key;
    const date = fromKey(key);
    const entry = state.entries[key] || { shiftId: null, overtime: 0, note: '' };
    ui.draftShiftId = entry.shiftId;
    ui.draftOvertime = entry.overtime || 0;
    ui.draftNote = entry.note || '';

    document.getElementById('sheet-day-title').textContent = `${SR_DAYS_FULL[date.getDay()]}, ${formatDateSr(date)}`;
    const holiday = state.settings.showHolidays ? getHolidayName(key) : null;
    const holWrap = document.getElementById('sheet-day-holiday');
    if (holiday) {
      holWrap.innerHTML = `<span class="sm-holiday-tag">Državni praznik: ${escapeHtml(holiday)}</span>`;
      holWrap.style.display = 'block';
    } else {
      holWrap.style.display = 'none';
    }

    renderDaySheetOptions();
    document.getElementById('sheet-ot-val').textContent = `+${ui.draftOvertime} h`;
    document.getElementById('sheet-note-input').value = ui.draftNote;
    document.getElementById('day-sheet-backdrop').classList.add('open');
  }

  function renderDaySheetOptions() {
    const grid = document.getElementById('sheet-shift-grid');
    grid.innerHTML = state.shifts.map(s => {
      const selected = ui.draftShiftId === s.id;
      const timeStr = s.start && s.end ? `${s.start} – ${s.end}` : (s.isLeave ? 'Skida sa odmora' : 'Neradni dan');
      return `
        <button type="button" class="sm-shift-tile ${selected ? 'selected' : ''}"
          style="--tile-color:${s.color};--tile-bg:${hexToRgba(s.color, 0.14)}"
          data-shift-id="${s.id}">
          <span class="sm-tile-badge" style="background:${hexToRgba(s.color, 0.22)};color:${s.color}">${escapeHtml(s.code)}</span>
          <div>
            <div class="sm-tile-name">${escapeHtml(s.name)}</div>
            <div class="sm-tile-time">${escapeHtml(timeStr)}</div>
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.sm-shift-tile').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.draftShiftId = btn.dataset.shiftId;
        renderDaySheetOptions();
      });
    });
  }

  function saveDaySheet() {
    if (!ui.editingDateKey) return;
    pushUndo();
    const note = document.getElementById('sheet-note-input').value.trim();
    if (!ui.draftShiftId && !note && ui.draftOvertime === 0) {
      delete state.entries[ui.editingDateKey];
      showSnackbar('Unos za dan je uklonjen', true);
    } else {
      state.entries[ui.editingDateKey] = {
        shiftId: ui.draftShiftId,
        overtime: ui.draftOvertime,
        note
      };
      const s = getShift(ui.draftShiftId);
      showSnackbar(s ? `Sačuvano: ${s.name}` : 'Beleška je sačuvana', true);
    }
    saveState();
    closeSheets();
    renderAll();
  }

  function clearDaySheet() {
    if (!ui.editingDateKey) return;
    pushUndo();
    delete state.entries[ui.editingDateKey];
    saveState();
    closeSheets();
    renderAll();
    showSnackbar('Smena za izabrani dan je obrisana', true);
  }

  // Rotation Generator Bottom Sheet
  function openRotationSheet() {
    const startInput = document.getElementById('rot-start-date');
    const firstOfView = new Date(ui.viewYear, ui.viewMonth, 1);
    startInput.value = toKey(firstOfView);
    renderRotationSheet();
    document.getElementById('rotation-sheet-backdrop').classList.add('open');
  }

  function renderRotationSheet() {
    const presetsEl = document.getElementById('rot-presets');
    presetsEl.innerHTML = ROTATION_PRESETS.map((p, i) => `
      <button type="button" class="sm-preset-btn" data-preset="${i}">
        <div>
          <div style="font-size:13px;font-weight:700">${escapeHtml(p.name)}</div>
          <div style="font-size:11.5px;color:var(--sm-text-sec)">${escapeHtml(p.desc)}</div>
        </div>
        <span style="color:var(--sm-primary);font-size:12px;font-weight:700">Izaberi</span>
      </button>
    `).join('');

    presetsEl.querySelectorAll('.sm-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.preset);
        ui.rotationSeq = [...ROTATION_PRESETS[idx].pattern];
        renderRotationSequence();
      });
    });

    const addBar = document.getElementById('rot-add-bar');
    addBar.innerHTML = state.shifts.filter(s => s.id !== 'bolovanje').map(s => `
      <button type="button" class="sm-brush-chip" data-add-rot="${s.id}">
        <span class="sm-dot" style="background:${s.color}"></span>
        <span>+ ${escapeHtml(s.code)}</span>
      </button>
    `).join('');

    addBar.querySelectorAll('[data-add-rot]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (ui.rotationSeq.length < 28) {
          ui.rotationSeq.push(btn.dataset.addRot);
          renderRotationSequence();
        }
      });
    });

    renderRotationSequence();
  }

  function renderRotationSequence() {
    const box = document.getElementById('rot-seq-box');
    if (ui.rotationSeq.length === 0) {
      box.innerHTML = '<span style="font-size:12px;color:var(--sm-text-muted)">Dodaj smene ispod da napraviš redosled...</span>';
      return;
    }
    box.innerHTML = ui.rotationSeq.map((id, i) => {
      const s = getShift(id);
      if (!s) return '';
      return `
        <button type="button" class="sm-seq-chip" data-remove-idx="${i}"
          style="background:${hexToRgba(s.color, 0.2)};color:${s.color}" title="Dodirni da ukloniš">
          <span>${escapeHtml(s.code)}</span>
          <span style="opacity:0.7">×</span>
        </button>
      `;
    }).join('');

    box.querySelectorAll('[data-remove-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.rotationSeq.splice(Number(btn.dataset.removeIdx), 1);
        renderRotationSequence();
      });
    });
  }

  function applyRotation() {
    if (ui.rotationSeq.length === 0) {
      showSnackbar('Izaberi bar jednu smenu u šablonu');
      return;
    }
    const startStr = document.getElementById('rot-start-date').value;
    const daysCount = Number(document.getElementById('rot-duration').value) || 30;
    const preserveLeave = document.getElementById('rot-keep-leave').checked;

    if (!startStr) return;
    pushUndo();

    const startDate = fromKey(startStr);
    let applied = 0;
    for (let i = 0; i < daysCount; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const key = toKey(d);
      const existing = state.entries[key];
      if (preserveLeave && existing && (existing.shiftId === 'odmor' || existing.shiftId === 'bolovanje')) {
        continue;
      }
      const nextShiftId = ui.rotationSeq[i % ui.rotationSeq.length];
      state.entries[key] = {
        shiftId: nextShiftId,
        overtime: existing ? existing.overtime : 0,
        note: existing ? existing.note : ''
      };
      applied++;
    }

    saveState();
    ui.viewYear = startDate.getFullYear();
    ui.viewMonth = startDate.getMonth();
    closeSheets();
    renderAll();
    showSnackbar(`Šablon primenjen na ${applied} dana`, true);
  }

  // Annual Leave & Days Off Tab
  function getLeavePeriods(year) {
    const leaveKeys = Object.keys(state.entries)
      .filter(k => k.startsWith(`${year}-`) && state.entries[k].shiftId === 'odmor')
      .sort();

    const periods = [];
    for (const key of leaveKeys) {
      const d = fromKey(key);
      if (periods.length === 0) {
        periods.push({ start: key, end: key, keys: [key], note: state.entries[key].note || '' });
        continue;
      }
      const last = periods[periods.length - 1];
      const lastDate = fromKey(last.end);
      const diffDays = Math.round((d - lastDate) / 86400000);
      // Merge across weekends (up to 3 days gap) so Mon–Fri + Mon–Fri groups nicely
      if (diffDays <= 3) {
        last.end = key;
        last.keys.push(key);
        if (!last.note && state.entries[key].note) last.note = state.entries[key].note;
      } else {
        periods.push({ start: key, end: key, keys: [key], note: state.entries[key].note || '' });
      }
    }
    return periods;
  }

  function renderLeaveTab() {
    const year = ui.viewYear;
    document.getElementById('leave-year-badge').textContent = `${year}. godina`;

    const totalAllowance = state.leaveConfig.annualDays + state.leaveConfig.carriedOver;
    let usedPast = 0;
    let plannedFuture = 0;
    let freeDaysMonth = 0;
    let freeDaysYear = 0;
    let sickDaysYear = 0;

    const monthPrefix = `${ui.viewYear}-${String(ui.viewMonth + 1).padStart(2, '0')}`;
    const yearPrefix = `${year}-`;

    for (const [key, entry] of Object.entries(state.entries)) {
      if (!key.startsWith(yearPrefix)) continue;
      if (entry.shiftId === 'odmor') {
        if (key <= todayKey) usedPast++;
        else plannedFuture++;
      } else if (entry.shiftId === 'slobodan') {
        freeDaysYear++;
        if (key.startsWith(monthPrefix)) freeDaysMonth++;
      } else if (entry.shiftId === 'bolovanje') {
        sickDaysYear++;
      }
    }

    const totalBooked = usedPast + plannedFuture;
    const remaining = Math.max(0, totalAllowance - totalBooked);
    const pct = totalAllowance > 0 ? Math.min(100, Math.round((totalBooked / totalAllowance) * 100)) : 0;

    // Update SVG ring
    const radius = 38;
    const circ = 2 * Math.PI * radius;
    const offset = circ - (pct / 100) * circ;
    const ringEl = document.getElementById('leave-ring-progress');
    ringEl.style.strokeDasharray = `${circ}`;
    ringEl.style.strokeDashoffset = `${offset}`;

    document.getElementById('leave-remaining-num').textContent = remaining;
    document.getElementById('leave-total-val').textContent = totalAllowance;
    document.getElementById('leave-used-val').textContent = usedPast;
    document.getElementById('leave-planned-val').textContent = plannedFuture;
    document.getElementById('leave-old-val').textContent = state.leaveConfig.carriedOver;

    document.getElementById('free-month-val').textContent = freeDaysMonth;
    document.getElementById('free-year-val').textContent = freeDaysYear;
    document.getElementById('sick-year-val').textContent = sickDaysYear;
    document.getElementById('earned-free-val').textContent = state.leaveConfig.earnedFreeDays;

    // Default range inputs if empty
    const fromIn = document.getElementById('leave-from');
    const toIn = document.getElementById('leave-to');
    if (!fromIn.value) {
      const defStart = new Date(today);
      defStart.setDate(today.getDate() + 14);
      const defEnd = new Date(defStart);
      defEnd.setDate(defStart.getDate() + 4);
      fromIn.value = toKey(defStart);
      toIn.value = toKey(defEnd);
    }
    updateLeaveRangePreview();

    // Render leave periods list
    const periods = getLeavePeriods(year);
    const listEl = document.getElementById('leave-periods-list');
    if (periods.length === 0) {
      listEl.innerHTML = `<div class="sm-empty">Nema unetih dana godišnjeg odmora za ${year}. godinu.</div>`;
    } else {
      listEl.innerHTML = periods.map((p, idx) => {
        const isPast = p.end <= todayKey;
        const dayWord = p.keys.length === 1 ? 'dan' : 'dana';
        return `
          <div class="sm-period-item">
            <div style="min-width:0">
              <div class="sm-period-title">${formatShortRangeSr(p.start, p.end)}</div>
              <div class="sm-period-meta">${p.keys.length} ${dayWord}${p.note ? ` · ${escapeHtml(p.note)}` : ''}</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
              <span class="sm-status-tag ${isPast ? 'past' : 'future'}">${isPast ? 'Iskorišćeno' : 'Planirano'}</span>
              <button type="button" class="sm-icon-btn" style="width:34px;height:34px" data-del-period="${idx}" aria-label="Obriši period" title="Obriši period">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14"/></svg>
              </button>
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-del-period]').forEach(btn => {
        btn.addEventListener('click', () => {
          const p = periods[Number(btn.dataset.delPeriod)];
          pushUndo();
          p.keys.forEach(k => delete state.entries[k]);
          saveState();
          renderAll();
          showSnackbar(`Uklonjeno ${p.keys.length} dana godišnjeg odmora`, true);
        });
      });
    }
  }

  function collectLeaveRangeKeys() {
    const fromVal = document.getElementById('leave-from').value;
    const toVal = document.getElementById('leave-to').value;
    const skipWeekends = document.getElementById('leave-skip-weekends').checked;
    const skipHolidays = document.getElementById('leave-skip-holidays').checked;
    if (!fromVal || !toVal || fromVal > toVal) return [];

    const keys = [];
    const start = fromKey(fromVal);
    const end = fromKey(toVal);
    // Cap at 60 days safety guard
    for (let d = new Date(start), c = 0; d <= end && c < 60; d.setDate(d.getDate() + 1), c++) {
      const dow = d.getDay();
      const key = toKey(d);
      if (skipWeekends && (dow === 0 || dow === 6)) continue;
      if (skipHolidays && getHolidayName(key)) continue;
      keys.push(key);
    }
    return keys;
  }

  function updateLeaveRangePreview() {
    const keys = collectLeaveRangeKeys();
    const el = document.getElementById('leave-range-preview');
    if (keys.length === 0) {
      el.textContent = 'Izaberi ispravan opseg datuma.';
    } else {
      const word = keys.length === 1 ? 'dan' : 'dana';
      el.textContent = `Biće upisano ukupno ${keys.length} ${word} godišnjeg odmora u kalendar.`;
    }
  }

  function submitLeaveRange() {
    const keys = collectLeaveRangeKeys();
    if (keys.length === 0) {
      showSnackbar('Nema radnih dana u izabranom opsegu');
      return;
    }
    const note = document.getElementById('leave-note').value.trim() || 'Godišnji odmor';
    pushUndo();
    keys.forEach(k => {
      state.entries[k] = { shiftId: 'odmor', overtime: 0, note };
    });
    saveState();
    const firstDate = fromKey(keys[0]);
    ui.viewYear = firstDate.getFullYear();
    ui.viewMonth = firstDate.getMonth();
    document.getElementById('leave-note').value = '';
    renderAll();
    showSnackbar(`Dodat godišnji odmor (${keys.length} dana)`, true);
  }

  // Statistics Tab
  function calcMonthStats(year, month) {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    let regularHours = 0;
    let totalHours = 0;
    let workDays = 0;
    let nightHours = 0;
    let overtimeHours = 0;
    let holidayHours = 0;
    let holidayDays = 0;
    const holidayWorkedList = [];
    const perShift = {};
    state.shifts.forEach(s => { perShift[s.id] = { days: 0, hours: 0 }; });

    for (const [key, entry] of Object.entries(state.entries)) {
      if (!key.startsWith(prefix)) continue;
      const shift = getShift(entry.shiftId);
      const ot = Number(entry.overtime) || 0;
      overtimeHours += ot;

      if (shift) {
        if (!perShift[shift.id]) perShift[shift.id] = { days: 0, hours: 0 };
        perShift[shift.id].days += 1;
        perShift[shift.id].hours += shift.hours;
        if (shift.isWork) {
          workDays++;
          regularHours += shift.hours;
          totalHours += shift.hours;
          nightHours += shift.nightHours || 0;
          const holName = getHolidayName(key);
          if (holName) {
            holidayDays++;
            holidayHours += shift.hours;
            holidayWorkedList.push({ dateKey: key, holidayName: holName, shiftCode: shift.code, hours: shift.hours });
          }
        }
      }
      totalHours += ot;
    }

    holidayWorkedList.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    return { regularHours, totalHours, workDays, nightHours, overtimeHours, holidayHours, holidayDays, holidayWorkedList, perShift };
  }

  function renderStatsTab() {
    document.getElementById('stats-month-title').textContent = `${SR_MONTHS[ui.viewMonth]} ${ui.viewYear}`;
    const stats = calcMonthStats(ui.viewYear, ui.viewMonth);

    document.getElementById('kpi-total-hours').textContent = `${stats.totalHours} h`;
    document.getElementById('kpi-work-days').textContent = stats.workDays;
    document.getElementById('kpi-night-hours').textContent = `${stats.nightHours} h`;
    document.getElementById('kpi-overtime').textContent = `+${stats.overtimeHours} h`;

    // Breakdown bars
    const barList = document.getElementById('stats-bar-list');
    const maxDays = Math.max(1, ...Object.values(stats.perShift).map(v => v.days));
    barList.innerHTML = state.shifts.map(s => {
      const info = stats.perShift[s.id] || { days: 0, hours: 0 };
      const pct = Math.round((info.days / maxDays) * 100);
      const dayWord = info.days === 1 ? 'dan' : 'dana';
      return `
        <div>
          <div class="sm-bar-row-top">
            <span class="sm-bar-name">
              <span class="sm-dot" style="background:${s.color}"></span>
              <span>${escapeHtml(s.name)}</span>
            </span>
            <span class="sm-bar-nums">${info.days} ${dayWord}${s.isWork ? ` · ${info.hours} h` : ''}</span>
          </div>
          <div class="sm-bar-track">
            <div class="sm-bar-fill" style="width:${pct}%;background:${s.color}"></div>
          </div>
        </div>
      `;
    }).join('');

    // 12-Month bar chart for current viewYear
    const yearChart = document.getElementById('stats-year-chart');
    const monthlyTotals = [];
    for (let m = 0; m < 12; m++) {
      monthlyTotals.push(calcMonthStats(ui.viewYear, m).totalHours);
    }
    const maxHours = Math.max(160, ...monthlyTotals);
    yearChart.innerHTML = monthlyTotals.map((hrs, m) => {
      const hPct = Math.max(5, Math.round((hrs / maxHours) * 100));
      const isAct = m === ui.viewMonth;
      return `
        <div class="sm-year-col ${isAct ? 'active' : ''}" data-stat-month="${m}" title="${SR_MONTHS[m]}: ${hrs} h">
          <div class="sm-year-bar" style="height:${hPct}%"></div>
          <span class="sm-year-lbl">${SR_MONTHS_SHORT[m].slice(0, 1)}</span>
        </div>
      `;
    }).join('');

    yearChart.querySelectorAll('[data-stat-month]').forEach(col => {
      col.addEventListener('click', () => {
        ui.viewMonth = Number(col.dataset.statMonth);
        renderAll();
      });
    });

    // Live summary synced with Kalkulator mesečne plate (zero invented rates)
    const calc = computeMonthlySalary(ui.viewYear, ui.viewMonth);
    const totalEl = document.getElementById('stats-est-total');
    const bdEl = document.getElementById('stats-est-breakdown');
    if (calc.hasRateConfigured) {
      totalEl.textContent = formatMoney(calc.estimatedNet, calc.currency);
      bdEl.textContent = `Redovni ${calc.stats.regularHours}h · Noćni ${calc.stats.nightHours}h · Prekovr. ${calc.stats.overtimeHours}h · Praznik ${calc.stats.holidayHours}h`;
    } else {
      totalEl.textContent = 'Podesi u tabu Plata';
      bdEl.textContent = 'Unesi svoju satnicu ili osnovnu zaradu i procente uvećanja u kalkulatoru plate.';
    }
  }

  // =========================================================================
  // Kalkulator mesečne plate (100% Configurable, Zero Invented Coefficients)
  // =========================================================================
  function createDefaultSalaryConfig() {
    return {
      basis: 'hourly',          // 'hourly' | 'monthly'
      grossNet: 'net',          // 'net' | 'gross'
      currency: 'RSD',          // 'RSD' | 'EUR'
      hourlyRate: null,
      baseMonthly: null,
      monthlyFundHours: null,
      taxPct: null,
      nightPct: null,
      overtimePct: null,
      holidayPct: null,
      mealAmount: null,
      mealMode: 'monthly',      // 'monthly' | 'daily'
      transportAmount: null
    };
  }

  function ensureSalaryState() {
    if (!state.salaryConfig || typeof state.salaryConfig !== 'object') {
      state.salaryConfig = createDefaultSalaryConfig();
    } else {
      state.salaryConfig = { ...createDefaultSalaryConfig(), ...state.salaryConfig };
    }
    if (!state.salaryMonths || typeof state.salaryMonths !== 'object') {
      state.salaryMonths = {};
    }
  }

  function getMonthKey(year, month) {
    return `${year}-${String(month + 1).padStart(2, '0')}`;
  }

  function getSalaryMonthData(year, month) {
    ensureSalaryState();
    const mk = getMonthKey(year, month);
    const raw = state.salaryMonths[mk];
    if (!raw || typeof raw !== 'object') {
      return { bonus: null, extras: [], deductions: [] };
    }
    return {
      bonus: raw.bonus === null || raw.bonus === undefined || raw.bonus === '' ? null : Number(raw.bonus),
      extras: Array.isArray(raw.extras) ? raw.extras : [],
      deductions: Array.isArray(raw.deductions) ? raw.deductions : []
    };
  }

  function setSalaryMonthData(year, month, updater) {
    ensureSalaryState();
    const mk = getMonthKey(year, month);
    const curr = getSalaryMonthData(year, month);
    const next = updater(curr);
    state.salaryMonths[mk] = next;
    saveState();
  }

  function countMonthWeekdays(year, month) {
    const days = new Date(year, month + 1, 0).getDate();
    let count = 0;
    for (let d = 1; d <= days; d++) {
      const dow = new Date(year, month, d).getDay();
      if (dow !== 0 && dow !== 6) count++;
    }
    return count;
  }

  function parseOptionalNumber(rawVal) {
    const str = String(rawVal ?? '').trim();
    if (str === '') return null;
    const n = Number(str);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  function formatMoney(amount, currency = 'RSD') {
    const val = Math.round((Number(amount) || 0) * 100) / 100;
    const opts = currency === 'EUR'
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { maximumFractionDigits: 0 };
    return `${val.toLocaleString('sr-RS', opts)} ${currency}`;
  }

  function formatRate(amount, currency = 'RSD') {
    const val = Math.round((Number(amount) || 0) * 100) / 100;
    return `${val.toLocaleString('sr-RS', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${currency}/h`;
  }

  function computeMonthlySalary(year, month) {
    ensureSalaryState();
    const cfg = state.salaryConfig;
    const md = getSalaryMonthData(year, month);
    const stats = calcMonthStats(year, month);
    const currency = cfg.currency || 'RSD';

    const autoFundHours = countMonthWeekdays(year, month) * 8;
    const fundHours = (cfg.monthlyFundHours && cfg.monthlyFundHours > 0) ? cfg.monthlyFundHours : autoFundHours;

    let effectiveRate = 0;
    let hasRateConfigured = false;
    if (cfg.basis === 'monthly') {
      const baseM = Number(cfg.baseMonthly) || 0;
      hasRateConfigured = baseM > 0;
      effectiveRate = fundHours > 0 ? baseM / fundHours : 0;
    } else {
      effectiveRate = Number(cfg.hourlyRate) || 0;
      hasRateConfigured = effectiveRate > 0;
    }

    const nightPct = Number(cfg.nightPct) || 0;
    const overtimePct = Number(cfg.overtimePct) || 0;
    const holidayPct = Number(cfg.holidayPct) || 0;
    const taxPct = cfg.grossNet === 'gross' ? Math.min(99, Math.max(0, Number(cfg.taxPct) || 0)) : 0;

    const regularPay = stats.regularHours * effectiveRate;
    const nightPay = stats.nightHours * effectiveRate * (nightPct / 100);
    const overtimeBasePay = stats.overtimeHours * effectiveRate;
    const overtimeSuppPay = stats.overtimeHours * effectiveRate * (overtimePct / 100);
    const overtimeTotalPay = overtimeBasePay + overtimeSuppPay;
    const holidayPay = stats.holidayHours * effectiveRate * (holidayPct / 100);

    const mealUnit = Number(cfg.mealAmount) || 0;
    const mealPay = cfg.mealMode === 'daily'
      ? mealUnit * stats.workDays
      : (stats.workDays > 0 ? mealUnit : 0);
    const transportPay = stats.workDays > 0 ? (Number(cfg.transportAmount) || 0) : 0;
    const bonusPay = Number(md.bonus) || 0;
    const extrasList = md.extras.filter(x => Number(x.amount) > 0);
    const extrasTotal = extrasList.reduce((sum, x) => sum + (Number(x.amount) || 0), 0);

    const deductionsList = md.deductions.filter(x => Number(x.amount) > 0);
    const deductionsTotal = deductionsList.reduce((sum, x) => sum + (Number(x.amount) || 0), 0);

    const subtotal = regularPay + nightPay + overtimeTotalPay + holidayPay + mealPay + transportPay + bonusPay + extrasTotal;
    const taxAmount = cfg.grossNet === 'gross' ? subtotal * (taxPct / 100) : 0;
    const grossTotal = cfg.grossNet === 'gross' ? subtotal : null;
    const estimatedNet = Math.max(0, subtotal - taxAmount - deductionsTotal);

    return {
      year,
      month,
      currency,
      cfg,
      md,
      stats,
      autoFundHours,
      fundHours,
      effectiveRate,
      hasRateConfigured,
      nightPct,
      overtimePct,
      holidayPct,
      taxPct,
      regularPay,
      nightPay,
      overtimeBasePay,
      overtimeSuppPay,
      overtimeTotalPay,
      holidayPay,
      mealPay,
      transportPay,
      bonusPay,
      extrasList,
      extrasTotal,
      deductionsList,
      deductionsTotal,
      subtotal,
      taxAmount,
      grossTotal,
      estimatedNet
    };
  }

  function syncSalaryInputs(calc) {
    const cfg = calc.cfg;
    const md = calc.md;

    document.querySelectorAll('[data-sal-basis]').forEach(b => {
      b.classList.toggle('active', b.dataset.salBasis === cfg.basis);
    });
    document.querySelectorAll('[data-sal-gn]').forEach(b => {
      b.classList.toggle('active', b.dataset.salGn === cfg.grossNet);
    });

    document.getElementById('sal-hourly-wrap').style.display = cfg.basis === 'hourly' ? 'block' : 'none';
    document.getElementById('sal-monthly-wrap').style.display = cfg.basis === 'monthly' ? 'block' : 'none';
    document.getElementById('sal-tax-wrap').style.display = cfg.grossNet === 'gross' ? 'block' : 'none';

    const gnLabel = cfg.grossNet === 'gross' ? 'Bruto' : 'Neto';
    document.getElementById('sal-hourly-label').textContent = `${gnLabel} satnica (${calc.currency})`;
    document.getElementById('sal-monthly-label').textContent = `Osnovna ${gnLabel.toLowerCase()} zarada (${calc.currency})`;

    const setValIfNotFocused = (id, val) => {
      const el = document.getElementById(id);
      if (!el || document.activeElement === el) return;
      el.value = val === null || val === undefined ? '' : String(val);
    };

    setValIfNotFocused('sal-hourly-rate', cfg.hourlyRate);
    setValIfNotFocused('sal-base-monthly', cfg.baseMonthly);
    setValIfNotFocused('sal-month-fund', cfg.monthlyFundHours);
    document.getElementById('sal-month-fund').placeholder = `Auto (${calc.autoFundHours} h)`;
    setValIfNotFocused('sal-tax-pct', cfg.taxPct);
    setValIfNotFocused('sal-night-pct', cfg.nightPct);
    setValIfNotFocused('sal-ot-pct', cfg.overtimePct);
    setValIfNotFocused('sal-hol-pct', cfg.holidayPct);
    setValIfNotFocused('sal-meal-amount', cfg.mealAmount);
    setValIfNotFocused('sal-transport', cfg.transportAmount);
    setValIfNotFocused('sal-month-bonus', md.bonus);

    document.getElementById('sal-currency').value = calc.currency;
    document.getElementById('sal-meal-mode').value = cfg.mealMode || 'monthly';

    const hintEl = document.getElementById('sal-derived-hourly-hint');
    if (cfg.basis === 'monthly') {
      hintEl.textContent = calc.effectiveRate > 0
        ? `Izračunata satnica za ${SR_MONTHS[calc.month]}: ${formatRate(calc.effectiveRate, calc.currency)} (fond ${calc.fundHours} h)`
        : `Automatski fond radnih sati za ${SR_MONTHS[calc.month]} ${calc.year}. iznosi ${calc.autoFundHours} h.`;
    }
  }

  function renderSalaryTab() {
    ensureSalaryState();
    const year = ui.viewYear;
    const month = ui.viewMonth;
    const calc = computeMonthlySalary(year, month);
    syncSalaryInputs(calc);

    document.getElementById('sal-month-title').textContent = `${SR_MONTHS[month]} ${year}`;
    document.getElementById('sal-mode-badge').textContent =
      `Procena · ${calc.cfg.grossNet === 'gross' ? 'Iz bruta' : 'Neto'}`;

    document.getElementById('sal-net-total').textContent = formatMoney(calc.estimatedNet, calc.currency);

    // Previous month comparison delta
    const prevDate = new Date(year, month - 1, 1);
    const prevCalc = computeMonthlySalary(prevDate.getFullYear(), prevDate.getMonth());
    const chips = [];
    if (calc.grossTotal !== null) {
      chips.push(`<span class="sm-salary-chip">Procenjeni bruto: <strong>${escapeHtml(formatMoney(calc.grossTotal, calc.currency))}</strong></span>`);
    }
    if (calc.effectiveRate > 0) {
      chips.push(`<span class="sm-salary-chip">Satnica: <strong>${escapeHtml(formatRate(calc.effectiveRate, calc.currency))}</strong></span>`);
    }
    if (prevCalc.estimatedNet > 0 && calc.estimatedNet > 0) {
      const diff = calc.estimatedNet - prevCalc.estimatedNet;
      const pct = Math.round((diff / prevCalc.estimatedNet) * 100);
      const cls = diff >= 0 ? 'sm-delta-pos' : 'sm-delta-neg';
      const sign = diff >= 0 ? '+' : '';
      chips.push(`<span class="sm-salary-chip">Vs ${SR_MONTHS_SHORT[prevDate.getMonth()]}: <span class="${cls}">${sign}${escapeHtml(formatMoney(diff, calc.currency))} (${sign}${pct}%)</span></span>`);
    }
    if (!calc.hasRateConfigured) {
      chips.push(`<span class="sm-salary-chip" style="color:#FDE68A">Unesi satnicu ili osnovnu zaradu ispod</span>`);
    }
    document.getElementById('sal-hero-chips').innerHTML = chips.join('');

    // Calendar hours card
    const s = calc.stats;
    document.getElementById('sal-shifts-summary').textContent =
      `${s.workDays} radnih dana · ukupno ${s.totalHours} h u kalendaru`;
    document.getElementById('sal-reg-hours').textContent = `${s.regularHours} h`;
    document.getElementById('sal-night-hours').textContent = `${s.nightHours} h`;
    document.getElementById('sal-ot-hours').textContent = `+${s.overtimeHours} h`;
    document.getElementById('sal-hol-hours').textContent = `${s.holidayHours} h`;

    const holListEl = document.getElementById('sal-hol-list');
    if (s.holidayWorkedList.length === 0) {
      holListEl.textContent = 'Nema evidentiranih radnih smena na državne praznike u ovom mesecu.';
    } else {
      const items = s.holidayWorkedList.map(h => {
        const dt = fromKey(h.dateKey);
        return `${dt.getDate()}. ${SR_MONTHS_SHORT[dt.getMonth()]} (${h.holidayName}, ${h.hours}h)`;
      });
      holListEl.textContent = `Rad na praznike: ${items.join(' · ')}`;
    }

    // Custom extras list
    const extrasEl = document.getElementById('sal-extras-list');
    if (calc.md.extras.length === 0) {
      extrasEl.innerHTML = '<div style="font-size:12px;color:var(--sm-text-muted);padding:4px 0">Nema dodatnih stavki za ovaj mesec.</div>';
    } else {
      extrasEl.innerHTML = calc.md.extras.map((item, idx) => `
        <div class="sm-custom-item-row">
          <div style="min-width:0">
            <div style="font-size:13px;font-weight:600">${escapeHtml(item.name)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
            <span style="font-size:13px;font-weight:700;color:#6EE7B7;font-variant-numeric:tabular-nums">+${escapeHtml(formatMoney(item.amount, calc.currency))}</span>
            <button type="button" class="sm-icon-btn" style="width:30px;height:30px" data-del-extra="${idx}" aria-label="Ukloni dodatak">×</button>
          </div>
        </div>
      `).join('');
      extrasEl.querySelectorAll('[data-del-extra]').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.delExtra);
          setSalaryMonthData(year, month, d => ({ ...d, extras: d.extras.filter((_, idx) => idx !== i) }));
          renderSalaryTab();
        });
      });
    }

    // Custom deductions list
    const dedEl = document.getElementById('sal-deductions-list');
    if (calc.md.deductions.length === 0) {
      dedEl.innerHTML = '<div style="font-size:12px;color:var(--sm-text-muted);padding:4px 0">Nema unetih odbitaka za ovaj mesec.</div>';
    } else {
      dedEl.innerHTML = calc.md.deductions.map((item, idx) => `
        <div class="sm-custom-item-row">
          <div style="min-width:0">
            <div style="font-size:13px;font-weight:600">${escapeHtml(item.name)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
            <span style="font-size:13px;font-weight:700;color:#FDA4AF;font-variant-numeric:tabular-nums">−${escapeHtml(formatMoney(item.amount, calc.currency))}</span>
            <button type="button" class="sm-icon-btn" style="width:30px;height:30px" data-del-ded="${idx}" aria-label="Ukloni odbitak">×</button>
          </div>
        </div>
      `).join('');
      dedEl.querySelectorAll('[data-del-ded]').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.delDed);
          setSalaryMonthData(year, month, d => ({ ...d, deductions: d.deductions.filter((_, idx) => idx !== i) }));
          renderSalaryTab();
        });
      });
    }

    // Detailed itemized breakdown
    document.getElementById('sal-breakdown-sub').textContent =
      `${SR_MONTHS[month]} ${year}. · ${calc.cfg.grossNet === 'gross' ? 'Bruto → Procenjeni neto' : 'Direktan neto obračun'}`;

    const rows = [];
    rows.push({
      label: 'Redovan rad',
      sub: `${s.regularHours} h × ${formatRate(calc.effectiveRate, calc.currency)}`,
      val: formatMoney(calc.regularPay, calc.currency)
    });
    if (s.nightHours > 0 || calc.nightPct > 0) {
      rows.push({
        label: 'Uvećanje za noćni rad',
        sub: `${s.nightHours} h × ${calc.nightPct}%`,
        val: `+${formatMoney(calc.nightPay, calc.currency)}`
      });
    }
    if (s.overtimeHours > 0 || calc.overtimePct > 0) {
      rows.push({
        label: 'Prekovremeni rad',
        sub: `${s.overtimeHours} h × (100% + ${calc.overtimePct}%)`,
        val: `+${formatMoney(calc.overtimeTotalPay, calc.currency)}`
      });
    }
    if (s.holidayHours > 0 || calc.holidayPct > 0) {
      rows.push({
        label: 'Uvećanje za državne praznike',
        sub: `${s.holidayHours} h (${s.holidayDays} ${s.holidayDays === 1 ? 'dan' : 'dana'}) × ${calc.holidayPct}%`,
        val: `+${formatMoney(calc.holidayPay, calc.currency)}`
      });
    }
    if (calc.mealPay > 0) {
      rows.push({
        label: 'Topli obrok',
        sub: calc.cfg.mealMode === 'daily' ? `${s.workDays} radnih dana × ${formatMoney(calc.cfg.mealAmount, calc.currency)}` : 'Mesečni iznos',
        val: `+${formatMoney(calc.mealPay, calc.currency)}`
      });
    }
    if (calc.transportPay > 0) {
      rows.push({ label: 'Prevoz', sub: 'Mesečna naknada', val: `+${formatMoney(calc.transportPay, calc.currency)}` });
    }
    if (calc.bonusPay > 0) {
      rows.push({ label: 'Bonus / stimulacija', sub: `${SR_MONTHS[month]} ${year}.`, val: `+${formatMoney(calc.bonusPay, calc.currency)}` });
    }
    calc.extrasList.forEach(ex => {
      rows.push({ label: ex.name, sub: 'Dodatak', val: `+${formatMoney(ex.amount, calc.currency)}` });
    });
    if (calc.cfg.grossNet === 'gross') {
      rows.push({
        label: 'Ukupno procenjeni bruto',
        sub: 'Zbir pre poreza i doprinosa',
        val: formatMoney(calc.grossTotal, calc.currency)
      });
      rows.push({
        label: `Porezi i doprinosi (${calc.taxPct}%)`,
        sub: 'Po tvojoj unetoj stopi',
        val: `−${formatMoney(calc.taxAmount, calc.currency)}`,
        deduction: true
      });
    }
    calc.deductionsList.forEach(d => {
      rows.push({ label: d.name, sub: 'Odbitak / umanjenje', val: `−${formatMoney(d.amount, calc.currency)}`, deduction: true });
    });

    const bdListEl = document.getElementById('sal-breakdown-list');
    bdListEl.innerHTML = rows.map(r => `
      <div class="sm-breakdown-row ${r.deduction ? 'deduction' : ''}">
        <div class="sm-breakdown-lbl">
          <span>${escapeHtml(r.label)}</span>
          ${r.sub ? `<span class="sm-breakdown-sub">${escapeHtml(r.sub)}</span>` : ''}
        </div>
        <span class="sm-breakdown-val">${escapeHtml(r.val)}</span>
      </div>
    `).join('') + `
      <div class="sm-breakdown-row total">
        <div class="sm-breakdown-lbl">
          <span>Procenjena neto plata</span>
          <span class="sm-breakdown-sub">Informativna procena (nije zvaničan obračun)</span>
        </div>
        <span class="sm-breakdown-val" style="color:var(--sm-primary)">${escapeHtml(formatMoney(calc.estimatedNet, calc.currency))}</span>
      </div>
    `;

    // 12-Month Salary Comparison for current year
    document.getElementById('sal-comp-year-sub').textContent = `Godišnje poređenje procenjene neto plate za ${year}.`;
    const allMonths = [];
    for (let m = 0; m < 12; m++) {
      allMonths.push(computeMonthlySalary(year, m));
    }

    const activeMonths = allMonths.filter(c => c.stats.workDays > 0 || c.estimatedNet > 0);
    const yearSum = allMonths.reduce((acc, c) => acc + c.estimatedNet, 0);
    const yearAvg = activeMonths.length > 0 ? yearSum / activeMonths.length : 0;
    const bestMonth = activeMonths.reduce((best, c) => (!best || c.estimatedNet > best.estimatedNet ? c : best), null);

    document.getElementById('sal-year-sum').textContent = formatMoney(yearSum, calc.currency);
    document.getElementById('sal-year-avg').textContent = formatMoney(yearAvg, calc.currency);
    document.getElementById('sal-year-max').textContent = bestMonth && bestMonth.estimatedNet > 0
      ? `${SR_MONTHS_SHORT[bestMonth.month]}`
      : '—';

    const maxNet = Math.max(1, ...allMonths.map(c => c.estimatedNet));
    const chartEl = document.getElementById('sal-year-chart');
    chartEl.innerHTML = allMonths.map(c => {
      const hPct = c.estimatedNet > 0 ? Math.max(8, Math.round((c.estimatedNet / maxNet) * 100)) : 4;
      return `
        <div class="sm-year-col ${c.month === month ? 'active' : ''}" data-sal-jump="${c.month}" title="${SR_MONTHS[c.month]}: ${formatMoney(c.estimatedNet, c.currency)}">
          <div class="sm-year-bar" style="height:${hPct}%"></div>
          <span class="sm-year-lbl">${SR_MONTHS_SHORT[c.month].slice(0, 1)}</span>
        </div>
      `;
    }).join('');

    const compListEl = document.getElementById('sal-comp-list');
    const displayMonths = activeMonths.length > 0 ? activeMonths : [allMonths[month]];
    compListEl.innerHTML = displayMonths.map(c => `
      <div class="sm-comp-row ${c.month === month ? 'active' : ''}" data-sal-jump="${c.month}">
        <div class="sm-comp-left">
          <div class="sm-comp-month">${SR_MONTHS[c.month]} ${c.year}.</div>
          <div class="sm-comp-meta">${c.stats.regularHours}h red. · ${c.stats.nightHours}h noćni · +${c.stats.overtimeHours}h prek. · ${c.stats.holidayHours}h praz.</div>
        </div>
        <div class="sm-comp-val">${escapeHtml(formatMoney(c.estimatedNet, c.currency))}</div>
      </div>
    `).join('');

    document.querySelectorAll('[data-sal-jump]').forEach(el => {
      el.addEventListener('click', () => {
        ui.viewMonth = Number(el.dataset.salJump);
        renderAll();
      });
    });
  }

  // Export Monthly Salary Breakdown to CSV (UTF-8 BOM + semicolon for Serbian Excel/Sheets)
  function exportSalaryCSV() {
    const calc = computeMonthlySalary(ui.viewYear, ui.viewMonth);
    const s = calc.stats;
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Smena — Informativni obračun mesečne plate', `${SR_MONTHS[calc.month]} ${calc.year}.`],
      ['Napomena', 'Informativna procena na osnovu unetih parametara — nije zvaničan obračun zarade.'],
      ['Način unosa', `${calc.cfg.basis === 'monthly' ? 'Osnovna mesečna zarada' : 'Satnica'} (${calc.cfg.grossNet === 'gross' ? 'Bruto' : 'Neto'})`],
      ['Efektivna satnica', formatRate(calc.effectiveRate, calc.currency)],
      ['Datum izvoza', formatBackupTimestamp(new Date().toISOString())],
      [],
      ['Stavka', 'Detalj / obračun', `Iznos (${calc.currency})`],
      ['Redovan rad', `${s.regularHours} h (${s.workDays} radnih dana)`, Math.round(calc.regularPay * 100) / 100],
      ['Uvećanje za noćni rad', `${s.nightHours} h × ${calc.nightPct}%`, Math.round(calc.nightPay * 100) / 100],
      ['Prekovremeni rad', `${s.overtimeHours} h × (100% + ${calc.overtimePct}%)`, Math.round(calc.overtimeTotalPay * 100) / 100],
      ['Uvećanje za državne praznike', `${s.holidayHours} h (${s.holidayDays} dana) × ${calc.holidayPct}%`, Math.round(calc.holidayPay * 100) / 100],
      ['Topli obrok', calc.cfg.mealMode === 'daily' ? `${s.workDays} dana × ${calc.cfg.mealAmount || 0}` : 'Mesečni iznos', Math.round(calc.mealPay * 100) / 100],
      ['Prevoz', 'Mesečna naknada', Math.round(calc.transportPay * 100) / 100],
      ['Bonus / stimulacija', `${SR_MONTHS[calc.month]} ${calc.year}.`, Math.round(calc.bonusPay * 100) / 100]
    ];

    calc.extrasList.forEach(ex => {
      rows.push([ex.name, 'Dodatak', Math.round((Number(ex.amount) || 0) * 100) / 100]);
    });
    if (calc.cfg.grossNet === 'gross') {
      rows.push(['Procenjeni bruto', 'Zbir pre poreza i doprinosa', Math.round(calc.grossTotal * 100) / 100]);
      rows.push([`Porezi i doprinosi (${calc.taxPct}%)`, 'Korisnički uneta stopa', -Math.round(calc.taxAmount * 100) / 100]);
    }
    calc.deductionsList.forEach(d => {
      rows.push([d.name, 'Odbitak / umanjenje', -Math.round((Number(d.amount) || 0) * 100) / 100]);
    });
    rows.push([]);
    rows.push(['PROCENJENA UKUPNA NETO PLATA', 'Informativna procena', Math.round(calc.estimatedNet * 100) / 100]);

    const csv = '\uFEFF' + rows.map(r => r.map(esc).join(';')).join('\r\n');
    const mk = getMonthKey(calc.year, calc.month);
    downloadFile(`obracun-plate-${mk}.csv`, csv, 'text/csv;charset=utf-8');
    showSnackbar(`Preuzet CSV obračun (${SR_MONTHS[calc.month]} ${calc.year}.)`);
  }

  // Pure-JS Offline A4 PDF 1.4 Generator (High-DPI Canvas -> JPEG -> Valid PDF with full Serbian UTF-8 č ć š ž đ!)
  function buildSinglePageJpegPdf(jpegBytes, imgW, imgH) {
    const encoder = new TextEncoder();
    const parts = [];
    const offsets = [0];
    let length = 0;

    const pushBytes = bytes => {
      parts.push(bytes);
      length += bytes.length;
    };
    const pushStr = str => pushBytes(encoder.encode(str));

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    const startObj = num => {
      offsets[num] = length;
      pushStr(`${num} 0 obj\n`);
    };

    // 1: Catalog
    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // 2: Pages
    startObj(2);
    pushStr('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    // 3: Page (A4: 595.28 x 841.89 pt)
    startObj(3);
    pushStr('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n');

    // 4: Image XObject (JPEG DCTDecode)
    startObj(4);
    pushStr(`<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
    pushBytes(jpegBytes);
    pushStr('\nendstream\nendobj\n');

    // 5: Page Content Stream
    const contentStream = 'q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';
    startObj(5);
    pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

    const xrefStart = length;
    pushStr('xref\n0 6\n0000000000 65535 f \n');
    for (let i = 1; i <= 5; i++) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

    const pdf = new Uint8Array(length);
    let pos = 0;
    for (const p of parts) {
      pdf.set(p, pos);
      pos += p.length;
    }
    return pdf;
  }

  function exportSalaryPDF() {
    const calc = computeMonthlySalary(ui.viewYear, ui.viewMonth);
    const s = calc.stats;
    const W = 1240;
    const H = 1754;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Printable clean A4 background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Top dark header band
    ctx.fillStyle = '#0E1116';
    ctx.fillRect(0, 0, W, 210);
    ctx.fillStyle = '#2DD4BF';
    ctx.fillRect(0, 204, W, 6);

    ctx.fillStyle = '#F2F5F9';
    ctx.font = 'bold 40px Roboto, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('SMENA — Informativni obračun mesečne plate', 70, 96);

    ctx.fillStyle = '#9AA5B4';
    ctx.font = '24px Roboto, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`Period: ${SR_MONTHS[calc.month]} ${calc.year}.   •   Izvezeno: ${formatBackupTimestamp(new Date().toISOString())}`, 70, 142);
    ctx.fillText(`Osnova: ${calc.cfg.basis === 'monthly' ? 'Osnovna mesečna zarada' : 'Satnica'} (${calc.cfg.grossNet === 'gross' ? 'Bruto' : 'Neto'})   •   Satnica: ${formatRate(calc.effectiveRate, calc.currency)}`, 70, 178);

    // Disclaimer box
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(70, 240, W - 140, 74);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.strokeRect(70, 240, W - 140, 74);
    ctx.fillStyle = '#92400E';
    ctx.font = 'bold 21px Roboto, sans-serif';
    ctx.fillText('NAPOMENA: Ovo je informativna procena obračunata na osnovu tvojih smena i unetih parametara.', 92, 274);
    ctx.font = '20px Roboto, sans-serif';
    ctx.fillText('Ne predstavlja zvaničan obračun zarade (platni listić) poslodavca.', 92, 302);

    // 4 KPI hour boxes
    const kpis = [
      { lbl: 'Redovni sati', val: `${s.regularHours} h (${s.workDays} d.)`, color: '#0F766E' },
      { lbl: 'Noćni rad', val: `${s.nightHours} h (+${calc.nightPct}%)`, color: '#0369A1' },
      { lbl: 'Prekovremeno', val: `${s.overtimeHours} h (+${calc.overtimePct}%)`, color: '#B45309' },
      { lbl: 'Državni praznici', val: `${s.holidayHours} h (+${calc.holidayPct}%)`, color: '#BE123C' }
    ];
    const boxW = (W - 140 - 45) / 4;
    kpis.forEach((k, i) => {
      const bx = 70 + i * (boxW + 15);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(bx, 342, boxW, 108);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, 342, boxW, 108);
      ctx.fillStyle = '#64748B';
      ctx.font = '20px Roboto, sans-serif';
      ctx.fillText(k.lbl, bx + 18, 380);
      ctx.fillStyle = k.color;
      ctx.font = 'bold 28px Roboto, sans-serif';
      ctx.fillText(k.val, bx + 18, 424);
    });

    // Itemized table header
    let y = 500;
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 26px Roboto, sans-serif';
    ctx.fillText('Specifikacija obračuna po stavkama', 70, y);
    y += 24;

    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(70, y, W - 140, 48);
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 21px Roboto, sans-serif';
    ctx.fillText('Stavka', 90, y + 31);
    ctx.fillText('Detalj / obračun', 560, y + 31);
    ctx.textAlign = 'right';
    ctx.fillText(`Iznos (${calc.currency})`, W - 90, y + 31);
    ctx.textAlign = 'left';
    y += 58;

    const lines = [
      ['Redovan rad', `${s.regularHours} h × ${formatRate(calc.effectiveRate, calc.currency)}`, formatMoney(calc.regularPay, calc.currency), false],
      ['Uvećanje za noćni rad', `${s.nightHours} h × ${calc.nightPct}%`, `+${formatMoney(calc.nightPay, calc.currency)}`, false],
      ['Prekovremeni rad', `${s.overtimeHours} h × (100% + ${calc.overtimePct}%)`, `+${formatMoney(calc.overtimeTotalPay, calc.currency)}`, false],
      ['Uvećanje za državne praznike', `${s.holidayHours} h (${s.holidayDays} dana) × ${calc.holidayPct}%`, `+${formatMoney(calc.holidayPay, calc.currency)}`, false]
    ];
    if (calc.mealPay > 0) {
      lines.push(['Topli obrok', calc.cfg.mealMode === 'daily' ? `${s.workDays} dana × ${calc.cfg.mealAmount}` : 'Mesečni iznos', `+${formatMoney(calc.mealPay, calc.currency)}`, false]);
    }
    if (calc.transportPay > 0) {
      lines.push(['Prevoz', 'Mesečna naknada', `+${formatMoney(calc.transportPay, calc.currency)}`, false]);
    }
    if (calc.bonusPay > 0) {
      lines.push(['Bonus / stimulacija', `${SR_MONTHS[calc.month]} ${calc.year}.`, `+${formatMoney(calc.bonusPay, calc.currency)}`, false]);
    }
    calc.extrasList.forEach(ex => {
      lines.push([ex.name, 'Dodatak', `+${formatMoney(ex.amount, calc.currency)}`, false]);
    });
    if (calc.cfg.grossNet === 'gross') {
      lines.push(['Procenjeni bruto', 'Zbir pre poreza i doprinosa', formatMoney(calc.grossTotal, calc.currency), false]);
      lines.push([`Porezi i doprinosi (${calc.taxPct}%)`, 'Uneta stopa', `−${formatMoney(calc.taxAmount, calc.currency)}`, true]);
    }
    calc.deductionsList.forEach(d => {
      lines.push([d.name, 'Odbitak / umanjenje', `−${formatMoney(d.amount, calc.currency)}`, true]);
    });

    for (const [name, sub, val, isDed] of lines) {
      if (y > 1440) break;
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 21px Roboto, sans-serif';
      ctx.fillText(name.slice(0, 38), 90, y + 26);
      ctx.fillStyle = '#475569';
      ctx.font = '20px Roboto, sans-serif';
      ctx.fillText(sub.slice(0, 42), 560, y + 26);
      ctx.textAlign = 'right';
      ctx.fillStyle = isDed ? '#BE123C' : '#0F172A';
      ctx.font = 'bold 22px Roboto, sans-serif';
      ctx.fillText(val, W - 90, y + 26);
      ctx.textAlign = 'left';

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(70, y + 44);
      ctx.lineTo(W - 70, y + 44);
      ctx.stroke();
      y += 50;
    }

    // Highlighted Total Bar
    y = Math.max(y + 24, 1470);
    ctx.fillStyle = '#0E1116';
    ctx.fillRect(70, y, W - 140, 118);
    ctx.fillStyle = '#9AA5B4';
    ctx.font = '22px Roboto, sans-serif';
    ctx.fillText('PROCENJENA UKUPNA NETO PLATA (INFORMATIVNO)', 100, y + 44);
    ctx.fillStyle = '#2DD4BF';
    ctx.font = 'bold 46px Roboto, sans-serif';
    ctx.fillText(formatMoney(calc.estimatedNet, calc.currency), 100, y + 96);

    // Footer
    ctx.fillStyle = '#64748B';
    ctx.font = '18px Roboto, sans-serif';
    ctx.fillText('Generisano lokalno na uređaju u aplikaciji Smena (bez servera).', 70, H - 56);

    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const b64 = dataUrl.split(',')[1];
      const binStr = atob(b64);
      const jpegBytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) jpegBytes[i] = binStr.charCodeAt(i);

      const pdfBytes = buildSinglePageJpegPdf(jpegBytes, W, H);
      const mk = getMonthKey(calc.year, calc.month);
      downloadFile(`obracun-plate-${mk}.pdf`, pdfBytes, 'application/pdf');
      showSnackbar(`Preuzet PDF obračun (${SR_MONTHS[calc.month]} ${calc.year}.)`);
    } catch {
      showSnackbar('Greška pri generisanju PDF fajla');
    }
  }

  // Settings Tab
  function renderSettingsTab() {
    document.getElementById('set-annual-days').textContent = state.leaveConfig.annualDays;
    document.getElementById('set-carried-days').textContent = state.leaveConfig.carriedOver;
    document.getElementById('set-show-holidays').checked = state.settings.showHolidays;

    const list = document.getElementById('set-shifts-list');
    list.innerHTML = state.shifts.map(s => `
      <div class="sm-shift-config-row">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1">
          <input type="color" class="sm-color-input" value="${s.color}" data-shift-color="${s.id}" aria-label="Boja za ${escapeHtml(s.name)}" />
          <div style="min-width:0;flex:1">
            <div style="font-size:13.5px;font-weight:700">${escapeHtml(s.name)} <span style="color:var(--sm-text-sec);font-weight:600">(${escapeHtml(s.code)})</span></div>
            <div style="font-size:12px;color:var(--sm-text-sec)">
              ${s.isWork ? `${s.start} – ${s.end} · ${s.hours} h` : (s.isLeave ? 'Umanjuje godišnji odmor' : 'Neradni dan')}
            </div>
          </div>
        </div>
        ${s.isWork ? `
          <div style="display:flex;gap:4px;flex-shrink:0">
            <input type="time" class="sm-input" style="min-height:36px;padding:4px 6px;width:82px;font-size:12px" value="${s.start}" data-shift-start="${s.id}" aria-label="Početak smene" />
            <input type="time" class="sm-input" style="min-height:36px;padding:4px 6px;width:82px;font-size:12px" value="${s.end}" data-shift-end="${s.id}" aria-label="Kraj smene" />
          </div>
        ` : ''}
      </div>
    `).join('');

    list.querySelectorAll('[data-shift-color]').forEach(inp => {
      inp.addEventListener('input', () => {
        const s = getShift(inp.dataset.shiftColor);
        if (s) {
          s.color = inp.value;
          saveState();
          renderCalendar();
          renderTodayBanner();
        }
      });
    });

    list.querySelectorAll('[data-shift-start], [data-shift-end]').forEach(inp => {
      inp.addEventListener('change', () => {
        const id = inp.dataset.shiftStart || inp.dataset.shiftEnd;
        const s = getShift(id);
        if (!s) return;
        if (inp.dataset.shiftStart) s.start = inp.value;
        if (inp.dataset.shiftEnd) s.end = inp.value;
        s.hours = calcDurationHours(s.start, s.end);
        s.nightHours = calcNightHours(s.start, s.end);
        saveState();
        renderSettingsTab();
        renderTodayBanner();
        showSnackbar(`Ažurirano radno vreme (${s.hours} h${s.nightHours > 0 ? `, noćni ${s.nightHours} h` : ''})`);
      });
    });

    renderBackupsList();
    updatePwaStatusUI();
    updateGcalStatusUI();
  }

  function renderBackupsList() {
    const backups = loadBackups();
    const meta = loadBackupMeta();
    const countEl = document.getElementById('auto-backup-count');
    const subEl = document.getElementById('backup-status-sub');
    const listEl = document.getElementById('auto-backups-list');
    if (!listEl) return;

    if (countEl) countEl.textContent = `${backups.length} / ${MAX_AUTO_BACKUPS}`;
    if (subEl) {
      const expText = meta.lastJsonExportAt
        ? `Poslednji JSON izvoz: ${formatBackupTimestamp(meta.lastJsonExportAt)}`
        : 'Svi podaci se čuvaju lokalno na telefonu (auto-bekap uključen)';
      subEl.textContent = expText;
    }

    if (backups.length === 0) {
      listEl.innerHTML = '<div class="sm-empty" style="padding:10px">Još nema lokalnih snimaka.</div>';
      return;
    }

    listEl.innerHTML = backups.map((b, idx) => `
      <div class="sm-backup-item">
        <div class="sm-backup-meta">
          <div class="sm-backup-title">${escapeHtml(b.reason || 'Automatski bekap')}</div>
          <div class="sm-backup-sub">${escapeHtml(formatBackupTimestamp(b.createdAt))} · ${b.entryCount} dana</div>
        </div>
        <button type="button" class="sm-pill-btn" style="height:30px;padding:0 10px;font-size:12px" data-restore-backup="${idx}">Vrati</button>
      </div>
    `).join('');

    listEl.querySelectorAll('[data-restore-backup]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.restoreBackup);
        const snap = backups[idx];
        if (!snap || !snap.data) return;
        pushUndo();
        createAutoBackup('Pre vraćanja kopije');
        state = normalizeImportedState(snap.data);
        saveState();
        renderAll();
        showSnackbar('Podaci su vraćeni iz lokalne kopije', true);
      });
    });
  }

  // Validate and normalize imported JSON (accepts v2 envelope or raw v1 state)
  function normalizeImportedState(raw) {
    const candidate = raw && raw.app === 'Smena' && raw.data ? raw.data : raw;
    if (!candidate || typeof candidate !== 'object' || !candidate.entries || typeof candidate.entries !== 'object') {
      throw new Error('Neispravan format JSON fajla — nedostaje raspored smena.');
    }

    const base = buildDemoState();
    const shifts = Array.isArray(candidate.shifts) && candidate.shifts.length > 0
      ? candidate.shifts.map(s => ({
          id: String(s.id || '').trim() || 'prva',
          name: String(s.name || 'Smena').slice(0, 40),
          code: String(s.code || 'S').slice(0, 4),
          start: typeof s.start === 'string' ? s.start : '',
          end: typeof s.end === 'string' ? s.end : '',
          hours: Number.isFinite(Number(s.hours)) ? Number(s.hours) : 0,
          nightHours: Number.isFinite(Number(s.nightHours)) ? Number(s.nightHours) : 0,
          color: /^#[0-9a-fA-F]{6}$/.test(String(s.color || '')) ? s.color : '#2DD4BF',
          isWork: Boolean(s.isWork),
          isLeave: Boolean(s.isLeave)
        }))
      : base.shifts;

    const cleanEntries = {};
    for (const [k, v] of Object.entries(candidate.entries)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
      cleanEntries[k] = {
        shiftId: v.shiftId ? String(v.shiftId) : null,
        overtime: Math.max(0, Math.min(24, Number(v.overtime) || 0)),
        note: typeof v.note === 'string' ? v.note.slice(0, 120) : ''
      };
    }

    const lc = candidate.leaveConfig || {};
    const st = candidate.settings || {};
    const scRaw = candidate.salaryConfig && typeof candidate.salaryConfig === 'object' ? candidate.salaryConfig : {};
    const optNum = v => (v === null || v === undefined || v === '' ? null : (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null));
    const salaryConfig = {
      basis: scRaw.basis === 'monthly' ? 'monthly' : 'hourly',
      grossNet: scRaw.grossNet === 'gross' ? 'gross' : 'net',
      currency: scRaw.currency === 'EUR' ? 'EUR' : 'RSD',
      hourlyRate: optNum(scRaw.hourlyRate),
      baseMonthly: optNum(scRaw.baseMonthly),
      monthlyFundHours: optNum(scRaw.monthlyFundHours),
      taxPct: optNum(scRaw.taxPct),
      nightPct: optNum(scRaw.nightPct),
      overtimePct: optNum(scRaw.overtimePct),
      holidayPct: optNum(scRaw.holidayPct),
      mealAmount: optNum(scRaw.mealAmount),
      mealMode: scRaw.mealMode === 'daily' ? 'daily' : 'monthly',
      transportAmount: optNum(scRaw.transportAmount)
    };

    const cleanSalaryMonths = {};
    if (candidate.salaryMonths && typeof candidate.salaryMonths === 'object') {
      for (const [mk, mv] of Object.entries(candidate.salaryMonths)) {
        if (!/^\d{4}-\d{2}$/.test(mk) || !mv || typeof mv !== 'object') continue;
        const cleanItems = arr => Array.isArray(arr)
          ? arr
              .filter(it => it && typeof it === 'object' && Number.isFinite(Number(it.amount)) && Number(it.amount) > 0)
              .map(it => ({
                id: String(it.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
                name: String(it.name || 'Stavka').slice(0, 40),
                amount: Number(it.amount)
              }))
          : [];
        cleanSalaryMonths[mk] = {
          bonus: optNum(mv.bonus),
          extras: cleanItems(mv.extras),
          deductions: cleanItems(mv.deductions)
        };
      }
    }

    return {
      shifts,
      entries: cleanEntries,
      leaveConfig: {
        annualDays: Math.max(10, Math.min(60, Number(lc.annualDays) || 22)),
        carriedOver: Math.max(0, Math.min(30, Number(lc.carriedOver) || 0)),
        earnedFreeDays: Math.max(0, Math.min(60, Number(lc.earnedFreeDays) || 0))
      },
      settings: {
        showHolidays: st.showHolidays !== false,
        wideMode: Boolean(st.wideMode),
        googleClientId: typeof st.googleClientId === 'string' ? st.googleClientId.trim() : '',
        googleCalendarId: typeof st.googleCalendarId === 'string' ? st.googleCalendarId : '',
        googleCalendarName: typeof st.googleCalendarName === 'string' ? st.googleCalendarName : '',
        lastGcalSyncAt: typeof st.lastGcalSyncAt === 'string' ? st.lastGcalSyncAt : ''
      },
      salaryConfig,
      salaryMonths: cleanSalaryMonths
    };
  }

  // Export ICS (Google Calendar on Android compatible!)
  function exportICS() {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Smena App//Raspored Smena//SR',
      'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:Radne smene (Smena)'
    ];

    const keys = Object.keys(state.entries).sort();
    for (const key of keys) {
      const entry = state.entries[key];
      const shift = getShift(entry.shiftId);
      if (!shift) continue;
      const ymd = key.replace(/-/g, '');
      const nextDate = fromKey(key);
      nextDate.setDate(nextDate.getDate() + 1);
      const ymdNext = toKey(nextDate).replace(/-/g, '');

      const summary = shift.start && shift.end
        ? `${shift.name} (${shift.start}–${shift.end})`
        : shift.name;

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:smena-${ymd}@smena.app`);
      lines.push(`DTSTART;VALUE=DATE:${ymd}`);
      lines.push(`DTEND;VALUE=DATE:${ymdNext}`);
      lines.push(`SUMMARY:${summary}`);
      if (entry.note || entry.overtime) {
        const desc = [entry.overtime ? `Prekovremeno: +${entry.overtime}h` : '', entry.note || '']
          .filter(Boolean).join(' | ');
        lines.push(`DESCRIPTION:${desc}`);
      }
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');

    downloadFile(`raspored-smena-${ui.viewYear}.ics`, lines.join('\r\n'), 'text/calendar;charset=utf-8');
    showSnackbar('Preuzet .ics fajl (za Google Kalendar)');
  }

  function exportJSON() {
    const payload = {
      app: 'Smena',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: state
    };
    downloadFile(`smena-bekap-${todayKey}.json`, JSON.stringify(payload, null, 2), 'application/json');
    const meta = loadBackupMeta();
    meta.lastJsonExportAt = payload.exportedAt;
    saveBackupMeta(meta);
    if (ui.activeTab === 'settings') renderBackupsList();
    showSnackbar('Preuzeta JSON rezervna kopija');
  }

  function importJSONFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const nextState = normalizeImportedState(parsed);
        pushUndo();
        createAutoBackup('Pre uvoza JSON fajla');
        state = nextState;
        saveState();
        renderAll();
        const count = Object.keys(state.entries).length;
        showSnackbar(`Uspešno uvezeno ${count} dana iz JSON fajla`, true);
      } catch (err) {
        showSnackbar(err && err.message ? err.message : 'Greška pri čitanju JSON fajla');
      }
    };
    reader.onerror = () => showSnackbar('Nije moguće pročitati izabrani fajl');
    reader.readAsText(file, 'utf-8');
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function closeSheets() {
    document.querySelectorAll('.sm-sheet-backdrop').forEach(b => b.classList.remove('open'));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderAll() {
    renderTodayBanner();
    renderPaintBar();
    renderCalendar();
    if (ui.activeTab === 'leave') renderLeaveTab();
    if (ui.activeTab === 'stats') renderStatsTab();
    if (ui.activeTab === 'salary') renderSalaryTab();
    if (ui.activeTab === 'settings') renderSettingsTab();
  }

  function shiftMonth(delta) {
    ui.viewMonth += delta;
    if (ui.viewMonth < 0) {
      ui.viewMonth = 11;
      ui.viewYear -= 1;
    } else if (ui.viewMonth > 11) {
      ui.viewMonth = 0;
      ui.viewYear += 1;
    }
    ui.filterShiftId = null;
    renderAll();
  }

  // PWA Service Worker, Offline Indicator & Android Chrome Install Prompt
  let deferredInstallPrompt = null;
  let swReady = false;

  function isStandaloneMode() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function updateOnlineStatus() {
    const badge = document.getElementById('offline-badge');
    const readyBadge = document.getElementById('offline-ready-badge');
    const online = navigator.onLine !== false;
    if (badge) badge.style.display = online ? 'none' : 'inline-flex';
    if (readyBadge) {
      if (!online) {
        readyBadge.textContent = 'Offline režim';
        readyBadge.style.background = 'rgba(245, 158, 11, 0.18)';
        readyBadge.style.color = '#FCD34D';
      } else if (swReady) {
        readyBadge.textContent = 'Offline spremno';
        readyBadge.style.background = 'rgba(52, 211, 153, 0.16)';
        readyBadge.style.color = '#6EE7B7';
      } else {
        readyBadge.textContent = 'Lokalno';
      }
    }
  }

  function updatePwaStatusUI() {
    const banner = document.getElementById('pwa-install-banner');
    const settingsBtn = document.getElementById('btn-settings-install');
    const pwaSub = document.getElementById('pwa-status-sub');
    const standalone = isStandaloneMode();

    if (standalone) {
      if (banner) banner.classList.remove('visible');
      if (settingsBtn) settingsBtn.style.display = 'none';
      if (pwaSub) pwaSub.textContent = 'Instalirano kao samostalna Android aplikacija · Radi bez interneta';
      return;
    }

    if (deferredInstallPrompt) {
      if (settingsBtn) settingsBtn.style.display = 'inline-flex';
      if (pwaSub) pwaSub.textContent = 'Spremno za instalaciju na početni ekran putem Chrome-a';
      const dismissed = loadBackupMeta().installBannerDismissed;
      if (banner && !dismissed) banner.classList.add('visible');
    } else {
      if (banner) banner.classList.remove('visible');
      if (settingsBtn) settingsBtn.style.display = 'none';
      if (pwaSub) {
        pwaSub.textContent = swReady
          ? 'Offline keš aktivan · U Chrome meniju (⋮) izaberite „Dodaj na početni ekran“'
          : 'Radi potpuno bez interneta nakon prvog učitavanja';
      }
    }
  }

  async function triggerInstallPrompt() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice.catch(() => null);
    deferredInstallPrompt = null;
    updatePwaStatusUI();
    if (choice && choice.outcome === 'accepted') {
      showSnackbar('Aplikacija Smena se instalira na telefon');
    }
  }

  function registerPWA() {
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();

    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredInstallPrompt = e;
      updatePwaStatusUI();
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      updatePwaStatusUI();
      showSnackbar('Smena je uspešno instalirana na telefon!');
    });

    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js', { scope: './' })
        .then(reg => {
          if (reg.active) {
            swReady = true;
            updateOnlineStatus();
            updatePwaStatusUI();
          }
          return navigator.serviceWorker.ready;
        })
        .then(() => {
          swReady = true;
          updateOnlineStatus();
          updatePwaStatusUI();
        })
        .catch(() => {});
    }
  }

  // =========================================================================
  // Calendar Import Engine (.ICS & .CSV) — 100% Offline, Local-Only
  // =========================================================================
  const calImport = {
    fileName: '',
    items: [], // { uid, dateKey, title, timeLabel, startTime, note, overtime, shiftId, autoShiftId, manualShiftId, manualInclude }
    minDate: '',
    maxDate: '',
    fromDate: '',
    toDate: '',
    conflictMode: 'skip', // 'skip' | 'update'
    activeRangePreset: 'all'
  };

  function normalizeTextSr(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/č|ć/g, 'c')
      .replace(/š/g, 's')
      .replace(/ž/g, 'z')
      .replace(/đ/g, 'd')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function unescapeICS(val) {
    return String(val || '')
      .replace(/\\n|\\N/g, ' ')
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\\\/g, '\\')
      .trim();
  }

  function parseFlexibleDate(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;

    // YYYY-MM-DD or YYYY/MM/DD (with optional time)
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) return makeValidDateKey(Number(m[1]), Number(m[2]), Number(m[3]));

    // Compact YYYYMMDD
    m = s.match(/^(\d{4})(\d{2})(\d{2})(?:$|T|\s)/);
    if (m) return makeValidDateKey(Number(m[1]), Number(m[2]), Number(m[3]));

    // DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY (Serbian standard!)
    m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})\.?/);
    if (m) {
      let a = Number(m[1]);
      let b = Number(m[2]);
      const y = Number(m[3]);
      // If first number <= 12 and second > 12, treat as US MM/DD/YYYY
      if (a <= 12 && b > 12) return makeValidDateKey(y, a, b);
      return makeValidDateKey(y, b, a);
    }
    return null;
  }

  function makeValidDateKey(y, m, d) {
    if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return toKey(dt);
  }

  function parseICSDateTime(rawVal, paramsStr) {
    const val = String(rawVal || '').trim();
    const isDateOnly = /VALUE=DATE\b/i.test(paramsStr || '') || /^\d{8}$/.test(val);
    const m = val.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
    if (!m) return null;

    const y = Number(m[1]);
    const mo = Number(m[2]);
    const da = Number(m[3]);
    if (isDateOnly || !m[4]) {
      const date = new Date(y, mo - 1, da);
      return { date, dateKey: toKey(date), isDateOnly: true, timeStr: '' };
    }

    const hh = Number(m[4]);
    const mm = Number(m[5]);
    const ss = Number(m[6] || 0);
    const isUtc = m[7] === 'Z';
    const date = isUtc
      ? new Date(Date.UTC(y, mo - 1, da, hh, mm, ss))
      : new Date(y, mo - 1, da, hh, mm, ss);

    const timeStr = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    return { date, dateKey: toKey(date), isDateOnly: false, timeStr };
  }

  function extractTimeFromText(text) {
    const m = String(text || '').match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (!m) return '';
    return `${String(m[1]).padStart(2, '0')}:${m[2]}`;
  }

  function extractOvertimeFromText(text) {
    const m = String(text || '').match(/(?:prekovremeno|overtime|ot)\s*[:=]?\s*\+?(\d{1,2})\s*h?/i);
    return m ? Math.min(12, Math.max(0, Number(m[1]))) : 0;
  }

  function detectShiftFromEvent(title, note, startTime) {
    const normTitle = normalizeTextSr(title);
    const normTitleNoParens = normTitle.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    const normNote = normalizeTextSr(note);
    const normAll = `${normTitleNoParens} ${normNote}`.trim();

    // 1. Direct match against user's configured shift names and exact codes (longest name first)
    const sortedShifts = [...state.shifts].sort((a, b) => b.name.length - a.name.length);
    for (const s of sortedShifts) {
      const sName = normalizeTextSr(s.name);
      const sCode = normalizeTextSr(s.code);
      if (sName && (normTitleNoParens === sName || normTitleNoParens.includes(sName))) {
        return s.id;
      }
      if (sCode && normTitleNoParens === sCode) {
        return s.id;
      }
    }

    // 2. Explicit leave / sick / day-off keywords
    if (/\b(godisnji|odmor|go|vacation|annual leave|pto|leave)\b/.test(normAll)) return 'odmor';
    if (/\b(bolovanje|bol|bolestan|lekar|sick|odsustvo)\b/.test(normAll)) return 'bolovanje';
    if (/\b(slobodan|slobodno|sl|neradni|day off|off|free|odmaram)\b/.test(normAll)) return 'slobodan';

    // 3. Explicit numbered & named shifts in title (checked BEFORE any bare digit or description)
    if (/\b(1\.?\s*smena|smena\s*1|prva|jutarnja|jutro|prepodne|s1|morning)\b/.test(normTitleNoParens)) return 'prva';
    if (/\b(2\.?\s*smena|smena\s*2|druga|popodnevna|popodne|poslepodne|s2|afternoon|evening)\b/.test(normTitleNoParens)) return 'druga';
    if (/\b(3\.?\s*smena|smena\s*3|treca|nocna|noc|s3|night)\b/.test(normTitleNoParens)) return 'treca';

    // 4. Explicit shift phrases in description/note (e.g. "1. dan prve smene")
    if (/\b(1\.?\s*smena|smena\s*1|prva|prve\s+smene|jutarnja|morning)\b/.test(normNote)) return 'prva';
    if (/\b(2\.?\s*smena|smena\s*2|druga|druge\s+smene|popodnevna|popodne|afternoon)\b/.test(normNote)) return 'druga';
    if (/\b(3\.?\s*smena|smena\s*3|treca|trece\s+smene|nocna|night)\b/.test(normNote)) return 'treca';

    // 5. Roman numerals & standalone bare digits/letters (ONLY on parenthesized-stripped title)
    if (/\biii\b/.test(normTitleNoParens) || /^3\.?$/.test(normTitleNoParens) || normTitleNoParens === 'n') return 'treca';
    if (/\bii\b/.test(normTitleNoParens) || /^2\.?$/.test(normTitleNoParens) || normTitleNoParens === 'p') return 'druga';
    if (/\bi\b/.test(normTitleNoParens) || /^1\.?$/.test(normTitleNoParens) || normTitleNoParens === 'j' || normTitleNoParens === 'd') return 'prva';

    // 6. Fallback by event start time (only when explicit HH:MM time is present)
    const timeStr = startTime || extractTimeFromText(`${title || ''} ${note || ''}`);
    if (timeStr) {
      const hour = Number(timeStr.split(':')[0]);
      if (Number.isFinite(hour)) {
        if (hour >= 4 && hour < 12) return 'prva';
        if (hour >= 12 && hour < 20) return 'druga';
        return 'treca';
      }
    }

    return null;
  }

  function parseICSContent(text) {
    // Unfold RFC 5545 folded lines
    const unfolded = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '');
    const lines = unfolded.split('\n');
    const rawEvents = [];
    let current = null;

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed === 'BEGIN:VEVENT') {
        current = {};
        continue;
      }
      if (trimmed === 'END:VEVENT') {
        if (current) rawEvents.push(current);
        current = null;
        continue;
      }
      if (!current || !line) continue;

      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const keyPart = line.slice(0, colonIdx);
      const valPart = line.slice(colonIdx + 1);
      const semiIdx = keyPart.indexOf(';');
      const propName = (semiIdx === -1 ? keyPart : keyPart.slice(0, semiIdx)).toUpperCase();
      const params = semiIdx === -1 ? '' : keyPart.slice(semiIdx + 1);

      if (propName === 'DTSTART') current.dtstart = parseICSDateTime(valPart, params);
      else if (propName === 'DTEND') current.dtend = parseICSDateTime(valPart, params);
      else if (propName === 'SUMMARY') current.summary = unescapeICS(valPart);
      else if (propName === 'DESCRIPTION') current.description = unescapeICS(valPart);
      else if (propName === 'UID') current.uid = valPart.trim();
    }

    const items = [];
    let seq = 0;

    for (const ev of rawEvents) {
      if (!ev.dtstart) continue;
      const title = ev.summary || 'Događaj bez naziva';
      const desc = ev.description || '';
      const overtime = extractOvertimeFromText(desc);
      const cleanNote = desc.replace(/Prekovremeno:\s*\+?\d+h\s*\|?\s*/i, '').trim();

      const start = ev.dtstart;
      const end = ev.dtend;
      const timeLabel = !start.isDateOnly
        ? (end && !end.isDateOnly ? `${start.timeStr}–${end.timeStr}` : start.timeStr)
        : '';

      const detectedShift = detectShiftFromEvent(title, cleanNote, start.timeStr);

      // Expand multi-day all-day events (DTEND is exclusive per RFC 5545)
      if (start.isDateOnly && end && end.isDateOnly) {
        const sDate = fromKey(start.dateKey);
        const eDate = fromKey(end.dateKey);
        const diffDays = Math.round((eDate - sDate) / 86400000);
        const span = Math.max(1, Math.min(60, diffDays));
        for (let i = 0; i < span; i++) {
          const d = new Date(sDate);
          d.setDate(sDate.getDate() + i);
          items.push({
            uid: `ics-${seq++}`,
            dateKey: toKey(d),
            title,
            timeLabel,
            startTime: start.timeStr,
            note: cleanNote,
            overtime,
            autoShiftId: detectedShift,
            manualShiftId: undefined,
            manualInclude: undefined
          });
        }
      } else {
        items.push({
          uid: `ics-${seq++}`,
          dateKey: start.dateKey,
          title,
          timeLabel,
          startTime: start.timeStr,
          note: cleanNote,
          overtime,
          autoShiftId: detectedShift,
          manualShiftId: undefined,
          manualInclude: undefined
        });
      }
    }

    return items;
  }

  function detectCSVDelimiter(firstLine) {
    let commas = 0, semis = 0, tabs = 0, inQ = false;
    for (let i = 0; i < firstLine.length; i++) {
      const ch = firstLine[i];
      if (ch === '"') inQ = !inQ;
      else if (!inQ) {
        if (ch === ',') commas++;
        else if (ch === ';') semis++;
        else if (ch === '\t') tabs++;
      }
    }
    if (tabs > commas && tabs > semis) return '\t';
    if (semis > commas) return ';';
    return ',';
  }

  function parseCSVRows(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const firstNonEmpty = clean.split('\n').find(l => l.trim().length > 0) || '';
    const delim = detectCSVDelimiter(firstNonEmpty);

    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delim) {
          row.push(cell.trim());
          cell = '';
        } else if (ch === '\n') {
          row.push(cell.trim());
          if (row.some(c => c.length > 0)) rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }
    row.push(cell.trim());
    if (row.some(c => c.length > 0)) rows.push(row);
    return rows;
  }

  function parseCSVContent(text) {
    const rows = parseCSVRows(text);
    if (rows.length === 0) return [];

    // Detect if row 0 is a header row (contains no valid date in any column)
    const firstRowHasDate = rows[0].some(c => Boolean(parseFlexibleDate(c)));
    let dateCol = -1, titleCol = -1, startCol = -1, endCol = -1, noteCol = -1, otCol = -1;
    let startRowIdx = 0;

    if (!firstRowHasDate) {
      startRowIdx = 1;
      const headers = rows[0].map(normalizeTextSr);
      headers.forEach((h, idx) => {
        if (dateCol === -1 && /\b(datum|date|dan|start date|pocetak datuma|dtstart)\b/.test(h)) dateCol = idx;
        else if (titleCol === -1 && /\b(smena|naziv|dogadaj|dogadjaj|subject|summary|title|shift|raspored|oznaka|tip|status)\b/.test(h)) titleCol = idx;
        else if (startCol === -1 && /\b(vreme|start time|od|pocetak|start)\b/.test(h)) startCol = idx;
        else if (endCol === -1 && /\b(end time|do|kraj|end)\b/.test(h)) endCol = idx;
        else if (noteCol === -1 && /\b(beleska|napomena|opis|description|note|komentar)\b/.test(h)) noteCol = idx;
        else if (otCol === -1 && /\b(prekovremeno|overtime|ot)\b/.test(h)) otCol = idx;
      });
    }

    // Fallback column detection by sampling data rows
    const sampleRows = rows.slice(startRowIdx, startRowIdx + 10);
    if (dateCol === -1 && sampleRows.length > 0) {
      const colCount = Math.max(...sampleRows.map(r => r.length));
      for (let c = 0; c < colCount; c++) {
        if (sampleRows.some(r => Boolean(parseFlexibleDate(r[c])))) {
          dateCol = c;
          break;
        }
      }
    }
    if (titleCol === -1 && sampleRows.length > 0) {
      const colCount = Math.max(...sampleRows.map(r => r.length));
      for (let c = 0; c < colCount; c++) {
        if (c !== dateCol && c !== startCol && c !== endCol) {
          titleCol = c;
          break;
        }
      }
    }

    const items = [];
    let seq = 0;
    for (let r = startRowIdx; r < rows.length; r++) {
      const cols = rows[r];
      let dateKey = dateCol >= 0 ? parseFlexibleDate(cols[dateCol]) : null;
      if (!dateKey) {
        // Try scanning row if column misaligned
        for (let c = 0; c < cols.length; c++) {
          const dk = parseFlexibleDate(cols[c]);
          if (dk) { dateKey = dk; break; }
        }
      }
      if (!dateKey) continue;

      const title = (titleCol >= 0 && cols[titleCol]) ? cols[titleCol] : 'Smena iz CSV';
      const startTime = startCol >= 0 ? extractTimeFromText(cols[startCol]) : extractTimeFromText(title);
      const endTime = endCol >= 0 ? extractTimeFromText(cols[endCol]) : '';
      const timeLabel = startTime ? (endTime ? `${startTime}–${endTime}` : startTime) : '';
      const note = (noteCol >= 0 && cols[noteCol]) ? cols[noteCol] : '';
      const overtime = otCol >= 0
        ? Math.min(12, Math.max(0, Number(String(cols[otCol] || '').replace(/[^\d.]/g, '')) || 0))
        : extractOvertimeFromText(note);

      const detectedShift = detectShiftFromEvent(title, note, startTime);

      items.push({
        uid: `csv-${seq++}`,
        dateKey,
        title,
        timeLabel,
        startTime,
        note,
        overtime,
        autoShiftId: detectedShift,
        manualShiftId: undefined,
        manualInclude: undefined
      });
    }

    return items;
  }

  function deduplicateParsedItems(rawItems) {
    // Prevent intra-file duplicates (same date + same shift/normalized title)
    const seen = new Set();
    const unique = [];
    let intraDups = 0;

    for (const item of rawItems) {
      const sig = `${item.dateKey}|${item.autoShiftId || normalizeTextSr(item.title)}`;
      if (seen.has(sig)) {
        intraDups++;
        continue;
      }
      seen.add(sig);
      unique.push(item);
    }

    unique.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    return { unique, intraDups };
  }

  function openCalImportSheet() {
    document.getElementById('cal-import-sheet-backdrop').classList.add('open');
  }

  function handleCalendarFileSelected(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const lowerName = (file.name || '').toLowerCase();
        const isICS = lowerName.endsWith('.ics') || /BEGIN:VCALENDAR|BEGIN:VEVENT/i.test(text);
        const parsed = isICS ? parseICSContent(text) : parseCSVContent(text);

        if (parsed.length === 0) {
          showSnackbar('U fajlu nisu pronađeni prepoznatljivi datumi/događaji');
          return;
        }

        const { unique, intraDups } = deduplicateParsedItems(parsed);
        calImport.fileName = file.name;
        calImport.items = unique;
        calImport.minDate = unique[0].dateKey;
        calImport.maxDate = unique[unique.length - 1].dateKey;
        calImport.fromDate = calImport.minDate;
        calImport.toDate = calImport.maxDate;
        calImport.activeRangePreset = 'all';

        document.getElementById('cal-imp-file-label').textContent = file.name;
        document.getElementById('cal-imp-file-sub').textContent =
          `Pronađeno ${unique.length} događaja (${isICS ? 'ICS' : 'CSV'})${intraDups ? ` · uklonjeno ${intraDups} duplikata u fajlu` : ''}`;
        document.getElementById('cal-imp-from').value = calImport.fromDate;
        document.getElementById('cal-imp-to').value = calImport.toDate;
        document.getElementById('cal-imp-workspace').style.display = 'block';

        renderCalImportPreview();
      } catch {
        showSnackbar('Greška pri čitanju kalendarskog fajla');
      }
    };
    reader.onerror = () => showSnackbar('Nije moguće pročitati izabrani fajl');
    reader.readAsText(file, 'utf-8');
  }

  function evaluateImportRow(item) {
    const shiftId = item.manualShiftId !== undefined ? item.manualShiftId : item.autoShiftId;
    const existing = state.entries[item.dateKey];
    let status = 'new'; // 'new' | 'dup' | 'conflict' | 'unknown'
    let defaultInclude = true;

    if (!shiftId) {
      status = 'unknown';
      defaultInclude = false;
    } else if (existing && existing.shiftId) {
      if (existing.shiftId === shiftId) {
        status = 'dup';
        defaultInclude = false;
      } else {
        status = 'conflict';
        defaultInclude = calImport.conflictMode === 'update';
      }
    }

    const included = status === 'dup'
      ? false
      : (item.manualInclude !== undefined ? (item.manualInclude && Boolean(shiftId)) : defaultInclude);

    return { shiftId, status, included, existing };
  }

  function setCalImportRangePreset(preset) {
    calImport.activeRangePreset = preset;
    if (preset === 'all') {
      calImport.fromDate = calImport.minDate;
      calImport.toDate = calImport.maxDate;
    } else if (preset === 'month') {
      const s = new Date(ui.viewYear, ui.viewMonth, 1);
      const e = new Date(ui.viewYear, ui.viewMonth + 1, 0);
      calImport.fromDate = toKey(s);
      calImport.toDate = toKey(e);
    } else if (preset === 'next30') {
      const s = new Date(today);
      const e = new Date(today);
      e.setDate(e.getDate() + 30);
      calImport.fromDate = toKey(s);
      calImport.toDate = toKey(e);
    } else if (preset === 'year') {
      calImport.fromDate = `${ui.viewYear}-01-01`;
      calImport.toDate = `${ui.viewYear}-12-31`;
    }
    document.getElementById('cal-imp-from').value = calImport.fromDate;
    document.getElementById('cal-imp-to').value = calImport.toDate;
    renderCalImportPreview();
  }

  function renderCalImportPreview() {
    document.querySelectorAll('[data-imp-range]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.impRange === calImport.activeRangePreset);
    });

    const from = calImport.fromDate;
    const to = calImport.toDate;
    const filtered = calImport.items.filter(it => (!from || it.dateKey >= from) && (!to || it.dateKey <= to));

    let cntReady = 0, cntDup = 0, cntUnk = 0;
    const evaluated = filtered.map(item => {
      const ev = evaluateImportRow(item);
      if (ev.included) cntReady++;
      else if (ev.status === 'unknown') cntUnk++;
      else cntDup++;
      return { item, ...ev };
    });

    document.getElementById('cal-imp-cnt-ready').textContent = cntReady;
    document.getElementById('cal-imp-cnt-dup').textContent = cntDup;
    document.getElementById('cal-imp-cnt-unk').textContent = cntUnk;

    const confirmBtn = document.getElementById('btn-cal-imp-confirm');
    const dayWord = cntReady === 1 ? 'dan' : 'dana';
    confirmBtn.textContent = cntReady > 0 ? `Uvezi ${cntReady} ${dayWord} u raspored` : 'Nema izabranih dana za uvoz';
    confirmBtn.disabled = cntReady === 0;
    confirmBtn.style.opacity = cntReady === 0 ? '0.5' : '1';

    const listEl = document.getElementById('cal-imp-preview-list');
    if (evaluated.length === 0) {
      listEl.innerHTML = '<div class="sm-empty" style="padding:12px">Nema događaja u izabranom periodu.</div>';
      return;
    }

    const shiftOptionsHtml = selectedId => {
      let opts = `<option value="" ${!selectedId ? 'selected' : ''}>Preskoči</option>`;
      opts += state.shifts.map(s =>
        `<option value="${escapeHtml(s.id)}" ${selectedId === s.id ? 'selected' : ''}>${escapeHtml(s.code)} · ${escapeHtml(s.name.split(' ')[0])}</option>`
      ).join('');
      return opts;
    };

    listEl.innerHTML = evaluated.slice(0, 120).map(row => {
      const dt = fromKey(row.item.dateKey);
      const dateLbl = `${dt.getDate()}. ${SR_MONTHS_SHORT[dt.getMonth()]} ${dt.getFullYear()}.`;
      let tagHtml = '<span class="sm-tag-mini new">Novo</span>';
      if (row.status === 'dup') tagHtml = '<span class="sm-tag-mini dup">Duplikat</span>';
      else if (row.status === 'conflict') {
        const exS = row.existing ? getShift(row.existing.shiftId) : null;
        tagHtml = `<span class="sm-tag-mini conflict">${calImport.conflictMode === 'update' ? 'Izmena' : 'Postoji'}${exS ? ` (${escapeHtml(exS.code)})` : ''}</span>`;
      } else if (row.status === 'unknown') {
        tagHtml = '<span class="sm-tag-mini unknown">Neprepoznato</span>';
      }

      return `
        <div class="sm-import-row ${row.status === 'dup' ? 'is-dup' : ''}">
          <div class="sm-import-row-left">
            <input type="checkbox" class="sm-import-check" data-imp-chk="${row.item.uid}"
              ${row.included ? 'checked' : ''} ${row.status === 'dup' || !row.shiftId ? 'disabled' : ''}
              aria-label="Uključi ${escapeHtml(dateLbl)}" />
            <div style="min-width:0">
              <div class="sm-import-title">${escapeHtml(row.item.title)}</div>
              <div class="sm-import-meta">
                <span>${dateLbl}</span>
                ${row.item.timeLabel ? `<span>· ${escapeHtml(row.item.timeLabel)}</span>` : ''}
                ${tagHtml}
              </div>
            </div>
          </div>
          <select class="sm-import-select" data-imp-sel="${row.item.uid}" aria-label="Smena za ${escapeHtml(dateLbl)}">
            ${shiftOptionsHtml(row.shiftId)}
          </select>
        </div>
      `;
    }).join('') + (evaluated.length > 120
      ? `<div class="sm-empty" style="padding:8px;font-size:12px">Prikazano prvih 120 od ukupno ${evaluated.length} događaja u periodu (svi izabrani će biti uvezeni).</div>`
      : '');

    listEl.querySelectorAll('[data-imp-chk]').forEach(chk => {
      chk.addEventListener('change', () => {
        const it = calImport.items.find(x => x.uid === chk.dataset.impChk);
        if (it) {
          it.manualInclude = chk.checked;
          renderCalImportPreview();
        }
      });
    });

    listEl.querySelectorAll('[data-imp-sel]').forEach(sel => {
      sel.addEventListener('change', () => {
        const it = calImport.items.find(x => x.uid === sel.dataset.impSel);
        if (it) {
          it.manualShiftId = sel.value || null;
          it.manualInclude = Boolean(sel.value);
          renderCalImportPreview();
        }
      });
    });
  }

  function confirmCalendarImport() {
    const from = calImport.fromDate;
    const to = calImport.toDate;
    const filtered = calImport.items.filter(it => (!from || it.dateKey >= from) && (!to || it.dateKey <= to));

    const toImport = [];
    let skippedCount = 0;

    for (const item of filtered) {
      const ev = evaluateImportRow(item);
      if (ev.included && ev.shiftId) {
        toImport.push({ item, shiftId: ev.shiftId });
      } else {
        skippedCount++;
      }
    }

    if (toImport.length === 0) {
      showSnackbar('Nema novih smena za uvoz u izabranom periodu');
      return;
    }

    pushUndo();
    createAutoBackup(`Pre uvoza iz kalendara (${calImport.fileName || 'fajl'})`);

    for (const { item, shiftId } of toImport) {
      const noteText = item.note || (item.title && normalizeTextSr(item.title) !== normalizeTextSr(getShift(shiftId)?.name || '') ? item.title : '');
      state.entries[item.dateKey] = {
        shiftId,
        overtime: item.overtime || 0,
        note: noteText.slice(0, 90)
      };
    }

    saveState();
    const firstDt = fromKey(toImport[0].item.dateKey);
    ui.viewYear = firstDt.getFullYear();
    ui.viewMonth = firstDt.getMonth();
    closeSheets();
    renderAll();

    const importedWord = toImport.length === 1 ? 'dan' : 'dana';
    showSnackbar(
      `Uvezeno ${toImport.length} ${importedWord} lokalno${skippedCount > 0 ? ` (preskočeno ${skippedCount})` : ''}`,
      true
    );
  }

  // =========================================================================
  // Google Calendar OAuth 2.0 Integration (Client-Side GIS, Read-Only)
  // Zero backend, zero Firebase, zero paid APIs; access token in RAM ONLY.
  // =========================================================================
  const GCAL_SCOPES = [
    'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
    'https://www.googleapis.com/auth/calendar.events.readonly'
  ];
  const GCAL_API_BASE = 'https://www.googleapis.com/calendar/v3';
  const GCAL_EXPIRY_BUFFER_S = 300;
  const GCAL_AUTH_TIMEOUT_MS = 60000;

  // In-memory token store only (NEVER persisted to localStorage/sessionStorage/IndexedDB)
  const gcalAuth = {
    tokenClient: null,
    initializedClientId: '',
    accessToken: null,
    tokenExpiryTime: 0,
    inFlight: null,
    pendingResolve: null,
    pendingReject: null
  };

  const gcalSync = {
    calendars: [],
    selectedCalendarId: '',
    year: 2027,
    items: [], // { uid, dateKey, title, timeLabel, startTime, note, overtime, isRecurring, autoShiftId, manualShiftId, manualInclude }
    recurringCount: 0,
    conflictMode: 'skip'
  };

  const DEFAULT_GOOGLE_CLIENT_ID = '287270666742-vk69qr1hs6tfgkvnee2u2vf20qs815kh.apps.googleusercontent.com';

  function getStoredGoogleClientId() {
    const saved = (state.settings && typeof state.settings.googleClientId === 'string')
      ? state.settings.googleClientId.trim()
      : '';
    return saved || DEFAULT_GOOGLE_CLIENT_ID;
  }

  function isValidGoogleClientId(id) {
    return /^[0-9a-zA-Z._-]+\.apps\.googleusercontent\.com$/.test(String(id || '').trim());
  }

  function saveGoogleClientId(rawId) {
    const cleaned = String(rawId || '').trim();
    if (cleaned && !isValidGoogleClientId(cleaned)) {
      showGcalError('Neispravan format Client ID-ja. Treba da se završava sa „.apps.googleusercontent.com“.');
      showSnackbar('Proveri format Google OAuth Client ID-ja');
      return false;
    }
    state.settings.googleClientId = cleaned;
    saveState();
    // Reset GIS client if Client ID changed
    if (gcalAuth.initializedClientId && gcalAuth.initializedClientId !== cleaned) {
      clearGcalAccessToken();
      gcalAuth.tokenClient = null;
      gcalAuth.initializedClientId = '';
    }
    syncGoogleClientIdInputs();
    updateGcalStatusUI();
    hideGcalError();
    showSnackbar(cleaned ? 'Google OAuth Client ID je sačuvan lokalno' : 'Google OAuth Client ID je uklonjen');
    return true;
  }

  function syncGoogleClientIdInputs() {
    const id = getStoredGoogleClientId();
    const sIn = document.getElementById('set-gcal-client-id');
    const mIn = document.getElementById('gcal-client-id-input');
    if (sIn && document.activeElement !== sIn) sIn.value = id;
    if (mIn && document.activeElement !== mIn) mIn.value = id;
  }

  function hasValidGcalToken() {
    return Boolean(gcalAuth.accessToken && gcalAuth.tokenExpiryTime && Date.now() < gcalAuth.tokenExpiryTime);
  }

  function clearGcalAccessToken() {
    gcalAuth.accessToken = null;
    gcalAuth.tokenExpiryTime = 0;
    const rej = gcalAuth.pendingReject;
    gcalAuth.pendingResolve = null;
    gcalAuth.pendingReject = null;
    gcalAuth.inFlight = null;
    if (rej) rej(new Error('Google sesija je poništena.'));
  }

  function revokeGcalAccessToken() {
    const tok = gcalAuth.accessToken;
    clearGcalAccessToken();
    if (tok && window.google && window.google.accounts && window.google.accounts.oauth2) {
      try { window.google.accounts.oauth2.revoke(tok, () => {}); } catch {}
    }
    gcalSync.calendars = [];
    gcalSync.items = [];
    document.getElementById('gcal-connected-area').style.display = 'none';
    document.getElementById('gcal-preview-area').style.display = 'none';
    document.getElementById('gcal-connect-box').style.display = 'block';
    hideGcalProgress();
    hideGcalError();
    updateGcalStatusUI();
    showSnackbar('Veza sa Google nalogom je prekinuta');
  }

  function initGcalTokenClient(clientId) {
    if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
      throw new Error('Google Identity biblioteka nije učitana. Proveri internet vezu i osveži stranicu.');
    }
    if (!isValidGoogleClientId(clientId)) {
      throw new Error('Unesi ispravan Google OAuth Web Client ID (...apps.googleusercontent.com) pre povezivanja.');
    }
    if (gcalAuth.tokenClient && gcalAuth.initializedClientId === clientId) return;

    gcalAuth.tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: GCAL_SCOPES.join(' '),
      callback: res => {
        const resolve = gcalAuth.pendingResolve;
        const reject = gcalAuth.pendingReject;
        gcalAuth.pendingResolve = null;
        gcalAuth.pendingReject = null;
        gcalAuth.inFlight = null;

        if (res && res.error) {
          const msg = res.error === 'access_denied'
            ? 'Pristup je odbijen. Proveri da li je tvoj Google nalog dodat u „Test users“ na OAuth Consent Screen-u.'
            : (res.error_description || res.error);
          if (reject) reject(new Error(msg));
          return;
        }
        if (!res || !res.access_token) {
          if (reject) reject(new Error('Google nije vratio pristupni token.'));
          return;
        }
        const exp = Number(res.expires_in) || 3599;
        gcalAuth.accessToken = res.access_token;
        gcalAuth.tokenExpiryTime = Date.now() + Math.max(60, exp - GCAL_EXPIRY_BUFFER_S) * 1000;
        if (resolve) resolve(res.access_token);
      },
      error_callback: err => {
        const reject = gcalAuth.pendingReject;
        gcalAuth.pendingResolve = null;
        gcalAuth.pendingReject = null;
        gcalAuth.inFlight = null;
        const type = err && err.type ? err.type : '';
        const msg = type === 'popup_closed'
          ? 'Prozor za Google prijavu je zatvoren pre završetka.'
          : (type === 'popup_failed_to_open'
            ? 'Pregledač je blokirao iskačući prozor za Google prijavu. Dozvoli pop-up i pokušaj ponovo.'
            : ((err && err.message) || 'Greška pri Google OAuth autorizaciji.'));
        if (reject) reject(new Error(msg));
      }
    });
    gcalAuth.initializedClientId = clientId;
  }

  function requestGcalAccessToken(promptMode = '') {
    if (hasValidGcalToken()) return Promise.resolve(gcalAuth.accessToken);
    if (navigator.onLine === false) {
      return Promise.reject(new Error('Nema internet veze. Poveži telefon na internet da bi preuzeo Google Kalendar.'));
    }

    const clientId = getStoredGoogleClientId();
    initGcalTokenClient(clientId);
    if (gcalAuth.inFlight) return gcalAuth.inFlight;

    gcalAuth.inFlight = new Promise((resolve, reject) => {
      const tid = setTimeout(() => {
        if (!gcalAuth.pendingReject) return;
        gcalAuth.pendingResolve = null;
        gcalAuth.pendingReject = null;
        gcalAuth.inFlight = null;
        reject(new Error('Isteklo je vreme za Google prijavu. Pokušaj ponovo.'));
      }, GCAL_AUTH_TIMEOUT_MS);

      gcalAuth.pendingResolve = tok => { clearTimeout(tid); resolve(tok); };
      gcalAuth.pendingReject = err => { clearTimeout(tid); reject(err); };

      try {
        gcalAuth.tokenClient.requestAccessToken(promptMode ? { prompt: promptMode } : {});
      } catch (err) {
        clearTimeout(tid);
        gcalAuth.pendingResolve = null;
        gcalAuth.pendingReject = null;
        gcalAuth.inFlight = null;
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
    return gcalAuth.inFlight;
  }

  async function fetchGcalApi(url) {
    const token = await requestGcalAccessToken();
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.status === 401) {
      clearGcalAccessToken();
      throw new Error('Google sesija je istekla (401). Dodirni „Poveži Google nalog“ za ponovnu autorizaciju.');
    }
    if (!res.ok) {
      let detail = res.statusText;
      try {
        const errJson = await res.json();
        if (errJson && errJson.error && errJson.error.message) detail = errJson.error.message;
      } catch {}
      throw new Error(`Google Calendar API greška (${res.status}): ${detail}`);
    }
    return res.json();
  }

  function scoreCalendarForShifts(cal) {
    const text = normalizeTextSr(`${cal.summaryOverride || ''} ${cal.summary || ''} ${cal.description || ''}`);
    let score = 0;
    if (state.settings.googleCalendarId && cal.id === state.settings.googleCalendarId) score += 100;
    if (/\b(smene|smena|raspored smena|raspored)\b/.test(text)) score += 60;
    if (/\b(posao|radno vreme|rad|shift|shifts|work|dezurstvo|brigada)\b/.test(text)) score += 35;
    if (cal.primary) score += 10;
    // Penalize holiday / birthday calendars
    if (/\b(praznici|holidays|rodjendani|birthdays|contacts)\b/.test(text) || String(cal.id || '').includes('#holiday@')) {
      score -= 80;
    }
    return score;
  }

  async function fetchAllGoogleCalendars() {
    const all = [];
    let pageToken = '';
    do {
      const qs = new URLSearchParams({ maxResults: '250', showDeleted: 'false', showHidden: 'false' });
      if (pageToken) qs.set('pageToken', pageToken);
      const data = await fetchGcalApi(`${GCAL_API_BASE}/users/me/calendarList?${qs.toString()}`);
      if (Array.isArray(data.items)) all.push(...data.items);
      pageToken = data.nextPageToken || '';
    } while (pageToken);
    return all;
  }

  // Fetches ALL events for a full year (Jan 1 - Dec 31) with singleEvents=true so Google expands RRULE & exceptions!
  async function fetchGoogleCalendarEventsForYear(calendarId, year) {
    const yr = Number(year) || 2027;
    const minKey = `${yr}-01-01`;
    const maxKey = `${yr}-12-31`;

    // Use generous UTC padding around Jan 1 and Dec 31 so Europe/Belgrade (CET/CEST) midnight events are never missed
    const timeMin = `${yr - 1}-12-31T21:00:00Z`;
    const timeMax = `${yr + 1}-01-01T03:00:00Z`;

    const rawEvents = [];
    let pageToken = '';
    do {
      const qs = new URLSearchParams({
        singleEvents: 'true',
        orderBy: 'startTime',
        timeMin,
        timeMax,
        maxResults: '2500',
        showDeleted: 'false'
      });
      if (pageToken) qs.set('pageToken', pageToken);
      const url = `${GCAL_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events?${qs.toString()}`;
      const data = await fetchGcalApi(url);
      if (Array.isArray(data.items)) rawEvents.push(...data.items);
      pageToken = data.nextPageToken || '';
    } while (pageToken);

    const parsedItems = [];
    let seq = 0;

    for (const ev of rawEvents) {
      if (!ev || ev.status === 'cancelled' || !ev.start) continue;
      const title = String(ev.summary || 'Događaj bez naziva').trim();
      const desc = String(ev.description || '').trim();
      const overtime = extractOvertimeFromText(desc);
      const cleanNote = desc.replace(/Prekovremeno:\s*\+?\d+h\s*\|?\s*/i, '').trim();
      const isRecurring = Boolean(ev.recurringEventId);

      // All-day event (start.date / end.date — end.date is exclusive per Google Calendar API)
      if (ev.start.date) {
        const startKey = ev.start.date.slice(0, 10);
        const endKey = ev.end && ev.end.date ? ev.end.date.slice(0, 10) : startKey;
        const sDate = fromKey(startKey);
        const eDate = fromKey(endKey);
        const diffDays = Math.round((eDate - sDate) / 86400000);
        const span = Math.max(1, Math.min(60, diffDays));
        const detectedShift = detectShiftFromEvent(title, cleanNote, '');

        for (let i = 0; i < span; i++) {
          const d = new Date(sDate);
          d.setDate(sDate.getDate() + i);
          const dk = toKey(d);
          if (dk < minKey || dk > maxKey) continue;
          parsedItems.push({
            uid: `gcal-${seq++}`,
            gcalEventId: ev.id || '',
            dateKey: dk,
            title,
            timeLabel: '',
            startTime: '',
            note: cleanNote,
            overtime,
            isRecurring,
            autoShiftId: detectedShift,
            manualShiftId: undefined,
            manualInclude: undefined
          });
        }
      } else if (ev.start.dateTime) {
        // Timed event (handles overnight shifts like 22:00-06:00 as a single shift on start date!)
        const sDt = new Date(ev.start.dateTime);
        if (Number.isNaN(sDt.getTime())) continue;
        const dk = toKey(sDt);
        if (dk < minKey || dk > maxKey) continue;

        const startTime = `${String(sDt.getHours()).padStart(2, '0')}:${String(sDt.getMinutes()).padStart(2, '0')}`;
        let timeLabel = startTime;
        if (ev.end && ev.end.dateTime) {
          const eDt = new Date(ev.end.dateTime);
          if (!Number.isNaN(eDt.getTime())) {
            const endTime = `${String(eDt.getHours()).padStart(2, '0')}:${String(eDt.getMinutes()).padStart(2, '0')}`;
            timeLabel = `${startTime}–${endTime}`;
          }
        }

        const detectedShift = detectShiftFromEvent(title, cleanNote, startTime);
        parsedItems.push({
          uid: `gcal-${seq++}`,
          gcalEventId: ev.id || '',
          dateKey: dk,
          title,
          timeLabel,
          startTime,
          note: cleanNote,
          overtime,
          isRecurring,
          autoShiftId: detectedShift,
          manualShiftId: undefined,
          manualInclude: undefined
        });
      }
    }

    const { unique } = deduplicateParsedItems(parsedItems);
    return unique;
  }

  function showGcalError(msg) {
    const el = document.getElementById('gcal-error-alert');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
  }

  function hideGcalError() {
    const el = document.getElementById('gcal-error-alert');
    if (el) el.classList.remove('visible');
  }

  function showGcalProgress(msg) {
    const el = document.getElementById('gcal-progress');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
  }

  function hideGcalProgress() {
    const el = document.getElementById('gcal-progress');
    if (el) el.classList.remove('visible');
  }

  function updateGcalStatusUI() {
    syncGoogleClientIdInputs();
    const clientId = getStoredGoogleClientId();
    const hasId = isValidGoogleClientId(clientId);
    const connected = hasValidGcalToken();

    const quickSub = document.getElementById('quick-gcal-sub');
    const setSub = document.getElementById('settings-gcal-sub');
    const setBadge = document.getElementById('settings-gcal-badge');
    const lastSyncLbl = document.getElementById('gcal-last-sync-lbl');

    const lastStr = state.settings.lastGcalSyncAt
      ? `Poslednje osvežavanje: ${formatBackupTimestamp(state.settings.lastGcalSyncAt)}`
      : '';
    const calName = state.settings.googleCalendarName;

    if (quickSub) {
      if (lastStr && calName) quickSub.textContent = `${calName} · ${lastStr}`;
      else if (hasId) quickSub.textContent = 'Spremno za povezivanje i osvežavanje 2027.';
      else quickSub.textContent = 'Unesi OAuth Client ID i preuzmi raspored za 2027.';
    }

    if (setBadge) {
      if (connected) {
        setBadge.textContent = 'Povezano';
        setBadge.style.background = 'rgba(52, 211, 153, 0.16)';
        setBadge.style.color = '#6EE7B7';
      } else if (hasId) {
        setBadge.textContent = 'Client ID sačuvan';
        setBadge.style.background = 'rgba(45, 212, 191, 0.16)';
        setBadge.style.color = '#5EEAD4';
      } else {
        setBadge.textContent = 'Nije podešeno';
        setBadge.style.background = 'rgba(148, 163, 184, 0.16)';
        setBadge.style.color = '#CBD5E1';
      }
    }

    if (setSub) {
      setSub.textContent = lastStr || (hasId
        ? 'OAuth Client ID je podešen · Samo čitanje (read-only)'
        : 'Direktno čitanje smena za 2027. bez servera i bez plaćanja');
    }

    if (lastSyncLbl) {
      lastSyncLbl.textContent = lastStr
        ? `Samo čitanje · ${lastStr}`
        : 'Samo čitanje (read-only) · token u radnoj memoriji';
    }
  }

  function openGcalSheet() {
    hideGcalError();
    hideGcalProgress();
    syncGoogleClientIdInputs();
    updateGcalStatusUI();
    document.getElementById('gcal-year-select').value = String(gcalSync.year || 2027);
    if (hasValidGcalToken() && gcalSync.calendars.length > 0) {
      document.getElementById('gcal-connect-box').style.display = 'none';
      document.getElementById('gcal-connected-area').style.display = 'block';
    } else {
      document.getElementById('gcal-connect-box').style.display = 'block';
      document.getElementById('gcal-connected-area').style.display = 'none';
    }
    document.getElementById('gcal-sheet-backdrop').classList.add('open');
  }

  async function connectAndLoadGoogleCalendar(forceNewAuth = false) {
    hideGcalError();

    // Auto-save Client ID if user typed it right into the field without clicking "Sačuvaj"
    const inputVal = document.getElementById('gcal-client-id-input').value.trim();
    if (inputVal && inputVal !== getStoredGoogleClientId()) {
      if (!saveGoogleClientId(inputVal)) return;
    }

    const clientId = getStoredGoogleClientId();
    if (!isValidGoogleClientId(clientId)) {
      showGcalError('Prvo unesi i sačuvaj svoj Google OAuth Web Client ID (...apps.googleusercontent.com).');
      return;
    }

    const connectBtn = document.getElementById('btn-gcal-connect');
    const refreshBtn = document.getElementById('btn-gcal-refresh');
    if (connectBtn) connectBtn.disabled = true;
    if (refreshBtn) refreshBtn.disabled = true;

    try {
      showGcalProgress('Povezivanje sa Google nalogom (OAuth 2.0, samo čitanje)...');
      await requestGcalAccessToken(forceNewAuth ? 'consent' : '');

      showGcalProgress('Pretraga kalendara sa rasporedom smena...');
      const calendars = await fetchAllGoogleCalendars();
      if (calendars.length === 0) {
        throw new Error('Na Google nalogu nije pronađen nijedan dostupan kalendar.');
      }

      // Rank calendars automatically to find the shift schedule calendar
      const ranked = calendars
        .map(c => ({ cal: c, score: scoreCalendarForShifts(c) }))
        .sort((a, b) => b.score - a.score);

      gcalSync.calendars = ranked.map(r => r.cal);
      const best = ranked[0];
      gcalSync.selectedCalendarId = best.cal.id;

      const sel = document.getElementById('gcal-calendar-select');
      sel.innerHTML = gcalSync.calendars.map(c => {
        const label = `${c.summaryOverride || c.summary || c.id}${c.primary ? ' (Glavni)' : ''}`;
        return `<option value="${escapeHtml(c.id)}" ${c.id === gcalSync.selectedCalendarId ? 'selected' : ''}>${escapeHtml(label)}</option>`;
      }).join('');

      const bestName = best.cal.summaryOverride || best.cal.summary || best.cal.id;
      const hintEl = document.getElementById('gcal-calendar-hint');
      if (best.score >= 35) {
        hintEl.textContent = `Automatski pronađen kalendar smena: „${bestName}“`;
      } else {
        hintEl.textContent = `Izabran kalendar „${bestName}“ (možeš izabrati drugi iz liste iznad)`;
      }

      document.getElementById('gcal-connect-box').style.display = 'none';
      document.getElementById('gcal-connected-area').style.display = 'block';
      updateGcalStatusUI();

      await fetchAndRenderSelectedGoogleCalendar();
    } catch (err) {
      hideGcalProgress();
      showGcalError(err && err.message ? err.message : 'Greška pri povezivanju sa Google Kalendarom.');
      if (!hasValidGcalToken()) {
        document.getElementById('gcal-connect-box').style.display = 'block';
        document.getElementById('gcal-connected-area').style.display = 'none';
      }
      updateGcalStatusUI();
    } finally {
      if (connectBtn) connectBtn.disabled = false;
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  async function fetchAndRenderSelectedGoogleCalendar() {
    hideGcalError();
    const calId = document.getElementById('gcal-calendar-select').value || gcalSync.selectedCalendarId;
    const year = Number(document.getElementById('gcal-year-select').value) || 2027;
    gcalSync.selectedCalendarId = calId;
    gcalSync.year = year;

    const calObj = gcalSync.calendars.find(c => c.id === calId);
    const calName = calObj ? (calObj.summaryOverride || calObj.summary || calObj.id) : calId;

    const refreshBtn = document.getElementById('btn-gcal-refresh');
    if (refreshBtn) refreshBtn.disabled = true;

    try {
      showGcalProgress(`Preuzimam sve događaje za ${year}. (uključujući RRULE ponavljanja i izuzetke)...`);
      const items = await fetchGoogleCalendarEventsForYear(calId, year);
      gcalSync.items = items;
      gcalSync.recurringCount = items.filter(it => it.isRecurring).length;

      state.settings.googleCalendarId = calId;
      state.settings.googleCalendarName = calName;
      saveState();

      hideGcalProgress();
      document.getElementById('gcal-preview-area').style.display = 'block';
      renderGcalPreview();
      updateGcalStatusUI();
    } catch (err) {
      hideGcalProgress();
      showGcalError(err && err.message ? err.message : 'Greška pri preuzimanju događaja iz Google Kalendara.');
      if (!hasValidGcalToken()) {
        document.getElementById('gcal-connect-box').style.display = 'block';
        document.getElementById('gcal-connected-area').style.display = 'none';
      }
      updateGcalStatusUI();
    } finally {
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  function evaluateGcalRow(item) {
    const shiftId = item.manualShiftId !== undefined ? item.manualShiftId : item.autoShiftId;
    const existing = state.entries[item.dateKey];
    let status = 'new';
    let defaultInclude = true;

    if (!shiftId) {
      status = 'unknown';
      defaultInclude = false;
    } else if (existing && existing.shiftId) {
      if (existing.shiftId === shiftId) {
        status = 'dup';
        defaultInclude = false;
      } else {
        status = 'conflict';
        defaultInclude = gcalSync.conflictMode === 'update';
      }
    }

    const included = status === 'dup'
      ? false
      : (item.manualInclude !== undefined ? (item.manualInclude && Boolean(shiftId)) : defaultInclude);

    return { shiftId, status, included, existing };
  }

  function renderGcalPreview() {
    let cntReady = 0, cntDup = 0, cntUnk = 0;
    const evaluated = gcalSync.items.map(item => {
      const ev = evaluateGcalRow(item);
      if (ev.included) cntReady++;
      else if (ev.status === 'unknown') cntUnk++;
      else cntDup++;
      return { item, ...ev };
    });

    document.getElementById('gcal-cnt-ready').textContent = cntReady;
    document.getElementById('gcal-cnt-dup').textContent = cntDup;
    document.getElementById('gcal-cnt-unk').textContent = cntUnk;

    const rruleEl = document.getElementById('gcal-rrule-summary');
    rruleEl.textContent = gcalSync.recurringCount > 0
      ? `RRULE: ${gcalSync.recurringCount} ponavljajućih`
      : `Ukupno: ${gcalSync.items.length}`;

    const confirmBtn = document.getElementById('btn-gcal-confirm');
    const word = cntReady === 1 ? 'smenu' : 'smena';
    confirmBtn.textContent = cntReady > 0
      ? `Uvezi ${cntReady} ${word} za ${gcalSync.year}.`
      : `Nema novih smena za uvoz (${gcalSync.year}.)`;
    confirmBtn.disabled = cntReady === 0;
    confirmBtn.style.opacity = cntReady === 0 ? '0.5' : '1';

    const listEl = document.getElementById('gcal-preview-list');
    if (evaluated.length === 0) {
      listEl.innerHTML = `<div class="sm-empty" style="padding:12px">Nema pronađenih događaja za ${gcalSync.year}. godinu u ovom kalendaru.</div>`;
      return;
    }

    const shiftOpts = selectedId => {
      let opts = `<option value="" ${!selectedId ? 'selected' : ''}>Preskoči</option>`;
      opts += state.shifts.map(s =>
        `<option value="${escapeHtml(s.id)}" ${selectedId === s.id ? 'selected' : ''}>${escapeHtml(s.code)} · ${escapeHtml(s.name.split(' ')[0])}</option>`
      ).join('');
      return opts;
    };

    listEl.innerHTML = evaluated.slice(0, 150).map(row => {
      const dt = fromKey(row.item.dateKey);
      const dateLbl = `${dt.getDate()}. ${SR_MONTHS_SHORT[dt.getMonth()]} ${dt.getFullYear()}.`;
      let tagHtml = '<span class="sm-tag-mini new">Novo</span>';
      if (row.status === 'dup') tagHtml = '<span class="sm-tag-mini dup">Duplikat</span>';
      else if (row.status === 'conflict') {
        const exS = row.existing ? getShift(row.existing.shiftId) : null;
        tagHtml = `<span class="sm-tag-mini conflict">${gcalSync.conflictMode === 'update' ? 'Izmena' : 'Postoji'}${exS ? ` (${escapeHtml(exS.code)})` : ''}</span>`;
      } else if (row.status === 'unknown') {
        tagHtml = '<span class="sm-tag-mini unknown">Neprepoznato</span>';
      }

      return `
        <div class="sm-import-row ${row.status === 'dup' ? 'is-dup' : ''}">
          <div class="sm-import-row-left">
            <input type="checkbox" class="sm-import-check" data-gcal-chk="${row.item.uid}"
              ${row.included ? 'checked' : ''} ${row.status === 'dup' || !row.shiftId ? 'disabled' : ''}
              aria-label="Uključi ${escapeHtml(dateLbl)}" />
            <div style="min-width:0">
              <div class="sm-import-title">${escapeHtml(row.item.title)}</div>
              <div class="sm-import-meta">
                <span>${dateLbl}</span>
                ${row.item.timeLabel ? `<span>· ${escapeHtml(row.item.timeLabel)}</span>` : ''}
                ${tagHtml}
                ${row.item.isRecurring ? '<span class="sm-tag-mini rrule">RRULE</span>' : ''}
              </div>
            </div>
          </div>
          <select class="sm-import-select" data-gcal-sel="${row.item.uid}" aria-label="Smena za ${escapeHtml(dateLbl)}">
            ${shiftOpts(row.shiftId)}
          </select>
        </div>
      `;
    }).join('') + (evaluated.length > 150
      ? `<div class="sm-empty" style="padding:8px;font-size:12px">Prikazano prvih 150 od ukupno ${evaluated.length} događaja za ${gcalSync.year}. (svi izabrani će biti uvezeni).</div>`
      : '');

    listEl.querySelectorAll('[data-gcal-chk]').forEach(chk => {
      chk.addEventListener('change', () => {
        const it = gcalSync.items.find(x => x.uid === chk.dataset.gcalChk);
        if (it) {
          it.manualInclude = chk.checked;
          renderGcalPreview();
        }
      });
    });

    listEl.querySelectorAll('[data-gcal-sel]').forEach(sel => {
      sel.addEventListener('change', () => {
        const it = gcalSync.items.find(x => x.uid === sel.dataset.gcalSel);
        if (it) {
          it.manualShiftId = sel.value || null;
          it.manualInclude = Boolean(sel.value);
          renderGcalPreview();
        }
      });
    });
  }

  function confirmGcalImport() {
    const toImport = [];
    let skippedCount = 0;

    for (const item of gcalSync.items) {
      const ev = evaluateGcalRow(item);
      if (ev.included && ev.shiftId) {
        toImport.push({ item, shiftId: ev.shiftId });
      } else {
        skippedCount++;
      }
    }

    if (toImport.length === 0) {
      showSnackbar('Nema novih smena za uvoz');
      return;
    }

    pushUndo();
    createAutoBackup(`Pre uvoza iz Google Kalendara (${gcalSync.year}.)`);

    for (const { item, shiftId } of toImport) {
      const shiftNameNorm = normalizeTextSr(getShift(shiftId)?.name || '');
      const noteText = item.note || (item.title && normalizeTextSr(item.title) !== shiftNameNorm ? item.title : '');
      state.entries[item.dateKey] = {
        shiftId,
        overtime: item.overtime || 0,
        note: noteText.slice(0, 90)
      };
    }

    state.settings.lastGcalSyncAt = new Date().toISOString();
    saveState();

    const firstDt = fromKey(toImport[0].item.dateKey);
    ui.viewYear = firstDt.getFullYear();
    ui.viewMonth = firstDt.getMonth();
    closeSheets();
    renderAll();
    updateGcalStatusUI();

    const word = toImport.length === 1 ? 'smena' : 'smena';
    showSnackbar(
      `Uvezeno ${toImport.length} ${word} za ${gcalSync.year}.${skippedCount > 0 ? ` (preskočeno ${skippedCount})` : ''}`,
      true
    );
  }

  function repairMisclassifiedFirstShifts() {
    const meta = loadBackupMeta();
    if (meta.v5FirstShiftRepaired) return;
    let fixed = 0;
    for (const entry of Object.values(state.entries || {})) {
      if (!entry || entry.shiftId !== 'druga' || !entry.note) continue;
      const n = normalizeTextSr(entry.note);
      if (/\b(1\.?\s*smena|prve\s+smene)\b/.test(n) && !/\b(2\.?\s*smena|druge\s+smene)\b/.test(n)) {
        entry.shiftId = 'prva';
        fixed++;
      }
    }
    meta.v5FirstShiftRepaired = true;
    saveBackupMeta(meta);
    if (fixed > 0) {
      saveState();
      setTimeout(() => showSnackbar(`Automatski ispravljeno ${fixed} prvih smena (I)`), 350);
    }
  }

  // Event Wiring
  function init() {
    // If localStorage was cleared by the browser, attempt seamless recovery from IndexedDB mirror; otherwise persist initial state
    if (!safeLoad()) {
      tryRecoverFromIndexedDB(recovered => {
        if (recovered) {
          try {
            state = normalizeImportedState(recovered);
            safeSave(state);
            repairMisclassifiedFirstShifts();
            renderAll();
            showSnackbar('Podaci su automatski obnovljeni iz lokalne kopije');
            return;
          } catch {}
        }
        safeSave(state);
      });
    }

    repairMisclassifiedFirstShifts();
    ensureDailyAutoBackup();
    registerPWA();
    updateGcalStatusUI();

    // Bottom Navigation
    document.querySelectorAll('.sm-nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Today banner tap -> edit today
    document.getElementById('today-banner').addEventListener('click', () => openDaySheet(todayKey));
    document.getElementById('today-banner').addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDaySheet(todayKey);
      }
    });

    // Install banner & settings install button
    const btnBannerInstall = document.getElementById('btn-banner-install');
    const btnBannerDismiss = document.getElementById('btn-banner-dismiss');
    const btnSettingsInstall = document.getElementById('btn-settings-install');
    if (btnBannerInstall) btnBannerInstall.addEventListener('click', triggerInstallPrompt);
    if (btnSettingsInstall) btnSettingsInstall.addEventListener('click', triggerInstallPrompt);
    if (btnBannerDismiss) {
      btnBannerDismiss.addEventListener('click', () => {
        const meta = loadBackupMeta();
        meta.installBannerDismissed = true;
        saveBackupMeta(meta);
        document.getElementById('pwa-install-banner').classList.remove('visible');
      });
    }

    // Month nav
    document.getElementById('btn-prev-month').addEventListener('click', () => shiftMonth(-1));
    document.getElementById('btn-next-month').addEventListener('click', () => shiftMonth(1));
    document.getElementById('btn-stats-prev').addEventListener('click', () => shiftMonth(-1));
    document.getElementById('btn-stats-next').addEventListener('click', () => shiftMonth(1));

    document.getElementById('btn-today').addEventListener('click', () => {
      ui.viewYear = today.getFullYear();
      ui.viewMonth = today.getMonth();
      ui.filterShiftId = null;
      renderAll();
      showSnackbar('Prikazan tekući mesec');
    });

    // Wide mode toggle on desktop preview
    const wideBtn = document.getElementById('btn-wide-toggle');
    const appShell = document.getElementById('sm-app');
    if (state.settings.wideMode) appShell.classList.add('wide-mode');
    wideBtn.addEventListener('click', () => {
      state.settings.wideMode = !state.settings.wideMode;
      appShell.classList.toggle('wide-mode', state.settings.wideMode);
      wideBtn.classList.toggle('active', state.settings.wideMode);
      saveState();
    });

    // Paint mode
    document.getElementById('btn-paint-toggle').addEventListener('click', () => {
      ui.paintMode = !ui.paintMode;
      renderPaintBar();
      if (ui.paintMode) {
        showSnackbar('Brzi unos uključen — dodiruj dane za upis');
      }
    });
    document.getElementById('btn-paint-done').addEventListener('click', () => {
      ui.paintMode = false;
      renderPaintBar();
    });

    // Quick actions
    document.getElementById('btn-open-rotation').addEventListener('click', openRotationSheet);
    document.getElementById('btn-quick-leave').addEventListener('click', () => switchTab('leave'));
    document.getElementById('btn-open-cal-import').addEventListener('click', openCalImportSheet);
    document.getElementById('btn-settings-cal-import').addEventListener('click', openCalImportSheet);

    // Google Calendar OAuth 2.0 events
    document.getElementById('btn-open-gcal-sync').addEventListener('click', openGcalSheet);
    document.getElementById('btn-settings-gcal-sync').addEventListener('click', () => {
      const val = document.getElementById('set-gcal-client-id').value.trim();
      if (val && val !== getStoredGoogleClientId()) saveGoogleClientId(val);
      openGcalSheet();
    });
    document.getElementById('btn-save-gcal-client-id').addEventListener('click', () => {
      saveGoogleClientId(document.getElementById('set-gcal-client-id').value);
    });
    document.getElementById('btn-gcal-save-id').addEventListener('click', () => {
      saveGoogleClientId(document.getElementById('gcal-client-id-input').value);
    });
    document.getElementById('btn-gcal-connect').addEventListener('click', () => connectAndLoadGoogleCalendar(false));
    document.getElementById('btn-gcal-disconnect').addEventListener('click', revokeGcalAccessToken);
    document.getElementById('btn-gcal-refresh').addEventListener('click', () => {
      if (hasValidGcalToken()) fetchAndRenderSelectedGoogleCalendar();
      else connectAndLoadGoogleCalendar(false);
    });
    document.getElementById('gcal-calendar-select').addEventListener('change', () => {
      if (hasValidGcalToken()) fetchAndRenderSelectedGoogleCalendar();
    });
    document.getElementById('gcal-year-select').addEventListener('change', () => {
      if (hasValidGcalToken()) fetchAndRenderSelectedGoogleCalendar();
    });
    document.getElementById('gcal-conflict-mode').addEventListener('change', e => {
      gcalSync.conflictMode = e.target.value;
      gcalSync.items.forEach(it => { it.manualInclude = undefined; });
      renderGcalPreview();
    });
    document.getElementById('btn-gcal-confirm').addEventListener('click', confirmGcalImport);

    // Calendar Import (.ICS / .CSV) Sheet events
    const calFileIn = document.getElementById('cal-import-file-input');
    document.getElementById('btn-pick-cal-file').addEventListener('click', () => {
      calFileIn.value = '';
      calFileIn.click();
    });
    calFileIn.addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) handleCalendarFileSelected(f);
    });
    document.querySelectorAll('[data-imp-range]').forEach(btn => {
      btn.addEventListener('click', () => setCalImportRangePreset(btn.dataset.impRange));
    });
    document.getElementById('cal-imp-from').addEventListener('change', e => {
      calImport.fromDate = e.target.value;
      calImport.activeRangePreset = 'custom';
      renderCalImportPreview();
    });
    document.getElementById('cal-imp-to').addEventListener('change', e => {
      calImport.toDate = e.target.value;
      calImport.activeRangePreset = 'custom';
      renderCalImportPreview();
    });
    document.getElementById('cal-imp-conflict-mode').addEventListener('change', e => {
      calImport.conflictMode = e.target.value;
      // Reset manual includes on conflict mode switch so policy applies cleanly
      calImport.items.forEach(it => { it.manualInclude = undefined; });
      renderCalImportPreview();
    });
    document.getElementById('btn-cal-imp-confirm').addEventListener('click', confirmCalendarImport);

    // Touch swipe on calendar for Android feel
    let touchStartX = 0;
    let touchStartY = 0;
    const calCard = document.getElementById('cal-card');
    calCard.addEventListener('touchstart', e => {
      touchStartX = e.changedTouches[0].clientX;
      touchStartY = e.changedTouches[0].clientY;
    }, { passive: true });

    calCard.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        shiftMonth(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    // Day Sheet actions
    document.getElementById('sheet-ot-minus').addEventListener('click', () => {
      ui.draftOvertime = Math.max(0, ui.draftOvertime - 1);
      document.getElementById('sheet-ot-val').textContent = `+${ui.draftOvertime} h`;
    });
    document.getElementById('sheet-ot-plus').addEventListener('click', () => {
      ui.draftOvertime = Math.min(12, ui.draftOvertime + 1);
      document.getElementById('sheet-ot-val').textContent = `+${ui.draftOvertime} h`;
    });
    document.getElementById('btn-day-save').addEventListener('click', saveDaySheet);
    document.getElementById('btn-day-clear').addEventListener('click', clearDaySheet);

    // Rotation Sheet actions
    document.getElementById('btn-rot-clear').addEventListener('click', () => {
      ui.rotationSeq = [];
      renderRotationSequence();
    });
    document.getElementById('btn-rot-apply').addEventListener('click', () => {
      createAutoBackup('Pre primene šablona smena');
      applyRotation();
    });

    // Backdrop & close buttons
    document.querySelectorAll('.sm-sheet-backdrop').forEach(bd => {
      bd.addEventListener('click', e => {
        if (e.target === bd) closeSheets();
      });
    });
    document.querySelectorAll('[data-close-sheet]').forEach(btn => {
      btn.addEventListener('click', closeSheets);
    });

    // Leave tab controls
    ['leave-from', 'leave-to', 'leave-skip-weekends', 'leave-skip-holidays'].forEach(id => {
      document.getElementById(id).addEventListener('change', updateLeaveRangePreview);
    });
    document.getElementById('btn-leave-submit').addEventListener('click', () => {
      createAutoBackup('Pre upisa godišnjeg odmora');
      submitLeaveRange();
    });
    document.getElementById('earned-minus').addEventListener('click', () => {
      state.leaveConfig.earnedFreeDays = Math.max(0, state.leaveConfig.earnedFreeDays - 1);
      saveState();
      renderLeaveTab();
    });
    document.getElementById('earned-plus').addEventListener('click', () => {
      state.leaveConfig.earnedFreeDays = Math.min(60, state.leaveConfig.earnedFreeDays + 1);
      saveState();
      renderLeaveTab();
    });

    // Quick jump from Pregled tab to Kalkulator plate
    document.getElementById('btn-stats-open-salary').addEventListener('click', () => {
      switchTab('salary');
    });

    // Salary Calculator tab controls
    document.getElementById('btn-sal-prev').addEventListener('click', () => shiftMonth(-1));
    document.getElementById('btn-sal-next').addEventListener('click', () => shiftMonth(1));

    document.querySelectorAll('[data-sal-basis]').forEach(btn => {
      btn.addEventListener('click', () => {
        ensureSalaryState();
        state.salaryConfig.basis = btn.dataset.salBasis === 'monthly' ? 'monthly' : 'hourly';
        saveState();
        renderSalaryTab();
      });
    });

    document.querySelectorAll('[data-sal-gn]').forEach(btn => {
      btn.addEventListener('click', () => {
        ensureSalaryState();
        state.salaryConfig.grossNet = btn.dataset.salGn === 'gross' ? 'gross' : 'net';
        saveState();
        renderSalaryTab();
      });
    });

    document.getElementById('sal-currency').addEventListener('change', e => {
      ensureSalaryState();
      state.salaryConfig.currency = e.target.value === 'EUR' ? 'EUR' : 'RSD';
      saveState();
      renderSalaryTab();
    });

    document.getElementById('sal-meal-mode').addEventListener('change', e => {
      ensureSalaryState();
      state.salaryConfig.mealMode = e.target.value === 'daily' ? 'daily' : 'monthly';
      saveState();
      renderSalaryTab();
    });

    const salaryNumBindings = [
      ['sal-hourly-rate', 'hourlyRate'],
      ['sal-base-monthly', 'baseMonthly'],
      ['sal-month-fund', 'monthlyFundHours'],
      ['sal-tax-pct', 'taxPct'],
      ['sal-night-pct', 'nightPct'],
      ['sal-ot-pct', 'overtimePct'],
      ['sal-hol-pct', 'holidayPct'],
      ['sal-meal-amount', 'mealAmount'],
      ['sal-transport', 'transportAmount']
    ];
    salaryNumBindings.forEach(([elId, key]) => {
      document.getElementById(elId).addEventListener('input', e => {
        ensureSalaryState();
        state.salaryConfig[key] = parseOptionalNumber(e.target.value);
        saveState();
        renderSalaryTab();
      });
    });

    document.getElementById('sal-month-bonus').addEventListener('input', e => {
      const val = parseOptionalNumber(e.target.value);
      setSalaryMonthData(ui.viewYear, ui.viewMonth, d => ({ ...d, bonus: val }));
      renderSalaryTab();
    });

    const addCustomSalaryExtra = () => {
      const nameEl = document.getElementById('sal-add-name');
      const amtEl = document.getElementById('sal-add-amount');
      const amount = parseOptionalNumber(amtEl.value);
      if (!amount || amount <= 0) {
        showSnackbar('Unesi iznos dodatka veći od 0');
        amtEl.focus();
        return;
      }
      const name = nameEl.value.trim().slice(0, 40) || 'Dodatak';
      setSalaryMonthData(ui.viewYear, ui.viewMonth, d => ({
        ...d,
        extras: [...d.extras, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, amount }]
      }));
      nameEl.value = '';
      amtEl.value = '';
      renderSalaryTab();
      showSnackbar(`Dodato: ${name}`);
    };
    document.getElementById('btn-sal-add-extra').addEventListener('click', addCustomSalaryExtra);
    document.getElementById('sal-add-amount').addEventListener('keydown', e => {
      if (e.key === 'Enter') addCustomSalaryExtra();
    });

    const addCustomSalaryDed = () => {
      const nameEl = document.getElementById('sal-ded-name');
      const amtEl = document.getElementById('sal-ded-amount');
      const amount = parseOptionalNumber(amtEl.value);
      if (!amount || amount <= 0) {
        showSnackbar('Unesi iznos odbitka veći od 0');
        amtEl.focus();
        return;
      }
      const name = nameEl.value.trim().slice(0, 40) || 'Odbitak';
      setSalaryMonthData(ui.viewYear, ui.viewMonth, d => ({
        ...d,
        deductions: [...d.deductions, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, amount }]
      }));
      nameEl.value = '';
      amtEl.value = '';
      renderSalaryTab();
      showSnackbar(`Dodat odbitak: ${name}`);
    };
    document.getElementById('btn-sal-add-ded').addEventListener('click', addCustomSalaryDed);
    document.getElementById('sal-ded-amount').addEventListener('keydown', e => {
      if (e.key === 'Enter') addCustomSalaryDed();
    });

    document.getElementById('btn-sal-export-csv').addEventListener('click', exportSalaryCSV);
    document.getElementById('btn-sal-export-pdf').addEventListener('click', exportSalaryPDF);

    // Settings controls
    document.getElementById('set-annual-minus').addEventListener('click', () => {
      state.leaveConfig.annualDays = Math.max(10, state.leaveConfig.annualDays - 1);
      saveState();
      renderSettingsTab();
    });
    document.getElementById('set-annual-plus').addEventListener('click', () => {
      state.leaveConfig.annualDays = Math.min(45, state.leaveConfig.annualDays + 1);
      saveState();
      renderSettingsTab();
    });
    document.getElementById('set-carried-minus').addEventListener('click', () => {
      state.leaveConfig.carriedOver = Math.max(0, state.leaveConfig.carriedOver - 1);
      saveState();
      renderSettingsTab();
    });
    document.getElementById('set-carried-plus').addEventListener('click', () => {
      state.leaveConfig.carriedOver = Math.min(25, state.leaveConfig.carriedOver + 1);
      saveState();
      renderSettingsTab();
    });
    document.getElementById('set-show-holidays').addEventListener('change', e => {
      state.settings.showHolidays = e.target.checked;
      saveState();
      renderAll();
    });

    document.getElementById('btn-export-ics').addEventListener('click', exportICS);
    document.getElementById('btn-export-json').addEventListener('click', exportJSON);

    const importInput = document.getElementById('import-json-input');
    document.getElementById('btn-import-json').addEventListener('click', () => {
      importInput.value = '';
      importInput.click();
    });
    importInput.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (file) importJSONFile(file);
    });

    document.getElementById('btn-snapshot-now').addEventListener('click', () => {
      createAutoBackup('Ručni lokalni snimak');
      renderBackupsList();
      showSnackbar('Sačuvan lokalni snimak podataka');
    });

    document.getElementById('btn-reset-demo').addEventListener('click', () => {
      pushUndo();
      createAutoBackup('Pre vraćanja demo podataka');
      state = buildDemoState();
      saveState();
      ui.viewYear = today.getFullYear();
      ui.viewMonth = today.getMonth();
      renderAll();
      showSnackbar('Vraćeni su početni demo podaci', true);
    });

    document.getElementById('btn-clear-all').addEventListener('click', () => {
      pushUndo();
      createAutoBackup('Pre brisanja rasporeda');
      state.entries = {};
      saveState();
      renderAll();
      showSnackbar('Svi unosi iz kalendara su obrisani', true);
    });

    // Undo button
    document.getElementById('sm-snack-undo').addEventListener('click', performUndo);

    // Keyboard Escape closes bottom sheets
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeSheets();
    });

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
