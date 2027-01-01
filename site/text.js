// 화면(브라우저)과 scripts/pages.mjs(페이지 만들기)가 같이 쓰는 글. 화면 요소는 건드리지 않는다.

// 받는 사람에 따라 기계 안의 인형, 색, 받는 화면의 말투가 달라진다.
const KINDS = {
  p: { label: '부모님', to: '엄마', theme: '#F5BE41', budgets: [100000, 200000, 300000] },
  f: { label: '친구', to: '친구', theme: '#8CCBB5', budgets: [30000, 50000, 100000] },
};
const MAX_DOLLS = 6;
const TIMES = ['', '한', '두', '세'];

// 화면에 놓는 차례대로. 앞의 여섯이 처음부터 기계에 들어간다.
function giftsOf(kind, gifts) { return gifts.filter((g) => g.kind === kind).sort((a, b) => (a.at ?? a.id) - (b.at ?? b.id)); }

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

// 가장 싼 값(원). AI 답에 가격이 없으면 null. 용돈(any)은 예산만큼 넣으니 어느 예산에나 들어간다
function lowest(p) { return p.any ? 0 : p.said.length ? Math.min(...p.said.map((s) => s.won)) : null; }
// 목록에 한 줄로 쓰는 가격. 답마다 다르면 가장 싼 값에 "~"를 붙인다. "2만~4만 원대"는 "2만 원대~".
function costText(p) {
  if (p.any) return '예산만큼';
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
  const search = p.web ? ['https://search.naver.com/search.naver?query=' + q, '파는 곳 찾기'] : ['https://search.shopping.naver.com/search/all?query=' + q, `네이버쇼핑에서 ${p.any ? '봉투 보기' : '가격 비교'}`];
  const shops = p.shop ? [[p.shop.url, `${p.shop.name}에서 보기`], search] : [search];
  return `<h2>${esc(p.item)}</h2>
${p.said.length ? `<ul class="said" aria-label="AI가 말한 가격">${p.said.map((s) => `<li>${question(s.slug, `${s.by}, ${weekName(s.week)}`)}<b>${esc(s.price)}</b></li>`).join('')}</ul>` : `<p>${p.any ? '금액은 정한 예산만큼 넣으면 돼요.' : 'AI 답에 가격이 없어요.'}</p>`}
${p.why ? `<p class="why">“${esc(p.why.text)}” ${question(p.why.slug, `${p.why.by}, ${weekName(p.why.week)}`)}</p>` : ''}
<p class="small">${hitText(g)}${p.said.length ? ' 가격은 AI 답에 적힌 값이라 지금과 다를 수 있어요.' : ''}</p>
${shops.map(([url, text], i) => linkTo(url, text, i ? 'quiet' : 'go')).join('\n')}`;
}

/* ---------- 세 판의 결과 ---------- */

// 무엇을 노렸나. 앞 판일수록 무겁게 치고, 놓친 뒤 다시 찾아가면 더 준다. who 는 받는 사람.
function verdict(rounds, gifts, who) {
  const tally = new Map();
  rounds.forEach((r, i) => {
    const e = tally.get(r.aim) || { id: r.aim, n: 0, score: 0 };
    const before = rounds.slice(0, i).filter((p) => p.aim === r.aim);
    e.n += 1;
    e.score += rounds.length - i + (before.length && before.every((p) => !p.won) ? 2 : 0);
    tally.set(r.aim, e);
  });
  const rank = [...tally.values()].sort((a, b) => b.score - a.score || b.n - a.n);
  // 첫 판에 뽑은 인형은 기계에서 빠진다. 그 뒤에 여러 번 노린 인형은 두 번째로 갖고 싶은 것이다.
  const [first] = rounds;
  if (first.won) rank.sort((a, b) => (b.id === first.aim) - (a.id === first.aim));

  const [top, ...rest] = rank;
  const thing = (e) => gifts[e.id].thing;
  if (first.won && top.n === 1) {
    return { rank, sure: true, head: [josa(who, '이'), '제일 먼저 노린 건', josa(thing(top), '이에요')],
      why: '첫 판에 바로 뽑았어요. ' + (rest.length === 1 ? `그다음엔 ${josa(thing(rest[0]), '을')} 두 번 노렸어요.` : `그다음은 ${rest.map(thing).join(', ')} 순서로 노렸어요.`) };
  }
  if (top.n > 1) {
    const missed = rounds.filter((r) => r.aim === top.id).slice(0, -1).filter((r) => !r.won).length; // 놓친 뒤에 또 찾아간 것만
    return { rank, sure: true, head: [josa(who, '은'), josa(thing(top), '을'), `${TIMES[top.n]} 번 노렸어요`],
      why: missed ? `${TIMES[missed]} 번 놓치고 인형 자리를 섞었는데도 다시 찾아갔어요.` : '뽑고 나서도 다시 찾아갔어요.' };
  }
  return { rank, sure: false, head: [josa(who, '이'), '아직 하나로', '못 정했어요'],
    why: '세 판 모두 다른 인형을 노렸어요. 이 셋만 넣어 한 번 더 보내 보세요.' };
}

/* ---------- 맞히기: AI 와 보낸 사람이 하나씩 찍고, 받는 사람이 노린 것과 견준다 ---------- */

