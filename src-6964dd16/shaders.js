// 바다·하늘 셰이더
// 하늘: skyRaw 는 사진에서 바로 읽는 진짜 하늘(돔에만 쓴다). skyAt 은 시간대가 바뀔 때 한 번 구워 둔 작은 하늘로, 물의 반사와 먼 안개에 쓴다 (sky.js 의 bake)
export const common = /* glsl */`
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb; uniform sampler2D tSky, tEnv; uniform float uFlip, uEnvL, uRain; uniform vec4 uSkyA; uniform vec3 uLand, uZen, uHor, uGlow, uCld;
// 하늘 사진에서 방향 d 의 색. 사진 속 태양 높이(48도)를 게임의 태양 높이(32도)에 맞춘다
vec3 skyAt(vec3 d, float lod){ return textureLod(tEnv, vec2(atan(d.z, d.x)*.1591549 + .5, max(asin(clamp(d.y, 0., 1.))*.63662, .004)), max(lod - uEnvL, 0.)).rgb*(1. - .26*uRain) + vec3(.035, .04, .045)*uRain; } // 비가 오면 하늘빛이 옅고 잿빛에 가까워진다
vec3 skyRaw(vec3 d, float lod){
  float e = asin(clamp(d.y, 0., 1.))*.63662; e += .183*smoothstep(0., .4, e)*(1. - smoothstep(.45, 1., e));
  float sa = uSkyA.x > .5 ? 0. : atan(uSun.z, uSun.x), az = sa + uFlip*(atan(d.z, d.x) - sa);   // uFlip = -1 이면 태양을 축으로 구름을 좌우로 뒤집는다
  vec2 uv = vec2((az + uSkyA.w)*.1591549 + .5033, max(e, .003 + .0005*exp2(lod)));
  vec3 c = pow(textureLod(tSky, uv, lod).rgb, vec3(2.4)); if (uSkyA.x < .5) { float q = clamp((c.b - c.r)/max(c.b, .001), 0., 1.); vec3 k = c*5.*mix(vec3(.93, .99, 1.03), vec3(.58, 1.12, 1.0), smoothstep(.1, .8, q)); k.g = max(k.g, .50*k.b*smoothstep(.3, .9, q)); return k; } // 구름은 희게, 하늘은 보랏빛을 빼고 푸르게
  // 아침·노을: 한낮 사진에서 구름의 모양만 가져와 낮은 해의 빛으로 다시 칠한다
  float mx = max(c.r, max(c.g, c.b)), sat = 1. - min(c.r, min(c.g, c.b))/max(mx, .001), lum = dot(c, vec3(.33));
  vec2 q = vec2(fract(uv.x - .0956 + .5) - .5, (uv.y - .53)*.5); float m = smoothstep(uSkyA.y + .50, uSkyA.y, sat)*smoothstep(.03, .13, length(q)); m *= mix(1., .55, smoothstep(4., 8., lod));
  float y = max(d.y, 0.), sd = max(dot(d, uSun), 0.), hs = max(dot(normalize(vec3(d.x, .02, d.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.);
  vec3 far = mix(vec3(.80,.82,.88), vec3(.90,.78,.80), smoothstep(.6, .3, uHor.b))*dot(uHor, vec3(.30,.34,.20)); vec3 g = mix(mix(far, uHor, smoothstep(.25, 1., hs)), uZen, smoothstep(0., 1., pow(y, .50)*1.34)); g = mix(g, uGlow, clamp(exp(-y*7.)*pow(hs, 5.)*.42 + pow(sd, 18.)*.40, 0., .85));
  float lb = dot(pow(textureLod(tSky, uv, max(lod, 5.)).rgb, vec3(2.4)), vec3(.33)), ct = clamp((lum - lb)*2.2, -.6, .8), th = clamp(.45 - ct*.8, 0., 1.);
  vec3 lit = uCld*(.50 + .75*pow(sd, 3.) + .30*hs), shd = mix(uZen*1.25 + .05, far*.62, .55); vec3 cl = mix(lit, shd, th*(1. - .45*sd)); cl += uGlow*pow(sd, 10.)*.5*(1. - th*.6);
  return mix(g, cl, m*uSkyA.z*smoothstep(-.02, .10, y));
}
vec3 hazeAt(vec3 d){ vec3 c = skyAt(normalize(vec3(d.x, .05, d.z)), 7.); float a = max(dot(normalize(vec3(d.x, .0, d.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.); return c*(1.05 + .35*pow(a, 6.)) + uSunCol*.05*pow(a, 12.); }
`;

