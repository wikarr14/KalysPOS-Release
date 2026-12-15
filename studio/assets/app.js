/* KalysPOS License Studio — pembuat dan pencatat lisensi.
 * Algoritma serial harus sama dengan License.kt di aplikasi KalysPOS:
 *   KPXXXXYMCC (10 karakter, huruf + angka)
 *   KP penanda, XXXX kode toko, YM masa aktif (L0 = seumur hidup), CC checksum.
 * Serial Pro 6 karakter dibuat otomatis dari serial lisensi (lihat tab Pro).
 */

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STORAGE_KEY = 'kalyspos-licenses-v2';
const SETTINGS_KEY = 'kalyspos-studio-settings-v1';
/* Repo rilis publik: tautan unduhan APK untuk pesan pembeli. */
const APK_URL_DEFAULT = 'https://github.com/wikarr14/KalysPOS-Release/releases/latest';

let records = loadRecords();
let settings = loadSettings();
let generated = [];

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { sheetUrl: '', secret: '', apkUrl: APK_URL_DEFAULT };
    const parsed = JSON.parse(raw);
    return {
      sheetUrl: parsed.sheetUrl || '',
      secret: parsed.secret || '',
      apkUrl: parsed.apkUrl || APK_URL_DEFAULT
    };
  } catch (error) {
    return { sheetUrl: '', secret: '', apkUrl: APK_URL_DEFAULT };
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// ------------------------------------------------------------------ lisensi

function checksumHash(core) {
  let hash = 216613;
  for (let index = 0; index < core.length; index++) {
    hash = (hash * 33 + core.charCodeAt(index)) % 1048573;
  }
  return hash;
}

/** Checksum 2 karakter untuk serial 10 karakter. */
function checksum2(core) {
  const hash = checksumHash(core);
  return ALPHABET[hash % 32] + ALPHABET[Math.floor(hash / 32) % 32];
}

function group4() {
  let text = '';
  for (let index = 0; index < 4; index++) {
    text += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
  }
  return text;
}

/** Masa aktif 2 karakter: digit tahun + huruf bulan (A..M), L0 = seumur hidup. */
function expiryCode(months) {
  if (!months || months <= 0) return 'L0';
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  const yearDigit = String(date.getFullYear() % 10);
  return yearDigit + ALPHABET.charAt(date.getMonth());
}

function expiryLabel(months) {
  if (!months || months <= 0) return 'Seumur hidup';
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return String(date.getMonth() + 1).padStart(2, '0') + '/' + date.getFullYear();
}

/** Serial lisensi 10 karakter: KP + kode toko (4) + masa aktif (2) + checksum. */
function makeSerial(months) {
  const storeCode = group4();
  const active = expiryCode(months);
  return 'KP' + storeCode + active + checksum2(storeCode + active);
}

function normalize(value) {
  return String(value || '').trim().toUpperCase();
}

/** Masa aktif serial: null = seumur hidup, false = kode tidak dikenal. */
function parseActive(code) {
  if (!code || code.length !== 2) return false;
  if (code === 'L0') return null;
  const yearDigit = '0123456789'.indexOf(code.charAt(0));
  if (yearDigit < 0) return false;
  const index = ALPHABET.indexOf(code.charAt(1));
  if (index < 0 || index > 11) return false;
  return { year: 2020 + yearDigit, month: index + 1 };
}

function expiryResult(expiry) {
  if (expiry === null) {
    return { ok: true, lifetime: true, label: 'Seumur hidup', expired: false };
  }
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const expired = year > expiry.year || (year === expiry.year && month > expiry.month);
  const label = String(expiry.month).padStart(2, '0') + '/' + expiry.year;
  return { ok: true, lifetime: false, expired: expired, label: label };
}

/** Serial lisensi 10 karakter (KPXXXXYMCC); serial Pro dibuat otomatis. */
function verify(serial) {
  const text = normalize(serial).replace(/[^A-Z0-9]/g, '');
  if (text.length !== 10 || text.indexOf('KP') !== 0) {
    return { ok: false, reason: 'Format serial harus KPXXXXXXXX (10 karakter).' };
  }
  const storeCode = text.slice(2, 6);
  const active = text.slice(6, 8);
  const sum = text.slice(8, 10);
  for (let index = 0; index < storeCode.length; index++) {
    if (ALPHABET.indexOf(storeCode.charAt(index)) < 0) {
      return { ok: false, reason: 'Kode toko memakai huruf yang tidak dikenal.' };
    }
  }
  if (checksum2(storeCode + active) !== sum) {
    return { ok: false, reason: 'Checksum tidak cocok. Serial salah atau salah salin.' };
  }
  const expiry = parseActive(active);
  if (expiry === false) return { ok: false, reason: 'Kode masa aktif tidak dikenal.' };
  const result = expiryResult(expiry);
  result.pro = makeProSerial(text);
  return result;
}

// ------------------------------------------------------------------ simpanan

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function money(value) {
  const number = Number(value);
  if (isNaN(number)) return 'Rp 0';
  return 'Rp ' + number.toLocaleString('id-ID');
}

function today() {
  const date = new Date();
  return String(date.getDate()).padStart(2, '0') + '/' +
    String(date.getMonth() + 1).padStart(2, '0') + '/' + date.getFullYear();
}

function monthsLabel(months) {
  return months === 0 ? 'Seumur hidup' : months + ' bulan';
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

function buyerMessage(record) {
  const lines = [];
  lines.push('Halo ' + (record.buyer || 'kak') + ', lisensi KalysPOS untuk ' +
    (record.store || 'toko Anda') + ' sudah siap.');
  lines.push('');
  lines.push('Serial: ' + record.serial);
  lines.push('Masa aktif: ' + (record.expiryLabel || monthsLabel(record.months)) +
    ' (' + monthsLabel(record.months) + ')');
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
  let url;
  if (!digits) {
    url = 'https://wa.me/?text=' + text;
  } else {
    const number = digits.indexOf('0') === 0 ? '62' + digits.slice(1) : digits;
    url = 'https://wa.me/' + number + '?text=' + text;
  }
  window.open(url, '_blank');
}

function sendToSheet(record) {
  if (!settings.sheetUrl) {
    toast('Isi URL Apps Script di Setelan dulu');
    return false;
  }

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
    note: record.note || ''
  };

  const frameName = 'kalys-sheet-' + Date.now();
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
  saveRecords();

  window.setTimeout(function () {
    document.body.removeChild(form);
    document.body.removeChild(frame);
  }, 4000);

  return true;
}

function sendAll() {
  const unsent = records.filter(function (record) { return !record.sent; });
  if (unsent.length === 0) {
    $('send-status').textContent = 'Semua catatan sudah ditandai terkirim.';
    return;
  }
  let count = 0;
  unsent.forEach(function (record) {
    if (sendToSheet(record)) count++;
  });
  $('send-status').textContent = count +
    ' catatan dikirim ke Google Sheet. Periksa tab Penjualan di Sheet.';
  renderList();
}

// ---------------------------------------------------------------------- UI

function $(id) {
  return document.getElementById(id);
}

function toast(message) {
  const element = $('toast');
  element.textContent = message;
  element.hidden = false;
  window.clearTimeout(toast.timeout);
  toast.timeout = window.setTimeout(function () {
    element.hidden = true;
  }, 2200);
}

function copy(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () {
      toast('Disalin: ' + text);
    }).catch(function () {
      fallbackCopy(text);
    });
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand('copy');
    toast('Disalin: ' + text);
  } catch (error) {
    toast('Salin manual: ' + text);
  }
  document.body.removeChild(area);
}

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(function (button) {
    button.classList.toggle('active', button.dataset.tab === name);
  });
  document.querySelectorAll('.page').forEach(function (page) {
    page.hidden = page.id !== 'tab-' + name;
  });
  if (name === 'daftar') renderList();
  if (name === 'pro') renderPro();
}

