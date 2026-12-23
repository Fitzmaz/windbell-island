// Logical positions share the scene's 240-unit coordinate system.
const populations = [
  [[38, 121, 167, 208], [49], [187]],
  [[18, 49, 110, 135, 160, 185, 212], [28, 68], [183]],
  [
    [25, 69, 154, 202],
    [16, 44, 74],
    [155, 184, 217],
  ],
  [
    [29, 53, 78, 104, 129, 157, 187, 213],
    [36, 70],
    [155, 189],
  ],
  [
    [22, 70, 173, 218],
    [14, 39, 65, 88],
    [151, 176, 201, 226],
  ],
  [
    [17, 44, 71, 107, 139, 174, 202, 227],
    [20, 50, 80],
    [154, 187, 217],
  ],
];
let enemies = [],
  stance,
  combat,
  actions,
  round = 0;
const heightOf = [0, 49, 78];
const distance = (a, b) =>
  Math.hypot(a.x - b.x, heightOf[a.lane] - heightOf[b.lane]);
function refreshSkills() {
  fox = null;
  const now = Date.now();
  actions = [0, 1].map((i) => activeSpec(player.job, player.branch, i));
  actions.forEach((a, i) => {
    const duration = a.cd * 1000;
    if (duration !== durations[i]) {
      if (cd[i] > now)
        cd[i] =
          now + Math.ceil(Math.min(1, (cd[i] - now) / durations[i]) * duration);
      durations[i] = duration;
    }
  });
  combat = {
    shield: 0,
    until: 0,
    guard: 0,
    charge: 0,
    speed: 0,
    swings: 0,
    follow: 0,
    attack: null,
    queue: [],
    shots: [],
    pulse: null,
    wait: 0,
  };
  for (const m of enemies) {
    m.mark = 0;
    m.freeze = 0;
  }
}
function makeEnemy(point, big = false, elite = false) {
  const z = s.zone;
  const base = s.world
    ? [0, 1430, 2150][s.world]
    : 30 + levels[z] * 6 + z * z * 28;
  const max =
    s.raid > 0
      ? Math.ceil(towerHp(s.raid) * (big ? 1 : elite ? 0.113 : 0.057))
      : base * (big ? 10 : elite ? 2 : 1);
  return { ...point, hp: max, max, big, elite, mark: 0, freeze: 0 };
}
const bounds = [
  [10, 230],
  [10, 86],
  [151, 230],
];
// Each platform stores the walkable interval and height above the ground.
// These same coordinates drive artwork, targeting, jumping and offline fights.
const fieldMaps = [
  {
    style: "三层平台",
    sky: ["#2784ba", "#8beea0", "#fffabc"],
    platforms: [
      [43, 154, 44],
      [87, 198, 88],
    ],
    pack: [
      [78, 99, 120, 141, 162],
      [57, 78, 99, 120, 141],
      [99, 120, 141, 162, 183],
    ],
  },
  {
    style: "长廊穿透",
    sky: ["#88548d", "#ff996c", "#ffe298"],
    platforms: [],
    pack: [Array.from({ length: 12 }, (_, i) => 17 + i * 19)],
  },
  {
    style: "三岛跳跃",
    sky: ["#483288", "#aa89ff", "#ffcfff"],
    platforms: [
      [10, 58, 50],
      [94, 146, 99],
      [182, 230, 50],
    ],
    pack: [
      [96, 144],
      [12, 34, 56],
      [97, 120, 143],
      [184, 206, 228],
    ],
  },
  {
    style: "两翼夹攻",
    sky: ["#1c7169", "#8ed69c", "#ffe19a"],
    platforms: [],
    pack: [[12, 32, 52, 72, 168, 188, 208, 228]],
  },
  {
    style: "精英高台",
    sky: ["#2355a0", "#71cbed", "#effaff"],
    platforms: [[24, 216, 71]],
    pack: [
      [90, 110, 130, 150],
      [78, 120, 162],
    ],
  },
  {
    style: "三卫守门",
    sky: ["#42153e", "#c23e5f", "#ff9e71"],
    platforms: [],
    pack: [[88, 120, 152]],
  },
];
let randomTerrain = false,
  field = null;
function terrain(randomize) {
  const next = s.world && s.raid < 0 ? fieldMaps[s.zone] : null;
  if (!randomize && !randomTerrain && next === field) return;
  field = next;
  randomTerrain = randomize;
  let platforms = field?.platforms ?? [
    [10, 86, 49],
    [151, 230, 78],
  ];
  if (randomize) {
    const left = 78 + pick(39),
      right = left + 24 + pick(24);
    const low = 43 + pick(10),
      high = 72 + pick(14),
      flip = pick(2);
    platforms = [
      [10, left - 10, flip ? low : high],
      [right + 10, 230, flip ? high : low],
    ];
  }
  bounds.length = heightOf.length = 1;
  for (const [left, right, height] of platforms) {
    bounds.push([left, right]);
    heightOf.push(height);
  }
  damageStacks.length = 0;
  scenery();
}
function fieldElite(point, i) {
  if (s.raid > 0) return s.raid === 5 || (s.raid > 5 && i === 0);
  if (field === fieldMaps[4]) return point.lane === 1;
  if (field === fieldMaps[5]) return i === 1;
  return s.wave % 2 === 0 && i === 0;
}
function towerPopulation() {
  const elite = s.raid === 5;
  return bounds.map(([lo, hi], lane) => {
    const count = elite ? (lane ? 1 : 2) : lane ? 1 + pick(2) : 4 + pick(2);
    return Array.from({ length: count }, (_, i) =>
      Math.round(lo + ((hi - lo) * (i + 0.25 + Math.random() * 0.5)) / count),
    );
  });
}
function spawn(big = false, keepPosition = false) {
  boss = big;
  const tower = s.raid > 0;
  terrain(tower && !big);
  jump = dash = fox = null;
  castEffects = [];
  if (!keepPosition) stance = null;
  walking = false;
  round = 0;
  const population =
    tower && !big ? towerPopulation() : (field?.pack ?? populations[s.zone]);
  if (field === fieldMaps[3] && !big && !stance)
    stance = { x: 120, lane: 0, dir: -1 };
  const slots = population.flatMap((xs, lane) =>
    xs.map((x) => ({ lane, x, id: lane * 1000 + x })),
  );
  enemies = big
    ? [makeEnemy({ lane: 0, x: 160, id: -1 }, true)]
    : slots.map((p, i) => makeEnemy(p, false, fieldElite(p, i)));
  mob = enemies[0];
  refreshSkills();
  aim();
}
const walkSpeed = 74;
const basicRanges = [34, 115, 190];
let destination,
  jump,
  dash,
  walking = false,
  stride = 0;
