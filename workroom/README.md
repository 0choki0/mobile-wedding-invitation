# 고객 전용 청첩장 작업실

고객은 별도 설치 없이 HTTPS 주소와 접속 코드로 사용합니다.
이 PC에서 Node 서버가 실행되고, 공개 청첩장은 GitHub Pages에서 별도로 운영됩니다.

## 사용 흐름

1. 관리자 또는 고객 접속 코드로 로그인합니다.
2. 내용 편집 / 사진·파일 / AI 수정 / 코드 편집 중 원하는 방법으로 수정합니다.
3. 일반 편집을 저장하면 버전이 기록되고 모바일 미리보기가 생성됩니다.
4. 배포하기 → 확인을 누르면 공개 청첩장이 갱신됩니다.
5. 버전 기록에서 이전 상태를 복원하고 다시 배포할 수 있습니다.

코드 편집은 청첩장의 src, public, docs 및 HTML에 한정됩니다.
임의 터미널 명령, 패키지 설치, PC 설정 변경, 실제 DB 서버 생성은 고객에게 열지 않습니다.
이런 확장은 관리자가 별도로 구현해야 합니다. AI가 가짜 DB 기능을 만들지 않도록 안내합니다.

## 실행 / 종료

초기 의존성 설치는 프로젝트의 npm ci를 사용합니다.
그 다음 PowerShell에서:

    ./workroom/start.ps1
    ./workroom/stop.ps1

start.ps1은 이미 실행 중인 서버·터널을 중복 실행하지 않습니다.
공식 cloudflared 바이너리는 .workroom/bin/cloudflared.exe 위치에 둡니다.
공식 다운로드: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/

Quick Tunnel은 임시 개발 주소이며 PC·서버·터널이 실행 중일 때만 열립니다.
터널을 새로 만들면 주소가 바뀝니다. 고정 주소로 운영하려면 계정·도메인에 연결한 named tunnel이 필요합니다.

## 비공개 데이터와 권한

아래 파일은 모두 /.workroom/ 아래에 있으며 Git에서 제외됩니다.

- .env: 서버가 사용하는 API 키. OPENAI_API_KEY에 JSON 문자열 형태로 저장합니다.
- settings.json: 모델·API 주소·접속 코드의 해시. API 키는 이 파일에 저장하지 않습니다.
- access.txt: 관리자·고객용 최초 접속 코드. 외부에 공개하지 마세요.
- project/: 실제 편집하는 별도 Git 저장소.
- preview/: 현재 미리보기 빌드. 긴 임의 주소를 가진 미리보기 전용 파일입니다.
- publisher/: 정적 배포를 위한 별도 저장소.
- last-deployment.json: 마지막 배포 정보.

관리자만 AI 설정을 변경할 수 있습니다. 고객 API에 키나 GitHub 인증 정보는 반환하지 않습니다.
로그인 후 일반 편집·업로드·AI 도구 호출·빌드는 자동 처리합니다.
AI 수정은 원본을 직접 쓰지 않고 매 요청마다 별도 후보 폴더에서 진행합니다.
필수 구조·보존 조건·TypeScript·실제 빌드를 검사하고, 실패하면 검사 결과를 AI에 전달해 기본 3회 자동 보완합니다.
통과한 결과만 원본에 반영하고 버전을 기록합니다. 최종 실패·시간 초과·취소 시 후보를 버리고 기존 소스를 유지합니다.
작업 중 원본이 외부에서 변경되면 이를 덮어쓰지 않습니다.
첫 화면 레터링 설정과 폰트·애니메이션 파일을 기본으로 보호하며, 관리자가 AI 설정에서 보호 여부를 변경할 수 있습니다.
작업 제한은 기본 10분이며 관리자 화면에서 5~30분으로 조정할 수 있습니다. 자동 보완은 0~5회로 설정할 수 있습니다.
동시 요청은 최대 6건까지 대기열에서 순서대로 처리합니다.
실패 진단은 .workroom/ai-audit/에 기록하며 키와 원문 API 응답은 기록하지 않습니다.
고객 화면에서는 배포와 버전 복원 때만 확인합니다.
개발 중 Codex가 요청하는 실행 승인은 이 고객 사이트와 별개입니다.

OpenAI API는 Responses API로 연결하며, 다른 HTTPS OpenAI 호환 제공자는 Chat Completions 도구 호출을 사용합니다.
새 API 키는 관리자 AI 설정 화면에서 입력하세요. 키는 서버에만 저장됩니다.
현재 채팅의 Codex 인증 토큰이나 ChatGPT 로그인은 이 사이트에서 사용하지 않습니다.

## 배포 구조

- 원본 프로젝트 폴더의 진행 중인 수정은 변경하지 않습니다.
- 작업실 편집 원본은 workroom-source 브랜치에 저장됩니다.
- 검증된 정적 결과만 gh-pages 브랜치에 올립니다.
- GitHub Pages는 gh-pages 루트에서 게시합니다.
- 사용자 코드에서 프로젝트 설정이나 npm 스크립트를 실행하지 않고, 관리되는 Vite 설정과 TypeScript 검사로 빌드합니다.
- API 키와 서버 파일은 배포 산출물에 들어가지 않습니다.

관리자 PC의 Windows Git Credential Manager 인증을 사용하여 고정된 청첩장 저장소에 push합니다.
고객에게 GitHub 토큰을 전달하지 않습니다.
main을 직접 수정해서 배포하던 기존 GitHub Actions와 혼용하지 말고, 작업실 배포를 기준으로 운영하세요.

## 검증

    node --test tests/workroom.test.mjs
    node tests/workroom-browser.mjs

격리·자동 보완·원본 보존·작업 대기열의 회귀 검증:

    node --test tests/ai-transaction.test.mjs

실제 AI 호출 검증은 비용이 발생하며 시험 수정을 복원합니다:

    node tests/workroom-ai.mjs

고객 페이지는 CSP, HttpOnly 세션, 요청 출처 확인, 로그인 시도 제한으로 보호합니다.
미리보기는 동일 출처 권한을 주지 않는 sandbox iframe에서 실행합니다.
고객이 만든 코드는 PC 전체 권한으로 실행하는 셸이나 Codex 앱 세션에 연결되지 않습니다.
