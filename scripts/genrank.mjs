// GenRank API 를 부르고 응답을 .cache 에 저장하는 공통 부분. 키는 여기서만 읽고 어디에도 출력하지 않는다.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, '.cache');
const KEY_FILE = join(ROOT, '..', 'genrank.env');
const API = 'https://www.genrank.com/api/v2';

export class Stop extends Error {}

export const readData = (name) => JSON.parse(readFileSync(join(ROOT, 'data', `${name}.json`), 'utf8'));
export const writeData = (name, value) => writeFileSync(join(ROOT, 'data', `${name}.json`), JSON.stringify(value, null, 1) + '\n');

function readKey() {
  let key = process.env.GENRANK_API_KEY || '';
  if (!key && existsSync(KEY_FILE)) {
    const line = readFileSync(KEY_FILE, 'utf8').split(/\r?\n/).find((l) => /^\uFEFF?\s*GENRANK_API_KEY\s*=/.test(l));
    key = line ? line.slice(line.indexOf('=') + 1) : '';
  }
  key = key.trim().replace(/^["']|["']$/g, '').trim();
  if (!key) throw new Stop('키가 비어 있습니다. 환경 변수 GENRANK_API_KEY 에 키를 넣어 주세요.');
  if (!/^grk_[\x21-\x7e]+$/.test(key)) throw new Stop('키 모양이 다릅니다. grk_ 로 시작하는 한 줄이어야 합니다.');
  return key;
}

async function request(path) {
  const key = readKey();
  let res;
  try {
    res = await fetch(`${API}${path}&language=ko`, { headers: { Authorization: `Bearer ${key}` }, redirect: 'error', signal: AbortSignal.timeout(60000) });
  } catch (e) {
    throw new Stop(`GenRank 에 연결하지 못했습니다 (${e.name}).`);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const why = { 401: '키가 맞지 않거나 멈춘 키입니다.', 403: '이 키로는 볼 수 없는 자료입니다.', 429: '요청 한도를 넘었습니다.', 503: 'GenRank 가 지금 답하지 못합니다.' }[res.status] || '요청이 실패했습니다.';
    const wait = res.headers.get('retry-after');
    throw new Stop(`${why} [${res.status} ${body?.code || ''}]${wait ? ` ${wait}초 뒤에 다시 하세요.` : ''}`);
  }
  return { res, body };
}

// 측정이 끝난 가장 최근 주. 일요일에 재기 시작하고, completed 가 되면 숫자가 더 바뀌지 않는다.
export async function latestWeek() {
  const { body } = await request('/runs?weeks=4');
  const week = body?.runs?.filter((r) => r.status === 'completed').map((r) => r.week_start).sort().at(-1);
  if (!week) throw new Stop('측정이 끝난 주를 찾지 못했습니다.');
  return week;
}

// 질문은 한 번에 50개까지. 질문 하나가 하루 한도 한 번으로 세어진다.
export async function download(slugs) {
  const { res, body } = await request(`/questions/results?slugs=${slugs.join(',')}`);
  if (!Array.isArray(body?.results) || !body.results.length) throw new Stop('응답에 질문 결과가 없습니다.');
  const week = weekOf(body.results);
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(join(CACHE, `answers-${week}.json`), JSON.stringify(body));
  const left = (h) => res.headers.get(h) ?? '?';
  console.log(`받음: 질문 ${body.results.length}개, ${week} 주. 남은 한도: 오늘 ${left('x-quota-remaining')}, 이번 달 ${left('x-quota-month-remaining')}`);
  return body.results;
}

export const weekOf = (results) => results.map((r) => r.week_start).sort().at(-1);

// 질문 하나의 지난 주 답. 그 주에 재지 않은 질문이면 건너뛴다.
export async function measuredWeeks() {
  const { body } = await request('/runs?weeks=26');
  return [...new Set(body.runs.filter((r) => r.status === 'completed').map((r) => r.week_start))].sort();
}
export async function downloadWeek(name, slug, week) {
  const got = await request(`/questions/${slug}/results?week=${week}`).catch((e) => { if (e.message.includes('WEEK_NOT_MEASURED')) return null; throw e; });
  if (!got) return;
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(join(CACHE, `${name}-${week}.json`), JSON.stringify(got.body));
}
export const cachedWeeks = (name) => (existsSync(CACHE) ? readdirSync(CACHE) : []).filter((f) => new RegExp(`^${name}-\\d{4}-\\d\\d-\\d\\d\\.json$`).test(f)).sort().map((f) => JSON.parse(readFileSync(join(CACHE, f), 'utf8')));

// 저장해 둔 응답. 오래된 주부터.
export function cached() {
  const weeks = cachedWeeks('answers');
  if (!weeks.length) throw new Stop('저장해 둔 응답이 없습니다. 먼저 --force 로 받아 주세요.');
  return weeks.map((w) => w.results);
}
