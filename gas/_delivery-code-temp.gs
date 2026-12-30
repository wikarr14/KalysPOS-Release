/**
 * KalysPOS — Pengiriman Lisensi Otomatis (Google Sheet + Apps Script)
 *
 * Alur:
 * 1. Pembeli membayar di Lynk.id (atau kanal lain).
 * 2. Pembeli membuka URL Web App (/exec), mengisi nama, email, kode pesanan.
 * 3. Script membuat serial unik (format sama dengan aplikasi KalysPOS),
 *    mencatat pesanan di Google Sheet, lalu mengirim email template lewat Gmail.
 *
 * Pasang:
 * 1. Buat Google Sheet baru, buka Extensions > Apps Script, tempel file ini.
 * 2. Tempel appsscript.json (Project Settings > tampilkan manifest).
 * 3. Jalankan fungsi setupSheet() sekali, atau lewat menu KalysPOS > Siapkan Sheet.
 * 4. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * 5. Tempel URL /exec di email produk Lynk.id, lalu isi Pengaturan.
 */

var APP_NAME = 'KalysPOS';
/** Kosongkan untuk script yang menempel pada Sheet; isi ID Sheet bila script berdiri sendiri. */
var SPREADSHEET_ID = '';
var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
var LINK_SHEET_TEMPLATE =
  'https://docs.google.com/spreadsheets/d/1a6rN42kRQ55FANUnmt5pz1HYyzMdV-ECwMDTrjUKUTE/copy';
var LINK_PANDUAN_PDF =
  'https://cdn.jsdelivr.net/gh/wikarr14/KalysPOS-Release@main/gas/Panduan-Pembeli-KalysPOS.pdf';
var LINK_SHEET_LAMA_IDS = [
  'ID_TEMPLATE',
  '1vUerG8b9vuR8xHdTej_Lx2VrfPsa6Zas8bvI3dMNWr0',
  '1bUUrRu_w3rR96PMDlhO397GUouk8NKdsfScMlZ8Ajcg',
  '1fJiJwU2ONEb7GHwA-gL0P5zdKoyxaHjLgg4ymeCVkNs'
];
var LINK_PANDUAN_LAMA_IDS = [
  '1NW04dUlBeC1vwNLrJiE-q69kIKokmIhT',
  '1bdtrAkW3-EBCEe_N-cK2OrF8c5iUiQll',
  '1W57aXPxL5nxHBhMm5QRdfE5m9vSgZhSt'
];
var EMAIL_TEMPLATE_MARKER = 'kalyspos-email-v4';
var CONFIG_DEFAULTS = {
  NAMA_DEVELOPER: 'KalysPOS',
  EMAIL_PENGIRIM: '',
  LINK_APK: 'https://contoh.com/kalyspos.apk',
  LINK_SHEET: LINK_SHEET_TEMPLATE,
  LINK_PANDUAN: LINK_PANDUAN_PDF,
  MASA_AKTIF_DEFAULT: '0',
  WAJIB_KODE_TERDAFTAR: 'tidak',
  SUBJEK_EMAIL: 'Pembayaran Berhasil — Lisensi KalysPOS Anda',
  URL_LOGO: '',
  URL_HEADER: '',
  TOKEN_WEBHOOK: ''
};
var DEFAULT_LOGO_URL =
  'https://raw.githubusercontent.com/wikarr14/KalysPOS-Release/main/iklan/logo.png';
var HELPER_EMAIL = 'kalyspos@gmail.com';
var ORDER_HEADERS = [
  'waktu', 'nama', 'email', 'toko', 'kodePesanan', 'masaAktif',
  'serial', 'statusBayar', 'statusEmail', 'waktuKirim', 'catatan'
];
var CODE_HEADERS = [
  'kode', 'email', 'masaAktif', 'status', 'emailPembeli', 'serial', 'waktuPakai'
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('KalysPOS')
    .addItem('Siapkan Sheet', 'setupSheet')
    .addItem('Kirim Lisensi Manual', 'kirimLisensiManual')
    .addItem('Kirim Ulang Email', 'kirimUlangEmail')
    .addItem('Perbarui Template Email', 'resetEmailTemplate')
    .addItem('Tampilkan URL Klaim & Webhook', 'tampilkanUrl')
    .addItem('Petunjuk', 'petunjukPenggunaan')
    .addToUi();
}

// ------------------------------------------------------------- setup & menu

function setupSheet() {
  var ss = ssAktif_();
  ensureSetup_(ss);
  SpreadsheetApp.getUi().alert(
    'Sheet KalysPOS siap.\n\n' +
    'Tab dibuat: Pesanan, Pengaturan, Template, KodePesanan.\n\n' +
    'Langkah berikutnya:\n' +
    '1. Isi tab Pengaturan (LINK_APK, LINK_SHEET, LINK_PANDUAN, EMAIL_PENGIRIM).\n' +
    '2. Deploy > New deployment > Web app.\n' +
    '3. Execute as: Me, Who has access: Anyone.\n' +
    '4. Salin URL /exec, lalu tempel di produk Lynk.id.\n' +
    '5. Menu KalysPOS > Tampilkan URL Klaim & Webhook untuk URL lengkap.'
  );
}

function petunjukPenggunaan() {
  SpreadsheetApp.getUi().alert(
    'Cara memakai pengiriman lisensi KalysPOS:\n\n' +
    'A. Pembeli klaim sendiri:\n' +
    '   - Bagikan URL /exec (lihat menu Tampilkan URL Klaim & Webhook).\n' +
    '   - Pembeli mengisi nama, email, kode pesanan (dari email Lynk.id).\n' +
    '   - Serial dibuat & email template terkirim otomatis.\n\n' +
    'B. Kirim manual oleh penjual:\n' +
    '   - Menu KalysPOS > Kirim Lisensi Manual.\n' +
    '   - Isi email, nama, masa aktif (bulan; 0 = seumur hidup).\n\n' +
    'C. Opsional — kode pesanan Lynk.id:\n' +
    '   - Tempel daftar kode di tab KodePesanan (kolom kode, email opsional, masaAktif).\n' +
    '   - Jika WAJIB_KODE_TERDAFTAR diisi "ya", hanya kode di tab itu yang diterima.\n\n' +
    'D. Webhook Lynk.id (jika tersedia):\n' +
    '   - URL webhook = URL /exec + "?token=" + TOKEN_WEBHOOK.\n' +
    '   - Payload minimal berisi email dan order_id (nama opsional).\n\n' +
    'Kuota Gmail: ±100 email/hari (Gmail biasa), ±1.500/hari (Workspace).'
  );
}

