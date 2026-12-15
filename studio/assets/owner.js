/* KalysPOS Owner — halaman pribadi untuk lisensi, penjualan, dan setelan.
 *
 * Halaman ini memakai penyimpanan browser yang sama dengan License Studio
 * (origin yang sama), jadi serial yang dibuat di index.html langsung tampil di
 * sini. Akses dijaga kata sandi owner yang disimpan sebagai hash di browser.
 *
 * Catatan jujur: repo ini publik, jadi kode halaman bisa dibaca siapa pun.
 * Kata sandi hanya mengunci tampilan di browser, bukan proteksi server. Untuk
 * kerahasiaan penuh, ubah repo menjadi privat di GitHub.
 */

const STORAGE_KEY = 'kalyspos-licenses-v2';
const SETTINGS_KEY = 'kalyspos-studio-settings-v1';
const LOCK_KEY = 'kalyspos-owner-lock-v1';
const SESSION_KEY = 'kalyspos-owner-unlocked';
const APK_URL_DEFAULT = 'https://github.com/wikarr14/KalysPOS-Release/releases/latest';

const $ = function (id) { return document.getElementById(id); };

let records = [];
let settings = { sheetUrl: '', secret: '', apkUrl: APK_URL_DEFAULT };
let search = '';
let filter = 'all';
let locked = true;

document.addEventListener('DOMContentLoaded', function () {
  records = loadRecords();
  settings = loadSettings();
  bindTabs();
  bindLock();
  bindLicense();
  bindSettings();
  fillSettings();
  paintLock();
  window.addEventListener('storage', function (event) {
    if (event.key !== STORAGE_KEY && event.key !== SETTINGS_KEY) return;
    records = loadRecords();
    settings = loadSettings();
    if (!locked) render();
  });
});

// ---------------------------------------------------------------- penyimpanan

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { sheetUrl: '', secret: '', apkUrl: APK_URL_DEFAULT };
    const parsed = JSON.parse(raw);
    return {
      sheetUrl: parsed.sheetUrl || '',
      secret: parsed.secret || '',
      apkUrl: parsed.apkUrl || APK_URL_DEFAULT,
    };
  } catch (error) {
    return { sheetUrl: '', secret: '', apkUrl: APK_URL_DEFAULT };
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// ------------------------------------------------------------------ kata sandi

function loadLock() {
  try {
    return JSON.parse(localStorage.getItem(LOCK_KEY) || 'null');
  } catch (error) {
    return null;
  }
}

function randomSalt() {
  const bytes = new Uint8Array(16);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index++) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes).map(function (value) {
    return value.toString(16).padStart(2, '0');
  }).join('');
}

/** SHA-256 bila browser mengizinkan; kalau tidak, hash sederhana (file://). */
async function digest(text) {
  if (window.crypto && window.crypto.subtle && window.isSecureContext) {
    const data = new TextEncoder().encode(text);
    const hash = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(function (value) {
      return value.toString(16).padStart(2, '0');
    }).join('');
  }
  let value = 2166136261;
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return 'fnv-' + (value >>> 0).toString(16);
}

async function passwordHash(pass, salt) {
  return digest(salt + '|' + pass);
}

async function savePassword(pass) {
  const salt = randomSalt();
  const hash = await passwordHash(pass, salt);
  localStorage.setItem(LOCK_KEY, JSON.stringify({
    salt: salt,
    hash: hash,
    updatedAt: Date.now(),
  }));
}

async function checkPassword(pass) {
  const lock = loadLock();
  if (!lock) return false;
  return (await passwordHash(pass, lock.salt)) === lock.hash;
}

function bindLock() {
  $('lock-submit').addEventListener('click', function () { submitPassword(); });
  $('lock-pass').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') submitPassword();
  });
  $('lock-confirm').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') submitPassword();
  });
  $('lock-reset').addEventListener('click', function () {
    const sure = confirm(
      'Atur ulang kata sandi owner? Kata sandi lama tidak bisa dipakai lagi. ' +
        'Data lisensi tetap aman.'
    );
    if (!sure) return;
    localStorage.removeItem(LOCK_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    $('lock-pass').value = '';
    $('lock-confirm').value = '';
    $('lock-status').textContent = 'Kata sandi diatur ulang. Buat kata sandi baru.';
    paintLock();
  });
  $('owner-lock-now').addEventListener('click', function () { lockNow(); });
  $('owner-lock-button').addEventListener('click', function () { lockNow(); });
  $('owner-change-pass').addEventListener('click', function () { changePassword(); });
}

