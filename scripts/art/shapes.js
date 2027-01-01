// 인형 17개의 모양. 80x80 칸에 바닥(y=78)을 맞춰 그린다. felt.js 가 이 모양에 천과 실밥을 입힌다.
// 얼굴은 두 눈의 자리만 정한다. 눈, 볼, 입은 felt.js 가 그린다.
const dollFace = (x, y, s = 1) => `<g><circle cx="${x - 8 * s}" cy="${y}"/><circle cx="${x + 8 * s}" cy="${y}"/></g>`;

const DOLL_ART = {
  ginseng: `
    <path d="M40 17 C35 5 25 3 19 7 C24 15 32 18 40 17Z" fill="#4E8A6B"/>
    <path d="M40 17 C45 5 55 3 61 7 C56 15 48 18 40 17Z" fill="#5E9E7C"/>
    <path d="M40 15 C28 15 23 26 24 37 C16 37 9 42 7 49 C6 54 12 55 14 51 C16 47 21 46 25 47
      C24 55 19 61 15 69 C13 75 20 78 23 73 C27 66 31 62 34 61 L33 73 C33 79 39 79 40 73
      C41 79 47 79 47 73 L46 61 C49 62 53 66 57 73 C60 78 67 75 65 69 C61 61 56 55 55 47
      C59 46 64 47 66 51 C68 55 74 54 73 49 C71 42 64 37 56 37 C57 26 52 15 40 15Z" fill="#D98A5B"/>
    <path d="M31 24 q5 -3 9 -2 M47 52 q-5 3 -9 2" fill="none" stroke-width="2"/>
    ${dollFace(40, 35)}`,
  cream: `
    <path d="M27 12 h26 a4 4 0 0 1 4 4 v14 h-34 v-14 a4 4 0 0 1 4 -4Z" fill="#F7EEDC"/>
    <path d="M24 23 h32" fill="none" stroke-width="2"/>
    <path d="M24 30 h32 c9 3 13 11 13 22 c0 16 -6 26 -17 26 h-24 c-11 0 -17 -10 -17 -26 c0 -11 4 -19 13 -22Z" fill="#EBA33A"/>
    <path d="M20 44 c1 -5 4 -8 8 -9" fill="none" stroke="#FBE3B4" stroke-width="3.4"/>
    ${dollFace(40, 54, 1.1)}`,
  boot: `
    <path d="M25 9 h28 c5 0 7 4 6 9 l-3 27 c1 6 5 8 10 12 c8 7 5 21 -5 21 h-31 c-7 0 -10 -4 -10 -11 v-50 c0 -5 1 -8 5 -8Z" fill="#7FA6D9"/>
    <path d="M20 21 h38 M20 35 h37" fill="none" stroke="#F7EEDC" stroke-width="5"/>
    <path d="M20 18 h39 M20 24 h38 M20 32 h37 M20 38 h37" fill="none" stroke-width="1.8"/>
    ${dollFace(40, 57)}`,
  scarf: `
    <path d="M44 34 L52 72 l13 -3 L58 28Z" fill="#3F7F66"/>
    <path d="M54 72 l1 5 M58.500 71 l1 5 M63 70 l1 5" fill="none" stroke-width="2.4"/>
    <path d="M20 30 L15 70 L34 72 L40 34Z" fill="#569A7E"/>
    <path d="M17 71 l-1 6 M22 72 l-.5 6 M27 72 v6 M32 72 l.5 6" fill="none" stroke-width="2.4"/>
    <path d="M18 54 l19 2 M16.500 62 l19 2 M50 56 l13 -3" fill="none" stroke="#F2C76B" stroke-width="3"/>
    <path d="M40 7 C22 7 11 13 11 24 C11 37 24 43 40 43 C56 43 69 37 69 24 C69 13 58 7 40 7Z" fill="#6DB295"/>
    <path d="M40 7 C26 7 18 11 18 16 C18 21 28 23 40 23 C52 23 62 21 62 16 C62 11 54 7 40 7Z" fill="#2B5A48"/>
    <path d="M17 34 l5 -11 M63 34 l-5 -11" fill="none" stroke="#F2C76B" stroke-width="3"/>
    ${dollFace(40, 31, .95)}`,
  inner: `
    <path d="M28 12 C23 14 17 17 14 22 L4 52 C3 55 5 57 8 58 L15 60 L22 46 L22 72 C22 76 24 78 28 78 L52 78 C56 78 58 76 58 72 L58 46 L65 60 L72 58 C75 57 77 55 76 52 L66 22 C63 17 57 14 52 12 C48 19 32 19 28 12Z" fill="#D9483B"/>
    <path d="M5 51 l11 4 M75 51 l-11 4 M23 70 h34" fill="none" stroke="#F7EEDC" stroke-width="3"/>
    <path d="M40 18 v12" fill="none" stroke-width="2"/>
    <circle cx="40" cy="22" r="1.8" fill="#F7EEDC"/><circle cx="40" cy="28" r="1.8" fill="#F7EEDC"/>
    ${dollFace(40, 45)}`,
  neck: `
    <path d="M13 20 C6 38 8 66 22 75 C33 81 37 69 33 58 C29 46 32 40 40 40 C48 40 51 46 47 58 C43 69 47 81 58 75 C72 66 74 38 67 20 C61 5 19 5 13 20Z" fill="#EFA79C"/>
    <circle cx="22" cy="60" r="4.6" fill="#F7EEDC"/>
    <circle cx="58" cy="60" r="4.6" fill="#F7EEDC"/>
    ${dollFace(40, 24, 1.05)}`,
  wine: `
    <path d="M32 6 h16 v18 c0 8 12 9 12 22 v26 c0 4 -2 6 -6 6 h-28 c-4 0 -6 -2 -6 -6 v-26 c0 -13 12 -14 12 -22Z" fill="#7A2E45"/>
    <path d="M32 6 h16 v12 h-16Z" fill="#E3B04B"/>
    <path d="M20 45 h40 v23 h-40Z" fill="#F7EEDC"/>
    ${dollFace(40, 54)}`,
  yanggaeng: `
    <path d="M8 40 L22 24 H74 L66 40Z" fill="#A5654F"/>
    <path d="M66 40 L74 24 V60 L66 78Z" fill="#5C2F26"/>
    <path d="M12 40 H66 V78 H12 C9 78 7 76 7 73 V45 C7 42 9 40 12 40Z" fill="#874A3B"/>
    <ellipse cx="32" cy="32" rx="6" ry="3.6" fill="#F0C56A"/>
    <ellipse cx="54" cy="31" rx="6" ry="3.6" fill="#F0C56A"/>
    ${dollFace(37, 57, 1.05)}`,
  tube: `
    <path d="M27 62 h26 v12 c0 3 -1 4 -4 4 h-18 c-3 0 -4 -1 -4 -4Z" fill="#F7EEDC"/>
    <path d="M17 13 h46 l-7 49 h-32Z" fill="#EFA79C"/>
    <path d="M15 5 h50 v9 h-50Z" fill="#D98476"/>
    <path d="M24 6 v7 M32 6 v7 M40 6 v7 M48 6 v7 M56 6 v7" fill="none" stroke-width="1.8"/>
    ${dollFace(40, 36, 1.05)}`,
  sock: `
    <path d="M30 6 h28 c3 0 4 2 4 5 v36 c0 6 -3 10 -8 13 l-22 15 c-8 6 -20 4 -23 -5 c-2 -8 3 -13 9 -17 c6 -4 8 -8 8 -14 v-28 c0 -3 1 -5 4 -5Z" fill="#F5CE55"/>
    <path d="M10 73 c-4 -9 1 -16 8 -20 c6 5 9 13 7 24 c-7 3 -12 1 -15 -4Z" fill="#E2582B"/>
    <path d="M62 38 c-9 1 -13 8 -10 23 c7 -4 10 -8 10 -14Z" fill="#E2582B"/>
    <path d="M26 17 h36" fill="none" stroke-width="2.4"/>
    <path d="M34 7 v9 M42 7 v9 M50 7 v9" fill="none" stroke-width="1.8"/>
    ${dollFace(41, 32, .95)}`,
  choco: `
    <path d="M40 6 C58 6 68 18 68 35 C68 54 57 64 40 64 C23 64 12 54 12 35 C12 18 22 6 40 6Z" fill="#E3B04B"/>
    <path d="M22 19 l7 5 M40 10 l-2 8 M57 18 l-7 6 M64 32 l-6 1 M17 33 l5 1" fill="none" stroke="#FBE3B4" stroke-width="3"/>
    <path d="M8 50 l7 5 l6 -5 l6 6 l6 -5 l7 6 l7 -6 l6 5 l6 -6 l6 5 l7 -5 l-8 25 c-1 2 -2 3 -5 3 h-38 c-3 0 -4 -1 -5 -3Z" fill="#7B4436"/>
    <path d="M22 61 l4 16 M34 62 l2 16 M46 62 l-2 16 M58 61 l-4 16" fill="none" stroke-width="1.8"/>
    ${dollFace(40, 37, 1.1)}`,
  lamp: `
    <path d="M34 40 h12 v28 h-12Z" fill="#F7EEDC"/>
    <path d="M24 68 h32 c4 0 5 3 5 5 v5 h-42 v-5 c0 -2 1 -5 5 -5Z" fill="#E2582B"/>
    <path d="M56 42 v13" fill="none" stroke-width="2.2"/>
    <circle cx="56" cy="57" r="2.6" fill="#E2582B"/>
    <path d="M40 6 C58 6 73 18 73 38 C73 42 71 43 68 43 H12 C9 43 7 42 7 38 C7 18 22 6 40 6Z" fill="#F7D46B"/>
    <path d="M16 31 C18 21 25 15 32 13" fill="none" stroke="#FFF3CF" stroke-width="3.6"/>
    ${dollFace(41, 28, 1.05)}`,
  pen: `
    <path d="M27 52 h26 l-13 26Z" fill="#F7EEDC"/>
    <path d="M40 60 v14" fill="none" stroke-width="2"/>
    <path d="M25 13 c0 -5 3 -8 8 -8 h14 c5 0 8 3 8 8 v39 c0 3 -1 4 -4 4 h-22 c-3 0 -4 -1 -4 -4Z" fill="#4F86C6"/>
    <path d="M25 24 h30" fill="none" stroke-width="2.4"/>
    <path d="M55 11 h4 c3 0 4 1 4 4 v20 c0 3 -5 3 -5 0 v-16 h-3Z" fill="#F7EEDC"/>
    ${dollFace(40, 38, .85)}`,
  phones: `
    <path d="M27 40 C20 2 66 -2 68 44" fill="none" stroke-width="12"/>
    <path d="M27 40 C20 2 66 -2 68 44" fill="none" stroke="#5B6E96" stroke-width="6"/>
    <ellipse cx="66" cy="54" rx="9" ry="16" fill="#3E4C6C"/>
    <circle cx="34" cy="54" r="24" fill="#5B6E96"/>
    <circle cx="34" cy="54" r="17.500" fill="#DCE2EF"/>
    ${dollFace(34, 53, .95)}`,
  towel: `
    <path d="M15 14 h50 c6 0 8 3 8 8 s-2 8 -8 8 h-50 c-6 0 -8 -3 -8 -8 s2 -8 8 -8Z" fill="#F08A76"/>
    <path d="M13 56 h54 c6 0 9 4 9 11 s-3 11 -9 11 h-54 c-6 0 -9 -4 -9 -11 s3 -11 9 -11Z" fill="#7FA6D9"/>
    <path d="M14 30 h52 c6 0 9 5 9 13 s-3 13 -9 13 h-52 c-6 0 -9 -5 -9 -13 s3 -13 9 -13Z" fill="#F7EEDC"/>
    <path d="M14 22 h40 M14 67 h42" fill="none" stroke-width="2"/>
    ${dollFace(40, 41, 1.05)}`,
  snack: `
    <path d="M14 8 l5 -3 l5 3 l5 -3 l6 3 l5 -3 l5 3 l6 -3 l5 3 l5 -3 l5 3 C62 22 62 34 65 45 C67 56 68 65 67 75 l-5 3 l-6 -3 l-5 3 l-6 -3 l-5 3 l-5 -3 l-6 3 l-5 -3 l-6 3 l-5 -3 C12 65 13 56 15 45 C18 34 18 22 14 8Z" fill="#E2582B"/>
    <path d="M18 14 h44 M15 69 h50" fill="none" stroke-width="2"/>
    <circle cx="40" cy="42" r="19" fill="#F7D46B"/>
    ${dollFace(40, 41, .95)}`,
  envelope: `
    <path d="M30 5 L62 9 L58 44 L26 40Z" fill="#E9B94E"/>
    <path d="M18 8 L50 4 L54 42 L22 44Z" fill="#F5D27A"/>
    <circle cx="35" cy="18" r="7.5" fill="#FBE9BE"/>
    <path d="M12 27 h56 c4 0 5 2 5 5 v41 c0 4 -2 5 -5 5 h-56 c-3 0 -5 -1 -5 -5 v-41 c0 -3 1 -5 5 -5Z" fill="#F7EEDC"/>
    <path d="M9 28 h62 L46 48 c-4 3 -8 3 -12 0Z" fill="#E25B4A"/>
    <circle cx="40" cy="47" r="5" fill="#F0C56A"/>
    ${dollFace(40, 62, 1.05)}`,
};
