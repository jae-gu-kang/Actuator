# estonia — 함정 · 무인기 착함 3D

주소: https://jaegukang.com/estonia/ · 단위 m, 함정 전장 95 m / 무인기 윙스팬 5 m (같은 축척)

- `deck_texture.py`, `textures.py` → 갑판 · 바다 텍스처 (numpy, Pillow)
- `ship.py`, `uav.py` (`common.py`) → Blender 5.x 에서 모델을 만들고 텍스처를 구워 GLB 로 내보낸다
- `app.js`, `water.js` → 웹 화면. three.js 0.188 과 함께 `../app.js` 로 묶는다

```sh
python3 deck_texture.py out/deck.png && python3 textures.py out
Blender -b -P ship.py -- out out/deck.png      # 뒤에 preview 를 붙이면 미리보기만
Blender -b -P uav.py -- out                    # 번들 numpy 오류가 나면 BL_NUMPY=<numpy 가 든 폴더>
cp out/{ship,uav}.glb out/{water_normal,foam}.jpg out/ship_heights.json ../assets/
npm i three@0.188 esbuild && npx esbuild app.js --bundle --minify --format=esm --target=es2022 --legal-comments=eof --outfile=../app.js
```