function renderResult() {
  const list = $('result-list');
  list.innerHTML = '';

  if (generated.length === 0) {
    $('result-hint').textContent = 'Belum ada serial dibuat.';
    $('result-actions').hidden = true;
    return;
  }

  $('result-hint').textContent = generated.length + ' serial siap dijual.';
  $('result-actions').hidden = false;

  generated.forEach(function (record) {
    const row = document.createElement('div');
    row.className = 'serial';

    const code = document.createElement('code');
    code.textContent = record.serial;

    // Serial Pro dibuat otomatis dan terhubung dengan serial lisensi ini.
    const pro = document.createElement('span');
    pro.className = 'tag sold';
    pro.textContent = 'Pro ' + makeProSerial(record.serial);
    pro.title = 'Serial Pro otomatis untuk serial lisensi ' + record.serial;

    const info = document.createElement('span');
    info.className = 'tag ' + (record.sold ? 'sold' : 'unsold');
    info.textContent = record.expiryLabel;

    const button = document.createElement('button');
    button.className = 'tiny ghost';
    button.textContent = 'Salin';
    button.onclick = function () {
      copy(record.serial);
    };

    row.appendChild(code);
    row.appendChild(pro);
    row.appendChild(info);
    row.appendChild(button);
    list.appendChild(row);
  });
}

