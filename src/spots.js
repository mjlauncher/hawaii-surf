// 서핑 스팟별 설정. 새 스팟은 여기에 한 덩어리를 더하고 assets/<이름>.bin, .jpg 를 넣으면 된다.
// shape: 파도 모양 (Lb 배럴 길이, st 가파른 구간, h0~h1 어깨가 낮아지는 구간, hmin 어깨 높이, thr 립이 뻗는 거리, wd 앞면 폭, lip 립 두께)
// ride:  파도 크기와 리듬 (H 평균·변화폭, tubeH 배럴 때 높이, cyc 반복 초, tube 배럴 시작~끝 초, home·deep 평소·배럴 때 위치)
export const SPOTS = {
  waikiki: {
    name: '와이키키', note: '다이아몬드헤드, 길고 완만한 파도',
    shape: { Lb: 3, st: 42, h0: 35, h1: 170, hmin: 0.4, thr: 1.3, wd: 1.1, lip: 0.09 },
    ride: { H: [3.1, 0.75, 0.3], tubeH: 4.3, cyc: 34, tube: [24, 27, 31, 33], home: 12, deep: -8, peel: 9, speed: 1 },
    look: { sun: [3.0, 2.62, 2.08], deep: [0.0045, 0.058, 0.086], shal: [0.016, 0.195, 0.205], lagoon: [6, 260, 0, 0], flip: 1 },
    land: { rot: 0.12, fog: 11500, beach: [3, 7], trees: { off: 22, sp: 55, gap: 7, h: [9, 9], palm: 0.5, back: [60, 380, 14, 0.35], hedge: 0, tall: 0 }, parasol: 9, boats: true, houses: false },
  },
  pipeline: {
    name: '파이프라인', note: '노스쇼어, 속이 빈 큰 배럴',
    shape: { Lb: 4.6, st: 27, h0: 15, h1: 100, hmin: 0.3, thr: 1.45, wd: 1.22, lip: 0.12 },
    ride: { H: [4.3, 0.45, 0.25], tubeH: 5.3, cyc: 24, tube: [7, 10, 18, 20.5], home: 9, deep: -14, peel: 10, speed: 1.12, spit: true },
    look: { sun: [3.15, 2.55, 1.86], deep: [0.0040, 0.049, 0.080], shal: [0.013, 0.150, 0.170], lagoon: [20, 170, 1, 0], flip: -1 },
    land: { rot: 0, fog: 17000, beach: [-2, -1], trees: { off: 84, sp: 42, gap: 2.1, h: [9, 10], palm: 0.6, back: [120, 420, 3.2, 0.25], hedge: 2.6, tall: 6 }, parasol: 45, boats: false, houses: true },
  },
};
