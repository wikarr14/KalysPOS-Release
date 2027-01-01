/**
 * KalysPOS — backend sinkron Google Sheet (Apps Script).
 *
 * Cara pakai singkat (lihat Panduan-Pembeli / Panduan-Developer):
 * 1. Salin Google Sheet template (make a copy).
 * 2. Buka menu KalysPOS > Pasang untuk menyiapkan tab database.
 * 3. Ikuti panduan di popup untuk membuat deployment Web App manual.
 * 4. Salin URL /exec ke aplikasi KalysPOS menu Sinkronisasi Cloud (QR dapat dipindai kamera HP lain).
 *
 * Script ini tidak memerlukan kunci rahasia: URL /exec itu sendiri yang
 * menghubungkan aplikasi dengan sheet toko. Jangan bagikan URL ke luar toko.
 */

var APP_NAME = 'KalysPOS';
var APP_VERSION = '1.7';
var MAX_DEVICES = 3;
var MAX_PULL = 200;
var EVENT_RETENTION_DAYS = 730;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('KalysPOS')
    .addItem('Pasang', 'pasang')
    .addItem('Petunjuk deploy manual', 'petunjukDeploy')
    .addToUi();
}

/** Siapkan database dan tampilkan panduan deploy manual. */
function pasang() {
  ensureDatabase_(SpreadsheetApp.getActiveSpreadsheet());
  showPasangDialog_();
}

/** Alias lama supaya menu/tautan lama tetap bekerja. */
function pasangDatabase() {
  pasang();
}

function showPasangDialog_() {
  var html = HtmlService.createHtmlOutput(buildPasangHtml_())
    .setWidth(430)
    .setHeight(430);
  SpreadsheetApp.getUi().showModalDialog(html, 'KalysPOS — Petunjuk Pasang');
}

function buildPasangHtml_() {
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<style>' +
    'body{font-family:Roboto,Arial,sans-serif;color:#1c2b24;margin:0;padding:18px;background:#f6fbf8;font-size:13px;line-height:1.5}' +
    'h2{color:#0f6b46;margin:0 0 8px;font-size:19px}' +
    '.card{background:#fff;border:1px solid #d5e7dc;border-radius:12px;padding:14px}' +
    'ol{margin:8px 0 0 20px;padding:0}li{margin:5px 0}' +
    '.note{font-size:11px;color:#4c6358;margin-top:12px}' +
    '</style></head><body>' +
    '<h2>Pasang KalysPOS</h2>' +
    '<div class="card">Tab database sudah disiapkan. Untuk membuat URL Web App, ikuti langkah berikut:' +
    '<ol>' +
    '<li>Di Google Sheet, buka <b>Extensions &gt; Apps Script</b>.</li>' +
    '<li>Di editor, pilih <b>Deploy &gt; New deployment</b>.</li>' +
    '<li>Pilih jenis <b>Web app</b>.</li>' +
    '<li>Atur <b>Execute as: Me</b> dan <b>Who has access: Anyone</b>.</li>' +
    '<li>Tekan <b>Deploy</b>, lalu salin URL yang berakhiran <code>/exec</code>.</li>' +
    '<li>Tempel URL tersebut di aplikasi KalysPOS &gt; Sinkronisasi Cloud.</li>' +
    '</ol></div>' +
    '<div class="note">Jika script diperbarui setelah deployment, buka Deploy &gt; Manage deployments &gt; Edit, pilih New version, lalu deploy kembali.</div>' +
    '</body></html>';
}

function petunjukDeploy() {
  SpreadsheetApp.getUi().alert(
    'Panduan deploy Web App KalysPOS:\n\n' +
    '1. Di Google Sheet, buka Extensions > Apps Script.\n' +
    '2. Di editor, pilih Deploy > New deployment.\n' +
    '3. Pilih Web app.\n' +
    '4. Atur Execute as: Me dan Who has access: Anyone.\n' +
    '5. Tekan Deploy, lalu salin URL yang berakhiran /exec.\n' +
    '6. Tempel URL di aplikasi KalysPOS > Sinkronisasi Cloud.\n\n' +
    'Untuk memperbarui deployment: Deploy > Manage deployments > Edit > New version.'
  );
}