// AI 가 찍은 인형. 부모님 방은 "부모님 선물로 인기 있는 브랜드 추천해 줘"에 가장 많이 나온 것(says, scripts/parents.mjs),
// 친구 방은 그렇게 통째로 물은 질문이 없어서 저마다의 질문에서 가장 여러 번 나온 것이다.
function aiPick(kind, ids, gifts, says) {
  const count = (id) => (kind === 'p' ? says.dolls[id] : gifts[id].hit);
  return ids.reduce((best, id) => (count(id) > count(best) ? id : best));
}
function aiWhy(g, says) {
  return g.kind === 'p' ? `AI에게 “${question(says.slug, says.ask)}”라고 ${says.weeks}주 동안 ${says.of}번 물었더니 ${josa(g.thing, '이')} ${says.dolls[g.id]}번 나왔어요.`
    : `${josa(g.thing, '은')} AI 답에 가장 여러 번 나온 인형이에요. ${hitText(g)}`;
}

// 찍은 사람마다 한 칸, 맨 끝은 받는 사람. cells: [[이름, 인형], …]
function versusHtml(cells, gifts) {
  const aim = cells.at(-1)[1];
  return `<ul class="versus">${cells.map(([name, id], i) => `<li${id === aim && i < cells.length - 1 ? ' class="hit"' : ''}><b>${esc(name)}</b>${dollHtml(gifts[id])}<span>${esc(gifts[id].thing)}</span></li>`).join('')}</ul>`;
}
function versusText(cells) {
  const aim = cells.at(-1)[1], all = cells.slice(0, -1), right = all.filter(([, id]) => id === aim).map(([name]) => name);
  const end = right.length ? '맞혔어요.' : '못 맞혔어요.';
  if (right.length && right.length < all.length) return `${right.join(', ')}만 ${end}`;
  if (all.length > 2) return `${right.length ? '모두' : '아무도'} ${end}`;
  return all.length === 2 ? `${all.map(([name]) => name + '도').join(' ')} ${end}` : `${all[0][0]}${right.length ? '가' : '는'} ${end}`;
}

// 인형 하나를 찍는 단추들. 만들기 화면과 맞혀 보는 화면이 같이 쓴다.
function dollsHtml(ids, gifts) {
  return `<div class="dolls">${ids.map((id) => `<button type="button" value="${id}" aria-pressed="false">${dollHtml(gifts[id])}<span>${esc(gifts[id].thing)}</span></button>`).join('')}</div>`;
}
function betHtml(who, kind, ids, gifts, says) {
  return `<p id="bet"><b>${esc(josa(who, '이'))} 뭘 노릴까요?</b> AI는 ${josa(gifts[aiPick(kind, ids, gifts, says)].thing, '을')} 찍었어요. 나도 하나 찍어 두면 누가 맞혔는지 나와요.</p>
    ${dollsHtml(ids, gifts)}`;
}

/* ---------- 만들기 화면의 고르는 칸. 처음 받는 HTML 에 들어 있고, 움직임은 make.js 가 단다 ---------- */

// later: 처음에는 보이지 않는 그림이라 나중에 받는다
function dollHtml(g, later) { return `<img${later ? ' loading="lazy"' : ''} class="doll" src="/art/${g.art}.webp" alt="" width="48" height="48" draggable="false">`; }

function kindsHtml(kind) {
  return `<div class="seg" role="group" aria-label="누구에게 보내나요">${Object.entries(KINDS).map(([k, { label }]) => `<button type="button" value="${k}" aria-pressed="${k === kind}">${label}</button>`).join('')}</div>`;
}

function makerHtml(kind, gifts, prices, says) {
  const mine = giftsOf(kind, gifts), { to, budgets } = KINDS[kind];
  return `<form>
  <div class="seg budget" role="group" aria-label="선물 예산">${budgets.map((won) => `<button type="button" value="${won}" aria-pressed="false">${won / 10000}만 원까지</button>`).join('')}<button type="button" value="Infinity" aria-pressed="true">상관없음</button></div>
  <div class="bet" role="group" aria-labelledby="bet">
    ${betHtml(to, kind, mine.slice(0, MAX_DOLLS).map((g) => g.id), gifts, says)}
  </div>
  <details class="pick">
    <summary>인형 바꾸기</summary>
    <ul class="panel list">
${mine.map((g, i) => `      <li data-id="${g.id}"><button type="button" class="check" aria-pressed="${i < MAX_DOLLS}" aria-label="${esc(g.thing)} 넣기"></button>${dollHtml(g, true)}<div><b>${esc(g.thing)}</b><span class="right">${costText(prices[g.id])}</span><button type="button" class="item">${esc(prices[g.id].item)}</button>${hits(g)}<span class="alert"></span></div></li>`).join('\n')}
    </ul>
    <p class="small">AI 여섯 곳이 가장 많이 말한 이름과, AI가 말한 가격이에요(${weekName(mine[0].week)}). “24번 중 19번”은 24번 물어 19번 나왔다는 뜻이고, 누르면 GenRank 질문이 열려요. 품질이나 판매 순위가 아니에요.${kind === 'p' ? ' 용돈은 부모님이 받고 싶은 1위라서 넣었어요.' : ''} 받는 사람에게는 가격이 보이지 않아요.</p>
  </details>
  <p class="small" id="short" role="status"></p>
  <label>받는 사람<input name="to" value="${to}" maxlength="8" autocomplete="off"></label>
  <label>보내는 사람<input name="from" maxlength="8" autocomplete="off" placeholder="안 적어도 돼요"></label>
  <button class="go">뽑기방 보내기</button>
</form>
<div class="out"></div>`;
}

function dateHtml() { return '<label>선물할 날<input type="date"></label><div class="out"></div>'; }