function tampilkanUrl() {
  ensureSetup_(ssAktif_());
  var cfg = getConfig_();
  var url = '';
  try {
    url = ScriptApp.getService().getUrl() || '';
  } catch (err) {
    url = '';
  }
  var token = cfg.TOKEN_WEBHOOK || '';
  SpreadsheetApp.getUi().alert(
    'Token webhook: ' + token + '\n\n' +
    'URL Klaim Lisensi (/exec):\n' +
    'Buka Deploy > Manage deployments, salin Web app URL yang aktif (berakhiran /exec). ' +
    'Jika ada beberapa deployment, pakai yang paling baru / tidak diarsipkan.\n' +
    (url ? '\nURL dari script: ' + url : '') + '\n\n' +
    'URL Webhook (jika Lynk.id mendukung webhook):\n' +
    '<URL Web App aktif>?token=' + token + '\n\n' +
    'Halaman klaim memakai form sederhana: nama, email, kode pesanan.'
  );
}

function resetEmailTemplate() {
  var ss = ssAktif_();
  ensureSetup_(ss);
  ss.getSheetByName('Template').getRange(2, 1).setValue(DEFAULT_EMAIL_TEMPLATE);
  SpreadsheetApp.getUi().alert(
    'Template email berhasil diperbarui ke versi terbaru ' +
    '(desain modern, database KalysPOS V2 - Database Kasir, panduan PDF, serial Pro, logo, dan header).'
  );
}

function kirimLisensiManual() {
  var ui = SpreadsheetApp.getUi();
  ensureSetup_(ssAktif_());
  var emailResp = ui.prompt('Kirim Lisensi Manual', 'Email pembeli:', ui.ButtonSet.OK_CANCEL);
  if (emailResp.getSelectedButton() !== ui.Button.OK) return;
  var email = normalizeEmail_(emailResp.getResponseText());
  if (!email || email.indexOf('@') < 0) {
    ui.alert('Email tidak valid.');
    return;
  }
  var nameResp = ui.prompt('Kirim Lisensi Manual', 'Nama pembeli:', ui.ButtonSet.OK_CANCEL);
  if (nameResp.getSelectedButton() !== ui.Button.OK) return;
  var name = nameResp.getResponseText().trim() || 'Pembeli';
  var monthsResp = ui.prompt(
    'Kirim Lisensi Manual',
    'Masa aktif (bulan). Isi 0 untuk seumur hidup:',
    ui.ButtonSet.OK_CANCEL
  );
  if (monthsResp.getSelectedButton() !== ui.Button.OK) return;
  var months = parseInt(monthsResp.getResponseText(), 10);
  if (isNaN(months)) months = defaultMonths_(getConfig_());
  var result = klaimInternal_(name, email, 'manual-' + Utilities.getUuid().slice(0, 8), {
    source: 'manual',
    months: months,
    statusBayar: 'manual',
    sendIfExisting: true
  });
  if (!result.ok) {
    ui.alert('Gagal: ' + result.error);
    return;
  }
  ui.alert(
    'Lisensi dibuat.\n\nSerial: ' + result.serial +
    '\nSerial Pro: ' + makeProSerial_(result.serial) +
    '\nEmail: ' + email +
    '\nEmail terkirim: ' + (result.emailed ? 'ya' : 'belum (' + (result.message || result.error || '-') + ')')
  );
}

function kirimUlangEmail() {
  var ui = SpreadsheetApp.getUi();
  var resp = ui.prompt('Kirim Ulang Email', 'Email pembeli:', ui.ButtonSet.OK_CANCEL);
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  var email = normalizeEmail_(resp.getResponseText());
  var result = resendEmail_(email);
  if (!result.ok) {
    ui.alert('Gagal: ' + result.error);
    return;
  }
  ui.alert('Email lisensi dikirim ulang ke ' + email + ' (serial ' + result.serial + ').');
}

// --------------------------------------------------------------- public web

