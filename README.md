# 지역 교육지도

## 인천 배포본

인천 학교·분교 562개 기록, 8개 지표와 2022~2026년 인천 전체·군구·학교별 추세를 제공한다. 학교급별 추세, 학교 검색, 지도 묶음 선택, 밝은/어두운 테마(기기 설정 따르기 포함)·글자 크기 선택을 지원한다. 각종학교·방송통신중·고등학교·유치원 등은 목록과 합계에 포함하지 않는다. 통계 기준일은 2026-04-01이며, 현행 지도 경계와 과거 통계의 군구 기준을 구분한다.

학교 이름은 초성(`ㅅㅈㅊ`)이나 줄임말(`인천여고`)로도 찾는다. 지표·군구·학교·검색 조건은 주소에 담기며 패널의 `링크 복사`로 같은 화면을 공유한다(지도 위치는 제외). `학교 찾기`에서 검색 결과를, `지역 비교`에서 11개 군·구의 8개 지표를 CSV로 저장할 수 있다. 파일에는 기준일·출처·적용 조건과 자료의 한계가 함께 들어가며 한글 Excel에서 바로 열린다.

`지도 설정 → 배경지도`에서 자동·일반·백지도·야간·위성·끄기를 선택한다. 기본 자동 모드는 라이트 화면에서 백지도, 다크 화면에서 야간지도를 사용한다. 직접 선택한 지도는 테마 변경과 새로고침 후에도 유지된다. 위성지도에는 도로·지명 레이어를 함께 표시하고, 학교·군구 이름표와 확대 버튼도 화면 테마에 맞춘다.

```powershell
npm ci
$env:NEXT_PUBLIC_EDU_MAP_PROFILE = 'incheon'
npm run dev
```

Vercel에서는 저장소 루트를 선택하고 Node.js 22, Framework `Next.js`, Build Command `npm run build`를 사용한다. 환경변수 `NEXT_PUBLIC_EDU_MAP_PROFILE=incheon`을 Preview/Production/Development에 지정한다. 데이터는 `public/data/incheon/`의 커밋된 정적 파일을 사용하므로 배포 중 원자료 다운로드가 필요하지 않다. 환경변수를 지정하지 않은 기존 앱은 전북 프로필을 유지한다.

[프로필·재생성 안내](docs/REGION_PROFILE.md)와 [자료 검증 결과 및 남은 확인](docs/INCHEON_VERIFICATION.md)을 참고한다.

## 공통 기능과 전북 예시

시도별 학교와 시군구 교육통계를 살펴보는 오픈소스 Next.js 대시보드입니다. 이 저장소는 **전북특별자치도** profile을 첫 예시로 포함합니다. 밝은 모형 도시를 배경으로 선택한 교육지표만 색으로 강조합니다.

기본 화면은 학생 분포입니다. 넓게 보면 학교별 학생수를 가중한 상대 집중도를, 줌 13부터는 학교별 크기와 색을 보여줍니다. 학급당·교원당 학생수는 고정 크기 점의 색으로, 지역 집계는 시군 면의 색으로 표시합니다. 배경지도 종류는 지도 설정에서 선택하며, 전북의 입체 화면에서는 가까이 확대하면 건물 윤곽을 약 18% 불투명도로 표시합니다. 학교 이름은 줌 15부터 나타나고 선택한 학교는 먼저 표시합니다.

상단의 `학생 분포 · 교육여건 · 작은학교 · 특수교육 · 지역 변화`로 주제를 바꾸고 `전체 지표`에서 18개 지표를, `교육문제`에서 10개 질문을 선택합니다. `학교·통계`에서 검색·학교 상세·시군 비교를 엽니다. 목록과 학교 지도는 같은 필터를 쓰며 패널을 바꿔도 선택 지표가 유지됩니다. 1024px 미만에서는 패널을 하단에서 열고, WebGL 사용 불가·지도 오류일 때는 표로 대체합니다.

