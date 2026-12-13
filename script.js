// ==========================================
// QarzDaftar Pro — Core Logic, 3D & GSAP
// ==========================================

const STORAGE_KEYS = {
  DEBTS: 'qarzdaftar_pro_debts_v1',
  SETTINGS: 'qarzdaftar_pro_settings_v1'
};

const DEFAULT_SETTINGS = {
  shopName: 'Baraka Savdo',
  shopPhone: '+998 90 777 88 99',
  shopAddress: "Xorazm viloyati, Shovot tumani, Markaziy bozor 14-do'kon",
  reminderTemplate: "Assalomu alaykum, {ism}! {dokon} do'konidan {summa} miqdoridagi nasiya to'lovingiz muddati {sana} kuni. Iltimos, o'z vaqtida to'lovni amalga oshiring.",
  maxDebtLimit: 1000000,
  defaultDueDays: 7,
  portalEnabled: true
};

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

const SAMPLE_DEBTS = [
  {
    id: 'd_101',
    name: 'Jasurbek Karimov',
    phone: '+998 90 451 22 10',
    accessCode: '4829',
    totalAmount: 1350000,
    paidAmount: 200000,
    dueDate: offsetDate(-2),
    items: "1 qop oliy nav un, 10L o'simlik yog'i, 5 kg shakar, choy",
    createdAt: offsetDate(-10),
    payments: [
      { date: offsetDate(-4), amount: 200000 }
    ]
  },
  {
    id: 'd_102',
    name: 'Dilnoza Matyoqubova',
    phone: '+998 91 992 14 77',
    accessCode: '7314',
    totalAmount: 480000,
    paidAmount: 180000,
    dueDate: offsetDate(0),
    items: "Bolalar tagliklari, sut mahsulotlari, shirinliklar",
    createdAt: offsetDate(-5),
    payments: [
      { date: offsetDate(-1), amount: 180000 }
    ]
  },
  {
    id: 'd_103',
    name: 'Sardorbek Raximov',
    phone: '+998 93 740 88 55',
    accessCode: '1950',
    totalAmount: 650000,
    paidAmount: 0,
    dueDate: offsetDate(5),
    items: "Qurilish bo'yog'i 2 chelak, cho'tka va mixlar",
    createdAt: offsetDate(-2),
    payments: []
  },
  {
    id: 'd_104',
    name: 'Madina Sobirova',
    phone: '+998 99 312 60 40',
    accessCode: '6042',
    totalAmount: 320000,
    paidAmount: 320000,
    dueDate: offsetDate(-1),
    items: "Ro'zg'or buyumlari va yuvish vositalari",
    createdAt: offsetDate(-8),
    payments: [
      { date: offsetDate(-1), amount: 320000 }
    ]
  }
];

let debts = [];
let settings = { ...DEFAULT_SETTINGS };
let currentFilter = 'all';
let searchQuery = '';
let selectedDebtId = null;

// ==========================================
// Initialization
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  initThreeBackground();
  applySettingsToUI();
  renderAll();
  bindEvents();
  runEntranceAnimations();
});

function loadState() {
  try {
    const savedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (savedSettings) {
      settings = { ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) };
    }
    const savedDebts = localStorage.getItem(STORAGE_KEYS.DEBTS);
    if (savedDebts) {
      debts = JSON.parse(savedDebts);
    } else {
      debts = SAMPLE_DEBTS;
      saveDebts();
    }
  } catch (e) {
    debts = [...SAMPLE_DEBTS];
  }
}

function saveDebts() {
  localStorage.setItem(STORAGE_KEYS.DEBTS, JSON.stringify(debts));
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
}

// ==========================================
// Helpers
// ==========================================
function formatMoney(num) {
  return Number(num || 0).toLocaleString('ru-RU') + " so'm";
}

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function generateUniqueCode() {
  const existing = new Set(debts.map(d => d.accessCode));
  let code;
  do {
    code = String(Math.floor(1000 + Math.random() * 9000));
  } while (existing.has(code));
  return code;
}

