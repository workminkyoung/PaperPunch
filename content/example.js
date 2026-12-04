/* PaperPunch 콘텐츠 세트: example
 * 이미지 항목을 쓰는 방법을 보여 주는 예시입니다. paper-punch.html?set=example 으로 엽니다.
 * 항목 형식은 content/default.js 의 설명을 참고하세요. */
window.PAPER_CONTENT = {
  title: '선물을 열어 보세요',
  subtitle: 'Tear to reveal',
  order: 'sequence',
  theme: { bg: '#fbf7f0' },
  items: [
    // 이미지만: 구멍을 가득 채움
    { image: 'images/example/sunset.svg', alt: '노을 풍경' },
    // 이미지 위에 문구를 겹침
    { image: 'images/example/sunset.svg', text: '오늘의\n하늘', sub: 'Sky of the day' },
    // 이미지 전체가 보이게 + 구멍 배경색
    { image: 'images/example/gift.svg', alt: '선물 상자', fit: 'contain', bg: '#ffe9b8' },
    // 이미지 아래에 문구
    { image: 'images/example/gift.svg', text: '선물 도착', sub: 'A gift for you', fit: 'contain' },
    // 문구만
    { text: '문구만\n있는 항목', sub: 'Text only' },
  ],
};
