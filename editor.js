/* =========================================================
   PaperPunch 설정 창
   - 화면에서 Shift+E 를 누르면 불러옵니다. (예전 주소 paper-punch.html?edit 도 그대로 동작)
   - 바꾼 값은 바로 화면에 반영되고, 이 브라우저(IndexedDB)에 자동 저장됩니다.
     페이지를 다시 열면 paper-punch.html 이 저장된 값을 먼저 적용하므로 ?edit 없이도 유지됩니다.
     · 콘텐츠(문구·이미지·색): 세트별 초안 ('set:<세트 이름>')
     · 동작(구멍 크기·소리): 모든 세트 공통 ('config', 기본값과 다른 값만)
   - "내보내기"로 content/<세트 이름>.js 파일을 만들면 다른 기기에서도 그대로 쓸 수 있습니다.
     추가한 이미지 파일은 크기를 줄여서(긴 변 800px, 배경 이미지는 2400px) 내보내는 파일 안에 함께 들어갑니다.
   - '구멍 속 표현'을 '배경 이미지 한 장'으로 바꾸면 항목 카드에서 이미지·구멍 배경색 칸을 숨깁니다.
     값은 지우지 않으므로 '항목마다'로 되돌리면 그대로 다시 쓰입니다.
     이 방식에서는 '배경 이미지 크기'로 배경 이미지를 줄이거나 늘릴 수 있습니다 (100% = 화면 가득).
   - 보물찾기(배경 이미지 한 장 방식에서만): 배경 이미지 위에 보물을 숨겨 둡니다.
     '위치 정하기'를 누르면 종이가 옅어지고 배경과 보물이 보이며, 화면의 보물을 끌어서 옮기거나
     휠로 크기를 바꿀 수 있습니다. 보물을 고른 뒤 빈 곳을 누르면 그 자리로 옮기고, 방향키로 1px(Shift: 10px)씩 옮깁니다.
     보물 이미지는 긴 변 600px로 줄여서 내보내는 파일 안에 함께 들어갑니다.
   ========================================================= */