function ensureDatabase_(ss) {
  ensureSheet_(ss, 'Sinkron', ['id', 'createdAt', 'type', 'payload', 'device', 'room']);
  ensureSheet_(ss, 'Perangkat', ['room', 'device', 'terakhir']);
  ensureSheet_(ss, 'Lisensi', ['waktu', 'serial', 'room', 'device']);
  // Tabel untuk halaman pesanan meja (Order di Table).
  ensureSheet_(ss, 'Menu', ['room', 'name', 'category', 'price', 'options', 'active', 'stock', 'updatedAt', 'image']);
  var menuSheet = ss.getSheetByName('Menu');
  if (menuSheet.getLastColumn() < 9) menuSheet.getRange(1, 9).setValue('image');
  ensureSheet_(ss, 'Toko', ['room', 'key', 'value', 'updatedAt']);
  ensureSheet_(ss, 'Pesanan', ['id', 'room', 'createdAt', 'updatedAt', 'meja', 'nama', 'metode', 'total', 'status', 'items']);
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
    // --- Halaman pesanan meja (publik memakai kode ruang toko).
    if (page === 'menu') {
      var roomMenu = clean_(p.toko || p.room || '');
      if (!roomMenu) return json_({ ok: false, error: 'Kode toko kosong' });
      var ssMenu = SpreadsheetApp.getActiveSpreadsheet();
      ensureDatabase_(ssMenu);
      var typed = readMenuForCustomer_(ssMenu, roomMenu);
      return respond_(p, { ok: true, toko: typed.toko, menu: typed.menu });
    }
    if (page === 'order') {
      var roomOrder = clean_(p.toko || p.room || '');
      var idOrder = clean_(p.id || '');
      if (!roomOrder || !idOrder) return json_({ ok: false, error: 'Data pesanan belum lengkap' });
      var ssOrder = SpreadsheetApp.getActiveSpreadsheet();
      ensureDatabase_(ssOrder);
      var found = findOrder_(ssOrder, roomOrder, idOrder);
      return respond_(p, found ? { ok: true, order: found } : { ok: false, error: 'Pesanan tidak ditemukan' });
    }
    if (page === 'order_create') {
      var payload = {};
      try { payload = JSON.parse(String(p.d || '{}')); } catch (errParse) { payload = {}; }
      return respond_(p, createOrder_(SpreadsheetApp.getActiveSpreadsheet(), payload));
    }
    return json_({ ok: false, error: 'Halaman tidak dikenal: ' + page });
  } catch (err) {
    return respond_((e && e.parameter) || {}, {
      ok: false,
      error: String(err && err.message ? err.message : err)
    });
  }
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = String(data.action || '');
    if (action === 'events_push') return handlePush_(data);
    if (action === 'device_remove') return handleRemoveDevice_(data);
    if (action === 'license') return handleLicense_(data);
    if (action === 'order_list') return handleOrderList_(data);
    if (action === 'order_status') return handleOrderStatus_(data);
    if (action === 'order_create') return handleOrderCreate_(data);
    if (action === 'qris_upload') return handleQrisUpload_(data);
    if (action === 'product_photo') return handleProductPhotoUpload_(data);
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
    var accepted = [];
    for (var j = 0; j < events.length; j++) {
      var ev = events[j] || {};
      var id = String(ev.id || '');
      if (!id || existing[id]) continue;
      existing[id] = true;
      accepted.push(ev);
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
      // Salin produk & pengaturan ke tabel Menu/Toko untuk halaman pesanan meja.
      applyEventsToStore_(ss, room, accepted);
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

/** Dukung JSONP (callback) supaya halaman menu statis bisa memanggil tanpa CORS. */
function respond_(p, object) {
  var callback = clean_(p && p.callback);
  if (!callback || !/^[A-Za-z0-9_.]+$/.test(callback)) return json_(object);
  return ContentService.createTextOutput(callback + '(' + JSON.stringify(object) + ')')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function sheetRows_(sh) {
  var lastRow = sh.getLastRow();
  if (lastRow <= 1) return [];
  var lastCol = Math.max(sh.getLastColumn(), 1);
  return sh.getRange(2, 1, lastRow - 1, lastCol).getValues();
}

function parseJson_(text) {
  try { return JSON.parse(String(text || '{}')) || {}; } catch (err) { return {}; }
}

function upsertToko_(ss, room, key, value) {
  var sh = ss.getSheetByName('Toko');
  var rows = sheetRows_(sh);
  var now = Date.now();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === room && String(rows[i][1]) === key) {
      sh.getRange(i + 2, 3, 1, 2).setValues([[String(value == null ? '' : value), now]]);
      return;
    }
  }
  sh.appendRow([room, key, String(value == null ? '' : value), now]);
}

