// AI 답에 적힌 가격과 설명. 처음에는 답을 하나씩 읽고 아래 표에 골라 적었다.
//   node scripts/prices.mjs    표의 문장이 저장해 둔 GenRank 응답에 그대로 있는지 확인하고, 모두 있으면 data/prices.json 을 새로 만든다
// 새 주가 나오면 update.mjs 가 refreshPrices 로 같은 AI, 같은 질문의 새 답을 읽어 가격과 주를 바꾼다. 표는 상품을 바꿀 때만 고친다.
import { pathToFileURL } from 'node:url';
import { label } from './asks.mjs';
import { Stop, cached, writeData } from './genrank.mjs';
import { GIFTS } from './gifts.mjs';
import { readPrice } from './price-rule.mjs';

const AI = { claude: 'anthropic/claude-haiku-5.5', gemini: 'google/gemini-3.5-flash-lite', gpt: 'openai/gpt-6-luna', google: 'serpapi/google-ai-overview', naver: 'serpapi/naver-ai-mode', brief: 'serpapi/naver-ai-overview' };
const FIRST = '2026-12-27'; // 표를 고른 주

// said: [AI, 화면에 쓸 가격, 가장 싼 값(원), 답 원문, 질문(없으면 선물 질문), 주(없으면 FIRST)]
// why:  [AI, 답 원문 그대로, 질문, 주]
// any:  값이 정해져 있지 않다. 보내는 사람이 금액을 정한다.
// shop: 그 AI 답이 참고한 페이지 가운데 그 상품이나 브랜드의 판매 페이지. 없으면 쇼핑 검색으로 보낸다.
const TABLE = {
  0: { item: '정관장 에브리타임 밸런스 30포',
    said: [['claude', '67,500원', 67500, '정관장 홍삼정 에브리타임 밸런스 30포는 한 블로그 순위에서 효도 선물 1위로 꼽혔습니다(67,500원 기준', 'health-best-general-4']],
    why: ['naver', '휴대가 편한 홍삼 선물을 찾는다면 에브리타임이 잘 맞아요'] },
  1: { item: '설화수 윤조에센스',
    said: [['claude', '10만 원 중반대', 140000, '베스트셀러인 윤조 에센스는 10만 원 중반대 가격'], ['gpt', '14만 원', 140000, '각각 14만 원, 15만 원으로 안내돼', null, '2026-12-13']],
    why: ['gpt', '선물용 세트가 잘 갖춰져 있고, 부모님 세대에 익숙한 브랜드라 고르기 편합니다'] },
  2: { item: '풀리오 종아리 마사지기 V3',
    said: [['gpt', '149,000원', 149000, 'SSG 판매 페이지에는 약 14만 9천 원'], ['naver', '169,000원', 169000, '풀리오 V3 | 무선, 주무름·공기압·지압, 리모컨 | 169,000원']],
    why: ['gpt', '5단계 강도 조절, 3중 에어셀 구성입니다'],
    shop: ['풀리오 공식몰', 'https://puliodays.com/product/%ED%92%80%EB%A6%AC%EC%98%A4-%EC%A2%85%EC%95%84%EB%A6%AC-%EB%A7%88%EC%82%AC%EC%A7%80%EA%B8%B0-v3/143/category/1/display/2/?icid=MAIN.product_listmain_1'] },
  3: { item: '몬테스 알파 카베르네 소비뇽', search: 'web',
    said: [['claude', '3만 원대 중반', 34000, '3만 원대 중반: 몬테스 알파 카베르네 소비뇽'], ['naver', '3만 원대', 30000, '몬테스 알파 카베르네 소비뇽을 3만 원대로']],
    why: ['claude', '인지도가 높아 실패가 적은 선택으로 소개되어 있습니다'] },
  4: { item: '에르메스 트윌리',
    said: [['gemini', '30~40만 원대', 300000, "'트윌리'(약 30~40만 원"], ['brief', '30만 원대부터', 300000, '가늘고 긴 형태의 트윌리 스카프가 있으며, 30만 원대부터', null, '2026-12-20']],
    why: ['gemini', '예술 작품 같은 독창적인 패턴과 뛰어난 발색이 장점입니다'],
    shop: ['에르메스 공식몰', 'https://www.hermes.com/kr/ko/category/women/scarves-shawls-and-stoles/silk-scarves-and-accessories/'] },
  5: { item: '금옥당 수제 양갱 선물세트',
    said: [['google', '6구 25,300원', 25300, '6구 구성으로 금옥당 공식 온라인몰 기준 25,300원'], ['google', '16구 70,000원', 70000, '금옥당 공식 온라인몰 기준 70,000원']],
    why: ['google', '단맛이 은은하고 식감이 부드러워 어르신 간식으로 인기가 높습니다'],
    shop: ['금옥당 공식몰', 'https://guemokdang.com/shop'] },
  6: { item: '풀리오 목 어깨 두드림 마사지기 V3',
    said: [['claude', '12만 원 안팎', 120000, '12만 원 안팎의 고급 두드림 제품']],
    why: ['claude', '강한 자극을 원하는 분께 맞습니다'],
    shop: ['풀리오 공식몰', 'https://m.puliodays.com/category/%EB%AA%A9-%EC%96%B4%EA%B9%A8-%EB%A7%88%EC%82%AC%EC%A7%80%EA%B8%B0/60/'] },
  7: { item: '비비안 극세사 내의',
    said: [['naver', '68,000원', 68000, '비비안은 약 6만 8천 원']],
    shop: ['네이버 스마트스토어', 'https://smartstore.naver.com/vivienhayang/products/5786741530', 'p=5786741530'] },
  8: { item: '이솝 레저렉션 핸드 밤 75mL',
    said: [['gpt', '42,000원', 42000, '이솝 레저렉션 아로마틱 핸드 밤 75mL — 42,000원']],
    why: ['gpt', '시트러스·우디·허브 계열 향에 유분기 적은 사용감'],
    shop: ['이솝 공식몰', 'https://kr.aesop.com/kr/hand-body/hand-washes-balms/resurrection-aromatique-hand-balm/BM06.html'] },
  9: { item: '아이헤이트먼데이 양말', said: [],
    why: ['claude', '좌우 디자인이 다른 미스매치 양말이 대표 제품입니다'],
    shop: ['아이헤이트먼데이 공식몰', 'https://ihatemonday.co.kr/'] },
  10: { item: '페레로 로쉐 콜렉션 T24',
    said: [['naver', '24,900원', 24900, '페레로 로쉐 콜렉션 T24 | 24,900원']],
    why: ['naver', '24개입 구성으로, 여러 사람에게 나눠 줄 때 고르기 좋아요'],
    shop: ['네이버 스마트스토어', 'https://smartstore.naver.com/maeil_store/products/6050460350', 'p=6050460350'] },
  11: { item: '일광전구 스노우맨8',
    said: [['brief', '3만 원대', 30000, "'스노우맨8'은 3만원대"], ['gpt', '4만 원대', 40000, 'SNOWMAN8은 4만 원대']],
    why: ['brief', '다양한 컬러와 밝기 조절 기능이 있는 실용적인 선물입니다'] },
  12: { item: '라미 사파리 만년필',
    said: [['google', '2만~4만 원대', 20000, '라미 사파리 만년필: 2만~4만 원대', 'office-pens-best-general-2'], ['gemini', '4~5만 원대', 40000, '약 4~5만 원대', 'office-pens-best-general-2'], ['gpt', '공식몰 70,200원', 70200, '현재 7만 200원으로', null, '2026-12-13']],
    why: ['claude', '인체공학적인 그립과 튼튼한 바디가 장점으로 꼽힙니다', 'office-pens-best-general-2'],
    shop: ['라미 공식몰', 'https://lamyshop.kr/product/list.html?cate_no=564'] },
  13: { item: '소니 WH-1000XM6',
    said: [['gpt', '619,000원', 619000, '국내 소니 공식 가격은 61만 9천 원', 'noise-cancelling-headphones-available-ko']],
    why: ['gpt', '노이즈 캔슬링, 음질, 통화, 기능을 두루 갖춘 균형형 플래그십', 'noise-cancelling-headphones-available-ko'],
    shop: ['소니코리아', 'https://www.sony.co.kr/headphones/products/wh-1000xm6'] },
  14: { item: '송월 스마일 타월 3입 선물세트',
    said: [['google', '27,900원대', 27900, '마켓컬리 상품 페이지 기준 27,900원대']],
    why: ['google', '스마일 포인트 디자인이라 무난한 집들이 선물로 적합합니다'],
    shop: ['컬리', 'https://www.kurly.com/goods/5114650'] },
  15: { item: '오리온 종합선물세트', said: [],
    why: ['gemini', '초코파이, 포카칩, 꼬북칩, 홈런볼, 예스 등 국민 과자들로 알차게 구성되어 있습니다'] },
  16: { item: '용돈 봉투', any: true, said: [],
    why: ['gpt', '요즘 설문에서도 부모님 선물로는 현금 선호가 가장 높게 나타났어요', null, '2026-12-13'] },
};

