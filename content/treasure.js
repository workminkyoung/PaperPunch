/* PaperPunch 콘텐츠 세트: treasure
 * 보물찾기 예시입니다. paper-punch.html?set=treasure 로 엽니다.
 * 배경 이미지 한 장 방식(reveal: 'backdrop')에서 배경 이미지 위 정한 자리에 보물을 숨겨 두고,
 * 그 자리를 뚫으면 '찾았다!' 팝업과 종이 빵빠레가 나옵니다. '다시 붙이기'를 누르면 보물이 다시 숨겨집니다.
 *
 * treasures 항목에 쓸 수 있는 값
 *   image  보물 이미지 (경로, URL, 또는 data URL). 생략하면 기본 별
 *   name   찾았을 때 팝업에 함께 보여 줄 이름 (선택)
 *   x, y   보물 가운데의 위치. 배경 이미지의 왼쪽 위가 (0, 0), 오른쪽 아래가 (1, 1)
 *   size   보물 너비. 배경 이미지 너비 대비 비율 (0.02~0.4, 기본 0.07)
 * 위치는 화면이 아니라 배경 이미지 기준이라, 배경 그림의 같은 자리에 붙어 있습니다.
 * 다만 배경 이미지는 화면을 가득 채우도록 잘리므로, 세로로 긴 화면에서는 가장자리 쪽 보물이 화면 밖에 놓일 수 있습니다.
 * 설정 창(Shift+E) → 보물찾기 → '위치 정하기'에서 화면 위의 보물을 끌어서 옮길 수 있습니다.
 *
 * 보물이 없는 구멍에는 items 문구가 순서대로 나옵니다 (보물을 찾은 구멍에는 문구를 넣지 않음).
 * 그 밖의 항목 형식은 content/default.js 의 설명을 참고하세요. */
window.PAPER_CONTENT = {
  title: '보물을 찾아보세요',
  subtitle: 'Find the hidden treasures',
  order: 'shuffle',
  reveal: 'backdrop',
  backdrop: 'images/example/night.svg',
  theme: { paper: '#e7e2d6', bg: '#1d2340' },
  treasures: [
    { name: '반짝이는 별', x: 0.41, y: 0.36, size: 0.07 },
    { name: '황금 열쇠', image: 'images/example/key.svg', x: 0.6, y: 0.58, size: 0.1 },
    { name: '선물 상자', image: 'images/example/gift.svg', x: 0.45, y: 0.84, size: 0.08 },
  ],
  items: [
    { text: '여긴\n없어요', sub: 'Nothing here' },
    { text: '조금 더!', sub: 'Keep looking' },
    { text: '다른 곳은\n어때요?', sub: 'Try somewhere else' },
    { text: '꽝!', sub: 'Miss' },
  ],
};
