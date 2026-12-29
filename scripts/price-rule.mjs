// AI 답에서 어떤 상품의 가격을 읽는 규칙. 새 주가 나왔을 때만 쓴다.
// 처음 가격은 답을 하나씩 읽고 골라 적었고(prices.mjs), 여기서는 같은 AI 가 같은 질문에 새로 적은 값만 찾는다.
const MONEY = /(\d{1,3}(?:,\d{3})+)\s*원(대)?|(?:(\d+)만?\s*~\s*)?(\d+)만(?:\s*(\d)천)?(?:\s*(\d{1,4}))?\s*(?:원\s*대?\s*(초반|중반|후반)?|(초반|중반|후반))\s*(대)?/g;
const FAR = 140; // 상품 이름에서 이보다 먼 가격은 다른 상품의 것일 수 있다
const plain = (t) => t.replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '').replace(/\[((?:[^\[\]]|\[[^\]]*\])*)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '').replace(/\\~/g, '~');

const STEP = { 중반: 0.4, 후반: 0.7 }; // 3만 원대 중반은 34,000원, 10만 원대 중반은 140,000원으로 본다

function read(m) {
  const [text, comma, near, low, man, cheon, rest, part = m[8]] = m;
  if (comma) return { won: Number(comma.replace(/,/g, '')), price: `${comma}원${near || ''}` };
  const top = Number(low || man) * 10000;
  if (low) return { won: top, price: `${low}~${man}만 원대` };
  if (cheon || rest) {
    const won = top + Number(cheon || 0) * 1000 + Number(rest || 0);
    return { won, price: `${won.toLocaleString('en-US')}원` };
  }
  return { won: top + (STEP[part] || 0) * 10 ** Math.floor(Math.log10(top)), price: `${man}만 원${/대/.test(text) || part ? '대' : ''}${part ? ` ${part}` : ''}` };
}

// 상품 이름 뒤에 가장 가까이 나온 가격. 없으면 같은 줄에서 이름 바로 앞의 가격.
export function readPrice(answer, key) {
  let best = null;
  for (const line of plain(answer).split('\n')) {
    const names = [...line.matchAll(new RegExp(key.source, key.flags.replace('g', '') + 'g'))];
    for (const m of line.matchAll(MONEY)) {
      for (const n of names) {
        const after = m.index - (n.index + n[0].length), before = n.index - (m.index + m[0].length);
        const far = after >= 0 ? after : before >= 0 ? before + FAR / 2 : Infinity;
        if (far <= FAR && (!best || far < best.far)) best = { far, ...read(m) };
      }
    }
  }
  return best && { won: best.won, price: best.price };
}