function doGet() {
  return HtmlService.createHtmlOutput(buildClaimPage_())
    .setTitle('Ambil Lisensi KalysPOS')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  try {
    ensureSetup_(ssAktif_());
    var cfg = getConfig_();
    var params = (e && e.parameter) || {};
    var body = {};
    if (e && e.postData && e.postData.contents) {
      try {
        body = JSON.parse(e.postData.contents);
      } catch (ignored) {
        body = {};
      }
    }
    var data = {};
    var k;
    for (k in params) data[k] = params[k];
    for (k in body) data[k] = body[k];
    var token = String(data.token || '').trim();
    if (!cfg.TOKEN_WEBHOOK || token !== cfg.TOKEN_WEBHOOK) {
      return json_({ ok: false, error: 'Token webhook tidak cocok.' });
    }
    var email = normalizeEmail_(
      data.email || data.customer_email || data.buyer_email ||
      data.pembeli_email || data.payer_email || ''
    );
    var name = String(
      data.name || data.customer_name || data.buyer_name ||
      data.nama || 'Pembeli'
    ).trim();
    var code = String(
      data.order_id || data.orderId || data.id || data.invoice ||
      data.reference || data.trx_id || ''
    ).trim();
    if (!email) return json_({ ok: false, error: 'Email pembeli tidak ada di payload.' });
    var existing = findOrderByCodeEmail_(code, email);
    if (existing) {
      return json_({ ok: true, serial: existing.serial, reused: true });
    }
    var months = parseInt(data.masaAktif, 10);
    if (isNaN(months)) months = defaultMonths_(cfg);
    var result = klaimInternal_(name || 'Pembeli', email, code || 'webhook-' + Date.now(), {
      source: 'webhook',
      months: months,
      statusBayar: 'terverifikasi'
    });
    return json_(result);
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/** Dipanggil halaman klaim lewat google.script.run. */
function klaimLisensi(input) {
  try {
    var data = input || {};
    return klaimInternal_(
      String(data.nama || '').trim(),
      normalizeEmail_(data.email || ''),
      String(data.kode || '').trim(),
      { source: 'form', sendIfExisting: true }
    );
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

function klaimInternal_(name, email, code, options) {
  options = options || {};
  if (!email || email.indexOf('@') < 1 || email.indexOf('.') < 0) {
    return { ok: false, error: 'Email belum valid.' };
  }
  if (!name) name = 'Pembeli';
  var codeText = String(code || '').trim().toUpperCase();
  if (!codeText) {
    return { ok: false, error: 'Kode pesanan wajib diisi (lihat email pembelian Lynk.id).' };
  }
  var ss = ssAktif_();
  ensureSetup_(ss);
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Sistem sedang sibuk, coba lagi sebentar.' };
  }
  try {
    var cfg = getConfig_();
    var orderSheet = ss.getSheetByName('Pesanan');
    var rows = orderSheet.getLastRow() > 1
      ? orderSheet.getRange(2, 1, orderSheet.getLastRow() - 1, ORDER_HEADERS.length).getValues()
      : [];
    // Satu email = satu serial. Jika sudah pernah klaim, kirim ulang serial yang sama.
    var existing = null;
    for (var i = rows.length - 1; i >= 0; i--) {
      if (normalizeEmail_(rows[i][2]) === email) {
        existing = {
          rowIndex: i + 2,
          nama: String(rows[i][1] || name),
          email: email,
          kode: String(rows[i][4] || ''),
          masaAktif: String(rows[i][5] || ''),
          serial: String(rows[i][6] || '')
        };
        break;
      }
    }
    if (existing && existing.serial) {
      if (options.sendIfExisting === false) {
        return { ok: true, serial: existing.serial, reused: true, emailed: false };
      }
      var monthsExisting = monthsFromLabel_(existing.masaAktif);
      var sentExisting = sendLicenseEmail_(existing.nama, existing.email, existing.serial, monthsExisting, existing.kode);
      updateOrderSend_(orderSheet, existing.rowIndex, sentExisting);
      return {
        ok: true,
        serial: existing.serial,
        reused: true,
        emailed: sentExisting.ok,
        message: sentExisting.ok
          ? 'Lisensi sudah pernah dibuat. Email berisi serial yang sama dikirim ulang.'
          : 'Lisensi sudah pernah dibuat, tetapi email gagal dikirim: ' + sentExisting.error
      };
    }

    // Kode pesanan: cari di tab KodePesanan bila ada.
    var codeSheet = ss.getSheetByName('KodePesanan');
    var codeRowIndex = -1;
    var codeRow = null;
    var codeRows = codeSheet.getLastRow() > 1
      ? codeSheet.getRange(2, 1, codeSheet.getLastRow() - 1, CODE_HEADERS.length).getValues()
      : [];
    for (var j = 0; j < codeRows.length; j++) {
      if (String(codeRows[j][0] || '').trim().toUpperCase() === codeText) {
        codeRowIndex = j + 2;
        codeRow = codeRows[j];
        break;
      }
    }
    var months = parseInt(options.months, 10);
    if (isNaN(months)) months = defaultMonths_(cfg);
    var statusBayar = options.statusBayar || 'cek admin';
    var note = '';

    if (codeRow) {
      var codeStatus = String(codeRow[3] || 'tersedia').trim().toLowerCase();
      var boundEmail = normalizeEmail_(codeRow[1] || '');
      var usedEmail = normalizeEmail_(codeRow[4] || '');
      if (codeStatus === 'terpakai') {
        if (usedEmail && usedEmail !== email) {
          return { ok: false, error: 'Kode pesanan ini sudah dipakai untuk email lain.' };
        }
        if (codeRow[5]) {
          return { ok: true, serial: String(codeRow[5]), reused: true, emailed: false };
        }
        return { ok: false, error: 'Kode pesanan sudah dipakai.' };
      }
      if (boundEmail && boundEmail !== email) {
        return { ok: false, error: 'Email tidak cocok dengan kode pesanan tersebut.' };
      }
      var rowMonths = parseInt(codeRow[2], 10);
      if (!isNaN(rowMonths)) months = rowMonths;
      statusBayar = 'terverifikasi';
    } else if (options.source !== 'webhook' && options.source !== 'manual' &&
               String(cfg.WAJIB_KODE_TERDAFTAR || '').trim().toLowerCase() === 'ya') {
      return { ok: false, error: 'Kode pesanan tidak ditemukan. Periksa kembali email pembelian Anda.' };
    } else {
      note = 'Kode belum terdaftar — mohon dicek admin.';
    }

    var serial = makeUniqueSerial_(ss, months);
    var label = masaLabel_(months);
    var waktu = nowText_();
    var newRow = [
      waktu, name, email, '', codeText, label, serial,
      statusBayar, '', '', note
    ];
    orderSheet.appendRow(newRow);
    var rowIndex = orderSheet.getLastRow();

    if (codeRow && codeRowIndex > 0) {
      codeSheet.getRange(codeRowIndex, 4, 1, 4).setValues([[
        'terpakai', email, serial, waktu
      ]]);
    }

    var sent = sendLicenseEmail_(name, email, serial, months, codeText);
    updateOrderSend_(orderSheet, rowIndex, sent);
    if (sent.ok) {
      return {
        ok: true,
        serial: serial,
        email: email,
        emailed: true,
        message: 'Lisensi berhasil dibuat. Email berisi serial dan tautan sudah dikirim ke ' + email + '.'
      };
    }
    return {
      ok: true,
      serial: serial,
      email: email,
      emailed: false,
      message: 'Lisensi dibuat, tetapi email gagal dikirim: ' + sent.error +
        '. Hubungi penjual dengan menyebut serial Anda.'
    };
  } finally {
    lock.releaseLock();
  }
}

// ------------------------------------------------------------------ helpers

function ensureSetup_(ss) {
  ensureTable_(ss, 'Pesanan', ORDER_HEADERS);
  ensureTable_(ss, 'KodePesanan', CODE_HEADERS);
  ensureTable_(ss, 'Pengaturan', ['kunci', 'nilai']);
  var templateSheet = ss.getSheetByName('Template');
  if (!templateSheet) templateSheet = ss.insertSheet('Template');
  if (templateSheet.getLastRow() === 0) {
    templateSheet.getRange(1, 1).setValue('templateHtml').setFontWeight('bold');
    templateSheet.getRange(2, 1).setValue(DEFAULT_EMAIL_TEMPLATE);
    templateSheet.setColumnWidth(1, 700);
    templateSheet.getRange(2, 1).setWrap(true);
  }
  ensureDefaults_(ss);
}

function ensureTable_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function ensureDefaults_(ss) {
  var sh = ss.getSheetByName('Pengaturan');
  var existing = {};
  if (sh.getLastRow() > 1) {
    var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
    for (var i = 0; i < rows.length; i++) {
      existing[String(rows[i][0] || '').trim()] = true;
    }
  }
  var toAdd = [];
  for (var key in CONFIG_DEFAULTS) {
    if (existing[key]) continue;
    var value = CONFIG_DEFAULTS[key];
    if (key === 'TOKEN_WEBHOOK' && !value) {
      value = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    }
    toAdd.push([key, value]);
  }
  if (toAdd.length > 0) {
    sh.getRange(sh.getLastRow() + 1, 1, toAdd.length, 2).setValues(toAdd);
  }
  upgradeConfigLinks_(sh);
}

/** Ganti tautan bawaan lama yang sudah tidak berlaku (template database & PDF panduan lama). */
function upgradeConfigLinks_(sh) {
  if (!sh || sh.getLastRow() <= 1) return;
  var range = sh.getRange(2, 1, sh.getLastRow() - 1, 2);
  var values = range.getValues();
  var changed = false;
  for (var i = 0; i < values.length; i++) {
    var key = String(values[i][0] || '').trim();
    var value = String(values[i][1] || '').trim();
    if (key === 'LINK_SHEET' && isTautanLama_(value, LINK_SHEET_LAMA_IDS)) {
      values[i][1] = LINK_SHEET_TEMPLATE;
      changed = true;
    } else if (key === 'LINK_PANDUAN' && isTautanLama_(value, LINK_PANDUAN_LAMA_IDS)) {
      values[i][1] = LINK_PANDUAN_PDF;
      changed = true;
    }
  }
  if (changed) range.setValues(values);
}

function isTautanLama_(value, ids) {
  if (!value) return true;
  var text = String(value);
  for (var i = 0; i < ids.length; i++) {
    if (text.indexOf(ids[i]) >= 0) return true;
  }
  return false;
}

function getConfig_() {
  var sh = ssAktif_().getSheetByName('Pengaturan');
  var cfg = {};
  for (var key in CONFIG_DEFAULTS) cfg[key] = CONFIG_DEFAULTS[key];
  if (sh && sh.getLastRow() > 1) {
    var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
    for (var i = 0; i < rows.length; i++) {
      var name = String(rows[i][0] || '').trim();
      if (name) cfg[name] = String(rows[i][1] == null ? '' : rows[i][1]).trim();
    }
  }
  if (!cfg.TOKEN_WEBHOOK) {
    cfg.TOKEN_WEBHOOK = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    // Simpan agar token webhook tidak berubah setiap permintaan.
    try {
      if (sh) {
        sh.getRange(sh.getLastRow() + 1, 1, 1, 2)
          .setValues([['TOKEN_WEBHOOK', cfg.TOKEN_WEBHOOK]]);
      }
    } catch (ignored) {}
  }
  return cfg;
}

function makeUniqueSerial_(ss, months) {
  var sh = ss.getSheetByName('Pesanan');
  var used = {};
  if (sh.getLastRow() > 1) {
    var serials = sh.getRange(2, 7, sh.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < serials.length; i++) {
      used[String(serials[i][0] || '').trim().toUpperCase()] = true;
    }
  }
  for (var attempt = 0; attempt < 50; attempt++) {
    var serial = makeSerial_(months);
    if (!used[serial]) return serial;
  }
  return makeSerial_(months);
}

function makeSerial_(months) {
  var storeCode = group4_();
  var active = expiryCode_(months);
  return 'KP' + storeCode + active + checksum2_(storeCode + active);
}

function checksumHash_(core) {
  var hash = 216613;
  for (var i = 0; i < core.length; i++) {
    hash = (hash * 33 + core.charCodeAt(i)) % 1048573;
  }
  return hash;
}

function checksum2_(core) {
  var hash = checksumHash_(core);
  return ALPHABET.charAt(hash % 32) + ALPHABET.charAt(Math.floor(hash / 32) % 32);
}

function group4_() {
  var text = '';
  for (var i = 0; i < 4; i++) {
    text += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
  }
  return text;
}

function expiryCode_(months) {
  if (!months || months <= 0) return 'L0';
  var date = new Date();
  date.setMonth(date.getMonth() + months);
  var yearDigit = String(date.getFullYear() % 10);
  return yearDigit + ALPHABET.charAt(date.getMonth());
}

function masaLabel_(months) {
  return (!months || months <= 0) ? 'Seumur hidup' : months + ' bulan';
}

/** Masa aktif bawaan: 0 (seumur hidup) kecuali diatur lain di Pengaturan. */
function defaultMonths_(cfg) {
  var raw = cfg && cfg.MASA_AKTIF_DEFAULT != null ? String(cfg.MASA_AKTIF_DEFAULT).trim() : '';
  if (raw === '') return 0;
  var value = parseInt(raw, 10);
  return isNaN(value) || value < 0 ? 0 : value;
}

function monthsFromLabel_(label) {
  var text = String(label || '').trim().toLowerCase();
  if (!text || text.indexOf('seumur') >= 0) return 0;
  var n = parseInt(text, 10);
  return isNaN(n) ? 12 : n;
}

function normalizeEmail_(value) {
  return String(value || '').trim().toLowerCase();
}

function nowText_() {
  var zone = 'Asia/Jakarta';
  try {
    zone = ssAktif_().getSpreadsheetTimeZone() || zone;
  } catch (ignored) {}
  return Utilities.formatDate(new Date(), zone, 'dd/MM/yyyy HH:mm');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Sheet tujuan: container-bound, atau Sheet dari SPREADSHEET_ID / Script Property SPREADSHEET_ID. */
function ssAktif_() {
  if (SPREADSHEET_ID) return SpreadsheetApp.openById(SPREADSHEET_ID);
  try {
    var aktif = SpreadsheetApp.getActiveSpreadsheet();
    if (aktif) return aktif;
  } catch (ignored) {}
  var id = '';
  try {
    id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || '';
  } catch (ignored2) {}
  if (id) return SpreadsheetApp.openById(id);
  return SpreadsheetApp.getActiveSpreadsheet();
}

function findOrderByCodeEmail_(code, email) {
  var ss = ssAktif_();
  if (!ss.getSheetByName('Pesanan')) return null;
  var sh = ss.getSheetByName('Pesanan');
  if (sh.getLastRow() <= 1) return null;
  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, ORDER_HEADERS.length).getValues();
  var codeText = String(code || '').trim().toUpperCase();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][4] || '').trim().toUpperCase() === codeText &&
        normalizeEmail_(rows[i][2]) === email) {
      return { nama: String(rows[i][1]), email: email, serial: String(rows[i][6]) };
    }
  }
  return null;
}

