/**
 * GIÁO ÁN GIẢM MỠ – KICKBOXING · Web App ghi nhật ký tập luyện
 * ---------------------------------------------------------------
 * Cách dùng: xem README.md cùng thư mục.
 *  1. Tạo Google Sheet mới → Tiện ích mở rộng → Apps Script.
 *  2. Dán Code.gs, PlanData.gs, Index.html, GiaoAn.html (và appsscript.json).
 *  3. Chạy hàm setup() một lần (cấp quyền Sheet + Drive để lưu ảnh tiến độ).
 *  4. Deploy → New deployment → Web app (Execute as: Me · Access: Only myself).
 */

const CFG = {
  TZ: 'Asia/Ho_Chi_Minh',
  START: '2026-12-28',            // Thứ Hai tuần 1 (23–27/12 là tuần làm quen = tuần 0, không tính điểm)
  START_WEIGHT: 77,
  TARGETS: [['2026-12-28', 77], ['2027-01-17', 75], ['2027-02-21', 73.5], ['2027-04-18', 72], ['2027-06-27', 71]],
  DELOAD: [8, 16, 22],            // tuần giảm tải
  DELOAD_FACTOR: 0.6,             // giảm tải = 60% khối lượng
  TESTW: [1, 3, 8, 16, 26],       // tuần kiểm tra thể lực (tuần 1 = mốc xuất phát, Thứ 3 29/12)
  BLOOD_TESTS: ['2027-03-29', '2027-06-28'],
  SLEEP_TARGET_H: 6.5,            // 6h20 đêm + ngủ trưa
  WATER_TARGET_L: 2.5,
  MEAL_SCORE: { 'Đúng đĩa chuẩn': 100, 'Hơi nhiều': 60, 'Quá nhiều': 20, 'Bỏ bữa': 50 },
  TAGS: { 'Rượu bia': 40, 'Nội tạng/pate': 15, 'Nước ngọt/trà sữa': 15, 'Đồ chiên': 10, 'Bánh kẹo/ăn vặt': 10, 'Ăn sau 19:30': 10 },
  REASONS: ['Ngủ ít', 'Mệt', 'Đau', 'Hết giờ', 'Máy bận/thiếu dụng cụ', 'Ốm', 'Bận việc', 'Khác'],
  WEIGHTS: { tap: 0.40, an: 0.35, ngu: 0.15, nuoc: 0.10 },  // trọng số Điểm ngày
  HEIGHT_CM: 169,                 // dùng cho % mỡ ước tính và tỉ lệ bụng / chiều cao
  BASELINE: '2026-12-29',         // ngày đo mốc xuất phát (Thứ 3 đầu tuần 1)
  MEASURE_WEEKS: [4, 8, 12, 16, 20, 24, 26],   // đo đủ 6 vòng + chụp ảnh vào Chủ nhật cuối các tuần này
  PHOTO_FOLDER: 'Giáo án Kickboxing – Ảnh tiến độ',
  // Chỉ số xét nghiệm có sẵn: [nhóm, tên, đơn vị, ngưỡng thường dùng cho nam trưởng thành].
  // Mỗi nơi xét nghiệm có ngưỡng hơi khác: sửa ô ngưỡng trong app theo phiếu, app nhớ ngưỡng đó cho lần sau.
  // Ngưỡng viết dạng "≤ 40", "< 5,2", "≥ 1,0", "3,9–5,6".
  LABS: [
    ['Gan', 'AST (GOT)', 'U/L', '≤ 40'], ['Gan', 'ALT (GPT)', 'U/L', '≤ 40'], ['Gan', 'GGT', 'U/L', '≤ 50'],
    ['Gan', 'Bilirubin toàn phần', 'µmol/L', '≤ 17'], ['Gan', 'Albumin', 'g/L', '35–52'],
    ['Mỡ máu', 'Cholesterol toàn phần', 'mmol/L', '< 5,2'], ['Mỡ máu', 'Triglycerid', 'mmol/L', '< 1,7'],
    ['Mỡ máu', 'HDL-C', 'mmol/L', '≥ 1,0'], ['Mỡ máu', 'LDL-C', 'mmol/L', '< 3,4'],
    ['Đường huyết', 'Glucose lúc đói', 'mmol/L', '3,9–5,6'], ['Đường huyết', 'HbA1c', '%', '< 5,7'],
    ['Thận & axit uric', 'Acid uric', 'µmol/L', '≤ 420'], ['Thận & axit uric', 'Ure', 'mmol/L', '2,5–7,5'],
    ['Thận & axit uric', 'Creatinin', 'µmol/L', '62–120'], ['Thận & axit uric', 'eGFR', 'mL/ph/1,73m²', '≥ 90'],
    ['Công thức máu', 'Hồng cầu (RBC)', 'T/L', '4,2–5,8'], ['Công thức máu', 'Hemoglobin (HGB)', 'g/L', '130–170'],
    ['Công thức máu', 'Bạch cầu (WBC)', 'G/L', '4–10'], ['Công thức máu', 'Tiểu cầu (PLT)', 'G/L', '150–400'],
    ['Huyết áp & khác', 'Huyết áp tâm thu', 'mmHg', '< 130'], ['Huyết áp & khác', 'Huyết áp tâm trương', 'mmHg', '< 85'],
    ['Huyết áp & khác', 'Gan nhiễm mỡ (siêu âm, độ 0–3)', 'độ', '≤ 0']
  ]
};

const SH = { PLAN: 'GiaoAn', TAP: 'NhatKyTap', BUOI: 'NhatKyBuoi', NGAY: 'NhatKyNgay', KT: 'KiemTra', SD: 'SoDo', ANH: 'AnhTienDo', XN: 'XetNghiem', LQ: 'LamQuen', DASH: 'Dashboard' };

const HEAD = {
  TAP: ['Ngày', 'Tuần', 'GĐ', 'Thứ', 'ID bài', 'Tên bài', 'KH hiệp', 'KH số lượng', 'Đơn vị', 'KH khối lượng',
        'TT hiệp', 'TT số lượng', 'TT khối lượng', '% hoàn thành', 'Trạng thái', 'Bài thay thế', 'Lý do', 'Ghi chú', 'Cập nhật'],
  BUOI: ['Ngày', 'Tuần', 'GĐ', 'Thứ', 'Buổi', 'Giờ bắt đầu', 'Giờ kết thúc', 'Số phút', 'RPE buổi', 'Tải (RPE×phút)',
         'Cảm nhận (1-5)', 'Số bài KH', 'Đủ', 'Thiếu', 'Vượt', 'Bỏ', 'Thay', 'Chưa ghi', '% hoàn thành buổi', 'Ghi chú', 'Cập nhật'],
  NGAY: ['Ngày', 'Tuần', 'GĐ', 'Đi ngủ (đêm trước)', 'Thức dậy', 'Ngủ đêm (giờ)', 'Ngủ trưa (phút)', 'Tổng ngủ (giờ)',
         'Bữa sáng', 'Bữa trưa', 'Bữa tối', 'Vi phạm', 'Số vi phạm', 'Nước (L)', 'Bước chân', 'Nhịp tim sáng',
         'Cân (kg)', 'Vòng bụng (cm)', 'Năng lượng (1-5)', 'Điểm ăn uống', 'Điểm ngủ', 'Điểm nước', 'Ghi chú', 'Cập nhật'],
  KT: ['Ngày', 'Tuần', 'Cân (kg)', 'Vòng bụng (cm)', 'Chống đẩy tối đa', 'Plank (giây)', 'Nhảy dây liên tục (cái)',
       '20 vòng cầu thang (giây)', 'Số hiệp 3′ giữ kỹ thuật', 'Nhịp tim sáng', 'Ghi chú', 'Cập nhật'],
  SD: ['Ngày', 'Tuần', 'Cân (kg)', 'Bụng ngang rốn (cm)', 'Cổ (cm)', 'Hông (cm)', 'Ngực (cm)', 'Đùi phải (cm)', 'Bắp tay phải (cm)',
       '% mỡ ước tính', 'Bụng / chiều cao', 'Khối nạc ước tính (kg)', 'Ghi chú', 'Cập nhật'],
  ANH: ['Ngày', 'Tuần', 'Tư thế', 'Mở ảnh', 'File ID', 'Thumb ID', 'Cập nhật'],
  XN: ['Ngày', 'Tuần', 'Nhóm', 'Chỉ số', 'Giá trị', 'Đơn vị', 'Ngưỡng', 'Đánh giá', 'Nơi xét nghiệm / ghi chú', 'Cập nhật'],
  LQ: ['Mã', 'Động tác', 'Buổi học', 'Trạng thái', 'Ngày đánh dấu', 'Ghi chú', 'Cập nhật']
};
const TEXT_COLS = { BUOI: ['Giờ bắt đầu', 'Giờ kết thúc'], NGAY: ['Đi ngủ (đêm trước)', 'Thức dậy'] };
const WEEK_ROW = 20;   // hàng tiêu đề bảng tuần trên Dashboard (biểu đồ trỏ vào đây)

/* ============================ MENU / WEB APP ============================ */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('🥊 Giáo án')
    .addItem('Cập nhật Dashboard', 'capNhatDashboard')
    .addSeparator()
    .addItem('Cài đặt lần đầu / sửa cấu trúc', 'setup')
    .addItem('Nạp lại giáo án gốc (ghi đè sheet GiaoAn)', 'napLaiGiaoAn')
    .addToUi();
}

