// 보낸 사람이 여는 결과 화면(/result/)
const TIMES = ['', '한', '두', '세'];
const DAYS_BEFORE = 7;

// 무엇을 노렸나. 앞 판일수록 무겁게 치고, 놓친 뒤 다시 찾아가면 더 준다.
function verdict() {
  const tally = new Map();
  rounds.forEach((r, i) => {
    const e = tally.get(r.aim) || { id: r.aim, n: 0, score: 0 };
    const before = rounds.slice(0, i).filter((p) => p.aim === r.aim);
    e.n += 1;
    e.score += ROUNDS - i + (before.length && before.every((p) => !p.won) ? 2 : 0);
    tally.set(r.aim, e);
  });
  const rank = [...tally.values()].sort((a, b) => b.score - a.score);
  // 첫 판에 뽑은 인형은 기계에서 빠진다. 그 뒤에 여러 번 노린 인형은 두 번째로 갖고 싶은 것이다.
  const [first] = rounds;
  if (first.won) rank.sort((a, b) => (b.id === first.aim) - (a.id === first.aim));

  const [top, ...rest] = rank;
  const thing = (e) => GIFTS[e.id].thing;
  if (first.won) {
    return { rank, sure: true, head: [josa(receiver(), '이'), '제일 먼저 노린 건', josa(thing(top), '이에요')],
      why: '첫 판에 바로 뽑았어요. ' + (rest.length === 1 ? `그다음엔 ${josa(thing(rest[0]), '을')} 두 번 노렸어요.` : `그다음은 ${rest.map(thing).join(', ')} 순서로 노렸어요.`) };
  }
  if (top.n > 1) {
    const missed = rounds.filter((r) => r.aim === top.id && !r.won).length;
    return { rank, sure: true, head: [josa(receiver(), '은'), josa(thing(top), '을'), `${TIMES[top.n]} 번 노렸어요`],
      why: `${TIMES[Math.min(missed, top.n - 1)]} 번 놓치고 인형 자리를 섞었는데도 다시 찾아갔어요.` };
  }
  return { rank, sure: false, head: [josa(receiver(), '이'), '아직 하나로', '못 정했어요'],
    why: '세 판 모두 다른 인형을 노렸어요. 이 셋만 넣어 한 번 더 보내 보세요.' };
}

/* ---------- 달력: 해마다 선물할 날 일주일 전 아침 9시 ---------- */

const dayText = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일`;
const stamp = (d, time) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${time}`;

function calendar(give, wanted) {
  const day = new Date(give);
  day.setDate(day.getDate() - DAYS_BEFORE);
  const name = `${receiver()} 선물 고르는 날`;
  const memo = [`${dayText(give)}에 줄 선물이에요.`, `지난번에 노린 인형: ${wanted}`, `지난 결과: ${location.href}`, `새 뽑기방 보내기: ${location.origin}/`].join('\n');
  const from = stamp(day, '090000'), to = stamp(day, '093000');
  const google = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: name, details: memo, dates: `${from}/${to}`, ctz: 'Asia/Seoul', recur: 'RRULE:FREQ=YEARLY' });
  const safe = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  // 달력 파일은 한 줄을 75바이트로 접어야 한다. 한글은 3바이트라 24자마다 접는다.
  const fold = (s) => s.match(/.{1,24}/gu).join('\r\n ');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ppopgibang//KO', 'BEGIN:VEVENT', `UID:${from}-${Date.now()}@ppopgibang`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;TZID=Asia/Seoul:${from}`, `DTEND;TZID=Asia/Seoul:${to}`, 'RRULE:FREQ=YEARLY', fold(`SUMMARY:${safe(name)}`), fold(`DESCRIPTION:${safe(memo)}`),
    'BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${safe(name)}`), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  return { day, google, file: URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })) };
}