function paintLock() {
  const lock = loadLock();
  $('owner-lock-page').hidden = false;
  $('owner-tabs').hidden = true;
  ['tab-ringkas', 'tab-lisensi', 'tab-setelan'].forEach(function (id) {
    $(id).hidden = true;
  });
  if (!lock) {
    $('lock-title').textContent = 'Buat kata sandi owner';
    $('lock-hint').textContent =
      'Halaman ini hanya untuk kamu. Kata sandi disimpan di browser ini.';
    $('lock-pass-label').textContent = 'Kata sandi baru';
    $('lock-confirm-field').hidden = false;
    $('lock-submit').textContent = 'Simpan kata sandi';
    $('lock-reset').hidden = true;
    $('lock-pass').value = '';
    $('lock-confirm').value = '';
  } else {
    $('lock-title').textContent = 'Halaman owner terkunci';
    $('lock-hint').textContent = 'Masukkan kata sandi owner untuk membuka.';
    $('lock-pass-label').textContent = 'Kata sandi owner';
    $('lock-confirm-field').hidden = true;
    $('lock-submit').textContent = 'Buka';
    $('lock-reset').hidden = false;
    $('lock-pass').value = '';
    $('lock-pass').focus();
  }
}

async function submitPassword() {
  const lock = loadLock();
  const pass = $('lock-pass').value;
  if (!lock) {
    if (pass.length < 6) {
      $('lock-status').textContent = 'Kata sandi minimal 6 karakter.';
      return;
    }
    if (pass !== $('lock-confirm').value) {
      $('lock-status').textContent = 'Ulangan kata sandi belum sama.';
      return;
    }
    await savePassword(pass);
    $('lock-status').textContent = '';
    unlock();
    return;
  }
  if (await checkPassword(pass)) {
    $('lock-status').textContent = '';
    unlock();
  } else {
    $('lock-status').textContent = 'Kata sandi salah. Coba lagi.';
    $('lock-pass').value = '';
    $('lock-pass').focus();
  }
}

function unlock() {
  sessionStorage.setItem(SESSION_KEY, '1');
  $('owner-lock-page').hidden = true;
  $('owner-tabs').hidden = false;
  setTab('ringkas');
  render();
}

function lockNow() {
  sessionStorage.removeItem(SESSION_KEY);
  locked = true;
  paintLock();
}

async function changePassword() {
  const current = prompt('Kata sandi owner sekarang:');
  if (current === null) return;
  if (!(await checkPassword(current))) {
    toast('Kata sandi sekarang salah');
    return;
  }
  const next = prompt('Kata sandi baru (minimal 6 karakter):');
  if (next === null) return;
  if (next.length < 6) {
    toast('Kata sandi baru minimal 6 karakter');
    return;
  }
  const again = prompt('Ulangi kata sandi baru:');
  if (again !== next) {
    toast('Ulangan kata sandi belum sama');
    return;
  }
  await savePassword(next);
  toast('Kata sandi owner diganti');
}

// --------------------------------------------------------------------- tab

function bindTabs() {
  document.querySelectorAll('#owner-tabs .tab').forEach(function (button) {
    button.addEventListener('click', function () { setTab(button.dataset.tab); });
  });
}

function setTab(name) {
  document.querySelectorAll('#owner-tabs .tab').forEach(function (button) {
    button.classList.toggle('active', button.dataset.tab === name);
  });
  ['tab-ringkas', 'tab-lisensi', 'tab-setelan'].forEach(function (id) {
    $(id).hidden = id !== 'tab-' + name;
  });
  render();
}

// ------------------------------------------------------------------- lisensi

