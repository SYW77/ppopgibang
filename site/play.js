// 받는 사람 화면(/play/). 세 판을 하고 나서야 선물 이야기를 하고, 허락해야 결과가 나간다.
function showPlay() {
  enter('play');
  const name = room.kind === 'f' && isNick(room.to) ? josa(room.to, '아') : room.to;
  $('talk').replaceChildren(
    title(`${josa(sender(), '이')} 보낸`, '뽑기방'),
    lead(`${name}, 갖고 싶은 걸로 세 판 뽑아 ${say('보세요', '봐')}.`));
  machine.enabled = true;
  drawCoins();
  fill(false);
  scrollTo(0, 0);
}

function showAsk() {
  enter('ask');
  const out = el('div', { class: 'out' });
  const choice = el('div', { class: 'choice' },
    button('go', `${sender()}에게 알려 주기`, () => share(out, { title: '뽑기방 결과', text: say(`${josa(receiver(), '이')} 노린 인형이에요.`, '내가 노린 인형이야.'), url: resultLink(), preview: '보낼 화면 미리 보기' })),
    button('plain', '비밀로 하기', () => {
      choice.remove();
      out.replaceChildren(el('p', {}, say('알겠어요. 아무것도 보내지 않았어요.', '알겠어. 아무것도 안 보냈어.')));
    }));
  $('talk').replaceChildren(
    title('사실 이 방은', say('선물 고르는 방이에요', '선물 고르는 방이야')),
    lead(josa(sender(), '이') + say(' 선물을 고르고 있어요. 아래 세 줄만 알려 줘도 될까요?', ' 네 선물을 고르고 있어. 아래 세 줄만 알려 줘도 될까?')),
    record((id, i) => `${i + 1}판`), choice, out);
  scrollTo(0, 0);
}

// 방이 없는 주소. 잘린 주소를 받은 사람에게는 선물 이야기를 하지 않는다.
function showLost() {
  enter('lost');
  $('talk').replaceChildren(...(location.hash
    ? [title('방을 열지', '못했어요'), lead('주소가 잘린 것 같아요. 보낸 사람에게 주소를 다시 받아 주세요.')]
    : [title('뽑기방', '세 판'), lead('누가 보내 준 주소로 들어오면 뽑기방이 열려요.'), el('a', { class: 'go', href: '/' }, '뽑기방 만들기')]));
  ready();
}

afterRound = () => {
  if (rounds.length < ROUNDS) return;
  machine.enabled = false;
  setTimeout(() => { if (view === 'play' && rounds.length === ROUNDS) showAsk(); }, 1000);
};

function route() {
  sound.motor(0);
  sound.hush();
  machine.steer(0);
  rounds = [];
  if (readAddress('r')) showPlay(); else showLost();
}
addEventListener('hashchange', route);
route();
