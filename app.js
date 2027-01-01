"use strict";
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- 儲存（只存在這個瀏覽器） ---------- */
const load = k => { try { return new Set(JSON.parse(localStorage.getItem("gv-" + k)) || []); } catch { return new Set(); } };
const store = (k, set) => { try { localStorage.setItem("gv-" + k, JSON.stringify([...set])); } catch { /* 無痕模式等情況：僅本次有效 */ } };
const saved = load("saved"), wrong = load("wrong"), savedQ = load("savedq"), redone = load("redone"); // savedQ：收藏的考古題題號；redone：錯題裡後來答對的
const level = new Map(load("level")); // 收藏單字的熟悉度：單字 → 低／中／高，沒標的不在裡面

/* ---------- 資料 ---------- */
const byWord = new Map(WORDS.map(w => [w.w, w]));
const questions = EXAMS.flatMap(e => e.items.map(([no, stem, opts, ans, note]) =>
  ({ id: `${e.id}-${no}`, src: `${e.year} ${e.school} ${e.paper} 第 ${no} 題`, exam: e.id, stem, opts, ans: "ABCD".indexOf(ans), note })));
const qById = new Map(questions.map(q => [q.id, q]));

const IRREG = { overdraw: ["overdrew", "overdrawn"], mimic: ["mimicked", "mimicking"] };
// 列出一個字的常見變化形，讓 concealed、reconciled 也能連回原形
function forms(w) {
  const out = [w, w + "s", w + "es", w + "ed", w + "d", w + "ing", w + "ly"];
  if (w.endsWith("e")) out.push(w.slice(0, -1) + "ing", w.slice(0, -1) + "y");
  if (w.endsWith("y")) out.push(w.slice(0, -1) + "ies", w.slice(0, -1) + "ied", w.slice(0, -1) + "ily");
  out.push(w + w.slice(-1) + "ed", w + w.slice(-1) + "ing");
  return [...out, ...(IRREG[w] || [])];
}
const formOf = new Map();
WORDS.forEach(w => (w.der.match(/[a-z-]+(?= \()/g) || []).forEach(d => forms(d).forEach(f => formOf.has(f) || formOf.set(f, w))));
WORDS.forEach(w => forms(w.w).forEach(f => formOf.set(f, w)));
WORDS.forEach(w => formOf.set(w.w, w));
// 舊版收藏的詞形若已改名（例：provoke → provocative），換成現在的單字
saved.forEach(k => { if (!byWord.has(k)) { saved.delete(k); if (formOf.has(k)) saved.add(formOf.get(k).w); store("saved", saved); } });

const wordsIn = q => {
  const target = (q.stem.match(/\*(.+?)\*/) || [])[1];
  // 畫線處是片語時（hedge her bets），逐字找
  const all = [...q.opts, target, ...(target && target.includes(" ") ? target.split(" ") : [])].filter(Boolean).map(t => formOf.get(t.toLowerCase())).filter(Boolean);
  // 題幹和片語選項裡的字，只算字表出處就是這份試卷的
  const paper = q.src.replace(/ 英文 (.) .*/, " $1");
  const rest = [q.stem, ...q.opts].join(" ").toLowerCase().match(/[a-z-]+/g).map(t => formOf.get(t)).filter(w => w && w.src.includes(paper));
  return [...new Set([...all, ...rest])].filter(w => w.src.length); // 預測單字不列相關考題
};
const examsOf = new Map();
questions.forEach(q => wordsIn(q).forEach(w => examsOf.set(w.w, [...(examsOf.get(w.w) || []), q])));

// 例句中標出目標單字（含變化形，找不到時才標衍生字）；資料裡用 _ 包住的是搭配用法，整段粗體加底線，其中目標字再加斜體
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function mark(w, text) {
  const der = (w.der.match(/[a-z-]+(?= \()/g) || []).flatMap(forms), plain = text.replace(/_/g, "");
  const re = [forms(w.w), der].filter(l => l.length)
    .map(l => new RegExp(`(?<![A-Za-z])(${[...l].sort((a, b) => b.length - a.length).map(reEsc).join("|")})(?![A-Za-z])`, "gi"))
    .find(r => plain.search(r) >= 0);
  const target = (s, wrap) => re ? s.split(re).map((p, i) => i % 2 ? wrap(esc(p)) : esc(p)).join("") : esc(s);
  return text.split("_").map((s, i) => i % 2 ? `<u class="hit">${target(s, t => `<i>${t}</i>`)}</u>` : target(s, t => `<b class="hit"><i>${t}</i></b>`)).join("");
}

/* ---------- 單字列 ---------- */
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1L6.4 20l1.2-6.2L3 9.5l6.3-.8z"/></svg>';
const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>';
const speaker = w => `<button class="say" data-say="${esc(w.w)}" aria-label="聽 ${esc(w.w)} 的發音" title="聽發音">${SPK}</button>`;
const starQ = q => `<button class="star" data-starq="${q.id}" aria-pressed="${savedQ.has(q.id)}" aria-label="收藏 ${esc(q.src)}" title="收藏這一題">${STAR}</button>`;
const star = w => `<button class="star" data-star="${esc(w.w)}" aria-pressed="${saved.has(w.w)}" aria-label="收藏 ${esc(w.w)}">${STAR}</button>`;
// 資料裡的「Level 5 (GRE)」等備註只顯示 Lv.；高頻另外成為一個標籤
// 高頻：字表已標高頻，或在 112–115 學年度考過 2 年以上（冷僻字除外）
const yearsOf = w => w.year;
const isHot = w => w.lv.includes("高頻") || (yearsOf(w).length >= 2 && !w.lv.includes("冷僻"));
const labels = w => {
  const lv = (w.lv.match(/Level (\d)/) || [])[1];
  return [lv ? "高中 Lv. " + lv : w.lv.replace("冷僻單字", "冷僻字"), ...(isHot(w) ? ["高頻"] : [])];
};
const labelHTML = w => labels(w).map(t => `<span class="lv${t === "高頻" ? " hot" : ""}">${esc(t)}</span>`).join("");
const rowBody = (w, tag = "") => `<div class="row">${tag}
  <button class="open" data-open="${esc(w.w)}" aria-expanded="false"><span><b lang="en">${esc(w.w)}</b><small>${esc(w.pos)}</small></span><span class="zh">${esc(w.zh)}</span><span class="lvs">${labelHTML(w)}</span></button>${speaker(w)}${star(w)}</div>`;
const row = w => `<li>${rowBody(w)}</li>`;
function detail(w) {
  const ex = w.ex.split(/\n+/).filter(s => s.trim()).map(s => {
    const real = s.includes("[原題]");
    return `<p>${real ? '<span class="tag">考古題</span>' : ""}<span lang="en">${mark(w, s.replace("[原題]", "").trim())}</span></p>`;
  }).join("");
  const n = (examsOf.get(w.w) || []).length;
  return `<div class="detail"><dl>
    <dt>英英</dt><dd lang="en">${esc(w.en)}</dd>
    ${w.der ? `<dt>衍生字</dt><dd lang="en">${esc(w.der).replace(/\n/g, "<br>")}</dd>` : ""}
    <dt>例句</dt><dd>${ex}</dd>
    ${w.src.length ? `<dt>出處</dt><dd>${esc(w.src.join("、"))}</dd>` : ""}</dl>
    ${n ? `<div class="acts"><button class="btn" data-drill="${esc(w.w)}">做相關考古題（${n} 題）</button></div>` : ""}</div>`;
}

// 亂序：每個分頁各記一組名次，再勾一次才會換順序；重新整理網頁就回到 A–Z
const mixed = { words: null, saved: null };
const inOrder = (ws, tab) => mixed[tab] ? [...ws].sort((a, b) => mixed[tab].get(a) - mixed[tab].get(b)) : ws;
let hideSaved = false, lvSaved = ""; // 收藏分頁每次重畫，要另外記住有沒有遮中文、篩選哪個熟悉度
function setOrder(tab, on) {
  mixed[tab] = on ? new Map(shuffle(WORDS).map((w, i) => [w, i])) : null;
  tab === "words" ? renderList() : renderSaved();
  if (tab === "saved") $('[data-mix="saved"]').focus({ preventScroll: true }); // 重畫後焦點留在原處
}

// 難度可以勾選多個：Lv. 5、Lv. 6、研所必備、冷僻字符合其中一個就列出；勾「高頻」時再從中留下高頻字
const lvBoxes = () => [...document.querySelectorAll("#f-lv input")];
const setLv = picks => lvBoxes().forEach(b => b.checked = picks.includes(b.value));

function renderList() {
  const q = $("#q").value.trim().toLowerCase(), sc = $("#f-school").value, yr = $("#f-year").value;
  const picks = lvBoxes().filter(b => b.checked).map(b => b.value), hot = picks.includes("高頻"), lvs = picks.filter(v => v !== "高頻");
  const rank = w => w.w === q ? 0 : w.w.startsWith(q) ? 1 : w.w.includes(q) ? 2 : 3;
  let hit = WORDS.filter(w => (!sc || w.school.includes(sc)) && (!yr || (yr === "none" ? !w.year.length : w.year.includes(yr))) && (!hot || isHot(w)) && (!lvs.length || lvs.some(v => labels(w)[0].endsWith(v))) &&
    (!q || [w.w, w.zh, w.der].some(t => t.toLowerCase().includes(q)) || formOf.get(q) === w));
  hit = inOrder(hit, "words");
  if (q) hit = hit.map((w, i) => [w, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
  $("#count").textContent = hit.length ? `${hit.length} 個單字` : "找不到符合的單字，換個關鍵字或減少篩選條件。";
  const sum = $("#f-lv summary"); sum.textContent = picks.join("、") || "全部"; sum.setAttribute("aria-label", "難度：" + sum.textContent);
  $("#lv-note").hidden = !lvs.some(v => v.startsWith("Lv."));
  let last = "";
  $("#list").innerHTML = hit.map(w => {
    const c = w.w[0].toUpperCase(), head = !q && !mixed.words && c !== last ? `<li class="letter" id="L-${c}">${c}</li>` : "";
    last = c; return head + row(w);
  }).join("");
  $("#az").hidden = !!q || !!mixed.words || !hit.length;
  $("#az").innerHTML = [...new Set(hit.map(w => w.w[0].toUpperCase()))].sort().map(c => `<button data-letter="${c}" aria-label="跳到 ${c}">${c}</button>`).join("");
}

// 每天換一個字，優先挑有考古題原句的
function renderToday() {
  const d = new Date(), pool = WORDS.filter(w => w.ex.includes("[原題]"));
  const w = pool[Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) * 17 % pool.length];
  $("#today").innerHTML = `<p>今日單字</p><strong lang="en">${esc(w.w)}<small>${esc(w.pos)}</small></strong><p>${esc(w.zh)}</p>
    <p class="ex" lang="en">${mark(w, w.ex.split("\n")[0].replace("[原題]", "").trim())}</p>
    <div class="acts"><button class="btn" data-find="${esc(w.w)}">看解釋</button></div>`;
}

// 下載與匯入字表：選擇字表 PDF 就能讀回單字與熟悉度。舊字表上的 #add= 連結仍可使用
let making = "", importing = false, incoming = null, incomingLv = new Map(), incomingQ = null, notice = "";
const LEVELS = ["低", "中", "高"], NONE = "未標";
const levelOf = w => level.get(w.w) || NONE;
const allSaved = () => WORDS.filter(w => saved.has(w.w));
const savedWords = () => inOrder(allSaved().filter(w => !lvSaved || levelOf(w) === lvSaved), "saved"); // 列表、練習、PDF 都用篩選後的單字
const levelRow = w => `<li>${rowBody(w)}<div class="level" role="group" aria-label="${esc(w.w)} 的熟悉度"><span>熟悉度</span>${LEVELS.map(l =>
  `<button data-level="${l}" data-word="${esc(w.w)}" aria-pressed="${levelOf(w) === l}">${l}</button>`).join("")}</div></li>`;
const levelOptions = () => {
  const all = allSaved(), n = l => all.filter(w => levelOf(w) === l).length;
  return `<option value="">全部（${all.length}）</option>` + [...LEVELS, NONE].map(l => `<option value="${l}"${l === lvSaved ? " selected" : ""}>${l}（${n(l)}）</option>`).join("");
};
function setLevel(b) {
  const { level: l, word } = b.dataset, on = level.get(word) !== l; // 再按一次就取消
  on ? level.set(word, l) : level.delete(word);
  store("level", level);
  b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", on && x === b));
  $("#lv-saved").innerHTML = levelOptions(); // 單字先留在畫面上，方便改回來
}
const PDF_V = "f41378b9"; // 由 stamp.sh 更新
const asset = f => `pdf/${f}?v=${PDF_V}`;
const loadScript = f => new Promise((ok, no) => {
  const s = document.createElement("script"); s.src = asset(f); s.onload = ok; s.onerror = () => { s.remove(); no(new Error(f)); }; document.head.append(s);
});
// kind：words 是字表，saved 是收藏的題目，wrong 是錯題
const PDFS = {
  words: { name: "字表", file: "我的字表" },
  saved: { name: "題目卷", file: "收藏的題目", title: "收藏的題目" },
  wrong: { name: "題目卷", file: "錯題", title: "我的錯題" }
};
let wrongView = "", undo = null; // 錯題範圍：空白是還沒答對，done 是已答對，all 是全部；undo：剛移除的錯題，可以復原
const wrongs = done => questions.filter(q => wrong.has(q.id) && redone.has(q.id) === done);
const qList = kind => kind === "wrong" ? [...(wrongView === "done" ? [] : wrongs(false)), ...(wrongView ? wrongs(true) : [])] : questions.filter(q => savedQ.has(q.id));
const storeWrong = () => { store("wrong", wrong); store("redone", redone); };
function dropWrong(id) {
  undo = { id, ok: redone.has(id) };
  wrong.delete(id); redone.delete(id);
  storeWrong(); renderSaved(); $("[data-undo]").focus({ preventScroll: true });
}
const pdfRows = kind => kind !== "words" ? qList(kind).map(q => ({ ...q, ok: kind === "wrong" && redone.has(q.id) })) : savedWords().map(w => ({
  w: w.w, pos: w.pos, level: level.get(w.w), zh: hideSaved ? "" : w.zh,
  ex: w.ex.split(/\n+/).filter(s => s.trim()).map(s => mark(w, s.replace("[原題]", "").trim()))
}));
async function makePDF(kind, rows) {
  if (!window.PDFLib) await loadScript("pdf-lib.min.js");
  if (!window.fontkit) await loadScript("fontkit.min.js");
  if (!window.makeSheet) await loadScript("sheet.js");
  const bytes = await makeSheet(kind !== "words" ? { asset, paper: kind, title: PDFS[kind].title, rows } : { asset, rows });
  return new File([bytes], `台政研所單字_${PDFS[kind].file}.pdf`, { type: "application/pdf" });
}
// iPhone、iPad 直接下載會跳去預覽畫面，要用系統的分享選單儲存；選單只能在點擊當下叫出，所以打開收藏分頁就先在背景把 PDF 做好
const ready = {}; // kind → { key, file }
let prepTimer = 0, preparing = null;
const canSave = file => navigator.canShare && navigator.canShare({ files: [file] });
function prepare() {
  if (!IOS || !navigator.canShare) return;
  clearTimeout(prepTimer);
  prepTimer = setTimeout(async () => {
    if (preparing) await preparing;
    for (const kind of savedTab === "qs" ? ["saved", "wrong"] : ["words"]) {
      if ($("#v-saved").hidden) return;
      const rows = pdfRows(kind), key = JSON.stringify(rows);
      if (!rows.length || (ready[kind] && ready[kind].key === key)) continue;
      preparing = makePDF(kind, rows).then(file => { ready[kind] = { key, file }; }, e => console.error(e)); // 失敗就等點下載時再做一次
      await preparing; preparing = null;
    }
  }, 500);
}
async function sharePDF(file) {
  try {
    await navigator.share({ files: [file] });
    notice = "完成。如果選了「儲存到檔案」，可以到「檔案」App 查看。";
  } catch (e) {
    if (e.name === "AbortError") notice = ""; // 使用者自己關掉選單
    else if (e.name === "NotAllowedError") { waiting = file; notice = 'PDF 做好了，請再點一下。<span class="acts"><button class="btn main" data-share>儲存 PDF</button></span>'; } // 準備太久，要再點一次才能叫出選單
    else { console.error(e); notice = "PDF 沒有儲存成功，請改用 Safari 開啟本站，再下載一次。"; }
  }
}
let waiting = null;
async function download(kind) {
  const rows = pdfRows(kind);
  if (making || !rows.length) return;
  const done = IOS && ready[kind] && ready[kind].key === JSON.stringify(rows) ? ready[kind].file : null;
  if (done && canSave(done)) { await sharePDF(done); if (!$("#v-saved").hidden) showNotice(); return; }
  making = kind; notice = ""; renderSaved();
  try {
    const file = await makePDF(kind, rows);
    if (IOS) {
      if (canSave(file)) await sharePDF(file);
      else notice = "這個瀏覽器不能儲存 PDF，請改用 Safari 開啟本站，再下載一次。";
    } else {
      const url = URL.createObjectURL(file), a = document.createElement("a");
      a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      notice = `${PDFS[kind].name} PDF 做好了，請到瀏覽器的下載項目查看。如果沒有下載（常見於 LINE、Instagram 裡開啟的網頁），請改用 Chrome 或 Safari 開啟本站。`;
    }
  } catch (e) {
    console.error(e); notice = "PDF 沒有產生成功，請確認網路後再試一次。";
  }
  making = ""; if (!$("#v-saved").hidden) IOS ? showNotice() : renderSaved();
}
function showNotice() {
  renderSaved();
  const n = $("p.import"), b = $("[data-share]"); if (n) n.scrollIntoView({ block: "center" });
  if (b) b.focus({ preventScroll: true });
}
const findWord = t => { t = t.trim().toLowerCase(); return byWord.get(t) || formOf.get(t); };
function parseList(text) {
  const m = text.match(/#add=(\S+)/);
  let parts;
  if (m) parts = m[1].split(",").map(s => { try { return decodeURIComponent(s); } catch { return ""; } });
  else parts = text.split(/\n/).flatMap(line => {
    const bits = line.split(/[,，、;；]/).map(s => s.trim()).filter(Boolean);
    // 純單字清單逐一讀取；整列字表（含中文、例句）只取該列第一個英文字
    return bits.every(s => s.split(/\s+/).length <= 3) ? bits.map(s => (s.match(/[A-Za-z][A-Za-z-]*/) || [""])[0]) : (line.match(/[A-Za-z][A-Za-z-]*/) || []).slice(0, 1);
  });
  return [...new Set(parts.map(findWord).filter(Boolean))];
}
function receive(text) {
  const ws = parseList(text);
  incoming = ws.length ? ws : null; incomingLv = new Map(); incomingQ = null; importing = !ws.length;
  notice = ws.length ? "" : "沒有找到網站上的單字。請確認貼上的是英文單字。";
}
// 讀回 PDF：題目卷的題號記在關鍵字裡；字表的欄位名稱是「序號 單字」，值 L1–L3 代表低中高。檔案只在瀏覽器裡讀，不會上傳
async function receivePdf(file) {
  notice = "讀取 PDF 中…"; renderSaved();
  const lv = new Map(), ws = new Set(); let paper = null;
  try {
    if (!window.PDFLib) await loadScript("pdf-lib.min.js");
    const { PDFDocument, PDFName, PDFDict, PDFString, PDFHexString } = PDFLib;
    const doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    const key = (doc.getKeywords() || "").match(/^gv-(saved|wrong):(\S+)/), ids = key ? key[2].split(",") : [], qs = ids.map(id => qById.get(id.replace("*", ""))).filter(Boolean);
    if (qs.length) paper = { kind: key[1], qs, ok: new Set(ids.filter(id => id.endsWith("*")).map(id => id.slice(0, -1))) }; // 題號後的 * 代表已答對
    else for (const f of doc.getForm().getFields()) {
      const w = byWord.get(f.getName().replace(/^\d+ /, "")); if (!w) continue;
      ws.add(w);
      const on = [f.acroField.dict.lookup(PDFName.of("V")), ...f.acroField.getWidgets().map(x => x.getAppearanceState())]
        .map(v => (String(v).match(/^\/?L([123])$/) || [])[1]).find(Boolean);
      if (on) lv.set(w.w, LEVELS[on - 1]);
    }
    if (!paper && !ws.size) for (const page of doc.getPages()) { // 沒有方塊的舊字表，改讀最上方的連結
      const an = page.node.Annots();
      for (let i = 0; an && i < an.size(); i++) {
        const a = an.lookup(i, PDFDict).lookup(PDFName.of("A")), u = a instanceof PDFDict && a.lookup(PDFName.of("URI"));
        if (u instanceof PDFString || u instanceof PDFHexString) { const t = u.decodeText(); if (t.includes("#add=")) parseList(t).forEach(w => ws.add(w)); }
      }
    }
  } catch (e) { console.error(e); }
  incomingQ = paper; incoming = ws.size ? [...ws] : null; incomingLv = lv; importing = !paper && !ws.size;
  if (!importing) savedTab = paper ? "qs" : "words";
  notice = !importing ? "" : "讀不到這份 PDF 的內容。請選從本站下載的字表或題目卷 PDF；用「列印」另存或掃描的檔案沒辦法讀取。";
  renderSaved();
  const next = $("#v-saved .import button"); if (next) next.focus();
}
function readLink() {
  const [, kind, id] = /^#(lv|paper)=(.+)/.exec(location.hash) || []; // 趨勢頁的按鈕：另開分頁後直接停在單字表或考古題
  if (kind) {
    let v = ""; try { v = decodeURIComponent(id); } catch { return false; }
    const qs = questions.filter(q => q.id.startsWith(v + "-"));
    const picks = v.replace("高中 Lv.", "Lv. 5,Lv. 6").split(","); // 「高中 Lv.」是舊連結的寫法，等於兩級都勾
    if (kind === "paper" ? !qs.length : !picks.every(p => lvBoxes().some(b => b.value === p))) return false;
    history.replaceState(null, "", location.pathname);
    kind === "paper" ? start(qs) : browse(picks);
    return true;
  }
  if (!location.hash.startsWith("#add=")) return false;
  receive(location.hash);
  history.replaceState(null, "", location.pathname);
  show("saved");
  return true;
}
const lvChanges = () => [...incomingLv].filter(([w, l]) => level.get(w) !== l);
const setOf = kind => kind === "wrong" ? wrong : savedQ, nameOf = kind => kind === "wrong" ? "錯題" : "收藏的題目";
const importHTML = () => {
  if (incomingQ) {
    const { kind, qs } = incomingQ, fresh = qs.filter(q => !setOf(kind).has(q.id)).length;
    return `<div class="import" role="status"><h3>這份題目卷有 ${qs.length} 題</h3>
      <p>${fresh ? `會加入 ${fresh} 題到「${nameOf(kind)}」，原本的題目不變。` : `這些題目都已經在「${nameOf(kind)}」裡了。`}</p>
      <div class="acts">${fresh ? '<button class="btn main" data-import="add">加入題目</button>' : ""}<button class="btn" data-import="close">${fresh ? "取消" : "關閉"}</button></div></div>`;
  }
  if (incoming) {
    const fresh = incoming.filter(w => !saved.has(w.w)).length, changed = lvChanges().length;
    return `<div class="import" role="status"><h3>這份字表有 ${incoming.length} 個單字</h3>
      <p lang="en">${incoming.map(w => esc(w.w)).join(", ")}</p>
      <p>${fresh ? `會加入 ${fresh} 個新的字，原本的收藏不變。` : "這些字都已經在收藏裡了。"}</p>
      ${incomingLv.size ? `<p>PDF 上勾了熟悉度的有 ${incomingLv.size} 個字（${LEVELS.map(l => `${l} ${[...incomingLv.values()].filter(v => v === l).length}`).join("、")}），${changed ? `會更新 ${changed} 個字的熟悉度。` : "和網站上的標記相同。"}沒勾的字不變。</p>` : ""}
      <div class="acts">${fresh || changed ? `<button class="btn main" data-import="add">${fresh ? "加入收藏" : "更新熟悉度"}</button>` : ""}<button class="btn" data-import="close">${fresh || changed ? "取消" : "關閉"}</button></div></div>`;
  }
  return (notice ? `<p class="import" role="status">${notice}</p>` : "") + (!importing ? "" : savedTab === "qs" ? `<div class="import"><p>選擇從本站下載的題目卷 PDF，題目會加回「收藏的題目」或「錯題」。寫在 PDF 上的答案不會匯入。</p>
      <div class="acts" style="margin-top:10px"><button class="btn main" data-import="pick">選擇題目卷 PDF</button><button class="btn" data-import="close">取消</button><input id="pdf-file" type="file" accept=".pdf,application/pdf" hidden></div></div>` : `<div class="import"><p><b>有字表 PDF</b>：選擇檔案，單字和你在 PDF 上勾好的熟悉度會一起匯入。勾完要先存檔。</p>
      <div class="acts" style="margin-top:10px"><button class="btn" data-import="pick">選擇字表 PDF</button><input id="pdf-file" type="file" accept=".pdf,application/pdf" hidden></div>
      <p style="margin-top:12px"><label for="paste"><b>沒有 PDF</b>：在這裡輸入或貼上英文單字，一行一個，或用逗號分開。</label></p>
      <textarea id="paste" rows="4" autocapitalize="off" spellcheck="false"></textarea>
      <div class="acts"><button class="btn main" data-import="read">讀取單字</button><button class="btn" data-import="close">取消</button></div></div>`);
};
function importStep(step) {
  if (step === "pick") return $("#pdf-file").click();
  if (step === "open") { importing = true; incoming = incomingQ = null; notice = ""; }
  else if (step === "close") { importing = false; incoming = incomingQ = null; notice = ""; }
  else if (step === "read") receive($("#paste").value);
  else if (step === "add" && incomingQ) {
    const { kind, qs, ok } = incomingQ, set = setOf(kind), fresh = qs.filter(q => !set.has(q.id));
    fresh.forEach(q => set.add(q.id)); if (kind === "wrong") { fresh.forEach(q => ok.has(q.id) && redone.add(q.id)); storeWrong(); } else store("savedq", savedQ);
    count();
    incomingQ = null; notice = `已加入 ${fresh.length} 題到「${nameOf(kind)}」。`;
  }
  else if (step === "add") {
    const fresh = incoming.filter(w => !saved.has(w.w));
    fresh.forEach(w => saved.add(w.w)); store("saved", saved); count(); renderList(); lvSaved = "";
    const changed = lvChanges(); changed.forEach(([w, l]) => level.set(w, l)); store("level", level);
    incoming = null; notice = [fresh.length || !changed.length ? `加入 ${fresh.length} 個單字` : "", changed.length ? `更新 ${changed.length} 個字的熟悉度` : ""].filter(Boolean).join("，").replace(/^/, "已") + "。";
  }
  renderSaved();
  const next = (step === "read" && $("#paste")) || $("#v-saved .import button"); if (next) next.focus();
}

let savedTab = "words"; // 收藏分頁目前看單字（words）或題目（qs）
const qRow = (q, kind) => `<li><div class="row"><button class="open q" data-one="${q.id}"><small>${kind === "wrong" && redone.has(q.id) ? '<span class="tag done">已答對</span>' : ""}${esc(q.src)}</small><span class="cut" lang="en">${stemHTML(q.stem)}</span></button>${starQ(q)}${kind === "wrong" ? `<button class="drop" data-drop="${q.id}" aria-label="移除 ${esc(q.src)}">移除</button>` : ""}</div></li>`;
function wrongTools() {
  const todo = wrongs(false).length, done = wrongs(true).length;
  return `${undo ? `<p class="import" role="status">已移除 ${esc(qById.get(undo.id).src)}。<button class="btn" data-undo>復原</button></p>` : ""}
    ${todo + done ? `<div class="filters"><label>範圍 <select id="wrong-view" autocomplete="off">${[["all", "全部", todo + done], ["", "還沒答對", todo], ["done", "已答對", done]].map(([v, t, n]) => `<option value="${v}"${v === wrongView ? " selected" : ""}>${t}（${n}）</option>`).join("")}</select></label></div>` : ""}`;
}
function qBlock(kind, title, none) {
  const qs = qList(kind), wait = making ? " disabled" : "";
  if (kind === "wrong" && wrong.size && !qs.length) none = wrongView ? "還沒有已答對的錯題。重做答對後，就會出現在這裡。" : "錯題都答對過了。範圍選「已答對」，可以再練一次。";
  return `<div class="block"><h3 class="sub">${title}</h3>${kind === "wrong" ? wrongTools() : ""}${qs.length ? `<p class="muted">${kind === "wrong" ? "答對後會標上「已答對」，確定會了再自己移除。重做和下載只會用到上方選的範圍。" : `共 ${qs.length} 題，點題目可以單獨作答。`}</p>
    <div class="acts"><button class="btn" data-go="${kind === "wrong" ? "wrong" : "saved-qs"}">${kind === "wrong" ? "重做錯題" : "練習收藏的題目"}</button><button class="btn" data-pdf="${kind}"${wait}>${making === kind ? "PDF 產生中…" : "下載題目卷 PDF"}</button></div>
    <ul class="list">${qs.map(q => qRow(q, kind)).join("")}</ul>` : `<div class="empty"><p>${none}</p></div>`}</div>`;
}
function renderSaved() {
  prepare();
  const ws = savedWords(), any = allSaved().length, off = ws.length ? "" : " disabled";
  $("#v-saved").innerHTML = `<h2>收藏</h2>
    <p class="muted">收藏與錯題只存在這個瀏覽器。換裝置時，可以下載 PDF，再到新裝置匯入。</p>
    <div class="seg" role="group" aria-label="收藏的內容">${[["words", "單字"], ["qs", "題目"]].map(([k, t]) => `<button data-seg="${k}" aria-pressed="${savedTab === k}">${t}</button>`).join("")}</div>
    ${importHTML()}
    ${savedTab === "qs" ? `<div class="acts"><button class="btn" data-import="open">匯入題目卷</button></div>
      ${qBlock("saved", "收藏的題目", "還沒有收藏題目。做考古題時點右上角的星星，就會加進來。")}${qBlock("wrong", "錯題", "目前沒有錯題。")}` : `<div class="block">${any ? `<div class="acts"><button class="btn" data-go="vocab-saved"${off}>用收藏的字練習</button><button class="btn" data-pdf="words"${making ? " disabled" : off}>${making === "words" ? "PDF 產生中…" : "下載字表 PDF"}</button><button class="btn" data-import="open">匯入字表</button></div>
      <div class="filters"><label>熟悉度 <select id="lv-saved" autocomplete="off">${levelOptions()}</select></label>
      <label class="check"><input data-hide="saved" type="checkbox" autocomplete="off"${hideSaved ? " checked" : ""}> 遮住中文</label>
      <label class="check"><input data-mix="saved" type="checkbox" autocomplete="off"${mixed.saved ? " checked" : ""}> 亂序</label></div>
      ${lvSaved ? `<p class="muted">${ws.length ? "練習和下載 PDF 時，只會用到這裡篩選出來的單字。" : "目前沒有這個熟悉度的單字。"}</p>` : ""}
      <ul class="list${hideSaved ? " hide" : ""}">${ws.map(levelRow).join("")}</ul>`
      : '<div class="empty"><p>還沒有收藏。點單字右邊的星星，就會加進來。</p><div class="acts" style="justify-content:center"><button class="btn main" data-tab="words">去查單字</button><button class="btn" data-import="open">匯入字表</button></div></div>'}</div>`}`;
}
function count() { $("#saved-n").textContent = saved.size + savedQ.size || ""; }

/* ---------- 練習 ---------- */
let run = null;
const LIMIT = 5; // 單字快測每題秒數
let ticker = 0;
const stopTimer = () => { clearInterval(ticker); ticker = 0; };
function startTimer() {
  const end = Date.now() + LIMIT * 1000;
  ticker = setInterval(() => {
    const left = end - Date.now();
    if (left <= 0) return pick(-1); // 時間到，算答錯
    $("#sec").textContent = Math.ceil(left / 1000);
  }, 100);
}
/* ---------- 大家的作答統計（匿名，程式在 stats/） ---------- */
const STATS_URL = "https://grad-vocab-stats.leeshuogre.workers.dev/"; // Cloudflare Worker 網址；空白時不記錄也不顯示
const MIN_ANSWERS = 20; // 滿幾人次才顯示答錯率
const SHOW_RATE = false; // true 時公布答錯率
const HARD_POOL = [
  "ntu-115-a-29", "ntu-115-a-31", "ntu-115-b-8", "ntu-115-b-9", "nccu-115-a-2", "nccu-115-a-6",
  "ntu-114-a-7", "ntu-114-a-19", "ntu-114-b-1", "ntu-114-b-9", "ntu-113-a-1", "ntu-113-a-4", "ntu-113-b-5",
  "ntu-112-a-4", "ntu-112-a-9", "ntu-112-b-11", "ntu-112-b-13", "nccu-112-b-1", "nccu-112-b-3", "nccu-112-b-5",
  "ntu-115-a-33", "ntu-115-a-34", "ntu-115-a-44", "ntu-115-a-45", "ntu-115-b-3", "ntu-115-b-4", "ntu-115-b-15", "ntu-115-b-20", "ntu-115-b-46",
  "nccu-115-a-4", "nccu-115-a-10", "nccu-115-b-10",
  "ntu-114-a-9", "ntu-114-a-10", "ntu-114-a-11", "ntu-114-b-8", "ntu-114-b-11", "ntu-114-b-12", "ntu-114-b-27", "nccu-114-b-5", "nccu-114-b-12",
  "ntu-113-a-3", "ntu-113-a-7", "ntu-113-a-8", "ntu-113-a-45", "ntu-113-b-2", "nccu-113-a-2", "nccu-113-a-26", "nccu-113-b-35",
  "ntu-112-a-7", "ntu-112-a-17", "ntu-112-b-2", "ntu-112-b-4", "ntu-112-b-5", "ntu-112-b-10", "ntu-112-b-12",
  "nccu-112-a-14", "nccu-112-b-2", "nccu-112-b-4", "nccu-112-b-6"
];
const answered = load("answered"); // 每個瀏覽器每題只送第一次作答
let stats = {};
function rateOf(q) {
  const n = stats[q.id], sum = n ? n.reduce((a, b) => a + b, 0) : 0;
  if (sum < MIN_ANSWERS) return null;
  const top = n.map((c, k) => [c, k]).filter(x => x[1] !== q.ans).sort((a, b) => b[0] - a[0])[0];
  return { sum, rate: 1 - n[q.ans] / sum, trap: top[0] ? top[1] : -1 };
}
const hardest = () => questions.map(q => [q, rateOf(q)]).filter(x => x[1] && x[1].rate >= .3).sort((a, b) => b[1].rate - a[1].rate).map(x => x[0]);
function hardList() {
  const real = SHOW_RATE ? hardest() : [];
  return shuffle(real.length >= 5 ? real : HARD_POOL.map(id => qById.get(id)).filter(Boolean)); // 每次隨機抽，避免作答集中在特定題目
}
async function loadStats() {
  if (!STATS_URL || !SHOW_RATE) return;
  try {
    const r = await fetch(STATS_URL); if (!r.ok) return;
    stats = await r.json();
    if (!$("#v-quiz").hidden && !run) renderMenu();
  } catch { /* 連不上時照常練習 */ }
}
function report(q, k) {
  if (!STATS_URL || !q.id || k < 0 || answered.has(q.id) || wrong.has(q.id)) return;
  answered.add(q.id); store("answered", answered);
  fetch(STATS_URL, { method: "POST", body: JSON.stringify({ q: q.id, p: k }), keepalive: true }).catch(() => {});
}
function rateHTML(q) {
  const r = SHOW_RATE && q.id && rateOf(q); if (!r) return "";
  return `<p class="muted">答錯率 ${Math.round(r.rate * 100)}%（${r.sum} 人次作答${r.trap >= 0 ? `，最多人誤選 ${"ABCD"[r.trap]}` : ""}）</p>`;
}

function renderMenu() {
  run = null; stopTimer();
  $("#v-quiz").innerHTML = `<h2>選一種練習</h2><div class="menu">
    <div class="panel"><h3>考古題</h3><p>112–115 學年度台大、政大的單字原題，每題附線索與相關單字。</p>
      <p class="big">${questions.length}<small>題</small></p>
      <div class="filters"><label>試卷 <select id="exam"><option value="">全部混合</option><option value="hard">高錯題</option>${[...new Set(EXAMS.map(e => e.year))].map(y => `<optgroup label="${y} 學年度">${EXAMS.filter(e => e.year === y).map(e => `<option value="${e.id}">${y} ${e.school} ${e.paper}（${e.items.length} 題）</option>`).join("")}</optgroup>`).join("")}</select></label>
      <label>題數 <select id="exam-n"><option>10</option><option>20</option><option value="999">全部</option></select></label></div>
      <button class="btn" data-go="exam">開始考古題</button></div>
    <div class="panel b"><h3>單字快測</h3><p>看英文選中文，每題限時 ${LIMIT} 秒，時間到算答錯。</p>
      <p class="big">10<small>題一回</small></p>
      <button class="btn" data-go="vocab">開始快測</button></div></div>`;
}
const vocabQ = w => {
  const same = WORDS.filter(x => x !== w && x.pos === w.pos && x.zh !== w.zh);
  const pool = same.length >= 3 ? same : WORDS.filter(x => x !== w);
  const opts = shuffle([w, ...shuffle(pool).slice(0, 3)]);
  return { stem: w.w, word: w, opts: opts.map(x => x.zh), ans: opts.indexOf(w), src: "單字快測" };
};
function start(list) {
  if (!list.length) return;
  run = { list, i: 0, right: 0, miss: [], log: [], picked: null, back: run && !$("#v-quiz").hidden ? run.back : $("#v-saved").hidden ? "quiz" : "saved" }; // 從收藏開始的，結束後回收藏
  show("quiz"); renderQ();
}
const starters = {
  exam: () => {
    const id = $("#exam").value, n = +$("#exam-n").value;
    if (id === "hard") return start(hardList().slice(0, n));
    const pool = questions.filter(q => !id || q.exam === id);
    start(n >= pool.length && id ? pool : shuffle(pool).slice(0, n)); // 整份試卷依原題號
  },
  vocab: () => start(shuffle(WORDS).slice(0, 10).map(vocabQ)),
  "vocab-saved": () => start(shuffle(savedWords()).slice(0, 10).map(vocabQ)),
  "saved-qs": () => start(shuffle(qList("saved"))),
  wrong: () => start(shuffle(qList("wrong")))
};

const stemHTML = s => esc(s).replace(/\*(.+?)\*/g, "<strong><u>$1</u></strong>").replace("___", '<span aria-label="空格">______</span>');
const optsHTML = (q, picked) => `<div class="opts">${q.opts.map((o, k) => {
  const done = picked !== null, c = !done ? "" : k === q.ans ? "ok" : k === picked ? "bad" : "";
  return `<button class="opt ${c}" data-pick="${k}" ${done ? "disabled" : q.word ? "" : 'aria-pressed="false"'}><span class="abc">${"ABCD"[k]}</span><span${q.word ? "" : ' lang="en"'}>${esc(o)}</span>${c ? `<span class="mark">${c === "ok" ? "正解" : "你的答案"}</span>` : ""}</button>`;
}).join("")}</div>`;
const relHTML = ws => ws.length ? `<p class="muted gap">字表裡的相關單字，點開看解釋</p><ul class="list">${ws.map(row).join("")}</ul>` : "";
function renderQ() {
  stopTimer();
  const { list, i, picked } = run, q = list[i], done = picked !== null;
  const rel = done ? (q.word ? [q.word] : wordsIn(q)) : [];
  $("#v-quiz").innerHTML = `<div class="quiz"><div class="qtop"><span class="muted">${i + 1} / ${list.length}　${esc(q.src)}</span><span class="qacts">${q.id ? starQ(q) : ""}<button class="btn" data-quit>結束</button></span></div>
    <div class="bar"><i style="width:${(i + (done ? 1 : 0)) / list.length * 100}%"></i></div>
    ${q.word && !done ? `<div class="timer" role="timer" aria-label="剩餘秒數"><b id="sec">${LIMIT}</b><span><i style="animation-duration:${LIMIT}s"></i></span></div>` : ""}
    <p class="stem${q.word ? " word" : ""}" lang="en">${stemHTML(q.stem)}</p>
    ${optsHTML(q, picked)}
    ${done ? `<div class="after"><h3 role="status" class="${picked === q.ans ? "yes" : ""}">${picked === q.ans ? "答對了" : `${picked < 0 ? "時間到" : "答錯了"}，正解是 ${"ABCD"[q.ans]}`}</h3>
      ${q.note ? `<p>${esc(q.note)}</p>` : ""}
      ${rateHTML(q)}
      ${relHTML(rel)}
      <div class="foot"><button class="btn main" id="next">${i + 1 < list.length ? "下一題" : "看結果"}</button></div></div>` : q.word ? "" : `<div class="foot"><button class="btn main" id="confirm" disabled>先選一個答案</button></div>`}</div>`;
  if (done) { const n = $("#next"); n.focus({ preventScroll: true }); }
  else { window.scrollTo(0, 0); if (q.word) startTimer(); }
}
// 考古題：先選，按「確定答案」才對答案；單字快測限時，選了就直接對答案
function choose(k) {
  if (!run || run.done || run.picked !== null) return;
  const q = run.list[run.i]; if (k >= q.opts.length) return;
  if (q.word) return pick(k);
  run.sel = k;
  document.querySelectorAll("#v-quiz .opt").forEach((o, i) => o.setAttribute("aria-pressed", i === k));
  const c = $("#confirm"); c.disabled = false; c.textContent = `確定答案 ${"ABCD"[k]}`;
}
function pick(k) {
  if (!run || run.done || run.picked !== null) return;
  const q = run.list[run.i]; if (k >= q.opts.length) return;
  run.picked = run.log[run.i] = k;
  report(q, k); // 要在更新錯題之前，才分得出是不是第一次作答
  if (k === q.ans) { run.right++; if (wrong.has(q.id)) redone.add(q.id); } // 答對的錯題留著，標成已答對
  else { run.miss.push(q); if (q.id) { wrong.add(q.id); redone.delete(q.id); } }
  storeWrong(); renderQ();
}
// 做完後列出這回的每一題：考古題點開看選項、解說與相關單字；單字快測點開看單字解釋
function reviewHTML() {
  const { list, log, miss } = run, quick = !!list[0].word;
  return `<div class="revhead"><h3 class="sub">${quick ? "這回的單字" : "這回的題目"}</h3>${miss.length && miss.length < list.length ? `<div class="seg" role="group" aria-label="${quick ? "顯示哪些單字" : "顯示哪些題目"}"><button data-only="" aria-pressed="true">全部</button><button data-only="miss" aria-pressed="false">只看答錯</button><button data-only="right" aria-pressed="false">只看答對</button></div>` : ""}</div>
    <p class="muted">${quick ? "點單字可以看解釋和例句。想留著的單字，請點星星收藏。" : "點題目可以看選項和解說。想留著的題目，請點星星收藏。"}</p>
    <ul class="list" id="review">${list.map((q, i) => { const right = log[i] === q.ans, tag = `<span class="tag ${right ? "done" : "miss"}">${right ? "答對" : "答錯"}</span>`; return `<li class="${right ? "right" : "miss"}">${quick ? rowBody(q.word, tag) : `<div class="row"><button class="open q" data-rev="${i}" aria-expanded="false"><small>${tag}${i + 1}.　${esc(q.src)}</small><span class="cut" lang="en">${stemHTML(q.stem)}</span></button>${starQ(q)}</div>`}</li>`; }).join("")}</ul>`;
}
const revDetail = i => {
  const q = run.list[i];
  return `<div class="rev">${optsHTML(q, run.log[i])}${q.note ? `<p class="note">${esc(q.note)}</p>` : ""}${rateHTML(q)}${relHTML(wordsIn(q))}</div>`;
};
function next() {
  if (++run.i < run.list.length) { run.picked = run.sel = null; return renderQ(); }
  run.done = true;
  $("#v-quiz").innerHTML = `<div class="quiz"><div class="result"><h2>這回的結果</h2><p class="score">${run.right}<small> / ${run.list.length}</small></p>
    <div class="acts">${run.miss.length ? '<button class="btn main" data-redo>重做答錯的題目</button>' : ""}<button class="btn" data-quit>${run.back === "saved" ? "回收藏" : "回練習選單"}</button></div></div>
    ${reviewHTML()}</div>`;
  phrase(".revhead + .muted");
  window.scrollTo(0, 0);
}

/* ---------- 趨勢 ---------- */
// 各年度百分比 [Level 1–4, Level 5–6, 高中範圍外]，取自 Grad Vocab.xlsx「圖表」C2:E9
const LEVEL_MIX = {
  台大: { 115: [37, 40, 23], 114: [30, 30, 40], 113: [26, 34, 40], 112: [25, 15, 60] },
  政大: { 115: [26, 39, 35], 114: [35, 41, 24], 113: [31, 48, 21], 112: [47, 22, 31] }
};
const HOOKS = { mitigate: "112–115 每年都出現，其中 4 次是正解。", unanimous: "台大 A 卷、政大 A 卷都考成正解。", ambiguous: "台大 A 卷、政大 B 卷都考成正解。" };
function renderBars(school) {
  const names = ["Level 1–4", "Level 5、6", "高中範圍外"];
  $("#bars").innerHTML = `<p class="yr cap"><span></span><span></span><span>6000 單內</span></p>` + Object.keys(LEVEL_MIX[school]).sort().reverse().map(y => {
    const p = LEVEL_MIX[school][y];
    return `<div class="yr"><span>${y}</span><span class="stack">${p.map((v, i) => `<span class="${"abc"[i]}" style="flex-grow:${v}" title="${y} ${school} ${names[i]}：${v}%"><span class="sr">${names[i]} </span>${v}%</span>`).join("")}</span><b><span class="sr">6000 單內 </span>${p[0] + p[1]}%</b></div>`;
  }).join("");
  document.querySelectorAll("[data-chart]").forEach(b => b.setAttribute("aria-pressed", b.dataset.chart === school));
}
function renderHooks() {
  $("#hooks").innerHTML = Object.keys(HOOKS).map(k => {
    const w = byWord.get(k), n = examsOf.get(k).length;
    return `<div class="hook"><button data-hook aria-expanded="false"><strong lang="en">${k}</strong><span>點開看意思</span></button>
      <div hidden><p class="zh">${esc(w.zh)}</p><p>${HOOKS[k]}</p><p>出處：${esc(w.src.join("、"))}</p><button class="btn" data-drill="${k}">做相關考古題（${n} 題）</button></div></div>`;
  }).join("");
}
function browse(picks) { // 帶到查單字並勾選難度
  ["#f-school", "#f-year", "#q"].forEach(s => $(s).value = ""); setLv(picks); renderList(); show("words");
  $("#v-words").scrollIntoView();
}

/* ---------- 導覽與事件 ---------- */
function show(tab) {
  undo = null;
  $("#hero").hidden = tab !== "words";
  ["words", "quiz", "saved", "trend", "guide"].forEach(t => {
    $("#v-" + t).hidden = t !== tab;
    t === tab ? $("#tab-" + t).setAttribute("aria-current", "page") : $("#tab-" + t).removeAttribute("aria-current");
  });
  if (tab === "saved") renderSaved();
  if (tab === "quiz" && !run) renderMenu();
  tab === "guide" ? loadDemo() : $("#demo").pause();
  window.scrollTo(0, 0);
}
const AUDIO_V = "9ec091a1"; // 由 stamp.sh 更新
const VIDEO_V = "72115c44";
let clip = null, clipBtn = null; // 全站共用一個播放器，點下一個字就換掉前一個
// 發音優先播 audio 資料夾的音檔；音檔載入失敗時，才改用裝置內建的語音
function say(t, btn) {
  if (!clip) {
    clip = new Audio();
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* 舊版沒有 */ }
    clip.addEventListener("ended", () => clipBtn.classList.remove("on"));
  }
  if (clipBtn) clipBtn.classList.remove("on");
  clipBtn = btn; btn.classList.add("on");
  clip.src = `audio/${encodeURIComponent(t)}.mp3?v=${AUDIO_V}`;
  clip.play().catch(e => {
    if (clipBtn !== btn || e.name === "AbortError") return; // 已經換播別的字
    btn.classList.remove("on"); speak(t, btn);
  });
}
let utter = null; // 保留參照，避免 Chrome 播到一半被回收
// 語音清單是非同步載入，剛開頁面時可能還是空的，最多等 1.5 秒
const voicesReady = () => new Promise(done => {
  const S = speechSynthesis;
  if (S.getVoices().length) return done();
  S.addEventListener("voiceschanged", done, { once: true }); setTimeout(done, 1500);
});
// iPhone、iPad 要在點擊當下播放，不能等；語音交給系統挑，清單裡可能有還沒下載、放不出聲音的
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
async function speak(t, btn) {
  const box = btn.closest("li"), old = $(".novoice", box); if (old) old.remove();
  const fail = () => { if (!$(".novoice", box)) $(".row", box).insertAdjacentHTML("afterend", '<p class="novoice" role="status">這個瀏覽器無法播放發音，請改用 Chrome、Edge 或 Safari 開啟。</p>'); };
  if (!("speechSynthesis" in window)) return fail();
  if (!IOS && !speechSynthesis.getVoices().length) await voicesReady();
  const S = speechSynthesis, en = S.getVoices().filter(v => /^en\b/i.test(v.lang));
  const u = utter = new SpeechSynthesisUtterance(t);
  if (!IOS) u.voice = en.find(v => /US/i.test(v.lang) && v.localService) || en.find(v => /US/i.test(v.lang)) || en[0] || null;
  u.lang = u.voice ? u.voice.lang : "en-US"; u.rate = .9;
  let started = false; // 無法播放的瀏覽器會直接結束，不會觸發 start
  u.onstart = () => { started = true; btn.classList.add("on"); const m = $(".novoice", box); if (m) m.remove(); };
  u.onend = u.onerror = () => { btn.classList.remove("on"); if (!started && utter === u) fail(); };
  setTimeout(() => { if (!started && utter === u) fail(); }, 4000);
  if (IOS) {
    if (S.speaking || S.pending) S.cancel();
    S.resume(); // 切到別的 App 再回來，可能停在暫停狀態
    return S.speak(u);
  }
  // cancel 後立刻 speak，Chrome 可能不出聲，所以稍等一下
  if (S.speaking || S.pending) { S.cancel(); setTimeout(() => S.speak(u), 80); } else S.speak(u);
}
if ("speechSynthesis" in window) speechSynthesis.getVoices(); // 先觸發載入語音清單
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.tab) show(d.tab);
  else if (d.star) {
    saved.has(d.star) ? saved.delete(d.star) : saved.add(d.star);
    store("saved", saved); count();
    document.querySelectorAll(`[data-star="${CSS.escape(d.star)}"]`).forEach(s => { s.setAttribute("aria-pressed", saved.has(d.star)); });
  }
  else if (d.starq) {
    savedQ.has(d.starq) ? savedQ.delete(d.starq) : savedQ.add(d.starq);
    store("savedq", savedQ); count();
    document.querySelectorAll(`[data-starq="${d.starq}"]`).forEach(s => { s.setAttribute("aria-pressed", savedQ.has(d.starq)); });
  }
  else if (d.seg) { savedTab = d.seg; importing = false; incoming = incomingQ = null; notice = ""; renderSaved(); $(`[data-seg="${d.seg}"]`).focus({ preventScroll: true }); }
  else if (d.drop) dropWrong(d.drop);
  else if ("undo" in d) { wrong.add(undo.id); if (undo.ok) redone.add(undo.id); undo = null; storeWrong(); renderSaved(); $("#wrong-view").focus({ preventScroll: true }); }
  else if (d.one) start([qById.get(d.one)]);
  else if (d.rev) {
    const li = b.closest("li"), old = $(".rev", li);
    old ? old.remove() : li.insertAdjacentHTML("beforeend", revDetail(+d.rev));
    b.setAttribute("aria-expanded", !old);
  }
  else if ("only" in d) {
    $("#review").className = "list" + (d.only ? " only-" + d.only : "");
    b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
  }
  else if (d.open) {
    const li = b.closest("li"), old = $(".detail", li);
    old ? old.remove() : li.insertAdjacentHTML("beforeend", detail(byWord.get(d.open)));
    b.setAttribute("aria-expanded", !old);
  }
  else if (d.level) setLevel(b);
  else if (d.import) importStep(d.import);
  else if (d.pdf) download(d.pdf);
  else if ("share" in d) sharePDF(waiting).then(() => { if (!$("#v-saved").hidden) showNotice(); });
  else if (d.letter) $("#L-" + d.letter).scrollIntoView({ block: "start" });
  else if (d.find) {
    ["#f-school", "#f-year"].forEach(s => $(s).value = ""); setLv([]); $("#q").value = d.find; renderList();
    $(`#list [data-open="${CSS.escape(d.find)}"]`).click(); $("#v-words").scrollIntoView({ block: "center" });
  }
  else if (d.say) say(d.say, b);
  else if (d.chart) renderBars(d.chart);
  else if ("hook" in d) {
    const box = b.nextElementSibling; box.hidden = !box.hidden;
    b.setAttribute("aria-expanded", !box.hidden); $("span", b).textContent = box.hidden ? "點開看意思" : "收起";
  }
  else if (d.drill) start(examsOf.get(d.drill));
  else if (d.go) starters[d.go]();
  else if (d.pick) choose(+d.pick);
  else if (b.id === "confirm") pick(run.sel);
  else if (b.id === "next") next();
  else if ("redo" in d) start(shuffle(run.miss));
  else if ("quit" in d) { const back = run && run.back; renderMenu(); back === "saved" ? show("saved") : window.scrollTo(0, 0); }
});
document.addEventListener("keydown", e => {
  if ($("#v-quiz").hidden || !run || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = "1234".includes(e.key) ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
  if (e.key.length === 1 && k >= 0) { choose(k); const c = $("#confirm"); if (c) c.focus({ preventScroll: true }); } // 接著按 Enter 即可確定
});
$("#q").addEventListener("input", renderList);
["#f-school", "#f-year", "#f-lv"].forEach(s => $(s).addEventListener("change", renderList));
// 難度選單：點到外面、按 Esc 或移到下一個欄位就收起
["click", "focusin"].forEach(t => document.addEventListener(t, e => { if (!$("#f-lv").contains(e.target)) $("#f-lv").open = false; }));
$("#f-lv").addEventListener("keydown", e => { if (e.key === "Escape") { $("#f-lv").open = false; $("#f-lv summary").focus(); } });
document.addEventListener("change", e => {
  const { hide, mix } = e.target.dataset, on = e.target.checked;
  if (e.target.id === "pdf-file") { if (e.target.files[0]) receivePdf(e.target.files[0]); }
  else if (e.target.id === "lv-saved") { lvSaved = e.target.value; renderSaved(); $("#lv-saved").focus(); }
  else if (e.target.id === "wrong-view") { wrongView = e.target.value; renderSaved(); $("#wrong-view").focus({ preventScroll: true }); }
  else if (mix) setOrder(mix, on);
  else if (hide) { if (hide === "saved") hideSaved = on; $(`#v-${hide} .list`).classList.toggle("hide", on); }
});

// 中文照詞斷行：只在詞和詞之間、標點之後換行，避免把「字彙」拆成兩行。瀏覽器不支援分詞時維持原本的斷行
function phrase(sel) {
  if (!window.Intl || !Intl.Segmenter) return;
  const seg = new Intl.Segmenter("zh-Hant", { granularity: "word" }), han = /\p{Script=Han}/u, shut = /^[，。、；：！？）」』》%]/, open = /[（「『《]$/;
  document.querySelectorAll(sel).forEach(el => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) if (han.test(walk.currentNode.data)) nodes.push(walk.currentNode);
    if (!nodes.length) return;
    let last = ""; // 前一段文字，跨越粗體、連結也算
    nodes.forEach(node => {
      const text = node.data.replace(/([0-9A-Z]) (?=\p{Script=Han})/gu, "$1\u00a0"), box = document.createDocumentFragment(); // 「15 題」「A 卷」不拆開
      for (const { segment: s } of seg.segment(text)) {
        const single = s.length === 1 && han.test(s) && han.test(last.slice(-1)); // 單獨一個字跟著前面的詞
        if (last && !shut.test(s) && !open.test(last) && !single && !/\s$/.test(last) && s.trim() && (han.test(s) || han.test(last.slice(-1)) || /^[（「『《]/.test(s))) box.append(document.createElement("wbr"));
        box.append(s); last = s;
      }
      node.replaceWith(box);
    });
    el.normalize(); el.classList.add("ph");
  });
}
$("#guide-steps").innerHTML = $("#v-trend .steps").innerHTML; // 說明頁的準備步驟和趨勢頁共用同一份文字

