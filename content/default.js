/* =========================================================
   PaperPunch 콘텐츠 세트: default
   - paper-punch.html 을 열면 기본으로 이 파일을 불러옵니다.
   - 다른 세트는 content/<이름>.js 로 만들고 paper-punch.html?set=<이름> 으로 엽니다.
   - 설정 창: 화면에서 Shift+E (바꾼 값은 이 브라우저에 저장되어 다시 열어도 적용됨)

   items 항목에 쓸 수 있는 값 (모두 선택 사항, 최소 하나는 필요)
     text   큰 문구. 줄바꿈은 \n
     sub    작은 보조 문구
     image  이미지 경로(paper-punch.html 기준), URL, 또는 data URL
     alt    이미지 설명. 이미지를 불러오지 못하면 문구 대신 표시됩니다
     fit    'cover'   구멍을 가득 채움 (기본값, 사진에 적합)
            'contain' 이미지 전체가 보이게 (로고·아이콘에 적합)
     bg     구멍 안쪽 배경색 (예: '#ffe8a3')

   reveal   구멍 속에 보이는 방식
            'item'     구멍마다 항목의 이미지나 배경색이 보임 (기본값)
            'backdrop' 종이 뒤에 배경 이미지(backdrop) 한 장이 화면을 가득 채워 깔려 있고,
                       구멍을 뚫은 자리마다 그 위치의 배경이 보임. 문구는 구멍마다 항목대로 나오며
                       이미지 위에 흰 글자로 겹쳐짐. 항목의 image·fit·bg 는 쓰지 않음
   backdrop reveal 이 'backdrop' 일 때 깔리는 배경 이미지 (경로, URL, 또는 data URL)
            예시: content/backdrop.js (paper-punch.html?set=backdrop)
   backdropScale  배경 이미지 크기. 1 은 화면을 가득 채우는 크기 (기본값, 0.2~2)
                  1 보다 작으면 이미지가 더 넓게 보이고 남는 가장자리에는 bg 색이 보임.
                  1 보다 크면 화면 가운데를 중심으로 확대됨

   order  'sequence' 순서대로 (기본값)
          'shuffle'  섞어서, 한 바퀴를 다 돌 때까지 중복 없음
          'random'   매번 무작위 (바로 앞 항목은 피함)
   theme  모두 생략 가능
          paper   찢어지는 종이 색 (찢긴 단면은 이 색을 밝게 섞어서 자동으로 만듦)
          bg      구멍 속 바탕색
          ink     글자색 (음각일 때는 눌린 면에 옅게 섞임)
          inkSub  보조 글자색
          text    'deboss' 음각, 종이에 눌러 찍은 느낌 (기본값)
                  'print'  인쇄, 잉크로 찍은 느낌
   ========================================================= */
window.PAPER_CONTENT = {
  title: '어디든 찢어보세요',
  subtitle: 'Click anywhere to tear the paper',
  order: 'sequence',
  theme: { paper: '#c41a24', bg: '#f3efe8', ink: '#3b1216', inkSub: '#6b4a4c', text: 'deboss' },
  items: [
    { text: '안녕!',            sub: 'Hello there' },
    { text: '오늘도\n수고했어요', sub: 'You did great today' },
    { text: 'Surprise',         sub: '깜짝 메시지' },
    { text: '비밀\n발견!',       sub: 'You found a secret' },
    { text: '행운을\n빌어요',     sub: 'Good luck' },
    { text: '한 번 더?',         sub: 'Tear another one' },
  ],
};
