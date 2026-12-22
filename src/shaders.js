// 바다·하늘 셰이더
export const common = /* glsl */`
uniform vec3 uSun; uniform vec3 uSunCol; uniform sampler2D tSky; uniform float uFlip;
// 하늘 사진에서 방향 d 의 색. 사진 속 태양 높이(48도)를 게임의 태양 높이(32도)에 맞춘다
vec3 skyAt(vec3 d, float lod){
  float e = asin(clamp(d.y, 0., 1.))*.63662; e += .183*smoothstep(0., .4, e)*(1. - smoothstep(.45, 1., e));
  float sa = atan(uSun.z, uSun.x), az = sa + uFlip*(atan(d.z, d.x) - sa);   // uFlip = -1 이면 태양을 축으로 구름을 좌우로 뒤집는다
  vec2 uv = vec2(az*.1591549 + .5033, max(e, .003 + .0005*exp2(lod)));
  vec3 c = textureLod(tSky, uv, lod).rgb; return pow(c, vec3(2.4))*5.*vec3(.84, 1., 1.10);
}
vec3 hazeAt(vec3 d){ vec3 c = skyAt(normalize(vec3(d.x, .05, d.z)), 7.); float a = max(dot(normalize(vec3(d.x, .0, d.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.); return c*(1.05 + .35*pow(a, 6.)) + uSunCol*.05*pow(a, 12.); }
`;