export const oceanVert = /* glsl */`
attribute float aSeg; attribute float aT; uniform vec4 uS1, uS2;   // (Lb, st, h0, h1), (thr, wd, lip, hmin)
uniform float uH, uTime, uCurlX, uCt; uniform sampler2D tRip;
varying vec3 vPos, vN; varying vec2 vMat; varying float vFoam, vThin, vShade, vWhite, vFace, vThick, vLip;
const float PI = 3.14159265; const float K = 6.2831853 / 240.0;
float sst(float a, float b, float x){ float t = clamp((x-a)/(b-a), 0., 1.); return t*t*(3.-2.*t); }
float chop(float X, float N){
  X *= K; N *= K;
  return .10*sin(9.*X + 4.*N + uTime*1.25) + .085*sin(-14.*X + 11.*N + uTime*1.6)
       + .06*sin(23.*X + 19.*N - uTime*2.0) + .045*sin(-31.*X + 27.*N + uTime*2.4)
       + .03*sin(52.*X - 17.*N + uTime*3.0);
}
float tall(float X, float N, float lod){ return (textureLod(tRip, mat2(5.,1.,-1.,5.)*vec2(X, N)/240. + vec2(.004,.021)*uTime, lod).b - .5)*2.; }
float lump(float X, float N){
  X *= K; N *= K;
  return sin(38.*X + uTime*1.7 + 2.*sin(21.*N))*sin(47.*N - uTime*2.3) + .55*sin(97.*X - uTime*3.1)*sin(88.*N + uTime*2.7);
}
// 흰 물의 뭉게뭉게한 덩어리: 봉우리는 둥글고 골은 좁다
float billow(float X, float N){
  X *= K; N *= K;
  return 2.1*abs(sin(17.*X + uTime*.8 + 1.4*sin(15.*N))*sin(22.*N - uTime*1.1 + sin(9.*X))) - .75 + 0.8*abs(sin(31.*X - uTime*1.5 + 1.8*sin(19.*N))*sin(33.*N + uTime*1.3 + 1.2*sin(23.*X))) - .3;
}
// 단면 곡선: seg 0 뒷면, 1 립 윗면, 2 립 아랫면, 3 앞면, 4 앞바다.  반환 (s, y, n), mat = 물 무늬 좌표
// 떨어지는 립 끝은 자로 그은 듯 곧지 않고 들쭉날쭉하다
float ragged(float X){ return .045*sin(X*K*31.) + .040*sin(X*K*53. + 1.7) + .022*sin(X*K*83. + 4.1); }
// 흰 물의 발치는 들쭉날쭉하게 앞바다로 퍼진다
float foot(float X){ return .15*sin(X*K*41. + 1.7*sin(X*K*17.)) + .09*sin(X*K*97. + 2.) + .04*sin(X*K*211.); }
vec3 prof(float seg, float t, float s, out float mat){
  float H = uH*mix(1., uS2.w, sst(uS1.z, uS1.w, s))*mix(1., .04, sst(70., 190., s));
  float k = pow(1. - sst(3., uS1.y, s), 1.5), Lb = uS1.x*uH;
  float u = clamp(-s/Lb, 0., 1.), m = sst(Lb, Lb + 1.6*uH, -s);
  float far = sst(100., 330., -s), Hm = H*mix(.68, .4, sst(20., 120., -s))*mix(1., .02, far);
  float nr = 1. - sst(-1., 9., s), PHI = mix(.12, 1., nr), kt = k*mix(mix(.45, 1., sst(0., .4, t)), 1., nr);
  float d = uS2.z*H*k*(1. - sst(-4., 1., s)), Hd = H - d, L = mix(3.5, 1.75, k)*H, n, y, att = .3, fade = 1.;
  if (seg < .5) {
    float r = .6*(exp(9.5*t) - 1.); n = -r;
    y = mix(H*exp(-pow(r/(2.6*H), 2.)), Hm*exp(-pow(r/(3.*H), 2.)), m); mat = -r;
    att = mix(.3, 1., sst(4., 25., r)); fade = 1. - sst(250., 900., r);
  } else if (seg < 2.5) {
    bool top = seg < 1.5; float w = top ? t : 1. - t, a = u*w*(1. + ragged(s + uCurlX)*w*w*sst(.15, .4, u)*(1. - sst(.75, 1., u)) + .055*sst(.6, 1., u));
    n = uS2.x*H*a + (top ? 0. : .02*t); y = H - .95*H*a*a + .1*H*a - (top ? 0. : d*(1. - w*w*w*w)); mat = 1.4*H*a;
    // 떨어진 립은 그대로 거품 언덕을 덮는 이불이 된다: 꼭대기에서 앞쪽 바닥까지
    float cr = min(w/.25, 1.), q = max(w - .25, 0.)/.75;
    n = mix(n, H*(.35*cr + 1.1*q + q*q*foot(s + uCurlX)), m); y = mix(y, (Hm*(1. - .12*cr*cr)*pow(max(.5 + .5*cos(PI*q), 0.), .8) + .02*H - .09*H*q*q*q)*(top ? 1. : .55), m); mat = mix(mat, 1.4*H*cr + q*L, m);
  } else if (seg < 3.5) {
    float c = .5 + .5*cos(PI*t), ph = mix(-PHI, PI*.5, t);
    n = mix(3.2*H*t, uS2.y*H*(cos(PHI) - cos(ph)), kt);
    y = mix(Hd*c, Hd*(1. - sin(ph))/(1. + sin(PHI)), kt);
    n = mix(n, .35*H + 1.1*H*t, m); y = mix(y, Hm*.50*pow(max(c, 0.), .8), m); mat = t*L + 1.4*H*m;
  } else {
    float r = .6*(exp(9.5*t) - 1.);
    n = mix(mix(3.2*H, uS2.y*H*cos(PHI), k), H*(1.12 + foot(s + uCurlX)*exp(-r/(1.5*H))), m) + r; y = 0.; mat = L*mix(1., .74, m) + r + 1.4*H*m;
    att = mix(.3, 1., sst(2., 18., r)); fade = 1. - sst(250., 900., r);
  }
  float X = s + uCurlX, N = mat + uCt, sf = 1. - sst(300., 1200., abs(s));
  y += tall(X, N, 2. + clamp(log2(max(abs(s), abs(n))/18. + .5), 0., 4.))*att*fade*sf*.30;
  float sw = sst(22., 60., abs(n))*(1. - sst(1500., 4000., abs(n)));
  y += chop(X, N)*att*fade*sf + sw*(n < 0. ? .2 : .1)*uH*(sin(n*.105 + .8*sin(X*K*2.)) + .5*sin(n*.061 + X*K*3.));
  float near = seg < .5 ? exp(-abs(n)/(2.*H)) : seg > 3.5 ? 0. : 1.;
  float lm = (.70*billow(X, N*1.3) + .12*lump(X, N*1.3))*m*near*H*.085*(1. - .7*far); if (seg > 1.5 && seg < 3.5) { lm *= 1. - m; n -= .12*H*m; } else if (seg > .5 && seg < 1.5) lm *= 1. - .85*sst(.55, 1., (mat - 1.4*H)/L); y += lm; n += lm*.8; // 이불에 덮인 안쪽 면은 튀어나오지 않게 눌러 둔다
  float bx = max(s - 10., 0.)/30., bz = max(-s - 35., 0.)/55.; n -= (sqrt(1. + bx*bx) - 1.)*10. + (sqrt(1. + bz*bz) - 1.)*11.;
  n += sst(24., 110., -s)*(3.2*sin(X*K*9.) + 1.7*sin(X*K*23. + 1.3));
  return vec3(s, y, n);
}
void main(){
  float s = position.x, mat, mm; vec3 P = prof(aSeg, aT, s, mat);
  float e = .004, dt = aT > .5 ? -e : e, ds = max(.08, abs(s)*.01); { float w = sst(uS1.x*uH, uS1.x*uH + 1.6*uH, -s); ds = mix(ds, max(ds, .7), w); if (aSeg < 2.5) dt *= 1. + 6.*w; }
  vec3 Ps = (prof(aSeg, aT, s + ds, mm) - P)/ds, Pt = (prof(aSeg, aT + dt, s, mm) - P)/dt;
  vec3 A = vec3(Ps.x, Ps.y, -Ps.z), B = vec3(Pt.x, Pt.y, -Pt.z)*(aSeg < .5 ? -1. : 1.), N = cross(A, B);
  float l = length(N); vN = l > 1e-5 ? N/l : vec3(0., 1., 0.);
  vPos = vec3(P.x, P.y, -P.z);
  vMat = vec2(s + uCurlX, mat + uCt);

  float H = uH*mix(1., uS2.w, sst(uS1.z, uS1.w, s))*mix(1., .04, sst(70., 190., s)), Lb = uS1.x*uH, m = sst(Lb, Lb + 1.6*uH, -s), u = clamp(-s/Lb, 0., 1.);
  float k = 1. - sst(3., uS1.y, s), f = 0., old = exp(-max(-s - Lb, 0.)/90.);
  if (aSeg < .5) { float r = -mat, bk = sst(2., 18., -s); f = max(max(m*exp(-r/(5.*H)), bk*.62*exp(-r/34.))*old, (1. - sst(0., 14., s))*step(-14., s)*.5*exp(-r/.5)); }
  else if (aSeg < 2.5) { float w = aSeg < 1.5 ? aT : 1. - aT; f = max(m, sst(.45, 1., w)*sst(0., .3, u)*(aSeg < 1.5 ? .95 : .62) + .5*sst(.80, .97, w)*sst(.2, .6, u) + (aSeg < 1.5 ? .28 : .12)*u); f = max(f, .5*(1. - sst(0., 14., s))); f = max(f, .9*sst(.80, .98, w)*sst(.0, .10, u)*(aSeg < 1.5 ? 1. : .7)); }
  else if (aSeg < 3.5) { f = max(m, k*(.13 + .20*(1. - sst(-3., 12., s)))*(1. - .3*aT)); f = max(f, (1. - sst(0., 12., s))*.6*exp(-aT*22.)); f = max(f, sst(.6, 1., u)*aT*.9); }
  else { float r = .6*(exp(9.5*aT) - 1.); f = max(m*exp(-r/(1.6*H)), sst(.55, 1., u)*exp(-max(r - H*.7, 0.)/(.9*H))); f = max(f, m*.55*exp(-r/9.)); f = max(f, .16*exp(-r/12.)*k); }
  float far = sst(80., 300., -s); f *= 1. - .55*far; vFoam = f; vWhite = m*(1. - .8*far)*(aSeg < .5 ? exp(-abs(mat)/(3.*H)) : aSeg > 3.5 ? exp(-aT*26.) : 1.);
  vLip = aSeg > .5 && aSeg < 2.5 ? (aSeg < 1.5 ? aT : 1. - aT)*sst(.26, .56, u)*(1. - sst(.90, 1.05, u)) : 0.;
  vThin = aSeg > .5 && aSeg < 2.5 ? 1. : sst(.12, 1., P.y/H)*(aSeg < .5 ? mix(1., .45, sst(0., .8*H, -mat)) : 1.);
  vFace = aSeg < .5 ? exp(mat/(.8*H)) : aSeg < 2.5 ? 1. : aSeg < 3.5 ? 1. - sst(.55, 1., aT) : 0.; vFace *= 1. - m;
  { float hh = clamp(P.y/H, 0., 1.); vThick = aSeg > .5 && aSeg < 2.5 ? .22 + .5*(aSeg < 1.5 ? 1. - aT : aT) : mix(9., .30, pow(hh, .55)); vThick = mix(vThick, 6., m*.6); }
  float inside = aSeg > 2.5 && aSeg < 3.5 ? 1. - sst(.35, 1., aT) : aSeg > 1.5 && aSeg < 2.5 ? 1. : 0.;
  vShade = 1. - .42*inside*sst(.1, .7, u)*(1. - m);
  gl_Position = projectionMatrix*viewMatrix*vec4(vPos, 1.);
}`;