function bindLicense() {
  $('owner-search').addEventListener('input', function () {
    search = $('owner-search').value.trim().toLowerCase();
    renderRows();
  });
  $('owner-filter').addEventListener('change', function () {
    filter = $('owner-filter').value;
    renderRows();
  });
  $('owner-export').addEventListener('click', function () { exportCsv(); });
  $('owner-studio').addEventListener('click', function () {
    window.location.href = 'index.html';
  });
  $('owner-send-all').addEventListener('click', function () { sendAll(); });
}

function monthsLabel(months) {
  return Number(months) === 0 ? 'Seumur hidup' : months + ' bulan';
}

function daysLeft(record) {
  const expiry = String(record.expiryLabel || '');
  if (!expiry || expiry === 'Seumur hidup') return null;
  const parts = expiry.split('/');
  if (parts.length !== 2) return null;
  const month = Number(parts[0]);
  const year = Number(parts[1]);
  if (!month || !year) return null;
  const end = new Date(year, month, 1);
  return Math.round((end.getTime() - Date.now()) / 86400000);
}

function statusOf(record) {
  if (record.sold) {
    const left = daysLeft(record);
    if (left !== null && left < 0) return { label: 'Terjual (habis)', tone: 'unsold' };
    return { label: 'Terjual', tone: 'sold' };
  }
  return { label: 'Belum terjual', tone: 'unsold' };
}

function isExpiring(record) {
  const left = daysLeft(record);
  return left !== null && left >= 0 && left <= 30;
}

function money(value) {
  const number = Number(value);
  if (isNaN(number)) return 'Rp 0';
  return 'Rp ' + number.toLocaleString('id-ID');
}

function filtered() {
  return records.filter(function (record) {
    const haystack = [record.serial, record.buyer, record.store, record.storeCode]
      .join(' ')
      .toLowerCase();
    if (search && haystack.indexOf(search) < 0) return false;
    if (filter === 'sold') return !!record.sold;
    if (filter === 'unsold') return !record.sold;
    if (filter === 'expiring') return isExpiring(record);
    return true;
  });
}

function render() {
  renderStats();
  renderTodo();
  renderRecent();
  renderRows();
}

function renderStats() {
  const sold = records.filter(function (record) { return !!record.sold; });
  const revenue = sold.reduce(function (total, record) {
    return total + (Number(record.price) || 0);
  }, 0);
  const expiring = records.filter(isExpiring).length;
  const lifetime = records.filter(function (record) {
    return String(record.expiryLabel || '') === 'Seumur hidup';
  }).length;
  const items = [
    { label: 'Total serial', value: records.length },
    { label: 'Terjual', value: sold.length },
    { label: 'Belum terjual', value: records.length - sold.length },
    { label: 'Pendapatan', value: money(revenue) },
    { label: 'Akan berakhir', value: expiring },
    { label: 'Seumur hidup', value: lifetime },
  ];
  const box = $('owner-stats');
  box.innerHTML = '';
  items.forEach(function (item) {
    const cell = document.createElement('div');
    cell.className = 'stat';
    const label = document.createElement('span');
    label.textContent = item.label;
    const value = document.createElement('b');
    value.textContent = String(item.value);
    cell.appendChild(label);
    cell.appendChild(value);
    box.appendChild(cell);
  });
}

function renderTodo() {
  const box = $('owner-todo');
  box.innerHTML = '';
  const unsold = records.filter(function (record) { return !record.sold; });
  const expiring = records.filter(isExpiring);
  if (!unsold.length && !expiring.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Semua sudah beres. Tidak ada yang perlu ditindaklanjuti.';
    box.appendChild(empty);
    return;
  }
  unsold.slice(0, 5).forEach(function (record) {
    box.appendChild(todoRow(record.serial, 'Belum ditandai terjual', 'muted'));
  });
  expiring.slice(0, 5).forEach(function (record) {
    box.appendChild(
      todoRow(record.serial, 'Akan berakhir (' + daysLeft(record) + ' hari)', 'warn')
    );
  });
}

function todoRow(title, detail, tone) {
  const row = document.createElement('div');
  row.className = 'serial';
  const code = document.createElement('code');
  code.textContent = title;
  code.className = tone === 'warn' ? 'warn' : '';
  const text = document.createElement('span');
  text.className = 'muted';
  text.textContent = detail;
  row.appendChild(code);
  row.appendChild(text);
  return row;
}

