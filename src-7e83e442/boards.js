// 보드 종류. phys 는 physics.js 의 BOARD 에, shape 는 surfer.js 의 보드 모양에 들어간다
// shape: L 길이, W 반폭, nose 앞코 둥근 정도(클수록 뾰족), rock 앞코 들림, fins 핀 개수, th 두께
export const BOARDS = {
  short: { name: '숏보드', size: "6'1\"", note: '균형이 좋고 빠르게 돈다', stars: 0, phys: { grip: 1, turn: 1, drag: 1, pump: 1, pop: 1, hold: 1 }, shape: { L: 1.92, W: 0.248, nose: 0.60, rock: 0.17, fins: 3, th: 0.032 }, art: ['#f3efe4', '#d8462b', '#f0a53a', '#123f52'] },
  fish:  { name: '피쉬', size: "5'6\"", note: '속도가 잘 붙고 가볍게 미끄러진다', stars: 4, phys: { grip: 0.86, turn: 1.12, drag: 0.86, pump: 1.18, pop: 0.94, hold: 0.9 }, shape: { L: 1.70, W: 0.272, nose: 0.46, rock: 0.12, fins: 2, th: 0.034, swallow: 1 }, art: ['#f6e7c1', '#1f7f86', '#f2c14e', '#e0563b'] },
  long:  { name: '롱보드', size: "9'2\"", note: '느긋하고 안정적이다. 크게 돈다', stars: 8, phys: { grip: 1.05, turn: 0.66, drag: 0.80, pump: 0.80, pop: 0.55, hold: 1.8 }, shape: { L: 2.72, W: 0.288, nose: 0.36, rock: 0.13, fins: 1, th: 0.040 }, art: ['#e9d9b4', '#8c3b2a', '#e9d9b4', '#5b2a1f'] },
  gun:   { name: '건', size: "7'4\"", note: '큰 파도용. 빠르고 단단하게 잡는다', stars: 14, phys: { grip: 1.28, turn: 0.84, drag: 0.90, pump: 1.08, pop: 0.9, hold: 1.4 }, shape: { L: 2.26, W: 0.236, nose: 0.78, rock: 0.20, fins: 3, th: 0.036 }, art: ['#fbfbf8', '#f3c21b', '#111417', '#111417'] },
  crown: { name: '크라운', size: "6'0\"", note: '세 해변을 모두 우승한 챔피언의 보드', stars: 0, cups: 3, phys: { grip: 1.08, turn: 1.06, drag: 0.93, pump: 1.08, pop: 1.05, hold: 1.1 }, shape: { L: 1.86, W: 0.246, nose: 0.62, rock: 0.17, fins: 3, th: 0.032 }, art: ['#15191d', '#d8a22a', '#f0d48a', '#d8a22a'] },
};
