/* PaperPunch 콘텐츠 세트: backdrop
 * 배경 이미지 한 장 방식(reveal: 'backdrop')의 예시입니다. paper-punch.html?set=backdrop 으로 엽니다.
 * 종이 뒤에 backdrop 이미지가 화면을 가득 채워 깔려 있고, 구멍을 뚫은 자리마다 그 위치의 배경이 보입니다.
 * 문구는 구멍마다 항목대로 나옵니다. 항목 형식은 content/default.js 의 설명을 참고하세요. */
window.PAPER_CONTENT = {
  title: '밤하늘을 찾아보세요',
  subtitle: 'Tear to see the sky behind',
  order: 'sequence',
  reveal: 'backdrop',
  backdrop: 'images/example/night.svg',
  theme: { paper: '#e7e2d6', bg: '#1d2340' },
  items: [
    { text: '반짝',          sub: 'Twinkle' },
    { text: '별이\n보여요',   sub: 'I see the stars' },
    { text: '소원을\n빌어요', sub: 'Make a wish' },
    { text: '좋은 꿈',        sub: 'Sweet dreams' },
  ],
};
