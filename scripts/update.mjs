// 새 주의 GenRank 측정이 끝났으면 받아서 data/ 와 site/ 를 새로 만든다. 새 주가 없으면 그대로 끝난다.
//   node scripts/update.mjs             평소에 쓰는 방법. .github/workflows/weekly.yml 이 날마다 돌린다
//   node scripts/update.mjs --force     새 주가 아니어도 다시 받는다
//   node scripts/update.mjs --cached    저장해 둔 응답으로 다시 만든다 (요청을 쓰지 않는다)
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { countAsks } from './asks.mjs';
import { ROOT, Stop, cached, download, latestWeek, readData, weekOf, writeData } from './genrank.mjs';
import { ALL_QUESTIONS, countGifts } from './gifts.mjs';
import { buildPages } from './pages.mjs';
import { countParents } from './parents.mjs';
import { refreshPrices } from './prices.mjs';

const args = new Set(process.argv.slice(2));

try {
  const before = existsSync(join(ROOT, 'data', 'gifts.json')) ? readData('gifts') : null;
  let weeks;
  if (args.has('--cached')) weeks = cached();
  else {
    const week = await latestWeek();
    if (before?.week === week && !args.has('--force')) { console.log(`새 주가 없습니다. 지금 자료가 가장 최근인 ${week} 주입니다.`); process.exit(); }
    weeks = [await download(ALL_QUESTIONS)];
  }
  const results = weeks.at(-1);
  let asks = existsSync(join(ROOT, 'data', 'asks.json')) ? readData('asks') : null;
  let parents = readData('parents');
  for (const w of weeks) { asks = countAsks(w, asks); parents = countParents(w, parents); }
  const { gifts, notes } = countGifts(results, before?.gifts, parents);
  const prices = refreshPrices(results, readData('prices'));
  const at = asks.weeks.flatMap((w) => w.at);
  if (at.filter((x) => x > 50).length < at.length * 0.9) notes.push('답의 앞쪽에서 되물은 답이 열에 하나를 넘었습니다. "누구 줄 건지는 나중에 물어요"와 "먼저 물은 답은 몇 개뿐"이라는 제목이 아직 맞는지 pages.mjs 의 HEADLINE 과 askFirst 를 확인해 주세요.');

  // 모두 만든 다음에 한꺼번에 쓴다. 하나라도 실패하면 지난 자료가 그대로 남는다.
  writeData('gifts', { week: weekOf(results), gifts });
  writeData('asks', asks);
  writeData('parents', parents);
  writeData('prices', prices);
  console.log(`${weekOf(results)} 주 자료로 페이지 ${buildPages()}개를 만들었습니다.`);
  for (const n of notes) console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : '확인: '}${n}`);
} catch (e) {
  if (!(e instanceof Stop)) throw e;
  console.error(e.message);
  process.exitCode = 1;
}