(() => {
'use strict';
const PT = window.paperTear;
if (!PT || window.paperEditor) return;

const MAX_IMG = 800;                          // 내장 이미지의 긴 변 최대 크기(px)
const MAX_BACKDROP = 2400;                    // 배경 이미지는 화면 전체에 깔리므로 더 크게 보관
const BS = PT.backdropScaleLimits || [0.2, 2]; // 배경 이미지 크기 범위 (1 = 화면을 가득 채우는 크기)
const MAX_TREASURE = 600;                     // 보물 이미지의 긴 변 최대 크기(px)
const TS = PT.treasureSizeLimits || [0.02, 0.4]; // 보물 너비 범위 (배경 이미지 너비 대비)
const NAME_RE = /^[\p{L}\p{N}_-]{1,64}$/u;
const DRAFT_KEY = 'set:' + PT.setName;
const CONFIG_KEY = 'config';
const CONFIG_NUMS = ['holeScale', 'minHole', 'maxHole'];
const store = PT.store;                       // paper-punch.html 과 같은 저장소 (시작할 때 저장된 값을 읽음)

let draft = PT.normalize(PT.baseContent, true);
let exportName = PT.setName;
let pickTarget = null;                        // 파일 선택 창에서 고른 이미지를 넣을 항목 id
let applyT = 0, saveT = 0, cfgT = 0;

/* ---------------- 유틸 ---------------- */
const $ = (root, sel) => root.querySelector(sel);
const newItem = p => Object.assign(
  { id: 'i' + Math.random().toString(36).slice(2, 10), text: '', sub: '', image: '', alt: '', fit: 'cover', bg: '' }, p);
const hasText = it => !!(it.text.trim() || it.sub.trim());
const hasContent = it => hasText(it) || !!it.image;
const shared = () => draft.reveal === 'backdrop';   // 배경 이미지 한 장 방식
const isData = s => /^data:/i.test(s);
const kb = s => Math.max(1, Math.round(s.length * 0.75 / 1024));
const baseName = n => n.replace(/\.[^.]+$/, '');
const itemOf = id => draft.items.find(x => x.id === id);
const newTreasure = p => Object.assign(
  { id: 't' + Math.random().toString(36).slice(2, 10), image: '', name: '', x: 0.5, y: 0.5, size: 0.07 }, p);
const treasureOf = id => draft.treasures.find(x => x.id === id);
const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const round4 = v => Math.round(v * 10000) / 10000;
const pct = v => `${Math.round(v * 100)}%`;
function when(t) {
  const d = new Date(t), now = new Date();
  const hm = d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === now.toDateString() ? hm : `${d.getMonth() + 1}월 ${d.getDate()}일 ${hm}`;
}
const colorCtx = document.createElement('canvas').getContext('2d');
function toHex(v, fallback) {
  if (!v) return fallback;
  colorCtx.fillStyle = '#000'; colorCtx.fillStyle = v;
  return /^#[0-9a-f]{6}$/i.test(colorCtx.fillStyle) ? colorCtx.fillStyle : fallback;
}

/* ---------------- 스타일 ---------------- */
const style = document.createElement('style');
style.textContent = `
#pp-editor{
  position:fixed;top:0;right:0;bottom:0;width:384px;max-width:100vw;z-index:30;
  display:flex;flex-direction:column;color:#1d1d1f;font-size:13px;line-height:1.4;
  background:rgba(250,250,248,.95);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);
  border-left:1px solid rgba(0,0,0,.08);box-shadow:-8px 0 32px rgba(0,0,0,.10);
}
#pp-editor[hidden],#pp-editor [hidden]{display:none!important}
#pp-editor *{box-sizing:border-box}
#pp-editor .pe-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px 8px}
#pp-editor .pe-head strong{font-size:15px;letter-spacing:-.01em}
#pp-editor .pe-scroll{flex:1;overflow-y:auto;padding:0 16px 16px;overscroll-behavior:contain}
#pp-editor .pe-sec{display:grid;gap:10px;padding:12px 0;border-top:1px solid rgba(0,0,0,.07)}
#pp-editor .pe-sec:first-child{border-top:0}
#pp-editor .pe-sec-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
#pp-editor .pe-hint{color:#86868b;font-size:12px}
#pp-editor .pe-field{display:grid;gap:4px;min-width:0}
#pp-editor .pe-field>span{font-size:12px;font-weight:600;color:#6e6e73}
#pp-editor input:not([type]),#pp-editor input[type=number],#pp-editor textarea,#pp-editor select{
  width:100%;min-width:0;font:inherit;color:inherit;padding:7px 9px;border-radius:8px;
  border:1px solid rgba(0,0,0,.12);background:#fff;outline:none;
}
#pp-editor textarea{resize:vertical;min-height:52px}
#pp-editor input:focus,#pp-editor textarea:focus,#pp-editor select:focus{border-color:#4a6cf7;box-shadow:0 0 0 3px rgba(74,108,247,.18)}
#pp-editor input.invalid{border-color:#d93025}
#pp-editor button{
  font:inherit;font-size:12px;font-weight:600;color:#222;white-space:nowrap;cursor:pointer;
  padding:6px 10px;border-radius:8px;border:1px solid rgba(0,0,0,.12);background:#fff;
}
#pp-editor button:hover:not(:disabled){background:#f1f1ef}
#pp-editor button:disabled{opacity:.35;cursor:default}
#pp-editor button:focus-visible{outline:2px solid #4a6cf7;outline-offset:1px}
#pp-editor .pe-icon{padding:6px 8px;min-width:30px}
#pp-editor .pe-primary{background:#1d1d1f;color:#fff;border-color:#1d1d1f}
#pp-editor .pe-primary:hover:not(:disabled){background:#000}
#pp-editor .pe-row{display:flex;gap:6px;align-items:center;min-width:0}
#pp-editor .pe-row>input:not([type=color]){flex:1}
#pp-editor input[type=color]{width:30px;height:26px;padding:0;border:0;background:none;cursor:pointer;flex:none}
#pp-editor input[type=color].is-empty{opacity:.35}
#pp-editor .pe-colors{display:flex;gap:6px;flex-wrap:wrap}
#pp-editor .pe-color{display:flex;align-items:center;gap:4px;padding:3px 3px 3px 4px;border-radius:8px;border:1px solid rgba(0,0,0,.1);background:#fff}
#pp-editor .pe-color span{font-size:12px;color:#444;padding-right:2px}
#pp-editor .pe-color button{border:0;padding:4px 6px;color:#666}
#pp-editor .pe-color.is-default input{opacity:.45}
#pp-editor .pe-items{list-style:none;margin:0;padding:0;display:grid;gap:10px}
#pp-editor .pe-item{display:grid;gap:8px;padding:10px;border-radius:12px;background:#fff;border:1px solid rgba(0,0,0,.08);box-shadow:0 1px 2px rgba(0,0,0,.04)}
#pp-editor .pe-item.pe-over{outline:2px dashed #4a6cf7;outline-offset:2px}
#pp-editor .pe-item-head{display:flex;align-items:center;gap:8px}
#pp-editor .pe-thumb{width:40px;height:40px;flex:none;border-radius:8px;overflow:hidden;display:grid;place-items:center;
  background:#f1f0ec;color:#6e6e73;font-weight:700;font-size:13px}
#pp-editor .pe-thumb img{width:100%;height:100%;object-fit:cover;display:block}
#pp-editor .pe-thumb.broken{background:#fde8e7;color:#d93025}
#pp-editor .pe-item-meta{flex:1;min-width:0;display:grid}
#pp-editor .pe-item-meta b{font-size:12px}
#pp-editor .pe-item-meta span{font-size:12px;color:#86868b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pp-editor .pe-tools{display:flex;gap:4px}
#pp-editor .pe-img-opts{display:grid;grid-template-columns:auto 1fr;gap:8px}
#pp-editor .pe-field>span output{font-weight:400;color:#1d1d1f;margin-left:6px}
#pp-editor input[type=range]{width:100%;margin:4px 0 2px;accent-color:#1d1d1f;cursor:pointer}
#pp-editor .pe-pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#pp-editor .pe-check{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#6e6e73;cursor:pointer;width:max-content}
#pp-editor .pe-check input{margin:0;width:15px;height:15px;accent-color:#1d1d1f;cursor:pointer}
#pp-editor .pe-hint.err{color:#d93025}
#pp-editor .pe-add{display:flex;gap:8px}
#pp-editor .pe-add button{flex:1 1 0;min-width:0;padding:9px 10px}
#pp-editor .pe-foot{display:grid;gap:8px;padding:10px 16px calc(12px + env(safe-area-inset-bottom));border-top:1px solid rgba(0,0,0,.08)}
#pp-editor .pe-status{font-size:12px;color:#6e6e73;min-height:1.4em}
#pp-editor .pe-status.err{color:#d93025}
#pp-editor .pe-actions{display:flex;gap:6px;justify-content:flex-end}
body.pp-editing .ui{right:400px}
/* 보물찾기 */
#pp-editor .pe-item.pe-sel{outline:2px solid #4a6cf7;outline-offset:2px}
#pp-editor .pe-thumb.pe-tthumb img{object-fit:contain;padding:4px}
#pp-editor button[aria-pressed="true"]{background:#4a6cf7;border-color:#4a6cf7;color:#fff}
#pp-editor button[aria-pressed="true"]:hover:not(:disabled){background:#3b5ce6}
/* 위치 정하기: 종이를 옅게 해서 배경과 보물을 보여 주고, 그 위의 투명한 층에서 보물을 끌어 옮김 */
body.pp-placing #paper{opacity:.16}
body.pp-placing .reveal{visibility:hidden}
#pp-place{position:fixed;inset:0;z-index:5;cursor:crosshair;touch-action:none;-webkit-user-select:none;user-select:none}
#pp-place[hidden]{display:none}
#pp-place .pp-handle{position:absolute;border:2px dashed rgba(255,255,255,.95);border-radius:6px;cursor:grab;touch-action:none;
  box-shadow:0 0 0 1px rgba(0,0,0,.4),inset 0 0 0 1px rgba(0,0,0,.4)}
#pp-place .pp-handle.sel{border:2px solid #4a6cf7;box-shadow:0 0 0 1px rgba(255,255,255,.85),0 0 0 5px rgba(74,108,247,.28)}
#pp-place .pp-handle.drag{cursor:grabbing}
#pp-place .pp-handle b{position:absolute;left:-11px;top:-11px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;
  background:#1d1d1f;color:#fff;font:700 11px/22px "Pretendard",-apple-system,sans-serif;text-align:center}
#pp-place .pp-handle.sel b{background:#4a6cf7}
#pp-place .pp-bar{position:absolute;left:50%;top:14px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;
  width:max-content;max-width:calc(100% - 24px);padding:7px 7px 7px 14px;border-radius:999px;cursor:default;
  background:rgba(29,29,31,.88);color:#fff;font:500 12px/1.4 "Pretendard",-apple-system,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.2)}
#pp-place .pp-bar button{font:inherit;font-weight:700;color:#1d1d1f;background:#fff;border:0;border-radius:999px;padding:6px 12px;cursor:pointer;flex:none}
@media (min-width:641px){ body.pp-editing #pp-place .pp-bar{left:calc((100% - 384px) / 2);max-width:calc(100% - 408px)} }
@media (max-width:640px){
  #pp-editor{top:auto;width:100%;height:62vh;border-left:0;border-top:1px solid rgba(0,0,0,.08);
    border-radius:16px 16px 0 0;box-shadow:0 -8px 32px rgba(0,0,0,.12)}
  body.pp-editing .ui{right:16px;bottom:calc(62vh + 12px)}
}`;

/* ---------------- 패널 ---------------- */
const colorChip = (k, label) => `
  <div class="pe-color" data-k="${k}">
    <input type="color" aria-label="${label} 색">
    <span>${label}</span>
    <button type="button" data-act="reset-color" aria-label="${label} 기본값으로">↺</button>
  </div>`;

const panel = document.createElement('aside');
panel.id = 'pp-editor';
panel.hidden = true;
panel.setAttribute('aria-label', '설정');
panel.innerHTML = `
  <header class="pe-head">
    <strong>설정</strong>
    <button type="button" class="pe-icon" data-act="close" aria-label="설정 창 닫기 (Esc)" title="닫기 (Esc, Shift+E)">✕</button>
  </header>
  <div class="pe-scroll">
    <section class="pe-sec">
      <div class="pe-sec-head"><strong>동작</strong><button type="button" data-act="reset-config">기본값</button></div>
      <label class="pe-field"><span>구멍 크기<output data-role="scale-out"></output></span>
        <input type="range" name="holeScale" min="0.05" max="0.4" step="0.01">
      </label>
      <div class="pe-pair">
        <label class="pe-field"><span>최소 반지름 (px)</span><input type="number" name="minHole" min="20" max="400" step="1" inputmode="numeric"></label>
        <label class="pe-field"><span>최대 반지름 (px)</span><input type="number" name="maxHole" min="20" max="600" step="1" inputmode="numeric"></label>
      </div>
      <div class="pe-hint" data-role="hole-hint"></div>
      <label class="pe-check"><input type="checkbox" name="sound">처음 열 때 소리 켜기</label>
    </section>
    <section class="pe-sec">
      <div class="pe-sec-head"><strong>콘텐츠</strong><span class="pe-hint">${PT.source}</span></div>
      <label class="pe-field"><span>세트 이름 (내보낼 파일 이름)</span><input name="name" spellcheck="false" autocomplete="off"></label>
      <label class="pe-field"><span>제목</span><input name="title" autocomplete="off"></label>
      <label class="pe-field"><span>부제목</span><input name="subtitle" autocomplete="off"></label>
      <label class="pe-field"><span>보여 주는 순서</span>
        <select name="order">
          <option value="sequence">순서대로</option>
          <option value="shuffle">섞어서 (한 바퀴 동안 중복 없음)</option>
          <option value="random">무작위</option>
        </select>
      </label>
      <label class="pe-field"><span>구멍 속 표현</span>
        <select name="reveal">
          <option value="item">항목마다 (구멍마다 항목의 이미지·배경색)</option>
          <option value="backdrop">배경 이미지 한 장 (뚫은 자리에 보임)</option>
        </select>
      </label>
      <div class="pe-field" data-role="backdrop-field"><span>배경 이미지</span>
        <div class="pe-row">
          <div class="pe-thumb" data-role="backdrop-thumb"></div>
          <input name="backdrop" spellcheck="false" autocomplete="off" aria-label="배경 이미지 경로 또는 URL">
          <button type="button" data-act="pick-backdrop">파일 선택</button>
          <button type="button" class="pe-icon" data-act="clear-backdrop" aria-label="배경 이미지 제거">✕</button>
        </div>
        <div class="pe-hint">종이 뒤 화면 가운데에 깔리고, 뚫은 자리마다 그 위치의 배경이 보입니다.
          구멍 속 문구는 이미지 위에 흰 글자로 겹쳐지며, 항목의 이미지와 구멍 배경색은 쓰지 않습니다.</div>
      </div>
      <div class="pe-field" data-role="backdrop-scale-field"><span>배경 이미지 크기<output data-role="backdrop-scale-out"></output></span>
        <input type="range" name="backdropScale" min="${BS[0]}" max="${BS[1]}" step="0.01" aria-label="배경 이미지 크기">
        <div class="pe-row">
          <button type="button" data-act="fill-backdrop">화면 가득 (100%)</button>
          <button type="button" data-act="fit-backdrop">이미지 전체 보이기</button>
        </div>
        <div class="pe-hint">100%는 화면을 가득 채우는 크기입니다. 줄이면 이미지가 더 넓게 보이고,
          화면에서 남는 가장자리에는 '바탕' 색이 보입니다. 늘리면 화면 가운데를 중심으로 확대됩니다.</div>
      </div>
      <label class="pe-field"><span>글자 표현</span>
        <select name="text">
          <option value="deboss">음각 (종이에 눌러 찍은 느낌)</option>
          <option value="print">인쇄 (잉크로 찍은 느낌)</option>
        </select>
      </label>
      <div class="pe-field"><span>색상</span>
        <div class="pe-colors">${colorChip('paper', '종이')}${colorChip('bg', '바탕')}${colorChip('ink', '글자')}${colorChip('inkSub', '보조 글자')}</div>
      </div>
    </section>
    <section class="pe-sec" data-role="treasure-sec">
      <div class="pe-sec-head"><strong>보물찾기 <span data-role="t-count"></span></strong>
        <button type="button" data-act="place" aria-pressed="false">위치 정하기</button></div>
      <div class="pe-hint">배경 이미지 위 정한 자리에 보물을 숨겨 둡니다. 그 자리를 뚫으면 '찾았다!' 팝업과 종이 빵빠레가 나오고,
        보물을 찾은 구멍에는 항목 문구를 넣지 않습니다. 이미지 파일을 보물 카드에 끌어다 놓으면 그 보물의 이미지가 됩니다.</div>
      <ol class="pe-items" data-role="treasures"></ol>
      <div class="pe-add">
        <button type="button" data-act="add-treasure">+ 기본 보물 (별)</button>
        <button type="button" data-act="add-treasure-image">+ 이미지로 보물 추가</button>
      </div>
    </section>
    <section class="pe-sec">
      <div class="pe-sec-head"><strong>항목 <span data-role="count"></span>개</strong><span class="pe-hint" data-role="items-hint"></span></div>
      <ol class="pe-items" data-role="items"></ol>
      <div class="pe-add">
        <button type="button" data-act="add-text">+ 문구 항목</button>
        <button type="button" data-act="add-image" data-role="add-image">+ 이미지 항목</button>
      </div>
    </section>
  </div>
  <footer class="pe-foot">
    <div class="pe-status" data-role="status" role="status" aria-live="polite"></div>
    <div class="pe-actions">
      <button type="button" data-act="import">불러오기</button>
      <button type="button" data-act="revert">되돌리기</button>
      <button type="button" class="pe-primary" data-act="export">내보내기</button>
    </div>
  </footer>
  <input type="file" hidden data-role="import-file" accept=".js,.json,application/json,text/javascript">
  <input type="file" hidden data-role="image-file" accept="image/*" multiple>
  <input type="file" hidden data-role="backdrop-file" accept="image/*">
  <input type="file" hidden data-role="treasure-file" accept="image/*" multiple>`;

const TREASURE_HTML = `
  <div class="pe-item-head">
    <div class="pe-thumb pe-tthumb" data-role="thumb"></div>
    <div class="pe-item-meta"><b data-role="num"></b><span data-role="where"></span></div>
    <div class="pe-tools">
      <button type="button" data-act="t-pick">이미지 바꾸기</button>
      <button type="button" class="pe-icon" data-act="t-remove" aria-label="보물 삭제">✕</button>
    </div>
  </div>
  <label class="pe-field"><span>이름 (찾았을 때 함께 보여 줌)</span><input data-tk="name" autocomplete="off" placeholder="예: 황금 열쇠"></label>
  <label class="pe-field"><span>크기<output data-role="size-out"></output></span>
    <input type="range" data-tk="size" min="${TS[0]}" max="${TS[1]}" step="0.005" aria-label="보물 크기">
  </label>`;

const ITEM_HTML = `
  <div class="pe-item-head">
    <div class="pe-thumb" data-role="thumb"></div>
    <div class="pe-item-meta"><b data-role="num"></b><span data-role="kind"></span></div>
    <div class="pe-tools">
      <button type="button" data-act="preview">미리보기</button>
      <button type="button" class="pe-icon" data-act="up" aria-label="위로 이동">↑</button>
      <button type="button" class="pe-icon" data-act="down" aria-label="아래로 이동">↓</button>
      <button type="button" class="pe-icon" data-act="remove" aria-label="항목 삭제">✕</button>
    </div>
  </div>
  <label class="pe-field"><span>문구</span><textarea data-k="text" rows="2" placeholder="Enter로 줄바꿈"></textarea></label>
  <label class="pe-field"><span>보조 문구</span><input data-k="sub" autocomplete="off"></label>
  <div class="pe-field" data-role="img-field"><span>이미지</span>
    <div class="pe-row">
      <input data-k="image" spellcheck="false" autocomplete="off" aria-label="이미지 경로 또는 URL">
      <button type="button" data-act="pick">파일 선택</button>
      <button type="button" class="pe-icon" data-act="clear-image" aria-label="이미지 제거">✕</button>
    </div>
  </div>
  <div class="pe-img-opts" data-role="img-opts">
    <label class="pe-field"><span>맞춤</span>
      <select data-k="fit"><option value="cover">구멍 채우기</option><option value="contain">전체 보이기</option></select>
    </label>
    <label class="pe-field"><span>대체 텍스트</span><input data-k="alt" autocomplete="off"></label>
  </div>
  <div class="pe-field" data-role="bg-field"><span>구멍 배경색</span>
    <div class="pe-row">
      <input type="color" data-k="bg" aria-label="구멍 배경색">
      <button type="button" data-act="clear-bg">없음</button>
    </div>
  </div>`;

const list = $(panel, '[data-role="items"]');
const countEl = $(panel, '[data-role="count"]');
const statusEl = $(panel, '[data-role="status"]');
const importIn = $(panel, '[data-role="import-file"]');
const imageIn = $(panel, '[data-role="image-file"]');
const backdropIn = $(panel, '[data-role="backdrop-file"]');
const treasureIn = $(panel, '[data-role="treasure-file"]');
const tlist = $(panel, '[data-role="treasures"]');
const metaIn = name => $(panel, `[name="${name}"]`);

const toggleBtn = document.createElement('button');
toggleBtn.type = 'button';
toggleBtn.textContent = '⚙ 설정';
toggleBtn.title = '설정 (Shift+E)';
toggleBtn.setAttribute('aria-controls', 'pp-editor');
toggleBtn.setAttribute('aria-expanded', 'false');
toggleBtn.addEventListener('click', () => toggle());

function setStatus(msg, err) {
  statusEl.textContent = msg;
  statusEl.classList.toggle('err', !!err);
}

/* ---------------- 그리기 ---------------- */
function kindOf(it) {
  if (shared() && draft.treasures.length) return hasText(it) ? '문구 (보물이 없는 구멍에 나옴)' : '문구 없음 (배경만 보임)';
  if (shared()) return hasText(it) ? '문구 (배경 이미지 위에 겹침)' : '문구 없음 (배경만 보임)';
  if (it.image && hasText(it)) return it.fit === 'contain' ? '이미지 + 문구 (위아래 배치)' : '이미지 + 문구 (겹쳐 배치)';
  if (it.image) return it.fit === 'contain' ? '이미지 (전체 보이기)' : '이미지 (구멍 채우기)';
  return hasText(it) ? '문구' : '비어 있음 (재생할 때 건너뜀)';
}

function syncThumb(box, it) {
  if (it.image && box.dataset.src === it.image) return;
  const src = it.image;
  box.dataset.src = src;
  box.textContent = '';
  box.classList.remove('broken');
  box.title = '';
  if (src) {
    const im = new Image();
    im.alt = ''; im.draggable = false;
    im.onerror = () => {
      if (box.dataset.src !== src) return;
      box.textContent = '!'; box.classList.add('broken'); box.title = '이미지를 불러오지 못했습니다';
    };
    im.src = src;
    box.appendChild(im);
  } else {
    box.textContent = Array.from((it.text.trim() || it.sub.trim()).replace(/\s+/g, '')).slice(0, 2).join('') || '—';
  }
}

function syncCard(li, it, i = Array.prototype.indexOf.call(list.children, li)) {
  const n = draft.items.length;
  $(li, '[data-role="num"]').textContent = `${i + 1}번`;
  $(li, '[data-role="kind"]').textContent = kindOf(it);
  $(li, '[data-act="up"]').disabled = i <= 0;
  $(li, '[data-act="down"]').disabled = i >= n - 1;
  $(li, '[data-act="preview"]').disabled = !hasContent(it);
  $(li, '[data-act="clear-image"]').disabled = !it.image;
  // 배경 이미지 한 장 방식에서는 항목의 이미지·배경색을 쓰지 않으므로 칸을 숨김 (값은 그대로 둠)
  $(li, '[data-role="img-field"]').hidden = shared();
  $(li, '[data-role="bg-field"]').hidden = shared();
  $(li, '[data-role="img-opts"]').hidden = !it.image || shared();
  $(li, '[data-k="image"]').placeholder = isData(it.image)
    ? `파일에 내장된 이미지 (${kb(it.image)} KB)` : 'images/photo.jpg 또는 URL';
  const bg = $(li, '[data-k="bg"]');
  if (document.activeElement !== bg) bg.value = toHex(it.bg, '#ffffff');
  bg.classList.toggle('is-empty', !it.bg);
  $(li, '[data-act="clear-bg"]').disabled = !it.bg;
  syncThumb($(li, '[data-role="thumb"]'), shared() ? { ...it, image: '' } : it);
}

function itemCard(it, i) {
  const li = document.createElement('li');
  li.className = 'pe-item';
  li.dataset.id = it.id;
  li.innerHTML = ITEM_HTML;
  $(li, '[data-k="text"]').value = it.text;
  $(li, '[data-k="sub"]').value = it.sub;
  $(li, '[data-k="image"]').value = isData(it.image) ? '' : it.image;
  $(li, '[data-k="alt"]').value = it.alt;
  $(li, '[data-k="fit"]').value = it.fit;
  syncCard(li, it, i);
  return li;
}
const cardOf = id => Array.prototype.find.call(list.children, li => li.dataset.id === id);

function renderItems() {
  list.textContent = '';
  draft.items.forEach((it, i) => list.appendChild(itemCard(it, i)));
  countEl.textContent = draft.items.length;
}
function replaceCard(id) {
  const i = draft.items.findIndex(x => x.id === id), old = cardOf(id);
  if (i >= 0 && old) old.replaceWith(itemCard(draft.items[i], i));
}

/* 보물 카드 */
let selT = null;   // 고른 보물 id (위치 정하기에서 빈 곳을 누르거나 방향키를 누르면 이 보물을 옮김)
const tcardOf = id => Array.prototype.find.call(tlist.children, li => li.dataset.tid === id);
function syncTreasureCard(li, t, i = Array.prototype.indexOf.call(tlist.children, li)) {
  $(li, '[data-role="num"]').textContent = `보물 ${i + 1}`;
  $(li, '[data-role="where"]').textContent = `위치 ${pct(t.x)}, ${pct(t.y)} · ${t.image ? '이미지' : '기본 별'}`;
  const sz = $(li, '[data-tk="size"]');
  if (document.activeElement !== sz) sz.value = t.size;
  $(li, '[data-role="size-out"]').textContent = `배경 이미지 너비의 ${(t.size * 100).toFixed(1)}%`;
  li.classList.toggle('pe-sel', t.id === selT);
  syncThumb($(li, '[data-role="thumb"]'), { image: t.image || PT.defaultTreasure, text: '', sub: '' });
}
function treasureCard(t, i) {
  const li = document.createElement('li');
  li.className = 'pe-item';
  li.dataset.tid = t.id;
  li.innerHTML = TREASURE_HTML;
  $(li, '[data-tk="name"]').value = t.name;
  syncTreasureCard(li, t, i);
  return li;
}
function renderTreasures() {
  tlist.textContent = '';
  draft.treasures.forEach((t, i) => tlist.appendChild(treasureCard(t, i)));
  const n = draft.treasures.length;
  $(panel, '[data-role="t-count"]').textContent = n ? `${n}개` : '';
  syncPlaceBtn();
}
function selectTreasure(id, scroll) {
  selT = id;
  for (const li of tlist.children) li.classList.toggle('pe-sel', li.dataset.tid === id);
  const li = scroll && tcardOf(id);
  if (li) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function syncMeta(full) {
  const name = metaIn('name');
  if (full) {
    name.value = exportName;
    metaIn('title').value = draft.title;
    metaIn('subtitle').value = draft.subtitle;
    metaIn('order').value = draft.order;
    metaIn('reveal').value = draft.reveal;
    metaIn('backdrop').value = isData(draft.backdrop) ? '' : draft.backdrop;
    metaIn('text').value = draft.theme.text || 'deboss';
  }
  name.classList.toggle('invalid', !NAME_RE.test(exportName));
  const sh = shared();
  $(panel, '[data-role="backdrop-field"]').hidden = !sh;
  metaIn('backdrop').placeholder = isData(draft.backdrop)
    ? `파일에 내장된 이미지 (${kb(draft.backdrop)} KB)` : 'images/background.jpg 또는 URL';
  $(panel, '[data-act="clear-backdrop"]').disabled = !draft.backdrop;
  const bsIn = metaIn('backdropScale'), bs = draft.backdropScale;
  if (full || document.activeElement !== bsIn) bsIn.value = bs;
  $(panel, '[data-role="backdrop-scale-field"]').hidden = !sh;
  $(panel, '[data-role="backdrop-scale-out"]').textContent = bs === 1 ? '100% (화면 가득)' : `${Math.round(bs * 100)}%`;
  $(panel, '[data-act="fill-backdrop"]').disabled = bs === 1;
  syncThumb($(panel, '[data-role="backdrop-thumb"]'), { image: draft.backdrop, text: '', sub: '' });
  $(panel, '[data-role="add-image"]').hidden = sh;
  $(panel, '[data-role="items-hint"]').textContent = sh
    ? '이미지 파일을 끌어다 놓으면 배경 이미지가 됩니다' : '이미지 파일을 끌어다 놓아도 됩니다';
  // 보물찾기는 배경 이미지 한 장 방식에서만 씀 (값은 지우지 않으므로 다시 바꾸면 그대로 쓰임)
  $(panel, '[data-role="treasure-sec"]').hidden = !sh;
  if (!sh && placing) stopPlace();
  for (const chip of panel.querySelectorAll('.pe-color')) {
    const k = chip.dataset.k, v = draft.theme[k], inp = $(chip, 'input');
    if (full || document.activeElement !== inp) inp.value = toHex(v, toHex(PT.themeDefaults[k], '#000000'));
    chip.classList.toggle('is-default', !v);
    $(chip, 'button').disabled = !v;
  }
}
function renderAll() {
  if (selT && !treasureOf(selT)) selT = null;
  syncMeta(true); renderItems(); renderTreasures();
}

/* 동작 설정 칸: full 이면 입력 중인 칸도 실제 적용된 값(범위 안으로 잘린 값)으로 다시 채움 */
function syncConfig(full) {
  const C = PT.config, L = PT.configLimits;
  const swapped = C.minHole > C.maxHole;
  for (const k of CONFIG_NUMS) {
    const inp = metaIn(k);
    if (full || document.activeElement !== inp) inp.value = C[k];
    const v = Number(inp.value);
    inp.classList.toggle('invalid', inp.value === '' || !(v >= L[k][0] && v <= L[k][1]) ||
                                    (swapped && k !== 'holeScale'));
  }
  metaIn('sound').checked = C.sound;
  $(panel, '[data-role="scale-out"]').textContent = `화면 짧은 변의 ${Math.round(C.holeScale * 100)}%`;
  const hint = $(panel, '[data-role="hole-hint"]');
  const r = Math.round(PT.holeSize()), raw = PT.holeSizeRaw();
  const limit = raw > r + 0.5 ? ' (최대 반지름에 걸려 있어서 더 키우려면 최대 반지름도 늘려야 합니다)'
              : raw < r - 0.5 ? ' (최소 반지름에 걸려 있어서 더 줄이려면 최소 반지름도 줄여야 합니다)' : '';
  hint.classList.toggle('err', swapped);
  hint.textContent = swapped
    ? '최소 반지름이 최대 반지름보다 큽니다. 두 값 중 작은 쪽을 최소로 씁니다.'
    : `지금 화면에서는 반지름 약 ${r}px로 뚫립니다${limit}. 바꾼 크기는 다음에 뚫는 구멍부터 적용됩니다.`;
  $(panel, '[data-act="reset-config"]').disabled = !Object.keys(configDiff()).length;
}

/* ---------------- 반영과 초안 저장 ---------------- */
function applyNow() { clearTimeout(applyT); PT.apply(draft); }
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveDraft, 600); }
function changed() {
  clearTimeout(applyT);
  applyT = setTimeout(applyNow, 120);
  saveSoon();
}
async function saveDraft() {
  clearTimeout(saveT); saveT = 0;
  try {
    await store.put(DRAFT_KEY, { name: exportName, content: draft, savedAt: Date.now() });
    setStatus(`자동 저장됨 · ${when(Date.now())} · 다시 열어도 이 내용이 적용됩니다`);
  } catch (e) {
    setStatus('이 브라우저에서는 저장할 수 없어서, 다시 열면 파일 내용으로 돌아갑니다. 내보내기로 파일을 만들어 두세요.', true);
  }
}

/* 동작 설정은 기본값(paper-punch.html 의 CONFIG)과 다른 값만 저장 */
function configDiff() {
  const C = PT.config, D = PT.configDefaults, o = {};
  for (const k in D) if (C[k] !== D[k]) o[k] = C[k];
  return o;
}
function saveConfigSoon() { clearTimeout(cfgT); cfgT = setTimeout(saveConfig, 400); }
async function saveConfig() {
  clearTimeout(cfgT); cfgT = 0;
  const d = configDiff();
  try {
    if (Object.keys(d).length) await store.put(CONFIG_KEY, d);
    else await store.del(CONFIG_KEY);
    setStatus(`동작 설정 저장됨 · ${when(Date.now())} · 다시 열어도 이 값이 적용됩니다`);
  } catch (e) {
    setStatus('이 브라우저에서는 저장할 수 없어서, 다시 열면 동작 설정이 기본값으로 돌아갑니다.', true);
  }
}
function setConfig(patch) {
  PT.applyConfig(patch);
  syncConfig();
  saveConfigSoon();
}
function resetConfig() {
  PT.applyConfig(PT.configDefaults);
  syncConfig(true);
  saveConfig();
}

function flush() { if (saveT) saveDraft(); if (cfgT) saveConfig(); }
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

/* ---------------- 항목 조작 ---------------- */
function addItems(items, focusText) {
  draft.items.push(...items);
  renderItems();
  changed();
  const li = cardOf(items[0].id);
  if (!li) return;
  li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (focusText) $(li, 'textarea').focus({ preventScroll: true });
}
function move(id, d) {
  const i = draft.items.findIndex(x => x.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= draft.items.length) return;
  [draft.items[i], draft.items[j]] = [draft.items[j], draft.items[i]];
  renderItems();
  changed();
  const li = cardOf(id), btn = $(li, `[data-act="${d < 0 ? 'up' : 'down'}"]`);
  (btn.disabled ? $(li, `[data-act="${d < 0 ? 'down' : 'up'}"]`) : btn).focus();
}
function removeItem(id) {
  const it = itemOf(id);
  if (!it) return;
  if (hasContent(it) && !confirm('이 항목을 삭제할까요?')) return;
  draft.items = draft.items.filter(x => x !== it);
  renderItems();
  changed();
}
function setFields(id, patch) {
  const it = itemOf(id);
  if (!it) return;
  Object.assign(it, patch);
  replaceCard(id);
  changed();
}

// 설정 창에 가리지 않는 화면 영역의 가운데
function visibleCenter() {
  if (panel.hidden) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const r = panel.getBoundingClientRect();
  const sheet = r.top > 40;                       // 좁은 화면: 아래쪽 시트
  return { x: sheet ? window.innerWidth / 2 : r.left / 2, y: sheet ? r.top / 2 : window.innerHeight / 2 };
}
function preview(id) {
  applyNow();
  const c = visibleCenter();
  if (!PT.preview(id, c.x, c.y)) setStatus('비어 있는 항목은 미리 볼 수 없습니다.', true);
}

/* ---------------- 보물 조작 ---------------- */
let liveRaf = 0;
// 끌거나 크기를 바꾸는 동안 화면에 바로 보이도록, 다음 프레임에 한 번만 반영
function liveApply(t) {
  const li = t && tcardOf(t.id);
  if (li) syncTreasureCard(li, t);
  if (!liveRaf) liveRaf = requestAnimationFrame(() => { liveRaf = 0; applyNow(); });
  saveSoon();
}
// 보물 가운데를 화면 좌표 (cx, cy)로 옮김. 위치는 배경 이미지 기준 비율로 저장
function placeAt(t, cx, cy) {
  const r = PT.backdropRect();
  if (!r.w || !r.h) return;
  t.x = round4(clampN((cx - r.x) / r.w, 0, 1));
  t.y = round4(clampN((cy - r.y) / r.h, 0, 1));
  liveApply(t);
}
function setTreasureSize(t, s) {
  t.size = round4(clampN(s, TS[0], TS[1]));
  liveApply(t);
}
// 새 보물은 설정 창에 가리지 않는 화면 가운데에, 구멍 반지름 정도의 너비로 놓음 (여러 개면 조금씩 비켜 놓음)
function addTreasure(p) {
  const r = PT.backdropRect(), c = visibleCenter(), n = draft.treasures.length;
  const a = n * 2.4, off = n ? Math.min(r.w, r.h) * 0.08 : 0;
  const t = newTreasure(Object.assign({ size: Math.round(clampN(PT.holeSize() / (r.w || 1), TS[0], TS[1]) * 200) / 200 }, p));
  draft.treasures.push(t);
  placeAt(t, c.x + Math.cos(a) * off, c.y + Math.sin(a) * off);
  selT = t.id;
  renderTreasures();
  renderItems();
  applyNow();
  const li = tcardOf(t.id);
  if (li) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  startPlace();
  return t;
}
function removeTreasure(id) {
  const t = treasureOf(id);
  if (!t || !confirm('이 보물을 삭제할까요?')) return;
  draft.treasures = draft.treasures.filter(x => x !== t);
  if (selT === id) selT = null;
  renderTreasures();
  renderItems();
  changed();
  if (!draft.treasures.length) stopPlace();
}
let tPickTarget = null;   // 파일 선택 창에서 고른 이미지를 넣을 보물 id (없으면 새 보물)
async function treasureFiles(files, targetId) {
  const imgs = Array.from(files).filter(f => /^image\//.test(f.type));
  if (!imgs.length) { setStatus('이미지 파일만 보물로 쓸 수 있습니다.', true); return; }
  setStatus(`보물 이미지 ${imgs.length}개를 처리하는 중…`);
  const srcs = [], failed = [];
  for (const f of imgs) {
    try { srcs.push(await fileToSrc(f, MAX_TREASURE)); } catch (_) { failed.push(f.name); }
  }
  const count = srcs.length, target = targetId && treasureOf(targetId);
  if (target && srcs.length) {
    target.image = srcs.shift();
    selectTreasure(target.id);
    liveApply(target);
  }
  for (const image of srcs) addTreasure({ image });
  if (failed.length) setStatus(`읽지 못한 파일: ${failed.join(', ')}`, true);
  else if (count) setStatus(`보물 이미지 ${count}개를 넣었습니다. 내보내면 이미지도 파일 안에 함께 저장됩니다.`);
}

/* ---------------- 위치 정하기 ----------------
   종이를 옅게 해서 배경 이미지와 보물을 보여 주고, 화면 전체를 덮는 투명한 층에서 보물을 끌어 옮깁니다.
   이 동안에는 종이가 찢어지지 않습니다. 끝내기 버튼, Esc, 설정 창 닫기로 끝냅니다. */
let placing = false, placeRaf = 0, drag = null;
const place = document.createElement('div');
place.id = 'pp-place';
place.hidden = true;
place.innerHTML = `<div class="pp-bar"><span>보물을 끌어서 옮기고 휠로 크기를 바꿉니다.
  보물을 고른 뒤 빈 곳을 누르면 그 자리로 옮깁니다.</span><button type="button" data-act="place-done">끝내기 (Esc)</button></div>`;
const handles = new Map();   // 보물 id → 테두리 요소

function syncPlaceBtn() {
  const b = $(panel, '[data-act="place"]');
  b.setAttribute('aria-pressed', String(placing));
  b.textContent = placing ? '위치 정하기 끝내기' : '위치 정하기';
  b.disabled = !placing && !draft.treasures.length;
}
// 보물마다 화면에서 차지하는 자리에 테두리를 그림. 위치 정하기 동안 매 프레임 맞춤
// (배경 이미지 크기·화면 크기·이미지 비율이 바뀌어도 따라가게)
function syncHandles() {
  const keep = new Set();
  draft.treasures.forEach((t, i) => {
    const b = PT.treasureBox(t);
    keep.add(t.id);
    let el = handles.get(t.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'pp-handle';
      el.dataset.tid = t.id;
      el.appendChild(document.createElement('b'));
      place.insertBefore(el, place.firstChild);
      handles.set(t.id, el);
    }
    const css = `left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;width:${b.w.toFixed(1)}px;height:${b.h.toFixed(1)}px`;
    if (el.dataset.css !== css) { el.dataset.css = css; el.style.cssText = css; }
    const num = String(i + 1);
    if (el.firstChild.textContent !== num) el.firstChild.textContent = num;
    el.classList.toggle('sel', t.id === selT);
    el.title = t.name || `보물 ${num}`;
  });
  for (const [id, el] of handles) if (!keep.has(id)) { el.remove(); handles.delete(id); }
}
function placeLoop() {
  if (!placing) { placeRaf = 0; return; }
  syncHandles();
  placeRaf = requestAnimationFrame(placeLoop);
}
function startPlace() {
  if (placing || !shared() || !draft.treasures.length) return;
  placing = true;
  applyNow();
  if (!selT || !treasureOf(selT)) selectTreasure(draft.treasures[0].id);
  place.hidden = false;
  document.body.classList.add('pp-placing');
  syncPlaceBtn();
  if (!placeRaf) placeRaf = requestAnimationFrame(placeLoop);
}
function stopPlace() {
  if (!placing) return;
  placing = false;
  drag = null;
  place.hidden = true;
  document.body.classList.remove('pp-placing');
  syncPlaceBtn();
}

place.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (e.target.closest('.pp-bar')) return;
  e.preventDefault();
  const hd = e.target.closest('.pp-handle'), t = hd && treasureOf(hd.dataset.tid);
  if (t) {
    selectTreasure(t.id, true);
    const r = PT.backdropRect();
    drag = { id: t.id, pid: e.pointerId, dx: e.clientX - (r.x + t.x * r.w), dy: e.clientY - (r.y + t.y * r.h) };
    hd.setPointerCapture(e.pointerId);
    hd.classList.add('drag');
    return;
  }
  // 빈 곳: 고른 보물을 그 자리로 옮김
  const sel = selT && treasureOf(selT);
  if (!sel) { setStatus('옮길 보물을 먼저 고르세요. 화면의 보물이나 설정 창의 보물 카드를 누르면 됩니다.', true); return; }
  placeAt(sel, e.clientX, e.clientY);
});
place.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  const t = treasureOf(drag.id);
  if (t) placeAt(t, e.clientX - drag.dx, e.clientY - drag.dy);
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.pid) return;
  const el = handles.get(drag.id);
  if (el) el.classList.remove('drag');
  drag = null;
}
place.addEventListener('pointerup', endDrag);
place.addEventListener('pointercancel', endDrag);
// 휠: 휠을 굴린 자리의 보물(없으면 고른 보물) 크기를 바꿈
place.addEventListener('wheel', e => {
  const hd = e.target.closest('.pp-handle'), t = treasureOf(hd ? hd.dataset.tid : selT);
  if (!t) return;
  e.preventDefault();
  if (hd) selectTreasure(t.id, true);
  setTreasureSize(t, t.size * (e.deltaY < 0 ? 1.06 : 1 / 1.06));
}, { passive: false });
place.addEventListener('click', e => { if (e.target.closest('[data-act="place-done"]')) stopPlace(); });
// Esc는 설정 창을 닫기 전에 위치 정하기부터 끝냄. 방향키로 고른 보물을 1px(Shift: 10px)씩 옮김
window.addEventListener('keydown', e => {
  if (!placing) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stopPlace(); return; }
  const tg = e.target;
  if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  const t = d && selT && treasureOf(selT);
  if (!t) return;
  e.preventDefault();
  const r = PT.backdropRect(), step = e.shiftKey ? 10 : 1;
  placeAt(t, r.x + t.x * r.w + d[0] * step, r.y + t.y * r.h + d[1] * step);
}, true);

