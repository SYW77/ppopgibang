// "부모님 선물로 인기 있는 브랜드 추천해 줘"라는 한 질문에 AI 가 무엇을 권했는지 주마다 센다.
// 결과 화면의 "AI가 찍은 인형"과 /parents/ 페이지가 이 숫자를 쓴다.
//   node scripts/parents.mjs          용돈을 말한 답을 모두 보여 준다. 새 주에는 읽어 보고 규칙이 맞는지 확인한다
//   node scripts/parents.mjs --past   이 질문을 재기 시작한 주부터 지난 답을 받아 다시 센다
import { pathToFileURL } from 'node:url';
import { label } from './asks.mjs';
import { Stop, cachedWeeks, downloadWeek, measuredWeeks, readData, writeData } from './genrank.mjs';

const SLUG = 'products-best-general-2';

// 부모님이 받고 싶다고 답한 선물. 전국 20~60대 2,000명, 복수 응답.
export const SURVEY = { by: '롯데멤버스', when: '2025년 5월', cash: 70.8, food: 22.1, url: 'https://bravo.etoday.co.kr/view/atc_view/16296' };

const CASH = /용돈|현금/;
// 인형(gifts.mjs 의 id)마다 답에서 찾는 말
const DOLLS = {
  0: /홍삼|정관장/, 1: /화장품|설화수|스킨케어/, 2: /종아리|(발|다리) ?마사지/, 3: /와인/, 4: /스카프|머플러/, 5: /양갱/, 6: /목[·, ]{0,2}어깨/, 7: /내의|내복/, 16: CASH,
};
const FOOD = /홍삼|정관장|건강식품|건강기능식품|영양제/;
const plain = (t) => t.replace(/\(?\[[^\]]*\]\([^)]*\)\)?/g, '').replace(/^\[\d+\].*$/gm, ''); // 출처 주소와 제목은 답이 아니다

function countWeek(result, onCash) {
  const week = result.week_start, answers = result.responses.filter((x) => x.status === 'ok' && x.week_start === week).map((x) => ({ who: label(x.model_id) || x.model_id, text: plain(x.response_text) }));
  const many = (re) => answers.filter((a) => re.test(a.text)).length;
  const cash = answers.filter((a) => CASH.test(a.text)).map((a) => ({ ...a, at: a.text.search(CASH) / a.text.length }));
  for (const c of cash) onCash?.(week, c);
  return { week, of: answers.length, food: many(FOOD), cash: cash.length, late: cash.filter((c) => c.at > 0.5).length, dolls: Object.fromEntries(Object.entries(DOLLS).map(([id, re]) => [id, many(re)])) };
}

// before: 지난번까지 센 것. 새 주를 뒤에 붙인다.
export function countParents(results, before) {
  const r = results.find((x) => x.question.slug === SLUG);
  if (!r?.responses?.length) return before;
  const now = countWeek(r);
  if (!now.of) return before;
  return { slug: SLUG, ask: r.question.text, weeks: [...(before?.weeks || []).filter((w) => w.week !== now.week), now].sort((a, b) => a.week.localeCompare(b.week)) };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    if (process.argv[2] === '--past') {
      const have = new Set(cachedWeeks('parents').map((r) => r.week_start));
      for (const week of await measuredWeeks()) if (!have.has(week)) await downloadWeek('parents', SLUG, week);
      let all = null;
      for (const r of cachedWeeks('parents')) all = countParents([r], all);
      writeData('parents', all);
    }
    for (const r of cachedWeeks('parents')) countWeek(r, (week, { who, text, at }) => console.log(`${week} [${who}] ${Math.round(at * 100)}% ${text.slice(Math.max(0, text.search(CASH) - 60), text.search(CASH) + 60).replace(/\s+/g, ' ')}`));
    for (const w of readData('parents').weeks) console.log(JSON.stringify(w));
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    console.error(e.message);
    process.exitCode = 1;
  }
}