function dateBox(wanted) {
  const out = el('div', { class: 'out' });
  const input = el('input', { type: 'date', oninput: () => {
    const give = new Date(input.value + 'T00:00');
    if (!input.value || Number.isNaN(give.getTime())) { out.replaceChildren(); return; }
    const { day, google, file } = calendar(give, wanted);
    const late = day < new Date().setHours(0, 0, 0, 0);
    out.replaceChildren(
      el('p', { role: 'status' }, late ? `이번에는 일주일이 안 남았어요. 다음 해부터 ${dayText(day)}마다 알려 줘요.` : `해마다 ${dayText(day)} 아침 9시에 알려 줘요.`),
      link(google, '구글 달력에 넣기', 'quiet'),
      el('a', { class: 'quiet', href: file, download: 'ppopgibang.ics' }, '아이폰·다른 달력에 넣기'));
  } });
  return el('div', {}, el('label', {}, '선물할 날', input), out);
}

/* ---------- 결과 ---------- */

function showResult() {
  enter('result');
  const { rank, sure, head, why } = verdict();
  const again = [...new Set([...rank.map((e) => e.id), ...room.items])].slice(0, MIN_DOLLS);
  const out = el('div', { class: 'out' });
  const resend = button(sure ? 'quiet' : 'go', `인형 ${MIN_DOLLS}개만 넣어 다시 보내기`, () => shareRoom(out, again, ' 한 번 더 보낸 뽑기방이에요.', ' 한 번 더 보낸 뽑기방이야.'));
  const panel = el('div', { class: 'panel product' });
  panel.innerHTML = productHtml(GIFTS[rank[0].id], PRICES[rank[0].id]);
  $('talk').replaceChildren(...[
    el('div', { class: 'hero' }, ...(sure ? rank.slice(0, 1) : rank).map((e) => doll(e.id))),
    title(...head), lead(why), sure && panel, resend, out].filter(Boolean));

  // AI 가 "받는 분이 어떤 분인가요?" 하고 되물을 때 붙여 넣을 답. 이름은 넣지 않는다.
  const who = room.kind === 'f' ? '친구' : /^(엄마|아빠|어머니|아버지|장모님|장인어른|시어머니|시아버지)$/.test(room.to) ? room.to : '부모님';
  const answer = `${who} 선물을 추천해 줘. 인형뽑기에 선물 ${room.items.length}가지를 넣고 세 판을 시켰더니 ${rank.map((e) => `${josa(GIFTS[e.id].thing, '을')} ${TIMES[e.n]} 번`).join(', ')} 노렸어.`;
  const copy = button('plain', '이 답 복사', async () => { copy.textContent = await copyText(answer) ? '복사했어요' : '위 글을 길게 눌러 복사하세요'; });
  $('desk').replaceChildren(
    el('h2', {}, '해마다 일주일 전에 알림 받기'),
    el('p', {}, '선물할 날을 고르면 달력에 넣어 드려요. 이 결과와 새 뽑기방 주소도 같이 적혀요.'),
    dateBox((sure ? rank.slice(0, 1) : rank).map((e) => GIFTS[e.id].thing).join(', ')),
    el('h2', {}, '세 판의 기록'),
    record(itemButton, (id) => costText(PRICES[id])),
    el('h2', {}, 'AI가 되물으면 이렇게 답하세요'),
    el('p', { class: 'panel answer' }, answer),
    copy);
  scrollTo(0, 0);
}

function showLost() {
  enter('lost');
  $('talk').replaceChildren(...(location.hash
    ? [title('결과를 열지', '못했어요'), lead('주소가 잘린 것 같아요. 결과를 보낸 사람에게 주소를 다시 받아 주세요.')]
    : [title('뽑기방 결과'), lead('받는 사람이 보내 준 주소로 들어오면 결과가 열려요.')]),
  el('a', { class: 'go', href: '/' }, '뽑기방 만들기'));
  $('desk').replaceChildren();
}

function route() {
  if (readAddress('a')) showResult(); else showLost();
  ready();
}
addEventListener('hashchange', route);
route();