/* ---------------- 이미지 파일 ---------------- */
function readDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); resolve(im); };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode failed')); };
    im.src = url;
  });
}
async function fileToSrc(file, max = MAX_IMG) {
  if (/svg|gif/i.test(file.type)) return readDataURL(file);     // 벡터·움직이는 이미지는 원본 유지
  let src;
  try { src = await createImageBitmap(file); } catch (_) { src = await loadImage(file); }
  const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
  const k = Math.min(1, max / Math.max(w, h));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
  const g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, cv.width, cv.height);
  if (src.close) src.close();
  let url = cv.toDataURL('image/webp', 0.86);
  if (!url.startsWith('data:image/webp')) url = cv.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.88);
  return url;
}
async function filesToItems(files, targetId) {
  const imgs = Array.from(files).filter(f => /^image\//.test(f.type));
  if (!imgs.length) { setStatus('이미지 파일만 추가할 수 있습니다.', true); return; }
  setStatus(`이미지 ${imgs.length}개를 처리하는 중…`);
  const done = [], failed = [];
  for (const f of imgs) {
    try { done.push({ image: await fileToSrc(f), alt: baseName(f.name) }); }
    catch (_) { failed.push(f.name); }
  }
  const count = done.length;
  const target = targetId && itemOf(targetId);
  if (target && done.length) {
    const d = done.shift();
    target.image = d.image;
    if (!target.alt) target.alt = d.alt;
    replaceCard(target.id);
  }
  if (done.length) addItems(done.map(d => newItem(d)));
  else if (count) changed();
  if (failed.length) setStatus(`읽지 못한 파일: ${failed.join(', ')}`, true);
  else setStatus(`이미지 ${count}개를 넣었습니다. 내보내면 이미지도 파일 안에 함께 저장됩니다.`);
}

/* 배경 이미지 (배경 이미지 한 장 방식) */
function setBackdrop(src) {
  draft.backdrop = src;
  metaIn('backdrop').value = isData(src) ? '' : src;
  syncMeta();
  changed();
}
async function fileToBackdrop(files) {
  const f = Array.from(files).find(x => /^image\//.test(x.type));
  if (!f) { setStatus('이미지 파일만 배경으로 쓸 수 있습니다.', true); return; }
  setStatus('배경 이미지를 처리하는 중…');
  try { setBackdrop(await fileToSrc(f, MAX_BACKDROP)); }
  catch (_) { setStatus(`읽지 못한 파일: ${f.name}`, true); return; }
  setStatus('배경 이미지를 넣었습니다. 내보내면 이미지도 파일 안에 함께 저장됩니다.');
}
// 배경 이미지 크기는 끄는 동안 바로 보이도록, 다른 칸처럼 잠깐 기다렸다 반영하지 않고 즉시 반영
function setBackdropScale(k) {
  draft.backdropScale = Math.min(BS[1], Math.max(BS[0], Math.round(k * 100) / 100)) || 1;
  syncMeta();
  applyNow();
  saveSoon();
}
function fitBackdrop() {
  const fit = PT.backdropFit && PT.backdropFit();
  if (!fit) { setStatus('배경 이미지를 아직 불러오지 못해서 크기를 맞출 수 없습니다.', true); return; }
  setBackdropScale(Math.floor(fit * 100) / 100);   // 내림해야 이미지 전체가 확실히 들어옴
  setStatus(`지금 화면에서 이미지 전체가 보이는 크기(${Math.round(draft.backdropScale * 100)}%)로 맞췄습니다. ` +
            '화면 비율이 다른 기기에서는 보이는 범위가 달라집니다.');
}

/* ---------------- 내보내기 / 불러오기 / 되돌리기 ---------------- */
function cleanContent() {
  const out = { title: draft.title, subtitle: draft.subtitle, order: draft.order };
  if (draft.reveal === 'backdrop') out.reveal = 'backdrop';
  if (draft.backdrop) out.backdrop = draft.backdrop;
  if (draft.backdrop && draft.backdropScale !== 1) out.backdropScale = draft.backdropScale;
  const theme = {};
  for (const k of ['paper', 'bg', 'ink', 'inkSub', 'text']) if (draft.theme[k]) theme[k] = draft.theme[k];
  if (Object.keys(theme).length) out.theme = theme;
  if (draft.treasures.length) out.treasures = draft.treasures.map(t => {
    const o = {};
    if (t.name) o.name = t.name;
    if (t.image) o.image = t.image;   // 비워 두면 기본 별
    o.x = round4(t.x); o.y = round4(t.y); o.size = round4(t.size);
    return o;
  });
  out.items = draft.items.filter(hasContent).map(it => {
    const o = {};
    if (it.text) o.text = it.text;
    if (it.sub) o.sub = it.sub;
    if (it.image) {
      o.image = it.image;
      if (it.alt) o.alt = it.alt;
      if (it.fit === 'contain') o.fit = 'contain';
    }
    if (it.bg) o.bg = it.bg;
    return o;
  });
  return out;
}
function fileText(name) {
  return `/* PaperPunch 콘텐츠 세트: ${name}
 * 이 파일을 content/${name}.js 로 저장하면 paper-punch.html?set=${name} 으로 열 수 있습니다.
 * 설정 창: 화면에서 Shift+E
 * 항목 형식은 content/default.js 의 설명을 참고하세요. */
window.PAPER_CONTENT = ${JSON.stringify(cleanContent(), null, 2)};
`;
}

async function exportSet() {
  applyNow();
  if (!NAME_RE.test(exportName)) {
    setStatus('세트 이름에는 글자, 숫자, -, _ 만 쓸 수 있습니다.', true);
    metaIn('name').focus();
    return;
  }
  if (!draft.items.some(hasContent) && !(shared() && draft.backdrop)) { setStatus('내보낼 항목이 없습니다.', true); return; }
  const name = exportName;
  const blob = new Blob([fileText(name)], { type: 'text/javascript;charset=utf-8' });
  if (window.showSaveFilePicker) {
    try {
      const fh = await window.showSaveFilePicker({
        suggestedName: name + '.js',
        types: [{ description: 'PaperPunch 콘텐츠 세트', accept: { 'text/javascript': ['.js'] } }],
      });
      const w = await fh.createWritable();
      await w.write(blob);
      await w.close();
      setStatus(`${fh.name} 저장 완료. content 폴더에 있어야 ?set=${baseName(fh.name)} 으로 열립니다.`);
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;      // 사용자가 취소
      // 그 밖의 오류는 일반 다운로드로 대체
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name + '.js';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  setStatus(`${name}.js 를 내려받았습니다. content 폴더로 옮기면 ?set=${name} 으로 열립니다.`);
}

function runScript(file) {
  const url = URL.createObjectURL(file);
  window.PAPER_CONTENT = undefined;
  return PT.loadScript(url)
    .then(() => window.PAPER_CONTENT, () => null)
    .finally(() => { URL.revokeObjectURL(url); window.PAPER_CONTENT = undefined; });
}
async function importFile(file) {
  try {
    let raw = null;
    if (/\.json$/i.test(file.name)) raw = JSON.parse(await file.text());
    else {
      const m = (await file.text()).match(/PAPER_CONTENT\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
      if (m) { try { raw = JSON.parse(m[1]); } catch (_) { /* 손으로 쓴 JS 형식 */ } }
      if (!raw) raw = await runScript(file);
    }
    if (!raw || typeof raw !== 'object') throw new Error('no content');
    draft = PT.normalize(raw, true);
    const n = baseName(file.name);
    if (NAME_RE.test(n)) exportName = n;
    renderAll();
    applyNow();
    await saveDraft();
    setStatus(`불러왔습니다: ${file.name}`);
  } catch (e) {
    setStatus(`불러오지 못했습니다: ${file.name} (window.PAPER_CONTENT 형식인지 확인하세요)`, true);
  }
}

async function revert() {
  if (!confirm(`편집한 내용을 버리고 ${PT.source} 내용으로 되돌릴까요?`)) return;
  clearTimeout(saveT); saveT = 0;
  draft = PT.normalize(PT.baseContent, true);
  exportName = PT.setName;
  try { await store.del(DRAFT_KEY); } catch (_) {}
  renderAll();
  applyNow();
  setStatus(`${PT.source} 내용으로 되돌렸습니다.`);
}

/* ---------------- 이벤트 ---------------- */
panel.addEventListener('input', e => {
  const t = e.target, tli = t.closest('[data-tid]');
  if (tli) {   // 보물 카드
    const tr = treasureOf(tli.dataset.tid), k = t.dataset.tk;
    if (!tr || !k) return;
    if (k === 'size') { setTreasureSize(tr, Number(t.value)); return; }
    tr[k] = t.value;
    changed();
    return;
  }
  const li = t.closest('.pe-item');
  if (li) {
    const it = itemOf(li.dataset.id), k = t.dataset.k;
    if (!it || !k) return;
    it[k] = k === 'image' ? t.value.trim() : t.value;
    syncCard(li, it);
    changed();
    return;
  }
  if (t.name && t.name in PT.config) { setConfig({ [t.name]: t.type === 'checkbox' ? t.checked : t.value }); return; }
  if (t.name === 'name') { exportName = t.value.trim(); syncMeta(); saveSoon(); return; }
  if (t.name === 'title' || t.name === 'subtitle' || t.name === 'order') draft[t.name] = t.value;
  else if (t.name === 'reveal') { draft.reveal = t.value; renderItems(); }   // 항목 카드의 이미지·배경색 칸을 숨기거나 다시 보임
  else if (t.name === 'backdrop') draft.backdrop = t.value.trim();
  else if (t.name === 'backdropScale') { setBackdropScale(Number(t.value)); return; }
  else if (t.name === 'text') draft.theme.text = t.value;
  else if (t.type === 'color' && t.closest('.pe-color')) draft.theme[t.closest('.pe-color').dataset.k] = t.value;
  else return;
  syncMeta();
  changed();
});

panel.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || !panel.contains(b)) return;
  const li = b.closest('.pe-item'), id = li && li.dataset.id, tid = li && li.dataset.tid;
  switch (b.dataset.act) {
    case 'close': close(); toggleBtn.focus(); break;
    case 'place': if (placing) stopPlace(); else startPlace(); break;
    case 'add-treasure': addTreasure({}); setStatus('기본 보물(별)을 넣었습니다. 화면에서 끌어서 숨길 자리로 옮기세요.'); break;
    case 'add-treasure-image': tPickTarget = null; treasureIn.click(); break;
    case 't-pick': tPickTarget = tid; treasureIn.click(); break;
    case 't-remove': removeTreasure(tid); break;
    case 'add-text': addItems([newItem()], true); break;
    case 'add-image': pickTarget = null; imageIn.click(); break;
    case 'pick': pickTarget = id; imageIn.click(); break;
    case 'clear-image': setFields(id, { image: '', alt: '' }); break;
    case 'clear-bg': setFields(id, { bg: '' }); break;
    case 'pick-backdrop': backdropIn.click(); break;
    case 'clear-backdrop': setBackdrop(''); break;
    case 'fill-backdrop': setBackdropScale(1); setStatus('배경 이미지를 화면을 가득 채우는 크기(100%)로 되돌렸습니다.'); break;
    case 'fit-backdrop': fitBackdrop(); break;
    case 'reset-color': draft.theme[b.closest('.pe-color').dataset.k] = ''; syncMeta(); changed(); break;
    case 'reset-config': resetConfig(); break;
    case 'up': move(id, -1); break;
    case 'down': move(id, 1); break;
    case 'remove': removeItem(id); break;
    case 'preview': preview(id); break;
    case 'import': importIn.click(); break;
    case 'revert': revert(); break;
    case 'export': exportSet(); break;
  }
});

// 숫자 칸에서 벗어나면 실제로 적용된 값(범위 안으로 잘린 값)을 보여 줌
panel.addEventListener('change', e => { if (CONFIG_NUMS.includes(e.target.name)) syncConfig(true); });

panel.addEventListener('keydown', e => {
  if (e.key === 'Escape') { close(); toggleBtn.focus(); }
});
// 단축키로 열면 초점이 창 밖에 있으므로, 창 밖에서 누른 Esc 로도 닫히게 함
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !panel.hidden && !panel.contains(e.target)) close();
});
let rzT = 0;
window.addEventListener('resize', () => {
  clearTimeout(rzT);
  rzT = setTimeout(() => { if (!panel.hidden) syncConfig(); }, 150);   // 화면 크기에 따라 바뀌는 구멍 크기 안내
});

