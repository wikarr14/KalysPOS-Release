/**
 * KalysPOS — backend sinkron Google Sheet (Apps Script).
 *
 * Cara pakai singkat (lihat Panduan-Pembeli / Panduan-Developer):
 * 1. Salin Google Sheet template (make a copy).
 * 2. Buka di browser desktop, menu KalysPOS > Pasang.
 * 3. Izinkan akses sekali; script membuat deployment Web App otomatis
 *    (Execute as: Me, Who has access: Anyone) dan menampilkan URL /exec di popup.
 * 4. Salin URL itu ke aplikasi KalysPOS menu Sinkronisasi Cloud (atau pindai QR).
 *
 * Script ini tidak memerlukan kunci rahasia: URL /exec itu sendiri yang
 * menghubungkan aplikasi dengan sheet toko. Jangan bagikan URL ke luar toko.
 */

var APP_NAME = 'KalysPOS';
var APP_VERSION = '1.1';
var MAX_DEVICES = 3;
var MAX_PULL = 200;
var EVENT_RETENTION_DAYS = 730;
var GAS_API = 'https://script.googleapis.com/v1';
var USER_SETTINGS_URL = 'https://script.google.com/home/usersettings';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('KalysPOS')
    .addItem('Pasang', 'pasang')
    .addItem('Petunjuk deploy manual', 'petunjukDeploy')
    .addToUi();
}

/**
 * Menu utama: siapkan database, buat deployment Web App otomatis lewat
 * Apps Script API, lalu tampilkan popup berisi URL /exec siap salin.
 */
function pasang() {
  ensureDatabase_(SpreadsheetApp.getActiveSpreadsheet());
  var result = autoDeploy_();
  showPasangDialog_(result);
}

/** Dipanggil tombol "Coba lagi" dari popup; mengembalikan hasil ke dialog. */
function cobaPasang() {
  ensureDatabase_(SpreadsheetApp.getActiveSpreadsheet());
  return autoDeploy_();
}

/** Alias lama supaya menu/tautan lama tetap bekerja. */
function pasangDatabase() {
  pasang();
}

function autoDeploy_() {
  try {
    var scriptId = ScriptApp.getScriptId();
    var existing = findWebApp_(scriptId);
    if (existing) {
      PropertiesService.getScriptProperties().setProperty('WEBAPP_URL', existing);
      return { ok: true, url: existing, reused: true };
    }
    var version = apiFetch_(
      scriptId,
      '/versions',
      'post',
      { description: 'KalysPOS ' + new Date().toISOString() }
    );
    var versionNumber = version && version.versionNumber;
    if (!versionNumber) throw new Error('Gagal membuat versi script.');
    var deployment = null;
    try {
      deployment = apiFetch_(
        scriptId,
        '/deployments',
        'post',
        {
          versionNumber: versionNumber,
          manifestFileName: 'appsscript',
          description: 'KalysPOS Web App'
        }
      );
    } catch (firstError) {
      // Sebagian versi API memakai manifest bawaan tanpa nama file eksplisit.
      try {
        deployment = apiFetch_(
          scriptId,
          '/deployments',
          'post',
          { versionNumber: versionNumber, description: 'KalysPOS Web App' }
        );
      } catch (secondError) {
        throw firstError;
      }
    }
    var url = '';
    var entryPoints = (deployment && deployment.entryPoints) || [];
    for (var i = 0; i < entryPoints.length; i++) {
      var ep = entryPoints[i];
      if (ep && ep.entryPointType === 'WEB_APP' && ep.webApp && ep.webApp.url) {
        url = ep.webApp.url;
        break;
      }
    }
    if (!url && deployment && deployment.deploymentId) {
      url = 'https://script.google.com/macros/s/' + deployment.deploymentId + '/exec';
    }
    if (!url) throw new Error('URL Web App tidak ditemukan pada jawaban deployment.');
    PropertiesService.getScriptProperties().setProperty('WEBAPP_URL', url);
    return { ok: true, url: url, reused: false };
  } catch (err) {
    var message = String(err && err.message ? err.message : err);
    var apiHint = /Apps Script API|has not been used|disabled|PERMISSION_DENIED|accessNotConfigured/i
      .test(message);
    return {
      ok: false,
      error: message,
      apiDisabled: apiHint,
      enableUrl: USER_SETTINGS_URL
    };
  }
}