`시군 통계` 탭에서는 선택 지표의 전북 전체 또는 선택 시군 **시계열 추이**를 볼 수 있습니다. 2022~2026년 값이 있는 지표는 연도를 눌러 값과 전년 대비 변화를 확인합니다. 자료가 한 해만 있는 지표는 추이를 임의로 만들지 않습니다. 교육문제 화면에서도 학생수·작은학교·신입생 0명과 일반학교 특수교육처럼 같은 범위의 연도별 자료가 있는 경우 추이를 제공합니다.

`지도 설정`에서 자동 표현(기본), 원통, 점을 선택할 수 있습니다. 기존 `schoolChart=columns|dots`, `scene=flat|city`, 지표·지역 URL을 유지합니다. 표현 원칙과 검증 방법은 [교육현황 지도 문서](docs/education-city/README.md)를 참고하세요.


## 다른 지역에서 사용하기

지역별 데이터만 준비해 같은 지도를 만들 수 있도록 지역 profile 구조를 사용합니다. 전북 profile의 시군 코드·경계 규칙·KESS 필터·수동 보정·교육정책 질문은 `src/lib/profiles/jeonbuk.ts`와 `src/lib/profiles/jeonbuk/`에 모여 있습니다.

새 지역은 전북 profile을 복사해 설정하고 원천자료를 넣은 뒤 아래 명령을 실행합니다.

```bash
npm run data:build -- --profile=<지역ID>
NEXT_PUBLIC_EDU_MAP_PROFILE=<지역ID> npm run dev
```

구체적인 입력 파일, 정책 질문 작성 기준, 데이터 재배포 원칙은 [지역 profile 안내](docs/REGION_PROFILE.md)를 참고하세요.

## 요구 버전

| 항목 | 버전 |
| --- | --- |
| Node.js | 22.x (`.nvmrc` 참고 — `nvm use`) |
| npm | 10.x 이상 |
| Next.js | 16.5.x |
| React | 19.3.x |
| deck.gl (`@deck.gl/*`) | 9.4.0 |
| deck.gl `geo-layers`·`extensions`·`mesh-layers` | 9.4.0 |
| `@luma.gl/effects` | 9.4.2 |

## 명령어