imageIn.addEventListener('change', () => {
  const files = Array.from(imageIn.files), target = pickTarget;
  imageIn.value = ''; pickTarget = null;
  if (files.length) filesToItems(files, target);
});
backdropIn.addEventListener('change', () => {
  const files = Array.from(backdropIn.files);
  backdropIn.value = '';
  if (files.length) fileToBackdrop(files);
});
treasureIn.addEventListener('change', () => {
  const files = Array.from(treasureIn.files), target = tPickTarget;
  treasureIn.value = ''; tPickTarget = null;
  if (files.length) treasureFiles(files, target);
});
// 보물 카드를 누르면 그 보물을 고름 (위치 정하기에서 빈 곳을 누르거나 방향키로 옮길 대상)
tlist.addEventListener('pointerdown', e => {
  const li = e.target.closest('[data-tid]');
  if (li && !e.target.closest('[data-act="t-remove"]')) selectTreasure(li.dataset.tid);
});
tlist.addEventListener('focusin', e => {
  const li = e.target.closest('[data-tid]');
  if (li) selectTreasure(li.dataset.tid);
});
importIn.addEventListener('change', () => {
  const f = importIn.files[0];
  importIn.value = '';
  if (f) importFile(f);
});

/* 이미지 파일 끌어다 놓기: 항목 카드 위 → 그 항목의 이미지, 그 밖 → 새 항목
   (배경 이미지 한 장 방식에서는 보물 카드 위 → 그 보물의 이미지, 그 밖 → 배경 이미지) */