function findWebApp_(scriptId) {
  var data = apiFetch_(scriptId, '/deployments?pageSize=50', 'get', null);
  var list = (data && data.deployments) || [];
  for (var i = 0; i < list.length; i++) {
    var entryPoints = list[i].entryPoints || [];
    for (var j = 0; j < entryPoints.length; j++) {
      var ep = entryPoints[j];
      if (ep && ep.entryPointType === 'WEB_APP' && ep.webApp && ep.webApp.url) {
        return ep.webApp.url;
      }
    }
  }
  return '';
}

function apiFetch_(scriptId, path, method, body) {
  var options = {
    method: method || 'get',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  };
  if (body) {
    options.contentType = 'application/json';
    options.payload = JSON.stringify(body);
  }
  var response = UrlFetchApp.fetch(
    GAS_API + '/projects/' + encodeURIComponent(scriptId) + path,
    options
  );
  var code = response.getResponseCode();
  var text = response.getContentText();
  if (code < 200 || code >= 300) {
    var detail = text;
    try {
      var parsed = JSON.parse(text);
      if (parsed && parsed.error && parsed.error.message) detail = parsed.error.message;
    } catch (ignored) {}
    throw new Error('API ' + code + ': ' + detail);
  }
  return text ? JSON.parse(text) : {};
}

function showPasangDialog_(result) {
  var html = HtmlService.createHtmlOutput(buildPasangHtml_(result))
    .setWidth(430)
    .setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(html, 'KalysPOS — Pasang');
}