function doGet(e) {
  if (e && e.parameter && e.parameter.page === 'giaoan') return giaoAnPage_();
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Giáo án Kickboxing')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .addMetaTag('mobile-web-app-capable', 'yes')
    .addMetaTag('apple-mobile-web-app-capable', 'yes');
}

/** Trang giáo án đầy đủ (file GiaoAn.html = bản sao của GiaoAn_GiamMo_Kickboxing.html), mở bằng URL ?page=giaoan. */
function giaoAnPage_() {
  const url = appUrl_();
  let html = HtmlService.createHtmlOutputFromFile('GiaoAn').getContent();
  const inject =
    '<a href="' + url + '" target="_top" style="position:fixed;right:14px;bottom:18px;z-index:99;background:#e8590c;color:#fff;' +
    'padding:11px 18px;border-radius:999px;font:600 15px system-ui,sans-serif;text-decoration:none;box-shadow:0 3px 10px rgba(0,0,0,.25)">‹ Về app</a>' +
    '<script>(function(){' +
    // Trong khung của Apps Script: link nội trang (#...) tự cuộn, link ngoài (YouTube) mở tab mới.
    'document.addEventListener("click",function(ev){var a=ev.target.closest&&ev.target.closest("a[href]");if(!a)return;' +
    'var h=a.getAttribute("href");if(h.charAt(0)==="#"){ev.preventDefault();var t=document.getElementById(h.slice(1));if(t)t.scrollIntoView({behavior:"smooth"});}' +
    'else if(!a.target){a.target="_blank";}},true);' +
    // Ẩn 2 phần lưu trong trình duyệt (cân nặng, đánh dấu buổi) – app đã ghi những thứ này vào Sheet.
    'var hid=0;["wDate","trk"].forEach(function(id){var el=document.getElementById(id);var c=el&&el.closest(".card");if(c){c.style.display="none";hid++;}});' +
    'var s=document.getElementById("theodoi");if(s&&hid){var n=document.createElement("div");n.className="card";' +
    'n.innerHTML="<p>📱 <b>Ghi nhật ký trong app</b> (lưu vào Google Sheet): cân nặng và vòng bụng ở tab <b>Ngày</b>, đánh dấu từng bài ở tab <b>Buổi tập</b>, tiến độ ở tab <b>Tổng kết</b>.</p>";' +
    's.insertBefore(n,s.children[1]||null);}' +
    '})();<\/script>';
  const i = html.lastIndexOf('</body>');
  html = i >= 0 ? html.slice(0, i) + inject + html.slice(i) : html + inject;
  return HtmlService.createHtmlOutput(html)
    .setTitle('Giáo án giảm mỡ & Kickboxing')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function appUrl_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

/* ============================ CÀI ĐẶT ============================ */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SS_ID', ss.getId());
  ss.setSpreadsheetTimeZone(CFG.TZ);

  const plan = ensureSheet_(ss, SH.PLAN, PLAN_HEADERS);
  if (plan.getLastRow() < 2) writePlan_(plan);

  const tap = ensureSheet_(ss, SH.TAP, HEAD.TAP);
  const buoi = ensureSheet_(ss, SH.BUOI, HEAD.BUOI);
  const ngay = ensureSheet_(ss, SH.NGAY, HEAD.NGAY);
  const kt = ensureSheet_(ss, SH.KT, HEAD.KT);
  const sd = ensureSheet_(ss, SH.SD, HEAD.SD), anh = ensureSheet_(ss, SH.ANH, HEAD.ANH), xn = ensureSheet_(ss, SH.XN, HEAD.XN);
  [tap, buoi, ngay, kt, sd, anh, xn].forEach(sh => sh.getRange('A2:A').setNumberFormat('dd/mm/yyyy'));
  TEXT_COLS.BUOI.forEach(h => textCol_(buoi, HEAD.BUOI, h));
  TEXT_COLS.NGAY.forEach(h => textCol_(ngay, HEAD.NGAY, h));
  listValidation_(tap, HEAD.TAP.indexOf('Trạng thái') + 1, ['Đủ', 'Thiếu', 'Vượt', 'Bỏ', 'Thay']);
  listValidation_(tap, HEAD.TAP.indexOf('Lý do') + 1, CFG.REASONS);

  needLq_();
  photoFolder_();   // tạo thư mục ảnh trên Google Drive (lần đầu sẽ hỏi quyền Drive)
  setupDashboard_(ss);
  capNhatDashboard();

  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'capNhatDashboard')) {
    ScriptApp.newTrigger('capNhatDashboard').timeBased().everyDays(1).atHour(22).create();
  }
  ['Sheet1', 'Trang tính1'].forEach(n => {
    const s = ss.getSheetByName(n);
    if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
}

function napLaiGiaoAn() {
  const ui = SpreadsheetApp.getUi();
  const ok = ui.alert('Nạp lại giáo án gốc?', 'Sheet GiaoAn sẽ bị ghi đè bằng giáo án gốc. Nhật ký đã ghi không bị ảnh hưởng.', ui.ButtonSet.YES_NO);
  if (ok === ui.Button.YES) writePlan_(ss_().getSheetByName(SH.PLAN));
}

function ensureSheet_(ss, name, header) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#f1f3f4').setWrap(true);
  sh.setFrozenRows(1);
  return sh;
}
function writePlan_(sh) {
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  sh.getRange(2, 1, PLAN_SEED.length, PLAN_HEADERS.length).setNumberFormat('@').setValues(PLAN_SEED.map(r => r.map(String)));
  sh.setFrozenColumns(1);
}
function textCol_(sh, head, name) { sh.getRange(2, head.indexOf(name) + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@'); }
function listValidation_(sh, col, list) {
  sh.getRange(2, col, sh.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).build());
}

/* ============================ API CHO APP ============================ */
function apiBootstrap(k, withStatic) {
  k = k || todayKey_();
  const all = readPlan_();
  const P = planFor_(k, all);
  const out = {
    date: k, week: P.w, phase: P.p, day: P.d, deload: P.deload, testWeek: CFG.TESTW.indexOf(P.w) >= 0,
    info: dayInfo_(P) || null, plan: P.rows,
    logs: rowsByDate_(SH.TAP, k), session: rowsByDate_(SH.BUOI, k)[0] || null,
    daily: rowsByDate_(SH.NGAY, k)[0] || null, test: rowsByDate_(SH.KT, k)[0] || null,
    body: rowsByDate_(SH.SD, k)[0] || null, labs: rowsByDate_(SH.XN, k), labLast: labLast_(k), weightNear: weightNear_(k), neckNear: neckNear_(addDaysKey_(k, -1)), refs: refs_(k),
    target: round_(targetAt_(k), 1), lq: lqState_()
  };
  if (withStatic) {
    const names = {};
    all.forEach(r => { if (r.scored) names[r.name] = 1; });
    out.static = {
      poses: POSES, reasons: CFG.REASONS, mealScore: CFG.MEAL_SCORE, tags: CFG.TAGS,
      names: Object.keys(names).sort(), sleepTarget: CFG.SLEEP_TARGET_H, waterTarget: CFG.WATER_TARGET_L,
      start: CFG.START, testWeeks: CFG.TESTW, labs: CFG.LABS, lq: typeof LQ_SEED !== 'undefined' ? LQ_SEED : [], appUrl: appUrl_(), height: CFG.HEIGHT_CM, measureDays: measureDays_(), testDays: testDays_()
    };
  }
  return out;
}

/** p = {date, start, end, rpe, feel, note, items:[{id, status:'Đủ'|'Sửa'|'Bỏ'|'Thay'|'', ttSets, ttQty, replace, reason, note}]} */
function apiSaveSession(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const k = p.date, P = planFor_(k), now = new Date();
    const byId = {}; P.rows.forEach(r => byId[r.id] = r);
    const tap = sheet_(SH.TAP), data = readAll_(tap), at = {};
    data.forEach((r, i) => { if (key_(r[0]) === k) at[String(r[4])] = i + 2; });
    const updates = [], appends = [], deletes = [];
    (p.items || []).forEach(it => {
      const pl = byId[it.id]; if (!pl || !pl.scored) return;
      if (!it.status) { if (at[it.id]) deletes.push(at[it.id]); return; }
      const c = calcItem_(pl, it);
      const row = [date_(k), P.w, P.p, P.d, pl.id, pl.name, pl.kSets, pl.kQty, pl.unit, pl.kVol,
                   c.ttSets, c.ttQty, c.ttVol, c.pct, c.status, it.replace || '', c.reason, it.note || '', now];
      if (at[it.id]) updates.push([at[it.id], row]); else appends.push(row);
    });
    updates.forEach(u => tap.getRange(u[0], 1, 1, u[1].length).setValues([u[1]]));
    if (appends.length) tap.getRange(tap.getLastRow() + 1, 1, appends.length, appends[0].length).setValues(appends);
    deletes.sort((a, b) => b - a).forEach(r => tap.deleteRow(r));

    const S = sessionStats_(P, rowsByDate_(SH.TAP, k));
    const mins = minutes_(p.start, p.end), rpe = num_(p.rpe);
    const srow = [date_(k), P.w, P.p, P.d, (dayInfo_(P) || {}).title || '', p.start || '', p.end || '', mins, rpe,
                  (mins !== '' && rpe !== '') ? mins * rpe : '', num_(p.feel), S.planned, S['Đủ'], S['Thiếu'], S['Vượt'],
                  S['Bỏ'], S['Thay'], S.unlogged, S.pct, p.note || '', now];
    upsertByDate_(SH.BUOI, k, srow);
    return { ok: true, summary: S, minutes: mins };
  } finally { lock.releaseLock(); }
}

