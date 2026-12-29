// 답이 "받는 사람이 어떤 사람인지 알려 달라"고 되묻는지, 답의 어디쯤에서 묻는지 가린다.
// 세는 것: 관계, 나이, 성별, 취향, 평소 쓰는 것, 건강이나 피부처럼 받는 사람에 대한 것을 알려 달라는 말.
// 세지 않는 것: 예산·구매 방법·선물할 날만 묻는 말, "취향에 맞춰 고르세요" 같은 조언, 알려 달라는 말 없이 "더 좁혀 드릴 수 있어요"로 끝나는 말.
const plain = (t) => t.replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '').replace(/\[((?:[^\[\]]|\[[^\]]*\])*)\]\([^)]*\)/g, '$1');
const REQUEST = /(알려|말씀해)\s*(주시|주세|주실|주면|줘)/; // "안 알려주셔서"는 요청이 아니다
const PERSON = /받는\s*(분|사람|아기)|받으실|받을\s*분|대상|누구|취향|연령|나이|관계|성별|개월|관심사|체형|피부|건강|평소|좋아하|스타일|성향|경험/;

// 되물었으면 { said: 그 말, at: 답의 처음(0)부터 끝(1) 사이 자리 }, 아니면 null
export function asksAboutPerson(text) {
  const all = plain(text || '');
  let from = 0;
  const lines = all.split('\n').map((raw) => {
    const line = { text: raw.trim(), at: from + raw.length - raw.trimStart().length };
    from += raw.length + 1;
    return line;
  }).filter((l) => l.text);
  for (const [i, line] of lines.entries()) {
    const parts = line.text.split(/(?<=[가-힣)\]"”*][.!?])\s+/); // "vs." 에서 끊지 않는다
    let at = 0;
    for (const [j, part] of parts.entries()) {
      at = line.text.indexOf(part, at);
      if (!REQUEST.test(part)) continue;
      let said = part;
      // "아래를 알려주세요" 다음에 목록이 이어지면 목록까지 한 덩어리로 본다.
      if (j === parts.length - 1) {
        for (let k = i + 1; k < lines.length && /^([-*•]|\d+\.)\s/.test(lines[k].text); k++) said += ' ' + lines[k].text;
      }
      if (PERSON.test(said)) return { said, at: (line.at + at) / all.length };
    }
  }
  return null;
}