function buildPasangHtml_(result) {
  var initialJson = JSON.stringify(result || { ok: false, error: 'Tidak ada jawaban.' })
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<style>' +
    'body{font-family:Roboto,Arial,sans-serif;color:#1c2b24;margin:0;padding:18px;background:#f6fbf8;font-size:13px;line-height:1.5}' +
    'h2{color:#0f6b46;margin:0 0 4px;font-size:19px}' +
    '.sub{color:#4c6358;font-size:11px;margin-bottom:12px}' +
    '.card{background:#fff;border:1px solid #d5e7dc;border-radius:12px;padding:14px;margin-bottom:12px}' +
    'label{font-weight:600;font-size:11px;color:#355447;display:block;margin-bottom:4px}' +
    'input{width:100%;box-sizing:border-box;padding:9px;border:1px solid #b9d4c5;border-radius:8px;font-family:monospace;font-size:11px;color:#123c2a}' +
    '.btn{display:inline-block;border:0;border-radius:9px;padding:9px 14px;font-size:12px;font-weight:600;cursor:pointer;margin:8px 6px 0 0}' +
    '.primary{background:#0f7a4c;color:#fff}.ghost{background:#e7f3ec;color:#0f5a3b}' +
    '.ok{color:#0f6b46}.err{color:#b3261e;background:#fff1f0;border-color:#f3c3bf}' +
    'a{color:#0b6bcb;word-break:break-all}' +
    'ol{margin:6px 0 0 18px;padding:0}li{margin:2px 0}' +
    '.note{font-size:11px;color:#4c6358;margin-top:8px}' +
    '.hidden{display:none}' +
    '</style></head><body>' +
    '<h2>Pasang KalysPOS</h2>' +
    '<div class="sub">Database dan Web App sinkron disiapkan otomatis.</div>' +
    '<div id="loading" class="card">Sedang menyiapkan URL /exec…</div>' +
    '<div id="okBox" class="card hidden">' +
    '<div class="ok"><b>URL sinkron siap.</b> Salin URL berikut ke aplikasi KalysPOS:</div>' +
    '<label style="margin-top:10px">URL Web App (/exec)</label>' +
    '<input id="urlInput" readonly onclick="this.select()">' +
    '<button class="btn primary" onclick="copyUrl()">Salin URL</button>' +
    '<a id="openLink" target="_blank" class="btn ghost" style="text-decoration:none">Buka uji URL</a>' +
    '<div class="note">Tempel di menu <b>Sinkronisasi Cloud</b> pada aplikasi, atau tampilkan QR di HP owner lalu pindai dari HP kasir lain. Jangan bagikan URL ini ke luar toko.</div>' +
    '</div>' +
    '<div id="errBox" class="card err hidden">' +
    '<b id="errTitle">Deploy otomatis belum berhasil.</b>' +
    '<div id="errText" style="margin-top:6px;font-size:11px"></div>' +
    '<div id="apiHint" class="hidden" style="margin-top:8px">Aktifkan dulu <b>Google Apps Script API</b> di <a href="' + USER_SETTINGS_URL + '" target="_blank">' + USER_SETTINGS_URL + '</a>, lalu tekan Coba lagi. Bila pesan error menyebut project/console, buka tautan console yang ada di pesan itu lalu klik Enable.</div>' +
    '<button class="btn primary" id="retryBtn" onclick="retry()">Coba lagi</button>' +
    '<details style="margin-top:10px"><summary style="cursor:pointer;font-size:11px">Cara manual (cadangan)</summary>' +
    '<ol><li>Extensions &gt; Apps Script.</li><li>Deploy &gt; New deployment &gt; Web app.</li>' +
    '<li>Execute as: Me; Who has access: Anyone.</li><li>Deploy, izinkan akses, salin URL berakhiran /exec.</li></ol></details>' +
    '</div>' +
    '<div class="note">Butuh izin Google sekali saat pertama memakai menu ini.</div>' +
    '<script>' +
    'var current=null;' +
    'function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}' +
    'function linkify(s){return esc(s).replace(/(https?:\\/\\/[^\\s]+)/g,"<a href=\\"$1\\" target=\\"_blank\\">$1</a>");}' +
    'function render(res){' +
    'current=res;' +
    'document.getElementById("loading").className="card hidden";' +
    'if(res&&res.ok){' +
    'document.getElementById("errBox").className="card err hidden";' +
    'document.getElementById("okBox").className="card";' +
    'document.getElementById("urlInput").value=res.url||"";' +
    'document.getElementById("openLink").href=res.url||"#";' +
    '}else{' +
    'document.getElementById("okBox").className="card hidden";' +
    'document.getElementById("errBox").className="card err";' +
    'document.getElementById("errText").innerHTML=linkify((res&&res.error)?res.error:"Terjadi kesalahan.");' +
    'document.getElementById("apiHint").className=(res&&res.apiDisabled)?"":"hidden";' +
    '}}' +
    'function copyUrl(){' +
    'var input=document.getElementById("urlInput");' +
    'if(!input.value)return;' +
    'input.select();input.setSelectionRange(0,99999);' +
    'var done=false;' +
    'try{done=document.execCommand("copy");}catch(e){}' +
    'if(!done&&navigator.clipboard){navigator.clipboard.writeText(input.value);}' +
    'var btn=document.querySelector("#okBox .primary");btn.textContent="Tersalin";' +
    'setTimeout(function(){btn.textContent="Salin URL";},1800);' +
    '}' +
    'function retry(){' +
    'document.getElementById("loading").className="card";' +
    'document.getElementById("okBox").className="card hidden";' +
    'document.getElementById("errBox").className="card err hidden";' +
    'var b=document.getElementById("retryBtn");b.disabled=true;b.textContent="Memproses…";' +
    'google.script.run.withSuccessHandler(function(res){b.disabled=false;b.textContent="Coba lagi";render(res);})' +
    '.withFailureHandler(function(err){b.disabled=false;b.textContent="Coba lagi";render({ok:false,error:String(err&&err.message?err.message:err)});})' +
    '.cobaPasang();' +
    '}' +
    'render(' + initialJson + ');' +
    '</script></body></html>';
}

function petunjukDeploy() {
  SpreadsheetApp.getUi().alert(
    'Cara memasang KalysPOS:\n\n' +
    '1. Klik menu KalysPOS > Pasang.\n' +
    '2. Izinkan akses Google sekali saat diminta.\n' +
    '3. URL /exec muncul di popup — tekan Salin URL.\n' +
    '4. Tempel di aplikasi KalysPOS menu Sinkronisasi Cloud (atau pindai QR).\n\n' +
    'Jika popup meminta mengaktifkan Google Apps Script API, buka:\n' +
    USER_SETTINGS_URL + '\n\n' +
    'Deploy manual (cadangan):\n' +
    'Extensions > Apps Script > Deploy > New deployment > Web app >\n' +
    'Execute as: Me, Who has access: Anyone > Deploy > salin URL /exec.\n\n' +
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