function updateOrderSend_(sheet, rowIndex, sent) {
  sheet.getRange(rowIndex, 9).setValue(sent.ok ? 'terkirim' : 'gagal');
  sheet.getRange(rowIndex, 10).setValue(sent.ok ? nowText_() : '');
  if (!sent.ok) {
    var current = String(sheet.getRange(rowIndex, 11).getValue() || '');
    var note = 'Gagal kirim: ' + sent.error;
    sheet.getRange(rowIndex, 11).setValue(current ? current + ' | ' + note : note);
  }
}

function resendEmail_(email) {
  if (!email) return { ok: false, error: 'Email kosong.' };
  var ss = ssAktif_();
  ensureSetup_(ss);
  var sh = ss.getSheetByName('Pesanan');
  if (sh.getLastRow() <= 1) return { ok: false, error: 'Belum ada pesanan.' };
  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, ORDER_HEADERS.length).getValues();
  for (var i = rows.length - 1; i >= 0; i--) {
    if (normalizeEmail_(rows[i][2]) === email) {
      var name = String(rows[i][1] || 'Pembeli');
      var serial = String(rows[i][6] || '');
      var months = monthsFromLabel_(rows[i][5]);
      var orderCode = String(rows[i][4] || '');
      if (!serial) continue;
      var sent = sendLicenseEmail_(name, email, serial, months, orderCode);
      updateOrderSend_(sh, i + 2, sent);
      if (!sent.ok) return { ok: false, error: sent.error };
      return { ok: true, serial: serial };
    }
  }
  return { ok: false, error: 'Email tidak ditemukan di tab Pesanan.' };
}