export const oceanFrag = /* glsl */`
precision highp float;
varying vec3 vPos, vN; varying vec2 vMat; varying float vFoam, vThin, vShade, vWhite, vFace, vThick, vLip;
uniform sampler2D tRip, tFoam; uniform float uTime, uH; uniform vec4 uS1, uS2, uLag; uniform vec3 uDeep, uShal; uniform vec3 uB0, uB1, uBd, uBf;
${common}
vec4 rip(vec2 uv){ vec4 t = texture2D(tRip, uv); vec2 s = (t.rg*2. - 1.)*3.; return vec4(s, t.b, max(t.a*8. - dot(s, s), 0.)*.5); }
// 물 위의 점 p 에서 d 방향으로 볼 때 선분 a-b(몸, 보드)에 가려지는 정도
float occ(vec3 p, vec3 d, vec3 a, vec3 b, float r, float soft){
  vec3 u = b - a, w = p - a; float B = dot(d, u), C = dot(u, u), D = dot(d, w), E = dot(u, w), den = C - B*B;
  float t = clamp((E - B*D)/max(den, 1e-4), 0., 1.); float q = max(dot(a + u*t - p, d), 0.); vec3 e = p + d*q - (a + u*t);
  return 1. - smoothstep(r*(1. - soft*.2), r + soft*(.05 + q*.09), length(e));
}
float crestAt(float x){ return uH*mix(1., uS2.w, smoothstep(uS1.z, uS1.w, x))*mix(1., .04, smoothstep(70., 190., x))*mix(1., .66, smoothstep(uS1.x*uH, (uS1.x + 1.6)*uH, -x))*mix(1., .02, smoothstep(100., 300., -x)); } // 자리마다의 파도 꼭대기 높이
void main(){
  // 화면 끝의 얇은 삼각형에서는 보간값이 범위를 벗어난다. 빛이 튀지 않게 묶어 둔다
  float thick = clamp(vThick, .2, 9.), foamV = clamp(vFoam, 0., 1.4), thin = clamp(vThin, 0., 1.), shade = clamp(vShade, .3, 1.), white = clamp(vWhite, 0., 1.), faceV = clamp(vFace, 0., 1.);
  float rim = 0., edgeA = 1.; if (vLip > .78) { float fine = texture2D(tFoam, vec2(vMat.x/.17, vMat.y/.62)).r, q = texture2D(tFoam, vec2(vMat.x/1.6, vMat.y/5.)).g*.40 + texture2D(tFoam, vec2(vMat.x/.60, vMat.y/1.9)).g*.35 + texture2D(tFoam, vec2(vMat.x/.26, vMat.y/.62)).g*.25, cut = smoothstep(.26, .66, q)*.78 + fine*.22 - 1.02*pow((vLip - .78)/.22, 2.2); edgeA = smoothstep(-.03, .13, cut); if (edgeA < .1) discard; rim = max(smoothstep(.30, .0, cut)*smoothstep(.70, .90, vLip), smoothstep(.93, .99, vLip))*(.45 + .75*texture2D(tFoam, vec2(vMat.x/.9, vMat.y/5.)).r); } // 떨어지는 립 끝은 물줄기로 갈라지고 가장자리는 흰 물보라다
  vec3 toC = cameraPosition - vPos; float dist = length(toC); vec3 V = toC/dist, N = normalize(vN);
  vec3 T1 = normalize(vec3(1., 0., 0.) - N*N.x), T2 = cross(N, T1); vec2 M = vMat; float T = uTime;
  // 실제 바다 파장 분포를 따르는 잔물결을 네 크기로 겹친다. .w 는 화면에 안 보이는 잔물결의 거칠기
  vec4 a = rip(mat2(6.,2.,-2.,6.)*M/240. + vec2(.004,.017)*T), b = rip(mat2(22.,-8.,8.,22.)*M/240. + vec2(-.01,.045)*T),
       c = rip(mat2(71.,19.,-19.,71.)*M/240. + vec2(.03,.10)*T), e = rip(mat2(210.,-90.,90.,210.)*M/240. + vec2(-.05,.24)*T);
  float calm = 1. - .45*faceV; vec4 w = vec4(.062, .078, .072, .070)*calm;
  vec2 d = a.xy*w.x + b.xy*w.y + c.xy*w.z + e.xy*w.w;
  d *= 1. - .75*smoothstep(500., 2600., dist); // 아주 먼 물결은 한 점에 뭉쳐 번쩍이지 않게 눌러 준다
  float var = a.w*w.x*w.x + b.w*w.y*w.y + c.w*w.z*w.z + e.w*w.w*w.w;
  // 파도 앞면을 타고 끌려 올라가는 물결
  vec4 st = rip(vec2(M.x/2., M.y/12. + .05*T)), st2 = rip(vec2(M.x/6., M.y/40. + .02*T)); d += (st.xy*vec2(.055, .02) + st2.xy*vec2(.085, .03))*faceV; var += st.w*.002*faceV;
  if (uRain > .01 && dist < 34.) { // 빗방울이 만드는 동그란 물결
    for (float i = 0.; i < 2.; i++) { vec2 g = M/(.42 + .23*i) + 7.3*i, ic = floor(g), f = fract(g) - .5; vec3 h = fract(sin(vec3(dot(ic, vec2(127.1, 311.7)), dot(ic, vec2(269.5, 183.3)), dot(ic, vec2(419.2, 371.9)))*.01)*43758.5);
      f -= (h.yz - .5)*.45; float tt = T*(1.5 + h.y) + h.x*7., q = fract(tt), r = length(f) + 1e-4, k = (r - q*.42)/.055; d += f/r*sin(k*2.6)*exp(-k*k)*(1. - q)*.30*uRain*step(fract(h.z*13.7 + floor(tt)*.37), .55)*smoothstep(34., 12., dist); } }
  vec3 Nd = normalize(N - (T1*d.x + T2*d.y)); float nv = dot(Nd, V); if (nv < .03) Nd = normalize(Nd + V*(.03 - nv));
  float NV = clamp(dot(Nd, V), .001, 1.), sg = sqrt(var + .00002);
  float F = .02 + .98*pow(1. - NV, 5.)/(1. + 14.*sg);
  vec3 R = reflect(-V, Nd); float below = smoothstep(.02, -.30, R.y); R.y = abs(R.y) + sg*.35;
  vec3 sky = skyAt(normalize(R), max(log2(1. + 1300.*sg) + 1.2, 6.3) + smoothstep(200., 3000., dist)*1.5);
  // 서퍼와 보드의 그림자·비침
  float sh = 0., rf = 0.; vec3 ds = vPos - uBd;
  if (dot(ds, ds) < 90.) { vec3 b0 = uBd - uBf*.72, b1 = uBd + uBf*.72;
    sh = max(occ(vPos, uSun, uB0, uB1, .15, 1.), occ(vPos, uSun, b0, b1, .17, 1.)); vec3 Rs = normalize(reflect(-V, normalize(N - (T1*d.x + T2*d.y)*.6)));
    sh *= smoothstep(90., 40., dot(ds, ds)); // 멀리 떨어진 그림자는 흐려지며 사라진다
    rf = max(occ(vPos, Rs, uB0, uB1, .13, .9), occ(vPos, Rs, b0, b1, .15, .9)); }
  // 파도가 햇빛을 가리는 그늘: 해가 파도 뒤에 있어 앞면과 바닥은 그늘지고, 빛은 물을 통과해 들어온다
  float bx = max(vPos.x - 10., 0.)/30., bz = max(-vPos.x - 35., 0.)/55., sn = -vPos.z + (sqrt(1. + bx*bx) - 1.)*10. + (sqrt(1. + bz*bz) - 1.)*11., sx = vPos.x + max(sn, 0.)*uSun.x/uSun.z, crest = crestAt(sx);
  float open_ = smoothstep(-1.0, 1.3, vPos.y + sn*uSun.y/uSun.z - crest*.97 + (a.z - .5)*1.6 + (b.z - .5));
  open_ = max(open_, (1. - smoothstep(-.4, .3, sn))*max(smoothstep(-.05, .25, N.z), 1. - smoothstep(-1.4*uH, -uH, sn)));
  sh *= smoothstep(-.05, .35, dot(N, uSun))*.8 + .2;
  float lit = shade*(1. - .8*sh)*mix(.12, 1., open_);
  // 물속 색: 두께에 따라 붉은빛부터 사라지는 실제 흡수를 흉내낸다
  vec3 amb = uAmb; float lagoon = smoothstep(uLag.x, uLag.y, -vPos.z);
  float patchy = texture2D(tFoam, M/240.*2.).g;
  vec3 scat = mix(uDeep, uShal, clamp(lagoon*(.50 + .8*patchy) + .14*patchy, 0., 1.));
  vec3 body = scat*(amb*1.1 + uSunCol*.55*max(dot(N, uSun)*.5 + .5, 0.)*lit);
  vec3 sH = normalize(vec3(uSun.x, .10, uSun.z)); float back = max(dot(-V, sH), 0.);
  float grain = st.x*.5 + st2.x*.5 + c.x*.35 + b.x*.3, tk = thick*max(1. + (.20*grain + .5*(st2.b - .5))*faceV + .4*(a.z - .5), .3) + .12*abs(st.x) + .25;
  vec3 trans = exp(-tk*vec3(.80, .120, .078))*exp(-tk*.42);
  float ph = .15 + .10*max(dot(N, uSun), 0.) + .52*pow(back, 2.2); ph *= max(1. + (.55*c.y + .5*b.y + .45*st2.y + .35*st.x)*.36, .2);
  float low = smoothstep(.50, .18, uSunCol.b/uSunCol.r); vec3 thruC = mix(uSunCol, vec3(1.45, 1.02, 1.12), low*.62); /* 해가 낮으면 하늘빛도 함께 비쳐 초록 한 색으로 치우치지 않는다 */
  vec3 thr3 = vec3(.13, .56, .60)*mix(vec3(1.), uShal/vec3(.0155, .176, .180), .75); body += trans*thruC*thr3*ph*mix(.55, 1., thin)*(1. - .7*sh)*mix(1., shade, .6);
  body += vec3(.012, .115, .108)*foamV*(.4 + .9*patchy)*lit;
  body *= mix(1., shade, .7);
  // 파도 앞 잔잔한 물에는 하늘이 아니라 뒤에 선 파도 벽이 비친다: 반사된 빛줄기가 파도에 닿는지, 닿으면 어느 높이인지 구한다
  vec3 Rh = reflect(-V, normalize(N - (T1*d.x + T2*d.y)*.42)); if (Rh.z > .01 && sn > .1) { float hx = vPos.x + Rh.x/Rh.z*sn + (b.z - .5)*7. + (a.z - .5)*9., wd = smoothstep(uS1.x*uH*.3, (uS1.x + 6.)*uH, -hx), cz = max(uH*mix(1., uS2.w, smoothstep(uS1.z, uS1.w, hx))*mix(1., .04, smoothstep(70., 190., hx))*mix(1., .60, wd), .05), hy = (vPos.y + max(Rh.y, 0.)/Rh.z*sn)/cz, hit = smoothstep(1.35, .55, hy + (c.y + b.y)*.25)*smoothstep(15., 5., sn)*smoothstep(.1, 1.2, sn)*smoothstep(80., 16., abs(hx - vPos.x))*smoothstep(.62, .95, N.y), br = wd*.75, tw = mix(5., .55, pow(clamp(hy, 0., 1.), .6)) + .5*(st2.b - .5);
    vec3 wall = scat*amb*1.3 + exp(-tw*vec3(.80, .120, .078))*exp(-tw*.42)*thruC*thr3*(.17 + .45*pow(back, 2.2)); sky = mix(sky, mix(wall, amb*.95 + uSunCol*.10, br), hit*.92); }
  sky = mix(sky, body*1.25 + vec3(.0, .012, .016), below)*mix(1., shade, .8);
  sky = mix(sky, vec3(.10, .075, .06), rf*.75);
  vec3 col = mix(body, sky, F);
  // 태양 반짝임
  vec3 Hh = normalize(V + uSun); float nh = clamp(dot(Nd, Hh), 0., 1.), a2 = 2.*var + .0009 + .05*smoothstep(150., 2500., dist), den = nh*nh*(a2 - 1.) + 1.;
  float spec = a2/(3.1416*den*den)*(.02 + .98*pow(1. - clamp(dot(V, Hh), 0., 1.), 5.))*.25/max(max(dot(Nd, uSun), .0), NV + .05);
  col += uSunCol*min(spec, mix(14., 1.6, smoothstep(40., 500., dist))*(1. - .92*smoothstep(500., 1900., dist)))*lit*open_*smoothstep(0., .22, dot(Nd, uSun))*(1. - below*.5);

  // 거품
  vec2 wp = (vec2(texture2D(tFoam, M/20.).g, texture2D(tFoam, M.yx/20. + .37).g) - .5)*.9;
  float f1 = mix(texture2D(tFoam, (M + wp)/5.).r, texture2D(tFoam, vec2((M.x + wp.x)/4., M.y/20.)).r, faceV), lace = texture2D(tFoam, vec2((M.x + wp.x*.5)/1.5, (M.y + wp.y*.5)/mix(1.5, 5., step(.5, faceV)))).r, f2 = texture2D(tFoam, (M.yx + wp)/12. + .013).r, big = texture2D(tFoam, M/40.).g;
  float tex = f1*.46 + f2*.36 + lace*.18, cov = foamV*mix(.45, 1.25, big);
  if (uLag.z > 0.) { float q = -vPos.z + 26.*(big - .5), g = smoothstep(46., 118., q)*(1. - smoothstep(420., 900., abs(vPos.x - 120.))), l = pow(.5 + .5*sin(q*.150 - T*.62 + 5.*texture2D(tFoam, M/160.).g), 3.); cov = max(cov, uLag.z*g*(.26 + .74*l)*smoothstep(.1, .5, big + .18)); }
  float foam = smoothstep(1. - cov, 1.30 - cov*.95, tex + .08)*step(.01, cov);
  foam *= mix(.22 + .78*smoothstep(.3, .8, lace), 1., smoothstep(.6, 1., cov));
  float film = smoothstep(1.05 - cov, 1.9 - cov, tex + .35)*.34*step(.01, cov);     // 얇게 남은 하얀 막
  foam = max(foam, smoothstep(.45, 1., white)*(.86 + .14*lace));
  float cap = smoothstep(.83, .97, big*.5 + f2*.36 + a.z*.22)*smoothstep(25., 120., dist)*.55*(1. - smoothstep(900., 2500., dist));
  foam = clamp(max(max(max(foam, film), cap), rim*(.80 + .20*lace)), 0., 1.);
  if (dot(ds, ds) < 5.) { // 보드가 물을 가르는 자리: 바로 밑의 그늘과, 앞쪽 삼분의 일부터 레일을 따라 갈라지는 얇은 흰 물
    float fw = dot(ds, uBf), lat = length(ds - uBf*fw), hw = .26*sqrt(max(1. - fw*fw/1.05, 0.)), on = smoothstep(.50, .05, fw)*smoothstep(-1.7, -.9, fw), sp = .05 + .16*smoothstep(.4, -1., fw);
    float q = texture2D(tFoam, vec2(M.x/.9 + T*.7, M.y/.7)).g*.6 + texture2D(tFoam, vec2(M.x/.35, M.y/.4)).g*.4;
    col *= 1. - .34*smoothstep(hw + .20, hw*.4, lat)*step(abs(fw), 1.05); float nr = smoothstep(hw + sp, hw + sp*.15, lat); foam = max(foam, on*nr*smoothstep(.62 - .42*nr, .86 - .34*nr, q*.75 + lace*.28)*mix(.40, .85, smoothstep(.3, -.7, fw))); }
  if (vThin > .999) { float ft = smoothstep(.20*uH, .02*uH, vPos.y - (f2 - .3)*.16*uH)*smoothstep(.2, .5, white + foamV); foam = max(foam, ft*(.80 + .20*lace)); rim = max(rim, ft*.55); } // 립이 물에 닿는 자리는 부서진 흰 물이라 앞바다 거품과 이어진다
  vec3 Nf = normalize(N + (T1*(d.x*1.4 + (f1 - .5)*.55 + (lace - .5)*.35) + T2*(d.y*1.4 + (f2 - .5)*.55 + (big - .5)*.6)));
  float puff = .5; if (white > .02) { vec2 Mb = vec2(M.x + wp.x*.6, M.y*.8 + wp.y*.6); // 흰 물: 잔 거품 덩어리의 요철과 골 그늘
    float e = .10, h0 = texture2D(tFoam, Mb/4.3).g*.58 + texture2D(tFoam, Mb.yx/1.6).g*.42, hx = texture2D(tFoam, (Mb + vec2(e, 0.))/4.3).g*.58 + texture2D(tFoam, (Mb.yx + vec2(0., e))/1.6).g*.42, hy = texture2D(tFoam, (Mb + vec2(0., e))/4.3).g*.58 + texture2D(tFoam, (Mb.yx + vec2(e, 0.))/1.6).g*.42;
    float ws = white*(1. - smoothstep(60., 220., dist)); Nf = normalize(Nf - (T1*(hx - h0) + T2*(hy - h0))*(.27/e)*ws); puff = mix(.5, h0, ws); }
  float nl = dot(Nf, uSun), wrap = max(nl*.72 + .28, 0.); float cav = mix(.50, 1.08, smoothstep(.1, .8, tex*.65 + lace*.35)); cav = mix(cav, mix(.80, 1.10, smoothstep(.28, .64, puff))*mix(.82, 1.05, smoothstep(.1, .8, tex*.65 + lace*.35)), white);
  vec3 fcol = vec3(.90, .93, .95)*(uSunCol*(.36*wrap*lit + .15*(1. - open_)*(.35 + .65*back)*exp(-thick*.25)) + amb*(.70 + .30*Nf.y)*.86*mix(1., shade, .35) + vec3(.02, .10, .10)*(1. - foam)) *cav + uSunCol*.10*pow(back, 4.)*lit + (uSunCol*.16 + amb*.35)*rim;
  col = mix(col, fcol, foam*.96);

  float fog = 1. - exp(-pow(dist/(5200. - 2900.*uRain), 1.2)); col = mix(col, hazeAt(-V), fog);
  gl_FragColor = vec4(clamp(col, 0., 60.), edgeA);
}`;