| 명령어 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 (http://localhost:3000) |
| `npm run build` | 프로덕션 빌드 |
| `npm start` | 빌드 결과 실행 |
| `npm run lint` | ESLint 검사 |
| `npm run typecheck` | `tsc --noEmit` 타입 검사 |
| `npm test` | 단위 테스트 (vitest, 1회 실행) |
| `npm run test:watch` | 단위 테스트 (watch 모드) |
| `npm run e2e` | E2E 테스트 (Playwright) |
| `npm run data:regions` | 시군 경계/행정구역 데이터 생성 |
| `npm run data:emd` | 시군별 읍면동 경계 데이터 생성 (`public/data/emd/<시군코드>.geojson`) |
| `npm run data:kess` | KESS 교육통계 원본 수집·파싱 |
| `npm run data:schools` | 학교 목록/위치 데이터 생성 |
| `npm run data:indicators` | 지표 집계 데이터 생성 |
| `npm run data:charset` | 폰트/문자셋 서브셋 생성 |
| `npm run data:validate` | 생성된 데이터 검증 |
| `npm run data:build` | `regions → emd → kess → schools → indicators → issues → charset → validate` 순으로 데이터 파이프라인 전체 실행 (학교 점 레이어 포함) |
| `npm run social:build` | 시군 경계로 공유 썸네일과 파비콘 생성 |

## CI

GitHub Actions(`.github/workflows/ci.yml`)가 push/PR마다 데이터 검증(`data:validate`)·typecheck·lint·단위 테스트·build를 `build` 잡에서, e2e(Playwright)를 이어지는 `e2e` 잡에서 실행합니다. 배포본인 인천 프로필은 `build-incheon`(자료 검증 `data:validate:incheon`·typecheck·build)과 `e2e-incheon`(`e2e/incheon-*.spec.ts` 전체와 모바일·터치 스펙)에서 따로 검사합니다. `closed-frame`은 건물 자료를 받는 격리된 iframe이 이 사이트의 CSP 아래에서 동작하는지 Firefox와 WebKit(Safari 엔진)에서 확인합니다. 첫 푸시 시 GitHub Actions 로그를 확인하세요 (원격 저장소 연결 후 첫 실행).

## 배포 (Vercel)

1. Vercel 대시보드에서 "Add New Project" → 이 저장소(GitHub)를 import 합니다.
2. 빌드 설정은 기본값을 그대로 씁니다 — Framework Preset이 자동으로 "Next.js"로 인식되고, Build Command(`next build` = `npm run build`)·Output Directory·Install Command(`npm ci`) 모두 손댈 필요가 없습니다. Node.js 버전은 Vercel이 `package.json`의 `engines.node`(프로젝트 설정에서도 지정 가능)를 기준으로 선택합니다 — `.nvmrc`는 로컬 `nvm use` 전용이며 Vercel은 이를 읽지 않습니다.
3. 배경지도를 표시하려면 `NEXT_PUBLIC_VWORLD_KEY`를 설정합니다. 키가 없어도 학교·경계·통계 기능은 동작합니다. 지표·경계·학교 데이터는 저장소의 `public/data/` 정적 파일을 사용합니다. 인천은 평면 지도를 사용하며, 전북은 지도 설정에서 입체·평면을 선택할 수 있습니다.
   - 발급: [브이월드 오픈API](https://www.vworld.kr/dev/v4dv_openapireferrer_s001.do)에서 무료로 키를 발급받고, 사용할 배포 도메인(예: `xxx.vercel.app`, 커스텀 도메인)을 인증키 관리에 등록합니다.
   - Vercel 프로젝트 설정 → Environment Variables 에 `NEXT_PUBLIC_VWORLD_KEY`를 Config 유형으로 추가하고 재배포합니다(Production/Preview 모두 필요하면 각각 등록). 이 변수는 브라우저 지도 요청에 사용되므로 배포 도메인을 인증키 관리에 등록해야 합니다. `vercel env add NEXT_PUBLIC_VWORLD_KEY production` 로도 등록할 수 있습니다.
   - 로컬 개발은 `.env.local`(`.gitignore`됨 — 커밋되지 않음)에 같은 키를 넣으면 됩니다.
   - 브이월드는 잘못된 키에도 HTTP 200과 XML 오류 본문을 반환할 수 있습니다. 이미지 해석 실패까지 감지해 지도에 안내와 재시도 버튼을 표시합니다. 실패해도 학교·통계는 계속 이용할 수 있습니다.
   - (`NEXT_PUBLIC_E2E` 는 Playwright e2e 전용으로 `playwright.config.ts` 가 테스트 실행 시에만 주입하며, 배포본에는 전혀 관여하지 않습니다.)
4. Deploy를 누르면 끝입니다. 이후 `main`(또는 배포 대상 브랜치)에 푸시할 때마다 Vercel이 자동으로 재배포합니다.
5. 데이터를 갱신했다면(아래 "데이터 갱신 절차" 참고) 재빌드된 `public/data/**` 를 포함한 커밋을 푸시하는 것만으로 배포본에도 반영됩니다 — 별도의 배포 시점 데이터 빌드 단계는 없습니다(파이프라인은 로컬/CI에서 미리 실행해 결과 JSON을 커밋하는 방식).

카카오톡 등 공유 미리보기에는 1200×630 PNG와 Open Graph 제목·설명을 사용합니다. 다른 지역으로 배포할 때는 `NEXT_PUBLIC_SITE_URL`을 해당 공개 주소로 설정하고, 경계 데이터를 생성한 뒤 `SOCIAL_PROVINCE_NAME`, `SOCIAL_SHORT_NAME`, `SOCIAL_SITE_HOST`를 지정해 `npm run social:build`를 실행하세요. 생성된 `public/social-preview.png`와 `src/app`의 아이콘 파일을 함께 커밋해야 합니다.

인천 공유 카드는 `npm run social:build -- --profile=incheon`으로 생성합니다. 인천 경계와 서비스 소개를 담은 `public/social-preview-incheon.png` 및 SVG를 만들며 기존 아이콘은 유지합니다. 인천 프로필의 기본 공유 주소는 `https://ice-eduinfo-map.vercel.app`이며, 별도 도메인을 쓸 때만 `NEXT_PUBLIC_SITE_URL`로 지정합니다. OG와 X(Twitter) 카드에는 같은 제목·설명·이미지가 적용됩니다.

## 데이터 갱신 절차

1. **원천 파일을 `data/raw/` 에 새로 받습니다.** 이 저장소의 파이프라인은 소스 파일의 **기준일자를 파일명에서 직접 읽습니다** — 임의로 "오늘 날짜"를 쓰지 않습니다(`scripts/pipeline/sources.ts`의 `referenceDateFromFilename` 참고):
   - 학교 위치: `한국교육시설안전원_초중등학교위치_YYYYMMDD.csv` (예: `..._20260320.csv` → 기준일 2026-03-20). 파일이 없거나 이 규칙에 맞지 않으면 `data:schools` 가 예상 파일명을 알려주며 실패합니다.
   - 폐교재산 현황: `전북특별자치도교육청_폐교재산 현황_YYYYMMDD.csv` — 마찬가지로 파일명 끝의 날짜가 기준일자입니다.
   - 행정구역 경계: `data/raw/admdongkor-ver20260701.geojson` — 파일명의 `verYYYYMMDD` 가 기준일자입니다. 새 버전을 받으면 `scripts/pipeline/sources.ts`의 `BOUNDARY_SOURCE.url`(vuski/admdongkor의 새 `verYYYYMMDD` 태그)도 함께 갱신해야 합니다.
   - KESS 교육기본통계: `kess-<연도>.xlsx` (예: `kess-2026.xlsx`) — 파일명이 아니라 파일 내용에서 기준일자를 읽습니다(`npm run data:kess` 실행 로그의 `referenceDate=...` 로 확인 가능). `data:kess`가 `data/raw/`에 없는 연도 파일을 자동으로 내려받으려 시도합니다.
2. **`npm run data:build` 를 실행합니다.** `regions → emd → kess → schools → indicators → issues → charset → validate` 순으로 전체 파이프라인이 돌고, 마지막 `data:validate` 단계가 실패하면(학교수/학생수/교원수 공식치 대비 오차, 좌표-시군 정합성, 매칭률 100% 등) 0이 아닌 종료 코드와 함께 무엇이 틀렸는지 표로 보여줍니다 — 이 단계를 통과하지 못한 데이터는 커밋하지 않습니다.
3. **`git status`/`git diff public/data/` 로 실제 변경 내용을 확인합니다.** `public/data/manifest.json`의 `builtAt` 필드는 실행할 때마다 항상 바뀌므로, 그 외 내용이 정말 달라졌는지(지표 값, 연도, 학교 수 등) 확인한 뒤 커밋하세요. `builtAt`만 바뀌고 나머지가 동일하다면(원천 데이터가 그대로인 재실행 등) 그 변경은 커밋하지 않아도 됩니다.
4. `public/data/**`(그리고 필요 시 `data/interim/**`, `data/manual/label-offsets.json` 처럼 수동으로 조정한 파일)를 커밋합니다. `data/raw/**` 는 원천 파일이라 `.gitignore` 로 제외되어 있으니 커밋하지 않습니다.

`data:schools`(및 전체 `data:build`)는 `data/raw/`에서 `한국교육시설안전원_초중등학교위치_` 로 시작하는 CSV 파일을 찾습니다. 수동 매칭 보정은 `data/manual/school-aliases.json`(`"KESS 학교명|시군코드": "위치 CSV 학교ID"`)에 근거(주소 일치 등)가 있는 경우에만 추가합니다. 시군 라벨이 겹쳐 보이는 경우의 픽셀 보정값은 `data/manual/label-offsets.json`(`{ "지역코드": [dx, dy] }`)에 있으며, `data:regions` 가 이를 읽어(1px ≈ 250m, `build-regions.ts`의 `LABEL_OFFSET_METERS_PER_PX`) `regions.geojson`의 `properties.labelPoint` 자체를 지리적으로 옮깁니다 — CollisionFilterExtension의 충돌 가시성 판정이 라벨의 원래(오프셋 미반영) 앵커 좌표를 쓰기 때문에, 렌더 타임 픽셀 오프셋 대신 빌드 타임에 앵커를 옮겨야 라벨이 항상 보입니다(Task B fix round 1).

## 데이터 출처 및 라이선스

- **KESS 교육기본통계 학교별 데이터셋** (한국교육개발원 교육통계서비스) — 지표(학생수/학교수/교원수 등)의 원천. 기준일은 화면 하단 범례와 Footer에 표기됩니다.
- **한국교육시설안전원 초중등학교위치 표준데이터** (data.go.kr) — 초·중·고 학교 위치의 기본 출처입니다. 특수학교 위치는 학교 공식 안내로 보완하며 상세 카드의 출처와 확인일을 표시합니다. 위치가 없는 레코드는 집계·목록에 남기되 지도에는 표시하지 않습니다.
- **전북특별자치도교육청 폐교재산 현황** (공공데이터포털) — 폐교 지표(폐교 수/미활용 폐교 수/최근 10년 폐교 수)와 RegionPanel의 폐교 목록의 원천. 원천 파일의 게시(갱신)일이 데이터 기준일과 다른 경우 Footer에 "기준일 …(게시 …)" 형식으로 둘 다 표기합니다.
- **통계청 SGIS 기반 행정동 경계** (vuski/admdongkor, `HangJeongDong_ver20260701.geojson`) — 시군 경계·라벨 위치의 원천. [vuski/admdongkor](https://github.com/vuski/admdongkor) 저장소는 **CC BY 4.0** 라이선스로 배포되며, 이 프로젝트는 그 경계 데이터를 단순화·가공해 `public/data/regions.geojson`/`neighbors.geojson`(`npm run data:regions`)과, 선택한 시군의 하위 읍면동 경계선용 `public/data/emd/<시군코드>.geojson` 14개(`npm run data:emd`)로 다시 배포합니다 — 출처 표기(CC BY 4.0이 요구하는 저작자 표시)는 화면 하단 Footer와 이 문서에 명시합니다.
- **배경지도: 국토교통부 브이월드(VWorld) 오픈API** (`Base`·`white`·`midnight`·`Satellite`·`Hybrid` WMTS 타일) — 브라우저에서 직접 호출하며 지도에 출처를 표시합니다. [WMTS 공식 문서](https://www.vworld.kr/dev/v4dv_wmtsguide_s001.do)

`xlsx` 패키지(devDependency)는 KESS `.xlsx` 원본을 읽는 데이터 파이프라인 전용(`scripts/pipeline/parse-kess.ts` 등)이며, 브라우저로 번들되지 않습니다 — 알려진 보안 권고(advisory)가 있으나 런타임 노출 범위 밖이라 별도 조치 없이 유지합니다.

이 프로젝트의 소스 코드는 [MIT 라이선스](LICENSE)로 공개합니다. 원자료와 생성 데이터에는 각 출처의 이용 조건이 별도로 적용됩니다. 원천 파일은 저장소에 포함하지 않습니다.

## 1차 범위에서 제외된 항목

- **다문화(이주배경) 학생 지표** — KESS 통계표(`[주제별] 이주배경(유형별) 학생수`)는 존재하지만, 공개 출처에서 시군 단위로 분해된 데이터를 확보하지 못해 1차 범위에서 제외했습니다.
- **연도 슬라이더** — 특정 연도를 직접 골라보는 UI는 1차 범위에 포함되지 않았습니다. 연도별 추이는 시군 선택 시 RegionPanel의 스파크라인으로 확인할 수 있습니다.
- **배경 타일 지도** — 브이월드 일반·백지도·야간·위성지도와 테마 자동 연동을 제공합니다. `NEXT_PUBLIC_VWORLD_KEY`가 필요합니다.


## 교육문제 탐색

`교육문제` 탭에서 질문을 선택하면 지표의 집계 단위에 맞춰 학교별 색 또는 시군별 현황을 표시하고 관련 학교를 목록으로 보여줍니다. 지도·비교 목록·범례는 동일한 모델을 사용합니다. `view=issues&issue=regional-sustainability&issueMetric=designation&region=52720`처럼 질문·지표·지역을 URL로 공유할 수 있습니다. 기존 `indicator`·`region` 링크도 유지됩니다.

공개 질문은 학교 규모, 지역의 지속가능성, 특수교육, 폐교 활용, 기초학력, 독서, 돌봄, 마음건강, 진로, AI 교육의 열 가지입니다. 각 질문에서 자료가 확인된 지표를 전환해 볼 수 있습니다.

- **지역의 지속가능성과 학교**: 행정안전부 인구감소지역·관심지역 지정 현황, 2022→2026 학생수 증감률, 본교 중 학생 60명 이하 학교 비율, 신입생 0명 본교 수.
- **특수교육의 지역별 분포**: 일반학교 특수학급 수·특수교육 학생수와 특수학교 수를 구분합니다. 좌표가 없는 특수학교 11개교도 집계와 목록에 포함합니다.
- **기초학력·독서·돌봄·마음건강·진로·AI 교육**: 교육청 공식 기관·사업 명단, 지역아동센터 표준데이터, KESS 정규 사서·상담교사 현황을 활용합니다. 자원별 주소·연락처·수록 범위와 기준일은 [교육 자원 데이터 안내](docs/ISSUE_RESOURCES.md)에 기록했습니다.

공식 지정은 미래 소멸 예측이 아니며, 소규모학교 기준은 앱의 탐색 기준입니다. 결측값은 0으로 바꾸지 않습니다. 정책 문서 발행일, 교육통계 기준일, 지정 현황 확인일을 구분해 표시합니다.

### 출처와 갱신

- 정책 질문의 근거: [전북교육청 인수위원회 활동 백서](https://www.jbe.go.kr/board/view.jbe?boardId=BBS_0000002&dataSid=1160997), 2026-08-05 발행. 과제 번호와 쪽수는 `src/lib/issues/registry.ts`에 기록합니다.
- 지정 현황: [행정안전부 인구감소지역 지정](https://www.mois.go.kr/frt/sub/a06/b06/populationDecline/screen.do). `data/manual/population-designations.json`의 상태와 확인일을 공식 자료와 대조해 갱신합니다.
- 학교별 교육통계: 기존 KESS 원천의 KEDI 코드를 기준으로 학교명·시군·학교급·분교 여부까지 대조합니다. `npm run data:issues`가 `public/data/education-issues.json`을 생성하며 `npm run data:validate`가 14개 시군과 학교별 자료의 식별자·값을 검증합니다.

교육문제 자료는 해당 탭에서 별도로 불러오며 실패 시 다시 시도할 수 있습니다. 기존 학교 탐색에는 영향을 주지 않습니다. 갱신 시 학교 자료와 교육문제 자료를 함께 생성·검증·배포합니다.

새 지표는 지역코드·연도·집계 단위·결측값과 출처를 검증한 뒤 공개합니다. 자료가 수록되지 않은 지역은 0으로 표시하지 않으며, 기관 수나 교사 배치만으로 서비스의 충분성을 판정하지 않습니다.