/** p = {date, bed, wake, nap, mSang, mTrua, mToi, tags:[], water, steps, hr, weight, waist, energy, note} */
function apiSaveDaily(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const k = p.date, w = weekOf_(k), c = dailyCalc_(p);
    const row = [date_(k), w, phaseOf_(w), p.bed || '', p.wake || '', c.night, num_(p.nap), c.total,
                 p.mSang || '', p.mTrua || '', p.mToi || '', (p.tags || []).join(', '), (p.tags || []).length,
                 num_(p.water), num_(p.steps), num_(p.hr), num_(p.weight), num_(p.waist), num_(p.energy),
                 c.diet, c.sleep, c.water, p.note || '', new Date()];
    upsertByDate_(SH.NGAY, k, row);
    syncDerived_(k);
    return { ok: true, calc: c };
  } finally { lock.releaseLock(); }
}

/** p = {date, pushup, plank, rope, stairs, rounds, note}. Cân, vòng bụng, nhịp tim tự lấy từ NhatKyNgay / SoDo cùng ngày. */
function apiSaveTest(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const k = p.date, old = rowsByDate_(SH.KT, k)[0] || {};
    const row = [date_(k), weekOf_(k), num_(old['Cân (kg)']), num_(old['Vòng bụng (cm)']), num_(p.pushup), num_(p.plank), num_(p.rope),
                 num_(p.stairs), num_(p.rounds), num_(old['Nhịp tim sáng']), p.note || '', new Date()];
    upsertByDate_(SH.KT, k, row);
    syncDerived_(k);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/** p = {date, waist, neck, hip, chest, thigh, arm, note} – số đo cơ thể (cm) */
function apiSaveBody(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    need_('SD');
    const k = p.date, d = rowsByDate_(SH.NGAY, k)[0];
    const wt = d && num_(d['Cân (kg)']) !== '' ? num_(d['Cân (kg)']) : weightNear_(k);
    const neck = num_(p.neck) !== '' ? num_(p.neck) : neckNear_(addDaysKey_(k, -1));
    const c = bodyCalc_(wt, num_(p.waist), neck);
    const row = [date_(k), weekOf_(k), wt, num_(p.waist), num_(p.neck), num_(p.hip), num_(p.chest), num_(p.thigh), num_(p.arm),
                 c.bf, c.whtr, c.lean, p.note || '', new Date()];
    upsertByDate_(SH.SD, k, row);
    syncDerived_(k);
    return { ok: true, calc: c, weight: wt };
  } finally { lock.releaseLock(); }
}

/* ---------- xét nghiệm & chỉ số sức khỏe: mỗi chỉ số 1 dòng (Ngày, Chỉ số, Giá trị, Ngưỡng…) ---------- */
/** p = {date, place, items:[{group, name, value, unit, range}]} – ghi đè toàn bộ chỉ số của ngày đó */
function apiSaveLabs(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    need_('XN');
    const k = p.date, sh = sheet_(SH.XN), data = readAll_(sh);
    for (let i = data.length - 1; i >= 0; i--) if (key_(data[i][0]) === k) sh.deleteRow(i + 2);
    const rows = (p.items || []).filter(it => it && String(it.name || '').trim() && num_(it.value) !== '').map(it => {
      const v = num_(it.value), range = String(it.range || '').trim();
      return [date_(k), weekOf_(k), it.group || 'Khác', String(it.name).trim(), v, String(it.unit || '').trim(), range, labStatus_(v, range), p.place || '', new Date()];
    });
    if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    return { ok: true, n: rows.length };
  } finally { lock.releaseLock(); }
}
/** Ngưỡng dạng "≤ 40", "< 5,2", "≥ 1,0", "> 60", "3,9–5,6" → {min, max, minX, maxX} (X = không tính dấu bằng) */
function labRange_(txt) {
  const s = String(txt || '').replace(/,/g, '.').replace(/\s/g, '');
  let m = s.match(/^(≤|<=|<)(\d+(?:\.\d+)?)$/); if (m) return { max: +m[2], maxX: m[1] === '<' };
  m = s.match(/^(≥|>=|>)(\d+(?:\.\d+)?)$/); if (m) return { min: +m[2], minX: m[1] === '>' };
  m = s.match(/^(\d+(?:\.\d+)?)[–—~-](\d+(?:\.\d+)?)$/); if (m) return { min: +m[1], max: +m[2] };
  return null;
}
function labStatus_(v, range) {
  const r = labRange_(range); if (v === '' || v == null || !r) return '';
  if (r.max != null && (v > r.max || (r.maxX && v >= r.max))) return 'Cao';
  if (r.min != null && (v < r.min || (r.minX && v <= r.min))) return 'Thấp';
  return 'Bình thường';
}
/** Lần gần nhất trước ngày k của từng chỉ số (để gợi ý ngưỡng và so sánh khi nhập) */
function labLast_(k) {
  const o = {};
  readObjs_(SH.XN).filter(r => r['Ngày'] < k).sort((a, b) => a['Ngày'] < b['Ngày'] ? -1 : 1)
    .forEach(r => o[r['Chỉ số']] = { d: r['Ngày'], v: r['Giá trị'], unit: r['Đơn vị'], range: r['Ngưỡng'], st: r['Đánh giá'], group: r['Nhóm'] });
  return o;
}
/** Danh sách các phiếu xét nghiệm (mới nhất trước) + bảng so sánh các lần */
function apiLabHistory() {
  const by = {}, order = CFG.LABS.map(x => x[1]), ix = n => { const i = order.indexOf(n); return i < 0 ? 999 : i; };
  readObjs_(SH.XN).forEach(r => {
    const k = r['Ngày']; if (!k) return;
    const g = by[k] || (by[k] = { date: k, week: weekOf_(k), place: '', items: [] });
    g.place = g.place || r['Nơi xét nghiệm / ghi chú'] || '';
    g.items.push({ group: r['Nhóm'] || 'Khác', name: r['Chỉ số'], unit: r['Đơn vị'] || '', value: r['Giá trị'], range: r['Ngưỡng'] || '', st: r['Đánh giá'] || '' });
  });
  const list = Object.keys(by).sort().reverse().map(k => { by[k].items.sort((a, b) => ix(a.name) - ix(b.name)); return by[k]; });
  return { list: list, table: labTable_() };
}
/** Dữ liệu để nhập / sửa phiếu của 1 ngày lấy máu */
function apiLabsFor(k) { return { date: k, labs: rowsByDate_(SH.XN, k), labLast: labLast_(k) }; }
/** Bảng lịch sử: dòng = chỉ số (theo thứ tự CFG.LABS rồi chỉ số tự thêm), cột = ngày xét nghiệm */
function labTable_() {
  const all = readObjs_(SH.XN);
  const dates = all.map(r => r['Ngày']).filter((d, i, a) => a.indexOf(d) === i).sort();
  const order = CFG.LABS.map(x => x[1]);
  const names = all.map(r => r['Chỉ số']).filter((n, i, a) => a.indexOf(n) === i)
    .sort((a, b) => (order.indexOf(a) < 0 ? 999 : order.indexOf(a)) - (order.indexOf(b) < 0 ? 999 : order.indexOf(b)));
  const rows = names.map(n => {
    const rs = all.filter(r => r['Chỉ số'] === n).sort((a, b) => a['Ngày'] < b['Ngày'] ? -1 : 1), last = rs[rs.length - 1];
    return { group: last['Nhóm'], name: n, unit: last['Đơn vị'], range: last['Ngưỡng'],
      vals: dates.map(d => { const r = rs.find(x => x['Ngày'] === d); return r ? { v: r['Giá trị'], st: r['Đánh giá'] } : null; }) };
  });
  return { dates: dates, rows: rows };
}