// 操作影片：手機放直式，其他放橫式；第一次打開說明頁才載入封面，按播放才載入影片
function loadDemo() {
  const v = $("#demo"); if (v.src) return;
  const tall = matchMedia("(max-width: 560px)").matches, name = `video/${tall ? "tall" : "wide"}`;
  v.classList.toggle("tall", tall); v.poster = `${name}.jpg?v=${VIDEO_V}`; v.src = `${name}.mp4?v=${VIDEO_V}`;
}
phrase("h1, h2, .lead, .note, .guide p, .guide dd, .guide li, footer p");
loadStats(); count(); renderToday(); renderList(); renderHooks(); renderBars("台大"); if (!readLink()) show("words");
// 同時開兩個分頁時，讀回另一個分頁剛存的收藏與錯題，避免互相蓋掉
function sync() {
  let changed = false;
  for (const [k, box] of [["saved", saved], ["wrong", wrong], ["savedq", savedQ], ["redone", redone], ["level", level], ["answered", answered]]) {
    let raw = null; try { raw = localStorage.getItem("gv-" + k); } catch { /* 無法讀取就沿用目前的 */ }
    if (!raw || raw === JSON.stringify([...box])) continue;
    let list; try { list = JSON.parse(raw); } catch { continue; }
    box.clear(); list.forEach(x => box === level ? level.set(x[0], x[1]) : box.add(x)); changed = true;
  }
  if (!changed) return;
  count();
  document.querySelectorAll("[data-star]").forEach(s => s.setAttribute("aria-pressed", saved.has(s.dataset.star)));
  document.querySelectorAll("[data-starq]").forEach(s => s.setAttribute("aria-pressed", savedQ.has(s.dataset.starq)));
  if (!$("#v-saved").hidden && !importing && !undo) renderSaved();
}
window.addEventListener("storage", sync);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { sync(); visit(); } });