function renderRecent() {
  const box = $('owner-recent');
  box.innerHTML = '';
  const sold = records
    .filter(function (record) { return !!record.sold; })
    .sort(function (a, b) {
      return Number(b.soldAt || b.createdAt || 0) - Number(a.soldAt || a.createdAt || 0);
    })
    .slice(0, 5);
  if (!sold.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Belum ada penjualan tercatat.';
    box.appendChild(empty);
    return;
  }
  sold.forEach(function (record) {
    const row = document.createElement('div');
    row.className = 'serial';
    const code = document.createElement('code');
    code.textContent = record.serial;
    const text = document.createElement('span');
    text.className = 'muted';
    text.textContent = [record.buyer, record.store, money(record.price)]
      .filter(function (value) { return value; })
      .join(' • ');
    row.appendChild(code);
    row.appendChild(text);
    box.appendChild(row);
  });
}

function renderRows() {
  const body = $('owner-rows');
  body.innerHTML = '';
  const list = filtered();
  if (!list.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 7;
    cell.className = 'muted';
    cell.textContent = records.length
      ? 'Tidak ada serial yang cocok dengan pencarian.'
      : 'Belum ada serial. Buat di License Studio.';
    row.appendChild(cell);
    body.appendChild(row);
    return;
  }
  list.forEach(function (record) {
    const row = document.createElement('tr');

    const serial = document.createElement('td');
    const code = document.createElement('code');
    code.textContent = record.serial;
    serial.appendChild(code);

    const months = document.createElement('td');
    months.textContent = record.expiryLabel || monthsLabel(record.months);

    const buyer = document.createElement('td');
    buyer.textContent = record.buyer || '-';

    const store = document.createElement('td');
    store.textContent = record.store || '-';

    const status = document.createElement('td');
    const badge = document.createElement('span');
    const info = statusOf(record);
    badge.className = 'tag ' + info.tone;
    badge.textContent = info.label;
    status.appendChild(badge);

    const price = document.createElement('td');
    price.textContent = money(record.price);

    const actions = document.createElement('td');
    actions.className = 'row-actions';
    actions.appendChild(actionButton(record.sold ? 'Batal' : 'Terjual', function () {
      record.sold = !record.sold;
      record.soldAt = record.sold ? Date.now() : 0;
      saveRecords();
      render();
    }));
    actions.appendChild(actionButton('Salin', function () {
      copy(record.serial);
    }));
    actions.appendChild(actionButton('WA', function () { openWhatsApp(record); }));
    actions.appendChild(actionButton('Hapus', function () {
      if (!confirm('Hapus ' + record.serial + ' dari daftar? Tindakan ini tidak bisa dibatalkan.')) {
        return;
      }
      records = records.filter(function (item) { return item.serial !== record.serial; });
      saveRecords();
      render();
      toast('Serial dihapus');
    }));

    row.appendChild(serial);
    row.appendChild(months);
    row.appendChild(buyer);
    row.appendChild(store);
    row.appendChild(status);
    row.appendChild(price);
    row.appendChild(actions);
    body.appendChild(row);
  });
}

function actionButton(label, onClick) {
  const button = document.createElement('button');
  button.className = 'ghost tiny';
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

function buyerMessage(record) {
  const lines = [];
  lines.push('Halo ' + (record.buyer || 'kak') + ', lisensi KalysPOS untuk ' +
    (record.store || 'toko Anda') + ' sudah siap.');
  lines.push('');
  lines.push('Serial: ' + record.serial);
  lines.push('Masa aktif: ' + (record.expiryLabel || monthsLabel(record.months)));
  lines.push('');
  lines.push('Cara aktivasi:');
  lines.push('1. Buka aplikasi KalysPOS di HP kasir.');
  lines.push('2. Tempel serial di layar aktivasi, lalu tekan Aktifkan.');
  lines.push('3. Satu serial boleh dipakai di beberapa HP kasir toko ini.');
  if (settings.apkUrl) {
    lines.push('');
    lines.push('Unduh aplikasi: ' + settings.apkUrl);
  }
  lines.push('');
  lines.push('Simpan pesan ini. Terima kasih.');
  return lines.join('\n');
}

function openWhatsApp(record) {
  const text = encodeURIComponent(buyerMessage(record));
  const digits = String(record.phone || '').replace(/\D/g, '');
  const url = digits
    ? 'https://wa.me/' + (digits.indexOf('0') === 0 ? '62' + digits.slice(1) : digits) + '?text=' + text
    : 'https://wa.me/?text=' + text;
  window.open(url, '_blank');
}

function copy(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () {
      toast('Disalin: ' + text);
    }).catch(function () {
      fallbackCopy(text);
    });
    return;
  }
  fallbackCopy(text);
}

function fallbackCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  document.body.removeChild(area);
  toast('Disalin: ' + text);
}

function exportCsv() {
  const lines = ['serial,masa,pembeli,toko,status,harga,catatan'];
  records.forEach(function (record) {
    lines.push([
      record.serial,
      record.expiryLabel || monthsLabel(record.months),
      record.buyer || '',
      record.store || '',
      record.sold ? 'Terjual' : 'Belum terjual',
      Number(record.price) || 0,
      record.note || '',
    ].map(csvCell).join(','));
  });
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'kalyspos-lisensi-' + dateStamp() + '.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
  toast(records.length + ' serial diekspor ke CSV');
}

function csvCell(value) {
  const text = String(value === undefined || value === null ? '' : value);
  if (text.indexOf(',') < 0 && text.indexOf('"') < 0 && text.indexOf('\n') < 0) return text;
  return '"' + text.replace(/"/g, '""') + '"';
}

function dateStamp() {
  const date = new Date();
  return String(date.getDate()).padStart(2, '0') +
    String(date.getMonth() + 1).padStart(2, '0') + date.getFullYear();
}

// -------------------------------------------------------------------- setelan

function bindSettings() {
  $('owner-save').addEventListener('click', function () {
    settings = {
      sheetUrl: $('owner-sheet-url').value.trim(),
      secret: $('owner-sheet-secret').value.trim(),
      apkUrl: $('owner-apk-url').value.trim() || APK_URL_DEFAULT,
    };
    saveSettings();
    $('owner-save-status').textContent = 'Setelan disimpan. License Studio memakai nilai yang sama.';
    toast('Setelan disimpan');
  });
}

function fillSettings() {
  $('owner-sheet-url').value = settings.sheetUrl;
  $('owner-sheet-secret').value = settings.secret;
  $('owner-apk-url').value = settings.apkUrl;
}

function sendAll() {
  if (!settings.sheetUrl) {
    toast('Isi URL Apps Script di Setelan dulu');
    return;
  }
  const unsent = records.filter(function (record) { return !record.sent; });
  if (!unsent.length) {
    toast('Semua serial sudah pernah dikirim');
    return;
  }
  unsent.forEach(function (record) {
    const payload = {
      secret: settings.secret,
      action: 'sale',
      kode_toko: record.storeCode || '',
      serial: record.serial,
      buyer: record.buyer || '',
      store: record.store || '',
      months: monthsLabel(record.months),
      expiry: record.expiryLabel || '',
      price: Number(record.price) || 0,
      note: record.note || '',
    };
    const frameName = 'kalys-sheet-' + Date.now() + '-' + Math.random().toString(16).slice(2);
    const frame = document.createElement('iframe');
    frame.name = frameName;
    frame.style.display = 'none';
    document.body.appendChild(frame);

    const form = document.createElement('form');
    form.method = 'POST';
    form.action = settings.sheetUrl;
    form.target = frameName;

    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'payload';
    input.value = JSON.stringify(payload);
    form.appendChild(input);
    document.body.appendChild(form);
    form.submit();

    record.sent = true;
  });
  saveRecords();
  $('owner-save-status').textContent =
    unsent.length + ' serial dikirim ke Google Sheet.';
  toast(unsent.length + ' serial dikirim ke Sheet');
  render();
}

// -------------------------------------------------------------------- toast

let toastTimer = 0;

function toast(message) {
  const box = $('toast');
  box.textContent = message;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { box.hidden = true; }, 2600);
}