function aim() {
  if (!enemies.length) {
    mob = destination = null;
    return;
  }
  const melee = player.job === 0 && stance;
  const reachable = (m) =>
    melee &&
    m.lane === stance.lane &&
    Math.abs(m.x - stance.x) <= basicRanges[0];
  // Finish nearby enemies before pursuing a distant elite.
  const priority = (m) =>
    Number(m.big) * 100 +
    Number(reachable(m)) * 40 +
    Number(m.elite) * 20 +
    Number(m === mob) * 8 +
    Number(m.lane === stance?.lane) * 4 +
    Number(player.job === 2 && m.mark > round) * 10 -
    (stance ? distance(m, stance) / 100 : 0);
  mob = enemies.reduce((best, m) => (priority(m) > priority(best) ? m : best));
  const [lo, hi] = bounds[mob.lane];
  // Shoot down a crowded lane from the nearer end instead of splitting the pack.
  if (
    field === fieldMaps[1] &&
    actions[1].shape === "直线" &&
    enemies.length >= 5
  ) {
    const dir = (stance?.x ?? lo) <= (lo + hi) / 2 ? 1 : -1;
    destination = { x: dir === 1 ? lo : hi, lane: 0, dir };
    stance ??= { ...destination };
    stance.dir = Math.sign(mob.x - stance.x) || dir;
    return;
  }
  const holdCenter = field === fieldMaps[3] && !boss;
  if (melee && !jump && (holdCenter || reachable(mob))) {
    const dir = Math.sign(mob.x - stance.x) || stance.dir;
    destination = { x: holdCenter ? 120 : stance.x, lane: stance.lane, dir };
    if (!dash) stance.dir = dir;
    return;
  }
  let dir = mob.x < (lo + hi) / 2 ? -1 : 1;
  const gap =
    player.job === 2
      ? Math.min(120, actions[0].range)
      : player.job === 1
        ? 44
        : 25;
  if (stance && stance.lane === mob.lane) {
    const side = Math.sign(mob.x - stance.x);
    if (side && mob.x - side * gap >= lo && mob.x - side * gap <= hi)
      dir = side;
  }
  let x = clamp(mob.x - dir * gap, lo, hi);
  // Stay on the current side while the target is within a useful firing band.
  if (stance?.lane === mob.lane) {
    const dx = mob.x - stance.x;
    const range = Math.abs(dx);
    if (
      player.job !== 0 &&
      range >= Math.min(gap, hi - lo) * 0.55 &&
      range <= gap + 10
    ) {
      x = stance.x;
      dir = Math.sign(dx);
    }
  }
  if (!stance && actions[1].shape === "突进" && activeRelic() !== 1) {
    const count = (from, d) =>
      enemies.filter(
        (m) =>
          m.lane === mob.lane &&
          (m.x - from) * d >= 0 &&
          (m.x - from) * d <= 125,
      ).length;
    const left = clamp(mob.x - 22, lo, hi),
      right = clamp(mob.x + 22, lo, hi);
    dir = count(left, 1) >= count(right, -1) ? 1 : -1;
    x = dir > 0 ? left : right;
  }
  destination = { x, lane: mob.lane, dir };
  if (!stance) stance = { ...destination };
  if (!jump && !dash) stance.dir = Math.sign(mob.x - stance.x) || dir;
}
function heroHeight() {
  if (!jump) return heightOf[stance.lane];
  const p = jump.elapsed / jump.duration;
  return (
    heightOf[stance.lane] * (1 - p) +
    heightOf[jump.lane] * p +
    4 * p * (1 - p) * 40
  );
}
// Ground travel and airborne time use the same seconds online and offline.
function advanceMotion(seconds) {
  walking = false;
  while (seconds > 0 && destination) {
    if (dash) {
      const dx = dash.x - stance.x;
      const step = clamp(dx, -seconds * 650, seconds * 650);
      stance.x += step;
      if (step !== dx) return;
      seconds -= Math.abs(step) / 650;
      dash = null;
      aim();
      continue;
    }
    if (jump) {
      const dt = Math.min(seconds, jump.duration - jump.elapsed);
      jump.elapsed += dt;
      stance.x =
        jump.start + ((jump.x - jump.start) * jump.elapsed) / jump.duration;
      if (jump.elapsed < jump.duration) return;
      seconds -= dt;
      stance.lane = jump.lane;
      jump = null;
      continue;
    }
    const cross = destination.lane !== stance.lane;
    let landing = clamp(stance.x, ...bounds[destination.lane]);
    // Drop to the ground first when the next island is beyond jump range.
    if (
      cross &&
      stance.lane &&
      Math.abs(landing - clamp(landing, ...bounds[stance.lane])) > 72
    ) {
      jump = {
        start: stance.x,
        x: stance.x,
        lane: 0,
        elapsed: 0,
        duration: 0.42,
      };
      continue;
    }
    const dx = (cross ? landing : destination.x) - stance.x;
    if (cross && Math.abs(dx) <= 72.00001) {
      const x = clamp(destination.x, stance.x - 72, stance.x + 72);
      jump = {
        start: stance.x,
        x,
        lane: destination.lane,
        elapsed: 0,
        duration: 0.64,
      };
      stance.dir = Math.sign(x - stance.x) || destination.dir;
      continue;
    }
    const travel = cross ? dx - Math.sign(dx) * 72 : dx;
    const step = clamp(travel, -walkSpeed * seconds, walkSpeed * seconds);
    stance.x += step;
    stride += Math.abs(step);
    walking = step !== travel;
    stance.dir = Math.sign(mob.x - stance.x) || destination.dir;
    if (!cross || walking) return;
    seconds -= Math.abs(step) / walkSpeed;
  }
}
function inBasicRange() {
  return (
    mob &&
    mob.lane === stance.lane &&
    Math.abs(mob.x - stance.x) <= basicRanges[player.job]
  );
}
function twinCenters(range) {
  if (activeRelic() === 7) return [{ x: mob.x, lane: mob.lane }];
  const other = enemies.filter((m) => m.lane !== stance.lane);
  const density = (p) => other.filter((m) => distance(p, m) <= range).length;
  const anchor = other.sort((x, y) => density(y) - density(x))[0];
  const centers = anchor ? [stance, anchor] : [stance];
  if (activeRelic() === 6) {
    const far = enemies
      .filter((m) => !centers.includes(m))
      .sort(
        (x, y) =>
          Math.min(...centers.map((c) => distance(y, c))) -
          Math.min(...centers.map((c) => distance(x, c))),
      )[0];
    if (far) centers.push(far);
  }
  return centers.map(({ x, lane }) => ({
    x,
    lane,
  }));
}
function targets(a, centers) {
  if (!mob || jump || dash) return [];
  if (a.id === undefined && !inBasicRange()) return [];
  const same = enemies.filter((m) => m.lane === stance.lane);
  const other = enemies.filter((m) => m.lane !== stance.lane);
  const nearest = (list) =>
    list.sort((x, y) => distance(x, stance) - distance(y, stance));
  const forward = (m) => (m.x - stance.x) * stance.dir;
  switch (a.shape) {
    case "全屏":
      return enemies.slice(0, a.count);
    case "直线":
    case "突进":
    case "分路": {
      if (a.shape === "突进" && activeRelic() === 1)
        return distance(stance, mob) <= 38 ? [mob] : [];
      const ray = same
        .filter((m) => forward(m) >= 0 && forward(m) <= a.range)
        .sort((x, y) => forward(x) - forward(y));
      if (a.shape !== "分路") return ray.slice(0, a.count);
      const lane = other.sort(
        (x, y) =>
          other.filter((m) => m.lane === y.lane).length -
          other.filter((m) => m.lane === x.lane).length,
      )[0]?.lane;
      return ray
        .slice(0, Math.ceil(a.count / 2))
        .concat(
          other
            .filter((m) => m.lane === lane)
            .slice(0, Math.floor(a.count / 2)),
        );
    }
    case "溅射":
      return [
        mob,
        ...enemies.filter((m) => m !== mob && distance(m, mob) <= a.range),
      ].slice(0, a.count);
    case "环身":
    case "星环": {
      const pool =
        field === fieldMaps[0] || (a.shape === "星环" && a.n >= 10)
          ? enemies
          : same;
      return nearest(pool.filter((m) => distance(m, stance) <= a.range)).slice(
        0,
        a.count,
      );
    }
    case "双星": {
      if (activeRelic() === 7) return [mob];
      centers ??= twinCenters(a.range);
      return enemies
        .filter((m) => centers.some((center) => distance(m, center) <= a.range))
        .slice(0, a.count);
    }
    default:
      return distance(stance, mob) <= a.range ? [mob] : [];
  }
}
function damage(m, percent, mult = 1, sourceX = stance.x) {
  if (m.hp <= 0) return 0;
  const { a, atk } = stat,
    p = currentBuild().points;
  const crit = pick(100) < 8 + a[2];
  if (player.job === 0 && m.mark > round) mult *= 1.2;
  if (player.job === 2 && Math.abs(m.x - sourceX) >= 80)
    mult *= 1 + p[4] * 0.02;
  const hit = Math.ceil(
    (((atk + a[15] + (player.job === 1 && s.level >= 10 ? 5 : 0)) *
      (0.9 + Math.random() * 0.2) *
      percent) /
      100) *
      mult *
      (crit ? 1.6 + a[14] / 100 : 1) *
      (1 + (m.big ? a[6] : m.elite ? a[17] : 0) / 100),
  );
  const applied = Math.min(hit, m.hp);
  m.hp -= hit;
  if (!offline) impact(hit, crit, percent / 100, m);
  return applied;
}
function settle() {
  const dead = enemies.filter((m) => m.hp <= 0);
  if (!dead.length) return;
  enemies = enemies.filter((m) => m.hp > 0);
  for (const m of dead) reward(m);
  if (!enemies.length) {
    if (s.raid > 0) finishFloor();
    else {
      s.wave = boss ? 1 : s.wave + 1;
      spawn(s.wave > mapWaves, true);
    }
    return;
  }
  if (!enemies.includes(mob)) aim();
}
// A shot owns both its flight and its hit times. Keep references to the
// original enemies so a respawn in the same slot cannot be hit on the way back.
const arrowSpacing = 80;
function fireArrows(action, list, combo) {
  const { id, shape, power = 100 } = action;
  const from = { ...stance };
  const pierce = shape === "直线" || shape === "分路";
  const ray = pierce ? list.filter((m) => m.lane === from.lane) : [list[0]];
  const last = ray.at(-1);
  const endX = pierce
    ? clamp((last?.x ?? from.x) + from.dir * 24, 4, 236)
    : last.x;
  const to = { x: endX, lane: last?.lane ?? from.lane };
  const flight = Math.round(
    clamp(
      distance(from, to) * (pierce ? 2.2 : 1.55),
      pierce ? 200 : 90,
      pierce ? 420 : 270,
    ),
  );
  const copies = id === 2 ? (activeRelic() === 9 ? 5 : 3) : 1;
  const twice = id === 3 && activeRelic() === 8;
  const cycle = flight * 2 + 100;
  const duration =
    id === 3 ? cycle * (twice ? 2 : 1) : flight + (copies - 1) * arrowSpacing;
  const hits = [];
  for (const [index, target] of list.entries()) {
    const remote = id === 5 && target.lane !== from.lane;
    const at = remote
      ? 210
      : pierce
        ? Math.round(
            flight *
              clamp(
                Math.abs(target.x - from.x) /
                  Math.max(1, Math.abs(endX - from.x)),
                0,
                1,
              ),
          )
        : flight;
    for (let i = 0; i < copies; i++)
      hits.push({
        at: at + i * arrowSpacing,
        target,
        index,
        mark: i === copies - 1,
      });
    if (id === 3) hits.push({ at: cycle - at, target, back: true });
    if (twice)
      hits.push(
        { at: cycle + at, target, repeat: true },
        { at: duration - at, target, back: true },
      );
  }
  hits.sort((a, b) => a.at - b.at);
  if (id === 4) sendFox(list[0]);
  if (id === 5) sendFox(list.find((m) => m.lane !== from.lane || m.big));
  combat.shots.push({
    from,
    to,
    action,
    combo,
    flight,
    duration,
    copies,
    twice,
    cycle,
    hits,
    elapsed: 0,
    damage: 0,
    count: 0,
    power: power + (id === 2 ? combat.follow : 0),
    visible: ray.length > 0,
  });
  if (id === 2) combat.follow = 0;
}
function arrowHit(shot, { target, index, back, mark, repeat }) {
  if (target.hp <= 0 || !enemies.includes(target)) return false;
  const { id, slot, n } = shot.action;
  const p = currentBuild().points;
  let amount = back ? 85 : shot.power / shot.copies;
  if (!back && !repeat) {
    if (slot === 1 && target.mark > round) {
      amount += 120 + (id === 5 ? p[11] * 15 : 0);
      target.mark = 0;
    }
    if (id === 1 && n >= 20) amount *= 1 + index * 0.08;
    if (id === 4) amount += 130 * (1 + p[8] * 0.03);
    if (id === 5 && (target.lane !== shot.from.lane || target.big))
      amount += 155 * (1 + p[8] * 0.03) - (target.big ? 0 : shot.power);
    if (id === 3 && ++shot.count === 3) {
      combat.follow = p[10] * 10;
      cd[0] = Math.max(0, cd[0] - p[11] * 300);
    }
  }
  if (shot.twice) amount *= 0.7;
  if (shot.copies === 5) amount *= 4 / 3;
  const applied = damage(target, amount, shot.combo, shot.from.x);
  if (mark && slot === 0 && n) target.mark = round + 6;
  // The healing cap and flat recovery apply once per cast, not per arrow.
  const heal = (total) =>
    Math.floor(Math.min((total * stat.a[7]) / 100, stat.hp * 0.08));
  const gain =
    heal(shot.damage + applied) -
    heal(shot.damage) +
    (shot.damage ? 0 : stat.a[16] + 2);
  shot.damage += applied;
  s.hp = Math.min(stat.hp, s.hp + gain);
  return true;
}
function advanceArrows(step) {
  let landed = false;
  for (const shot of combat.shots) {
    shot.elapsed += step;
    while (shot.hits.length && shot.hits[0].at <= shot.elapsed) {
      if (arrowHit(shot, shot.hits.shift())) landed = true;
    }
  }
  combat.shots = combat.shots.filter(
    (shot) => shot.elapsed < shot.duration || shot.hits.length,
  );
  if (landed) settle();
  return landed;
}
function strike(action, now) {
  const p = currentBuild().points,
    j = player.job,
    b = player.branch,
    c = combat;
  const centers = action?.shape === "双星" ? twinCenters(action.range) : null;
  const list = action
    ? targets(action, centers)
    : !jump && !dash && inBasicRange()
      ? [mob]
      : [];
  if (!list.length || !mob) return false;
  const { shape, power = 100, slot = -1, id = -1, n = 0 } = action || {};
  const combo = pick(100) < stat.a[9] ? 1 + comboBonus : 1;
  if (j === 2) {
    fireArrows(action || {}, list, combo);
    if (slot >= 0) cd[slot] = now + durations[slot];
    return true;
  }
  const effect = action && !offline ? showCast(action, list, centers) : null;
  const relic = activeRelic();
  let spread = false;
  let total = 0,
    bonus = 0,
    delay = 0;
  if (slot === -1 && j === 0 && p[4] && ++c.swings % 3 === 0) {
    for (const m of enemies
      .filter((m) => m.lane === stance.lane && !m.big)
      .sort((x, y) => distance(x, stance) - distance(y, stance))
      .slice(0, 2))
      m.x += clamp(stance.x - m.x, -12 - p[4], 12 + p[4]);
  }
  if (shape === "全屏") {
    bonus = c.charge * (5 + p[9]);
    if (c.charge === 3) bonus += power * p[10] * 0.03;
    c.charge = 0;
    cd[0] = Math.max(0, cd[0] - p[11] * 300);
  }
  const flanked =
    j === 0 &&
    id === 5 &&
    list.some((t) => t.x < stance.x) &&
    list.some((t) => t.x > stance.x);
  for (const m of list) {
    let amount = power + bonus;
    if (slot === 1 && j === 1 && p[4] && m.mark > round) {
      amount += 80 + 10 * p[4];
      delay = 1000;
      if (relic === 4) spread = m;
      m.mark = 0;
      if (b === 0 && p[9]) c.charge = Math.min(3, c.charge + 1);
    }
    if (j === 0) {
      if (flanked) amount *= 1.75;
      if (id === 2)
        amount *= m.big || m.elite ? 2 : m.hp <= m.max * 0.35 ? 1.5 : 1;
      if (id === 1 && n >= 20) amount *= 1.5;
      if (id === 3) amount += p[11] * 6;
    } else if (j === 1) {
      if (id === 5 && m.elite) amount *= 2;
      if (id === 4) amount += 70;
      if (id === 1 && n >= 15) m.freeze = round + (m.big ? 0 : 2);
      if (slot >= 0) amount *= 1 + p[5] * 0.02;
    }
    if (id === 3 && relic === 1) {
      for (let hit = 0; hit < 3; hit++)
        total += damage(m, amount * 0.65, combo);
    } else {
      if (relic === 7 && id === 5) amount *= 2;
      if (relic === 5 && slot === 0 && m.mark > round) amount += 340;
      total += damage(m, amount, combo);
    }
    if (slot === 0 && n) m.mark = round + (j === 0 ? 5 : 6);
  }
  if (j === 0) {
    if (id === 2 && list[0].hp <= 0) delay = durations[slot];
    if (id === 4) c.guard = round + 4;
    if ((id === 1 && n >= 10) || id === 5) {
      c.shield = Math.ceil(list.length * stat.hp * (id === 5 ? 0.03 : 0.02));
      c.until = round + 3 + Number(id === 5 && !!player.wear[9]);
      if (id === 5) s.hp += Math.floor((stat.hp * p[11]) / 100);
    }
    if (id === 3) {
      if (relic !== 1) dash = { x: list[list.length - 1].x };
      if (relic === 0 && list.some((m) => m.hp <= 0)) delay = durations[slot];
      walking = false;
      if (list.filter((m) => m.hp <= 0).length >= 2)
        cd[0] = Math.max(0, cd[0] - 300 * p[10]);
    }
  } else if (j === 1) {
    if (spread)
      for (const t of enemies
        .filter((t) => t !== spread && t.hp > 0 && t.mark <= round)
        .sort((a, b) => distance(a, spread) - distance(b, spread))
        .slice(0, 2))
        t.mark = round + 6;
    if (id === 2 && p[9]) c.charge = Math.min(3, c.charge + 1);
    if (id === 5) {
      if (list.filter((t) => t.elite).length >= 2) delay += 3000;
      if (p[10])
        s.hp += Math.floor(
          (stat.hp *
            (p[10] +
              (player.wear[9] && def(player.wear[9]).kind === "治疗"
                ? 3
                : 0))) /
            100,
        );
      if (p[11])
        c.pulse = {
          list,
          power: p[11] * 10 * (relic === 7 ? 2 : 1),
          effect,
          left: 1000,
        };
    }
    if (id === 1 && n >= 20)
      for (const m of list.filter((m) => m.hp <= 0))
        for (const t of enemies) if (distance(m, t) <= 32) damage(t, 45);
  }
  s.hp = Math.min(
    stat.hp,
    s.hp +
      Math.floor(Math.min((total * stat.a[7]) / 100, stat.hp * 0.08)) +
      stat.a[16] +
      2,
  );
  if (slot >= 0) cd[slot] = now + durations[slot] - delay;
  settle();
  return true;
}
// The one-second AI tick requests attacks. Online frames and offline replay
// advance the same wind-up, hit and recovery phases in milliseconds.
const attackTiming = [
  { windup: 120, recovery: 150 },
  { windup: 180, recovery: 200 },
  { windup: 240, recovery: 260 },
];
function skillPending(slot) {
  return (
    (combat.attack?.slot === slot && !combat.attack.hit) ||
    combat.queue.some((entry) => entry.slot === slot)
  );
}
function shouldUseArea(list) {
  if (!list.length) return false;
  const relic = activeRelic();
  const action = actions[1];
  if (
    boss ||
    (relic === 1 && action.shape === "突进") ||
    (relic === 7 && action.shape === "双星") ||
    s.hp < stat.hp * 0.35
  )
    return true;
  // Save the cooldown for the next wave, even if the last mob takes a few ticks.
  if (enemies.length === 1 && s.raid < 0)
    return mob.elite && mob.hp > stat.atk * 3;
  const desired = action.shape === "全屏" ? 6 : action.count <= 3 ? 2 : 3;
  if (action.shape === "环身" && field === fieldMaps[3] && combat.wait < 2)
    return list.length >= Math.min(action.count, enemies.length);
  return list.length >= desired || combat.wait >= 2;
}
function requestAttack(slot, now, automatic = false) {
  if (slot >= 0) {
    if (now < cd[slot] || skillPending(slot) || !targets(actions[slot]).length)
      return false;
  } else if (jump || dash || !inBasicRange()) return false;
  combat.queue.push({ slot, automatic });
  return true;
}
function beginAttack(now) {
  while (combat.queue.length) {
    const { slot, automatic } = combat.queue.shift();
    if (automatic && !s.auto) continue;
    if (slot >= 0) {
      if (now < cd[slot]) continue;
      const list = targets(actions[slot]);
      if (!list.length || (automatic && slot === 1 && !shouldUseArea(list)))
        continue;
    } else if (jump || dash || !inBasicRange()) continue;
    combat.attack = {
      slot,
      automatic,
      elapsed: 0,
      hit: false,
      dir: stance.dir,
      ...attackTiming[slot + 1],
    };
    walking = false;
    return;
  }
}
function advanceCombat(ms, now) {
  let changed = false;
  while (ms > 0) {
    const state = combat;
    if (!state.attack) beginAttack(Math.round(now - ms));
    const attack = state.attack;
    let step = ms;
    if (attack)
      step = Math.min(
        step,
        (attack.hit ? attack.windup + attack.recovery : attack.windup) -
          attack.elapsed,
      );
    for (const shot of state.shots) {
      if (shot.hits.length)
        step = Math.min(step, shot.hits[0].at - shot.elapsed);
    }
    if (state.pulse) step = Math.min(step, state.pulse.left);
    if (field === fieldMaps[3] && !boss) {
      for (const m of enemies) {
        if (m.freeze > round) continue;
        const dx = stance.x - m.x;
        const sign = Math.sign(dx);
        const room = Math.abs(dx) - 14;
        m.x += sign * Math.min(Math.max(0, room), step * 0.022);
      }
    }
    if (!attack || dash) advanceMotion(step / 1000);
    if (attack) attack.elapsed += step;
    ms -= step;
    if (state.shots.length && advanceArrows(step)) changed = true;
    if (state !== combat) continue;
    if (state.pulse) {
      state.pulse.left -= step;
      if (state.pulse.left <= 0) {
        const { effect, list, power } = state.pulse;
        state.pulse = null;
        if (effect && !offline) {
          effect.pulseAt = performance.now() - effect.start;
          effect.duration = effect.pulseAt + 520;
        }
        for (const target of list)
          damage(target, target.elite ? power * 2 : power);
        settle();
        changed = true;
      }
    }
    if (!attack || state !== combat) continue;
    if (!attack.hit && attack.elapsed >= attack.windup) {
      attack.hit = true;
      if (attack.automatic && attack.slot === 1) {
        if (!shouldUseArea(targets(actions[1]))) {
          state.attack = null;
          continue;
        }
        state.wait = 0;
      }
      const landed = strike(
        attack.slot < 0 ? null : actions[attack.slot],
        Math.round(now - ms),
      );
      if (!landed) state.attack = null;
      changed = true;
    } else if (attack.elapsed >= attack.windup + attack.recovery) {
      state.attack = null;
    }
  }
  return changed;
}
function attackPose() {
  const a = combat.attack;
  if (!a) return 0;
  const strength = [0.72, 0.9, 1.1][a.slot + 1];
  return (
    strength *
    (a.hit
      ? (1 - (a.elapsed - a.windup) / a.recovery) ** 2
      : -a.elapsed / a.windup)
  );
}
function tick(now = Date.now()) {
  if (s.raid < 0) efficiency.seconds++;
  if (s.raid > 0 && round >= towerTime) {
    leaveTower(
      "第 " +
        s.raid +
        " 层超时 · " +
        (boss
          ? "首领生命 " + Math.ceil((100 * mob.hp) / mob.max) + "%"
          : "剩余 " + enemies.length + " 只") +
        " · 下次从 " +
        checkpoint() +
        " 层开始",
    );
    return;
  }
  round++;
  aim();
  if (s.auto && s.hp < stat.hp * 0.35) useSkill(2, now);
  const c = combat,
    p = currentBuild().points;
  if (player.job === 2 && player.branch === 1 && p[10] && round % 2 === 0) {
    const prey =
      activeRelic() === 11
        ? mob
        : enemies.find((m) => m.lane !== stance.lane) || mob;
    if (prey) {
      sendFox(prey);
      const power = (40 + p[10] * 5) * (1 + p[8] * 0.03);
      damage(prey, power * (activeRelic() === 11 ? 2 : 1));
      if (prey.lane !== stance.lane) {
        for (const t of enemies)
          if (
            t !== prey &&
            t.lane === prey.lane &&
            !t.elite &&
            distance(t, prey) <= 48
          )
            damage(t, power);
      }
      if (activeRelic() === 10)
        damage(enemies.find((t) => t !== prey) || prey, power * 0.7);
    }
  }
  if (c.until <= round) c.shield = 0;
  if (!jump && c.shield && player.job === 0 && player.branch === 1 && p[10]) {
    if (activeRelic() === 3) damage(mob, p[10] * (player.wear[9] ? 36 : 27));
    else
      for (const t of enemies.filter((m) => distance(m, stance) <= 34))
        damage(t, p[10] * 6);
  }
  settle();
  if (c !== combat) return;
  requestAttack(-1, now);
  c.speed += player.job === 1 ? 0 : p[5] * 3;
  if (c.speed >= 100) {
    c.speed -= 100;
    requestAttack(-1, now);
  }
  if (s.auto) {
    requestAttack(0, now, true);
    if (now >= cd[1] && !skillPending(1)) {
      const list = targets(actions[1]);
      if (shouldUseArea(list)) requestAttack(1, now, true);
      else if (list.length) c.wait++;
    }
  }
  if (round % 2 === 0) {
    const attackers = enemies
      .filter(
        (m) =>
          m.freeze <= round &&
          (m.big ||
            (!jump && m.lane === stance.lane && distance(m, stance) <= 26)),
      )
      .slice(0, 2);
    for (const m of attackers) {
      let hit = Math.max(
        1,
        Math.floor(
          (m.big && s.raid > 0
            ? s.world === 1
              ? 132
              : 190
            : s.raid > 0
              ? (25 + 3 * s.raid) *
                (m.elite ? 1.4 : 1) *
                (s.world === 2 ? 1.4 : 1)
              : (s.world
                  ? (s.world === 1 ? 38 : 56) * (s.zone === 3 ? 1.35 : 1)
                  : 2 + s.zone * 6) * (m.big ? 2 : 1)) *
            (1 - stat.block),
        ) - stat.a[19],
      );
      if (c.guard > round) {
        hit = Math.ceil(hit * 0.4);
        c.guard = 0;
      }
      const absorb = Math.min(c.shield, hit);
      c.shield -= absorb;
      if (absorb && !c.shield && activeRelic() === 2) {
        for (const t of enemies) if (distance(t, stance) <= 65) damage(t, 200);
      }
      s.hp -= hit - absorb;
    }
  }
  if (s.hp <= 0) {
    s.hp = stat.hp;
    if (s.raid > 0)
      return leaveTower(
        "第 " + s.raid + " 层战败 · 下次从 " + checkpoint() + " 层开始",
      );
    s.wave = 1;
    efficiency.deaths++;
    if (!boss && !s.world && s.zone !== 0) {
      s.zone = 0;
      resetEfficiency();
    }
    spawn();
    log("体力耗尽，已恢复 · " + zones[s.zone]);
  } else {
    settle();
    if (s.auto && s.hp < stat.hp * 0.35) useSkill(2, now);
  }
}

