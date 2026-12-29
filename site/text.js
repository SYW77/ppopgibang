// 화면(브라우저)과 scripts/pages.mjs(페이지 만들기)가 같이 쓰는 글. 화면 요소는 건드리지 않는다.
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }

function batchim(word) {
  if (/[a-z]\d$/i.test(word)) return /[179]$/.test(word); // V3 는 브이쓰리, XM6 는 엑스엠식스
  if (/[013678lmn]$/i.test(word)) return true; // 영 일 삼 육 칠 팔, Tom
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
}
function josa(word, kind) {
  const pair = { '아': ['아', '야'], '이': ['이', '가'], '은': ['은', '는'], '을': ['을', '를'], '이에요': ['이에요', '예요'] }[kind];
  return word + pair[batchim(word) ? 0 : 1];
}

function weekName(iso) { const [, m, d] = iso.split('-').map(Number); return `${m}월 ${d}일 주`; }
function linkTo(url, text, cls) { return `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`; }
function question(slug, text) { return linkTo('https://www.genrank.com/ko-kr/q/' + slug, text); }

// 가장 싼 값(원). AI 답에 가격이 없으면 null
function lowest(p) { return p.said.length ? Math.min(...p.said.map((s) => s.won)) : null; }
// 목록에 한 줄로 쓰는 가격. 답마다 다르면 가장 싼 값에 "~"를 붙인다. "2만~4만 원대"는 "2만 원대~".
function costText(p) {
  if (!p.said.length) return '가격 모름';
  const low = p.said.find((s) => s.won === lowest(p)).price;
  return p.said.every((s) => s.won === lowest(p)) ? low : `${low.replace(/^\d+구 /, '').replace(/~\d+만/, '')}~`;
}

// 몇 번 물어 몇 번 나왔나
function hitText(g) { return `“${question(g.slug, g.ask)}”라고 4주 동안 ${g.of}번 물었더니 ${esc(josa(g.short, '이'))} ${g.hit}번 나왔어요(${weekName(g.week)}까지).`; }

// 상품 하나. AI 답에 적힌 것만 쓴다. 상품 창, 결과 화면, 선물 페이지가 같이 쓴다.
function productHtml(g, p) {
  const q = encodeURIComponent(p.item);
  // 네이버쇼핑에는 와인이 나오지 않아서 와인은 일반 검색으로 보낸다
  const search = p.web ? ['https://search.naver.com/search.naver?query=' + q, '파는 곳 찾기'] : ['https://search.shopping.naver.com/search/all?query=' + q, '네이버쇼핑에서 가격 비교'];
  const shops = p.shop ? [[p.shop.url, `${p.shop.name}에서 보기`], search] : [search];
  return `<h2>${esc(p.item)}</h2>
${p.said.length ? `<ul class="said" aria-label="AI가 말한 가격">${p.said.map((s) => `<li>${question(s.slug, `${s.by}, ${weekName(s.week)}`)}<b>${esc(s.price)}</b></li>`).join('')}</ul>` : '<p>AI 답에 가격이 없어요.</p>'}
${p.why ? `<p class="why">“${esc(p.why.text)}” ${question(p.why.slug, `${p.why.by}, ${weekName(p.why.week)}`)}</p>` : ''}
<p class="small">${hitText(g)}${p.said.length ? ' 가격은 AI 답에 적힌 값이라 지금과 다를 수 있어요.' : ''}</p>
${shops.map(([url, text], i) => linkTo(url, text, i ? 'quiet' : 'go')).join('\n')}`;
}
