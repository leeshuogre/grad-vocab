#!/bin/sh
# 每次改版、commit 前執行：依檔案內容更新版本號，避免瀏覽器混用新舊檔案；單字或題目有改就重做 PDF 字型
cd "$(dirname "$0")" || exit 1
[ "$(cat pdf/words.hash)" = "$(cat words.js questions.js | git hash-object --stdin)" ] || sh pdf/fonts.sh || exit 1
p=$(cat pdf/*.js pdf/*.ttf pdf/*.png | git hash-object --stdin | cut -c1-8)
sed -i -E "s#^const PDF_V = \"[0-9a-f]+\"#const PDF_V = \"$p\"#" app.js
a=$(cat audio/*.mp3 | git hash-object --stdin | cut -c1-8)
sed -i -E "s#^const AUDIO_V = \"[0-9a-f]+\"#const AUDIO_V = \"$a\"#" app.js
m=$(cat video/* | git hash-object --stdin | cut -c1-8)
sed -i -E "s#^const VIDEO_V = \"[0-9a-f]+\"#const VIDEO_V = \"$m\"#" app.js
# 新增單字後要補音檔，否則那個字會改用裝置內建語音
grep -oE '"w":"[^"]+"' words.js | cut -d'"' -f4 | while read -r w; do [ -f "audio/$w.mp3" ] || echo "缺音檔：$w"; done
for f in style.css words.js questions.js app.js; do
  v=$(git hash-object "$f" | cut -c1-8)
  sed -i -E "s#(href|src)=\"$f(\?v=[0-9a-f]+)?\"#\1=\"$f?v=$v\"#" index.html
done