/* ---------- ảnh tiến độ: lưu trong Google Drive của chính tài khoản này ---------- */
const POSE_FILE = { 'Trước': 'truoc', 'Nghiêng': 'nghieng', 'Sau': 'sau' };
/** p = {date, pose, full, thumb} – full / thumb là JPEG base64 đã thu nhỏ trên điện thoại */
function apiUploadPhoto(p) {
  if (!POSE_FILE[p.pose]) throw new Error('Tư thế ảnh không hợp lệ');
  if (!p.full || !p.thumb) throw new Error('Thiếu dữ liệu ảnh');
  const k = p.date, folder = photoFolder_(), name = k + '_' + POSE_FILE[p.pose] + '.jpg';
  const full = folder.createFile(Utilities.newBlob(Utilities.base64Decode(p.full), 'image/jpeg', name));
  const th = subFolder_(folder, '_thu-nho').createFile(Utilities.newBlob(Utilities.base64Decode(p.thumb), 'image/jpeg', name));
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    need_('ANH');
    const sh = sheet_(SH.ANH), data = readAll_(sh), iF = HEAD.ANH.indexOf('File ID'), iT = HEAD.ANH.indexOf('Thumb ID');
    const row = [date_(k), weekOf_(k), p.pose, '=HYPERLINK("' + viewUrl_(full.getId()) + '","Mở ảnh")', full.getId(), th.getId(), new Date()];
    const i = data.findIndex(r => key_(r[0]) === k && String(r[2]) === p.pose);
    if (i >= 0) { trash_(data[i][iF]); trash_(data[i][iT]); sh.getRange(i + 2, 1, 1, row.length).setValues([row]); }
    else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  } finally { lock.releaseLock(); }
  return { ok: true, item: { pose: p.pose, id: full.getId(), url: viewUrl_(full.getId()), thumb: p.thumb } };
}
/** Xoá 1 ảnh: chuyển file vào Thùng rác Drive (khôi phục được 30 ngày) và bỏ dòng trong sheet AnhTienDo */
function apiDeletePhoto(k, pose) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_(SH.ANH); if (!sh) return { ok: true };
    const data = readAll_(sh), iF = HEAD.ANH.indexOf('File ID'), iT = HEAD.ANH.indexOf('Thumb ID');
    const i = data.findIndex(r => key_(r[0]) === k && String(r[2]) === pose);
    if (i >= 0) { trash_(data[i][iF]); trash_(data[i][iT]); sh.deleteRow(i + 2); }
    return { ok: true };
  } finally { lock.releaseLock(); }
}
/** Ảnh của ngày k + 1 bộ để so sánh (mốc; nếu k chính là mốc thì lần chụp gần nhất) */
function apiPhotoView(k) {
  const rows = readObjs_(SH.ANH);
  const dates = rows.map(r => r['Ngày']).filter((d, i, a) => a.indexOf(d) === i).sort();
  const pick = d => Object.keys(POSE_FILE).map(pose => {
    const r = rows.find(x => x['Ngày'] === d && x['Tư thế'] === pose);
    return r ? photoItem_(r) : { pose: pose };
  });
  const others = dates.filter(d => d !== k), cmp = others.length ? (k === dates[0] ? others[others.length - 1] : others[0]) : null;
  return { date: k, first: dates[0] || '', cur: pick(k), cmp: cmp ? { date: cmp, items: pick(cmp) } : null };
}
function photoItem_(r) {
  let thumb = '';
  try { thumb = Utilities.base64Encode(DriveApp.getFileById(String(r['Thumb ID'])).getBlob().getBytes()); } catch (e) {}
  return { pose: r['Tư thế'], id: String(r['File ID']), url: viewUrl_(r['File ID']), thumb: thumb };
}
function photoFolder_() {
  const P = PropertiesService.getScriptProperties(), id = P.getProperty('PHOTO_FOLDER');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const it = DriveApp.getFoldersByName(CFG.PHOTO_FOLDER);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(CFG.PHOTO_FOLDER);
  P.setProperty('PHOTO_FOLDER', f.getId());
  return f;
}
function subFolder_(f, name) { const it = f.getFoldersByName(name); return it.hasNext() ? it.next() : f.createFolder(name); }
function viewUrl_(id) { return 'https://drive.google.com/file/d/' + id + '/view'; }
function trash_(id) { if (id) try { DriveApp.getFileById(String(id)).setTrashed(true); } catch (e) {} }

/* ---------- số đo: tính toán & đồng bộ để mỗi con số chỉ nhập 1 lần ---------- */
/** % mỡ ước tính theo công thức US Navy cho nam (cm): 495 / (1,0324 − 0,19077·log10(bụng − cổ) + 0,15456·log10(chiều cao)) − 450 */
function bodyCalc_(weight, waist, neck) {
  const H = CFG.HEIGHT_CM;
  const bf = waist !== '' && neck !== '' && waist - neck > 0
    ? round_(495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(H)) - 450, 1) : '';
  return { bf: bf, whtr: waist === '' ? '' : round_(waist / H, 3), lean: bf === '' || weight === '' ? '' : round_(weight * (1 - bf / 100), 1) };
}
/** cân của ngày k, hoặc lần cân gần nhất trong 3 ngày trước đó */
/** Số để so khi nhập: mốc (lần đầu tiên có số đó) và lần trước (gần nhất trước ngày k), cho từng chỉ số. */
function refs_(k) {
  const src = [
    [SH.NGAY, { weight: 'Cân (kg)', hr: 'Nhịp tim sáng' }],
    [SH.SD, { weight: 'Cân (kg)', waist: 'Bụng ngang rốn (cm)', neck: 'Cổ (cm)', hip: 'Hông (cm)', chest: 'Ngực (cm)', thigh: 'Đùi phải (cm)', arm: 'Bắp tay phải (cm)', bf: '% mỡ ước tính' }],
    [SH.KT, { weight: 'Cân (kg)', pushup: 'Chống đẩy tối đa', plank: 'Plank (giây)', rope: 'Nhảy dây liên tục (cái)', stairs: '20 vòng cầu thang (giây)', rounds: 'Số hiệp 3′ giữ kỹ thuật' }]
  ];
  const pts = {};
  src.forEach(([sh, m]) => readObjs_(sh).forEach(r => {
    const d = r['Ngày']; if (!d) return;
    Object.keys(m).forEach(key => {
      const v = num_(r[m[key]]); if (v === '') return;
      const L = pts[key] = pts[key] || {}; if (L[d] == null) L[d] = v;
    });
  }));
  const out = {};
  Object.keys(pts).forEach(key => {
    const ds = Object.keys(pts[key]).sort(), prev = ds.filter(d => d < k).pop();
    out[key] = { base: { d: ds[0], v: pts[key][ds[0]] }, prev: prev ? { d: prev, v: pts[key][prev] } : null };
  });
  return out;
}
function weightNear_(k) {
  const lo = addDaysKey_(k, -3);
  const r = readObjs_(SH.NGAY).filter(d => d['Ngày'] <= k && d['Ngày'] >= lo && num_(d['Cân (kg)']) !== '').sort((a, b) => a['Ngày'] < b['Ngày'] ? 1 : -1)[0];
  return r ? num_(r['Cân (kg)']) : '';
}
/** vòng cổ lần đo gần nhất tới ngày k (cổ ít thay đổi, chỉ đo mỗi 4 tuần) */
function neckNear_(k) {
  const r = readObjs_(SH.SD).filter(d => d['Ngày'] <= k && num_(d['Cổ (cm)']) !== '').sort((a, b) => a['Ngày'] < b['Ngày'] ? 1 : -1)[0];
  return r ? num_(r['Cổ (cm)']) : '';
}
/** Chép cân / nhịp tim (từ NhatKyNgay) và vòng bụng (từ SoDo) sang SoDo và KiemTra cùng ngày, tính lại % mỡ */
function syncDerived_(k) {
  const d = rowsByDate_(SH.NGAY, k)[0], b = rowsByDate_(SH.SD, k)[0], t = rowsByDate_(SH.KT, k)[0];
  const wt = d && num_(d['Cân (kg)']) !== '' ? num_(d['Cân (kg)']) : weightNear_(k);
  if (b) {
    const neck = num_(b['Cổ (cm)']) !== '' ? num_(b['Cổ (cm)']) : neckNear_(addDaysKey_(k, -1));
    const c = bodyCalc_(wt, num_(b['Bụng ngang rốn (cm)']), neck);
    setCells_(SH.SD, k, { 'Cân (kg)': wt, '% mỡ ước tính': c.bf, 'Bụng / chiều cao': c.whtr, 'Khối nạc ước tính (kg)': c.lean });
  }
  if (t) {
    const or = (v, old) => v !== '' ? v : num_(old);
    setCells_(SH.KT, k, {
      'Cân (kg)': or(wt, t['Cân (kg)']),
      'Vòng bụng (cm)': or(b ? num_(b['Bụng ngang rốn (cm)']) : '', t['Vòng bụng (cm)']),
      'Nhịp tim sáng': or(d ? num_(d['Nhịp tim sáng']) : '', t['Nhịp tim sáng'])
    });
  }
}
function setCells_(name, k, obj) {
  const sh = sheet_(name); if (!sh || sh.getLastRow() < 2) return;
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), data = readAll_(sh);
  const i = data.findIndex(r => key_(r[0]) === k); if (i < 0) return;
  Object.keys(obj).forEach(h => { const c = head.indexOf(h); if (c >= 0) sh.getRange(i + 2, c + 1).setValue(obj[h]); });
}
/** tạo sheet còn thiếu (khi chưa chạy lại setup sau khi cập nhật code) */
/* ---------- Tuần làm quen: tiến độ học từng động tác (1 dòng / động tác, không theo ngày) ---------- */
const LQ_ST = ['Làm được', 'Cần tập thêm'];
function needLq_() {
  if (sheet_(SH.LQ)) return;
  const sh = ensureSheet_(ss_(), SH.LQ, HEAD.LQ);
  sh.getRange('E2:E').setNumberFormat('dd/mm/yyyy');
  listValidation_(sh, 4, LQ_ST);
}
function lqTotal_() { return typeof LQ_SEED === 'undefined' ? 0 : LQ_SEED.reduce((n, g) => n + g.items.length, 0); }
function lqState_() {
  const out = {};
  readObjs_(SH.LQ).forEach(o => { out[String(o['Mã'])] = { status: String(o['Trạng thái'] || ''), note: String(o['Ghi chú'] || ''), date: String(o['Ngày đánh dấu'] || '').slice(0, 10) }; });
  return out;
}
/** p = {date, items:[{id, name, group, status:'Làm được'|'Cần tập thêm'|'', note}]} */
function apiSaveLq(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    needLq_();
    const sh = sheet_(SH.LQ), data = readAll_(sh).map(r => r.slice(0, HEAD.LQ.length)), at = {};
    data.forEach((r, i) => { at[String(r[0])] = i; });
    const d = date_(p.date || todayKey_()), now = new Date(), add = [];
    (p.items || []).forEach(it => {
      const id = String(it.id || ''); if (!id) return;
      const st = LQ_ST.indexOf(it.status) >= 0 ? it.status : '', note = String(it.note || '').trim(), i = at[id];
      if (i == null) { if (st || note) add.push([id, it.name || '', it.group || '', st, st ? d : '', note, now]); return; }
      const old = data[i];
      if (old[3] === st && String(old[5] || '') === note) return;
      data[i] = [id, it.name || old[1], it.group || old[2], st, st ? (old[3] === st && old[4] ? old[4] : d) : '', note, now];
    });
    if (data.length) sh.getRange(2, 1, data.length, HEAD.LQ.length).setValues(data);
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, HEAD.LQ.length).setValues(add);
    const S = lqState_(), ids = Object.keys(S);
    return { ok: true, done: ids.filter(k => S[k].status === 'Làm được').length, more: ids.filter(k => S[k].status === 'Cần tập thêm').length, total: lqTotal_(), lq: S };
  } finally { lock.releaseLock(); }
}
function need_(key) { if (!sheet_(SH[key])) ensureSheet_(ss_(), SH[key], HEAD[key]).getRange('A2:A').setNumberFormat('dd/mm/yyyy'); }
/** Ngày đo đầy đủ 6 vòng + chụp ảnh: mốc, rồi Chủ nhật cuối các tuần CFG.MEASURE_WEEKS */
/** Ngày làm bài kiểm tra thể lực: mốc (đủ bài), 1 tuần sau mốc (nhanh 3 bài), rồi Thứ 7 của các tuần kiểm tra */
function testDays_() {
  const o = [{ date: CFG.BASELINE, kind: 'full' }, { date: addDaysKey_(CFG.BASELINE, 7), kind: 'quick' }];
  CFG.TESTW.filter(w => w > 1).forEach(w => o.push({ date: addDaysKey_(CFG.START, (w - 1) * 7 + 5), kind: 'full' }));
  return o;
}
function measureDays_() { return [CFG.BASELINE].concat(CFG.MEASURE_WEEKS.map(w => addDaysKey_(CFG.START, w * 7 - 1))); }