/** Simpan produk & pengaturan dari event sinkron ke tabel Menu/Toko. */
function applyEventsToStore_(ss, room, events) {
  var shMenu = ss.getSheetByName('Menu');
  var rows = sheetRows_(shMenu);
  var index = {};
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) !== room) continue;
    index[(String(rows[i][1]) + '\u0001' + String(rows[i][2])).toLowerCase()] = i;
  }
  for (var j = 0; j < events.length; j++) {
    var ev = events[j] || {};
    var type = String(ev.type || '');
    var data = parseJson_(ev.payload);
    if (type === 'product') {
      var name = clean_(data.name);
      if (!name) continue;
      var category = clean_(data.category) || 'Umum';
      var key = (name + '\u0001' + category).toLowerCase();
      var row = index[key];
      var values = [
        room, name, category, Number(data.price || 0),
        clean_(data.options), String(data.active !== false),
        Number(data.stock || 0), Date.now()
      ];
      if (row == null) {
        shMenu.appendRow(values);
        index[key] = sheetRows_(shMenu).length - 1;
      } else {
        shMenu.getRange(row + 2, 1, 1, 8).setValues([values]);
      }
    } else if (type === 'stock') {
      if (clean_(data.kind) === 'bahan') continue;
      var sName = clean_(data.name);
      var delta = Number(data.delta || 0);
      if (!sName || !delta) continue;
      var sCat = clean_(data.category).toLowerCase();
      for (var r = 0; r < rows.length; r++) {
        if (String(rows[r][0]) !== room) continue;
        if (String(rows[r][1]).toLowerCase() !== sName.toLowerCase()) continue;
        if (sCat && String(rows[r][2]).toLowerCase() !== sCat) continue;
        var nextStock = Number(rows[r][6] || 0) + delta;
        shMenu.getRange(r + 2, 7, 1, 2).setValues([[nextStock, Date.now()]]);
        rows[r][6] = nextStock;
        break;
      }
    } else if (type === 'settings') {
      var keys = [
        'storeName', 'address', 'phone', 'taxPercent', 'servicePercent',
        'tables', 'tempOptions', 'sugarOptions', 'qrPayUrl', 'tableQrEnabled'
      ];
      for (var k = 0; k < keys.length; k++) {
        if (data[keys[k]] === undefined) continue;
        upsertToko_(ss, room, keys[k], data[keys[k]]);
      }
    } else if (type === 'receipt') {
      if (data.logoPath !== undefined) upsertToko_(ss, room, 'logoPath', data.logoPath);
    }
  }
}

/**
 * Susun ulang tabel Menu/Toko ruang ini dari riwayat event di sheet Sinkron.
 * Dipakai untuk memulihkan produk/pengaturan yang event-nya sudah tersimpan
 * di Sinkron tetapi dulu gagal/tidak sempat disalin ke Menu/Toko (misalnya
 * sebelum template pesanan meja dipasang). Dijalankan ulang saat jumlah baris
 * Sinkron berubah, jadi produk yang terlewat ikut tersalin.
 */
