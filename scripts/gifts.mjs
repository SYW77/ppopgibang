// 인형 하나 = GenRank 질문 하나. 횟수는 여기에 적지 않고 API 응답에서만 가져온다.
// id 는 주고받는 주소에, path 는 선물 페이지 주소에 들어가므로 바꾸지 않는다.
// pick:  이 질문에 가장 많이 나온 이름(API 가 준 이름). 답 원문에서 그 물건으로 나온 것을 확인했다.
//        다른 이름이 가장 많이 나온 주에는 숫자를 바꾸지 않고, 확인하라는 말을 남긴다.
// short: 화면에 쓰는 짧은 이름. 없으면 pick 을 그대로 쓴다.
// at:    화면에 놓는 차례. 없으면 id 차례
// told:  GenRank 가 이름으로 세지 않는 것이라 답 원문에서 센다(parents.mjs). 가장 많이 나온 이름이라서가 아니라, 부모님이 받고 싶은 1위라서 넣었다.
// key:   답 원문에서 그 상품을 찾는 말. 새 주의 가격을 읽을 때 쓴다(price-rule.mjs).
export const GIFTS = [
  { id: 0, kind: 'p', art: 'ginseng', path: 'red-ginseng', thing: '홍삼', slug: 'products-best-general-2', pick: '정관장 (KGC인삼공사 브랜드)', short: '정관장', key: /에브리타임 밸런스 30포/ },
  { id: 1, kind: 'p', art: 'cream', path: 'cosmetics', thing: '화장품', slug: 'beauty-best-general-4', pick: '설화수', key: /윤조\s*에센스/ },
  { id: 2, kind: 'p', art: 'boot', path: 'leg-massager', thing: '종아리 마사지기', slug: 'health-massage-best-leg-massager', pick: '풀리오 종아리 마사지기 V3', short: '풀리오 V3', key: /풀리오( 종아리 마사지기)? V3/ },
  { id: 3, kind: 'p', art: 'wine', path: 'wine', thing: '와인', slug: 'food-wine-best-wine-gift', pick: '몬테스 알파 카베르네 소비뇽', short: '몬테스 알파', key: /몬테스 알파 (카베르네|까베르네)/ },
  { id: 4, kind: 'p', art: 'scarf', path: 'scarf', thing: '스카프', slug: 'fashion-accessories-best-scarf-2', pick: 'Hermès', short: '에르메스', key: /트윌리/ },
  { id: 5, kind: 'p', art: 'yanggaeng', path: 'yanggaeng', thing: '양갱', slug: 'yanggaeng-wagashi-gifts-elders', pick: '금옥당', key: /금옥당/ },
  { id: 6, kind: 'p', art: 'neck', path: 'neck-massager', thing: '목어깨 마사지기', slug: 'health-massage-best-neck-shoulder', pick: '풀리오 목 어깨 두드림 마사지기 V3', short: '풀리오 두드림 V3', key: /풀리오 목\s?어깨 두드림/ },
  { id: 7, kind: 'p', art: 'inner', path: 'thermal-underwear', thing: '내의', slug: 'premium-thermal-underwear-gifts-parents', pick: 'Vivien', short: '비비안', key: /비비안/ },
  { id: 8, kind: 'f', art: 'tube', path: 'hand-cream', thing: '핸드크림', slug: 'beauty-bath-best-hand-cream', pick: '이솝 레저렉션 아로마틱 핸드 밤', short: '이솝 핸드 밤', key: /이솝 레저렉션[^:|\n]{0,12}핸드 ?밤/ },
  { id: 9, kind: 'f', art: 'sock', path: 'socks', thing: '양말', slug: 'gift-socks-nice-designs', pick: '아이헤이트먼데이', key: /아이헤이트먼데이/ },
  { id: 10, kind: 'f', art: 'choco', path: 'chocolate', thing: '초콜릿', slug: 'chocolates-gifting-ko', pick: '페레로 로쉐', key: /페레로 ?로쉐 콜렉션 T24/ },
  { id: 11, kind: 'f', art: 'lamp', path: 'lamp', thing: '조명', slug: 'home-decor-transactional-objet-vase', pick: 'Ilkwang Lighting', short: '일광전구', key: /스노우맨 ?8|SNOWMAN ?8/i },
  { id: 12, kind: 'f', art: 'pen', path: 'pen', thing: '펜', slug: 'pens-writing-instruments-make-gifts-ko', pick: '라미 사파리', key: /라미 사파리/ },
  { id: 13, kind: 'f', art: 'phones', path: 'headphones', thing: '헤드폰', slug: 'electronics-best-general', pick: '소니 WH-1000XM6', key: /WH-1000XM6/ },
  { id: 14, kind: 'f', art: 'towel', path: 'towels', thing: '수건', slug: 'home-bedding-transactional-towel', pick: '송월타월 집들이 스마일 타월 3입 선물세트', short: '송월 스마일 타월', key: /스마일 타[월올] 3입/ },
  { id: 15, kind: 'f', art: 'snack', path: 'snack-box', thing: '과자 세트', slug: 'snack-gift-set-brands', pick: '오리온', key: /오리온 종합\s?선물/ },
  { id: 16, kind: 'p', art: 'envelope', path: 'pocket-money', thing: '용돈', slug: 'products-best-general-2', pick: '용돈', at: 2.5, told: true },
];