let fox = null;
function sendFox(target) {
  if (offline || !target) return;
  fox ??= { x: stance.x, h: heroHeight() + 25 };
  fox.attack = {
    start: performance.now(),
    fromX: fox.x,
    fromH: fox.h,
    x: target.x,
    h: heightOf[target.lane] + 12,
  };
}
function drawFox(time, dt) {
  if (player.job !== 2 || player.branch !== 1) {
    fox = null;
    return;
  }
  const side = stance.x < 33 ? 1 : stance.x > 207 ? -1 : -stance.dir;
  const home = stance.x + side * 21;
  const height = heroHeight() + 26 + Math.sin(time / 260) * 2;
  fox ??= { x: home, h: height };
  let dir = stance.dir;
  const a = fox.attack;
  if (a) {
    const p = clamp((time - a.start) / 340, 0, 1);
    const u = 1 - (1 - p) ** 3;
    dir = Math.sign(a.x - a.fromX) || dir;
    fox.x = a.fromX + (a.x - a.fromX) * u;
    fox.h = a.fromH + (a.h - a.fromH) * u + Math.sin(p * Math.PI) * 15;
    if (p > 0.45) {
      const y = ground - a.h;
      for (let k = -1; k <= 1; k++)
        line(a.x - 7 + k * 4, y + 4, a.x + 4 + k * 4, y - 8, 2, "#ffe77a");
    }
    if (p === 1) fox.attack = null;
  } else {
    const ease = 1 - Math.exp(-dt * 8);
    if (Math.abs(home - fox.x) > 15) dir = Math.sign(home - fox.x);
    fox.x += (home - fox.x) * ease;
    fox.h += (height - fox.h) * ease;
  }
  skyFox(fox.x, ground - 3 - fox.h, dir, time, !!a);
  if (activeRelic() === 10 && currentBuild().points[10])
    skyFox(
      clamp(fox.x - dir * 17, 8, 232),
      ground - 16 - fox.h,
      dir,
      time + 120,
      !!a,
    );
}
function drawArrows() {
  for (const shot of combat.shots) {
    if (!shot.visible) continue;
    const { from, to, flight, duration, action } = shot;
    for (let i = 0; i < shot.copies; i++) {
      const t =
        (shot.twice ? shot.elapsed % shot.cycle : shot.elapsed) -
        i * arrowSpacing;
      const returning = action.id === 3;
      if (t < 0 || t > (returning ? duration : flight)) continue;
      const back = t > flight;
      const turn = clamp((t - flight) / 100, 0, 1);
      const progress = back
        ? Math.min(1, (shot.cycle - t) / flight)
        : t / flight;
      const dx = to.x - from.x;
      const dy = heightOf[from.lane] - heightOf[to.lane];
      const arc =
        Math.min(9, Math.abs(dx) * 0.07) + (i - (shot.copies - 1) / 2) * 4;
      const bend = arc * (1 - 1.65 * turn);
      const x = from.x + dx * progress;
      const y =
        ledges[from.lane][2] -
        15 +
        dy * progress -
        4 * bend * progress * (1 - progress);
      const angle = Math.atan2(dy - 4 * bend * (1 - 2 * progress), dx);
      c.save();
      c.translate(Math.round(x), Math.round(y));
      c.rotate(angle + turn * Math.PI);
      windArrow(back, returning);
      c.restore();
    }
  }
}
let castEffects = [];
function showCast(action, list, centers) {
  const start = performance.now();
  const effect = {
    start,
    centers,
    duration: centers ? 1250 : 460,
    action,
    job: player.job,
    from: { ...stance },
    hits: list.map(({ x, lane }) => ({ x, lane })),
  };
  castEffects.push(effect);
  return effect;
}
// The two circles use the exact centres captured at cast time.
function drawTwinWard(effect, time) {
  const age = Math.max(0, time - effect.start);
  const pulseAge = age - (effect.pulseAt ?? 0);
  // The animation frame timestamp can precede a pulse recorded in that frame.
  const flash = clamp(1 - pulseAge / 370, 0, 1);
  const open = 1 - Math.pow(1 - Math.min(1, age / 210), 3);
  const radius = effect.action.range * (0.18 + 0.82 * open);
  const fade = clamp((effect.duration - age) / 330, 0, 1);
  const stars = effect.centers.map(({ x, lane }, i) => ({
    x,
    base: ledges[lane][2] - 4,
    y: ledges[lane][2] - 10 - open * 46 + 3 * Math.sin(age / 135 + i * Math.PI),
  }));
  c.save();
  c.globalAlpha = fade;
  if (stars.length > 1) {
    if (stars.length === 3)
      for (const t of stars.slice(0, 2))
        line(t.x, t.y, stars[2].x, stars[2].y, 1, "#c2ffff");
    const [a, b] = stars;
    line(a.x, a.y, b.x, b.y, 2, "#6151c0");
    line(a.x, a.y, b.x, b.y, 1, "#c2ffff");
    for (let k = 0; k < 3; k++) {
      const u = (age / 650 + k / 3) % 1;
      oval(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, 2, 2, cream);
    }
  }
  for (const [i, { x, base, y }] of stars.entries()) {
    const tint = i ? "#f1b0ff" : "#70f7ff";
    const shade = i ? "#893cd6" : "#3862ce";
    const angle = (age / 540) * (i ? -1 : 1);
    const ring = (rx, ry, color, width) => {
      c.beginPath();
      c.ellipse(x, base, rx, ry, 0, 0, 2 * Math.PI);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    };
    ring(radius, radius * 0.28, shade, 3);
    ring(radius, radius * 0.28, tint, 1);
    ring(radius * 0.81, radius * 0.21, cream, 1);
    c.globalAlpha = fade * (0.18 + flash * 0.3);
    c.fillStyle = tint;
    c.fill();
    c.globalAlpha = fade;
    for (let k = 0; k < 8; k++) {
      const a = angle + (k * Math.PI) / 4;
      const dx = Math.cos(a) * radius,
        dy = Math.sin(a) * radius * 0.28;
      const u = (age / 720 + k * 0.375) % 1;
      line(x + dx, base + dy, x + dx * 0.75, base + dy * 0.75, 1, cream);
      oval(x + dx, base + dy, 2, 2, shade);
      r(x + dx - 1, base + dy - 1, 3, 3, cream);
      c.globalAlpha = fade * (1 - u);
      line(x + dx, base + dy - u * 36, x + dx, base + dy - u * 36 - 4, 1, tint);
      c.globalAlpha = fade;
    }
    if (flash > 0) {
      c.globalAlpha = fade * flash;
      ring(radius * (1 - flash), radius * 0.3 * (1 - flash), "#ffffff", 2);
      c.globalAlpha = fade;
    }
    const glow = c.createRadialGradient(x, y, 1, x, y, 19);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.4, tint + "cc");
    glow.addColorStop(1, shade + "00");
    c.fillStyle = glow;
    c.fillRect(x - 19, y - 19, 38, 38);
    // Four-pointed core with bright facets.
    for (let k = -10; k <= 10; k++) {
      const w = Math.round(7 * (1 - Math.sqrt(Math.abs(k) / 10)));
      r(x - w - 1, y + k, 2 * w + 3, 1, shade);
      r(x - w, y + k, 2 * w + 1, 1, tint);
      if (Math.abs(k) < 7)
        r(
          x - Math.floor(w / 2),
          y + k,
          2 * Math.floor(w / 2) + 1,
          1,
          "#fffdeb",
        );
    }
  }
  c.restore();
}
function drawCast(time) {
  castEffects = castEffects.filter((f) => time - f.start < f.duration);
  for (const effect of castEffects) {
    if (effect.centers) {
      drawTwinWard(effect, time);
      continue;
    }
    const { start, action, job, from, hits } = effect;
    const p = clamp((time - start) / effect.duration, 0, 1);
    const y = ledges[from.lane][2] - 15;
    c.save();
    c.globalAlpha = 1 - p * p;
    if (action.shape === "环身" || action.shape === "星环") {
      const radius = action.range * (0.25 + 0.75 * Math.sin((p * Math.PI) / 2));
      c.strokeStyle = job === 1 ? "#bbfcff" : "#ffdd89";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(
        from.x,
        y,
        radius,
        field === fieldMaps[0] || (job === 1 && action.n >= 10) ? radius : 13,
        0,
        0,
        Math.PI * 2,
      );
      c.stroke();
    } else if (action.shape === "全屏") {
      for (const t of hits) {
        const end = ledges[t.lane][2] - 10;
        line(t.x + 7, end - 62, t.x - 4, end - 32, 2, "#9bcaff");
        line(t.x - 4, end - 32, t.x + 3, end - 32, 2, "#dfefff");
        line(t.x + 3, end - 32, t.x, end, 2, "#fffdda");
      }
    } else {
      for (const t of hits) {
        const ty = ledges[t.lane][2] - 13;
        const x0 = from.x,
          y0 = y;
        const end = Math.min(1, p * 4);
        line(
          x0,
          y0,
          x0 + (t.x - x0) * end,
          y0 + (ty - y0) * end,
          2,
          ["#ffb553", "#ac90ff", "#86f5dc"][job],
        );
      }
    }
    c.restore();
  }
}
