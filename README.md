# Mobile Wedding Invitation

2026년 11월 7일 결혼식을 위해 만든 모바일 청첩장입니다. 현재는 매끈한 선과
부드러운 명암의 일러스트로 사진을 교체한 보존판입니다. 청첩장 3개의 주소와
구성, 갤러리 파일명과 순서를 유지하며 계좌번호는 모두 마스킹합니다.

## 청첩장 3종

| 청첩장 | 주소 | 구성 |
| --- | --- | --- |
| 기본 | [청첩장 열기](https://tangeroooo.github.io/mobile-wedding-invitation/) | 기본 글자 크기, 배경음악, 신랑·신부 계좌 안내 |
| A | [청첩장 A 열기](https://tangeroooo.github.io/mobile-wedding-invitation/invitation-a/) | 큰 글자, 간결한 표지 전환, 부모님을 먼저 표시하는 계좌 안내, 배경음악 없음 |
| B | [청첩장 B 열기](https://tangeroooo.github.io/mobile-wedding-invitation/invitation-b/) | A와 같은 큰 글자 구성, 별도의 이름·가족 표기, 배경음악 없음 |

세 버전은 인사말, 예식 달력, 일러스트 갤러리, 오시는 길, 감사 인사와 공유
기능을 제공합니다. 각 버전의 공유 카드와 캘린더 파일은 별도로 생성됩니다.
표지 애니메이션과 갤러리 스와이프를 유지하고, 동작 줄이기 설정도 지원합니다.

## Design Lab

[Design Lab 열기](https://tangeroooo.github.io/mobile-wedding-invitation/design-lab/)

Warm 13종과 Modern 11종, 총 24개 청첩장 디자인을 비교하는 실험 공간입니다.
최대 3개 후보를 선택하고 전체 청첩장 구성과 타이포그래피를 살펴볼 수 있습니다.
`두 개의 장면` 시안은 Day/Night 분위기를 비교할 수 있으며, 붓글씨 비교 기능도
제공합니다. 선택 결과는 현재 브라우저에 저장됩니다. Lab의 가상 인물·이름과
계좌 예시는 실제 청첩장 데이터와 구분됩니다.

[초안 스튜디오](https://tangeroooo.github.io/mobile-wedding-invitation/draft/)에서는
표지 레터링 위치·크기·회전·색상과 본문 문구를 편집하고 JSON으로 가져오기·내보내기할
수 있습니다. 편집 내용은 해당 브라우저에만 저장되며 공개 청첩장을 직접 변경하지
않습니다. 이전 설정을 불러와도 계좌번호는 마스킹됩니다.

## 이미지와 개인정보

- 원본 JPEG 27장(`1`–`25`, `21-1`, `21-2`)과 표지 원본 `intro.jpg`, `main.jpg`는
  로컬 `images/`에 보존합니다. 이 디렉터리는 Git에서 제외되며 배포하지 않습니다.
- 승인된 일러스트 원본은 로컬 `images/illustrations/`에 동일한 기본 파일명으로
  보관합니다. 생성에는 내장 image_gen을 사용했습니다. 화풍은 매끈한 선, 자연스럽게
  단순화한 얼굴, 드레스 레이어와 주름을 살린 표현입니다.
  [생성 프롬프트와 파일 대응](docs/illustration-generation.md)을 함께 기록했습니다.
- 공개 자산은 `public/images/draft/`입니다. 표지 800/1400 파일명, 갤러리
  `01`–`25` 및 `21-1`, `21-2`의 320/1200 파일명과 숫자 순서를 유지합니다.
  `21` 다음에 `21-1`, `21-2`, `22`가 이어집니다. 처음 보이는 10장 콜라주의 배치도 유지합니다.
- 공유 이미지 3종은 일러스트 메인 표지로 다시 생성합니다. 지도와 약도는 안내
  정확성을 위해 원래 자산을 유지합니다. 저작권 안내는 각 자산 폴더에 있습니다.
- 계좌번호는 소스에서 제거하고 `***-***-******`로 표시합니다. 계좌 복사를 제공하지
  않으며 초안의 입력·저장·가져오기·내보내기에도 같은 마스킹을 적용합니다.
- `noindex, nofollow`는 검색 제외 요청일 뿐 접근 제어는 아닙니다. 일러스트 역시
  익명성을 보장하지 않습니다.

현재 공개 소스는 보존판 한 커밋으로 시작합니다. 과거 이력을 포함한 오래된 clone을
다시 push하거나 merge하지 마세요. 필요하면 새로 clone한 뒤 변경 사항만 옮깁니다.
이력 재작성만으로 외부 사본이나 GitHub의 과거 SHA 캐시까지 삭제되는 것은 아닙니다.
서버의 캐시·객체 완전 삭제는 [GitHub의 민감정보 삭제 안내](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)를 따릅니다.

## 실행과 검증

```bash
npm ci
npm run dev
```

```bash
npm run build
# 개발 서버가 실행 중이고 Chrome이 설치되어 있을 때
npm run test:draft
```

빌드는 승인된 공개 이미지의 목록·해시와 계좌 기본값을 검사하여, 원본 사진이
준비 스크립트 실행으로 다시 배포되는 일을 방지합니다. 이미지 변경 시에는 실제
일러스트인지 검토한 뒤 `docs/illustration-assets.json`을 함께 갱신해야 합니다.
[검증 결과와 기존 테스트의 제한](docs/archive-validation.md)을 기록했습니다.

로컬의 승인된 일러스트에서 웹용 파생 파일을 다시 만들려면:

```bash
node scripts/prepare-draft.mjs
node scripts/prepare-gallery.mjs
node scripts/prepare-share.mjs
```

이 스크립트들은 실제 사진 원본을 읽지 않습니다. 클린 clone에는 이미 최적화된
공개 일러스트가 포함되어 있으므로 일반 빌드에 로컬 원본이나 이미지 생성은 필요 없습니다.

## GitHub Pages 배포

`main`에 push하면 GitHub Actions가 의존성 설치, 보존판 자산 검사, 빌드를 실행하고
GitHub Pages에 배포합니다. 저장소 Pages의 Source는 `GitHub Actions`를 사용합니다.
Vite의 기준 경로는 `/mobile-wedding-invitation/`입니다.
카카오 공유 설정은 [공유 서비스 연결 안내](docs/sharing-setup.md)를 참고하세요.

## QR 코드

```bash
npm run qr
```

`public/qr/`에 각 청첩장 주소의 PNG와 SVG가 생성됩니다. A와 B는 색상과 큰 문자로
구분되며 배경은 투명합니다. 밝은 단색 영역에 배치하세요. 저장소 이름이나 GitHub
사용자명을 변경하면 청첩장 주소와 QR 코드도 변경해야 합니다.