function renderList() {
  const search = normalize($('search').value);
  const status = $('status-filter').value;

  const filtered = records.filter(function (record) {
    if (status === 'sold' && !record.sold) return false;
    if (status === 'unsold' && record.sold) return false;
    if (status === 'expiring') {
      const left = daysLeft(record);
      if (left === null || left < 0 || left > 30) return false;
    }
    if (!search) return true;
    const haystack = normalize(
      record.serial + ' ' + (record.buyer || '') + ' ' + (record.store || '') + ' ' + (record.note || '')
    );
    return haystack.indexOf(search) >= 0;
  });

  const sold = records.filter(function (record) { return record.sold; });
  const revenue = sold.reduce(function (sum, record) {
    return sum + (Number(record.price) || 0);
  }, 0);

  $('stats').innerHTML =
    stat('Total serial', records.length) +
    stat('Terjual', sold.length) +
    stat('Belum terjual', records.length - sold.length) +
    stat('Omzet lisensi', money(revenue));

  const rows = $('rows');
  rows.innerHTML = '';

  if (filtered.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="7" class="empty">Belum ada data lisensi.</td>';
    rows.appendChild(row);
    return;
  }

  filtered.forEach(function (record) {
    const row = document.createElement('tr');

    const serialCell = cell(record.serial, 'code');
    // Serial Pro tampil otomatis: dibuat dari serial lisensi ini.
    const proLine = document.createElement('div');
    proLine.className = 'muted';
    proLine.style.fontSize = '10px';
    proLine.textContent = 'Pro ' + makeProSerial(record.serial);
    serialCell.appendChild(proLine);
    row.appendChild(serialCell);
    const expiryText = record.expiryLabel || monthsLabel(record.months);
    const left = daysLeft(record);
    row.appendChild(cell(
      left !== null && left <= 30 ? expiryText + ' (' + left + ' hari)' : expiryText
    ));
    row.appendChild(cell(record.buyer || '-'));
    row.appendChild(cell(record.store || '-'));

    const statusCell = document.createElement('td');
    const tag = document.createElement('span');
    tag.className = 'tag ' + (record.sold ? 'sold' : 'unsold');
    tag.textContent = record.sold ? 'Terjual' : 'Belum terjual';
    statusCell.appendChild(tag);
    row.appendChild(statusCell);

    row.appendChild(cell(record.sold ? money(record.price) : '-'));

    const actions = document.createElement('td');
    actions.appendChild(tinyButton('Salin', function () { copy(record.serial); }));
    actions.appendChild(tinyButton('WA', function () { openWhatsApp(record); }));
    actions.appendChild(tinyButton('Sheet', function () {
      if (sendToSheet(record)) toast('Catatan terkirim ke Sheet');
      renderList();
    }));
    actions.appendChild(tinyButton(record.sold ? 'Batal jual' : 'Terjual', function () {
      record.sold = !record.sold;
      if (record.sold && !record.soldAt) record.soldAt = today();
      saveRecords();
      renderList();
    }));
    actions.appendChild(tinyButton('Hapus', function () {
      records = records.filter(function (item) { return item.serial !== record.serial; });
      saveRecords();
      renderList();
    }, 'danger'));
    row.appendChild(actions);

    rows.appendChild(row);
  });
}

function stat(label, value) {
  return '<div class="stat"><span>' + label + '</span><b>' + value + '</b></div>';
}

function cell(text, tag) {
  const element = document.createElement('td');
  if (tag === 'code') {
    const code = document.createElement('code');
    code.textContent = text;
    element.appendChild(code);
  } else {
    element.textContent = text;
  }
  return element;
}

