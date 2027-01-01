// data/ 의 자료로 site/ 의 페이지와 data.js, sitemap.xml 을 만든다. 본문이 처음 받는 HTML 에 들어 있어 검색에도 보인다.
//   node scripts/pages.mjs
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { ROOT, readData } from './genrank.mjs';
import { SURVEY } from './parents.mjs';
import { nameOf } from './prices.mjs';

// 공개 주소. 받는 사람도 보는 주소라 "선물"이나 gift 를 넣지 않는다.
const HOME = process.env.SITE_URL || 'https://ppopgibang.pages.dev';
const SITE = join(ROOT, 'site');
const NAME = '선물 뽑기방';
const STALE_DAYS = 11; // 새 주는 이레마다 나온다. 나흘 넘게 늦으면 화면에서 알린다

const text = vm.createContext({});
for (const f of ['text.js', 'tape.js']) vm.runInContext(readFileSync(join(SITE, f), 'utf8'), text);
const { esc, josa, question, linkTo, weekName, hits, productHtml, lowest, costText, giftsOf, kindsHtml, makerHtml, dateHtml, verdict, aiPick, aiWhy, versusHtml, versusText } = text;
const [KINDS, pauseText] = vm.runInContext('[KINDS, pauseText]', text); // const 는 text 에 붙지 않는다

// 파일 내용이 바뀌면 주소도 바뀌어, 브라우저가 옛 파일과 새 파일을 섞어 쓰지 않는다.
const asset = (file) => `/${file}?v=${createHash('sha1').update(readFileSync(join(SITE, file))).digest('hex').slice(0, 8)}`;
const long = (iso) => `${iso.slice(0, 4)}년 ${weekName(iso)}`;
const doll = (g) => `<img class="doll" src="/art/${g.art}.webp" alt="" width="48" height="48" loading="lazy">`;

/* ---------- 모든 페이지가 같이 쓰는 틀 ---------- */

const GUARD = `<script>
// 파일이 안 열리거나 느리면 화면에 알린다. ready() 는 common.js 에 있다.
function trouble(text) {
  var box = document.getElementById('trouble');
  if (!box) return addEventListener('DOMContentLoaded', function () { trouble(text); });
  box.firstElementChild.textContent = text;
  box.hidden = false;
}
addEventListener('error', function (e) {
  var from = e.target === window ? '' : e.target.src || e.target.href || 'x';
  if (from ? /^(SCRIPT|LINK)$/.test(e.target.tagName) && from.indexOf(location.origin) === 0 : !window.isReady) { window.isBroken = true; trouble('화면을 다 불러오지 못했어요.'); }
}, true);
setTimeout(function () { if (!window.isReady && !window.isBroken) trouble('연결이 느려요. 조금만 기다려 주세요.'); }, 4000);
</script>`;

const BOOTH = `<section class="booth" aria-label="인형뽑기 기계">
    <noscript><p id="noscript">기계는 자바스크립트를 켜야 움직여요.</p></noscript>
    <svg class="knot" viewBox="0 0 200 64" aria-hidden="true">
      <g>
        <path d="M100 46C78 8 36-2 22 12 10 26 44 46 100 50Z"/>
        <path d="M100 46C122 8 164-2 178 12 190 26 156 46 100 50Z"/>
        <path d="M88 42C70 46 48 54 34 64L78 64Z"/>
        <path d="M112 42C130 46 152 54 166 64L122 64Z"/>
        <path class="tie" d="M84 36C90 28 110 28 116 36 122 46 116 58 100 58 84 58 78 46 84 36Z"/>
      </g>
      <path class="crease" d="M36 16C54 18 74 28 86 38M164 16C146 18 126 28 114 38"/>
    </svg>
    <div class="cabinet">
      <div id="sign" aria-live="polite">인형을 넣고 있어요</div>
      <canvas id="pit" width="800" height="784" role="img" aria-label="인형이 든 뽑기 기계"></canvas>
      <div class="keys">
        <button type="button" id="left" aria-label="왼쪽으로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 4 6 12l10 8z"/></svg></button>
        <button type="button" id="drop">내리기</button>
        <button type="button" id="right" aria-label="오른쪽으로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4l10 8-10 8z"/></svg></button>
      </div>
      <div class="deck">
        <div id="coins" role="status"></div>
        <button type="button" id="music" aria-label="음악" title="음악"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5V6l10-2v11.5"/><ellipse class="fill" cx="6.5" cy="17.5" rx="2.8" ry="2.3"/><ellipse class="fill" cx="16.5" cy="15.5" rx="2.8" ry="2.3"/><path class="off" d="M3.5 3.5l17 17"/></svg></button>
        <button type="button" id="fx" aria-label="효과음" title="효과음"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M3.5 9.5v5H7l5 4v-13l-5 4z"/><path class="on" d="M15.5 9.5c1.3 1.5 1.3 3.5 0 5M18.3 7c2.7 2.9 2.7 7.1 0 10"/><path class="off" d="M15.5 9.5l5 5M20.5 9.5l-5 5"/></svg></button>
      </div>
    </div>
  </section>`;