function ensureStoreFromHistory_(ss, room) {
  var props = PropertiesService.getScriptProperties();
  var key = 'storeHistoryRow|' + room;
  var shSink = ss.getSheetByName('Sinkron');
  var lastRow = shSink.getLastRow();
  if (Number(props.getProperty(key) || -1) === lastRow) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return;
  try {
    lastRow = shSink.getLastRow();
    if (Number(props.getProperty(key) || -1) === lastRow) return;
    var events = [];
    var rows = sheetRows_(shSink);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][5]) !== room) continue;
      var type = String(rows[i][2] || '');
      if (type !== 'product' && type !== 'stock' && type !== 'settings' && type !== 'receipt') continue;
      events.push({
        createdAt: Number(rows[i][1] || 0),
        type: type,
        data: parseJson_(rows[i][3])
      });
    }
    events.sort(function (a, b) { return a.createdAt - b.createdAt; });
    var menuMap = {};
    var menuKeys = [];
    var tokoMap = {};
    for (var j = 0; j < events.length; j++) {
      var data = events[j].data;
      if (events[j].type === 'product') {
        var name = clean_(data.name);
        if (!name) continue;
        var category = clean_(data.category) || 'Umum';
        var mkey = (name + '\u0001' + category).toLowerCase();
        if (!menuMap[mkey]) menuKeys.push(mkey);
        menuMap[mkey] = {
          name: name,
          category: category,
          price: Number(data.price || 0),
          options: clean_(data.options),
          active: data.active !== false,
          stock: Number(data.stock || 0)
        };
      } else if (events[j].type === 'stock') {
        if (clean_(data.kind) === 'bahan') continue;
        var sName = clean_(data.name);
        var delta = Number(data.delta || 0);
        if (!sName || !delta) continue;
        var sCat = clean_(data.category).toLowerCase();
        for (var m = 0; m < menuKeys.length; m++) {
          var item = menuMap[menuKeys[m]];
          if (item.name.toLowerCase() !== sName.toLowerCase()) continue;
          if (sCat && item.category.toLowerCase() !== sCat) continue;
          item.stock += delta;
          break;
        }
      } else if (events[j].type === 'settings') {
        var keys = [
          'storeName', 'address', 'phone', 'taxPercent', 'servicePercent',
          'tables', 'tempOptions', 'sugarOptions', 'qrPayUrl', 'tableQrEnabled'
        ];
        for (var k = 0; k < keys.length; k++) {
          if (data[keys[k]] === undefined) continue;
          tokoMap[keys[k]] = data[keys[k]];
        }
      } else if (events[j].type === 'receipt') {
        if (data.logoPath !== undefined) tokoMap.logoPath = data.logoPath;
      }
    }
    var now = Date.now();
    var shMenu = ss.getSheetByName('Menu');
    var menuRows = sheetRows_(shMenu);
    // Simpan tautan foto produk yang sudah diunggah sebelum baris disusun ulang.
    var imageMap = {};
    for (var old = 0; old < menuRows.length; old++) {
      if (String(menuRows[old][0]) !== room) continue;
      var oldName = clean_(menuRows[old][1]);
      var oldCat = clean_(menuRows[old][2]) || 'Umum';
      var oldImage = clean_(menuRows[old][8] || '');
      if (oldName && oldImage) {
        imageMap[(oldName + '\u0001' + oldCat).toLowerCase()] = oldImage;
      }
    }
    for (var r = menuRows.length - 1; r >= 0; r--) {
      if (String(menuRows[r][0]) === room) shMenu.deleteRow(r + 2);
    }
    for (var n = 0; n < menuKeys.length; n++) {
      var entry = menuMap[menuKeys[n]];
      shMenu.appendRow([
        room, entry.name, entry.category, entry.price, entry.options,
        String(entry.active), entry.stock, now, imageMap[menuKeys[n]] || ''
      ]);
    }
    var shToko = ss.getSheetByName('Toko');
    var tokoRows = sheetRows_(shToko);
    for (var t = tokoRows.length - 1; t >= 0; t--) {
      if (String(tokoRows[t][0]) === room) shToko.deleteRow(t + 2);
    }
    for (var tk in tokoMap) {
      if (!Object.prototype.hasOwnProperty.call(tokoMap, tk)) continue;
      shToko.appendRow([room, tk, String(tokoMap[tk] == null ? '' : tokoMap[tk]), now]);
    }
    props.setProperty(key, String(lastRow));
  } finally {
    lock.releaseLock();
  }
}

