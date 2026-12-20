/* ============================================================
   組配圖：工程圖（正面、側面、伸臂圖）套印尺寸標註
   - 正面圖：外伸撐座全伸寬度 Lw（左右撐座中心距）；前／後輪距（兩輪胎中心距，以文字標示前、後輪距）
   - 側面圖：軸距 H（前、後輪中心距）；前輪中心至起重機旋轉中心距離 S；車高 h（地面至最高點）
   - 伸臂圖：第 1～X 節伸出長度（S1-3）、各節臨界斷面（S1-3 或 S3）；機具為示意圖，不依比例
   尺寸取自 S2-2／S2-6，使用者不需上傳或調整；錨點為圖檔上之像素座標（2000 × 1493）。
   ============================================================ */
const Drawings = (() => {
  // 圖檔改用內嵌 data URL（hub/drawings-img.js，首次需要時才載入）：
  // 以 file:// 開啟時，直接讀 照片/工程圖_*.jpg 會使 canvas 被視為跨來源而無法 toDataURL
  const IMG_JS = 'hub/drawings-img.js?v=20261220f';
  let imgJs = null;
  const embedded = () => imgJs || (imgJs = new Promise((res, rej) => {
    if (window.DRAWING_IMG) return res(window.DRAWING_IMG);
    const s = document.createElement('script'); s.src = IMG_JS;
    s.onload = () => window.DRAWING_IMG ? res(window.DRAWING_IMG) : rej(new Error('工程圖資料載入失敗'));
    s.onerror = () => { imgJs = null; rej(new Error('工程圖資料載入失敗：' + IMG_JS)); };
    document.head.appendChild(s);
  }));
  const ANCHOR = {
    // 左、右外伸撐座中心（底板下緣）；top：中心線起點；tireL／tireR：左右前輪中心 x，tireY：輪胎接地 y
    front: { a: [300, 1316], b: [1827, 1316], top: 1100, tireL: 770, tireR: 1352, tireY: 1303 },
    // 前輪中心、起重機旋轉中心（旋轉座軸線）；rear：後輪中心；ground：前輪接地 y；topY／topX：車輛最高點（伸臂收納）；pin：伸臂腳銷（伸臂軸心）
    side: { a: [389, 1310], b: [668, 1310], top: 880, rear: [1521, 1312], ground: 1448, topY: 627, topX: 1097, pin: [615, 755] },
    // 伸臂圖（1970 × 1170）：pin 伸臂腳銷、tip 頂端滑輪銷；clear：此高度以下右側為空白（吊鉤下緣）
    boom: { pin: [375, 198], tip: [1902, 196], clear: 400 }
  };
  const TITLE = { front: '外伸撐座全伸寬度', side: '前輪中心至旋轉中心距離' };
  const RED = '#c0392b', FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
  const cache = {};
  const load = (kind) => cache[kind] || (cache[kind] = embedded().then(D => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('工程圖載入失敗：' + kind)); i.src = D[kind];
  })).catch(e => { delete cache[kind]; throw e; }));

  function arrow(g, x, y, dir) {
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - dir * 34, y - 13); g.lineTo(x - dir * 34, y + 13); g.closePath(); g.fill();
  }
  function arrowV(g, x, y, dir) {   // 垂直箭頭：dir = −1 朝上、1 朝下
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 13, y - dir * 34); g.lineTo(x + 13, y - dir * 34); g.closePath(); g.fill();
  }
  function centerLine(g, x, y0, y1) { g.setLineDash([36, 12, 8, 12]); g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); g.setLineDash([]); }
  function cross(g, x, y) { g.beginPath(); g.moveTo(x - 40, y); g.lineTo(x + 40, y); g.stroke(); g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.stroke(); }
  /* 水平尺寸線＋置中文字（文字不超出畫布） */
  function dimH(g, W, x1, x2, y, txt, size, mid) {
    g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke();
    arrow(g, x1, y, -1); arrow(g, x2, y, 1);
    g.font = `bold ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'top';
    const tw = g.measureText(txt).width, m = Math.min(W - tw / 2 - 20, Math.max(tw / 2 + 20, mid != null ? mid : (x1 + x2) / 2));
    g.fillText(txt, m, y + 40);
    return { x: m - tw / 2, y: y + 34, w: tw, h: size * 1.3 };   // 文字範圍（供點選連結）
  }
  const mmTxt = (mm) => isFinite(mm) && mm > 0 ? Math.round(mm).toLocaleString('en-US') + ' mm' : '（未填）';

  /* 尺寸值（mm）：Lw、S、輪距、軸距、車高（cm × 10；未實測者為預設值或「未填」）
     a：伸臂軸心（腳銷）至旋轉中心距離，取 S3 伸臂強度計算「伸臂腳銷在迴轉中心後方之距離 a」（m），未建立 S3 時用預設 0.2 m
     front／side 為主要標註值（保留供完整度檢核）。 */
  const A_DEFAULT_M = 0.2;
  function valuesOf(c) {
    const EV = Calc.effective(c).vals, n = Calc.num, mm = (v) => n(v) > 0 ? n(v) * 10 : NaN;
    const bs = c && c.id && typeof Store !== 'undefined' ? Store.subGet(c.id, 'boomStrengthCalc.v1') : null;
    // 資料庫原廠機型（不由半徑反算伸臂角）之 a 為 0，非實際尺寸：≦ 0 或未建立 S3 時一律用預設 0.2 m
    const rOff = bs && bs.design && n(bs.design.rOff) > 0 ? n(bs.design.rOff) : A_DEFAULT_M;
    return { front: mm(c.stab.Lw), side: mm(EV.S), B1: mm(EV.B1), B2: mm(EV.B2), H: mm(c.vehicle.wheelbase_cm), h: mm(c.vehicle.height_cm), a: rOff * 1000, ...boomOf(c) };
  }
  /* 伸臂圖之資料：各伸出狀態伸臂總長（S1-3，m）與各節臨界斷面
     斷面來源：無荷重性能表取 S1-3；有荷重性能表取 S3（資料庫機具或自行輸入）；已有原廠計算書者無斷面資料 */
  const SEC_KEYS = ['B', 'H', 'tt', 'ts', 'tb', 'at', 'ab', 'dtL', 'dtT', 'dbL', 'dbT'];
  function boomOf(c) {
    const stages = ((c.boom && c.boom.stages_m) || []).map(Number).filter(x => x > 0);
    const st = c.id && typeof Store !== 'undefined' ? Store.subGet(c.id, 'boomStrengthCalc.v1') : null;
    const num = (v) => { const x = parseFloat(v); return isFinite(x) ? x : null; }, has = (L) => L.some(x => x && num(x.B) > 0);
    let shape = 'hex', secs = [];
    if (c.hasChart === false) { const b = c.boomSec || {}; shape = b.shape || 'hex'; secs = (b.secs || []).slice(0, stages.length || undefined); }
    if (!has(secs) && st && st.src && st.src !== 'oemdoc') { shape = st.shape || 'hex'; secs = (st.booms || []).map(b => b.sec || {}); }
    if (!has(secs)) secs = [];
    return { stages, shape, oemDoc: !!(st && st.src === 'oemdoc'), secPage: c.hasChart === false ? 'secS1' : 'secS3',
      secs: secs.map(x => { const q = {}; SEC_KEYS.forEach(k => q[k] = num((x || {})[k])); q.fold = !!(x && x.fold); return q; }) };
  }
  /* 回傳 JPEG dataURL；v 為 valuesOf() 之結果（相容舊呼叫：傳入單一數值時只標主要尺寸） */
  async function render(kind, v) { return (await draw(kind, v)).url; }
  /* 同 render，另回傳各尺寸文字之位置 spots（key：Lw、B1、B2、H、S、a、h；座標為畫布像素）與畫布大小，供頁面加上點選連結 */
  async function draw(kind, v) {
    if (kind === 'boom') return drawBoom(v);
    const spots = [];
    if (typeof v !== 'object' || v == null) v = { [kind]: v };
    const img = await load(kind), A = ANCHOR[kind];
    const W = img.naturalWidth, H = img.naturalHeight;
    const extraW = kind === 'side' ? 300 : 0, extraH = kind === 'side' ? 360 : 230;
    const cv = document.createElement('canvas'); cv.width = W + extraW; cv.height = H + extraH;
    const g = cv.getContext('2d'), CW = cv.width;
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0);
    g.strokeStyle = RED; g.fillStyle = RED; g.lineWidth = 4;
    if (kind === 'front') {
      const [ax] = A.a, [bx] = A.b, y1 = H + 60;
      // 外伸撐座全伸寬度（圖下方）
      centerLine(g, ax, A.top, y1 + 30); centerLine(g, bx, A.top, y1 + 30);
      spots.push({ key: 'Lw', ...dimH(g, CW, ax, bx, y1, `${TITLE.front}　${mmTxt(v.front)}`, 62) });
      // 輪距：兩輪胎中心距（輪胎下方），文字標示前、後輪距
      const yt = A.tireY + 62;
      centerLine(g, A.tireL, A.tireY - 170, yt + 26); centerLine(g, A.tireR, A.tireY - 170, yt + 26);
      g.beginPath(); g.moveTo(A.tireL, yt); g.lineTo(A.tireR, yt); g.stroke();
      arrow(g, A.tireL, yt, -1); arrow(g, A.tireR, yt, 1);
      g.font = `bold 46px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'top';
      const t1 = `前輪距 ${mmTxt(v.B1)}`, t2 = `／後輪距 ${mmTxt(v.B2)}`, w1 = g.measureText(t1).width, w2 = g.measureText(t2).width, x0 = (A.tireL + A.tireR) / 2 - (w1 + w2) / 2;
      g.fillText(t1 + t2, (A.tireL + A.tireR) / 2, yt + 34);
      spots.push({ key: 'B1', x: x0, y: yt + 28, w: w1, h: 60 }, { key: 'B2', x: x0 + w1, y: yt + 28, w: w2, h: 60 });
    } else {
      const [ax, ay] = A.a, [bx] = A.b, [rx, ry] = A.rear, y1 = H + 60, y2 = H + 200;
      cross(g, ax, ay); cross(g, rx, ry);
      // 第 1 排：軸距（前輪中心至後輪中心）；文字置於旋轉中心與後輪之間，避開尺寸界線
      centerLine(g, ax, ay - 140, y2 + 30); centerLine(g, rx, ry - 140, y1 + 30);
      spots.push({ key: 'H', ...dimH(g, CW, ax, rx, y1, `軸距　${mmTxt(v.H)}`, 56, (bx + rx) / 2) });
      // 第 2 排：前輪中心至旋轉中心距離
      centerLine(g, bx, A.top, y2 + 30);
      spots.push({ key: 'S', ...dimH(g, CW, ax, bx, y2, `${TITLE.side}　${mmTxt(v.side)}`, 62) });
      // 伸臂軸心（腳銷）至旋轉中心距離 a：標於伸臂上方空白處；間距窄，箭頭由外側指入
      const [px, py] = A.pin, ya = 545;
      cross(g, px, py);
      centerLine(g, px, py - 20, ya - 30); centerLine(g, bx, A.top, ya - 30);
      g.beginPath(); g.moveTo(px - 90, ya); g.lineTo(bx + 90, ya); g.stroke();
      arrow(g, px, ya, 1); arrow(g, bx, ya, -1);
      g.font = `bold 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
      const ta = `伸臂軸心至旋轉中心距離　${isFinite(v.a) ? Math.round(v.a).toLocaleString('en-US') + ' mm' : '（未填）'}`, wa = g.measureText(ta).width;
      g.fillText(ta, (px + bx) / 2 + 120, ya - 40);
      spots.push({ key: 'a', x: (px + bx) / 2 + 120 - wa / 2, y: ya - 40 - 66, w: wa, h: 70 });
      // 車高：地面至車輛最高點（右側垂直尺寸）
      const xd = W + 120;
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(A.topX + 30, A.topY); g.lineTo(xd + 40, A.topY); g.stroke();
      g.beginPath(); g.moveTo(rx + 160, A.ground); g.lineTo(xd + 40, A.ground); g.stroke();
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(xd, A.topY); g.lineTo(xd, A.ground); g.stroke();
      arrowV(g, xd, A.topY, -1); arrowV(g, xd, A.ground, 1);
      g.save(); g.translate(xd + 70, (A.topY + A.ground) / 2); g.rotate(-Math.PI / 2);
      g.font = `bold 56px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const th = `車高　${mmTxt(v.h)}`, wh = g.measureText(th).width;
      g.fillText(th, 0, 0); g.restore();
      spots.push({ key: 'h', x: xd + 70 - 36, y: (A.topY + A.ground) / 2 - wh / 2, w: 72, h: wh });
    }
    return { url: cv.toDataURL('image/jpeg', 0.9), spots, w: cv.width, h: cv.height };
  }
  /* 伸臂圖（示意，不依比例）：上方為第 1～X 節伸出長度尺寸線，左下為機具，右下空白處排列各節臨界斷面。
     起點＝伸臂腳銷，終點＝頂端滑輪銷；圖為全縮狀態，其餘各節以中心線向右延伸示意 */
  async function drawBoom(v) {
    const img = await load('boom'), A = ANCHOR.boom, spots = [], st = v.stages || [], secs = v.secs || [];
    const n = Math.max(1, st.length), W = 2900, ROW = 84, ox = 60, oy = 40 + n * ROW + 20;
    const areaX = 1060, areaW = W - 40 - areaX, areaY = oy + A.clear;
    const N = secs.length, cols = N <= 3 ? Math.max(1, N) : N === 4 ? 2 : N <= 6 ? 3 : 4, rows = Math.ceil(N / cols);
    const bottom = oy + img.naturalHeight + 40;
    const cw = areaW / cols, ch = N ? Math.min(680, Math.max(500, (bottom - areaY - 70) / rows)) : 0;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = Math.round(Math.max(bottom, areaY + 70 + rows * ch + 20));
    const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, ox, oy);
    g.strokeStyle = RED; g.fillStyle = RED; g.lineWidth = 4;
    // --- 伸出長度 ---
    const px = ox + A.pin[0], py = oy + A.pin[1], tx = ox + A.tip[0], ty = oy + A.tip[1];
    const step = n > 1 ? Math.min(230, (W - 60 - tx) / (n - 1)) : 0, endX = (i) => tx + i * step, yOf = (i) => oy - 20 - i * ROW;
    cross(g, px, py); cross(g, tx, ty);
    g.lineWidth = 3;
    centerLine(g, px, py - 20, yOf(n - 1) - 20);
    for (let i = 0; i < n; i++) { centerLine(g, endX(i), ty - 20, yOf(i) - 20); if (i) cross(g, endX(i), ty); }
    if (n > 1) { g.setLineDash([36, 12, 8, 12]); g.beginPath(); g.moveTo(tx + 50, ty); g.lineTo(endX(n - 1), ty); g.stroke(); g.setLineDash([]); }
    g.lineWidth = 4;
    for (let i = 0; i < n; i++) {
      const y = yOf(i), x2 = endX(i);
      g.beginPath(); g.moveTo(px, y); g.lineTo(x2, y); g.stroke(); arrow(g, px, y, -1); arrow(g, x2, y, 1);
      const t = `${i ? `第 1～${i + 1} 節` : '第 1 節（全縮）'}　伸出長度 ${st[i] > 0 ? Math.round(st[i] * 1000).toLocaleString('en-US') + ' mm' : '（未填）'}`;
      g.font = `bold 48px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
      const w = g.measureText(t).width, m = (px + tx) / 2;
      g.fillText(t, m, y - 8);
      spots.push({ key: 'L', x: m - w / 2, y: y - 64, w, h: 58 });
    }
    // --- 各節臨界斷面 ---
    g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = '#111';
    if (!N) {
      g.font = `36px ${FONT}`;
      g.fillText(v.oemDoc ? '各節臨界斷面：詳原廠伸臂強度計算書' : '各節臨界斷面：（未填）', areaX + 40, areaY + 60);
    } else {
      g.font = `bold 42px ${FONT}`; g.fillText('各節伸臂臨界斷面（單位：cm）', areaX + 20, areaY);
      const geos = secs.map(p => BoomGeo.secGeom(v.shape, p)), ok = geos.filter(x => !x.err);
      const TX = 230, LM = 110;   // 右側文字欄寬、左側高度尺寸寬
      const s = Math.min((cw - LM - TX - 50) / Math.max(5, ...ok.map(x => x.b * 2)), (ch - 180) / Math.max(10, ...ok.map(x => x.H)));
      geos.forEach((q, k) => section(g, q, secs[k], v.shape, k, s, areaX + (k % cols) * cw, areaY + 70 + Math.floor(k / cols) * ch, cw, ch, LM));
      spots.push({ key: v.secPage, x: areaX + 10, y: areaY - 6, w: 660, h: 58 });
    }
    return { url: cv.toDataURL('image/jpeg', 0.9), spots, w: cv.width, h: cv.height };
  }
  /* 單一斷面：輪廓、寬 B、高 H 尺寸，右側列板厚、傾角與內折；所有斷面同一比例 s（px/cm），底部對齊 */
  function section(g, q, p, shape, k, s, x0, y0, cw, ch, LM) {
    const L = String.fromCharCode(65 + k), f = (x, d = 2) => x == null ? '—' : x.toFixed(d);
    const title = `斷面 ${L}-${L}（第 ${k + 1} 節）`;
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.font = `bold 38px ${FONT}`;
    g.fillText(title, x0 + cw / 2, y0 + ch - 14);
    if (q.err) { g.font = `32px ${FONT}`; g.fillText('（未填）', x0 + cw / 2, y0 + ch / 2); return; }
    const by = y0 + ch - 140, mid = x0 + (cw - 230 - LM - 50 - q.b * 2 * s) / 2 + LM + q.b * s;
    const X = (x) => mid + x * s, Y = (y) => by - y * s;
    const path = (P) => { P.forEach((a, i) => i ? g.lineTo(X(a[0]), Y(a[1])) : g.moveTo(X(a[0]), Y(a[1]))); g.closePath(); };
    g.strokeStyle = '#111'; g.lineWidth = 2;
    g.beginPath(); path(q.P); path(q.Q); g.fillStyle = '#9aa5b1'; g.fill('evenodd'); g.stroke();
    q.dbls.forEach(R => { g.beginPath(); path(R); g.fillStyle = '#5b6775'; g.fill(); g.stroke(); });
    // 尺寸：寬（下方）、高（左側）
    const xl = X(-q.b), xr = X(q.b), yb = by + 34, xh = xl - 34;
    g.strokeStyle = g.fillStyle = RED; g.lineWidth = 2;
    const line = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
    line(xl, Y(q.hb) + 6, xl, yb + 10); line(xr, Y(q.hb) + 6, xr, yb + 10); line(xl, yb, xr, yb);
    line(X(0) - 6, Y(q.H), xh - 10, Y(q.H)); line(X(0) - 6, by, xh - 10, by); line(xh, Y(q.H), xh, by);
    const tri = (x, y, dx, dy) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x - dx * 18 - dy * 7, y - dy * 18 - dx * 7); g.lineTo(x - dx * 18 + dy * 7, y - dy * 18 + dx * 7); g.closePath(); g.fill(); };
    tri(xl, yb, -1, 0); tri(xr, yb, 1, 0); tri(xh, Y(q.H), 0, -1); tri(xh, by, 0, 1);
    g.font = `bold 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(`B ${f(p.B)}`, mid, yb + 10);
    g.save(); g.translate(xh - 10, (Y(q.H) + by) / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'bottom'; g.fillText(`H ${f(p.H)}`, 0, 0); g.restore();
    // 右側說明
    const T = ['板厚', `上 ${f(p.tt)}`, `側 ${f(p.ts)}`, `下 ${f(p.tb)}`];
    if (shape === 'hex') T.push(`傾角 ${f(p.at, 1)}°／${f(p.ab, 1)}°`); else if (shape === 'pent') T.push(`下傾角 ${f(p.ab, 1)}°`);
    if (p.fold && p.dtL > 0 && p.dtT > 0) T.push(`上內折 ${f(p.dtL, 1)}×${f(p.dtT)}`);
    if (p.fold && p.dbL > 0 && p.dbT > 0) T.push(`下內折 ${f(p.dbL, 1)}×${f(p.dbT)}`);
    g.fillStyle = '#111'; g.font = `29px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'top';
    T.forEach((t, i) => g.fillText(t, xr + 28, by - T.length * 40 + i * 40));
  }
  return { render, draw, valuesOf, TITLE };
})();