function makeProSerial_(licenseSerial) {
  var text = String(licenseSerial || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (text.length !== 10) return '';
  var used = {};
  for (var i = 0; i < text.length; i++) used[text.charAt(i)] = true;
  var pool = [];
  for (var j = 0; j < ALPHABET.length; j++) {
    var ch = ALPHABET.charAt(j);
    if (!used[ch]) pool.push(ch);
  }
  if (pool.length === 0) return '';
  var hash = 216613;
  var core = 'KALYSPRO-' + text;
  for (var k = 0; k < core.length; k++) {
    hash = (hash * 33 + core.charCodeAt(k)) % 1048573;
  }
  var state = hash;
  var out = '';
  for (var n = 0; n < 6; n++) {
    out += pool[state % pool.length];
    state = (Math.floor(state / pool.length) + hash + 977) % 1048573;
  }
  return out;
}

function sendLicenseEmail_(name, email, serial, months, orderCode) {
  try {
    var cfg = getConfig_();
    var template = getEmailTemplate_();
    var vars = {
      nama: escapeHtml_(name || 'Pembeli'),
      email: escapeHtml_(email),
      serial: escapeHtml_(serial),
      masaAktif: escapeHtml_(masaLabel_(months)),
      linkApk: escapeAttr_(cfg.LINK_APK),
      linkSheet: escapeAttr_(cfg.LINK_SHEET),
      linkPanduan: escapeAttr_(cfg.LINK_PANDUAN),
      namaDeveloper: escapeHtml_(cfg.NAMA_DEVELOPER || 'KalysPOS'),
      tahun: String(new Date().getFullYear()),
      headerLogo: headerLogoHtml_(cfg),
      headerBlock: headerBlockHtml_(cfg),
      tombolPanduan: cfg.LINK_PANDUAN
        ? '<tr><td style="padding:0 28px 10px"><a href="' + escapeAttr_(cfg.LINK_PANDUAN) +
          '" style="display:block;text-align:center;background:#e7f3ec;color:#0c5b3b;' +
          'text-decoration:none;font-weight:700;font-size:14px;padding:12px 16px;' +
          'border-radius:10px;border:1px solid #b9d6c5">Buka Panduan Lengkap KalysPOS (PDF)</a></td></tr>'
        : '',
      order_id: escapeHtml_(orderCode || '-'),
      license_key: escapeHtml_(serial),
      serial_pro: escapeHtml_(makeProSerial_(serial) || '-'),
      download_apk: linkButtonHtml_(cfg.LINK_APK, 'Unduh Aplikasi KalysPOS (APK)', true),
      database_link: linkButtonHtml_(cfg.LINK_SHEET, 'Salin Database Google Sheet', false),
      guide_link: linkButtonHtml_(cfg.LINK_PANDUAN, 'Buka Panduan Instalasi & Penggunaan', false)
    };
    var html = template;
    for (var key in vars) {
      html = html.split('{{' + key + '}}').join(vars[key]);
    }
    // Template yang tersimpan di Sheet bisa lebih lama dari kode Apps Script.
    // Tambahkan informasi PIN pada email lama tanpa menimpa template kustom.
    var lowerHtml = html.toLowerCase();
    if (lowerHtml.indexOf('pin awal kasir') < 0 ||
        lowerHtml.indexOf('pin owner awal') < 0 || html.indexOf('1234') < 0 ||
        html.indexOf('1111') < 0) {
      var pinNotice = '<div style="margin:14px 26px;padding:13px 15px;background:#f2faf6;' +
        'border:1px solid #cfe6da;border-radius:12px;font-size:13px;line-height:1.65;' +
        'color:#3b5347"><b style="color:#0b4a31">PIN AWAL KASIR &amp; OWNER</b><br>' +
        'PIN owner awal: <b>1234</b> • PIN akun Kasir awal: <b>1111</b>.' +
        '<br>Segera ganti keduanya sebelum digunakan dan jangan bagikan PIN owner.</div>';
      html = /<\/body>/i.test(html)
        ? html.replace(/<\/body>/i, pinNotice + '</body>')
        : html + pinNotice;
    }
    var options = {
      to: email,
      subject: cfg.SUBJEK_EMAIL || CONFIG_DEFAULTS.SUBJEK_EMAIL,
      htmlBody: html,
      name: cfg.NAMA_DEVELOPER || 'KalysPOS'
    };
    if (cfg.EMAIL_PENGIRIM && cfg.EMAIL_PENGIRIM.indexOf('@') > 0) {
      options.replyTo = cfg.EMAIL_PENGIRIM;
    }
    MailApp.sendEmail(options);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

function getEmailTemplate_() {
  var ss = ssAktif_();
  var sh = ss.getSheetByName('Template');
  if (sh && sh.getLastRow() >= 2) {
    var text = String(sh.getRange(2, 1).getValue() || '');
    var hasHtml = text.indexOf('<') >= 0 && text.indexOf('{{') >= 0;
    var legacy = text.indexOf('Lisensi &amp; Tautan Aplikasi Kasir Anda') >= 0 ||
      text.indexOf('Lisensi & Tautan Aplikasi Kasir Anda') >= 0;
    var outdated = text.indexOf(EMAIL_TEMPLATE_MARKER) < 0 &&
      (text.indexOf('Terima kasih telah memilih') >= 0 ||
        text.indexOf('Salin Database Google Sheet') >= 0);
    if (hasHtml && !legacy && !outdated) return text;
    // Template bawaan versi lama: perbarui otomatis ke versi terbaru.
    try {
      sh.getRange(2, 1).setValue(DEFAULT_EMAIL_TEMPLATE);
    } catch (ignored) {}
  }
  return DEFAULT_EMAIL_TEMPLATE;
}

function headerLogoHtml_(cfg) {
  var url = (cfg.URL_LOGO || '').trim() || DEFAULT_LOGO_URL;
  return '<img src="' + escapeAttr_(url) +
    '" alt="KalysPOS" width="130" style="display:block;border:0;height:auto;margin:0 auto 8px;' +
    'background:#ffffff;border-radius:18px;padding:8px">';
}

function headerBlockHtml_(cfg) {
  var headerUrl = (cfg.URL_HEADER || '').trim();
  if (headerUrl) {
    return '<img src="' + escapeAttr_(headerUrl) +
      '" alt="KalysPOS" width="600" style="display:block;width:100%;max-width:600px;' +
      'height:auto;border:0;margin:0">';
  }
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" ' +
    'style="background:#0b5a39">' +
    '<tr><td style="padding:26px 24px 22px;text-align:center">' +
    headerLogoHtml_(cfg) +
    '<div style="font-size:28px;font-weight:800;letter-spacing:1px;color:#ffffff">KALYSPOS</div>' +
    '<div style="font-size:14px;font-weight:700;color:#bff38a;margin-top:5px">' +
    'Mudah, Cepat, Terarah!</div>' +
    '</td></tr></table>';
}

function linkButtonHtml_(url, label, primary) {
  var href = String(url || '').trim();
  if (!href) return '';
  var bg = primary ? '#0c6b46' : '#ffffff';
  var color = primary ? '#ffffff' : '#0c5b3b';
  var border = primary ? '1px solid #0c6b46' : '1px solid #b9d6c5';
  return '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:2px 0 8px">' +
    '<tr><td style="border-radius:12px;background:' + bg + ';border:' + border + '">' +
    '<a href="' + escapeAttr_(href) + '" style="display:inline-block;padding:12px 22px;' +
    'font-family:Arial,Helvetica,sans-serif;font-size:13.5px;font-weight:700;color:' + color +
    ';text-decoration:none;border-radius:12px;letter-spacing:.2px">' + escapeHtml_(label) + '</a></td></tr></table>';
}

function escapeHtml_(text) {
  return String(text == null ? '' : text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr_(text) {
  return escapeHtml_(text).replace(/'/g, '&#39;');
}

function buildClaimPage_() {
  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ambil Lisensi KalysPOS</title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#f3faf6;color:#1b2b24;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:18px}
.card{background:#fff;width:100%;max-width:440px;border:1px solid #d5e8dd;border-radius:22px;padding:24px 22px;box-shadow:0 10px 30px rgba(12,91,59,.08)}
.brand{font-size:24px;font-weight:800;letter-spacing:-.5px;color:#0c5b3b;margin-bottom:2px}
.brand span{color:#2fa35c}
.sub{font-size:12.5px;color:#5b7165;margin-bottom:18px}
h1{font-size:18px;margin:0 0 4px;color:#123c2a}
.note{font-size:12px;color:#5b7165;margin:0 0 16px}
label{display:block;font-size:12px;font-weight:600;color:#355447;margin:12px 0 5px}
input{width:100%;padding:12px 13px;border:1px solid #bfd8c8;border-radius:11px;font-size:14px;color:#123c2a;background:#fbfefc;outline:none}
input:focus{border-color:#1b8a5e;box-shadow:0 0 0 3px rgba(27,138,94,.12)}
button{width:100%;border:0;border-radius:12px;padding:13px;font-size:14px;font-weight:700;cursor:pointer;margin-top:18px}
.primary{background:#0c6b46;color:#fff}.primary:disabled{opacity:.6}
.box{margin-top:16px;padding:13px 14px;border-radius:12px;font-size:13px;line-height:1.5}
.ok{background:#eefaf3;border:1px solid #b9e3ca;color:#0b5438}
.err{background:#fff2f0;border:1px solid #f1c4be;color:#a3271c}
.serial{display:block;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:21px;font-weight:700;letter-spacing:2px;background:#fff;border:1px dashed #7dbb9b;border-radius:10px;padding:11px;text-align:center;margin:9px 0;color:#0c5b3b;user-select:all}
.copy{width:auto;padding:8px 14px;font-size:12px;margin-top:4px;background:#e7f3ec;color:#0c5b3b}
.foot{margin-top:16px;font-size:11px;color:#73877c;text-align:center;line-height:1.5}
.hidden{display:none}
</style></head><body>
<div class="card">
  <div class="brand">Kalys<span>POS</span></div>
  <div class="sub">Lisensi resmi aplikasi kasir KalysPOS</div>
  <h1>Ambil Lisensi Anda</h1>
  <p class="note">Isi data di bawah sesuai email pembelian Lynk.id. Serial dan tautan unduhan akan dikirim ke email Anda.</p>
  <form id="form" onsubmit="return kirim(event)">
    <label for="nama">Nama / Nama Toko</label>
    <input id="nama" maxlength="60" placeholder="Contoh: Toko Kopi Senja" autocomplete="name">
    <label for="email">Email pembelian</label>
    <input id="email" type="email" required placeholder="nama@email.com" autocomplete="email">
    <label for="kode">Kode pesanan Lynk.id</label>
    <input id="kode" required placeholder="Contoh: LYN-123456" autocomplete="off">
    <button type="submit" id="btn" class="primary">Ambil Lisensi</button>
  </form>
  <div id="hasil" class="hidden"></div>
  <div class="foot">Butuh bantuan? Balas email pembelian Anda.<br>Jangan bagikan serial lisensi kepada orang lain.</div>
</div>
<script>
function kirim(ev){
  ev.preventDefault();
  var btn=document.getElementById('btn');
  var box=document.getElementById('hasil');
  var nama=document.getElementById('nama').value.trim();
  var email=document.getElementById('email').value.trim();
  var kode=document.getElementById('kode').value.trim();
  if(!email||!kode){return false;}
  btn.disabled=true;btn.textContent='Memproses…';
  box.className='box ok hidden';box.innerHTML='';
  google.script.run
    .withSuccessHandler(function(res){
      btn.disabled=false;btn.textContent='Ambil Lisensi';
      if(res&&res.ok){
        box.className='box ok';
        box.innerHTML='<b>Lisensi berhasil.</b><br>Serial Anda:'+
          '<span class="serial" id="serial">'+esc(res.serial)+'</span>'+
          '<button type="button" class="copy" onclick="copySerial()">Salin Serial</button>'+
          '<div style="margin-top:9px">'+esc(res.message||'Email berisi serial dan tautan sudah dikirim.')+
          '<br>Periksa Kotak Masuk dan folder Spam/Promosi.</div>';
      }else{
        box.className='box err';
        box.innerHTML='<b>Belum berhasil.</b><br>'+esc((res&&res.error)||'Coba lagi sebentar.');
      }
    })
    .withFailureHandler(function(err){
      btn.disabled=false;btn.textContent='Ambil Lisensi';
      box.className='box err';
      box.innerHTML='<b>Gagal terhubung.</b><br>'+esc(String((err&&err.message)||err));
    })
    .klaimLisensi({nama:nama,email:email,kode:kode});
  return false;
}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function copySerial(){
  var el=document.getElementById('serial');
  if(!el){return;}
  var text=el.textContent;
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){toastCopy();},function(){fallbackCopy(text);});
  }else{fallbackCopy(text);}
}
function fallbackCopy(text){
  var area=document.createElement('textarea');area.value=text;document.body.appendChild(area);
  area.select();
  try{document.execCommand('copy');toastCopy();}catch(e){}
  document.body.removeChild(area);
}
function toastCopy(){
  var btn=document.querySelector('.copy');
  if(!btn){return;}
  btn.textContent='Tersalin';setTimeout(function(){btn.textContent='Salin Serial';},1700);
}
</script></body></html>`;
}

// Template email HTML default. Bisa diedit di tab "Template" (sel A2).
var DEFAULT_EMAIL_TEMPLATE = `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#edf5ef;font-family:Arial,Helvetica,sans-serif;color:#1b2b24">
<!-- kalyspos-email-v4 -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#edf5ef;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #d3e7db">
<tr><td style="padding:0;background:#0b5a39">{{headerBlock}}</td></tr>
<tr><td style="padding:26px 28px 4px">
<div style="display:inline-block;padding:6px 12px;border-radius:999px;background:#e8f8ee;color:#0c6b46;font-size:11px;font-weight:800;letter-spacing:.7px">PEMBAYARAN BERHASIL</div>
<p style="margin:14px 0 8px;font-size:22px;line-height:1.3;font-weight:800;color:#0b4a31">Halo, {{nama}}!</p>
<p style="margin:0 0 6px;font-size:14px;line-height:1.7;color:#3b5347">Terima kasih telah memilih <b>KalysPOS</b> sebagai sistem kasir bisnismu. Lisensi sudah aktif dan siap dipakai. Berikut detail pesanan serta akses aplikasinya.</p>
</td></tr>
<tr><td style="padding:14px 28px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2faf6;border:1px solid #cfe6da;border-radius:16px">
<tr><td style="padding:18px 18px 10px">
<div style="font-size:11px;font-weight:800;color:#4d675a;letter-spacing:1px">SERIAL LISENSI</div>
<div style="margin-top:5px;font-family:Consolas,Menlo,monospace;font-size:26px;font-weight:800;letter-spacing:3px;color:#0b5a39">{{license_key}}</div>
</td></tr>
<tr><td style="padding:0 18px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr>
<td width="50%" valign="top" style="padding:8px 0"><div style="font-size:11px;font-weight:700;color:#4d675a;letter-spacing:.5px">SERIAL PRO</div><div style="margin-top:2px;font-family:Consolas,Menlo,monospace;font-size:16px;font-weight:800;letter-spacing:2px;color:#123c2a">{{serial_pro}}</div></td>
<td width="50%" valign="top" align="right" style="padding:8px 0"><div style="font-size:11px;font-weight:700;color:#4d675a;letter-spacing:.5px">KODE PESANAN</div><div style="margin-top:2px;font-family:Consolas,Menlo,monospace;font-size:14px;font-weight:700;color:#123c2a">{{order_id}}</div></td>
</tr>
</table>
</td></tr>
</table>
<p style="margin:10px 2px 0;font-size:12px;line-height:1.6;color:#5b7165">Serial Pro dipakai untuk menyembunyikan <b>&ldquo;Powered by KalysPOS&rdquo;</b> pada struk agar nota tampil lebih profesional dengan identitas bisnismu.</p>
</td></tr>
<tr><td style="padding:24px 28px 0">
<div style="font-size:11px;font-weight:800;color:#0b4a31;letter-spacing:1px;margin-bottom:10px">AKSES &amp; LANGKAH INSTALASI</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dbeade;border-radius:14px">
<tr><td style="padding:16px 16px 4px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td valign="top" style="padding-right:10px"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:999px;background:#0b5a39;color:#ffffff;font-size:12px;font-weight:800">1</span></td>
<td valign="top" style="font-size:14px;font-weight:800;color:#123c2a;line-height:22px">Unduh Aplikasi KalysPOS (APK)</td>
</tr></table>
</td></tr>
<tr><td style="padding:6px 16px 2px">{{download_apk}}</td></tr>
<tr><td style="padding:0 16px 16px;font-size:12.5px;line-height:1.65;color:#4d675a">Aplikasi akan memberi tahu bila ada versi lebih baru saat dibuka dengan internet aktif.</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dbeade;border-radius:14px;margin-top:12px">
<tr><td style="padding:16px 16px 4px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td valign="top" style="padding-right:10px"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:999px;background:#0b5a39;color:#ffffff;font-size:12px;font-weight:800">2</span></td>
<td valign="top" style="font-size:14px;font-weight:800;color:#123c2a;line-height:22px">Salin Database Google Sheet (KalysPOS V2 - Database Kasir)</td>
</tr></table>
</td></tr>
<tr><td style="padding:6px 16px 2px">{{database_link}}</td></tr>
<tr><td style="padding:0 16px 16px;font-size:12.5px;line-height:1.65;color:#4d675a">Template database terbaru (tab Menu, Toko, Pesanan, Sinkron, Perangkat, dan Lisensi). Buka tautannya, pilih <b>File &gt; Buat salinan</b> di akun Google tokomu. Di salinan itu buka <b>Extensions &gt; Apps Script</b>, deploy sebagai Web App (<b>Execute as: Me</b>, <b>Who has access: Anyone</b>), lalu salin URL yang berakhiran <code>/exec</code>.</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dbeade;border-radius:14px;margin-top:12px">
<tr><td style="padding:16px 16px 4px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td valign="top" style="padding-right:10px"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:999px;background:#0b5a39;color:#ffffff;font-size:12px;font-weight:800">3</span></td>
<td valign="top" style="font-size:14px;font-weight:800;color:#123c2a;line-height:22px">Buka Panduan Instalasi &amp; Penggunaan</td>
</tr></table>
</td></tr>
<tr><td style="padding:6px 16px 2px">{{guide_link}}</td></tr>
<tr><td style="padding:0 16px 16px;font-size:12.5px;line-height:1.65;color:#4d675a">Panduan lengkap dalam PDF: pemasangan aplikasi, aktivasi lisensi, persiapan toko, sinkron cloud, pesanan QR Meja, pembaruan, dan pemecahan masalah.</td></tr>
</table>
</td></tr>
<tr><td style="padding:24px 28px 0">
<div style="font-size:11px;font-weight:800;color:#0b4a31;letter-spacing:1px;margin-bottom:8px">CHECKLIST PERSIAPAN</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fbf9;border:1px solid #e1eee6;border-radius:14px">
<tr><td style="padding:14px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td valign="top" width="26" style="padding:4px 0"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:999px;background:#e7f3ec;color:#0c5b3b;font-size:11px;font-weight:800">1</span></td><td valign="top" style="padding:4px 0 9px;font-size:13px;line-height:1.65;color:#3b5347">Pasang aplikasi KalysPOS, lalu aktifkan dengan serial lisensi di atas.</td></tr>
<tr><td valign="top" width="26" style="padding:4px 0"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:999px;background:#e7f3ec;color:#0c5b3b;font-size:11px;font-weight:800">2</span></td><td valign="top" style="padding:4px 0 9px;font-size:13px;line-height:1.65;color:#3b5347">Salin database <b>KalysPOS V2 - Database Kasir</b> ke Google Drive tokomu.</td></tr>
<tr><td valign="top" width="26" style="padding:4px 0"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:999px;background:#e7f3ec;color:#0c5b3b;font-size:11px;font-weight:800">3</span></td><td valign="top" style="padding:4px 0 9px;font-size:13px;line-height:1.65;color:#3b5347">Deploy Apps Script pada salinan Sheet (<b>Execute as: Me</b>, <b>Who has access: Anyone</b>), lalu salin URL <code>/exec</code>.</td></tr>
<tr><td valign="top" width="26" style="padding:4px 0"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:999px;background:#e7f3ec;color:#0c5b3b;font-size:11px;font-weight:800">4</span></td><td valign="top" style="padding:4px 0 9px;font-size:13px;line-height:1.65;color:#3b5347">Di aplikasi: <b>Sinkronisasi Cloud</b> &gt; tempel URL <code>/exec</code> &gt; <b>Uji sambungan</b> &gt; <b>Sinkron sekarang</b> / <b>Kirim ulang data</b>.</td></tr>
<tr><td valign="top" width="26" style="padding:4px 0"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:999px;background:#e7f3ec;color:#0c5b3b;font-size:11px;font-weight:800">5</span></td><td valign="top" style="padding:4px 0 9px;font-size:13px;line-height:1.65;color:#3b5347">Isi profil toko, produk, printer, dan daftar meja. Untuk pesanan QR Meja, nyalakan <b>Aktifkan QR Meja</b> di Pengaturan &gt; QR &amp; Wi-Fi.</td></tr>
<tr><td valign="top" width="26" style="padding:4px 0"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:999px;background:#e7f3ec;color:#0c5b3b;font-size:11px;font-weight:800">6</span></td><td valign="top" style="padding:4px 0 4px;font-size:13px;line-height:1.65;color:#3b5347">Gunakan Serial Pro di Pengaturan &gt; Struk untuk menghilangkan branding KalysPOS pada struk.</td></tr>
</table>
</td></tr>
</table>
</td></tr>
<tr><td style="padding:18px 28px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2faf6;border:1px solid #cfe6da;border-left:4px solid #0c6b46;border-radius:12px">
<tr><td style="padding:14px 16px">
<div style="font-size:12px;font-weight:800;color:#0b4a31;letter-spacing:.5px">PIN AWAL KASIR &amp; OWNER</div>
<div style="margin-top:5px;font-size:13px;line-height:1.65;color:#3b5347">PIN owner awal: <b>1234</b> &bull; PIN akun Kasir awal: <b>1111</b>.<br>Segera ganti keduanya sebelum digunakan dan jangan bagikan PIN owner.</div>
</td></tr>
</table>
</td></tr>
<tr><td style="padding:18px 28px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff9ec;border:1px solid #f0d9a8;border-left:4px solid #d99a14;border-radius:12px">
<tr><td style="padding:12px 15px;font-size:12.5px;line-height:1.65;color:#5a4a28"><b>Penting:</b> Simpan email ini dan seluruh serial lisensi dengan baik. Jangan membagikan serial kepada pihak lain.</td></tr>
</table>
</td></tr>
<tr><td style="padding:22px 28px 0">
<p style="margin:0 0 12px;font-size:13.5px;line-height:1.65;color:#3b5347">Ada kendala saat pemasangan? Balas email ini atau hubungi <a href="mailto:kalyspos@gmail.com" style="color:#0c6b46;font-weight:700;text-decoration:none">kalyspos@gmail.com</a> dengan menyertakan kode pesanan dan email pembelian.</p>
<p style="margin:0 0 12px;font-size:13.5px;line-height:1.65;color:#3b5347">Selamat menggunakan <b>KalysPOS</b>. Semoga bisnismu semakin berkembang!</p>
<p style="margin:0;font-size:13px;line-height:1.65;color:#3b5347">Salam hangat,<br><b style="color:#0b4a31">Tim KalysPOS</b></p>
</td></tr>
<tr><td style="padding:22px 28px 26px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e3efe7">
<tr><td align="center" style="padding-top:18px">
{{headerLogo}}
<div style="font-size:12px;font-weight:800;color:#0b5a39;letter-spacing:1.5px">KALYSPOS</div>
<div style="font-size:12px;font-weight:700;color:#4f8f6e;margin-top:3px">Mudah, Cepat, Terarah!</div>
<div style="font-size:10.5px;color:#7a8f82;margin-top:8px;line-height:1.5">&copy; {{tahun}} KalysPOS Team &bull; Email otomatis untuk pembeli resmi KalysPOS.</div>
</td></tr>
</table>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
