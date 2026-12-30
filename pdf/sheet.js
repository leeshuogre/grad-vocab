/* 產生字表或題目卷 PDF（A4）。按下載時才由 app.js 載入
   字表 rows：[{ w, pos, zh, level, ex: [HTML] }]；題目卷（paper 為 saved 或 wrong）rows：questions 裡的題目 */
window.makeSheet = async function ({ rows, asset, paper, title = "我的字表" }) {
  const { PDFDocument, PDFHexString, PDFName, rgb, degrees } = PDFLib;
  const get = async f => { const r = await fetch(asset(f)); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
  const [png, a, b, bold, c] = await Promise.all(["watermark.png", "a.ttf", "b.ttf", "bold.ttf", ...(paper ? ["c.ttf"] : [])].map(get));
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`台政研所單字：${title}`); doc.setAuthor("李碩"); doc.setLanguage("zh-Hant");
  const F = {};
  for (const [k, v] of Object.entries({ a, b, bold, ...(c && { c }) })) { const font = await doc.embedFont(v, { features: { liga: false, clig: false, dlig: false } }); /* 連字的寬度會算錯 */ F[k] = { font, set: new Set(font.getCharacterSet()) }; }
  const mark = await doc.embedPng(png);

  const W = 595.28, H = 841.89, MX = 34, MY = 40, SIZE = 10.5, LINE = 15.4, PAD = 5, MARK = 312;
  const BLACK = rgb(0, 0, 0), GREY = rgb(.35, .35, .35), RULE = rgb(.67, .67, .67), PALE = rgb(.92, .92, .92), HANDLE = "@shuoleegre";
  const fontOf = (c, isBold) => (isBold && F.bold.set.has(c.codePointAt(0)) ? F.bold : F.a.set.has(c.codePointAt(0)) ? F.a : F.c && F.c.set.has(c.codePointAt(0)) ? F.c : F.b).font;

  // 文字先拆成 [{ t, b, i, u }]，再依字型切段
  const fromHTML = html => {
    const box = document.createElement("template"), out = []; box.innerHTML = html;
    (function walk(n, s) {
      if (n.nodeType === 3) return void out.push({ t: n.data, ...s });
      const tag = n.nodeName;
      n.childNodes.forEach(c => walk(c, { b: s.b || tag === "B" || tag === "U", i: s.i || tag === "I", u: s.u || tag === "U" }));
    })(box.content, {});
    return out;
  };
  const split = (runs, size) => runs.flatMap(r => {
    const out = [];
    for (const c of r.t) {
      const font = fontOf(c, r.b), last = out[out.length - 1];
      last && last.font === font ? last.t += c : out.push({ ...r, t: c, font });
    }
    return out.map(s => ({ ...s, w: s.font.widthOfTextAtSize(s.t, size) }));
  });
  const width = segs => segs.reduce((n, s) => n + s.w, 0);
  // 英文在空白處換行，中文逐字換行，標點不放行首，上引號不放行尾
  function wrap(runs, max, size = SIZE) {
    const units = [[]];
    for (const r of runs) for (const t of r.t.match(/\s+|[「『（]*[^\s\u2e80-\u9fff\uff00-\uffef]+[，。；：、）」』？！]*|[「『（]*[\u2e80-\u9fff\uff00-\uffef][，。；：、）」』？！]*/g) || []) {
      const cjk = !/[^\s\u2e80-\u9fff\uff00-\uffef]/.test(t), cur = units[units.length - 1];
      if (/^\s/.test(t)) units.push([{ ...r, t: " " }], []);
      else if (cjk) units.push([{ ...r, t }], []);
      else cur.push({ ...r, t });
    }
    const lines = [[]]; let used = 0;
    for (const u of units.filter(x => x.length)) {
      const segs = split(u, size), n = width(segs), space = u[0].t === " ";
      if (used + n > max && used && !space) { lines.push([]); used = 0; }
      if (space && !used) continue;
      lines[lines.length - 1].push(...segs); used += n;
    }
    return lines;
  }

  let page, y;
  function draw(segs, x, base, size = SIZE, color = BLACK) {
    for (const s of segs) {
      page.drawText(s.t, { x, y: base, size, font: s.font, color, ...(s.i ? { ySkew: degrees(12) } : {}) });
      if (s.u) page.drawLine({ start: { x, y: base - 2.6 }, end: { x: x + s.w, y: base - 2.6 }, thickness: 1.1, color });
      x += s.w;
    }
    return x;
  }
  const text = (t, x, base, o = {}) => draw(split([{ t, b: o.b }], o.size || SIZE), x, base, o.size, o.color);
  const rule = () => page.drawLine({ start: { x: MX, y }, end: { x: W - MX, y }, thickness: .6, color: RULE });

  function newPage() {
    page = doc.addPage([W, H]); y = H - MY;
    page.drawImage(mark, { x: (W - MARK) / 2, y: (H - MARK) / 2 + 20, width: MARK, height: MARK });
    page.drawText(HANDLE, { x: (W - F.bold.font.widthOfTextAtSize(HANDLE, 34)) / 2, y: (H - MARK) / 2 - 18, size: 34, font: F.bold.font, color: PALE });
  }
  const credit = color => text("單字整理：李碩（Instagram：shuoleegre）。轉載請註明作者與來源，禁止商業使用。", MX, y - 20, { color });

  if (paper) {
    doc.setKeywords([`gv-${paper}:${rows.map(q => q.id + (q.ok ? "*" : "")).join(",")}`]); // 匯入時靠這行認出題目
    const xq = MX + 28, qw = W - MX - xq, IN = 24;
    newPage();
    text(`台政研所單字：${title}`, MX, y - 15, { b: true, size: 16 }); y -= 24;
    text(`共 ${rows.length} 題，答案與解說在最後。到網站的「收藏」匯入這份 PDF，可以把題目加回去。`, MX, y - 11, { color: GREY }); y -= 34;
    rows.forEach((q, k) => {
      const stem = wrap(q.stem.replace("___", "______").split(/\*(.+?)\*/).map((t, i) => i % 2 ? { t, b: true, u: true } : { t }), qw);
      const wide = Math.max(...q.opts.map(o => width(split([{ t: o }], SIZE)))) + IN + 8, cols = wide <= qw / 4 ? 4 : wide <= qw / 2 ? 2 : 1;
      const opts = q.opts.map(o => wrap([{ t: o }], qw / cols - IN)), lines = [];
      for (let i = 0; i < q.opts.length; i += cols) lines.push(Math.max(...opts.slice(i, i + cols).map(l => l.length)));
      const h = (1 + stem.length + lines.reduce((n, l) => n + l, 0)) * LINE + 4;
      if (y - h < MY) newPage();
      text(`${k + 1}.`, MX, y - 11, { b: true }); text(q.src, xq, y - 11, { size: 9, color: GREY }); y -= LINE;
      stem.forEach(l => { draw(l, xq, y - 11); y -= LINE; }); y -= 4;
      lines.forEach((n, r) => {
        opts.slice(r * cols, (r + 1) * cols).forEach((ls, i) => {
          const x = xq + i * qw / cols;
          text(`(${"ABCD"[r * cols + i]})`, x, y - 11); ls.forEach((l, j) => draw(l, x + IN, y - 11 - j * LINE));
        });
        y -= n * LINE;
      });
      y -= 16;
    });
    newPage(); // 答案另起一頁，可以和題目分開
    text("答案與解說", MX, y - 15, { b: true, size: 16 }); y -= 18;
    text("考古題原卷未附答案，本站答案為擬答，尚未審定。", MX, y - 20, { color: GREY }); y -= LINE; credit(GREY); y -= 32; rule();
    rows.forEach((q, k) => {
      const note = wrap([{ t: q.note || "" }], qw - IN), h = Math.max(1, note.length) * LINE + PAD * 2;
      if (y - h < MY) { newPage(); rule(); }
      const top = y - PAD - 11;
      text(`${k + 1}.`, MX, top); text("ABCD"[q.ans], xq, top, { b: true }); note.forEach((l, i) => draw(l, xq + IN, top - i * LINE));
      y -= h; rule();
    });
    return doc.save();
  }

  const wordLines = rows.map(r => split([{ t: r.w, b: true }, { t: " " + r.pos }], SIZE));
  const LEVELS = ["低", "中", "高"], BOX = 10, STEP = 18; // 熟悉度方塊
  const xn = MX + LEVELS.length * STEP + 4, xw = xn + 24, xz = xw + Math.max(60, ...wordLines.map(width)) + 12, zw = 106, xe = xz + zw + 12, ew = W - MX - xe - 4;
  function head() {
    text("熟悉度", MX + (LEVELS.length * STEP - 26) / 2, y - 8, { size: 8, color: GREY }); y -= 9;
    LEVELS.forEach((l, i) => text(l, MX + i * STEP + (STEP - SIZE) / 2, y - 11, { b: true }));
    text("單字", xw, y - 11, { b: true }); text("中文", xz, y - 11, { b: true }); text("例句", xe, y - 11, { b: true });
    y -= LINE + PAD; rule();
  }

  // 可以直接在 PDF 上勾的方塊：每個字一個欄位，三格只能勾一格；全部共用同兩個外觀，檔案小、產生快
  const cx = doc.context, fields = cx.obj([]);
  const look = ops => cx.register(cx.flateStream(`.35 .35 .35 RG .9 w .45 .45 9.1 9.1 re S ${ops}`, { Type: "XObject", Subtype: "Form", BBox: [0, 0, BOX, BOX], Resources: {} }));
  const OFF = look(""), ON = look("0 0 0 RG 1.5 w 1 J 1 j 2.3 5.1 m 4.3 2.9 l 7.8 7.4 l S");
  function boxes(r, k, base) {
    const at = LEVELS.indexOf(r.level), state = i => PDFName.of(i === at ? "L" + (i + 1) : "Off");
    const field = cx.obj({ FT: "Btn", T: PDFHexString.fromText(`${k + 1} ${r.w}`), V: at < 0 ? "Off" : "L" + (at + 1) }), parent = cx.register(field);
    field.set(PDFName.of("Kids"), cx.obj(LEVELS.map((l, i) => {
      const x = MX + i * STEP + (STEP - BOX) / 2, y0 = base - 1.2;
      const ref = cx.register(cx.obj({
        Type: "Annot", Subtype: "Widget", Parent: parent, P: page.ref, F: 4, Rect: [x, y0, x + BOX, y0 + BOX],
        TU: PDFHexString.fromText(`${r.w} 熟悉度${l}`), AS: state(i), AP: { N: { ["L" + (i + 1)]: ON, Off: OFF } }
      }));
      page.node.addAnnot(ref);
      return ref;
    })));
    fields.push(parent);
  }

  newPage();
  text("台政研所單字：我的字表", MX, y - 15, { b: true, size: 16 }); y -= 24;
  text("勾選熟悉度並存檔後，可以到網站的「收藏」匯入這份字表，更新熟悉度。", text(`共 ${rows.length} 個單字`, MX, y - 11) + 12, y - 11, { color: GREY });
  y -= 28; head();

  rows.forEach((r, k) => {
    const zh = r.zh ? wrap([{ t: r.zh }], zw) : [], ex = r.ex.map(h => wrap(fromHTML(h), ew));
    const h = Math.max(LINE, zh.length * LINE, ex.reduce((n, l) => n + l.length * LINE, 0) + Math.max(0, ex.length - 1) * 3) + PAD * 2;
    if (y - h < MY) { newPage(); head(); }
    const top = y - PAD - 11;
    boxes(r, k, top);
    text(String(k + 1), xn, top, { color: GREY });
    draw(wordLines[k], xw, top);
    zh.forEach((l, i) => draw(l, xz, top - i * LINE));
    let ey = top;
    ex.forEach(ls => { ls.forEach(l => { draw(l, xe, ey); ey -= LINE; }); ey -= 3; });
    y -= h; rule();
  });
  if (y - 24 < MY) newPage();
  credit();
  doc.catalog.set(PDFName.of("AcroForm"), cx.obj({ Fields: fields }));
  return doc.save({ updateFieldAppearances: false });
};