function getDebtStatus(debt) {
  const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
  const today = new Date().toISOString().split('T')[0];
  if (remaining === 0) return 'paid';
  if (debt.dueDate < today) return 'overdue';
  return 'active';
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function copyText(text, successMsg = 'Nusxa olindi!') {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => showToast(successMsg));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(successMsg);
  }
}

// ==========================================
// Rendering Dashboard & KPIs
// ==========================================
function applySettingsToUI() {
  document.getElementById('header-shop-name').textContent = settings.shopName;
  document.getElementById('set-shop-name').value = settings.shopName;
  document.getElementById('set-shop-phone').value = settings.shopPhone;
  document.getElementById('set-shop-address').value = settings.shopAddress;
  document.getElementById('set-template').value = settings.reminderTemplate;
  document.getElementById('set-max-limit').value = settings.maxDebtLimit;
  document.getElementById('set-default-days').value = String(settings.defaultDueDays);
  document.getElementById('set-portal-enabled').checked = settings.portalEnabled;
  updateTemplatePreview();
}

function renderAll() {
  renderKPIs();
  renderDebtList();
}

function renderKPIs() {
  const today = new Date().toISOString().split('T')[0];
  let totalActive = 0;
  let activeCount = 0;
  let overdueAmount = 0;
  let overdueCount = 0;
  let todayAmount = 0;
  let todayCount = 0;
  let collectedAmount = 0;
  let limitWarnCount = 0;

  debts.forEach(d => {
    const rem = Math.max(0, d.totalAmount - d.paidAmount);
    collectedAmount += d.paidAmount;
    if (rem > 0) {
      totalActive += rem;
      activeCount++;
      if (d.dueDate < today) {
        overdueAmount += rem;
        overdueCount++;
      }
      if (d.dueDate === today) {
        todayAmount += rem;
        todayCount++;
      }
      if (rem > settings.maxDebtLimit) {
        limitWarnCount++;
      }
    }
  });

  document.getElementById('kpi-total-active').textContent = formatMoney(totalActive);
  document.getElementById('kpi-active-count').textContent = `${activeCount} ta faol mijoz`;
  document.getElementById('kpi-overdue-amount').textContent = formatMoney(overdueAmount);
  document.getElementById('kpi-overdue-count').textContent = `${overdueCount} ta kechikkan to'lov`;
  document.getElementById('kpi-today-amount').textContent = formatMoney(todayAmount);
  document.getElementById('kpi-today-count').textContent = `${todayCount} ta mijoz bugun`;
  document.getElementById('kpi-collected-amount').textContent = formatMoney(collectedAmount);
  document.getElementById('kpi-limit-warn-count').textContent = `${limitWarnCount} ta limitdan oshgan`;
}

