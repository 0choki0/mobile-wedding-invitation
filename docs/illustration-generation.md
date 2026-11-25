# Illustration generation record

생성 도구: 내장 `image_gen` (CLI/API 대체 경로 사용 안 함).

승인 기준: `main-middle.png`의 얼굴·선·명암 수준을 유지하면서 드레스의 주름과 튤 레이어만 조금 더 살린 `main-middle-dress-detail.png`.

## 저장 위치와 대응

- 로컬 원본: `images/{1..25,21-1,21-2,intro,main}.jpg`, 변경 없이 보존, Git 제외.
- 로컬 일러스트 마스터: `images/illustrations/`의 같은 기본 파일명 `.png`, Git 제외.
- `main.png`과 `10.png`는 승인된 표지 결과를 공유합니다.
- `intro.png`과 `5.png`도 원본이 같으므로 같은 일러스트를 공유합니다.
- 배포 파일: `public/images/draft/` 표지 4개와 갤러리 54개, `public/images/share/` 공유 이미지 3개.
- 번호 및 갤러리 순서: 1–21, 21-1, 21-2, 22–25.
- `14`, `15`의 흑백, `21-2`의 가로 구도, `22`의 거울 반사, `24`, `25`의 야간 조명을 유지했습니다.
- 원본의 장면·의상·포즈를 바탕으로 그린 생성 이미지이며 완전한 익명화나 원본과의 픽셀 단위 일치를 보장하지 않습니다.

## 승인된 메인 표지 편집 프롬프트

```text
Tool: built-in image_gen

Use case: precise-object-edit.
Image 1 is the approved base illustration main-middle.png and the EDIT TARGET.
Image 2 is the original photograph, supporting reference ONLY for the dress construction, layered tulle and fabric folds.
Edit ONLY the pink wedding dress in Image 1 to retain a little more of the original dress detail. Preserve everything else in Image 1 exactly: both faces and expressions, facial simplification level, skin shading, hair, hands, bodies, groom's navy suit, shoes, windows, garden shapes, lighting, color palette, composition, crop and smooth-line editorial illustration style. Do not redraw the people or upgrade facial realism.
On the bride's pink dress only: add moderately more delicate flowing fold lines, finer gathered pleats on the bodice, and several clearly distinguishable overlapping translucent tulle tiers across the voluminous skirt, guided by Image 2. Add restrained soft shadow bands under the ruffled layer edges to show depth. Keep the current pink palette, outer silhouette and existing broad fold arrangement. Details must remain smooth illustrated curves and simple translucent-looking color shapes, harmonious with Image 1. A modest increase in dress detail, not a fully photoreal dress. No lace, no embroidery, no beads, no glitter, no tiny mesh/net texture, no photographic fabric grain, no heavy painterly brush texture. Preserve the clean smooth linework and stylized rendering of the base.
Output the full original portrait 2:3 composition, not a crop. No text, frame or watermark.

```

## 나머지 사진의 공통 프롬프트

원본 사진을 첫 번째 입력, 승인된 표지 일러스트를 두 번째 스타일 참고 입력으로 사용했습니다. 해당 장면의 흑백·가로 구도·반사·야간 조명을 추가로 명시했습니다.

```text
Use case: style-transfer. Image 1 is the original photograph, the edit target. Image 2 is the APPROVED finished illustration and exact STYLE reference only. Redraw the entirety of Image 1 using the same level of stylization as Image 2: smooth fine dark contour lines, simplified clean color shapes, restrained soft cel shading, natural adult proportions with gently generalized illustrated faces, no precise photographic facial likeness or skin texture. Warm relaxed expressions matching the original. Hair in flowing grouped outlined locks. Clothing rendered as smooth broad color planes with elegant folds. Preserve moderately detailed wedding dress construction: distinct overlapping tulle layers, graceful fine pleats and delicate edge curves and soft shadows; retain original lace or trim ONLY if actually present, drawing rather than photographing it. No tiny fabric mesh, weave, skin pores, photorealistic hair or optical bokeh. Background completely redrawn in smooth simplified shapes. Preserve EXACTLY Image 1's subject count, original composition and portrait/landscape orientation, poses, expressions, outfits and colors, props, setting, lighting mood and original crop. Never borrow Image 2's poses, pink dress, windows or garden if not in Image 1. Keep framing faithful; no invented extra people/limbs, no extra props, no missing hands. Clear mature editorial illustration, not photorealistic, not anime, no giant eyes, no rough watercolor or painterly texture. No added lettering, no border, no watermark. One finished image.

```