function apiDashboard() { const D = compute_(); writeDashboard_(D); return D; }
function capNhatDashboard() { writeDashboard_(compute_()); }

/* ============================ TÍNH TOÁN ============================ */
function calcItem_(pl, it) {
  let s = it.status, ttSets = '', ttQty = '', ttVol = '', pct = 0;
  if (s === 'Đủ') { ttSets = pl.kSets; ttQty = pl.kQty; ttVol = pl.kVol; pct = 100; }
  else if (s === 'Bỏ') { ttSets = 0; ttQty = 0; ttVol = 0; pct = 0; }
  else if (s === 'Thay') {
    ttSets = num_(it.ttSets); ttQty = num_(it.ttQty);
    ttVol = (ttSets !== '' && ttQty !== '') ? ttSets * ttQty : ''; pct = 100;
  } else {                                    // 'Sửa' → tự xếp Thiếu / Đủ / Vượt
    ttSets = num_(it.ttSets) || 0; ttQty = num_(it.ttQty) || 0; ttVol = ttSets * ttQty;
    pct = pl.kVol ? Math.round(ttVol / pl.kVol * 100) : 0;
    s = pct < 100 ? 'Thiếu' : pct > 100 ? 'Vượt' : 'Đủ';
  }
  const reason = (s === 'Bỏ' || s === 'Thiếu' || s === 'Thay') ? (it.reason || 'Khác') : '';
  return { status: s, ttSets: ttSets, ttQty: ttQty, ttVol: ttVol, pct: pct, reason: reason };
}

function sessionStats_(P, logs) {
  const scored = P.rows.filter(r => r.scored), byId = {};
  logs.forEach(l => byId[l['ID bài']] = l);
  const S = { planned: scored.length, 'Đủ': 0, 'Thiếu': 0, 'Vượt': 0, 'Bỏ': 0, 'Thay': 0, unlogged: 0 };
  let sum = 0;
  scored.forEach(r => {
    const l = byId[r.id];
    if (!l) { S.unlogged++; return; }
    S[l['Trạng thái']] = (S[l['Trạng thái']] || 0) + 1;
    sum += Math.min(100, Number(l['% hoàn thành']) || 0);
  });
  S.pct = S.planned ? Math.round(sum / S.planned) : 0;
  return S;
}

function dailyCalc_(p) {
  const night = hoursBetween_(p.bed, p.wake), nap = num_(p.nap) || 0;
  const total = night === '' ? '' : round_(night + nap / 60, 2);
  const ms = [p.mSang, p.mTrua, p.mToi].filter(Boolean).map(m => CFG.MEAL_SCORE[m]).filter(v => v != null);
  const pen = (p.tags || []).reduce((a, t) => a + (CFG.TAGS[t] || 0), 0);
  const diet = ms.length ? clamp_(Math.round(avg_(ms) - pen), 0, 100) : ((p.tags || []).length ? clamp_(100 - pen, 0, 100) : '');
  const sleep = total === '' ? '' : Math.round(Math.min(1, total / CFG.SLEEP_TARGET_H) * 100);
  const w = num_(p.water);
  const water = w === '' ? '' : Math.round(Math.min(1, w / CFG.WATER_TARGET_L) * 100);
  return { night: night === '' ? '' : round_(night, 2), total: total, diet: diet, sleep: sleep, water: water };
}