export const oceanVert = /* glsl */`
attribute float aSeg; attribute float aT; uniform vec4 uS1, uS2;   // (Lb, st, h0, h1), (thr, wd, lip, hmin)
uniform float uH, uTime, uCurlX, uCt; uniform sampler2D tRip;
varying vec3 vPos, vN; varying vec2 vMat; varying float vFoam, vThin, vShade, vWhite, vFace, vThick;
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
// 단면 곡선: seg 0 뒷면, 1 립 윗면, 2 립 아랫면, 3 앞면, 4 앞바다.  반환 (s, y, n), mat = 물 무늬 좌표
vec3 prof(float seg, float t, float s, out float mat){
  float H = uH*mix(1., uS2.w, sst(uS1.z, uS1.w, s));
  float k = pow(1. - sst(3., uS1.y, s), 1.5), Lb = uS1.x*uH;
  float u = clamp(-s/Lb, 0., 1.), m = sst(Lb, Lb + 1.6*uH, -s);
  float Hm = H*mix(.68, .4, sst(20., 120., -s));
  float nr = 1. - sst(-1., 9., s), PHI = mix(.12, 1., nr), kt = k*mix(mix(.45, 1., sst(0., .4, t)), 1., nr);
  float d = uS2.z*H*k*(1. - sst(-4., 1., s)), Hd = H - d, L = mix(3.5, 1.75, k)*H, n, y, att = .3, fade = 1.;
  if (seg < .5) {
    float r = .6*(exp(9.5*t) - 1.); n = -r;
    y = mix(H*exp(-pow(r/(2.6*H), 2.)), Hm*exp(-pow(r/(3.*H), 2.)), m); mat = -r;
    att = mix(.3, 1., sst(4., 25., r)); fade = 1. - sst(250., 900., r);
  } else if (seg < 2.5) {
    bool top = seg < 1.5; float w = top ? t : 1. - t, a = u*w;
    n = mix(uS2.x*H*a, .35*H*w + (top ? 0. : .02*t), m);
    y = mix(H - .95*H*a*a + .1*H*a - (top ? 0. : d*(1. - w*w*w*w)), Hm*(1. - .1*w*w) - (top ? 0. : .02*t), m);
    mat = 1.4*H*a;
  } else if (seg < 3.5) {
    float c = .5 + .5*cos(PI*t), ph = mix(-PHI, PI*.5, t);
    n = mix(3.2*H*t, uS2.y*H*(cos(PHI) - cos(ph)), kt);
    y = mix(Hd*c, Hd*(1. - sin(ph))/(1. + sin(PHI)), kt);
    n = mix(n, .35*H + 1.1*H*t, m); y = mix(y, Hm*.88*pow(c, .8), m); mat = t*L;
  } else {
    float r = .6*(exp(9.5*t) - 1.);
    n = mix(mix(3.2*H, uS2.y*H*cos(PHI), k), 1.45*H, m) + r; y = 0.; mat = L + r;
    att = mix(.3, 1., sst(2., 18., r)); fade = 1. - sst(250., 900., r);
  }
  float X = s + uCurlX, N = mat + uCt, sf = 1. - sst(300., 1200., abs(s));
  y += tall(X, N, 2. + clamp(log2(max(abs(s), abs(n))/18. + .5), 0., 4.))*att*fade*sf*.30;
  float sw = sst(22., 60., abs(n))*(1. - sst(1500., 4000., abs(n)));
  y += chop(X, N)*att*fade*sf + sw*(n < 0. ? .2 : .1)*uH*(sin(n*.105 + .8*sin(X*K*2.)) + .5*sin(n*.061 + X*K*3.));
  float near = seg < .5 ? exp(-abs(n)/(2.*H)) : seg > 3.5 ? exp(-t*22.) : 1.;
  float lm = lump(X, N*1.3)*m*near*H*.10; y += lm; n += lm*.8;
  float bx = max(s - 10., 0.)/30.; n -= (sqrt(1. + bx*bx) - 1.)*10.;
  return vec3(s, y, n);
}
void main(){
  float s = position.x, mat, mm; vec3 P = prof(aSeg, aT, s, mat);
  float e = .004, dt = aT > .5 ? -e : e, ds = max(.08, abs(s)*.01);
  vec3 Ps = (prof(aSeg, aT, s + ds, mm) - P)/ds, Pt = (prof(aSeg, aT + dt, s, mm) - P)/dt;
  vec3 A = vec3(Ps.x, Ps.y, -Ps.z), B = vec3(Pt.x, Pt.y, -Pt.z)*(aSeg < .5 ? -1. : 1.), N = cross(A, B);
  float l = length(N); vN = l > 1e-5 ? N/l : vec3(0., 1., 0.);
  vPos = vec3(P.x, P.y, -P.z);
  vMat = vec2(s + uCurlX, mat + uCt);

  float H = uH*mix(1., uS2.w, sst(uS1.z, uS1.w, s)), Lb = uS1.x*uH, m = sst(Lb, Lb + 1.6*uH, -s), u = clamp(-s/Lb, 0., 1.);
  float k = 1. - sst(3., uS1.y, s), f = 0., old = exp(-max(-s - Lb, 0.)/90.);
  if (aSeg < .5) { float r = -mat, bk = sst(2., 18., -s); f = max(max(m*exp(-r/(5.*H)), bk*.62*exp(-r/34.))*old, (1. - sst(0., 14., s))*step(-14., s)*.5*exp(-r/.5)); }
  else if (aSeg < 2.5) { float w = aSeg < 1.5 ? aT : 1. - aT; f = max(m, sst(.45, 1., w)*sst(0., .3, u)*(aSeg < 1.5 ? .95 : .52) + (aSeg < 1.5 ? .28 : .12)*u); f = max(f, .5*(1. - sst(0., 14., s))); }
  else if (aSeg < 3.5) { f = max(m, k*(.13 + .20*(1. - sst(-3., 12., s)))*(1. - .3*aT)); f = max(f, (1. - sst(0., 12., s))*.6*exp(-aT*22.)); f = max(f, sst(.6, 1., u)*aT*.9); }
  else { float r = .6*(exp(9.5*aT) - 1.); f = max(m*exp(-r/(1.6*H)), sst(.55, 1., u)*exp(-max(r - H*.7, 0.)/(.9*H))); f = max(f, m*.55*exp(-r/9.)); f = max(f, .16*exp(-r/12.)*k); }
  vFoam = f; vWhite = m*(aSeg < .5 ? exp(-abs(mat)/(3.*H)) : aSeg > 3.5 ? 0. : 1.);
  vThin = aSeg > .5 && aSeg < 2.5 ? 1. : sst(.12, 1., P.y/H)*(aSeg < .5 ? mix(1., .45, sst(0., .8*H, -mat)) : 1.);
  vFace = aSeg < .5 ? exp(mat/(.8*H)) : aSeg < 2.5 ? 1. : aSeg < 3.5 ? 1. - sst(.55, 1., aT) : 0.; vFace *= 1. - m;
  { float hh = clamp(P.y/H, 0., 1.); vThick = aSeg > .5 && aSeg < 2.5 ? .22 + .5*(aSeg < 1.5 ? 1. - aT : aT) : mix(9., .30, pow(hh, .55)); vThick = mix(vThick, 6., m*.6); }
  float inside = aSeg > 2.5 && aSeg < 3.5 ? 1. - sst(.35, 1., aT) : aSeg > 1.5 && aSeg < 2.5 ? 1. : 0.;
  vShade = 1. - .42*inside*sst(.1, .7, u)*(1. - m);
  gl_Position = projectionMatrix*viewMatrix*vec4(vPos, 1.);
}`;

