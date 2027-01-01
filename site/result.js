// 보낸 사람이 여는 결과 화면(/result/)
const TIMES = ['', '한', '두', '세'];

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
  if (first.won && top.n === 1) {
    return { rank, sure: true, head: [josa(receiver(), '이'), '제일 먼저 노린 건', josa(thing(top), '이에요')],
      why: '첫 판에 바로 뽑았어요. ' + (rest.length === 1 ? `그다음엔 ${josa(thing(rest[0]), '을')} 두 번 노렸어요.` : `그다음은 ${rest.map(thing).join(', ')} 순서로 노렸어요.`) };
  }
  if (top.n > 1) {
    const missed = rounds.filter((r) => r.aim === top.id && !r.won).length;
    return { rank, sure: true, head: [josa(receiver(), '은'), josa(thing(top), '을'), `${TIMES[top.n]} 번 노렸어요`],
      why: missed ? `${TIMES[Math.min(missed, top.n - 1)]} 번 놓치고 인형 자리를 섞었는데도 다시 찾아갔어요.` : '뽑고 나서도 다시 찾아갔어요.' };
  }
  return { rank, sure: false, head: [josa(receiver(), '이'), '아직 하나로', '못 정했어요'],
    why: '세 판 모두 다른 인형을 노렸어요. 이 셋만 넣어 한 번 더 보내 보세요.' };
}

/* ---------- 세 판 다시 보기 ---------- */

let stage, player;

// 기계를 한 번만 만들어 두고 다시 쓴다
function showReplay() {
  const tape = rounds.map((r) => ({ ...r, gifts: r.order.map((id) => GIFTS[id]) }));
  if (!stage) {
    const sign = el('div', { id: 'sign', 'aria-live': 'polite' }), canvas = el('canvas', { id: 'pit', width: 800, height: 784, role: 'img', 'aria-label': '집게가 움직인 길을 다시 보여 주는 기계' });
    const start = el('button', { type: 'button', class: 'start', 'aria-label': '세 판 다시 보기' });
    start.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
    stage = el('div', { class: 'cabinet stage' }, sign, canvas, start);
    const SAY = { wait: '눌러서 보기', descend: '내려가요', slip: '놓쳤어요', win: '뽑았어요', end: '세 판 끝' };
    player = new Machine(canvas, {
      onAim: (g, stuck) => { sign.textContent = stuck ? '멈칫' : g ? g.thing : `${player.turn + 1}판`; },
      onPhase: (p) => { if (SAY[p]) sign.textContent = SAY[p]; start.hidden = p !== 'wait' && p !== 'end'; },
      onRound: () => {},
    });
    start.onclick = () => player.replay(player.tape);
  }
  player.replay(tape, true);
  Promise.all(['room', ...room.items.map((i) => GIFTS[i].art)].map(loadArt)).catch(() => stage.replaceWith(el('p', {}, '인형 그림을 불러오지 못해 다시 볼 수 없어요.')));
  return stage;
}

/* ---------- 결과 ---------- */

function showResult() {
  enter('result');
  const { rank, sure, head, why } = verdict();
  const taped = rounds.every((r) => r.path), pause = taped && longestPause(rounds);
  const again = [...new Set([...rank.map((e) => e.id), ...room.items])].slice(0, MIN_DOLLS);
  const out = el('div', { class: 'out' });
  const resend = button(sure ? 'quiet' : 'go', `인형 ${MIN_DOLLS}개만 넣어 다시 보내기`, () => shareRoom(out, again, true));
  const panel = el('div', { class: 'panel product' });
  panel.innerHTML = productHtml(GIFTS[rank[0].id], PRICES[rank[0].id]);
  $('talk').replaceChildren(...[
    el('div', { class: 'hero' }, ...(sure ? rank.slice(0, 1) : rank).map((e) => doll(e.id))),
    title(...head), lead(why), sure && panel, resend, out].filter(Boolean));

  // AI 가 "받는 분이 어떤 분인가요?" 하고 되물을 때 붙여 넣을 답. 이름은 넣지 않는다.
  const who = room.kind === 'f' ? '친구' : /^(엄마|아빠|어머니|아버지|장모님|장인어른|시어머니|시아버지)$/.test(room.to) ? room.to : '부모님';
  const answer = `${who} 선물을 추천해 줘. 인형뽑기에 선물 ${room.items.length}가지를 넣고 세 판을 시켰더니 ${rank.map((e) => `${josa(GIFTS[e.id].thing, '을')} ${TIMES[e.n]} 번`).join(', ')} 노렸어.${pause ? ` ${GIFTS[pause.id].thing} 위에서는 ${pauseSeconds(pause)} 망설였어.` : ''}`;
  const copy = button('plain', '이 답 복사', async () => { copy.textContent = await copyText(answer) ? '복사했어요' : '위 글을 길게 눌러 복사하세요'; });
  const date = el('div');
  date.innerHTML = dateHtml();
  remind(date, [`지난번에 노린 인형: ${(sure ? rank.slice(0, 1) : rank).map((e) => GIFTS[e.id].thing).join(', ')}`, `지난 결과: ${location.href}`]);
  $('desk').replaceChildren(
    el('h2', {}, taped ? '세 판 다시 보기' : '세 판의 기록'),
    ...(taped ? [el('p', {}, pause ? pauseText(pause, GIFTS[pause.id].thing) : '다른 인형 위에서는 멈칫하지 않았어요.'), showReplay()] : []),
    record(itemButton, (id) => costText(PRICES[id])),
    el('h2', {}, '해마다 일주일 전에 알림 받기'),
    el('p', {}, '선물할 날을 고르면 달력에 넣어 드려요. 이 결과와 새 뽑기방 주소도 같이 적혀요.'),
    date,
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
