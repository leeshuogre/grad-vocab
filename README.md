# 台政研所單字（試用版）

用來測試使用體驗的最小版本。純靜態網頁，直接打開 `index.html` 就能用。

- **查單字**：112–115 學年度 432 個單字，可搜尋英文、中文、衍生字，並依學校、年度與難度篩選
- **練習**：264 題 112–115 學年度單字考古題（可選單份試卷），以及看英文選中文的單字快測（每題限時 5 秒）
- **收藏**：收藏單字、錯題重做（存在使用者的瀏覽器，不會跨裝置同步）
- **說明**：備考順序、標籤意義與操作方式，改寫自 Notion 字表說明

## 檔案

| 檔案 | 內容 |
|---|---|
| `words.js` | 單字資料，由 Notion 字表匯出（2026-12-28）；考過 2 年以上會標高頻 |
| `questions.js` | 考古題，由掃描考卷轉錄 |
| `app.js`、`style.css`、`index.html`、`avatar.png`、`author.jpg` | 介面、標誌與整理者照片 |

## 待辦

- 考古題答案與解題線索為擬答，原卷未附答案，需審定
- 出處（`src`，如「115 台大 A」）由試題選項與「115 台政字彙整理」比對而來，Notion 沒有這個欄位。沒有標年度的字顯示「字表未標出處」
- inhibit 已刪除：110–115 台大、政大考卷都找不到，疑為 114 台大 A 第 2 題 interpret 之誤。Notion 若還沒刪，重新匯出時要再刪
- 只收單字題與可獨立作答的同義詞題；文法、克漏字、閱讀未收錄
- 下列 14 個字的年度是依試題選項補標，Notion 尚未標記，重新匯出 `words.js` 時要再補：114 年 precedent、robust、transparent、superficial、explicit、obscure、reckless、indifferent；113 年 advocate、perish、facilitate、conceive、relish；112 年 concession。另依試題補上：deliberate 114 年、contradict 政大、hedge 115 台大