// "선물"을 직접 물은 질문. 답이 받는 사람에 대해 되묻는지 셀 때 쓴다(asks.mjs).
// GIFTS 의 마사지기 두 질문은 선물 질문이 아니라서 넣지 않는다.
export const GIFT_QUESTIONS = [
  ...GIFTS.map((g) => g.slug).filter((s) => !s.startsWith('health-massage-')),
  'health-best-general-4', 'jewelry-pieces-make-gifts-ko', 'baby-clothing-best-baby-gift', 'premium-sake-gifts',
  'mens-bifold-wallets-gifts', 'food-spirits-best-gift', 'baby-dolls-transactional-character-figure',
  'rice-brands-gift-packaging', 'silk-pajamas-for-gifts',
];

// 가격을 찾으려고 더 보는 질문
const PRICE_QUESTIONS = ['noise-cancelling-headphones-available-ko', 'office-pens-best-general-2'];

export const ALL_QUESTIONS = [...new Set([...GIFTS.map((g) => g.slug), ...GIFT_QUESTIONS, ...PRICE_QUESTIONS])];

// 최근 4주 칸을 AI 여섯 곳 모두 더한다. 많이 나온 순, 같으면 평균 순위가 앞선 순(자체 계산).
function tally(result) {
  const names = new Map(result.entities.map((e) => [e.id, e.name]));
  const trials = new Map(), sum = new Map();
  for (const c of result.cells_4w.cells) {
    trials.set(c.model_id, Math.max(trials.get(c.model_id) || 0, c.trials));
    const s = sum.get(c.entity_id) || { name: names.get(c.entity_id), hit: 0, rank: 0 };
    s.hit += c.mentions;
    s.rank += (c.mean_rank || 0) * c.mentions;
    sum.set(c.entity_id, s);
  }
  return {
    of: [...trials.values()].reduce((a, b) => a + b, 0),
    list: [...sum.values()].filter((s) => s.name && s.hit > 0).sort((a, b) => b.hit - a.hit || a.rank / a.hit - b.rank / b.hit),
  };
}

// 답 원문에서 센 것도 다른 인형처럼 최근 4주를 더한다.
function tellTally(parents, id) {
  const last = parents.weeks.slice(-4), sum = (f) => last.reduce((n, w) => n + f(w), 0);
  return { of: sum((w) => w.of), hit: sum((w) => w.dolls[id]), week: last.at(-1).week };
}

// before: 지난번에 만든 목록. 새 숫자를 쓸 수 없는 선물은 지난 숫자를 그 주 이름과 함께 그대로 둔다.
export function countGifts(results, before, parents) {
  const notes = [];
  const gifts = GIFTS.map(({ id, kind, art, path, thing, slug, pick, short = pick, at, told }) => {
    if (told) return { id, kind, art, path, thing, slug, ask: parents.ask, short, ...tellTally(parents, id), at, told };
    const r = results.find((x) => x.question.slug === slug);
    const { of, list } = r ? tally(r) : { list: [] };
    if (list[0]?.name === pick) return { id, kind, art, path, thing, slug, ask: r.question.text, short, hit: list[0].hit, of, week: r.week_start };
    const old = before?.find((g) => g.id === id);
    notes.push(`${thing}: ${list.length ? `가장 많이 나온 이름이 "${list[0].name}"(으)로 바뀌었습니다. 답 원문을 읽고 gifts.mjs 와 prices.mjs 를 고쳐 주세요.` : '새 결과가 없습니다.'} ${old ? `지금은 ${old.week} 주 숫자를 그대로 둡니다.` : ''}`);
    return old;
  });
  return { gifts, notes };
}