// 拜訪人次：同一個瀏覽器一天只送一次，只送來源網站的名稱，不送任何個人資料；gv-visit 為 off 的裝置不計
let source = (() => { // 從哪裡點進來：網址的 ?from= 優先，其次是 App 內建瀏覽器，再來是來源網站
  const tag = (new URLSearchParams(location.search).get("from") || "").toLowerCase();
  if (/^[a-z0-9_-]{1,20}$/.test(tag)) return tag;
  const ua = navigator.userAgent, app = [[/Barcelona/, "threads"], [/Instagram/, "instagram"], [/FBAN|FBAV/, "facebook"], [/\bLine\//, "line"]].find(x => x[0].test(ua));
  if (app) return app[1];
  let host = ""; try { host = new URL(document.referrer).hostname.replace(/^www\./, ""); } catch { /* 沒有來源 */ }
  if (!host || host === location.hostname) return "unknown";
  const site = host.match(/(?:^|\.)(instagram|facebook|threads|google|youtube|bing|yahoo|notion|dcard|line)\.[a-z.]+$/);
  return site ? site[1] : host.slice(0, 40);
})();
async function visit() {
  if (!STATS_URL || location.hostname !== "leeshuogre.github.io") return;
  const K = "gv-visit", day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  try {
    if (source === "me") { // 老師自己的裝置：用 ?from=me 開一次，之後都不計
      localStorage.setItem(K, "off"); source = "unknown";
      $("main").insertAdjacentHTML("afterbegin", `<p class="import" role="status">${localStorage.getItem(K) === "off" ? "已設定，這個瀏覽器不列入拜訪人次。" : "沒有設定成功，這個瀏覽器不能儲存資料。"}</p>`); return;
    }
    const last = localStorage.getItem(K); if (last === day || last === "off") return;
    localStorage.setItem(K, day); if (localStorage.getItem(K) !== day) return;
    const r = await fetch(STATS_URL, { method: "POST", body: JSON.stringify({ v: 1, s: source }), keepalive: true }).catch(() => null);
    if (r && r.ok) source = "unknown"; // 同一個分頁放到隔天再看，不再算是從那裡點進來
    else localStorage.removeItem(K); // 沒送成功，下次再送
  } catch { /* 瀏覽器不能存資料就不計，避免重複計算 */ }
}
visit();
window.addEventListener("hashchange", readLink);