export const oceanFrag = /* glsl */`
precision highp float;
varying vec3 vPos, vN; varying vec2 vMat; varying float vFoam, vThin, vShade, vWhite, vFace, vThick;
uniform sampler2D tRip, tFoam; uniform float uTime, uH; uniform vec4 uS1, uS2, uLag; uniform vec3 uDeep, uShal; uniform vec3 uB0, uB1, uBd, uBf;
${common}
vec4 rip(vec2 uv){ vec4 t = texture2D(tRip, uv); vec2 s = (t.rg*2. - 1.)*3.; return vec4(s, t.b, max(t.a*8. - dot(s, s), 0.)*.5); }
// 물 위의 점 p 에서 d 방향으로 볼 때 선분 a-b(몸, 보드)에 가려지는 정도
float occ(vec3 p, vec3 d, vec3 a, vec3 b, float r, float soft){
  vec3 u = b - a, w = p - a; float B = dot(d, u), C = dot(u, u), D = dot(d, w), E = dot(u, w), den = C - B*B;
  float t = clamp((E - B*D)/max(den, 1e-4), 0., 1.); float q = max(dot(a + u*t - p, d), 0.); vec3 e = p + d*q - (a + u*t);
  return 1. - smoothstep(r*(1. - soft*.2), r + soft*(.05 + q*.16), length(e));
}
void main(){
  vec3 toC = cameraPosition - vPos; float dist = length(toC); vec3 V = toC/dist, N = normalize(vN);
  vec3 T1 = normalize(vec3(1., 0., 0.) - N*N.x), T2 = cross(N, T1); vec2 M = vMat; float T = uTime;
  // 실제 바다 파장 분포를 따르는 잔물결을 네 크기로 겹친다. .w 는 화면에 안 보이는 잔물결의 거칠기
  vec4 a = rip(mat2(6.,2.,-2.,6.)*M/240. + vec2(.004,.017)*T), b = rip(mat2(22.,-8.,8.,22.)*M/240. + vec2(-.01,.045)*T),
       c = rip(mat2(71.,19.,-19.,71.)*M/240. + vec2(.03,.10)*T), e = rip(mat2(210.,-90.,90.,210.)*M/240. + vec2(-.05,.24)*T);
  float calm = 1. - .45*vFace; vec4 w = vec4(.062, .078, .072, .070)*calm;
  vec2 d = a.xy*w.x + b.xy*w.y + c.xy*w.z + e.xy*w.w;
  float var = a.w*w.x*w.x + b.w*w.y*w.y + c.w*w.z*w.z + e.w*w.w*w.w;
  // 파도 앞면을 타고 끌려 올라가는 물결
  vec4 st = rip(vec2(M.x/2., M.y/12. + .05*T)), st2 = rip(vec2(M.x/6., M.y/40. + .02*T)); d += (st.xy*vec2(.055, .02) + st2.xy*vec2(.085, .03))*vFace; var += st.w*.002*vFace;
  vec3 Nd = normalize(N - (T1*d.x + T2*d.y)); float nv = dot(Nd, V); if (nv < .03) Nd = normalize(Nd + V*(.03 - nv));
  float NV = clamp(dot(Nd, V), .001, 1.), sg = sqrt(var + .00002);
  float F = .02 + .98*pow(1. - NV, 5.)/(1. + 14.*sg);
  vec3 R = reflect(-V, Nd); float below = smoothstep(.02, -.30, R.y); R.y = abs(R.y) + sg*.35;
  vec3 sky = skyAt(normalize(R), log2(1. + 1300.*sg) + smoothstep(200., 3000., dist)*1.5);
  // 서퍼와 보드의 그림자·비침
  float sh = 0., rf = 0.; vec3 ds = vPos - uBd;
  if (dot(ds, ds) < 90.) { vec3 b0 = uBd - uBf*.72, b1 = uBd + uBf*.72;
    sh = max(occ(vPos, uSun, uB0, uB1, .15, 1.), occ(vPos, uSun, b0, b1, .17, 1.)); vec3 Rs = normalize(reflect(-V, normalize(N - (T1*d.x + T2*d.y)*.6)));
    rf = max(occ(vPos, Rs, uB0, uB1, .13, .9), occ(vPos, Rs, b0, b1, .15, .9)); }
  // 파도가 햇빛을 가리는 그늘: 해가 파도 뒤에 있어 앞면과 바닥은 그늘지고, 빛은 물을 통과해 들어온다
  float bx = max(vPos.x - 10., 0.)/30., sn = -vPos.z + (sqrt(1. + bx*bx) - 1.)*10., sx = vPos.x + max(sn, 0.)*uSun.x/uSun.z, crest = uH*mix(1., uS2.w, smoothstep(uS1.z, uS1.w, sx))*mix(1., .66, smoothstep(uS1.x*uH, (uS1.x + 1.6)*uH, -sx));
  float open_ = smoothstep(-1.0, 1.3, vPos.y + sn*uSun.y/uSun.z - crest*.97 + (a.z - .5)*1.6 + (b.z - .5));
  open_ = max(open_, (1. - smoothstep(-.4, .3, sn))*max(smoothstep(-.05, .25, N.z), 1. - smoothstep(-1.4*uH, -uH, sn)));
  sh *= smoothstep(-.05, .35, dot(N, uSun))*.8 + .2;
  float lit = vShade*(1. - .8*sh)*mix(.12, 1., open_);
  // 물속 색: 두께에 따라 붉은빛부터 사라지는 실제 흡수를 흉내낸다
  vec3 amb = vec3(.36, .50, .66); float lagoon = smoothstep(uLag.x, uLag.y, -vPos.z);
  float patchy = texture2D(tFoam, M/240.*2.).g;
  vec3 scat = mix(uDeep, uShal, clamp(lagoon*(.50 + .8*patchy) + .14*patchy, 0., 1.));
  vec3 body = scat*(amb*1.1 + uSunCol*.55*max(dot(N, uSun)*.5 + .5, 0.)*lit);
  vec3 sH = normalize(vec3(uSun.x, .10, uSun.z)); float back = max(dot(-V, sH), 0.);
  float grain = st.x*.5 + st2.x*.5 + c.x*.35 + b.x*.3, tk = vThick*max(1. + (.20*grain + .5*(st2.b - .5))*vFace + .4*(a.z - .5), .3) + .12*abs(st.x) + .25;
  vec3 trans = exp(-tk*vec3(.80, .120, .078))*exp(-tk*.42);
  float ph = .07 + .10*max(dot(N, uSun), 0.) + .52*pow(back, 2.2); ph *= max(1. + (.55*c.y + .5*b.y + .45*st2.y + .35*st.x)*.36, .2);
  body += trans*uSunCol*vec3(.13, .56, .60)*ph*mix(.55, 1., vThin)*(1. - .7*sh)*mix(1., vShade, .6);
  body += vec3(.012, .115, .108)*vFoam*(.4 + .9*patchy)*lit;
  body *= mix(1., vShade, .7);
  sky = mix(sky, body*1.25 + vec3(.0, .012, .016), below)*mix(1., vShade, .8);
  sky = mix(sky, vec3(.10, .075, .06), rf*.75);
  vec3 col = mix(body, sky, F);
  // 태양 반짝임
  vec3 Hh = normalize(V + uSun); float nh = clamp(dot(Nd, Hh), 0., 1.), a2 = 2.*var + .0009 + .05*smoothstep(150., 2500., dist), den = nh*nh*(a2 - 1.) + 1.;
  float spec = a2/(3.1416*den*den)*(.02 + .98*pow(1. - clamp(dot(V, Hh), 0., 1.), 5.))*.25/max(max(dot(Nd, uSun), .0), NV + .05);
  col += uSunCol*min(spec, mix(14., 1.6, smoothstep(40., 500., dist)))*lit*open_*step(0., dot(Nd, uSun))*(1. - below*.5);

  // 거품
  vec2 wp = (vec2(texture2D(tFoam, M/20.).g, texture2D(tFoam, M.yx/20. + .37).g) - .5)*.9;
  float f1 = mix(texture2D(tFoam, (M + wp)/5.).r, texture2D(tFoam, vec2((M.x + wp.x)/4., M.y/20.)).r, vFace), lace = texture2D(tFoam, vec2((M.x + wp.x*.5)/1.5, (M.y + wp.y*.5)/mix(1.5, 5., step(.5, vFace)))).r, f2 = texture2D(tFoam, (M.yx + wp)/12. + .013).r, big = texture2D(tFoam, M/40.).g;
  float tex = f1*.46 + f2*.36 + lace*.18, cov = vFoam*mix(.45, 1.25, big);
  if (uLag.z > 0.) { float q = -vPos.z + 26.*(big - .5), g = smoothstep(46., 118., q)*(1. - smoothstep(420., 900., abs(vPos.x - 120.))), l = pow(.5 + .5*sin(q*.150 - T*.62 + 5.*texture2D(tFoam, M/160.).g), 3.); cov = max(cov, uLag.z*g*(.26 + .74*l)*smoothstep(.1, .5, big + .18)); }
  float foam = smoothstep(1. - cov, 1.30 - cov*.95, tex + .08)*step(.01, cov);
  foam *= mix(.22 + .78*smoothstep(.3, .8, lace), 1., smoothstep(.6, 1., cov));
  float film = smoothstep(1.05 - cov, 1.9 - cov, tex + .35)*.34*step(.01, cov);     // 얇게 남은 하얀 막
  foam = max(foam, smoothstep(.45, 1., vWhite)*(.86 + .14*lace));
  float cap = smoothstep(.83, .97, big*.5 + f2*.36 + a.z*.22)*smoothstep(25., 120., dist)*.55*(1. - smoothstep(900., 2500., dist));
  foam = clamp(max(max(foam, film), cap), 0., 1.);
  vec3 Nf = normalize(N + (T1*(d.x*1.4 + (f1 - .5)*.55 + (lace - .5)*.35) + T2*(d.y*1.4 + (f2 - .5)*.55 + (big - .5)*.6)));
  float nl = dot(Nf, uSun), wrap = max(nl*.72 + .28, 0.); float cav = mix(.50, 1.08, smoothstep(.1, .8, tex*.65 + lace*.35));
  vec3 fcol = vec3(.90, .93, .95)*(uSunCol*(.36*wrap*lit + .15*(1. - open_)*(.35 + .65*back)*exp(-vThick*.25)) + amb*(.70 + .30*Nf.y)*.86*mix(1., vShade, .35) + vec3(.02, .10, .10)*(1. - foam)) *cav + uSunCol*.10*pow(back, 4.)*lit;
  col = mix(col, fcol, foam*.96);

  float fog = 1. - exp(-pow(dist/5200., 1.2)); col = mix(col, hazeAt(-V), fog);
  gl_FragColor = vec4(clamp(col, 0., 60.), 1.);
}`;
