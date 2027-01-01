// 화면(브라우저)과 scripts/pages.mjs(페이지 만들기)가 같이 쓰는 글. 화면 요소는 건드리지 않는다.

// 받는 사람에 따라 기계 안의 인형, 색, 받는 화면의 말투가 달라진다.
const KINDS = {
  p: { label: '부모님', to: '엄마', theme: '#F5BE41', budgets: [100000, 200000, 300000] },
  f: { label: '친구', to: '친구', theme: '#8CCBB5', budgets: [30000, 50000, 100000] },
};
const MAX_DOLLS = 6;

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }

function batchim(word) {
  if (/[a-z]\d$/i.test(word)) return /[179]$/.test(word); // V3 는 브이쓰리, XM6 는 엑스엠식스
  if (/[013678lmn]$/i.test(word)) return true; // 영 일 삼 육 칠 팔, Tom
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
}
function josa(word, kind) {
  const pair = { '아': ['아', '야'], '이': ['이', '가'], '은': ['은', '는'], '을': ['을', '를'], '과': ['과', '와'], '이에요': ['이에요', '예요'] }[kind];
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

// 몇 번 물어 몇 번 나왔나. 누르면 그 숫자가 나온 GenRank 질문이 열린다.
function hits(g) { return question(g.slug, `${g.of}번 중 ${g.hit}번`); }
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

/* ---------- 만들기 화면의 고르는 칸. 처음 받는 HTML 에 들어 있고, 움직임은 make.js 가 단다 ---------- */

function dollHtml(g) { return `<img class="doll" src="/art/${g.art}.webp" alt="" width="48" height="48" draggable="false">`; }

function kindsHtml(kind) {
  return `<div class="seg" role="group" aria-label="누구에게 보내나요">${Object.entries(KINDS).map(([k, { label }]) => `<button type="button" value="${k}" aria-pressed="${k === kind}">${label}</button>`).join('')}</div>`;
}

function makerHtml(kind, gifts, prices) {
  const mine = gifts.filter((g) => g.kind === kind), { to, budgets } = KINDS[kind];
  return `<form>
  <div class="seg budget" role="group" aria-label="선물 예산">${budgets.map((won) => `<button type="button" value="${won}" aria-pressed="false">${won / 10000}만 원까지</button>`).join('')}<button type="button" value="Infinity" aria-pressed="true">상관없음</button></div>
  <details class="pick">
    <summary><span class="picked">${mine.slice(0, MAX_DOLLS).map(dollHtml).join('')}</span>인형 바꾸기</summary>
    <ul class="panel list">
${mine.map((g, i) => `      <li data-id="${g.id}"><button type="button" class="check" aria-pressed="${i < MAX_DOLLS}" aria-label="${esc(g.thing)} 넣기"></button>${dollHtml(g)}<div><b>${esc(g.thing)}</b><span class="right">${costText(prices[g.id])}</span><button type="button" class="item">${esc(prices[g.id].item)}</button>${hits(g)}<span class="alert"></span></div></li>`).join('\n')}
    </ul>
    <p class="small">AI 여섯 곳이 가장 많이 말한 이름과, AI가 말한 가격이에요(${weekName(mine[0].week)}). “24번 중 19번”은 24번 물어 19번 나왔다는 뜻이고, 누르면 GenRank 질문이 열려요. 품질이나 판매 순위가 아니에요. 받는 사람에게는 가격이 보이지 않아요.</p>
  </details>
  <p class="small" id="short" role="status"></p>
  <label>받는 사람<input name="to" value="${to}" maxlength="8" autocomplete="off"></label>
  <label>보내는 사람<input name="from" maxlength="8" autocomplete="off" placeholder="안 적어도 돼요"></label>
  <button class="go">뽑기방 보내기</button>
</form>
<div class="out"></div>`;
}

function dateHtml() { return '<label>선물할 날<input type="date"></label><div class="out"></div>'; }