function compute_() {
  const today = todayKey_(), curW = weekOf_(today), W = CFG.WEIGHTS;
  const fromStart = r => r['Ngày'] >= CFG.START;   // tuần làm quen (trước START) không tính vào tổng kết
  const buoi = readObjs_(SH.BUOI).filter(fromStart), ngay = readObjs_(SH.NGAY), kt = readObjs_(SH.KT).filter(fromStart), tap = readObjs_(SH.TAP).filter(fromStart);
  const sess = {}, day = {};
  buoi.forEach(b => sess[b['Ngày']] = b);
  ngay.forEach(d => day[d['Ngày']] = d);
  const has = v => v !== '' && v != null;
  // Ngày làm bài kiểm tra thể lực mà không ghi buổi tập: coi như đã hoàn thành buổi (bài kiểm tra thay cho buổi tập).
  const testDay = {}; kt.forEach(t => testDay[t['Ngày']] = 1);
  const trainPct = k => sess[k] ? Number(sess[k]['% hoàn thành buổi']) || 0 : (testDay[k] ? 100 : 0);

  function dayScore(k) {
    const s = sess[k], d = day[k];
    if (!s && !d && !testDay[k]) return null;
    const parts = [[W.tap, trainPct(k)]];
    if (d) {
      if (has(d['Điểm ăn uống'])) parts.push([W.an, +d['Điểm ăn uống']]);
      if (has(d['Điểm ngủ'])) parts.push([W.ngu, +d['Điểm ngủ']]);
      if (has(d['Điểm nước'])) parts.push([W.nuoc, +d['Điểm nước']]);
    }
    const ws = parts.reduce((a, p) => a + p[0], 0);
    return Math.round(parts.reduce((a, p) => a + p[0] * p[1], 0) / ws);
  }
  const colAvg = (rows, h, dp) => { const v = rows.map(r => r[h]).filter(has).map(Number); return v.length ? round_(avg_(v), dp) : ''; };

  /* ---- bảng theo tuần ---- */
  const weeks = [];
  for (let w = 1; w <= 26; w++) {
    const ws = addDaysKey_(CFG.START, (w - 1) * 7), we = addDaysKey_(ws, 6);
    const days = []; for (let i = 0; i < 7; i++) days.push(addDaysKey_(ws, i));
    const el = days.filter(k => k <= today);
    const sRows = days.map(k => sess[k]).filter(Boolean), dRows = days.map(k => day[k]).filter(Boolean);
    const pct = el.length ? Math.round(el.reduce((a, k) => a + trainPct(k), 0) / el.length) : '';
    const load = sRows.reduce((a, s) => a + (Number(s['Tải (RPE×phút)']) || 0), 0);
    const weight = colAvg(dRows, 'Cân (kg)', 2), target = round_(targetAt_(we), 2);
    const scores = el.map(dayScore).filter(v => v != null);
    weeks.push({
      w: w, from: ws, to: we, phase: phaseOf_(w), sessions: sRows.length, pct: pct, load: el.length ? load : '',
      sleep: colAvg(dRows, 'Tổng ngủ (giờ)', 2), diet: colAvg(dRows, 'Điểm ăn uống', 0),
      viol: el.length ? dRows.reduce((a, d) => a + (Number(d['Số vi phạm']) || 0), 0) : '',
      water: colAvg(dRows, 'Nước (L)', 2), weight: weight, target: target,
      diff: weight === '' ? '' : round_(weight - target, 2), score: scores.length ? Math.round(avg_(scores)) : '',
      deload: CFG.DELOAD.indexOf(w) >= 0, done: we < today
    });
  }

  /* ---- 7 ngày gần nhất ---- */
  const last7 = []; for (let i = 6; i >= 0; i--) last7.push(addDaysKey_(today, -i));
  const d7 = last7.map(k => day[k]).filter(Boolean);
  const weightsAll = ngay.filter(d => has(d['Cân (kg)'])).map(d => ({ k: d['Ngày'], v: +d['Cân (kg)'] })).sort((a, b) => a.k < b.k ? -1 : 1);
  const w7 = colAvg(d7, 'Cân (kg)', 2);
  const latestW = weightsAll.length ? weightsAll[weightsAll.length - 1] : null;
  const curWeight = w7 !== '' ? w7 : (latestW ? latestW.v : '');
  const tToday = round_(targetAt_(today), 2);
  const viol7 = {};
  d7.forEach(d => String(d['Vi phạm'] || '').split(',').map(s => s.trim()).filter(Boolean).forEach(t => viol7[t] = (viol7[t] || 0) + 1));

  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const k = addDaysKey_(today, -i);
    if ((sess[k] || testDay[k]) && trainPct(k) >= 50) streak++;
    else if (i === 0) continue;            // hôm nay chưa tập không làm đứt chuỗi
    else break;
  }

  /* ---- dự báo cân nặng (hồi quy tuyến tính 21 ngày) ---- */
  const from21 = addDaysKey_(today, -20);
  const pts = weightsAll.filter(p => p.k >= from21).map(p => [daysBetween_(CFG.START, p.k), p.v]);
  let forecast = null;
  if (pts.length >= 4 && pts[pts.length - 1][0] - pts[0][0] >= 7) {
    const n = pts.length, mx = avg_(pts.map(p => p[0])), my = avg_(pts.map(p => p[1]));
    const b = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[0] - mx) * (p[0] - mx), 0);
    const tIdx = daysBetween_(CFG.START, today), fitNow = my + b * (tIdx - mx);
    const when = goal => fitNow <= goal ? 'đã đạt' : (b < -0.005 ? fmtVN_(addDaysKey_(today, Math.ceil((goal - fitNow) / b))) : 'chưa giảm');
    forecast = { perWeek: round_(b * 7, 2), fitNow: round_(fitNow, 2), to75: when(75), to71: when(71) };
  }

  /* ---- sai lệch 14 ngày ---- */
  const from14 = addDaysKey_(today, -13);
  const t14 = tap.filter(t => t['Ngày'] >= from14 && t['Ngày'] <= today);
  const statusCount = {}, reasonCount = {}, exMap = {};
  t14.forEach(t => {
    const s = t['Trạng thái']; statusCount[s] = (statusCount[s] || 0) + 1;
    if (t['Lý do']) reasonCount[t['Lý do']] = (reasonCount[t['Lý do']] || 0) + 1;
    const e = exMap[t['Tên bài']] || (exMap[t['Tên bài']] = { name: t['Tên bài'], n: 0, miss: 0, sum: 0 });
    e.n++; e.sum += Math.min(100, Number(t['% hoàn thành']) || 0);
    if (s === 'Bỏ' || s === 'Thiếu') e.miss++;
  });
  const topMiss = Object.keys(exMap).map(k => exMap[k]).filter(e => e.miss > 0)
    .sort((a, b) => b.miss - a.miss || a.sum / a.n - b.sum / b.n).slice(0, 6)
    .map(e => ({ name: e.name, miss: e.miss, n: e.n, pct: Math.round(e.sum / e.n) }));
  const reasons = Object.keys(reasonCount).map(k => ({ reason: k, n: reasonCount[k] })).sort((a, b) => b.n - a.n);

  const dayNames = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], byDow = {};
  dayNames.forEach(d => byDow[d] = []);
  for (let k = CFG.START; k <= today; k = addDaysKey_(k, 1)) byDow[dayCode_(k)].push(trainPct(k));
  const dow = dayNames.map(d => ({ day: d, pct: byDow[d].length ? Math.round(avg_(byDow[d])) : '', n: byDow[d].length }));

  /* ---- cảnh báo theo quy tắc của giáo án ---- */
  const alerts = [];
  if (viol7['Rượu bia']) alerts.push({ lv: 'critical', t: 'Có ' + viol7['Rượu bia'] + ' ngày uống rượu bia trong 7 ngày qua – rất hại cho gan nhiễm mỡ và axit uric. Dừng hẳn.' });
  const lastDaily = [today, addDaysKey_(today, -1)].map(k => day[k]).filter(Boolean)[0];
  if (lastDaily && has(lastDaily['Tổng ngủ (giờ)']) && +lastDaily['Ngủ đêm (giờ)'] < 5.5)
    alerts.push({ lv: 'warning', t: 'Đêm rạng sáng ' + fmtVN_(lastDaily['Ngày']) + ' chỉ ngủ ' + vnNum_(lastDaily['Ngủ đêm (giờ)'], 1) + ' giờ → buổi kế tiếp tập nhẹ (đi bộ dốc Zone 2 + giãn cơ), không tập bù.' });
  const short = d7.filter(d => has(d['Tổng ngủ (giờ)']) && +d['Tổng ngủ (giờ)'] < 6).length;
  if (short >= 3) alerts.push({ lv: 'warning', t: short + '/7 ngày tổng ngủ dưới 6 giờ. Giữ giấc trưa 15–20′, tắt màn hình lúc 22:00.' });
  const doneW = weeks.filter(x => x.done && x.weight !== '');
  if (doneW.length >= 3) {
    const a = doneW[doneW.length - 3].weight, b = doneW[doneW.length - 2].weight, c = doneW[doneW.length - 1].weight;
    if (c >= b - 0.1 && b >= a - 0.1) alerts.push({ lv: 'serious', t: '2 tuần liền cân trung bình không giảm (' + vnNum_(a, 1) + ' → ' + vnNum_(b, 1) + ' → ' + vnNum_(c, 1) + ' kg). Bớt 1/3 bát cơm tối HOẶC đi bộ sau ăn tối 25–30′ thay vì 15′ – chỉ đổi 1 thứ.' });
  }
  if (curW > 3 && doneW.length >= 2) {
    const drop = doneW[doneW.length - 2].weight - doneW[doneW.length - 1].weight;
    if (drop > 1) alerts.push({ lv: 'serious', t: 'Tuần qua giảm ' + vnNum_(drop, 1) + ' kg (> 1 kg/tuần). Thêm 1 bữa phụ đạm để giữ cơ và tránh tăng axit uric.' });
  }
  const hr = ngay.filter(d => has(d['Nhịp tim sáng'])).sort((a, b) => a['Ngày'] < b['Ngày'] ? -1 : 1);
  if (hr.length >= 8) {
    const base = median_(hr.slice(0, Math.min(14, hr.length - 3)).map(d => +d['Nhịp tim sáng']));
    const recent = hr.slice(-3).filter(d => d['Ngày'] >= addDaysKey_(today, -6)).map(d => +d['Nhịp tim sáng']);
    if (recent.length && avg_(recent) - base >= 7)
      alerts.push({ lv: 'serious', t: 'Nhịp tim lúc thức dậy cao hơn bình thường ' + Math.round(avg_(recent) - base) + ' nhịp → dấu hiệu mệt tích lũy. Tuần này đổi buổi Thứ 5 thành đi bộ dốc Zone 2.' });
  }
  const water7 = colAvg(d7, 'Nước (L)', 2);
  if (water7 !== '' && water7 < 2) alerts.push({ lv: 'warning', t: 'Nước trung bình 7 ngày chỉ ' + vnNum_(water7, 1) + ' L (mục tiêu 2,5–3 L) – thiếu nước làm tăng nguy cơ gút.' });
  const cw = weeks[Math.max(0, Math.min(25, curW - 1))];
  const elapsedCur = curW >= 1 && curW <= 26 ? Math.min(7, daysBetween_(cw.from, today) + 1) : 0;
  if (cw && cw.pct !== '' && cw.pct < 60 && elapsedCur >= 3)
    alerts.push({ lv: 'warning', t: 'Tuần này mới hoàn thành ' + cw.pct + '%' + (reasons.length ? ' – lý do nhiều nhất 14 ngày qua: "' + reasons[0].reason + '".' : '.') });
  if (CFG.TESTW.indexOf(curW) >= 0 && !kt.some(t => weekOf_(t['Ngày']) === curW))
    alerts.push({ lv: 'info', t: (curW === 1 ? 'Chưa có mốc xuất phát: làm bài kiểm tra thể lực càng sớm càng tốt (thay cho 1 buổi tập), nhập ở tab 📏 Số đo – các lần sau sẽ so với mốc này.' : 'Tuần ' + curW + ' là tuần kiểm tra thể lực – sáng Thứ 7 làm bài kiểm tra (~45′) thay buổi tập; số hiệp đánh bao đo ở buổi Thứ 5. Nhập ở tab 📏 Số đo.') });
  CFG.BLOOD_TESTS.forEach(bt => {
    const dd = daysBetween_(today, bt);
    if (dd >= 0 && dd <= 7) alerts.push({ lv: 'info', t: 'Xét nghiệm máu ' + fmtVN_(bt) + ': không tập nặng 48 giờ trước khi lấy máu.' });
  });
  const md = measureDays_().find(x => x >= today), sdRows = readObjs_(SH.SD);
  if (md && daysBetween_(today, md) <= 2 && !sdRows.some(x => x['Ngày'] === md))
    alerts.push({ lv: 'info', t: (md === today ? 'Hôm nay' : 'Sáng ' + fmtVN_(md).slice(0, 5)) + ': đo đủ 6 vòng và chụp 3 ảnh tiến độ (tab 📏 Số đo), trước khi ăn uống.' });
  else if (curW >= 1 && dayCode_(today) === 'CN' && !sdRows.some(x => x['Ngày'] === today))
    alerts.push({ lv: 'info', t: 'Chủ nhật: đo vòng bụng ngang rốn (tab 📏 Số đo), trước khi ăn uống.' });
  if (curWeight !== '' && curWeight <= tToday) alerts.push({ lv: 'good', t: 'Cân nặng đang bằng hoặc tốt hơn mục tiêu hôm nay (' + vnNum_(curWeight, 1) + ' / ' + vnNum_(tToday, 1) + ' kg).' });
  const labs = labTable_();
  if (labs.dates.length) {
    const li = labs.dates.length - 1, out = labs.rows.filter(r => r.vals[li] && (r.vals[li].st === 'Cao' || r.vals[li].st === 'Thấp'));
    if (out.length) alerts.push({ lv: 'warning', t: 'Xét nghiệm ' + fmtVN_(labs.dates[li]) + ': ' + out.length + ' chỉ số ngoài ngưỡng – ' +
      out.slice(0, 6).map(r => r.name + ' ' + vnNum_(r.vals[li].v, 2) + ' ' + r.unit + ' (' + r.vals[li].st.toLowerCase() + ', ngưỡng ' + r.range + ')').join('; ') +
      (out.length > 6 ? '; …' : '') + '. Mang kết quả cho bác sĩ đọc; app chỉ so với ngưỡng in trên phiếu.' });
  }
  if (curW === 0) alerts.unshift({ lv: 'info', t: 'Tuần làm quen (23–27/12): học động tác, chưa tính điểm. Bắt đầu tính từ Thứ Hai 28/12; sáng Thứ 3 29/12 làm mốc xuất phát (cân, đo, chụp ảnh, kiểm tra thể lực).' });
  if (curW === 0 && lqTotal_()) {
    const L = lqState_(), ids = Object.keys(L), ok = ids.filter(k => L[k].status === 'Làm được').length, more = ids.filter(k => L[k].status === 'Cần tập thêm').length;
    alerts.splice(1, 0, { lv: ok >= lqTotal_() ? 'good' : 'info', t: 'Làm quen động tác: làm được ' + ok + '/' + lqTotal_() + (more ? ' · ' + more + ' động tác cần tập thêm (ôn ở Chủ nhật 27/12)' : '') + '.' });
  }
  if (!alerts.length) alerts.push({ lv: 'good', t: 'Chưa có gì bất thường – giữ nhịp!' });

  return {
    updated: Utilities.formatDate(new Date(), CFG.TZ, 'dd/MM/yyyy HH:mm'), today: today, week: curW, phase: phaseOf_(curW),
    kpi: {
      weight7: w7, latestWeight: latestW ? latestW.v : '', latestDate: latestW ? latestW.k : '', target: tToday,
      diff: curWeight === '' ? '' : round_(curWeight - tToday, 2), lost: curWeight === '' ? '' : round_(CFG.START_WEIGHT - curWeight, 2),
      weekPct: cw ? cw.pct : '', weekSessions: cw ? cw.sessions : 0, streak: streak, totalSessions: buoi.length,
      sleep7: colAvg(d7, 'Tổng ngủ (giờ)', 2), diet7: colAvg(d7, 'Điểm ăn uống', 0), water7: water7, viol7: viol7,
      score7: (function () { const v = last7.map(dayScore).filter(x => x != null); return v.length ? Math.round(avg_(v)) : ''; })()
    },
    forecast: forecast, weeks: weeks, alerts: alerts, statusCount: statusCount, reasons: reasons, topMiss: topMiss, dow: dow,
    // Số đo và bài kiểm tra là dữ liệu tham chiếu: hiện cả lần đo trước ngày bắt đầu (không tính điểm nên không lọc)
    tests: readObjs_(SH.KT).sort((a, b) => a['Ngày'] < b['Ngày'] ? -1 : 1).map(t => {
      const o = {}; HEAD.KT.forEach(h => o[h] = t[h] === undefined ? '' : t[h]); o['Tuần'] = weekOf_(t['Ngày']) || 'trước tuần 1'; return o;
    }),
    labs: labs,
    body: readObjs_(SH.SD).sort((a, b) => a['Ngày'] < b['Ngày'] ? -1 : 1).map(t => {
      const o = {}; HEAD.SD.forEach(h => o[h] = t[h] === undefined ? '' : t[h]); o['Tuần'] = weekOf_(t['Ngày']) || 'trước tuần 1'; return o;
    })
  };
}

