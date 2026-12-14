# 모바일 청첩장

서버나 DB 없이 GitHub Pages로 배포하는 개인 청첩장입니다.
[원본 프로젝트](https://github.com/Tangeroooo/mobile-wedding-invitation)를 바탕으로 제작했습니다.

## 현재 상태

- 기본, A, B 청첩장에 이준호 · 전예슬의 예식 정보와 양가 가족을 표시합니다.
- 예식은 2027년 3월 13일 토요일 오후 1시, 웨딩그룹 위더스 영등포 8층 엘린홀입니다.
- 달력·카운트다운·캘린더 파일을 제공하며, 전달받지 않은 종료 시간은 캘린더에 넣지 않습니다.
- 실제 예식장 지도 검색·전화 연결과 제공받은 교통·주차 안내를 표시합니다. 기존 예식장의 예시 약도·셔틀 버튼은 실제 안내에 표시하지 않습니다.
- 전달받은 계좌 5개(신랑측 2개, 신부측 3개)를 마스킹 없이 표시·복사·저장합니다.
- 에베소서 5:31–32 우리말성경·ESV 말씀을 함께 표시합니다. 사진·영문 이름은 아직 전달받지 않아 기존 일러스트를 유지하고 영문 이름 표기는 비워두었습니다.

## 실행

```sh
npm ci
npm run dev
npm run build
npm run lint
```

## 내 정보로 변경

본문 기본값은 src/draftCopy.ts에서 수정합니다. 공유 문구는 이 기본값을 사용합니다.
검색·카카오 미리보기용 제목과 설명은 index.html, invitation-a/index.html,
invitation-b/index.html에서도 함께 수정합니다.

/draft/의 편집값은 해당 브라우저에만 저장됩니다. 공개 청첩장을 바꾸려면
소스의 기본값을 수정하고 push해야 합니다.

## 내 GitHub에 배포

1. 내 계정에 저장소를 만들고 이 작업 폴더의 origin으로 연결합니다.
   origin은 https://github.com/0choki0/mobile-wedding-invitation.git 으로 연결했습니다.
   원본은 upstream으로 보관합니다. GitHub에서 저장소를 생성한 뒤 push합니다.
2. 저장소 Settings → Pages → Build and deployment → Source를 GitHub Actions로 설정합니다.
3. main에 push하거나 Actions에서 배포 워크플로를 실행합니다.

GitHub Actions에서는 저장소 소유자와 이름에 맞춰 기본 경로·공유 URL이 자동 설정됩니다.
커스텀 도메인을 쓰면 저장소 변수 VITE_PUBLIC_SITE_URL에 마지막 /까지 포함한 HTTPS 주소를 설정합니다.

배포 주소가 확정된 뒤 QR 코드를 생성하려면 PowerShell에서:

```powershell
$env:VITE_PUBLIC_SITE_URL = 'https://0choki0.github.io/mobile-wedding-invitation/'
npm run qr
```

카카오 JavaScript 키 설정은 docs/sharing-setup.md를 참고하세요.
원본 일러스트 자산 검증은 npm run build에 포함되어 있습니다.