const hasFiles = e => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
let overCard = null;
function markOver(li) {
  if (overCard === li) return;
  if (overCard) overCard.classList.remove('pe-over');
  overCard = li;
  if (li) li.classList.add('pe-over');
}
window.addEventListener('dragover', e => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
  markOver(e.target instanceof Element && !panel.hidden
    ? e.target.closest(shared() ? '.pe-item[data-tid]' : '.pe-item[data-id]') : null);
});
window.addEventListener('dragleave', e => { if (!e.relatedTarget) markOver(null); });
window.addEventListener('drop', e => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  const li = overCard;
  markOver(null);
  open();
  if (shared() && li && li.dataset.tid) treasureFiles(e.dataTransfer.files, li.dataset.tid);
  else if (shared()) fileToBackdrop(e.dataTransfer.files);
  else filesToItems(e.dataTransfer.files, li ? li.dataset.id : null);
});

/* ---------------- 열기 / 닫기 ---------------- */
function open() {
  syncConfig();
  panel.hidden = false;
  document.body.classList.add('pp-editing');
  toggleBtn.setAttribute('aria-expanded', 'true');
}
function close() {
  stopPlace();
  applyNow();
  panel.hidden = true;
  document.body.classList.remove('pp-editing');
  toggleBtn.setAttribute('aria-expanded', 'false');
}
function toggle() { if (panel.hidden) open(); else close(); }

/* ---------------- 시작 ---------------- */
document.head.appendChild(style);
document.body.appendChild(place);
document.body.appendChild(panel);
const ui = document.querySelector('.ui');
if (ui) ui.prepend(toggleBtn);
renderAll();
syncConfig(true);
setStatus(`${PT.source} 내용을 편집합니다. 바꾼 값은 바로 적용되고 자동으로 저장됩니다.`);

store.get(DRAFT_KEY).then(rec => {
  if (!rec || !rec.content) return;
  draft = PT.normalize(rec.content, true);
  if (NAME_RE.test(rec.name || '')) exportName = rec.name;
  renderAll();
  applyNow();
  setStatus(`${when(rec.savedAt)}에 저장한 내용이 적용되어 있습니다. 파일 내용으로 돌아가려면 '되돌리기'를 누르세요.`);
}).catch(() => {});

window.paperEditor = {
  open, close, toggle,
  exportText: () => fileText(NAME_RE.test(exportName) ? exportName : PT.setName),
  addFiles: files => filesToItems(files, null),
};
})();