function tinyButton(label, onClick, extra) {
  const button = document.createElement('button');
  button.className = 'tiny ghost' + (extra ? ' ' + extra : '');
  button.textContent = label;
  button.style.marginRight = '4px';
  button.onclick = onClick;
  return button;
}

// -------------------------------------------------------------------- aksi

function generate() {
  const months = Number($('months').value);
  const count = Math.min(Math.max(Number($('count').value) || 1, 1), 50);
  const buyer = $('buyer').value.trim();
  const phone = $('phone').value.trim();
  const store = $('store').value.trim();
  const storeCode = $('store-code').value.trim().toUpperCase();
  const price = Number($('price').value) || 0;
  const note = $('note').value.trim();
  const label = expiryLabel(months);

  generated = [];

  for (let index = 0; index < count; index++) {
    const record = {
      serial: makeSerial(months),
      months: months,
      expiryLabel: label,
      buyer: buyer,
      phone: phone,
      store: store,
      storeCode: storeCode,
      price: price,
      note: note,
      sold: false,
      sent: false,
      soldAt: '',
      createdAt: today()
    };
    generated.push(record);
    records.unshift(record);
  }

  saveRecords();
  renderResult();
  toast(count + ' lisensi dibuat');
}

function copyAll() {
  if (generated.length === 0) return;
  copy(generated.map(function (record) { return record.serial; }).join('\n'));
}

function print(recordsToPrint) {
  const area = $('print-area');
  area.innerHTML = '';

  recordsToPrint.forEach(function (record) {
    const card = document.createElement('div');
    card.className = 'print-card';
    card.innerHTML =
      '<h3>KALYSPOS</h3>' +
      '<span class="serial">' + record.serial + '</span>' +
      '<p>Masa aktif: ' + (record.expiryLabel || monthsLabel(record.months)) + '</p>' +
      '<p>Toko: ' + (record.store || record.buyer || '-') + '</p>' +
      '<p>Cara aktivasi: buka KalysPOS, masukkan serial di layar aktivasi. ' +
      'Serial boleh dipakai di beberapa HP kasir toko ini.</p>' +
      '<p>Simpan kartu ini. Lisensi tidak bisa dipindahkan ke toko lain.</p>';
    area.appendChild(card);
  });

  window.print();
}