function renderDebtList() {
  const listEl = document.getElementById('debt-list');
  const q = searchQuery.trim().toLowerCase();

  const filtered = debts.filter(d => {
    const status = getDebtStatus(d);
    const rem = Math.max(0, d.totalAmount - d.paidAmount);
    const overLimit = rem > settings.maxDebtLimit;

    if (currentFilter === 'active' && status !== 'active') return false;
    if (currentFilter === 'overdue' && status !== 'overdue') return false;
    if (currentFilter === 'paid' && status !== 'paid') return false;
    if (currentFilter === 'limit' && !overLimit) return false;

    if (q) {
      const matchName = d.name.toLowerCase().includes(q);
      const matchPhone = d.phone.toLowerCase().includes(q) || normalizePhone(d.phone).includes(q);
      const matchCode = d.accessCode.includes(q);
      const matchItems = d.items.toLowerCase().includes(q);
      return matchName || matchPhone || matchCode || matchItems;
    }
    return true;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-state glass-card"><h3>Ma'lumot topilmadi</h3><p class="muted-text">Qidiruv yoki filtr shartlariga mos qarz yozuvlari yo'q.</p></div>`;
    return;
  }

  listEl.innerHTML = filtered.map(d => {
    const status = getDebtStatus(d);
    const rem = Math.max(0, d.totalAmount - d.paidAmount);
    const pct = d.totalAmount > 0 ? Math.min(100, Math.round((d.paidAmount / d.totalAmount) * 100)) : 100;
    const overLimit = rem > settings.maxDebtLimit;

    let statusBadge = `<span class="badge badge-active">Faol</span>`;
    if (status === 'overdue') statusBadge = `<span class="badge badge-overdue">Muddati o'tgan</span>`;
    if (status === 'paid') statusBadge = `<span class="badge badge-paid">To'langan</span>`;

    const limitBadge = overLimit ? `<span class="badge badge-limit">Limitdan oshgan</span>` : '';

    return `
      <article class="debt-card glass-card" data-id="${d.id}">
        <div class="debt-card-top">
          <div>
            <div class="cust-name">${escapeHtml(d.name)}</div>
            <div class="cust-phone">${escapeHtml(d.phone)}</div>
          </div>
          <div class="badges-col">
            ${statusBadge}
            ${limitBadge}
          </div>
        </div>

        <div class="debt-items-preview">${escapeHtml(d.items)}</div>

        <div class="progress-wrap">
          <div class="progress-labels">
            <span class="muted-text">Qoldiq: <strong class="${rem > 0 ? 'text-warning' : 'text-emerald'}">${formatMoney(rem)}</strong></span>
            <span class="muted-text">${pct}% to'langan</span>
          </div>
          <div class="progress-bar">
            <div class="progress-fill" style="width: ${pct}%"></div>
          </div>
        </div>

        <div class="debt-card-foot">
          <span class="muted-text">Muddat: <strong>${d.dueDate}</strong></span>
          <span class="code-chip" title="Mijoz kirish kodi">Kod: ${d.accessCode}</span>
        </div>
      </article>
    `;
  }).join('');

  listEl.querySelectorAll('.debt-card').forEach(card => {
    card.addEventListener('click', () => openDetailModal(card.dataset.id));
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ==========================================
// Modal Open / Close with GSAP
// ==========================================
function openModal(id) {
  const backdrop = document.getElementById(id);
  if (!backdrop) return;
  const sheet = backdrop.querySelector('.modal-sheet');
  backdrop.classList.remove('hidden');
  if (typeof gsap !== 'undefined') {
    gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.22 });
    if (sheet) {
      gsap.fromTo(sheet, { y: 36, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.3, ease: 'power3.out' });
    }
  } else {
    backdrop.style.opacity = '1';
    if (sheet) {
      sheet.style.opacity = '1';
      sheet.style.transform = 'none';
    }
  }
}

function closeModal(id) {
  const backdrop = document.getElementById(id);
  if (!backdrop) return;
  const sheet = backdrop.querySelector('.modal-sheet');
  if (typeof gsap !== 'undefined') {
    if (sheet) gsap.to(sheet, { y: 24, opacity: 0, duration: 0.2, ease: 'power2.in' });
    gsap.to(backdrop, {
      opacity: 0,
      duration: 0.22,
      onComplete: () => backdrop.classList.add('hidden')
    });
  } else {
    backdrop.classList.add('hidden');
  }
}

// ==========================================
// Add Debt & Detail Modals
// ==========================================
function openNewDebtModal() {
  document.getElementById('form-debt').reset();
  document.getElementById('debt-id').value = '';
  document.getElementById('debt-modal-title').textContent = "Yangi nasiya qo'shish";
  document.getElementById('debt-due').value = offsetDate(Number(settings.defaultDueDays) || 7);
  document.getElementById('debt-access-code').textContent = generateUniqueCode();
  openModal('modal-debt');
}

function openDetailModal(id) {
  const debt = debts.find(d => d.id === id);
  if (!debt) return;
  selectedDebtId = id;

  const rem = Math.max(0, debt.totalAmount - debt.paidAmount);
  document.getElementById('detail-name').textContent = debt.name;
  document.getElementById('detail-phone').textContent = debt.phone;
  document.getElementById('detail-code').textContent = debt.accessCode;
  document.getElementById('detail-total').textContent = formatMoney(debt.totalAmount);
  document.getElementById('detail-paid').textContent = formatMoney(debt.paidAmount);
  document.getElementById('detail-remaining').textContent = formatMoney(rem);
  document.getElementById('detail-items').textContent = debt.items;
  document.getElementById('detail-due').textContent = debt.dueDate;
  document.getElementById('pay-amount').value = '';

  const historyEl = document.getElementById('detail-history');
  if (!debt.payments || debt.payments.length === 0) {
    historyEl.innerHTML = `<li class="muted-text">Hali to'lovlar amalga oshirilmagan</li>`;
  } else {
    historyEl.innerHTML = debt.payments.map(p => `
      <li>
        <span>${p.date}</span>
        <strong class="text-emerald">+${formatMoney(p.amount)}</strong>
      </li>
    `).join('');
  }

  openModal('modal-detail');
}

function buildReminderMessage(debt) {
  const rem = Math.max(0, debt.totalAmount - debt.paidAmount);
  return settings.reminderTemplate
    .replace(/{ism}/g, debt.name)
    .replace(/{summa}/g, formatMoney(rem))
    .replace(/{sana}/g, debt.dueDate)
    .replace(/{dokon}/g, settings.shopName);
}

function updateTemplatePreview() {
  const tpl = document.getElementById('set-template').value;
  const sample = tpl
    .replace(/{ism}/g, 'Jasurbek Karimov')
    .replace(/{summa}/g, "1 150 000 so'm")
    .replace(/{sana}/g, offsetDate(3))
    .replace(/{dokon}/g, document.getElementById('set-shop-name').value || settings.shopName);
  document.getElementById('template-live-preview').textContent = sample;
}

// ==========================================
// Customer Self-Check Portal ("Mijoz kabineti")
// ==========================================
function openCustomerPortal() {
  document.getElementById('portal-error').classList.add('hidden');
  document.getElementById('portal-result-section').classList.add('hidden');
  document.getElementById('form-portal-check').reset();

  if (!settings.portalEnabled) {
    document.getElementById('portal-disabled-msg').classList.remove('hidden');
    document.getElementById('portal-lookup-section').classList.add('hidden');
  } else {
    document.getElementById('portal-disabled-msg').classList.add('hidden');
    document.getElementById('portal-lookup-section').classList.remove('hidden');
  }
  openModal('modal-portal');
}

function handlePortalLookup(e) {
  e.preventDefault();
  const inputPhone = normalizePhone(document.getElementById('portal-phone').value);
  const inputCode = document.getElementById('portal-code').value.trim();

  // Strictly match both phone number (last 9 digits or full digits) AND 4-digit accessCode
  const matched = debts.filter(d => {
    const dbPhone = normalizePhone(d.phone);
    const phoneMatches = dbPhone === inputPhone || (inputPhone.length >= 9 && dbPhone.endsWith(inputPhone.slice(-9)));
    return phoneMatches && d.accessCode === inputCode;
  });

  if (matched.length === 0) {
    document.getElementById('portal-error').classList.remove('hidden');
    return;
  }

  document.getElementById('portal-error').classList.add('hidden');
  document.getElementById('portal-lookup-section').classList.add('hidden');
  document.getElementById('portal-result-section').classList.remove('hidden');

  const primary = matched[0];
  let totalAll = 0;
  let paidAll = 0;
  const allPayments = [];

  matched.forEach(m => {
    totalAll += m.totalAmount;
    paidAll += m.paidAmount;
    (m.payments || []).forEach(p => {
      allPayments.push({ date: p.date, amount: p.amount, items: m.items });
    });
  });

  const remAll = Math.max(0, totalAll - paidAll);
  document.getElementById('p-cust-name').textContent = primary.name;
  document.getElementById('p-cust-phone').textContent = primary.phone;
  document.getElementById('p-total').textContent = formatMoney(totalAll);
  document.getElementById('p-paid').textContent = formatMoney(paidAll);
  document.getElementById('p-remaining').textContent = formatMoney(remAll);

  document.getElementById('p-records-list').innerHTML = matched.map(m => {
    const rem = Math.max(0, m.totalAmount - m.paidAmount);
    return `
      <div class="portal-item-card">
        <div>
          <strong>${escapeHtml(m.items)}</strong>
          <div class="muted-text">Muddat: ${m.dueDate}</div>
        </div>
        <div class="${rem > 0 ? 'text-warning' : 'text-emerald'}">
          <strong>${rem > 0 ? formatMoney(rem) : "To'langan"}</strong>
        </div>
      </div>
    `;
  }).join('');

  const pHistory = document.getElementById('p-history-list');
  if (allPayments.length === 0) {
    pHistory.innerHTML = `<li class="muted-text">Hali to'lovlar qayd etilmagan</li>`;
  } else {
    pHistory.innerHTML = allPayments.map(p => `
      <li>
        <span>${p.date}</span>
        <strong class="text-emerald">+${formatMoney(p.amount)}</strong>
      </li>
    `).join('');
  }

  document.getElementById('p-shop-name').textContent = settings.shopName;
  document.getElementById('p-shop-phone').textContent = settings.shopPhone;
  document.getElementById('p-shop-address').textContent = settings.shopAddress;
}

// ==========================================
// Event Listeners
// ==========================================
function bindEvents() {
  // Top Header Buttons
  document.getElementById('btn-add-debt').addEventListener('click', openNewDebtModal);
  document.getElementById('btn-open-portal').addEventListener('click', openCustomerPortal);
  document.getElementById('btn-open-admin').addEventListener('click', () => {
    applySettingsToUI();
    openModal('modal-admin');
  });

  // Close Modals
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  // Search & Filter
  document.getElementById('search-input').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderDebtList();
  });

  document.getElementById('filter-pills').addEventListener('click', (e) => {
    if (!e.target.classList.contains('pill')) return;
    document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    e.target.classList.add('active');
    currentFilter = e.target.dataset.filter;
    renderDebtList();
  });

  // Copy Access Code in New Debt Modal
  document.getElementById('btn-copy-new-code').addEventListener('click', () => {
    const code = document.getElementById('debt-access-code').textContent;
    copyText(code, `Mijoz kodi (${code}) nusxalandi!`);
  });

  // Save New Debt
  document.getElementById('form-debt').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('debt-name').value.trim();
    const phone = document.getElementById('debt-phone').value.trim();
    const amount = Number(document.getElementById('debt-amount').value);
    const dueDate = document.getElementById('debt-due').value;
    const items = document.getElementById('debt-items').value.trim();
    const accessCode = document.getElementById('debt-access-code').textContent;

    const newDebt = {
      id: 'd_' + Date.now(),
      name,
      phone,
      accessCode,
      totalAmount: amount,
      paidAmount: 0,
      dueDate,
      items,
      createdAt: new Date().toISOString().split('T')[0],
      payments: []
    };

    debts.unshift(newDebt);
    saveDebts();
    renderAll();
    closeModal('modal-debt');
    showToast(`Nasiya saqlandi! Mijoz kodi: ${accessCode}`);
  });

  // Detail Modal Actions
  document.getElementById('btn-copy-detail-code').addEventListener('click', () => {
    const code = document.getElementById('detail-code').textContent;
    copyText(code, `Mijoz kodi (${code}) nusxalandi!`);
  });

  document.getElementById('btn-share-code').addEventListener('click', () => {
    const debt = debts.find(d => d.id === selectedDebtId);
    if (!debt) return;
    const msg = `${settings.shopName}: Hurmatli ${debt.name}, sizning nasiya hisobingizni tekshirish uchun mijoz kodingiz: ${debt.accessCode}. Telefon: ${debt.phone}`;
    copyText(msg, "Mijoz kodi va ko'rsatma nusxalandi!");
  });

  document.getElementById('btn-pay-full').addEventListener('click', () => {
    const debt = debts.find(d => d.id === selectedDebtId);
    if (!debt) return;
    document.getElementById('pay-amount').value = Math.max(0, debt.totalAmount - debt.paidAmount);
  });

  document.getElementById('form-payment').addEventListener('submit', (e) => {
    e.preventDefault();
    const debt = debts.find(d => d.id === selectedDebtId);
    if (!debt) return;
    const payVal = Number(document.getElementById('pay-amount').value);
    const rem = Math.max(0, debt.totalAmount - debt.paidAmount);
    if (payVal <= 0 || payVal > rem) {
      showToast("To'lov summasi qoldiq qarzdan oshmasligi kerak!");
      return;
    }

    debt.paidAmount += payVal;
    debt.payments.push({
      date: new Date().toISOString().split('T')[0],
      amount: payVal
    });

    saveDebts();
    renderAll();
    openDetailModal(debt.id);
    showToast(`${formatMoney(payVal)} to'lov qabul qilindi!`);
  });

  document.getElementById('btn-send-reminder').addEventListener('click', () => {
    const debt = debts.find(d => d.id === selectedDebtId);
    if (!debt) return;
    const text = buildReminderMessage(debt);
    copyText(text, "Eslatma matni nusxalandi! SMS yoki Telegramga yuborishingiz mumkin.");
  });

  document.getElementById('btn-delete-debt').addEventListener('click', () => {
    if (!selectedDebtId) return;
    debts = debts.filter(d => d.id !== selectedDebtId);
    saveDebts();
    renderAll();
    closeModal('modal-detail');
    showToast("Yozuv o'chirildi");
  });

  // Customer Portal Events
  document.getElementById('form-portal-check').addEventListener('submit', handlePortalLookup);
  document.getElementById('btn-portal-reset').addEventListener('click', () => {
    document.getElementById('portal-result-section').classList.add('hidden');
    document.getElementById('portal-lookup-section').classList.remove('hidden');
    document.getElementById('form-portal-check').reset();
  });

  // Admin Panel Tabs
  document.getElementById('admin-tabs').addEventListener('click', (e) => {
    if (!e.target.classList.contains('admin-tab')) return;
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.admin-pane').forEach(p => p.classList.add('hidden'));
    e.target.classList.add('active');
    document.getElementById(e.target.dataset.tab).classList.remove('hidden');
  });

  // Admin Tab 1: Shop Profile
  document.getElementById('form-shop-profile').addEventListener('submit', (e) => {
    e.preventDefault();
    settings.shopName = document.getElementById('set-shop-name').value.trim();
    settings.shopPhone = document.getElementById('set-shop-phone').value.trim();
    settings.shopAddress = document.getElementById('set-shop-address').value.trim();
    saveSettings();
    applySettingsToUI();
    showToast("Do'kon profili yangilandi!");
  });

  // Admin Tab 2: Templates
  document.querySelectorAll('.tag-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const ta = document.getElementById('set-template');
      ta.value += ' ' + chip.dataset.tag;
      updateTemplatePreview();
    });
  });

  document.getElementById('set-template').addEventListener('input', updateTemplatePreview);

  document.getElementById('form-templates').addEventListener('submit', (e) => {
    e.preventDefault();
    settings.reminderTemplate = document.getElementById('set-template').value.trim();
    saveSettings();
    showToast("Eslatma shabloni saqlandi!");
  });

  // Admin Tab 3: Limits
  document.getElementById('form-limits').addEventListener('submit', (e) => {
    e.preventDefault();
    settings.maxDebtLimit = Number(document.getElementById('set-max-limit').value) || 1000000;
    settings.defaultDueDays = Number(document.getElementById('set-default-days').value) || 7;
    saveSettings();
    renderAll();
    showToast("Qarz limitlari saqlandi!");
  });

  // Admin Tab 4: Database
  document.getElementById('set-portal-enabled').addEventListener('change', (e) => {
    settings.portalEnabled = e.target.checked;
    saveSettings();
    showToast(settings.portalEnabled ? "Mijoz kabineti yoqildi" : "Mijoz kabineti o'chirildi");
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const payload = JSON.stringify({ settings, debts, exportedAt: new Date().toISOString() }, null, 2);
    downloadFile(payload, `QarzDaftar-Backup-${new Date().toISOString().split('T')[0]}.json`, 'application/json');
    showToast("JSON zaxira fayli yuklab olindi!");
  });

  document.getElementById('input-import-json').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (Array.isArray(parsed.debts)) {
          debts = parsed.debts;
          saveDebts();
        }
        if (parsed.settings) {
          settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
          saveSettings();
          applySettingsToUI();
        }
        renderAll();
        showToast("Ma'lumotlar muvaffaqiyatli tiklandi!");
      } catch (err) {
        showToast("Xatolik: Noto'g'ri JSON fayl!");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('btn-export-csv').addEventListener('click', () => {
    const headers = ['Mijoz', 'Telefon', 'Mijoz kodi', 'Jami qarz', "To'langan", 'Qoldiq', 'Muddat', 'Mahsulotlar'];
    const rows = debts.map(d => [
      `"${d.name.replace(/"/g, '""')}"`,
      `"${d.phone}"`,
      d.accessCode,
      d.totalAmount,
      d.paidAmount,
      Math.max(0, d.totalAmount - d.paidAmount),
      d.dueDate,
      `"${d.items.replace(/"/g, '""')}"`
    ]);
    const csv = '﻿' + [headers.join(','), ...rows.map(r => r.join(','))].join('
');
    downloadFile(csv, `QarzDaftar-Hisobot-${new Date().toISOString().split('T')[0]}.csv`, 'text/csv;charset=utf-8;');
    showToast("CSV fayl yuklab olindi!");
  });

  document.getElementById('btn-clear-all').addEventListener('click', () => {
    openModal('modal-confirm');
  });

  document.getElementById('btn-confirm-yes').addEventListener('click', () => {
    debts = [];
    saveDebts();
    renderAll();
    closeModal('modal-confirm');
    closeModal('modal-admin');
    showToast("Barcha qarz yozuvlari tozalandi!");
  });
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==========================================
// GSAP Entrance Choreography
// ==========================================
function runEntranceAnimations() {
  if (typeof gsap === 'undefined') return;
  gsap.from('.top-header', { y: -20, opacity: 0, duration: 0.6, ease: 'power3.out' });
  gsap.from('.kpi-card', { y: 20, opacity: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out', delay: 0.12 });
  gsap.from('.controls-bar', { y: 15, opacity: 0, duration: 0.5, ease: 'power2.out', delay: 0.28 });
}

// ==========================================
// 60fps Three.js Ambient 3D Scene
// ==========================================
function initThreeBackground() {
  if (typeof THREE === 'undefined') return;
  const canvas = document.getElementById('bg-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 16;

  // Wireframe geometric ledger nodes + particles
  const group = new THREE.Group();
  scene.add(group);

  const icoGeo = new THREE.IcosahedronGeometry(4.2, 1);
  const icoMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    wireframe: true,
    transparent: true,
    opacity: 0.12
  });
  const mainMesh = new THREE.Mesh(icoGeo, icoMat);
  mainMesh.position.set(5.5, 1.5, -2);
  group.add(mainMesh);

  const torusGeo = new THREE.TorusGeometry(2.6, 0.04, 12, 64);
  const torusMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.18
  });
  const torusMesh = new THREE.Mesh(torusGeo, torusMat);
  torusMesh.position.set(-5.8, -2.2, -3);
  group.add(torusMesh);

  // Floating particles
  const count = 90;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) {
    positions[i] = (Math.random() - 0.5) * 28;
  }
  const partGeo = new THREE.BufferGeometry();
  partGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const partMat = new THREE.PointsMaterial({
    color: 0x34d399,
    size: 0.08,
    transparent: true,
    opacity: 0.45
  });
  const particles = new THREE.Points(partGeo, partMat);
  scene.add(particles);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function animate() {
    requestAnimationFrame(animate);
    mainMesh.rotation.y += 0.0022;
    mainMesh.rotation.x += 0.001;
    torusMesh.rotation.x += 0.003;
    torusMesh.rotation.y -= 0.002;
    particles.rotation.y += 0.0007;
    renderer.render(scene, camera);
  }
  animate();
}
