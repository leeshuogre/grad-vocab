# 台政研所單字（試用版）

用來測試使用體驗的最小版本。純靜態網頁，直接打開 `index.html` 就能用。

- **查單字**：112–115 學年度 452 個單字，可搜尋英文、中文、衍生字，並依學校、年度與難度篩選（難度可複選）
- **練習**：320 題 112–115 學年度考古題，含字彙題與部分克漏字、閱讀題（可選單份試卷），以及看英文選中文的單字快測（每題限時 5 秒）
- **收藏**：收藏單字、錯題重做（存在使用者的瀏覽器，不會跨裝置同步）
- **115 趨勢**：112–115 難度分布、115 觀察與準備順序。圖表比例取自 Grad Vocab.xlsx「圖表」分頁（資料在 `app.js` 的 `LEVEL_MIX`），A、B 卷比例用同一套算法從「115 台政字彙整理」分卷計算
- **說明**：準備順序（與趨勢頁共用文字）、標籤意義與操作方式，改寫自 Notion 字表說明

## 檔案

| 檔案 | 內容 |
|---|---|
| `words.js` | 單字資料，由 Notion 字表匯出（2026-12-28，最近同步 2026-12-30）；考過 2 年以上會標高頻 |
| `questions.js` | 考古題，由掃描考卷轉錄 |
| `app.js`、`style.css`、`index.html`、`avatar.png`、`icon.png`、`author.jpg` | 介面、標誌、分頁圖示與整理者照片 |

## 待辦

- 考古題原卷未附答案，本站答案與解題線索僅供參考
- 出處（`src`，如「115 台大 A」）由試題選項與「115 台政字彙整理」比對而來，Notion 沒有這個欄位。沒有標年度的字在年度選單歸為「預測單字」，解說裡不顯示出處
- 預測單字不能有相關試題（含克漏字選項與衍生字）。analogy（114 台大 B）、contention（114 台大 B）、viable（112 台大 B）因此改標年度，approbation 補上 115 台大 B 的 approved，simplistic、negligible、prescriptive、celebrate 也依考過的衍生字補上出處，Notion 同步
- inhibit 已刪除：110–115 台大、政大考卷都找不到，疑為 114 台大 A 第 2 題 interpret 之誤，Notion 也已刪除
- 收錄單字題、可獨立作答的同義詞題，以及部分與單字相關的克漏字、閱讀題；文法題未收錄
- 2026-12-30 已把依試題補標的 17 個字寫回 Notion，兩邊內容一致；同日新增 veritable（112 台大 B 第 18 題選項），共 433 個字。之後依 Notion 再增 19 字、修改 7 字，現為 452 個字。重新匯出 `words.js` 時只需再補 `src`（試卷出處）
- 例句的搭配用法照 Notion 的標記（目標字粗斜體、搭配字粗體，整段底線），在 `words.js` 的 `ex` 用 `_` 包住，例如 `_hedge her bets_`，共 60 個字
- 收藏的考古題題號存在瀏覽器的 `gv-savedq`，錯題在 `gv-wrong`（重做答對的另記在 `gv-redone`，由學生自己移除）；題目卷 PDF 把題號寫在 PDF 的關鍵字欄，匯入時靠它還原清單
- 收藏的單字可標熟悉度（低、中、高，存在瀏覽器的 `gv-level`），篩選後練習與 PDF 只用篩選出來的單字
- 收藏分頁可下載字表 PDF（`pdf/sheet.js` 在瀏覽器裡產生，按下載時才載入 `pdf/` 的檔案）與匯入字表；匯入時從 PDF 的核取方塊讀回單字與熟悉度
- `pdf/` 的字型只含網站用到的字（Chiron GoRound TC，SIL OFL）；`words.js` 或 `questions.js` 有改時，`stamp.sh` 會自動執行 `pdf/fonts.sh` 重新抓取。pdf-lib 與 fontkit 為 MIT 授權

## 拜訪人次

- 同一個瀏覽器一天（台灣時間）算 1 次，存在同一個 Worker 與 D1 的 `visits` 資料表，只存每天各來源的次數；網站與 Worker 都不公開數字
- 在 D1 後台查詢：`SELECT day, src, n FROM visits ORDER BY day DESC, n DESC`
- 來源抓不到時記為 `unknown`；貼連結時在網址後面加 `?from=ig` 這類標記（英數字，20 字以內）就會以該標記計算
- 瀏覽器的 `gv-visit` 設為 `off` 的裝置不計入，用 `?from=me` 開一次就會設定

## 答錯率統計

- `stats/worker.js` 是 Cloudflare Worker（grad-vocab-stats），`stats/schema.sql` 是 D1 資料表；兩者在 Cloudflare 後台手動更新，改這裡的檔案不會自動部署
- 只存每題四個選項的累計人次，不存個人資料；Worker 的 Logs 已關閉
- 每個瀏覽器每題只送第一次作答，同一瀏覽器重做不重複計算
- `app.js` 的 `SHOW_RATE` 為 `true` 時，滿 20 人次的題目會顯示答錯率
- 答錯率依 `questions.js` 的答案即時計算，更正答案後會自動重算；若更動題號或選項順序，要同時處理舊資料

## 更新網站

改完 `style.css`、`words.js`、`questions.js` 或 `app.js`，commit 前先執行 `sh stamp.sh`，更新 `index.html` 裡的版本號，避免瀏覽器混用新舊檔案。

## 單字音檔

`video/` 是說明頁的操作影片：`wide` 橫式（電腦、平板）、`tall` 直式（手機），各有一張同名封面圖。

`audio/` 裡每個單字一個 mp3，用 [Piper](https://github.com/rhasspy/piper)（MIT）和公眾領域的語音 `en_US-kristin-medium` 合成；spur 用的是同為公眾領域的 `en_US-ljspeech-high`。新增單字後要補同名音檔，執行 `stamp.sh` 時會列出缺的字；缺音檔的字會改用裝置內建語音。
