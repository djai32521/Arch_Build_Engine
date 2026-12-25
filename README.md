# 🏛️ 아키 빌드 엔진 (Arch Build Engine)

> **Google AI Studio · Gemini API**와 Three.js로 만든 무료 건축 매스 스터디 웹앱
> 덩어리를 끌어 배치하고, 해를 옮기고, 대지 사진에 앉혀 보고, 부드러운 그림자의 렌더로 저장합니다.

**🔗 바로 사용:** https://djai32521.github.io/Arch_Build_Engine/
**🧪 데모 모드(API 키 없이 AI 설계 예시까지):** https://djai32521.github.io/Arch_Build_Engine/?demo

![목재 루버 도서관 매싱과 부드러운 그림자](docs/main_ko.png)

## 주요 기능

| 기능 | 설명 | API 키 |
|---|---|---|
| 🧱 3D 매싱 | 상자·ㄱ자·원통을 끌어 옮기고, 화살표를 끌어 층수 변경. 복제, 위에 쌓기, 되돌리기 | 불필요 |
| 🪟 입면과 지붕 | 커튼월·콘크리트 격자·벽돌·목재 루버·노출 콘크리트 / 평지붕·옥상 정원·박공·외쪽 경사 | 불필요 |
| ☀️ 태양과 그림자 | 위도·월·시각으로 해의 위치 계산, 하루 재생 | 불필요 |
| 📐 면적 수치 | 건축면적·연면적·건폐율·용적률·높이, 한도를 넘으면 빨간색 | 불필요 |
| 📷 대지 사진 합성 | 지평선·렌즈·눈높이·거리로 원근 맞추기, 앞가림 칠하기 | 불필요 |
| 🎞 누적 렌더 | 화면이 멈추면 빛을 흔들며 64번 그려 평균. 저장은 최대 3840×2160, 200회 | 불필요 |
| 🖊 스타일 4종 | 사실, 백색 모형, 청사진, 잉크 담채 | 불필요 |
| ✨ AI 매싱 | 말과 대지 사진으로 블록 배치를 JSON으로 제안 | 필요 |
| 💬 AI 검토 | 화면과 면적 수치로 비례·채광·입구 의견 | 필요 |
| 🖼 이미지 마감 | `gemini-nano-banana-3`로 재료와 조경 입히기(선택), 전후 비교 | 필요 |
| 📦 저장 | PNG, GLB, 프로젝트 JSON | 불필요 |

`?demo`의 AI 설계·검토는 **사전 준비된 예시**이며 실시간 생성 결과가 아닙니다. 예시 대지 이미지는 사진이 아니라 코드로 그린 그림입니다.

## 사용 방법

1. 예시 매싱을 고르거나 **+ 상자**로 시작합니다.
2. 블록을 눌러 선택하고 끌어 옮깁니다. 위쪽 화살표를 끌면 층수가 바뀝니다.
   단축키: 방향키 이동, `+` `-` 층수, `R` 회전, `D` 복제, `Delete` 삭제, `Ctrl+Z` 되돌리기
3. **대지** 탭에서 사진을 불러와 지평선과 렌즈부터 맞춥니다.
4. AI 기능은 [Google AI Studio](https://aistudio.google.com/apikey)에서 받은 키를 **API 키**에 저장한 뒤 씁니다. 기본 모델은 `gemini-4-neon`이며 `gemini-4-carbon`·`gemini-helium`·직접 입력을 고를 수 있습니다.
5. **렌더** 탭에서 크기와 횟수를 고르고 저장합니다.

## 핵심 아이디어: 흔들어서 평균 내기

```js
for (let i = 0; i < N; i++) {
  sun.position = sunDir + 작은_흔들림(i);      // 해는 점이 아니라 원판 → 부드러운 그림자
  sky.position = 반구_위의_한_점(i);           // 하늘 전체에서 오는 빛 → 구석이 어두워짐
  camera.jitter = 한_화소_안의_이동(i);        // 계단 현상 제거
  평균 = 평균 * i / (i + 1) + render() / (i + 1);
}
```

## 로컬 실행

```bash
git clone https://github.com/djai32521/Arch_Build_Engine.git
cd Arch_Build_Engine
npx serve .
```

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그
model.js     블록 데이터, 면적 계산, 태양 위치, 예시 매싱
build.js     평면 다각형 → 입면·지붕 상세 메시, 대지 주변
view.js      누적 렌더, 스타일 셰이더, 사진 카메라, 끌기 편집
site.js      코드로 그린 예시 대지 그림
app.js       UI, 편집 기록, Gemini 호출, 저장
i18n.js      한국어/영어 문구, 데모 예시
```

## 알아 두기

면적과 태양 위치는 검토용 근사값입니다. 발코니, 지하층, 대지 안의 공지, 일조 사선 같은 법규는 계산하지 않습니다. API 키와 작업은 브라우저 localStorage에만 저장되고, AI 기능을 쓸 때만 Google Gemini API로 요청이 갑니다.

## 시리즈 · 라이선스

**AI Studio 신작 10선** 10번째 앱입니다. MIT License.

---

### English

**Arch Build Engine** is a free massing-study tool in the browser. Drag boxes, L-shapes and drums around a site, pull the arrow to add floors, choose facades and roofs, and move the sun by latitude, month and hour. Set the building into your own site photo by matching the horizon and lens, and paint the foreground back over it. When the view rests, the app keeps re-rendering with jittered light and averages the passes for soft shadows. Export PNG, GLB or a project file. Optional Gemini features (your own key) propose massings as structured JSON, review them, and finish a view with an image model. The AI results in `?demo` are pre-made examples, not live output. Areas and sun angles are approximations for study, not code compliance.
