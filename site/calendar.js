// 선물할 날 일주일 전 아침 9시에 해마다 알리는 달력 일정. 만들기와 결과 화면이 같이 쓴다.
const DAYS_BEFORE = 7;
const dayText = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일`;
const stamp = (d, time) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${time}`;

// more: 일정 설명에 더 적을 줄
function calendar(give, more) {
  const day = new Date(give);
  day.setDate(day.getDate() - DAYS_BEFORE);
  const name = `${receiver()} 선물 고르는 날`;
  const memo = [`${dayText(give)}에 줄 선물이에요.`, ...more, `새 뽑기방 보내기: ${location.origin}/`].join('\n');
  const from = stamp(day, '090000'), to = stamp(day, '093000');
  const google = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: name, details: memo, dates: `${from}/${to}`, ctz: 'Asia/Seoul', recur: 'RRULE:FREQ=YEARLY' });
  const safe = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  // 달력 파일은 한 줄을 75바이트로 접어야 한다. 한글은 3바이트라 24자마다 접는다.
  const fold = (s) => s.match(/.{1,24}/gu).join('\r\n ');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ppopgibang//KO', 'BEGIN:VEVENT', `UID:${from}-${Date.now()}@ppopgibang`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;TZID=Asia/Seoul:${from}`, `DTEND;TZID=Asia/Seoul:${to}`, 'RRULE:FREQ=YEARLY', fold(`SUMMARY:${safe(name)}`), fold(`DESCRIPTION:${safe(memo)}`),
    'BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${safe(name)}`), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  return { day, google, file: URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })) };
}

// box 안의 날짜 칸(dateHtml)에 움직임을 단다. 받는 사람이 바뀌면 다시 불러 일정 이름을 맞춘다.
function remind(box, more = []) {
  const input = box.querySelector('input'), out = box.querySelector('.out');
  input.oninput = () => {
    const give = new Date(input.value + 'T00:00');
    if (!input.value || Number.isNaN(give.getTime())) { out.replaceChildren(); return; }
    const { day, google, file } = calendar(give, more);
    const late = day < new Date().setHours(0, 0, 0, 0);
    out.replaceChildren(
      el('p', { role: 'status' }, late ? `이번에는 일주일이 안 남았어요. 다음 해부터 ${dayText(day)}마다 알려 줘요.` : `해마다 ${dayText(day)} 아침 9시에 알려 줘요.`),
      link(google, '구글 달력에 넣기', 'quiet'),
      el('a', { class: 'quiet', href: file, download: 'ppopgibang.ics' }, '아이폰·다른 달력에 넣기'));
  };
  input.oninput();
}