const flat = (s) => String(s || '').replace(/\*\*/g, '').replace(/\\~/g, '~').replace(/[‘’]/g, "'").replace(/\s+/g, ' ');
const noUtm = (u) => u.replace(/[?&]utm_source=openai$/, '').replace(/([?&])utm_source=openai&/, '$1');

function build(weeks) {
  const answers = new Map(), cited = [], wrong = [];
  for (const r of weeks.flat()) for (const a of r.responses) {
    answers.set([r.question.slug, a.model_id, a.week_start].join('|'), flat(a.response_text));
    for (const c of a.citations || []) cited.push(noUtm(c.url));
  }
  const find = (g, ai, text, slug = null, week = null) => {
    const from = { ai: AI[ai], slug: slug || g.slug, week: week || FIRST };
    if (!answers.get([from.slug, from.ai, from.week].join('|'))?.includes(flat(text))) wrong.push(`${g.thing}: ${from.week} ${from.ai} 답(${from.slug})에 "${text}" 문장이 없습니다.`);
    return from;
  };
  const rows = GIFTS.map((g) => {
    const t = TABLE[g.id];
    const said = t.said.map(([ai, price, won, text, slug, week]) => ({ price, won, ...find(g, ai, text, slug, week) }));
    const why = t.why && { text: flat(t.why[1]), ...find(g, ...t.why) };
    if (t.shop && !cited.some((u) => (t.shop[2] ? u.includes(t.shop[2]) : u === t.shop[1]))) wrong.push(`${g.thing}: AI 가 참고한 페이지 목록에 ${t.shop[1]} 이(가) 없습니다.`);
    return { id: g.id, item: t.item, said, why, shop: t.shop && { name: t.shop[0], url: t.shop[1] }, web: t.search === 'web' || undefined, any: t.any };
  });
  if (wrong.length) throw new Stop(`data/prices.json 을 바꾸지 않았습니다.\n${wrong.join('\n')}`);
  return rows;
}