/* ============================ DASHBOARD SHEET ============================ */
const WEEK_HEAD = ['Tuần', 'Từ', 'Đến', 'GĐ', 'Buổi đã ghi', '% hoàn thành', 'Tải tuần', 'Ngủ TB (giờ)', 'Điểm ăn TB',
                   'Vi phạm', 'Nước TB (L)', 'Cân TB (kg)', 'Mục tiêu (kg)', 'Chênh (kg)', 'Điểm ngày TB'];

function setupDashboard_(ss) {
  const sh = ss.getSheetByName(SH.DASH) || ss.insertSheet(SH.DASH, 0);
  sh.setColumnWidth(1, 210); sh.setColumnWidth(2, 120); sh.setColumnWidth(4, 520);
  if (sh.getCharts().length) return;
  sh.getRange(WEEK_ROW, 1, 1, WEEK_HEAD.length).setValues([WEEK_HEAD]);
  const line = sh.newChart().asLineChart()
    .addRange(sh.getRange(WEEK_ROW, 1, 27, 1)).addRange(sh.getRange(WEEK_ROW, 12, 27, 2))
    .setMergeStrategy(Charts.ChartMergeStrategy.MERGE_COLUMNS).setNumHeaders(1)
    .setOption('title', 'Cân nặng trung bình tuần so với mục tiêu (kg)')
    .setOption('legend', { position: 'top' }).setOption('interpolateNulls', true)
    .setOption('series', { 0: { color: '#257de0', lineWidth: 2, pointSize: 6 }, 1: { color: '#8a8f98', lineWidth: 2, lineDashStyle: [6, 4], pointSize: 0 } })
    .setOption('vAxis', { viewWindow: { min: 68, max: 79 } }).setOption('hAxis', { title: 'Tuần' })
    .setOption('width', 640).setOption('height', 300).setPosition(1, 17, 0, 0).build();
  const col = sh.newChart().asColumnChart()
    .addRange(sh.getRange(WEEK_ROW, 1, 27, 1)).addRange(sh.getRange(WEEK_ROW, 6, 27, 1))
    .setMergeStrategy(Charts.ChartMergeStrategy.MERGE_COLUMNS).setNumHeaders(1)
    .setOption('title', '% hoàn thành giáo án theo tuần').setOption('legend', { position: 'none' })
    .setOption('colors', ['#257de0']).setOption('vAxis', { viewWindow: { min: 0, max: 100 } }).setOption('hAxis', { title: 'Tuần' })
    .setOption('width', 640).setOption('height', 280).setPosition(17, 17, 0, 0).build();
  sh.insertChart(line); sh.insertChart(col);
}

function writeDashboard_(D) {
  const ss = ss_();
  let sh = ss.getSheetByName(SH.DASH);
  if (!sh) { setupDashboard_(ss); sh = ss.getSheetByName(SH.DASH); }
  sh.getRange(1, 1, 120, 16).clearContent();
  sh.getRange('A1').setValue('TỔNG KẾT GIÁO ÁN · cập nhật ' + D.updated).setFontWeight('bold').setFontSize(13);
  const K = D.kpi, F = D.forecast;
  const kv = [
    ['Tuần / Giai đoạn', 'Tuần ' + D.week + ' · GĐ ' + D.phase],
    ['Cân TB 7 ngày (kg)', K.weight7],
    ['Mục tiêu hôm nay (kg)', K.target],
    ['Chênh so mục tiêu (kg)', K.diff],
    ['Đã giảm từ 77 kg', K.lost],
    ['% hoàn thành tuần này', K.weekPct],
    ['Chuỗi ngày tập (≥50%)', K.streak],
    ['Ngủ TB 7 ngày (giờ)', K.sleep7],
    ['Điểm ăn uống TB 7 ngày', K.diet7],
    ['Nước TB 7 ngày (L)', K.water7],
    ['Điểm ngày TB 7 ngày', K.score7],
    ['Tốc độ giảm (kg/tuần)', F ? F.perWeek : 'cần ≥ 4 lần cân trong 21 ngày'],
    ['Dự báo đạt 75 kg', F ? F.to75 : ''],
    ['Dự báo đạt 71 kg', F ? F.to71 : '']
  ];
  sh.getRange(3, 1, kv.length, 2).setValues(kv);
  sh.getRange(3, 1, kv.length, 1).setFontColor('#5f6368');
  const lvName = { critical: '⛔ Nghiêm trọng', serious: '⚠️ Cần xử lý', warning: '⚠️ Lưu ý', info: 'ℹ️ Nhắc', good: '✅ Tốt' };
  sh.getRange('D3').setValue('Cảnh báo & gợi ý').setFontWeight('bold');
  const al = D.alerts.slice(0, 12).map(a => [lvName[a.lv] + ': ' + a.t]);
  sh.getRange(4, 4, al.length, 1).setValues(al).setWrap(true);

  const wr = D.weeks.map(x => [x.w, fmtVN_(x.from), fmtVN_(x.to), x.phase, x.sessions || (x.pct === '' ? '' : 0), x.pct, x.load,
                               x.sleep, x.diet, x.viol, x.water, x.weight, x.target, x.diff, x.score]);
  sh.getRange(WEEK_ROW, 1, 1, WEEK_HEAD.length).setValues([WEEK_HEAD]).setFontWeight('bold').setBackground('#f1f3f4');
  sh.getRange(WEEK_ROW + 1, 1, wr.length, WEEK_HEAD.length).setValues(wr);

  let r = WEEK_ROW + 29;
  sh.getRange(r, 1).setValue('Lý do thiếu / bỏ / thay bài (14 ngày)').setFontWeight('bold');
  const rs = D.reasons.length ? D.reasons.map(x => [x.reason, x.n]) : [['(chưa có)', '']];
  sh.getRange(r + 1, 1, rs.length, 2).setValues(rs);
  sh.getRange(r, 4).setValue('Bài hay thiếu / bỏ (14 ngày): tên · số lần thiếu-bỏ / số lần ghi · % TB').setFontWeight('bold');
  const tm = D.topMiss.length ? D.topMiss.map(x => [x.name + ' · ' + x.miss + '/' + x.n + ' · ' + x.pct + '%']) : [['(chưa có)']];
  sh.getRange(r + 1, 4, tm.length, 1).setValues(tm);
  sh.getRange(r, 6).setValue('% hoàn thành TB theo thứ').setFontWeight('bold');
  sh.getRange(r + 1, 6, 7, 2).setValues(D.dow.map(x => [x.day, x.pct]));

  r = WEEK_ROW + 40;
  sh.getRange(r, 1).setValue('Kiểm tra thể lực').setFontWeight('bold');
  const th = HEAD.KT.slice(0, 11);
  const tv = D.tests.length ? D.tests.map(t => th.map(h => h === 'Ngày' ? fmtVN_(t[h]) : t[h])) : [th.map((h, i) => i ? '' : '(chưa có)')];
  sh.getRange(r + 1, 1, 1, th.length).setValues([th]).setFontWeight('bold').setBackground('#f1f3f4');
  sh.getRange(r + 2, 1, tv.length, th.length).setValues(tv);
  if (D.tests.length > 1) {
    const last = D.tests[D.tests.length - 1], first = D.tests[0];
    const dv = th.map((h, i) => {
      if (i === 0) return 'Δ lần gần nhất so với mốc';
      if (i === 1) return '';
      const a = num_(first[h]), b = num_(last[h]);
      return a === '' || b === '' ? '' : round_(b - a, 1);
    });
    sh.getRange(r + 2 + tv.length, 1, 1, th.length).setValues([dv]).setFontStyle('italic');
  }

  r = WEEK_ROW + 52;
  sh.getRange(r, 1).setValue('Số đo cơ thể (cm) · % mỡ ước tính theo công thức US Navy').setFontWeight('bold');
  const bh = HEAD.SD.slice(0, 12);
  const bv = D.body.length ? D.body.map(t => bh.map(h => h === 'Ngày' ? fmtVN_(t[h]) : t[h])) : [bh.map((h, i) => i ? '' : '(chưa có)')];
  sh.getRange(r + 1, 1, 1, bh.length).setValues([bh]).setFontWeight('bold').setBackground('#f1f3f4');
  sh.getRange(r + 2, 1, bv.length, bh.length).setValues(bv);
}