function readToko_(ss, room) {
  var out = {
    storeName: '', address: '', phone: '', taxPercent: 0, servicePercent: 0,
    tables: [], tempOptions: '', sugarOptions: '', qrPayUrl: '', tableQrEnabled: true
  };
  var rows = sheetRows_(ss.getSheetByName('Toko'));
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) !== room) continue;
    var key = String(rows[i][1] || '');
    var value = rows[i][2];
    if (key === 'taxPercent' || key === 'servicePercent') {
      out[key] = Number(value || 0) || 0;
    } else if (key === 'tableQrEnabled') {
      out.tableQrEnabled = String(value).toLowerCase() !== 'false';
    } else if (key === 'tables') {
      out.tables = String(value || '').split(',').map(function (v) { return String(v).trim(); })
        .filter(function (v) { return v; });
    } else if (key in out) {
      out[key] = String(value == null ? '' : value);
    }
  }
  return out;
}

function readMenuForCustomer_(ss, room) {
  ensureStoreFromHistory_(ss, room);
  return readMenuData_(ss, room);
}

/** Total qty per nama menu dari pesanan meja yang belum lunas/batal. */
function pendingTableQty_(ss, room) {
  var out = {};
  var rows = sheetRows_(ss.getSheetByName('Pesanan'));
  for (var i = Math.max(0, rows.length - 500); i < rows.length; i++) {
    var row = rows[i];
    if (String(row[1]) !== room) continue;
    var status = String(row[8] || 'baru').toLowerCase();
    if (status !== 'baru' && status !== 'dikonfirmasi') continue;
    var items = [];
    try { items = JSON.parse(String(row[9] || '[]')) || []; } catch (err) { items = []; }
    for (var j = 0; j < items.length; j++) {
      var item = items[j] || {};
      var name = clean_(item.name).toLowerCase();
      var qty = Math.floor(Number(item.qty || 0));
      if (!name || qty <= 0) continue;
      out[name] = (out[name] || 0) + qty;
    }
  }
  return out;
}

/** Katalog pelanggan: stok dikurangi pesanan meja yang masih aktif. */
function readMenuData_(ss, room) {
  var toko = readToko_(ss, room);
  var pending = pendingTableQty_(ss, room);
  var rows = sheetRows_(ss.getSheetByName('Menu'));
  var menu = [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) !== room) continue;
    if (String(rows[i][5]).toLowerCase() !== 'true') continue;
    var name = clean_(rows[i][1]);
    if (!name) continue;
    var stock = Number(rows[i][6] || 0) - (pending[name.toLowerCase()] || 0);
    menu.push({
      name: name,
      category: clean_(rows[i][2]) || 'Umum',
      price: Number(rows[i][3] || 0),
      options: clean_(rows[i][4]),
      stock: stock > 0 ? stock : 0,
      image: clean_(rows[i][8] || '')
    });
  }
  menu.sort(function (a, b) {
    if (a.category !== b.category) return a.category < b.category ? -1 : 1;
    return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
  });
  return { toko: toko, menu: menu };
}

