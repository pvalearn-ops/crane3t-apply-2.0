/**
 * 切結書（設置時間切結書、監理資料切結書）
 * 內容一律由申請案資料即時產生，S6 預覽與「產出完整申請資料 PDF」共用同一份版面。
 */
const Affidavit = (() => {
  const DEADLINE = '115年12月23日';   // 設置時間切結書所載之設置期限
  const KINDS = { setup: '設置時間切結書', vehicle: '監理資料切結書' };
  const e = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
  const t = (v) => String(v == null ? '' : v).trim();

  function data(c) {
    const r = c.result && c.result.ok ? c.result : null, D = c.docs || {};
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(D.aff_date || '');
    return {
      lift: r ? r.liftT.toFixed(2) : '', model: t(c.crane.model), serial: t(c.crane.serial), plate: t(c.vehicle.plate),
      name: t(c.company.name), owner: t(c.company.owner), address: t(c.company.address), tel: t(c.company.tel) || t(c.company.mobile),
      date: d ? [+d[1] - 1911, +d[2], +d[3]] : null
    };
  }
  /* 尚缺資料（名稱與輸入欄位一致，供「尚缺」連結） */
  function missing(c) {
    const v = data(c), m = [];
    if (!v.lift) m.push('吊升荷重（S4 計算結果）');
    if (!v.model) m.push('起重機型號');
    if (!v.serial) m.push('製造序號');
    if (!v.plate) m.push('車牌號碼');
    if (!v.name) m.push('事業單位名稱');
    if (!v.owner) m.push('負責人');
    if (!v.address) m.push('事業單位地址');
    if (!v.tel) m.push('事業單位電話');
    return m;
  }
  const CSS = `
    .aff{box-sizing:border-box;width:900px;min-height:1305px;padding:90px 88px 60px;background:#fff;color:#000;font-family:"DFKai-SB","BiauKai","標楷體","KaiTi","Noto Serif TC",serif;font-size:27px;line-height:1.95;}
    .aff h1{margin:0 0 26px;font-size:36px;font-weight:700;text-align:center;letter-spacing:4px;line-height:1.5;color:#000;}
    .aff p{margin:0;text-indent:2em;color:#000;font-size:27px;line-height:1.95;}
    .aff .doc{padding-left:2em;}
    .aff .sign{margin-top:56px;width:100%;border-collapse:collapse;}
    .aff .sign td{padding:5px 0;vertical-align:top;border:0;font-size:27px;line-height:1.7;}
    .aff .sign td:first-child{width:162px;white-space:nowrap;}
    .aff .date{margin-top:70px;display:flex;justify-content:space-between;padding:0 20px;}`;

  function html(c, kind) {
    const v = data(c), gap = '＿＿＿＿';
    const f = (x) => x ? e(x) : gap;
    const crane = `既有移動式起重機（吊升荷重：${f(v.lift)}公噸、型號：${f(v.model)}、製造序號：${f(v.serial)}、車牌號碼：${f(v.plate)}）`;
    const penalty = '如提供不實文件，使公務員登載於公文書，涉嫌觸犯刑法第214條使公務員登載不實罪者，得移送司法機關偵辦，並撤銷檢查合格證。';
    const body = kind === 'setup'
      ? `<p>本公司向貴會送檢之${crane}，係初次申請檢查，先前從未經檢查合格，並保證確係於${DEADLINE}前設置，檢附證明文件如下，特此切結：</p>
         <div class="doc">□進口報單</div>
         <div class="doc">□車主聯（須載明框式附加吊桿）</div>
         <div class="doc">□其他（　　　　　　　　　　　　）</div>
         <p>${penalty}</p>`
      : `<p>本公司向貴會送檢之${crane}，其現況與交通監理機關核發之行車執照、汽車新領牌照登記書（車主聯）所載內容一致，特此切結。</p>
         <p>${penalty}</p>`;
    const d = v.date || ['　　', '　　', '　　'];
    return `<div class="aff"><h1>${KINDS[kind]}</h1>${body}
      <table class="sign"><tr><td>公司名稱：</td><td>${e(v.name)}</td></tr><tr><td>負 責 人：</td><td>${e(v.owner)}</td></tr>
        <tr><td>地　　址：</td><td>${e(v.address)}</td></tr><tr><td>電　　話：</td><td>${e(v.tel)}</td></tr></table>
      <div class="date"><span>中華民國</span><span>${d[0]}</span><span>年</span><span>${d[1]}</span><span>月</span><span>${d[2]}</span><span>日</span></div></div>`;
  }
  return { KINDS, CSS, data, missing, html };
})();
