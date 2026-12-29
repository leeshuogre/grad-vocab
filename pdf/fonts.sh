#!/bin/sh
# words.js 新增單字後執行：重新抓取字表 PDF 用的字型（只含網站用到的字，Chiron GoRound TC，SIL OFL 授權）
# a：英文、符號與前半中文字；b：其餘中文字（一次要太多字，Google Fonts 會回傳整套字型）；bold：英文、標題
cd "$(dirname "$0")" || exit 1
chars() { perl -CSD -Mutf8 -0777 -e '
  my $part=shift @ARGV; $_=<STDIN>;
  my $fix="台政研所單字：我的字表共個單字，勾選並存檔後可以到網站的「收藏」匯入這份字表更新中文例句整理李碩（Instagram）。轉載請註明作者與來源，禁止商業使用熟悉度低中高、；—’‘“”…";
  my (%c,%f); $f{chr $_}=1 for 32..126; $f{$_}=1 for split //,$fix;
  while(/"(?:w|pos|zh|ex)":"((?:[^"\\]|\\.)*)"/g){$c{$_}=1 for split //,$1}
  my @more=sort grep {!$f{$_} && ord>126} keys %c; my $h=int(@more/2);
  my $s=join "", $part eq "bold" ? sort(keys %f) : $part eq "a" ? (sort(keys %f),@more[0..$h-1]) : @more[$h..$#more];
  utf8::encode($s); $s=~s/([^A-Za-z0-9])/sprintf "%%%02X",ord $1/ge; print $s' "$1" < ../words.js; }
get() {
  u=$(curl -sf -A "Mozilla/4.0" "https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@$2&text=$(chars "$1")" | grep -o 'https://[^)]*' | head -1)
  curl -sfL -o "$1.ttf" "$u" && [ "$(wc -c < "$1.ttf")" -lt 1000000 ] || { echo "$1.ttf 抓取失敗"; exit 1; }
}
get a 400; get b 400; get bold 700; ls -l ./*.ttf
git hash-object ../words.js > words.hash