function createOrder_(ss, data) {
  ensureDatabase_(ss);
  var room = clean_(data.toko || data.room || '');
  var meja = clean_(data.meja || data.table || '');
  var nama = clean_(data.nama || data.customer || '').slice(0, 40);
  var metode = clean_(data.metode).toLowerCase() === 'qris' ? 'qris' : 'kasir';
  var items = data.items && data.items.length ? data.items : [];
  if (!room) return { ok: false, error: 'Kode toko kosong' };
  if (!meja) return { ok: false, error: 'Meja belum dipilih' };
  if (!items.length) return { ok: false, error: 'Keranjang masih kosong' };
  if (items.length > 60) return { ok: false, error: 'Terlalu banyak item' };
  ensureStoreFromHistory_(ss, room);
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'Server sibuk, coba lagi' };
  try {
    var typed = readMenuData_(ss, room);
    if (typed.toko.tableQrEnabled === false) {
      return { ok: false, error: 'Pesanan meja sedang dinonaktifkan' };
    }
    if (typed.toko.tables.length && typed.toko.tables.indexOf(meja) < 0) {
      return { ok: false, error: 'Meja tidak terdaftar di toko' };
    }
    if (metode === 'qris' && !typed.toko.qrPayUrl) {
      return { ok: false, error: 'QRIS belum diatur; pilih bayar di kasir' };
    }
    var now = Date.now();
    var cleanItems = [];
    var total = 0;
    for (var i = 0; i < items.length; i++) {
      var item = items[i] || {};
      var name = clean_(item.name);
      var found = null;
      for (var m = 0; m < typed.menu.length; m++) {
        if (typed.menu[m].name.toLowerCase() === name.toLowerCase()) { found = typed.menu[m]; break; }
      }
      if (!found) return { ok: false, error: 'Menu tidak tersedia: ' + name };
      var qty = Math.floor(Number(item.qty || 0));
      if (!(qty >= 1) || qty > 99) return { ok: false, error: 'Jumlah tidak valid: ' + name };
      var available = Number(found.stock || 0);
      if (qty > available) {
        return {
          ok: false,
          error: available <= 0
            ? ('Stok habis: ' + found.name)
            : ('Stok ' + found.name + ' tinggal ' + available)
        };
      }
      var price = Number(found.price || 0);
      total += price * qty;
      cleanItems.push({
        name: found.name,
        qty: qty,
        price: price,
        options: clean_(item.options).slice(0, 160),
        note: clean_(item.note).slice(0, 160)
      });
      if (cleanItems.length >= 60) break;
    }
    if (total <= 0) return { ok: false, error: 'Total pesanan kosong' };
    var id = 'M' + now.toString(36).toUpperCase() +
      Math.floor(Math.random() * 1296).toString(36).toUpperCase();
    var sh = ss.getSheetByName('Pesanan');
    sh.appendRow([
      id, room, now, now, meja, nama, metode, total, 'baru', JSON.stringify(cleanItems)
    ]);
    return { ok: true, id: id, total: total, status: 'baru' };
  } finally {
    lock.releaseLock();
  }
}

function orderFromRow_(row) {
  var items = [];
  try { items = JSON.parse(String(row[9] || '[]')) || []; } catch (err) { items = []; }
  return {
    id: String(row[0] || ''),
    createdAt: Number(row[2] || 0),
    updatedAt: Number(row[3] || 0),
    meja: String(row[4] || ''),
    nama: String(row[5] || ''),
    metode: String(row[6] || 'kasir'),
    total: Number(row[7] || 0),
    status: String(row[8] || 'baru'),
    items: items
  };
}

function findOrder_(ss, room, id) {
  var rows = sheetRows_(ss.getSheetByName('Pesanan'));
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][1]) === room && String(rows[i][0]) === id) return orderFromRow_(rows[i]);
  }
  return null;
}

function handleOrderCreate_(data) {
  return json_(createOrder_(SpreadsheetApp.getActiveSpreadsheet(), data));
}

function handleOrderList_(data) {
  var room = clean_(data.kode_toko || data.toko || data.room || '');
  if (!room) return json_({ ok: false, error: 'Kode toko kosong' });
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureDatabase_(ss);
  var rows = sheetRows_(ss.getSheetByName('Pesanan'));
  var list = [];
  for (var i = rows.length - 1; i >= 0 && list.length < 100; i--) {
    if (String(rows[i][1]) !== room) continue;
    list.push(orderFromRow_(rows[i]));
  }
  return json_({ ok: true, orders: list });
}

