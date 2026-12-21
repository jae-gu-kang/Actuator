import { Water } from 'three/addons/objects/Water.js';
// three.js Water 의 평면 반사는 그대로 쓰고, 물결 · 항적 거품 · 수평선 처리를 새로 쓴다.
export function makeSea(geometry, opts) {
  const sea = new Water(geometry, opts), m = sea.material;
  m.uniforms.foamSampler = { value: opts.foam };
  m.uniforms.speed = { value: 5.0 };
  m.uniforms.horizon = { value: opts.horizon };
  m.fragmentShader = /* glsl */`
  uniform sampler2D mirrorSampler, normalSampler, foamSampler;
  uniform float time, speed;
  uniform vec3 sunColor, sunDirection, eye, waterColor, horizon;
  varying vec4 mirrorCoord, worldPosition;
  #include <common>
  #include <packing>
  #include <bsdfs>
  #include <fog_pars_fragment>
  #include <logdepthbuf_pars_fragment>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  vec2 nrm(vec2 p){ return texture2D(normalSampler, p).xy * 2.0 - 1.0; }
  float halfWidth(float x){           // 수선에서의 선체 반폭 (ship.py 의 fw 와 같은 식)
    float t = clamp((x + 46.6) / 88.0, 0.0, 1.0);
    return 6.08 * (t < .45 ? .93 + .07 * smoothstep(0., .35, t) : max(0., 1. - pow((t - .45) / .55, 1.75)));
  }
  void main(){
    #include <logdepthbuf_fragment>
    vec3 toEye = eye - worldPosition.xyz; float dist = length(toEye); vec3 V = toEye / dist;
    vec2 w = worldPosition.xz, p = w + vec2(time * speed, 0.);
    float near = 1. / (1. + dist * .012), mid = 1. / (1. + dist * .0022);
    vec2 n = nrm(p / 173. + time * vec2(.004, .003)) * .20 * mid
           + nrm(p.yx / 71. - time * vec2(.006, .009)) * .26 * mid
           + nrm(p / 23. + time * vec2(.017, -.012)) * .30 * mix(near, mid, .35)
           + nrm(p.yx / 7.3 - time * vec2(.03, .035)) * .24 * near;
    // ── 항적 ──
    float side = abs(w.y), back = -46.0 - w.x, along = 41.6 - w.x;
    float hw = halfWidth(w.x), d = side - hw, foam = 0.;
    vec3 f1 = texture2D(foamSampler, p / 31.).rgb, f2 = texture2D(foamSampler, p.yx / 12.7 + .3).rgb, f3 = texture2D(foamSampler, p / 5.1).rgb;
    float lace = f1.r * .55 + f2.r * .45, blot = texture2D(foamSampler, p / 64. + .17).g;
    if (along > -3. && back < 0.) {
      float a = clamp(along / 88., 0., 1.), wd = mix(1.0, 3.6, sqrt(a)) * (.55 + blot);
      foam += exp(-max(d, 0.) / wd) * mix(1.25, .8, a) * smoothstep(-3., 2., along);
      float arm = hw * .25 + along * .20 + (blot - .5) * 3.;                    // 뱃머리에서 벌어지는 물마루
      foam += exp(-pow((d - arm) / (.7 + along * .035), 2.)) * .85 * exp(-along / 55.) * smoothstep(1., 6., along);
    }
    if (back > -4.) {
      float b = max(back, 0.), half_ = 6.2 + b * .075 + (blot - .5) * 5.;
      float core = smoothstep(half_ + 1.5, half_ - 2.5, side) * exp(-b / 95.) * smoothstep(-4., 1., back);
      float rim = exp(-pow((side - half_) / (1.2 + b * .012), 2.)) * exp(-b / 150.);
      foam += core * 1.25 + rim * .8; n += (f2.gb - .5) * core * .7;
      float arm = 10. + along * .20; foam += exp(-pow((side - arm) / (2. + along * .02), 2.)) * .28 * exp(-b / 80.);
    }
    float turb = clamp(foam, 0., 1.);
    float crest = smoothstep(.60, .80, texture2D(foamSampler, p / 131. + .5).g + dot(n, vec2(.35, .22))) * .5 * mid; // 흰 물결
    float mask = clamp(smoothstep(.24, .66, foam * (.30 + lace * 1.25 + f3.r * .45)) + crest * smoothstep(.35, .75, lace + f3.r * .3), 0., 1.);
    vec3 N = normalize(vec3(n.x, 1., n.y));
    // ── 반사 ──
    vec2 right = vec2(viewMatrix[0][0], viewMatrix[2][0]);
    vec2 tilt = vec2(N.x * right.x + N.z * right.y, N.z * right.x - N.x * right.y);
    vec2 uv = mirrorCoord.xy / mirrorCoord.w; vec2 off = -tilt * (.05 + 1.2 / dist);
    vec3 refl = texture2D(mirrorSampler, clamp(uv + off, .002, .998)).rgb * .4 + texture2D(mirrorSampler, clamp(uv + off * 1.9, .002, .998)).rgb * .3 + texture2D(mirrorSampler, clamp(uv + off * .35, .002, .998)).rgb * .3;
    refl = min(refl, vec3(3.));
    float c = clamp(dot(V, N), 0., 1.), F = .02 + .70 * pow(1. - c, 5.) / (1. + 1.6 * pow(1. - c, 2.));
    float sh = getShadowMask();
    float lit = max(dot(sunDirection, N), 0.);
    vec3 body = waterColor * (.45 + .85 * lit * mix(.55, 1., sh)) + vec3(.004, .030, .034) * (max(dot(n, vec2(.8, .5)), 0.) * 2.2 + turb * 2.2);
    vec3 H = normalize(V + sunDirection);
    vec3 Ng = normalize(vec3(n.x * 1.7, 1., n.y * 1.7));
    float gl = pow(max(dot(Ng, H), 0.), mix(420., 130., clamp(dist / 500., 0., 1.)));
    vec3 col = mix(body, refl, F) + sunColor * gl * 1.6 * sh * (1. - mask);
    vec3 foamCol = vec3(.70, .76, .80) * (.30 + .62 * lit * mix(.35, 1., sh)) * (.78 + .3 * f3.b);
    col = mix(col, foamCol, mask * .88);
    col = mix(col, horizon, 1. - exp(-pow(dist / 3600., 1.6)));
    gl_FragColor = vec4(col, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
  // 물에 비치는 하늘에서는 구름을 빼서 수면이 얼룩지지 않게 한다
  const mirror = sea.onBeforeRender, cover = opts.sky.cloudCoverage;
  sea.onBeforeRender = (...a) => { const v = cover.value; cover.value = 0; opts.onMirror(true); mirror(...a); opts.onMirror(false); cover.value = v; };
  m.needsUpdate = true;
  return sea;
}
