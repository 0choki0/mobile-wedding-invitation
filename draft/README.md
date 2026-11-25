# Invitation Draft Studio

[초안 스튜디오](https://tangeroooo.github.io/mobile-wedding-invitation/draft/)는
세 공개 청첩장과 별도로 디자인을 편집하는 브라우저 작업 공간입니다.
Design Lab에서 연결되며 로그인 보호 기능은 없습니다.

- 표지의 영문 레터링을 드래그하고 크기·회전·색상을 조정할 수 있습니다.
- 본문 문구, 예식 날짜와 시간, 장소를 편집할 수 있습니다.
- 변경 내용은 localStorage에 자동 저장되며 JSON 가져오기·내보내기를 지원합니다.
- `/draft/?mode=preview`는 브라우저에 저장된 편집 결과를 보여줍니다.
- `/draft/?mode=preview&source=published`는 공개 기본값을 보여줍니다.
- 계좌번호는 입력·가져오기·저장·내보내기에서 항상 마스킹되고 복사 기능은 없습니다.
  예전 브라우저 설정의 계좌번호도 불러올 때 마스킹으로 교체합니다.
- 갤러리는 기존 10장 콜라주와 27장 전체 스와이프 뷰어를 유지합니다.
  표지·갤러리는 모두 승인된 일러스트를 사용합니다. 파일명과 순서는 유지합니다.
- 달력 ICS, 지도·약도, BGM, 공유와 동작 줄이기 지원을 유지합니다.
- 편집 결과를 다른 방문자에게 반영하려면 소스 기본값을 수정하여 별도로 배포합니다.

원본 사진은 Git에서 제외한 로컬 `images/`에 보관합니다. 이미지 준비 스크립트는
`images/illustrations/`의 일러스트만 사용합니다. 공개 자산과 폰트 사용 조건은
`public/images/draft/ASSET-NOTICES.md`를 확인하세요.