/* ============================ ĐỌC / GHI SHEET ============================ */
function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}
function sheet_(name) { return ss_().getSheetByName(name); }
function readAll_(sh) {
  const n = sh.getLastRow();
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues();
}
function readObjs_(name) {
  const sh = sheet_(name); if (!sh || sh.getLastRow() < 2) return [];
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  return readAll_(sh).filter(r => r[0] !== '').map(r => obj_(head, r));
}
function obj_(head, r) {
  const o = {};
  head.forEach((h, i) => {
    let v = r[i];
    if (v instanceof Date) {
      if (h === 'Ngày') v = key_(v);
      else if (v.getFullYear() < 1901) v = Utilities.formatDate(v, CFG.TZ, 'HH:mm');
      else v = Utilities.formatDate(v, CFG.TZ, 'yyyy-MM-dd HH:mm');
    }
    o[h] = v;
  });
  return o;
}
function rowsByDate_(name, k) { return readObjs_(name).filter(o => o['Ngày'] === k); }
function upsertByDate_(name, k, row) {
  const sh = sheet_(name), data = readAll_(sh);
  for (let i = 0; i < data.length; i++) {
    if (key_(data[i][0]) === k) { sh.getRange(i + 2, 1, 1, row.length).setValues([row]); return; }
  }
  sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
}

function readPlan_() {
  const v = sheet_(SH.PLAN).getDataRange().getValues(), hd = v.shift().map(String);
  const c = n => hd.indexOf(n), s = x => x instanceof Date ? Utilities.formatDate(x, CFG.TZ, 'HH:mm') : String(x);
  return v.filter(r => r[0] !== '').map(r => ({
    id: s(r[c('ID')]), phase: Number(r[c('Giai đoạn')]), day: s(r[c('Thứ')]), blockTime: s(r[c('Khung giờ')]),
    block: s(r[c('Khối')]), blockNote: s(r[c('Ghi chú khối')]), ord: Number(r[c('Thứ tự')]), code: s(r[c('Mã bài')]),
    name: s(r[c('Tên bài')]), dose: s(r[c('Liều (mô tả)')]), sets: Number(r[c('Số hiệp')]) || 1,
    qty: Number(String(r[c('Số lượng/hiệp')]).replace(',', '.')) || 1, unit: s(r[c('Đơn vị')]),
    scored: s(r[c('Tính điểm (1/0)')]) !== '0', tip: s(r[c('Điểm kỹ thuật')]), fig: s(r[c('Hình')]),
    vi: s(r[c('Video VI')]), en: s(r[c('Video EN')])
  }));
}
function planFor_(k, all) {
  const w = weekOf_(k), p = phaseOf_(w), d = dayCode_(k), deload = CFG.DELOAD.indexOf(w) >= 0;
  const rows = (all || readPlan_()).filter(r => r.phase === p && r.day === d).sort((a, b) => a.ord - b.ord);
  rows.forEach(r => {
    r.kSets = r.sets; r.kQty = r.qty;
    if (deload && r.scored) {
      if (r.sets > 1) r.kSets = Math.max(1, Math.round(r.sets * CFG.DELOAD_FACTOR));
      else if (r.qty > 1) r.kQty = Math.max(1, Math.round(r.qty * CFG.DELOAD_FACTOR));
    }
    r.kVol = round_(r.kSets * r.kQty, 2);
  });
  return { w: w, p: p, d: d, deload: deload, rows: rows };
}

/* ============================ TIỆN ÍCH ============================ */
function todayKey_() { return Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd'); }
function key_(v) { return v instanceof Date ? Utilities.formatDate(v, CFG.TZ, 'yyyy-MM-dd') : String(v || '').slice(0, 10); }
function date_(k) { const a = k.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2], 12); }
function addDaysKey_(k, n) { const d = date_(k); d.setDate(d.getDate() + n); return key_(d); }
function daysBetween_(a, b) { return Math.round((date_(b) - date_(a)) / 864e5); }
/** Lịch sử đo cho tab Số đo: gộp SoDo + KiemTra + số ảnh theo ngày, mới nhất trước (gồm cả lần đo trước ngày bắt đầu) */
function apiMeasureHistory() {
  const by = {}, get = k => by[k] || (by[k] = { date: k, week: weekOf_(k), sd: null, kt: null, photos: 0 });
  const pickO = (r, head) => { const o = {}; head.forEach(h => o[h] = r[h] === undefined ? '' : r[h]); return o; };
  readObjs_(SH.SD).forEach(r => { if (r['Ngày']) get(r['Ngày']).sd = pickO(r, HEAD.SD); });
  readObjs_(SH.KT).forEach(r => { if (r['Ngày']) get(r['Ngày']).kt = pickO(r, HEAD.KT); });
  readObjs_(SH.ANH).forEach(r => { if (r['Ngày'] && r['File ID']) get(r['Ngày']).photos++; });
  return Object.keys(by).sort().reverse().map(k => by[k]);
}
function weekOf_(k) { const d = daysBetween_(CFG.START, k); return d < 0 ? 0 : Math.floor(d / 7) + 1; }
function phaseOf_(w) { if (w < 1) return 0; w = Math.min(26, w); return w <= 3 ? 1 : w <= 8 ? 2 : w <= 16 ? 3 : 4; }
function dayInfo_(P) { return (P.p === 0 && typeof DAY_INFO_W0 !== 'undefined' ? DAY_INFO_W0 : DAY_INFO)[P.d]; }
function dayCode_(k) { return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][date_(k).getDay()]; }
function fmtVN_(k) { return k ? String(k).slice(8, 10) + '/' + String(k).slice(5, 7) + '/' + String(k).slice(0, 4) : ''; }
function targetAt_(k) {
  const T = CFG.TARGETS, t = daysBetween_(T[0][0], k);
  if (t <= 0) return T[0][1];
  for (let i = 1; i < T.length; i++) {
    const t0 = daysBetween_(T[0][0], T[i - 1][0]), t1 = daysBetween_(T[0][0], T[i][0]);
    if (t <= t1) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (t - t0) / (t1 - t0);
  }
  return T[T.length - 1][1];
}
function hm_(s) { const m = String(s || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }
function minutes_(a, b) { const x = hm_(a), y = hm_(b); return x == null || y == null ? '' : (y - x + 1440) % 1440; }
function hoursBetween_(bed, wake) { const m = minutes_(bed, wake); return m === '' ? '' : m / 60; }
function num_(v) { if (v === '' || v == null) return ''; const n = Number(String(v).replace(',', '.')); return isNaN(n) ? '' : n; }
function round_(v, dp) { const f = Math.pow(10, dp); return Math.round(v * f) / f; }
function avg_(a) { return a.reduce((x, y) => x + y, 0) / a.length; }
function median_(a) { const s = a.slice().sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function vnNum_(v, dp) { return String(round_(Number(v), dp)).replace('.', ','); }
function clamp_(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
