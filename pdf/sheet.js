/* 產生字表 PDF（A4）。按下載時才由 app.js 載入；rows：[{ w, pos, zh, ex: [HTML] }] */
window.makeSheet = async function ({ rows, link, asset }) {
  const { PDFDocument, PDFString, rgb, degrees } = PDFLib;
  const get = async f => { const r = await fetch(asset(f)); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
  const [a, b, bold, png] = await Promise.all(["a.ttf", "b.ttf", "bold.ttf", "watermark.png"].map(get));
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("台政研所單字：我的字表"); doc.setAuthor("李碩"); doc.setLanguage("zh-Hant");
  const F = {};
  for (const [k, v] of Object.entries({ a, b, bold })) { const font = await doc.embedFont(v, { features: { liga: false, clig: false, dlig: false } }); /* 連字的寬度會算錯 */ F[k] = { font, set: new Set(font.getCharacterSet()) }; }
  const mark = await doc.embedPng(png);

  const W = 595.28, H = 841.89, MX = 34, MY = 40, SIZE = 10.5, LINE = 15.4, PAD = 5, MARK = 312;
  const BLACK = rgb(0, 0, 0), GREY = rgb(.35, .35, .35), RULE = rgb(.67, .67, .67), LINK = rgb(.54, .27, .11), PALE = rgb(.92, .92, .92), HANDLE = "@shuoleegre";
  const fontOf = (c, isBold) => (isBold && F.bold.set.has(c.codePointAt(0)) ? F.bold : F.a.set.has(c.codePointAt(0)) ? F.a : F.b).font;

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
  // 英文在空白處換行，中文逐字換行，標點不放行首
  function wrap(runs, max, size = SIZE) {
    const units = [[]];
    for (const r of runs) for (const t of r.t.match(/\s+|[^\s\u2e80-\u9fff\uff00-\uffef]+|[\u2e80-\u9fff\uff00-\uffef][，。；：、）]*/g) || []) {
      const cjk = /[\u2e80-\u9fff\uff00-\uffef]/.test(t[0]), cur = units[units.length - 1];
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

  const wordLines = rows.map(r => split([{ t: r.w, b: true }, { t: " " + r.pos }], SIZE));
  const xw = MX + 28, xz = xw + Math.max(60, ...wordLines.map(width)) + 12, zw = 118, xe = xz + zw + 12, ew = W - MX - xe - 4;
  function newPage() {
    page = doc.addPage([W, H]); y = H - MY;
    page.drawImage(mark, { x: (W - MARK) / 2, y: (H - MARK) / 2 + 20, width: MARK, height: MARK });
    page.drawText(HANDLE, { x: (W - F.bold.font.widthOfTextAtSize(HANDLE, 34)) / 2, y: (H - MARK) / 2 - 18, size: 34, font: F.bold.font, color: PALE });
  }
  function head() {
    text("單字", xw, y - 11, { b: true }); text("中文", xz, y - 11, { b: true }); text("例句", xe, y - 11, { b: true });
    y -= LINE + PAD; rule();
  }

  newPage();
  text("台政研所單字：我的字表", MX, y - 15, { b: true, size: 16 }); y -= 24;
  const x0 = text(`共 ${rows.length} 個單字`, MX, y - 11) + 12, x1 = text("點這裡，把這份字表加入收藏", x0, y - 11, { color: LINK });
  page.drawLine({ start: { x: x0, y: y - 13.5 }, end: { x: x1, y: y - 13.5 }, thickness: .7, color: LINK });
  page.node.addAnnot(doc.context.register(doc.context.obj({
    Type: "Annot", Subtype: "Link", Rect: [x0, y - 16, x1, y + 2], Border: [0, 0, 0], A: { Type: "Action", S: "URI", URI: PDFString.of(link) }
  })));
  y -= 28; head();

  rows.forEach((r, k) => {
    const zh = r.zh ? wrap([{ t: r.zh }], zw) : [], ex = r.ex.map(h => wrap(fromHTML(h), ew));
    const h = Math.max(LINE, zh.length * LINE, ex.reduce((n, l) => n + l.length * LINE, 0) + Math.max(0, ex.length - 1) * 3) + PAD * 2;
    if (y - h < MY) { newPage(); head(); }
    const top = y - PAD - 11;
    text(String(k + 1), MX + 6, top, { color: GREY });
    draw(wordLines[k], xw, top);
    zh.forEach((l, i) => draw(l, xz, top - i * LINE));
    let ey = top;
    ex.forEach(ls => { ls.forEach(l => { draw(l, xe, ey); ey -= LINE; }); ey -= 3; });
    y -= h; rule();
  });
  if (y - 24 < MY) newPage();
  text("單字整理：李碩（Instagram：shuoleegre）。轉載請註明作者與來源，禁止商業使用。", MX, y - 20);
  return doc.save();
};
