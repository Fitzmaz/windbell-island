const $ = (id) => document.getElementById(id),
  world = $("world"),
  ctx = world.getContext("2d"),
  bg = document.createElement("canvas");
let c = ctx,
  H,
  ground,
  ledges,
  seed = 42;
function rand(n) {
  seed = (seed * 16807) % 2147483647;
  return Math.floor((seed / 2147483647) * n);
}
function r(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function oval(x, y, a, b, col) {
  for (let i = -b; i <= b; i++) {
    let w = Math.round(a * Math.sqrt(1 - (i * i) / (b * b)));
    r(x - w, y + i, 2 * w + 1, 1, col);
  }
}
function line(x, y, X, Y, w, col) {
  let n = Math.max(Math.abs(X - x), Math.abs(Y - y), 1);
  for (let i = 0; i <= n; i++)
    r(x + ((X - x) * i) / n, y + ((Y - y) * i) / n, w, w, col);
}
const ink = "#202038",
  cream = "#fff5cf",
  gold = "#ffbe38";
function stamp(rows, x, y, p) {
  rows.forEach((row, j) =>
    [...row].forEach((a, i) => {
      if (p[a]) r(x + i, y + j, 1, 1, p[a]);
    }),
  );
}
// Six-bit rows form original 6×9 digits. Bake the beveled faces and shadows
// once, then blit whole glyphs at integer positions on the 240px canvas.
const damageGlyphs = [
  [30, 51, 51, 51, 51, 51, 51, 51, 30],
  [12, 28, 60, 12, 12, 12, 12, 12, 63],
  [30, 51, 3, 7, 14, 28, 56, 48, 63],
  [62, 3, 3, 6, 28, 6, 3, 51, 30],
  [6, 14, 30, 54, 54, 63, 6, 6, 6],
  [63, 48, 48, 62, 3, 3, 3, 51, 30],
  [14, 24, 48, 62, 51, 51, 51, 51, 30],
  [63, 3, 7, 6, 14, 12, 28, 24, 24],
  [30, 51, 51, 51, 30, 51, 51, 51, 30],
  [30, 51, 51, 51, 51, 31, 3, 6, 28],
  [0, 8, 8, 28, 62, 28, 8, 8, 0],
];
function damageFont(critical) {
  const atlas = document.createElement("canvas");
  atlas.width = damageGlyphs.length * 10;
  atlas.height = 12;
  const pen = atlas.getContext("2d");
  const colors = critical
    ? [
        "#fffbd6",
        "#fff4ab",
        "#ffcc68",
        "#ff9760",
        "#ff6746",
        "#ff493f",
        "#ff344d",
        "#fb2456",
        "#ed1341",
      ]
    : [
        "#fffef3",
        "#fffbd8",
        "#fff688",
        "#ffe456",
        "#ffd134",
        "#ffb51c",
        "#ff9913",
        "#ff811a",
        "#ff7021",
      ];
  damageGlyphs.forEach((rows, i) => {
    for (const outline of [true, false]) {
      rows.forEach((bits, y) => {
        for (let x = 0; x < 6; x++) {
          if (!(bits & (32 >> x))) continue;
          const left = i * 10 + 1 + x + Number(y < 4);
          if (outline) {
            pen.fillStyle = "#37162b";
            pen.fillRect(left - 1, y, 3, 4);
          } else {
            pen.fillStyle = i === 10 ? "#fff983" : colors[y];
            pen.fillRect(left, y + 1, 1, 1);
          }
        }
      });
    }
  });
  return atlas;
}
const damageFonts = [damageFont(false), damageFont(true)];
function drawDamageRow(row, x, y) {
  const atlas = damageFonts[Number(row.crit)];
  let left = x - Math.floor(row.width / 2);
  if (row.crit) {
    c.drawImage(atlas, 100, 0, 10, 12, left, y, 10, 12);
    left += 7;
  }
  for (const digit of row.text) {
    c.drawImage(atlas, Number(digit) * 10, 0, 10, 12, left, y, 10, 12);
    left += 7;
  }
}
function windArrow(back, charged) {
  const glow = back ? "#ffbe42" : "#58f8dc";
  const rim = back ? "#9e4225" : "#155d77";
  const length = charged ? 18 : 13;
  for (let i = 1; i <= 3; i++) {
    c.globalAlpha = 0.5 - i * 0.11;
    r(-length - i * 4, -1, 6, 3, glow);
  }
  c.globalAlpha = 1;
  r(-length, -1, length - 2, 3, ink);
  r(-length, 0, length - 2, 1, cream);
  for (const side of [-1, 1]) {
    line(-length - 1, side * 2, -length + 3, 0, 1, glow);
    line(-7, side * 4, 0, 0, 2, rim);
    line(-6, side * 3, 0, 0, 1, glow);
    if (charged) line(-13, side * 4, -8, 0, 1, glow);
  }
  r(-5, 0, 6, 1, "#ffffff");
}
function hero(x, y, job = 0, step = 0, gear = 0, offhand = "", pose = 0) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  let cloth = ["#4778bf", "#9b63ca", "#39ab84"][job];
  line(-6, -10, -16, -8 + step, 3, ink);
  line(-6, -10, -16, -8 + step, 2, "#fa4837");
  for (let i of [-1, 1]) {
    const lift = step * i > 0 ? 2 : 0;
    r(i * 4 - 2 + step * i, -4 - lift, 5, 5, ink);
    r(i * 4 - 1 + step * i, -3 - lift, 3, 2, "#a96139");
  }
  stamp(
    [
      "......kk...kk.......",
      ".....kookkkoak......",
      "...kkooaaooaaokkkk..",
      "..koaaaaaaaoaaaook..",
      ".koaaahhaaahhaaok...",
      ".koahhaaaaaaaaaoook.",
      "kboaaaaoaaooaaaoookk",
      "kbooaooaoofooaobook.",
      ".kboobooofffkofobk..",
      ".kbboboffkffkfffk...",
      ".kfbbkfffkffkfffk...",
      "..kfbkffffffffffk...",
      "...kkkffssfffsfk....",
      "....krrrrrrrrrk.....",
      "...kkrwwrrrwwkk.....",
      "..kffkccwwcckfsk....",
      "..ksskccyycckssk....",
      "...kkkbbbbbbkkk.....",
      ".....kcckkcck.......",
    ],
    -10,
    -21,
    {
      k: ink,
      o: "#924120",
      a: "#d96d28",
      h: "#ffb348",
      b: "#613028",
      f: "#ffe3ad",
      s: "#ed9263",
      r: "#ed4031",
      w: cream,
      c: cloth,
      y: gold,
    },
  );
  if (gear) {
    r(-9, -17, 18, 3, ink);
    r(-8, -17, 16, 2, gear);
    r(3, -18, 3, 3, gold);
  }
  if (pose && job !== 2) {
    c.save();
    c.translate(8, -6);
    c.rotate(pose * (job === 0 ? 1.05 : 0.62));
    c.translate(-8, 6);
  }
  if (job === 0) {
    line(7, -5, 15, -15, 4, ink);
    line(8, -6, 16, -14, 2, "#75d7fb");
    line(8, -7, 16, -15, 1, "white");
    line(6, -9, 11, -4, 2, "#ffba38");
  }
  if (job === 1) {
    line(8, -3, 12, -17, 2, "#773b28");
    oval(13, -17, 4, 4, ink);
    oval(13, -17, 3, 3, "#bd7bff");
    r(12, -19, 2, 2, cream);
  }
  if (pose && job !== 2) c.restore();
  if (offhand === "盾牌") {
    oval(-7, -6, 5, 6, ink);
    oval(-7, -6, 4, 5, gold);
    oval(-7, -6, 3, 4, "#3764a2");
    r(-8, -9, 2, 6, cream);
    r(-10, -7, 6, 2, cream);
  } else if (offhand === "输出" || offhand === "治疗") {
    oval(-10, -7, 4, 4, ink);
    oval(-10, -7, 3, 3, offhand === "输出" ? "#f26331" : "#36c995");
    r(-12, -7, 5, 1, cream);
    if (offhand === "治疗") r(-10, -9, 1, 5, cream);
  }
  if (job === 2) {
    for (let i = -9; i <= 9; i++) r(13 - Math.abs(i) * 0.55, i - 9, 2, 2, gold);
    const pull = Math.round(Math.max(0, -pose) * 6);
    line(9, -17, 9 - pull, -9, 1, cream);
    line(9 - pull, -9, 9, 0, 1, cream);
    if (pull) {
      r(9 - pull, -9, 11, 1, "#a4ffde");
      r(18 - pull, -10, 2, 3, cream);
    }
  }
  c.restore();
}
// A winged fox stays above the hunter's shoulder and dives at marked prey.
function skyFox(x, y, dir, t, diving) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(dir, 1);
  const flutter = Math.round(Math.sin(t / 85) * 2);
  const palette = {
    k: ink,
    o: "#fa8934",
    s: "#c74b2c",
    a: "#ffbe54",
    w: cream,
    g: "#59f8da",
    b: "#2886a7",
  };
  stamp(
    [
      "kkk.........",
      "kwwkk.......",
      ".kwwwkk...kk",
      ".kwwaookkkoo",
      "..kaoooossoo",
      "...kosssoooo",
      "....kkkkkkkk",
    ],
    -14,
    -5 + flutter,
    palette,
  );
  stamp(
    [
      "...kk......kk.",
      "...kok....kok.",
      "...kaokkkkoak.",
      "...kaoooooook.",
      "..koaaaooaaook",
      "..koowkoowkwok",
      ".kkowwkwwwkwwk",
      "koookwwwkwwwk.",
      "kaoookwwwwwk..",
      "koooobggggbk..",
      ".ksoowwbwwk...",
      "..kkokkkokk...",
    ],
    -6,
    -9,
    palette,
  );
  stamp(
    ["kkk....", "kgwkk..", ".kwwwkk", "..kggwk", "...kkk."],
    -10,
    -4 + (diving ? -2 : flutter),
    palette,
  );
  r(-3, 3, 2, diving ? 1 : 2, cream);
  r(2, 3, 2, diving ? 1 : 2, cream);
  r(6, -11, 1, 3, "#fff5a3");
  r(5, -10, 3, 1, cream);
  c.restore();
}
function slime(x, y, type, bounce) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  let a = ["#32d9bf", "#ff9871", "#bf8aff", "#81d450", "#6ebdff", "#ff6ca1"][
    type % 6
  ];
  oval(0, -6, 10, 7 + bounce, ink);
  oval(0, -9 - bounce, 8, 6, ink);
  oval(0, -6, 9, 6, "#236789");
  oval(0, -8 - bounce, 8, 6, a);
  oval(0, -5, 8, 3, a);
  r(-4, -8, 2, 4, ink);
  r(2, -8, 2, 4, ink);
  r(-6, -5, 2, 1, "#ff9980");
  r(5, -5, 2, 1, "#ff9980");
  r(-4, -12 - bounce, 4, 2, cream);
  line(0, -15 - bounce, 4, -19 - bounce, 2, "#306245");
  oval(5, -19 - bounce, 3, 1, "#a2e335");
  oval(-2, -17 - bounce, 2, 1, "#619d27");
  c.restore();
}
function foliage(x, y, size, p) {
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 14; i++)
      oval(
        x + rand(size * 2) - size,
        y + rand(8) - j * 4,
        4 + rand(8),
        4 + rand(5),
        p[j],
      );
  for (let i = 0; i < 25; i++)
    r(x + rand(size * 2) - size, y - rand(14), 3, 2, p[3]);
}
// Zone landmarks are baked into the background, not drawn per animation frame.
function fieldBackdrop() {
  const y = ground;
  if (s.zone === 0) {
    for (const x of [23, 217]) {
      r(x - 2, y - 85, 4, 85, "#744636");
      for (const h of [75, 90, 105])
        foliage(x, y - h, 22, ["#10584c", "#2f813f", "#63b734", "#d2eb50"]);
    }
  } else if (s.zone === 1) {
    for (let x = 0; x < 240; x += 12) r(x, y - 22, 3, 22, "#743936");
    for (const h of [13, 23]) r(0, y - h, 240, 3, "#ffbd72");
    for (const x of [12, 225]) {
      r(x, y - 92, 5, 90, "#773736");
      r(x - 9, y - 93, 23, 4, "#4e273c");
      for (const k of [-5, 10]) {
        r(x + k, y - 89, 1, 9, ink);
        oval(x + k, y - 73, 5, 8, "#c93138");
        r(x + k - 2, y - 78, 4, 10, "#ffcb57");
      }
    }
  } else if (s.zone === 2) {
    for (const x of [5, 73, 161, 225]) {
      const h = 40 + rand(50);
      for (let j = 0; j < h; j++) {
        const w = Math.min(11, Math.floor(j / 2));
        r(x - w, y - h + j, w, 1, "#6539aa");
        r(x, y - h + j, w, 1, "#bd8aff");
        r(x + w, y - h + j, 1, 1, "#f3dbff");
      }
    }
  } else if (s.zone === 3) {
    for (const sign of [-1, 1]) {
      const x = 120 + sign * 106;
      r(x, y - 99, 4, 100, "#593531");
      for (let j = 0; j < 30; j++) {
        const width = 32 - j;
        r(
          sign < 0 ? x + 4 : x - width,
          y - 95 + j,
          width,
          1,
          j < 3 ? "#ffe175" : "#ab273a",
        );
      }
      for (let k = 0; k < 3; k++)
        line(
          x - sign * (8 + k * 6),
          y - 48,
          x - sign * (15 + k * 6),
          y - 42,
          2,
          "#ffe5a6",
        );
      for (let k = 0; k < 3; k++)
        line(
          x - sign * (15 + k * 6),
          y - 42,
          x - sign * (8 + k * 6),
          y - 36,
          2,
          "#ffe5a6",
        );
    }
  } else if (s.zone === 4) {
    for (let x = 0; x < 240; x += 20) {
      const h = 45 + rand(68);
      r(x, y - h, 16, h, "#3c71a4");
      r(x, y - h, 5, h, "#619ccd");
      r(x, y - h, 16, 5, "#bef5ff");
    }
  } else {
    for (const [size, color] of [
      [62, "#66213c"],
      [56, "#e3514a"],
      [51, "#451733"],
      [45, "#ff9557"],
      [39, "#260f30"],
    ])
      oval(120, y - 48, size, size, color);
    for (const x of [43, 186]) {
      r(x, y - 103, 12, 104, "#52213d");
      r(x, y - 100, 3, 99, "#ab4656");
      for (const h of [99, 87, 28]) r(x - 3, y - h, 18, 4, "#fd9847");
      oval(x + 6, y - 111, 6, 12, "#ef4425");
      oval(x + 6, y - 107, 3, 7, "#ffda65");
    }
  }
}
function fieldTrim() {
  for (const [x, width, y] of ledges) {
    if (s.zone === 0) continue;
    const [edge, face] = [
      null,
      ["#ffce84", "#975033"],
      ["#e7bafa", "#803dd7"],
      ["#f3d77e", "#9c7446"],
      ["#edfdff", "#77c6ec"],
      ["#ff894f", "#502039"],
    ][s.zone];
    r(x, y - 3, width, 12, face);
    r(x, y - 3, width, 3, edge);
    for (let j = 0; j < width; j += 14) {
      r(x + j, y, 1, 9, ink);
      if (s.zone === 4 || s.zone === 2) {
        for (let k = 0; k < 5; k++)
          r(x + j + k, y + 9, 1, rand(7) + 8 - Math.abs(2 - k) * 3, face);
      }
    }
  }
}
function scenery() {
  H = Math.round((world.clientHeight / world.clientWidth) * 240);
  ground = H - 142;
  ledges = bounds.map(([lo, hi], i) => [
    lo - 10,
    hi - lo + 20,
    ground - heightOf[i],
  ]);
  bg.width = world.width = 240;
  bg.height = world.height = H;
  c = bg.getContext("2d");
  seed = 92;
  let sky = c.createLinearGradient(0, 0, 0, ground);
  const palette = field?.sky ?? ["#3299ec", "#94e5fc", "#fff0be"];
  sky.addColorStop(0, palette[0]);
  sky.addColorStop(0.54, palette[1]);
  sky.addColorStop(1, palette[2]);
  r(0, 0, 240, H, sky);
  for (let [x, y] of [
    [5, 96],
    [208, 112],
    [75, 147],
    [165, 56],
    [24, 44],
  ]) {
    for (let i = 0; i < 12; i++) {
      let a = x + rand(77) - 38,
        b = rand(17) + 5;
      oval(a, y, 22, b, "#d7f6ff");
      oval(a, y - 5, 21, b, "#fffdf2");
    }
    r(x - 60, y + 6, 120, 3, "#fffdf2");
  }
  for (let j = 0; j < 3; j++)
    for (let x = 0; x < 240; x++) {
      let y =
        ground -
        135 +
        j * 39 +
        Math.sin(x / 25 + j * 4) * 20 +
        Math.sin(x / 9) * 5 +
        rand(4);
      r(x, y, 1, H, ["#8dcadb", "#65b5c0", "#4596a2"][j]);
      if (j > 0 && x % 6 === 0)
        for (let k = 0; k < 6; k++)
          r(
            x - k,
            y - 19 + k * 4,
            1 + k * 2,
            7,
            j === 1 ? "#65b5c0" : "#4596a2",
          );
    }
  for (let x = 0; x < 240; x += 20)
    foliage(x, ground - 23 + rand(9), 15, [
      "#267787",
      "#298b81",
      "#48ae79",
      "#79c972",
    ]);
  // Distant citadel and birds
  let base = ground - 127;
  for (let i = 0; i < 35; i++) r(120 + i, base + i, 80 - i, 15, "#79baca");
  for (let [x, h] of [
    [140, 21],
    [154, 39],
    [166, 28],
    [179, 17],
  ]) {
    r(x, base - h, 12, h + 5, "#e1f4ee");
    r(x + 8, base - h, 4, h + 5, "#99ccde");
    for (let j = 0; j < 13; j++)
      r(
        x + 6 - j * 0.6,
        base - h - 13 + j,
        1 + Math.floor(j * 1.2),
        1,
        "#488abe",
      );
    r(x + 4, base - h + 3, 2, 5, "#689fc0");
    r(x + 6, base - h - 19, 1, 7, "#608da2");
    r(x + 7, base - h - 19, 6, 3, "#ef8370");
  }
  for (let i = 0; i < 11; i++)
    oval(113 + i * 8, base + 4 + rand(5), 10, 6, "#8bcbd4");
  for (let [x, y] of [
    [91, base - 38],
    [106, base - 44],
    [116, base - 32],
  ]) {
    line(x - 4, y - 2, x, y, 1, "#4080a4");
    line(x, y, x + 4, y - 2, 1, "#4080a4");
  }
  // Hilltop windmill
  let X = 62,
    Y = ground - 113;
  for (let i = 0; i < 55; i++)
    r(X - 9 - i * 0.12, Y + i, 19 + Math.floor(i * 0.24), 1, "#f9d999");
  for (let i = 0; i < 14; i++) r(X - i, Y - 12 + i, 1 + i * 2, 2, "#b95539");
  r(X - 3, Y + 23, 6, 9, "#6c5360");
  r(X - 2, Y + 24, 3, 6, "#98e2ed");
  for (let j = 0; j < 4; j++) {
    let a = (j * Math.PI) / 2 + 0.52,
      u = Math.cos(a),
      v = Math.sin(a);
    for (let i = 6; i <= 32; i++)
      line(
        X + u * i,
        Y + v * i,
        X + u * i - v * 6,
        Y + v * i + u * 6,
        1,
        i % 6 === 0 ? "#d79c64" : "#fff4cd",
      );
    line(X, Y, X + u * 34, Y + v * 34, 2, "#935c3e");
  }
  oval(X, Y, 4, 4, "#5d4140");
  oval(X, Y, 2, 2, gold);
  let greens = ["#174d53", "#25755a", "#4ca344", "#91ce37"];
  for (let x of [0, 230]) {
    let sign = x ? 1 : -1;
    for (let j = 0; j < 10; j++)
      line(
        x + j * 3 - 10,
        ground,
        x + j * 3 - 14,
        ground - 170,
        5,
        ["#493444", "#804338", "#a95c37"][rand(3)],
      );
    line(x, ground - 84, x - sign * 41, ground - 129, 9, "#683938");
    for (let i = 0; i < 7; i++)
      foliage(x - sign * rand(35), ground - 115 - rand(47), 18, greens);
  }
  if (field) fieldBackdrop();
  for (let [x, w, baseY] of ledges) {
    let h = x || w < 240 ? 17 : 150;
    for (let j = 0; j < w; j += 16)
      foliage(x + j, baseY - slopeRise(x + j) - 2, 10, [
        "#23544c",
        "#337746",
        "#59a737",
        "#9fd844",
      ]);
    for (let j = 0; j < w; j++)
      r(x + j, baseY - slopeRise(x + j), 1, h, "#482f36");
    for (let i = 0; i < w - 5; i += 6)
      for (let j = 6; j < h - 3; j += 6)
        r(
          x + i,
          baseY - slopeRise(x + i) + j,
          5,
          5,
          ["#613837", "#874635", "#a15c38", "#704037"][rand(4)],
        );
    for (let i = 0; i < w; i += 2) {
      const y = baseY - slopeRise(x + i);
      let a = rand(6);
      r(x + i, y - 2, 2, 8 + a, "#353534");
      r(x + i, y - 2, 2, 6 + a, "#508229");
      r(x + i, y - 2, 2, 4 + a * 0.5, "#93c22e");
      r(x + i, y - 2, 2, 2, "#daef5e");
      if (rand(5) === 1) {
        r(x + i, y - 5, 1, 4, "#589333");
        oval(x + i, y - 6, 1, 1, [cream, "#ff9567", "#ffce48"][rand(3)]);
      }
      if (h < 30 && rand(9) === 1) {
        let n = rand(14) + 4;
        r(x + i, y + 13, 1, n, "#246548");
        for (let k = 0; k < n; k += 4)
          r(x + i + rand(3) - 1, y + 12 + k, 3, 3, "#5c9c35");
      }
    }
  }
  for (const [lane, [left, width, baseY]] of ledges.entries()) {
    if (!lane) continue;
    if (field === fieldMaps[2]) continue;
    const x = field?.slope
      ? lane === 1
        ? left + 10
        : left + width - 18
      : left === 0
        ? width - 16
        : left + 22;
    const y = baseY - slopeRise(x);
    const bottom = ground - slopeRise(x);
    for (let j = y + 5; j < bottom; j += 6) r(x - 1, j, 11, 2, "#945232");
    for (let i of [0, 7]) {
      r(x + i - 1, y + 3, 3, bottom - y - 4, "#593632");
      r(x + i, y + 3, 1, bottom - y - 4, "#e7ad68");
    }
  }
  if (field) fieldTrim();
  for (let [x, y] of [
    [22, ground],
    [205, ground],
    ...ledges
      .slice(1)
      .map(([left, width, y]) => [left + (left ? width - 18 : 16), y]),
  ]) {
    if (field && s.zone !== 0) continue;
    y -= slopeRise(x);
    r(x - 2, y - 10, 5, 8, cream);
    oval(x, y - 11, 6, 4, "#ac3930");
    oval(x, y - 12, 5, 3, "#fd6140");
    r(x - 3, y - 13, 2, 2, cream);
    r(x + 2, y - 12, 2, 2, cream);
  }
  $("wall").width = 240;
  $("wall").height = H;
  $("wall").getContext("2d").drawImage(bg, 0, 0);
  c = ctx;
}
function icon(id) {
  let el = document.createElement("canvas");
  el.width = el.height = 20;
  el.className = "icon";
  let prev = c;
  c = el.getContext("2d");
  let q = (x, y, w, h, k) => {
    r(x - 1, y - 1, w + 2, h + 2, ink);
    r(x, y, w, h, k);
  };
  if (id === "coin") {
    oval(10, 10, 8, 8, "#9d5720");
    oval(10, 9, 7, 7, gold);
    oval(10, 9, 5, 5, "#df811b");
    r(9, 5, 3, 8, "#ffe556");
    r(5, 4, 4, 2, cream);
  }
  if (id === "gear") {
    for (let j = 0; j < 8; j++)
      r(
        8 + Math.cos(j * 0.785) * 7,
        8 + Math.sin(j * 0.785) * 7,
        4,
        4,
        "#c7dfec",
      );
    oval(10, 10, 7, 7, "#b3c9db");
    oval(10, 10, 3, 3, "#28374d");
  }
  if (id === "armor") {
    q(4, 4, 12, 14, "#548bc5");
    q(2, 3, 5, 6, "#8edbff");
    q(13, 3, 5, 6, "#8edbff");
    r(7, 3, 6, 3, ink);
    r(5, 10, 10, 2, "#b5efff");
    r(5, 15, 10, 2, "#3a527a");
    q(9, 9, 2, 4, gold);
  }
  if (["role", "mage", "archer"].includes(id)) {
    el.width = el.height = 36;
    c.translate(18, 29);
    hero(0, 0, ["role", "mage", "archer"].indexOf(id));
  }
  if (id === "bag") {
    q(7, 2, 6, 6, gold);
    q(2, 5, 16, 13, "#a54c2c");
    q(3, 4, 14, 7, "#e58b3f");
    r(4, 5, 12, 2, "#ffbb63");
    q(8, 10, 4, 4, gold);
    r(4, 14, 2, 3, "#ffb865");
  }
  if (id === "map") {
    q(2, 4, 16, 13, "#ffd589");
    r(7, 3, 6, 14, "#d69a57");
    line(4, 13, 9, 8, 2, "#69a958");
    line(9, 9, 14, 12, 2, "#68b6cb");
    oval(14, 5, 4, 4, "#ec4936");
    r(13, 4, 3, 3, cream);
    r(13, 8, 3, 3, "#ec4936");
  }
  if (id === "book") {
    q(3, 3, 14, 15, "#f7d790");
    q(3, 2, 14, 13, "#a462d2");
    r(4, 3, 2, 11, "#613e97");
    r(10, 4, 2, 9, gold);
    r(7, 7, 8, 3, gold);
    r(10, 7, 2, 3, cream);
  }
  if (id === "sword" || id === "slash") {
    if (id === "slash") {
      oval(10, 9, 9, 8, "#3996ee");
      oval(7, 6, 9, 8, "#293969");
    }
    line(3, 15, 15, 3, 4, ink);
    line(5, 13, 16, 2, 3, "#89daff");
    line(5, 13, 16, 2, 1, cream);
    line(2, 10, 8, 16, 2, gold);
    r(2, 16, 3, 3, "#df6937");
  }
  if (id === "fire") {
    for (let i = 0; i < 3; i++) {
      let x = 4 + i * 5;
      line(x, 13, x + 3, 2 + i * 2, 3, "#f2542b");
    }
    oval(10, 12, 8, 6, "#ff6f22");
    oval(10, 13, 5, 5, gold);
    oval(10, 14, 3, 3, cream);
  }
  if (id === "pot") {
    oval(10, 12, 7, 7, "#bce9ff");
    oval(10, 13, 6, 5, "#e62856");
    r(7, 4, 7, 5, "#bce9ff");
    q(7, 2, 7, 3, "#db8746");
    r(6, 10, 2, 4, "white");
    r(9, 16, 5, 1, "#ff8698");
  }
  if (id === "auto") {
    for (let i = 0; i < 7; i++) {
      r(i + 2, 4 + i, 2, 13 - i * 2, "#98ffba");
      r(i + 10, 4 + i, 2, 13 - i * 2, "#98ffba");
    }
  }
  c = prev;
  return (
    '<img class="icon" alt="" style="image-rendering:pixelated;vertical-align:middle" src="' +
    el.toDataURL() +
    '">'
  );
}