function handleOrderStatus_(data) {
  var room = clean_(data.kode_toko || data.toko || data.room || '');
  var id = clean_(data.id || '');
  var status = clean_(data.status || '').toLowerCase();
  if (!room || !id) return json_({ ok: false, error: 'Data pesanan belum lengkap' });
  if (['baru', 'dikonfirmasi', 'lunas', 'dibatalkan'].indexOf(status) < 0) {
    return json_({ ok: false, error: 'Status tidak dikenal' });
  }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return json_({ ok: false, error: 'Server sibuk, coba lagi' });
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureDatabase_(ss);
    var sh = ss.getSheetByName('Pesanan');
    var rows = sheetRows_(sh);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][1]) === room && String(rows[i][0]) === id) {
        sh.getRange(i + 2, 4).setValue(Date.now());
        sh.getRange(i + 2, 9).setValue(status);
        return json_({ ok: true, id: id, status: status });
      }
    }
    return json_({ ok: false, error: 'Pesanan tidak ditemukan' });
  } finally {
    lock.releaseLock();
  }
}

/** Simpan foto QRIS yang diunggah owner ke Drive, lalu simpan tautannya. */
function handleQrisUpload_(data) {
  var room = clean_(data.kode_toko || data.toko || data.room || '');
  var base64 = String(data.image || data.data || '');
  var mime = clean_(data.mime || 'image/png');
  if (!room || !base64) return json_({ ok: false, error: 'Data QRIS belum lengkap' });
  try {
    var cleanBase64 = base64.replace(/^data:[^;]+;base64,/, '');
    var blob = Utilities.newBlob(Utilities.base64Decode(cleanBase64), mime, 'qris-' + room.slice(0, 10) + '.png');
    var file = DriveApp.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    var url = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w512';
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureDatabase_(ss);
    upsertToko_(ss, room, 'qrPayUrl', url);
    return json_({ ok: true, url: url });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * Simpan foto produk dari aplikasi kasir ke Drive toko, lalu tulis tautannya
 * di kolom image pada tab Menu supaya QR Meja otomatis memakai foto yang sama.
 */
function handleProductPhotoUpload_(data) {
  var room = clean_(data.kode_toko || data.toko || data.room || '');
  var name = clean_(data.name);
  var category = clean_(data.category) || 'Umum';
  var base64 = String(data.image || '');
  var mime = clean_(data.mime || 'image/jpeg');
  var remove = data.remove === true || data.remove === 'true';
  if (!room || !name) return json_({ ok: false, error: 'Data foto produk belum lengkap' });
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureDatabase_(ss);
    var shMenu = ss.getSheetByName('Menu');
    var url = '';
    if (!remove && base64) {
      var cleanBase64 = base64.replace(/^data:[^;]+;base64,/, '');
      var slug = (name + '-' + category).replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase().slice(0, 40);
      var fileName = 'produk-' + room.slice(0, 8) + '-' + slug + '.jpg';
      var oldFiles = DriveApp.getFilesByName(fileName);
      while (oldFiles.hasNext()) {
        try { oldFiles.next().setTrashed(true); } catch (errTrash) {}
      }
      var blob = Utilities.newBlob(Utilities.base64Decode(cleanBase64), mime, fileName);
      var file = DriveApp.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      url = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w512';
    }
    var rows = sheetRows_(shMenu);
    var found = -1;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0]) !== room) continue;
      if (clean_(rows[i][1]).toLowerCase() !== name.toLowerCase()) continue;
      if ((clean_(rows[i][2]) || 'Umum').toLowerCase() !== category.toLowerCase()) continue;
      found = i;
      break;
    }
    if (found >= 0) {
      shMenu.getRange(found + 2, 9).setValue(url);
    } else if (url) {
      shMenu.appendRow([room, name, category, 0, '', 'true', 0, Date.now(), url]);
    }
    return json_({ ok: true, url: url });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
