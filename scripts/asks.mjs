// 선물 질문에 AI 가 "받는 사람이 어떤 사람인지" 되물은 답을 센다. 규칙은 asks-rule.mjs 에 있다.
//   node scripts/asks.mjs    가장 최근 주에 센 문장을 모두 보여 준다. 새 주에는 읽어 보고 규칙이 맞는지 확인한다
// 2026-12-27 주의 답 138개는 직접 읽어 규칙과 모두 같음을 확인했다.
// 한 번도 되묻지 않은 것으로 나온 Gemini 와 네이버 AI 브리핑은 4주치 136개에서 물음과 부탁의 말을 모두 찾아 확인했다.
import { pathToFileURL } from 'node:url';
import { asksAboutPerson } from './asks-rule.mjs';
import { Stop, cached, weekOf } from './genrank.mjs';
import { GIFT_QUESTIONS } from './gifts.mjs';

const WEEKS = 4;
// GenRank 화면에서 쓰는 이름. 새 AI 가 들어오면 API 이름을 그대로 쓴다.
const LABEL = [[/^anthropic\//, 'Claude'], [/^openai\//, 'ChatGPT'], [/^google\/gemini/, 'Gemini'], [/google-ai-overview$/, '구글 AI 개요'], [/naver-ai-mode$/, '네이버 AI탭'], [/naver-ai-overview$/, '네이버 AI 브리핑']];
export const label = (id) => LABEL.find(([re]) => re.test(id))?.[1];

// 한 주를 센다. at 은 되물은 말이 답의 몇 % 자리에 있었는지.
function countWeek(results, onAsk) {
  const week = weekOf(results);
  const models = new Map(), questions = [], samples = [], at = [];
  for (const r of results) {
    if (!GIFT_QUESTIONS.includes(r.question.slug) || r.week_start !== week || r.question.status !== 'active') continue;
    questions.push({ slug: r.question.slug, ask: r.question.text });
    for (const x of r.responses) {
      if (x.status !== 'ok' || x.week_start !== week) continue;
      const name = r.models.find((m) => m.model_id === x.model_id)?.name || x.model_id;
      const m = models.get(x.model_id) || { label: label(x.model_id) || name, name, asked: 0, of: 0 };
      models.set(x.model_id, m);
      m.of += 1;
      const ask = asksAboutPerson(x.response_text);
      if (!ask) continue;
      m.asked += 1;
      at.push(Math.round(ask.at * 100));
      samples.push({ said: ask.said, slug: r.question.slug });
      onAsk?.(m.label, r.question.text, ask);
    }
  }
  const list = [...models.values()].sort((a, b) => b.asked - a.asked);
  const of = list.reduce((n, m) => n + m.of, 0);
  if (!of || !at.length) throw new Stop(`${week} 주에 셀 답이 없습니다.`);
  return { tally: { week, of, at: at.sort((a, b) => a - b), by: Object.fromEntries(list.map((m) => [m.label, [m.asked, m.of]])) }, models: list, questions, samples };
}

// 화면에 보여 줄 예: 마크다운이 없는 짧은 한 문장 가운데 가장 자주 나온 것
function pickSample(samples) {
  const often = (t) => samples.filter((s) => s.said === t).length;
  return samples.filter((s) => /^[^*:\[\]]{12,60}\?$/.test(s.said)).sort((a, b) => often(b.said) - often(a.said) || a.said.length - b.said.length)[0];
}

// before: 지난번까지 센 것. 새 주를 붙이고 최근 4주만 남긴다.
export function countAsks(results, before) {
  const { tally, models, questions, samples } = countWeek(results);
  const weeks = [...(before?.weeks || []).filter((w) => w.week !== tally.week), tally].sort((a, b) => a.week.localeCompare(b.week)).slice(-WEEKS);
  return { weeks, models, sample: pickSample(samples) || before?.sample, questions };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  countWeek(cached().at(-1), (who, question, { said, at }) => console.log(`[${who}] ${question} (${Math.round(at * 100)}%)\n    ${said.slice(0, 200)}`));
}