const DIALOG = `<dialog id="dialog" aria-label="상품 정보">
  <form method="dialog"><button class="shut" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></form>
  <div class="product" id="detail"></div>
</dialog>`;

// 새 주 자료가 늦으면 맨 위에 띠를 하나 붙인다
const staleScript = (week) => `<script>
if (Date.now() - Date.parse('${week}') > ${STALE_DAYS} * 864e5) {
  var late = document.createElement('p');
  late.className = 'bar small';
  late.textContent = 'GenRank에서 새 주 자료를 아직 받지 못했어요. 지금 보이는 가격과 횟수는 ${weekName(week)} 것이에요.';
  document.body.prepend(late);
}
</script>
`;

// 받는 차례: 기계와 인형이 먼저, 글씨체는 나중. 느린 연결에서는 기본 글씨로 먼저 보여 주고 글씨체가 오면 바꾼다.
const TEXT_FONT = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;700&display=swap';
const ROOM = '<link rel="preload" href="/art/room.webp" as="image">\n';

const h1 = (...parts) => `<h1>${parts.map((p) => `<span>${p}</span>`).join(' ')}</h1>`;

function page({ path, title, desc, image, alt, view = 'doc', kind = 'p', body, after = '', source = true, privacy = '', js = [] }, week) {
  const url = HOME + path;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="${kind === 'f' ? '#8CCBB5' : '#F5BE41'}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${HOME}${asset(`og/${image}.jpg`)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt || title)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon.png">
${js.length ? GUARD + '\n' : ''}${js.includes('booth.js') ? ROOM : ''}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" href="https://cdn.jsdelivr.net/gh/projectnoonnu/2410-1@1.0/GumiRomanceTTF.woff2" as="font" type="font/woff2" fetchpriority="low" crossorigin>
<link rel="stylesheet" href="${TEXT_FONT}" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="${TEXT_FONT}"></noscript>
<link rel="stylesheet" href="${asset('font.css')}">
<link rel="stylesheet" href="${asset('style.css')}">
</head>
<body data-view="${view}" data-kind="${kind}">
<main>
  ${body}
</main>
<footer>
  ${[source && `출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> · ${long(week)} 측정`, privacy].filter(Boolean).join('<br>\n  ')}
</footer>
${after}${js.length ? '<div class="bar" id="trouble" role="alert" hidden><span></span> <a href="">다시 불러오기</a></div>\n' : ''}${source ? staleScript(week) : ''}${js.map((f) => `<script src="${asset(f)}"></script>`).join('\n')}
</body>
</html>
`;
}

/* ---------- AI 가 되물은 자리 ---------- */

function askNumbers(asks) {
  const at = asks.weeks.flatMap((w) => w.at);
  const bars = Array(10).fill(0);
  for (const x of at) bars[Math.min(9, Math.floor(x / 10))] += 1;
  // AI 마다 4주 동안 되물은 수. 많이 물은 차례로 적는다.
  const sum = {};
  for (const [name, [asked, all]] of asks.weeks.flatMap((w) => Object.entries(w.by))) { const s = (sum[name] ??= { name, asked: 0, of: 0 }); s.asked += asked; s.of += all; }
  const models = Object.values(sum).sort((a, b) => b.asked - a.asked), never = models.filter((m) => !m.asked);
  return { models, never: never.length && { names: never.map((m) => m.name).reduce((a, b) => `${text.josa(a, '과')} ${b}`), of: never.reduce((n, m) => n + m.of, 0) }, bars, asked: at.length, late: at.filter((x) => x > 50).length, first: at.filter((x) => x <= 50).length, of: asks.weeks.reduce((n, w) => n + w.of, 0), from: asks.weeks[0].week, to: asks.weeks.at(-1).week, weeks: asks.weeks.length };
}
const HEADLINE = 'AI는 선물부터 고르고, 누구 줄 건지는 나중에 물어요';
const askFirst = (n) => [`AI 답 ${n.of}개 중`, '누구 줄 건지 먼저 물은 답은', n.first ? `${n.first}개뿐이에요` : '하나도 없어요'];
const askRest = (n) => `${n.late}개는 추천부터 하고 나서 물었고, ${n.of - n.asked}개는 받는 사람에 대해 묻지 않았어요.`;
const askNever = (n) => (n.never ? ` ${text.josa(n.never.names, '은')} ${n.never.of}번 답하면서 한 번도 묻지 않았어요.` : '');
const askText = (n) => `선물을 물은 ${askFirst(n).join(' ')}. ${askRest(n)}`;
const askChart = (n) => {
  const max = Math.max(...n.bars);
  return `<figure class="when" role="img" aria-label="되물은 말이 나온 자리. 답을 처음부터 끝까지 열 칸으로 나누면 ${n.bars.map((v, i) => v && `${i + 1}번째 칸 ${v}번`).filter(Boolean).join(', ')}">
      <figcaption>되물은 말이 나온 자리</figcaption>
      <div class="bars">${n.bars.map((v) => `<i style="--h: ${(v / max).toFixed(3)}">${v ? `<b>${v}</b>` : ''}</i>`).join('')}</div>
      <div class="ends"><span>답의 처음</span><span>답의 끝</span></div>
    </figure>`;
};

/* ---------- 페이지들 ---------- */

const shelf = (gifts, cls = '') => `<ul class="shelf${cls}">${gifts.map((g) => `<li><a href="/gift/${g.path}/">${doll(g)}${esc(g.thing)}</a>${hits(g)}</li>`).join('')}</ul>`;

// 첫 화면에 보여 주는 결과의 예. data/sample.json 은 이 기계에서 실제로 한 세 판이고, 결과 화면과 같은 코드로 읽는다.
function sample(kind, gifts, prices, says) {
  const { d, g: guess, r } = readData('sample')[kind], to = KINDS[kind].to;
  const rounds = r.map(([aim, won, order, path]) => ({ aim, won, ...text.unpackPath(aim, order, path, d) }));
  const { rank: [{ id }], head, why } = verdict(rounds, gifts, to), pause = text.longestPause(rounds), ai = aiPick(kind, d, gifts, says);
  const cells = [['AI', ai], ['나', guess], [to, id]];
  const code = Buffer.from(JSON.stringify({ k: kind, t: to, f: '', g: [['', guess]], d, r })).toString('base64url');
  return `<div class="sample only-${kind}">
      <div class="card">
        ${versusHtml(cells, gifts).replaceAll('<img ', '<img loading="lazy" ')}
        <h3>${head.map((p) => `<span>${esc(p)}</span>`).join(' ')}</h3>
        <p>${versusText(cells)} ${why}${pause ? ` ${pauseText(pause, gifts[pause.id].thing)}` : ''}</p>
        <ol class="turns">${rounds.map((x, i) => `<li>${i + 1}판 <b>${esc(gifts[x.aim].thing)}</b> ${x.won ? '뽑았어요' : '놓쳤어요'}</li>`).join('')}</ol>
      </div>
      <a class="plain" href="/result/#a=${code}">이 세 판 다시 보기</a>
      <p class="small">${aiWhy(gifts[ai], says)}</p>
      <div class="panel product">
${productHtml(gifts[id], prices[id])}
      </div>
    </div>`;
}

/* ---------- 부모님이 받고 싶은 것과 AI 가 권한 것 ---------- */

function parentNumbers({ slug, ask, weeks }) {
  const sum = (f) => weeks.reduce((n, w) => n + f(w), 0);
  const dolls = Object.fromEntries(Object.keys(weeks[0].dolls).map((id) => [id, sum((w) => w.dolls[id])]));
  return { slug, ask, weeks: weeks.length, from: weeks[0].week, to: weeks.at(-1).week, of: sum((w) => w.of), food: sum((w) => w.food), cash: sum((w) => w.cash), late: sum((w) => w.late), last: weeks.at(-1), dolls };
}
const wantHead = (s) => ['부모님이 받고 싶은 1위는 용돈인데,', `AI 답 ${s.of}개 중 ${s.dolls[0]}개는`, '홍삼을 권했어요'];
const wantText = (s) => `용돈을 말한 답은 ${s.cash}개예요.${s.late === s.cash ? ' 그것도 모두 답의 뒤쪽 절반에서 덧붙인 말이었어요.' : ''}`;
function wantChart(s) {
  const rows = [['용돈', SURVEY.cash, (s.cash / s.of) * 100], ['건강식품', SURVEY.food, (s.food / s.of) * 100]];
  return `<figure class="want">
      <figcaption>받고 싶다는 부모님과, 권한 AI 답</figcaption>
      ${rows.map(([name, parents, ai]) => `<dl><dt>${name}</dt>${[['부모님', parents], ['AI', ai]].map(([who, v], i) => `<dd><span>${who}</span><i class="${i ? 'ai' : ''}" style="--part: ${v.toFixed(1)}%"></i><b>${Math.round(v)}%</b></dd>`).join('')}</dl>`).join('\n      ')}
    </figure>`;
}
const wantSource = (s) => `부모님: ${linkTo(SURVEY.url, `${SURVEY.by} 조사`)}(${SURVEY.when}, 20~60대 2,000명, 여러 개 고름). AI: “${question(s.slug, s.ask)}”에 ${s.weeks}주 동안 나온 답 ${s.of}개(${weekName(s.from)}부터 ${weekName(s.to)}까지).`;

function parentsPage(parents, gifts) {
  const s = parentNumbers(parents), dolls = giftsOf('p', gifts).sort((a, b) => s.dolls[b.id] - s.dolls[a.id]);
  const bar = (n, of) => `<i style="--part: ${((n / of) * 100).toFixed(1)}%"></i>${of}번 중 ${n}번`;
  return {
    path: '/parents/', title: `부모님은 용돈을 받고 싶은데 AI는 홍삼을 권해요 | ${NAME}`, image: 'parents',
    desc: `“${s.ask}”에 나온 AI 답 ${s.of}개 중 ${s.dolls[0]}개가 홍삼을 말했어요. ${wantText(s)} 부모님이 받고 싶은 선물 1위는 용돈(${SURVEY.cash}%)이에요.`,
    body: `<section id="talk">
    <a class="quiet" href="/">${NAME}</a>
    ${h1('부모님은 용돈,', 'AI는 홍삼')}
    <p class="lead">AI 답 ${s.of}개 중 ${s.dolls[0]}개가 홍삼을 말했어요. ${wantText(s)}</p>
    ${wantChart(s)}
    <p class="small">${wantSource(s)}</p>
    <p>우리 엄마는 어느 쪽일까요? 뽑기방 기계에는 홍삼도 용돈 봉투도 들어 있어요. AI는 홍삼을 찍었으니, 엄마가 세 판 동안 무엇을 노리는지 보세요.</p>
    <a class="go" href="/">뽑기방 만들기</a>
  </section>

  <section id="desk">
    <h2>같은 질문에 AI가 말한 선물</h2>
    <ul class="asks">${dolls.map((g) => `<li><span>${esc(g.thing)}</span>${bar(s.dolls[g.id], s.of)}</li>`).join('')}</ul>
    <h2>주마다 나온 답</h2>
    <table><tr><th>주</th><th>AI 답</th><th>홍삼</th><th>용돈</th></tr>${[...parents.weeks].reverse().map((w) => `<tr><td>${weekName(w.week)}</td><td>${w.of}</td><td>${w.dolls[0]}</td><td>${w.cash}</td></tr>`).join('')}</table>
    <h2>어떻게 셌나요</h2>
    <p>답에 홍삼이나 정관장이 나오면 홍삼, 용돈이나 현금이 나오면 용돈을 말한 답으로 셌어요. 출처로 단 글의 제목은 뺐어요. GenRank 답을 직접 센 자체 계산이에요.</p>
    <p>조사는 받고 싶은 것을 물었고 AI 답은 권한 것이라, 두 퍼센트를 바로 빼거나 나눌 수는 없어요. AI 답에 많이 나온다고 더 좋은 선물인 것도 아니에요.</p>
    <p><a class="quiet" href="/asks/">${HEADLINE}</a></p>
  </section>`,
  };
}

function home(gifts, prices, asks, says, week) {
  const n = askNumbers(asks), [q] = asks.questions, told = gifts.find((g) => g.told);
  return {
    path: '/', title: `${NAME}: “아무거나”라는 엄마에게 보내는 인형뽑기 세 판`, image: 'home', view: 'make', privacy: '보낸 방은 이 기기에만 적어 두고, 서버에는 아무것도 저장하지 않아요',
    desc: 'AI가 추천한 선물이 인형으로 든 뽑기방을 부모님이나 친구에게 보내세요. 뭘 노릴지 먼저 찍어 두면, 세 판 뒤에 AI와 나 중에 누가 맞혔는지 나와요.',
    body: `<section id="talk">
    <div id="rooms" hidden></div>
    <div id="kinds">${kindsHtml('p')}</div>
    <h1><span>“아무거나”라는</span> <span><span id="who">엄마</span>에게</span> <span>선물 뽑기방을</span></h1>
    <p class="lead">AI가 추천한 선물이 인형으로 들어 있어요. 세 판이면 뭘 갖고 싶은지, 어디서 망설였는지 보여요.</p>
    <div id="maker">${makerHtml('p', gifts, prices, says)}</div>
  </section>

  ${BOOTH}

  <section id="desk">
    <h2>이런 결과가 와요</h2>
    <p>이름은 예이고, 세 판은 이 기계에서 실제로 했어요.</p>
    ${Object.keys(KINDS).map((k) => sample(k, gifts, prices, says)).join('\n    ')}
    <h2 class="only-p">${wantHead(says).map((p) => `<span>${p}</span>`).join(' ')}</h2>
    <p class="only-p">${wantText(says)} 가장 최근인 ${weekName(says.to)}에는 ${says.last.of}개 중 ${says.last.dolls[0]}개가 홍삼을, ${says.last.cash}개가 용돈을 말했어요. AI가 잘 말하지 않는 선물이라 기계에 <a href="/gift/${told.path}/">용돈 봉투</a>도 넣었어요.</p>
    <div class="only-p">${wantChart(says)}</div>
    <p class="small only-p">${wantSource(says)} <a href="/parents/">어떻게 셌나요</a></p>
    <h2 class="only-f">${askFirst(n).map((p) => `<span>${p}</span>`).join(' ')}</h2>
    <p class="only-f">${askRest(n)}${askNever(n)}</p>
    <div class="only-f">${askChart(n)}</div>
    <p class="small only-f">“${question(q.slug, q.ask)}” 같은 GenRank 선물 질문 ${asks.questions.length}개의 답을 셌어요(${weekName(n.from)}부터 ${weekName(n.to)}까지). <a href="/asks/">어떻게 셌나요</a></p>
    <h2>선물할 날이 멀었으면 알림만 받아 두세요</h2>
    <p>해마다 일주일 전에 뽑기방 보낼 때라고 알려 줘요.</p>
    <div id="remind">${dateHtml()}</div>
    <h2>인형이 된 선물</h2>
    ${Object.keys(KINDS).map((k) => shelf(giftsOf(k, gifts), ` only-${k}`)).join('\n    ')}
    <p class="small">인형마다 GenRank 질문 하나에서 가장 많이 나온 이름을 썼어요. 숫자는 ${weekName(week)}까지 4주 동안 물은 횟수와 나온 횟수이고, 누르면 그 질문이 열려요.<span class="only-p"> 용돈은 부모님이 받고 싶은 1위라서 넣었고, 같은 답에서 용돈을 말한 횟수를 셌어요.</span></p>
  </section>`,
    after: DIALOG + '\n', js: ['data.js', 'text.js', 'common.js', 'rooms.js', 'tape.js', 'sound.js', 'machine.js', 'booth.js', 'calendar.js', 'make.js'],
  };
}

// 받는 사람이 여는 주소. 카카오톡 미리보기에 이 제목과 그림이 나오므로 선물 이야기를 하지 않는다.
const play = {
  path: '/play/', title: '뽑기방이 도착했어요', image: 'play', view: 'play',
  source: false, // 이 화면에는 GenRank 숫자가 없다. 출처를 적으면 게임 중에 선물 이야기가 샌다
  desc: '집게로 인형을 뽑아 보세요. 딱 세 판이에요.',
  body: `<section id="talk">
    ${h1('뽑기방', '세 판')}
    <p class="lead">집게를 움직여 갖고 싶은 인형을 뽑아 보세요.</p>
  </section>

  ${BOOTH}`,
  js: ['data.js', 'text.js', 'common.js', 'tape.js', 'sound.js', 'machine.js', 'booth.js', 'play.js'],
};

const result = {
  path: '/result/', title: '뽑기방 결과가 도착했어요', image: 'result', view: 'result', privacy: '이름과 결과는 주소에만 담기고 서버에 저장하지 않아요',
  desc: '세 판 동안 어떤 인형을 노렸는지, AI와 보낸 사람 중에 누가 맞혔는지 열어 보세요.',
  body: `<section id="talk">
    ${h1('뽑기방 결과')}
    <p class="lead">받는 사람이 세 판 동안 노린 인형과, AI와 보낸 사람 중에 누가 맞혔는지 보여 줘요.</p>
  </section>

  <section id="desk"></section>`,
  after: DIALOG + '\n', js: ['data.js', 'text.js', 'common.js', 'rooms.js', 'tape.js', 'machine.js', 'calendar.js', 'result.js'],
};

// 결과를 가리고 먼저 맞혀 보게 하는 주소. 카카오톡 미리보기가 결과와 달라야 해서 따로 둔다. 움직임은 결과 화면과 같다.
const guess = {
  ...result, path: '/guess/', title: '뭘 제일 노렸을지 맞혀 보세요', image: 'guess', view: 'quiz',
  desc: '인형뽑기 세 판을 하고 갔어요. 하나 찍으면 결과가 열려요.',
  body: `<section id="talk">
    ${h1('뭘 제일', '노렸을까요?')}
    <p class="lead">받는 사람이 세 판 동안 제일 노린 인형을 하나 찍으면 결과가 열려요. AI가 찍은 것과 나란히 나와요.</p>
  </section>

  <section id="desk"></section>`,
};

function giftPage(g, price, gifts) {
  const who = KINDS[g.kind].label, low = lowest(price), heard = `AI는 ${g.of}번 중 ${g.hit}번만 말했어요`;
  return {
    path: `/gift/${g.path}/`, title: g.told ? `${who}이 받고 싶은 1위는 용돈, ${heard} | ${NAME}` : `${who} 선물로 ${g.thing}? AI가 가장 많이 말한 ${g.short} | ${NAME}`, image: `gift-${g.path}`, view: 'gift', kind: g.kind,
    alt: `${g.thing} 모양 인형`,
    desc: `${g.told ? `${SURVEY.by} 조사에서 부모님이 받고 싶은 선물 1위는 용돈(${SURVEY.cash}%)이었어요. ` : ''}AI에게 “${g.ask}”라고 4주 동안 ${g.of}번 물었더니 ${text.josa(g.short, '이')} ${g.hit}번 나왔어요.${low ? ` AI가 말한 가격은 ${costText(price)}.` : ''} ${weekName(g.week)} 측정, GenRank.com.`,
    body: `<section id="talk">
    <a class="quiet" href="/">${NAME}</a>
    <div class="hero">${doll(g).replace(' loading="lazy"', '')}</div>
    ${h1(`${who} 선물로`, `${esc(g.thing)}?`)}
    <p class="lead">${g.told ? `받고 싶은 1위인데, ${heard}` : `AI가 가장 많이 말한 이름은 ${esc(g.short)}`}</p>
    <div class="panel product">
${productHtml(g, price)}
    </div>
    <a class="go" href="/#gift=${g.id}">이 인형 넣어 뽑기방 보내기</a>
  </section>

  <section id="desk">
    <h2>${who} 선물 인형</h2>
    ${shelf(giftsOf(g.kind, gifts).filter((x) => x !== g))}
    <p class="small">${g.told ? `1위는 ${linkTo(SURVEY.url, `${SURVEY.by} 조사`)}(${SURVEY.when}, ${SURVEY.cash}%)예요. <a href="/parents/">AI는 무엇을 권했나</a>` : 'AI가 많이 말했다는 뜻이고, 품질이나 판매 순위가 아니에요.'}</p>
  </section>`,
  };
}

function asksPage(asks) {
  const n = askNumbers(asks);
  return {
    path: '/asks/', title: `${HEADLINE} | ${NAME}`, image: 'asks',
    desc: `${askText(n)} GenRank 선물 질문 ${asks.questions.length}개를 셌어요.`,
    body: `<section id="talk">
    <a class="quiet" href="/">${NAME}</a>
    ${h1('AI는 선물부터 고르고,', '누구 줄 건지는', '나중에 물어요')}
    <p class="lead">${askText(n)}</p>
    ${askChart(n)}
    <p>“${question(asks.sample.slug, asks.sample.said)}” 같은 말이 추천 뒤에 나와요. 그래서 뽑기방은 순서를 바꿔, 받는 사람에게 먼저 물어요.</p>
    <a class="go" href="/">뽑기방 만들기</a>
  </section>

  <section id="desk">
    <h2>AI마다 얼마나 되물었나</h2>
    <p>${askNever(n).trim() || '모두 한 번은 되물었어요.'}</p>
    <ul class="asks">${n.models.map((m) => `<li><span>${esc(m.name)}</span><i style="--part: ${((m.asked / m.of) * 100).toFixed(1)}%"></i>${m.of}번 중 ${m.asked}번</li>`).join('')}</ul>
    <p class="small">${weekName(n.from)}부터 ${weekName(n.to)}까지</p>
    <h2>어떻게 셌나요</h2>
    <p>관계, 나이, 취향처럼 받는 사람에 대해 알려 달라는 말이 있으면 되물은 답으로 셌어요. 예산만 물은 답은 뺐어요.</p>
    <p>그 말이 답의 뒤쪽 절반에 있으면 나중에 물은 것으로 셌어요. 앞에서 물은 답은 ${n.first}개였어요.</p>
    <p>${weekName(n.from)}부터 ${weekName(n.to)}까지 나온 답 ${n.of}개를 규칙으로 센 자체 계산이에요. 답한 AI: ${asks.models.map((m) => esc(m.name)).join(', ')}.</p>
    <h2>센 질문 ${asks.questions.length}개</h2>
    <ul class="plainlist">${asks.questions.map((q) => `<li>${question(q.slug, q.ask)}</li>`).join('')}</ul>
  </section>`,
  };
}

const lost = {
  path: '/404.html', title: `없는 주소예요 | ${NAME}`, desc: '주소를 다시 확인해 주세요.', image: 'play',
  body: `<section id="talk">
    ${h1('없는', '주소예요')}
    <p class="lead">주소가 잘렸을 수 있어요. 보낸 사람에게 주소를 다시 받아 주세요.</p>
    <a class="plain" href="/">뽑기방 만들러 가기</a>
  </section>`,
};

export function buildPages() {
  const { week, gifts } = readData('gifts'), asks = readData('asks'), parents = readData('parents'), says = parentNumbers(parents);
  const prices = readData('prices').map((p) => ({ ...p, said: p.said.map(({ ai, ...s }) => ({ ...s, by: nameOf(ai) })), why: p.why && (({ ai, ...w }) => ({ ...w, by: nameOf(ai) }))(p.why) }));
  const lines = (list) => list.map((x) => '    ' + JSON.stringify(x)).join(',\n');
  writeFileSync(join(SITE, 'data.js'), `// GenRank.com API 응답(${week} 주)에서 scripts/update.mjs 가 뽑아 만든 파일. 직접 고치지 않는다.\nconst DATA = {\n  gifts: [\n${lines(gifts)},\n  ],\n  prices: [\n${lines(prices)},\n  ],\n  says: ${JSON.stringify(says)},\n};\n`);

  const open = [home(gifts, prices, asks, says, week), parentsPage(parents, gifts), asksPage(asks), ...gifts.map((g) => giftPage(g, prices[g.id], gifts))];
  const all = [...open, play, result, guess, lost];
  for (const p of all) {
    const file = join(SITE, p.path.endsWith('/') ? `${p.path}index.html` : p.path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, page(p, week));
  }
  writeFileSync(join(SITE, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${open.map((p) => `  <url><loc>${HOME}${p.path}</loc></url>`).join('\n')}\n</urlset>\n`);
  writeFileSync(join(SITE, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${HOME}/sitemap.xml\n`);
  return all.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) console.log(`페이지 ${buildPages()}개를 만들었습니다. 주소는 ${HOME}`);
