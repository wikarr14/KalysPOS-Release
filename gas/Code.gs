/**
 * KalysPOS — backend sinkron Google Sheet (Apps Script).
 *
 * Cara pakai singkat (lihat Panduan-Pembeli / Panduan-Developer):
 * 1. Salin Google Sheet template (make a copy).
 * 2. Buka di browser desktop, menu KalysPOS > Pasang database.
 * 3. Extensions > Apps Script > Deploy > New deployment > Web app.
 *    Execute as: Me, Who has access: Anyone. Salin URL yang berakhiran /exec.
 * 4. Tempel URL itu di aplikasi KalysPOS menu Sinkronisasi Cloud (atau pindai QR).
 *
 * Script ini tidak memerlukan kunci rahasia: URL /exec itu sendiri yang
 * menghubungkan aplikasi dengan sheet toko. Jangan bagikan URL ke luar toko.
 */

var APP_NAME = 'KalysPOS';
var APP_VERSION = '1.0';
var MAX_DEVICES = 3;
var MAX_PULL = 200;
var EVENT_RETENTION_DAYS = 730;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('KalysPOS')
    .addItem('Pasang database', 'pasangDatabase')
    .addItem('Petunjuk deploy Web App', 'petunjukDeploy')
    .addToUi();
}

function pasangDatabase() {
  ensureDatabase_(SpreadsheetApp.getActiveSpreadsheet());
  SpreadsheetApp.getUi().alert(
    'Database KalysPOS siap.\n\n' +
    'Langkah berikutnya (dari browser desktop):\n' +
    '1. Menu Extensions > Apps Script.\n' +
    '2. Klik Deploy > New deployment.\n' +
    '3. Pilih Web app.\n' +
    '4. Execute as: Me.\n' +
    '5. Who has access: Anyone.\n' +
    '6. Klik Deploy, izinkan akses, lalu salin URL yang berakhiran /exec.\n\n' +
    'Tempel URL itu di aplikasi KalysPOS > Sinkronisasi Cloud, atau pindai QR-nya dari HP lain.'
  );
}

function petunjukDeploy() {
  SpreadsheetApp.getUi().alert(
    'Deploy Web App KalysPOS:\n\n' +
    '1. Extensions > Apps Script.\n' +
    '2. Deploy > New deployment > pilih Web app.\n' +
    '3. Execute as: Me.\n' +
    '4. Who has access: Anyone.\n' +
    '5. Deploy, izinkan akses, salin URL berakhiran /exec.\n\n' +
    'Tempel URL itu di aplikasi KalysPOS menu Sinkronisasi Cloud.\n' +
    'Jika kode ini diperbarui, lakukan Deploy > Manage deployments > Edit > Version: New version.'
  );
}

function ensureDatabase_(ss) {
  ensureSheet_(ss, 'Sinkron', ['id', 'createdAt', 'type', 'payload', 'device', 'room']);
  ensureSheet_(ss, 'Perangkat', ['room', 'device', 'terakhir']);
  ensureSheet_(ss, 'Lisensi', ['waktu', 'serial', 'room', 'device']);
}

function ensureSheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    var page = String(p.page || 'ping');
    if (page === 'ping') {
      return json_({ ok: true, app: APP_NAME, version: APP_VERSION });
    }
    if (page === 'version') {
      return json_({ ok: true, code: 0, name: '', notes: '', apkUrl: '', tabReady: true });
    }
    if (page === 'events') {
      var room = clean_(p.toko || p.room || '');
      var device = clean_(p.device || '');
      var since = Number(p.since || 0) || 0;
      if (!room) return json_({ ok: false, error: 'Ruang sinkron belum diisi' });
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      ensureDatabase_(ss);
      var events = pullEvents_(ss, room, device, since);
      return json_({ ok: true, events: events });
    }
    if (page === 'devices') {
      var roomDev = clean_(p.toko || p.room || '');
      if (!roomDev) return json_({ ok: false, error: 'Ruang sinkron belum diisi' });
      var ssDev = SpreadsheetApp.getActiveSpreadsheet();
      ensureDatabase_(ssDev);
      return json_({ ok: true, devices: listDevices_(ssDev, roomDev) });
    }
    return json_({ ok: false, error: 'Halaman tidak dikenal: ' + page });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = String(data.action || '');
    if (action === 'events_push') return handlePush_(data);
    if (action === 'device_remove') return handleRemoveDevice_(data);
    if (action === 'license') return handleLicense_(data);
    if (action === 'summary' || action === 'ack') {
      return json_({ ok: true, synced: 0 });
    }
    return json_({ ok: false, error: 'Aksi tidak dikenal: ' + action });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function handlePush_(data) {
  var room = clean_(data.kode_toko || data.room || '');
  var device = clean_(data.device || '');
  var events = data.events || [];
  if (!room) return json_({ ok: false, error: 'Ruang sinkron belum diisi' });
  if (!device) return json_({ ok: false, error: 'ID perangkat belum diisi' });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return json_({ ok: false, error: 'Server sibuk, coba lagi sebentar' });
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureDatabase_(ss);
    var shDev = ss.getSheetByName('Perangkat');
    var now = Date.now();
    var rows = readRows_(shDev);
    var foundRow = -1;
    var count = 0;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0]) !== room) continue;
      count++;
      if (String(rows[i][1]) === device) foundRow = i;
    }
    if (foundRow < 0 && count >= MAX_DEVICES) {
      return json_({
        ok: false,
        error: 'Maksimal ' + MAX_DEVICES + ' HP untuk serial ini. Cabut HP lama di Sinkronisasi Cloud.'
      });
    }
    if (foundRow < 0) {
      shDev.appendRow([room, device, now]);
    } else {
      shDev.getRange(foundRow + 2, 3).setValue(now);
    }

    var sh = ss.getSheetByName('Sinkron');
    var existing = {};
    var lastRow = sh.getLastRow();
    if (lastRow > 1) {
      var idValues = sh.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var k = 0; k < idValues.length; k++) {
        existing[String(idValues[k][0])] = true;
      }
    }
    var toAppend = [];
    for (var j = 0; j < events.length; j++) {
      var ev = events[j] || {};
      var id = String(ev.id || '');
      if (!id || existing[id]) continue;
      existing[id] = true;
      toAppend.push([
        id,
        Number(ev.createdAt || 0),
        String(ev.type || ''),
        String(ev.payload || ''),
        String(ev.device || device),
        room
      ]);
    }
    if (toAppend.length > 0) {
      sh.getRange(sh.getLastRow() + 1, 1, toAppend.length, 6).setValues(toAppend);
    }
    if (sh.getLastRow() > 4000) cleanupOldEvents_(sh);
    return json_({ ok: true, saved: toAppend.length });
  } finally {
    lock.releaseLock();
  }
}

function handleRemoveDevice_(data) {
  var room = clean_(data.kode_toko || data.room || '');
  var device = clean_(data.device || '');
  if (!room || !device) return json_({ ok: false, error: 'Data perangkat belum lengkap' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return json_({ ok: false, error: 'Server sibuk, coba lagi' });
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureDatabase_(ss);
    var sh = ss.getSheetByName('Perangkat');
    var rows = readRows_(sh);
    for (var i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i][0]) === room && String(rows[i][1]) === device) {
        sh.deleteRow(i + 2);
      }
    }
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function handleLicense_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureDatabase_(ss);
  var sh = ss.getSheetByName('Lisensi');
  sh.appendRow([
    new Date(),
    String(data.serial || ''),
    String(data.kode_toko || ''),
    String(data.device || '')
  ]);
  if (sh.getLastRow() > 2000) sh.deleteRows(2, 500);
  return json_({ ok: true });
}

function pullEvents_(ss, room, device, since) {
  var sh = ss.getSheetByName('Sinkron');
  var lastRow = sh.getLastRow();
  if (lastRow <= 1) return [];
  var values = sh.getRange(2, 1, lastRow - 1, 6).getValues();
  // Selisih jam antar HP bisa membuat createdAt sedikit lebih lama; beri
  // kelonggaran 10 menit. Aplikasi menyaring duplikat lewat id peristiwa.
  var sinceSafe = since - 600000;
  var list = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    if (String(row[5]) !== room) continue;
    var createdAt = Number(row[1] || 0);
    if (createdAt < sinceSafe) continue;
    var rowDevice = String(row[4] || '');
    if (device && rowDevice === device) continue;
    list.push({
      id: String(row[0] || ''),
      createdAt: createdAt,
      type: String(row[2] || ''),
      payload: String(row[3] || ''),
      device: rowDevice
    });
    if (list.length >= MAX_PULL) break;
  }
  return list;
}

function listDevices_(ss, room) {
  var sh = ss.getSheetByName('Perangkat');
  var rows = readRows_(sh);
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) !== room) continue;
    list.push({ device: String(rows[i][1] || ''), lastSeen: Number(rows[i][2] || 0) });
  }
  return list;
}

function cleanupOldEvents_(sh) {
  var limit = Date.now() - EVENT_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  var lastRow = sh.getLastRow();
  if (lastRow <= 1) return;
  var values = sh.getRange(2, 2, lastRow - 1, 1).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    if (Number(values[i][0] || 0) < limit) sh.deleteRow(i + 2);
  }
}

function readRows_(sh) {
  var lastRow = sh.getLastRow();
  if (lastRow <= 1) return [];
  return sh.getRange(2, 1, lastRow - 1, 3).getValues();
}

function clean_(value) {
  return String(value == null ? '' : value).trim();
}

function json_(object) {
  return ContentService.createTextOutput(JSON.stringify(object))
    .setMimeType(ContentService.MimeType.JSON);
}