// 새 주의 답에서 가격을 다시 읽는다. 못 찾았거나 값이 크게 달라 다른 상품으로 보이면 지난 가격을 그 주 이름과 함께 둔다.
export function refreshPrices(results, before) {
  const answer = ({ slug, ai }, week) => results.find((r) => r.question.slug === slug)?.responses.find((a) => a.model_id === ai && a.week_start === week && a.status === 'ok')?.response_text;
  const latest = (slug) => results.find((r) => r.question.slug === slug)?.week_start;
  return before.map((row) => ({
    ...row,
    said: row.said.map((s) => {
      const week = latest(s.slug), text = week > s.week && answer(s, week);
      if (!text || /^\d+구 /.test(s.price)) return s; // "6구 25,300원"처럼 묶음이 여럿인 상품은 규칙으로 가리지 못한다
      const now = readPrice(text, GIFTS[row.id].key);
      return now && now.won > s.won * 0.6 && now.won < s.won * 1.7 ? { ...s, ...now, week } : s;
    }),
    why: row.why && (flat(answer(row.why, latest(row.why.slug))).includes(row.why.text) ? { ...row.why, week: latest(row.why.slug) } : row.why),
  }));
}

export const nameOf = (ai) => label(ai) || ai;

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    const rows = build(cached());
    writeData('prices', rows);
    console.log(`data/prices.json 을 만들었습니다. 가격 ${rows.filter((r) => r.said.length).length}개, 가격 없음 ${rows.filter((r) => !r.said.length).length}개, 판매 페이지 ${rows.filter((r) => r.shop).length}개`);
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    console.error(e.message);
    process.exitCode = 1;
  }
}
