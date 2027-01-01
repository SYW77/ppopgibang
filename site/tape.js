// 집게가 움직인 길. 기계가 적고, 결과 주소에 담고, 결과 화면이 다시 보여 준다. scripts/pages.mjs 도 첫 화면의 예를 만들 때 쓴다.
const HOME_X = 32;      // 집게가 쉬는 곳 = 나오는 구멍 위
const END_X = 366;
const WALL_X = 62;
const TICK = 0.12;      // 자리를 적는 간격(초)
const LONG_PAUSE = 5;   // 이보다 오래 멈춰 있으면 더 적지 않는다
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LONGEST = 96;

// 왼쪽에서 i 번째 인형의 자리
const slotX = (i, n) => (n === 1 ? 230 : 100 + (258 / (n - 1)) * i);

// 한 글자가 한 자리다. 첫 글자는 몇 칸마다 하나씩 남겼는지.
function packPath(path) {
  const skip = Math.ceil(path.length / LONGEST);
  const spots = path.filter((_, i) => i % skip === 0 || i === path.length - 1);
  return LETTERS[skip] + spots.map((x) => LETTERS[Math.round(((x - HOME_X) / (END_X - HOME_X)) * 63)]).join('');
}

// 주소에서 읽은 글자를 길로 되돌린다. 옛 주소처럼 길이 없거나 잘못 적혔으면 빈 것을 준다.
function unpackPath(aim, order, path, items) {
  if (typeof path !== 'string' || !/^[0-5]{1,6}$/.test(order) || !/^[B-Za-z0-9_-][\w-]{2,98}$/.test(path)) return {};
  const ids = [...String(order)].map((i) => items[i]);
  if (ids.includes(undefined) || !ids.includes(aim)) return {};
  return {
    order: ids,
    step: TICK * LETTERS.indexOf(path[0]),
    path: [...path.slice(1)].map((c) => HOME_X + (LETTERS.indexOf(c) / 63) * (END_X - HOME_X)),
  };
}

// 내리지 않은 인형 위에 가장 오래 멈췄던 때. 1초가 안 되거나 그 자리에서 내렸으면 멈칫한 것으로 치지 않는다.
function longestPause(rounds) {
  let best = null;
  rounds.forEach(({ aim, order, path, step }, turn) => {
    let from = 0;
    path.forEach((x, i) => {
      if (path[i + 1] === x) return;
      const sec = (i - from) * step, near = order.map((id, k) => [Math.abs(slotX(k, order.length) - x), id]).sort((a, b) => a[0] - b[0])[0][1];
      if (i < path.length - 1 && x > WALL_X + 8 && near !== aim && sec >= 1 && sec > (best?.sec || 0)) best = { turn, id: near, sec };
      from = i + 1;
    });
  });
  return best;
}
const pauseSeconds = ({ sec }) => (sec > LONG_PAUSE - 0.5 ? `${LONG_PAUSE}초 넘게` : `${Math.round(sec)}초`);
const pauseText = (pause, thing) => `${['첫', '둘', '셋'][pause.turn]}째 판에는 ${thing} 위에서 ${pauseSeconds(pause)} 멈췄다가 지나갔어요.`;