function exportCsv() {
  const header = ['serial', 'masa', 'berlaku_sampai', 'pembeli', 'toko', 'harga', 'terjual', 'tanggal_jual', 'catatan', 'dibuat'];
  const lines = [header.join(',')];

  records.forEach(function (record) {
    lines.push([
      record.serial,
      monthsLabel(record.months),
      record.expiryLabel || '',
      csv(record.buyer),
      csv(record.store),
      Number(record.price) || 0,
      record.sold ? 'ya' : 'belum',
      record.soldAt || '',
      csv(record.note),
      record.createdAt || ''
    ].join(','));
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'kalyspos-lisensi-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
  toast('CSV diunduh');
}

function csv(value) {
  const text = String(value || '');
  if (text.indexOf(',') < 0 && text.indexOf('"') < 0) return text;
  return '"' + text.replace(/"/g, '""') + '"';
}

function importCsv(file) {
  const reader = new FileReader();
  reader.onload = function () {
    try {
      const lines = String(reader.result).split(/\r?\n/).filter(function (line) {
        return line.trim().length > 0;
      });
      let added = 0;

      lines.slice(1).forEach(function (line) {
        const parts = line.split(',');
        const serial = normalize(parts[0]).replace(/[^A-Z0-9]/g, '');
        if (serial.length !== 10 || serial.indexOf('KP') !== 0) return;
        if (!verify(serial).ok) return;
        if (records.some(function (record) { return record.serial === serial; })) return;

        records.unshift({
          serial: serial,
          months: parts[1] === 'Seumur hidup' ? 0 : Number(String(parts[1]).replace(/\D/g, '')) || 12,
          expiryLabel: parts[2] || '',
          buyer: parts[3] || '',
          store: parts[4] || '',
          price: Number(parts[5]) || 0,
          sold: parts[6] === 'ya',
          soldAt: parts[7] || '',
          note: parts[8] || '',
          createdAt: parts[9] || today()
        });
        added++;
      });

      saveRecords();
      renderList();
      toast(added + ' lisensi diimpor');
    } catch (error) {
      toast('File CSV tidak terbaca');
    }
  };
  reader.readAsText(file);
}

function verifyInput() {
  const result = verify($('verify-input').value);
  const box = $('verify-result');
  box.hidden = false;

  if (!result.ok) {
    box.className = 'verify-result bad';
    box.innerHTML = '<b>Tidak valid</b><br>' + result.reason;
    return;
  }

  if (result.lifetime) {
    box.className = 'verify-result ok';
    box.innerHTML = '<b>Valid</b><br>Masa aktif: seumur hidup.';
    return;
  }

  if (result.expired) {
    box.className = 'verify-result bad';
    box.innerHTML = '<b>Valid, tetapi sudah berakhir</b><br>Berakhir: ' + result.label +
      '<br>Perpanjang dengan serial baru dari License Studio.';
    return;
  }

  box.className = 'verify-result ok';
  box.innerHTML = '<b>Valid</b><br>Aktif sampai: ' + result.label;
}

// ------------------------------------------------------------------- pro
/* Serial Pro 6 karakter, sama persis dengan ProLicense.kt di aplikasi:
 *   - Dihitung dari serial lisensi 10 karakter (KPXXXXYMCC), jadi terhubung.
 *   - Tidak memakai SATU PUN huruf/angka yang ada di serial lisensi: semua
 *     karakternya diambil dari alfabet yang tersisa.
 *   - Ditampilkan dengan awalan "KPRO-" hanya sebagai penanda di studio.
 * Pemilik serial lisensi saja tidak bisa memakai kode Pro lisensi lain.
 */

const PRO_SALT = 'KALYSPRO-';
let proSerial = '';

function proPlain(value) {
  return normalize(value).replace(/[^A-Z0-9]/g, '');
}

/** Serial Pro 6 karakter dari serial lisensi; tidak ada karakter yang sama. */
function makeProSerial(licenseSerial) {
  const text = proPlain(licenseSerial);
  if (text.length !== 10) return '';
  const pool = [];
  for (let index = 0; index < ALPHABET.length; index++) {
    const character = ALPHABET.charAt(index);
    if (text.indexOf(character) < 0) pool.push(character);
  }
  if (pool.length === 0) return '';

  let hash = 216613;
  const core = PRO_SALT + text;
  for (let index = 0; index < core.length; index++) {
    hash = (hash * 33 + core.charCodeAt(index)) % 1048573;
  }

  let state = hash;
  let out = '';
  for (let index = 0; index < 6; index++) {
    out += pool[state % pool.length];
    state = (Math.floor(state / pool.length) + hash + 977) % 1048573;
  }
  return out;
}

function verifyPro(serial, licenseSerial) {
  const license = proPlain(licenseSerial);
  if (license.length !== 10 || license.indexOf('KP') !== 0) {
    return { ok: false, reason: 'Isi serial lisensi 10 karakter (KPXXXXXXXX).' };
  }
  const expected = makeProSerial(license);
  if (!expected) {
    return { ok: false, reason: 'Serial Pro tidak bisa dibuat dari serial lisensi itu.' };
  }
  const text = proPlain(serial).replace(/^KPRO/, '');
  if (text === expected) return { ok: true, store: expected };
  return { ok: false, reason: 'Serial Pro tidak cocok dengan serial lisensi itu.' };
}

function renderPro() {
  const list = $('pro-result');
  list.innerHTML = '';
  if (!proSerial) {
    $('pro-result-hint').textContent = 'Belum ada serial Pro dibuat.';
    $('pro-result-actions').hidden = true;
    return;
  }
  $('pro-result-hint').textContent =
    'Serial Pro 6 karakter (tanpa karakter dari serial lisensi): ' + proSerial + '.';
  $('pro-result-actions').hidden = false;

  const row = document.createElement('div');
  row.className = 'serial';

  const code = document.createElement('code');
  code.textContent = proSerial;

  const tag = document.createElement('span');
  tag.className = 'tag sold';
  tag.textContent = 'Pro';

  row.appendChild(code);
  row.appendChild(tag);
  list.appendChild(row);
}

function proMessage(license) {
  const lines = [];
  lines.push('Halo ' + ($('pro-buyer').value.trim() || 'kak') +
    ', serial Pro KalysPOS sudah siap.');
  lines.push('');
  lines.push('Serial Pro (6 karakter): ' + proSerial);
  lines.push('Terhubung dengan serial lisensi ' + license + '.');
  lines.push('');
  lines.push('Cara aktivasi:');
  lines.push('1. Buka KalysPOS > Pengaturan > Struk.');
  lines.push('2. Nyalakan "Sembunyikan Powered by KalysPOS".');
  lines.push('3. Masukkan serial Pro 6 karakter di atas, lalu tekan Aktifkan Pro.');
  lines.push('');
  lines.push('Kode Pro hanya berlaku untuk serial lisensi ini, tidak memakai satu ' +
    'karakter pun dari serial lisensi, dan tidak mengubah masa aktif lisensi.');
  return lines.join('\n');
}

function generatePro() {
  const license = proPlain($('pro-store').value);
  if (license.length !== 10 || license.indexOf('KP') !== 0) {
    toast('Isi serial lisensi 10 karakter, mis. KPABCDL7XY');
    return;
  }
  proSerial = makeProSerial(license);
  renderPro();
  toast('Serial Pro dibuat: ' + proSerial);
}

function verifyProInput() {
  const result = verifyPro(
    $('pro-verify-input').value,
    $('pro-verify-license').value,
  );
  const box = $('pro-verify-result');
  box.hidden = false;

  if (!result.ok) {
    box.className = 'verify-result bad';
    box.innerHTML = '<b>Tidak valid</b><br>' + result.reason;
    return;
  }

  box.className = 'verify-result ok';
  box.innerHTML = '<b>Valid</b><br>Serial Pro 6 karakter: ' + result.store +
    '.<br>Bisa dipakai untuk menyembunyikan tagline struk.';
}

// ------------------------------------------------------------------- mulai

document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('.tab').forEach(function (button) {
    button.addEventListener('click', function () {
      switchTab(button.dataset.tab);
    });
  });

  $('generate').addEventListener('click', generate);
  $('clear-result').addEventListener('click', function () {
    generated = [];
    renderResult();
  });
  $('copy-all').addEventListener('click', copyAll);
  $('print-result').addEventListener('click', function () {
    print(generated);
  });

  $('search').addEventListener('input', renderList);
  $('status-filter').addEventListener('change', renderList);
  $('export').addEventListener('click', exportCsv);
  $('import-button').addEventListener('click', function () {
    $('import').click();
  });
  $('import').addEventListener('change', function (event) {
    const file = event.target.files && event.target.files[0];
    if (file) importCsv(file);
    event.target.value = '';
  });
  $('print-list').addEventListener('click', function () {
    print(records.slice(0, 60));
  });

  $('verify').addEventListener('click', verifyInput);
  $('verify-input').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') verifyInput();
  });

  $('sheet-url').value = settings.sheetUrl;
  $('sheet-secret').value = settings.secret;
  $('apk-url').value = settings.apkUrl;

  $('save-settings').addEventListener('click', function () {
    settings = {
      sheetUrl: $('sheet-url').value.trim(),
      secret: $('sheet-secret').value.trim(),
      apkUrl: $('apk-url').value.trim()
    };
    saveSettings();
    toast('Setelan disimpan');
  });

  $('send-all').addEventListener('click', sendAll);

  $('pro-generate').addEventListener('click', generatePro);
  $('pro-store').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') generatePro();
  });
  $('pro-clear').addEventListener('click', function () {
    proSerial = '';
    renderPro();
  });
  $('pro-copy').addEventListener('click', function () {
    if (proSerial) copy(proSerial);
  });
  $('pro-wa').addEventListener('click', function () {
    if (!proSerial) return;
    const text = encodeURIComponent(proMessage(proPlain($('pro-store').value)));
    const digits = String($('pro-phone').value || '').replace(/\D/g, '');
    const number = digits.indexOf('0') === 0 ? '62' + digits.slice(1) : digits;
    window.open(
      number ? 'https://wa.me/' + number + '?text=' + text : 'https://wa.me/?text=' + text,
      '_blank'
    );
  });
  $('pro-verify').addEventListener('click', verifyProInput);
  $('pro-verify-input').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') verifyProInput();
  });

  renderResult();
  renderList();
  renderPro();
});
