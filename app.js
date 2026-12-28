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
        hourlyRate: 620, // RSD po satu (realistična neto satnica u Srbiji)
        wideMode: false
      }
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
    let totalHours = 0;
    let workDays = 0;
    let nightHours = 0;
    let overtimeHours = 0;
    let holidayHours = 0;
    const perShift = {};
    state.shifts.forEach(s => { perShift[s.id] = { days: 0, hours: 0 }; });

    for (const [key, entry] of Object.entries(state.entries)) {
      if (!key.startsWith(prefix)) continue;
      const shift = getShift(entry.shiftId);
      const ot = Number(entry.overtime) || 0;
      overtimeHours += ot;

      if (shift) {
        perShift[shift.id].days += 1;
        perShift[shift.id].hours += shift.hours;
        if (shift.isWork) {
          workDays++;
          totalHours += shift.hours;
          nightHours += shift.nightHours || 0;
          if (getHolidayName(key)) {
            holidayHours += shift.hours;
          }
        }
      }
      totalHours += ot;
    }

    return { totalHours, workDays, nightHours, overtimeHours, holidayHours, perShift };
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

    // Salary estimator (Serbian labor law supplements: +26% night, +26% overtime, +110% holiday)
    const rateInput = document.getElementById('stats-hourly-rate');
    if (document.activeElement !== rateInput) {
      rateInput.value = state.settings.hourlyRate;
    }
    const rate = Number(state.settings.hourlyRate) || 0;
    const basePay = (stats.totalHours - stats.overtimeHours) * rate;
    const nightBonus = stats.nightHours * rate * 0.26;
    const otPay = stats.overtimeHours * rate * 1.26;
    const holidayBonus = stats.holidayHours * rate * 1.10;
    const totalPay = Math.round(basePay + nightBonus + otPay + holidayBonus);

    document.getElementById('stats-est-total').textContent = `${totalPay.toLocaleString('sr-RS')} RSD`;
    document.getElementById('stats-est-breakdown').textContent =
      `Osnova ${Math.round(basePay).toLocaleString('sr-RS')} · Noćni +${Math.round(nightBonus).toLocaleString('sr-RS')} · Prekovr. +${Math.round(otPay).toLocaleString('sr-RS')}` +
      (holidayBonus > 0 ? ` · Praznik +${Math.round(holidayBonus).toLocaleString('sr-RS')}` : '');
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
        saveState();
        renderSettingsTab();
        renderTodayBanner();
        showSnackbar(`Ažurirano radno vreme (${s.hours} h)`);
      });
    });

    renderBackupsList();
    updatePwaStatusUI();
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
        hourlyRate: Math.max(0, Number(st.hourlyRate) || 620),
        wideMode: Boolean(st.wideMode)
      }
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

  // Event Wiring
  function init() {
    // If localStorage was cleared by the browser, attempt seamless recovery from IndexedDB mirror; otherwise persist initial state
    if (!safeLoad()) {
      tryRecoverFromIndexedDB(recovered => {
        if (recovered) {
          try {
            state = normalizeImportedState(recovered);
            safeSave(state);
            renderAll();
            showSnackbar('Podaci su automatski obnovljeni iz lokalne kopije');
            return;
          } catch {}
        }
        safeSave(state);
      });
    }

    ensureDailyAutoBackup();
    registerPWA();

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

    // Stats hourly rate
    document.getElementById('stats-hourly-rate').addEventListener('input', e => {
      state.settings.hourlyRate = Math.max(0, Number(e.target.value) || 0);
      saveState();
      renderStatsTab();
    });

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
