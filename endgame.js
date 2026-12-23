// World numbers are independent of the six map indices. Old catalog IDs never move.
const worlds = ["普通", "困难", "噩梦"];
const focuses = [
  "强化卷轴",
  "武器 · 副手",
  "项链 · 戒指",
  "帽子 · 上衣 · 裤子",
  "手套 · 鞋子",
  "披风 · 首领套装",
];
const focusParts = [[], [0, 9], [7, 8], [1, 2, 3], [4, 5], [6]];
const towerLimit = 10,
  towerTime = 30,
  mapWaves = 4,
  comboBonus = 0.5;
const gearWorld = (d) => Math.max(0, d.z - 5);
const gearLevel = (d) => (gearWorld(d) ? d.z * 10 : levels[d.z]);
const gearSource = (d) =>
  gearWorld(d)
    ? worlds[gearWorld(d)] +
      " · " +
      zones[d.set ? 5 : focusParts.findIndex((ps) => ps.includes(d.p))]
    : zones[d.z];
const worldOpen = (w, v = s) =>
  w === 0 ||
  (v.level === 60 && (w === 1 || (w === 2 && v.towers?.[1] === towerLimit)));
const checkpoint = () => s.towers[s.world] + 1;
const floorKind = (n) =>
  n === 10 ? "守门首领" : n === 5 ? "精英" : n > 5 ? "混合" : "群怪";
const towerHp = (n) =>
  Math.round((s.world === 1 ? 55500 : 82500) * (0.45 + 0.055 * n));
const craftCost = (d) => 10 + d.z * 5;
function raidDefaults(v) {
  v.raid = -1;
  v.wave ??= 1;
  v.world ??= 0;
  v.towers ??= [0, 0, 0];
  v.elites ??= Array(12).fill(0);
  v.bosses ??= Array(12).fill(0);
  v.shards ??= [0, 0];
  if (v.best || v.dust || v.slotRanks?.some(Boolean))
    v.legacyTower = {
      best: v.best || 0,
      dust: v.dust || 0,
      ranks: v.slotRanks || Array(10).fill(0),
    };
  delete v.best;
  delete v.dust;
  delete v.slotRanks;
  for (const o of [
    ...v.bag,
    ...v.characters.flatMap((r) => Object.values(r.wear)),
  ]) {
    if (o.rank) {
      o.lock = true;
      delete o.rank;
    }
  }
}
function validWorldSave(v, int, list) {
  const cap = v.level === 60 ? 10 : 0;
  const counts = (xs, n) => list(xs, n, (x) => int(x));
  return (
    int(v.world ?? 0, 0, 2) &&
    worldOpen(v.world ?? 0, v) &&
    (v.towers === undefined ||
      (list(v.towers, 3, (x) => int(x, 0, cap)) &&
        !v.towers[0] &&
        (!v.towers[2] || v.towers[1] === 10))) &&
    (v.elites === undefined || counts(v.elites, 12)) &&
    (v.bosses === undefined || counts(v.bosses, 12)) &&
    (v.shards === undefined || counts(v.shards, 2)) &&
    (v.legacyTower === undefined ||
      (int(v.legacyTower?.best, 0, 30) &&
        int(v.legacyTower.dust) &&
        counts(v.legacyTower.ranks, 10)))
  );
}
function addWorldCatalog() {
  const templates = catalog.filter((d) => d.z === 5);
  for (const w of [1, 2])
    for (const d of templates)
      catalog.push({
        ...d,
        z: 5 + w,
        id: catalog.length,
        name: (w === 1 ? "星辉" : "夜魇") + d.name.slice(2),
      });
}
function allowedAffix(d, a) {
  return d.job < 0 || a < 10 || a > 12 || a === [10, 12, 11][d.job];
}
function affixPool(d) {
  return aff
    .map((_, i) => i)
    .filter(
      (i) => allowedAffix(d, i) && (!gearWorld(d) || ![4, 8].includes(i)),
    );
}
const rollMin = (d, q) => 1 + q + gearWorld(d);
const rollMax = (d, q) => rollMin(d, q) + 2 + gearWorld(d);
function randomGear(d, q) {
  const w = gearWorld(d),
    pool = affixPool(d);
  const draw = () => pool.splice(pick(pool.length), 1)[0];
  const roll = () => rollMin(d, q) + pick(rollMax(d, q) - rollMin(d, q) + 1);
  return {
    id: d.id,
    q,
    a: draw(),
    v: roll(),
    ...(w === 2 ? { a2: draw(), v2: roll() } : {}),
    base: (d.p === 0 ? 8 : 2) * (d.z + 1) + q + pick(2) + (d.set ? 4 : 0),
    used: 0,
    plus: 0,
    bonus: 0,
  };
}
function validRolls(o, d, int) {
  if (!gearWorld(d)) return o.a2 === undefined && o.v2 === undefined;
  const valid = (a, v) =>
    affixPool(d).includes(a) && int(v, rollMin(d, o.q), rollMax(d, o.q));
  return (
    valid(o.a, o.v) &&
    (gearWorld(d) === 2
      ? o.a2 !== o.a && valid(o.a2, o.v2)
      : o.a2 === undefined && o.v2 === undefined)
  );
}
function rolledStats(o) {
  return o.a2 === undefined
    ? [[o.a, o.v]]
    : [
        [o.a, o.v],
        [o.a2, o.v2],
      ];
}
function affixText([a, v]) {
  return (
    aff[a] +
    " +" +
    v +
    ([0, 10, 11, 12, 15, 16, 19].includes(a) ? "" : "%") +
    (a === 9 ? " · 触发时追加50%伤害" : "")
  );
}
function targetDrop(d) {
  return (
    s.world > 0 &&
    (s.zone === 5 ? d.set : focusParts[s.zone].includes(d.p) && !d.set)
  );
}
function grantOre(w, n) {
  if (w) s.shards[w - 1] += n;
  else s.ore += n;
}
const material = (w) => (w ? worlds[w] + "碎片" : "碎片");
const stock = (w) => (w ? s.shards[w - 1] : s.ore);
const huntIndex = () => 6 * (s.world - 1) + s.zone;
let efficiency;
function resetEfficiency() {
  efficiency = {
    seconds: 0,
    kills: 0,
    bosses: 0,
    bossTime: 0,
    gear: 0,
    target: 0,
    scrolls: 0,
    potions: 0,
    deaths: 0,
  };
}
resetEfficiency();
function efficiencyText() {
  const e = efficiency,
    perHour = (x) =>
      e.seconds ? fmt(Math.round((x * 3600) / e.seconds)) : "—";
  return (
    "本次战斗 " +
    fmt(e.seconds) +
    " 秒 · 击败 " +
    e.kills +
    " · 首领 " +
    e.bosses +
    " · 平均 " +
    (e.bosses ? (e.bossTime / e.bosses).toFixed(1) + " 秒" : "—") +
    "<br>装备 " +
    e.gear +
    " · 卷轴 " +
    e.scrolls +
    " · 用药 " +
    e.potions +
    " · 战败 " +
    e.deaths +
    "<br>每小时约 " +
    perHour(e.kills) +
    " 只" +
    (s.world
      ? " · " + focuses[s.zone] + " " + perHour(e.target) + " / 小时"
      : "")
  );
}
function recordScroll(i) {
  s.scroll[i]++;
  efficiency.scrolls++;
  if (s.world && s.zone === 0) efficiency.target++;
}
function worldTabs(w, handler) {
  return (
    '<div class="profession">' +
    worlds
      .map((name, i) =>
        btn(
          name + (worldOpen(i) ? "" : " 🔒"),
          handler + "(" + i + ")",
          w !== i,
          !worldOpen(i) || s.raid > 0,
        ),
      )
      .join("") +
    "</div>"
  );
}
function changeWorld(w) {
  if (!worldOpen(w) || s.raid > 0 || w === s.world) return;
  travel(s.zone, w);
  panel(3);
}
function bookWorld(w) {
  if (!worldOpen(w)) return;
  bookFocus = -1;
  bookZone = w ? 5 + w : s.zone;
  panel(4);
}
const mapCode = (zone = s.zone, w = s.world) => zone + 1 + "-" + (w + 1);
function statisticsPanel() {
  return (
    row(
      "<b>" +
        mapCode() +
        " " +
        zones[s.zone] +
        " · " +
        worlds[s.world] +
        "</b><br><small>战斗时长 <span id='statSeconds'>" +
        fmt(efficiency.seconds) +
        "</span> 秒</small>",
      btn("重置统计", "resetEfficiency();panel(13)", true),
    ) +
    '<div id="liveStats">' +
    statisticsBody() +
    "</div>"
  );
}
function statisticsBody() {
  const e = efficiency;
  const hourly = (n) =>
    e.seconds ? fmt(Math.round((n * 3600) / e.seconds)) : "—";
  const metric = (name, value) =>
    "<div><small>" + name + "</small><b>" + value + "</b></div>";
  return (
    (s.raid > 0 ? "<small>爬塔已暂停，以下仅统计野外战斗。</small>" : "") +
    '<div class="metrics">' +
    metric("每小时击杀", hourly(e.kills)) +
    metric(
      (s.world ? focuses[s.zone] : "装备") + " / 小时",
      hourly(s.world ? e.target : e.gear),
    ) +
    "</div>" +
    card(
      row("击败怪物", fmt(e.kills)) +
        row("首领击败", fmt(e.bosses)) +
        row(
          "平均首领用时",
          e.bosses ? (e.bossTime / e.bosses).toFixed(1) + " 秒" : "—",
        ),
    ) +
    card(
      row("装备掉落", fmt(e.gear)) +
        row("获得卷轴", fmt(e.scrolls)) +
        row("使用药水", fmt(e.potions)) +
        row("战败", fmt(e.deaths)),
    ) +
    "<small>按战斗时间估算，掉落按自动分解前计算。换图、切换角色或离线结算后重新统计。</small>" +
    (s.legacyTower
      ? card(
          "旧塔纪念 · 通关 " +
            s.legacyTower.best +
            " 层，星砂 " +
            fmt(s.legacyTower.dust) +
            "。旧升阶加成已退役。",
        )
      : "")
  );
}
function raidPanel() {
  const w = s.world,
    n = checkpoint();
  if (s.level < 60) return "";
  const tabs = worldTabs(w, "changeWorld");
  if (!w) return tabs;
  return (
    tabs +
    card(
      row(
        "<b>" +
          worlds[w] +
          "风铃塔 · " +
          s.towers[w] +
          "/10</b><br><small>" +
          (n <= 10
            ? floorKind(n) +
              " · " +
              towerTime +
              " 秒" +
              (n === 10 ? " · 生命 " + fmt(towerHp(10)) : "")
            : "已通关") +
          "</small>",
        s.raid > 0
          ? btn("退出爬塔", "leaveTower('已退出爬塔');closePanel()", true)
          : n <= 10
            ? btn("挑战第 " + n + " 层", "startTower()")
            : w === 1
              ? btn("前往噩梦", "changeWorld(2)")
              : "",
      ),
    )
  );
}
let bookFocus = -1;
function showDrops(k) {
  bookFocus = s.world ? k : -1;
  bookZone = s.world ? 5 + s.world : k;
  panel(4);
}
function isFocused(d) {
  return bookFocus === 5
    ? d.set
    : !d.set && focusParts[bookFocus]?.includes(d.p);
}
function newRelics(before) {
  return relics
    .filter((_, id) => !before[id] && relicProgress(id).open)
    .map((r) => r[0]);
}
function advanceHunt(boss) {
  const index = huntIndex(),
    counts = boss ? s.bosses : s.elites;
  const repeat = counts[index]++ > 0;
  if (
    !offline &&
    counts[index] + counts[(index + 6) % 12] === (boss ? 8 : 30)
  ) {
    const unlocked = relics.filter(
      (r, id) =>
        r[2] === s.zone && id % 2 === Number(boss) && relicProgress(id).open,
    );
    if (unlocked.length)
      toast("获得遗物 · " + unlocked.map((r) => r[0]).join("、"));
  }
  return repeat;
}
function mapPanel() {
  return (
    raidPanel() +
    zones
      .map((z, k) =>
        card(
          row(
            "<b>" +
              mapCode(k) +
              " " +
              z +
              "</b><br><small>" +
              (s.world
                ? fieldMaps[k].style + " · " + focuses[k]
                : "Lv." +
                  levels[k] +
                  (s.won.includes(k) ? " · 首领已击败" : "")) +
              "</small>",
            btn("掉落", "showDrops(" + k + ")", true) +
              btn(
                s.zone === k ? (s.raid > 0 ? "回地图" : "当前") : "前往",
                "travel(" + k + ")",
                false,
                s.level < levels[k] || (s.zone === k && s.raid < 0),
              ),
          ),
        ),
      )
      .join("")
  );
}
// Each pair belongs to one second-job branch. Progress belongs to the account.
const relics = [
  ["疾行战旗", "裂地突进击杀任意敌人时立即刷新。", 1],
  ["断岳石", "裂地突进改为原地对单体连斩三次，每段 65% 原伤害。", 5],
  ["碎盾之心", "护盾被击破时对周围敌人造成 200% 攻击伤害。", 3],
  [
    "铁棘徽记",
    "护盾存在时集中反震当前目标，伤害为原反震的 4.5 倍，装备盾牌时为 6 倍。",
    4,
  ],
  ["引燃火种", "群攻引爆星印时向两名未标记敌人传播星印。", 0],
  [
    "聚星棱镜",
    "单体技能再次命中有星印的目标时引爆星印，追加 340% 攻击伤害。",
    2,
  ],
  ["三辰仪", "双星结界额外覆盖一处远端目标。", 2],
  ["孤星石", "双星结界合为单体轰击，初击和星核脉冲伤害翻倍。", 5],
  ["回风之羽", "折返风矢多往返一次，每段伤害为原来的 70%。", 1],
  ["猎鹰之眼", "追风连射从三箭变五箭，每箭造成原单箭伤害的 80%。", 4],
  [
    "双生铃",
    "解锁伙伴扑击后，第二只飞狐同步扑击，伤害为原来的 70%，优先攻击另一只怪。",
    0,
  ],
  ["同猎之牙", "伙伴扑击集中当前目标，伤害翻倍。", 3],
];
const matchesBranch = (r, id) =>
  r.branch >= 0 && Math.floor(id / 2) === r.job * 2 + r.branch;
function relicProgress(id, v = s) {
  const zone = relics[id][2],
    advanced = id % 2;
  const kills = advanced ? v.bosses : v.elites;
  const count = (kills?.[zone] || 0) + (kills?.[zone + 6] || 0),
    need = advanced ? 8 : 30;
  const tower = !advanced || v.towers?.[1] >= 5;
  return {
    open: v.level === 60 && tower && count >= need,
    text:
      "困难及以上 · " +
      zones[zone] +
      (advanced ? " 首领" : " 精英") +
      " " +
      Math.min(count, need) +
      "/" +
      need +
      (advanced ? " · 困难塔 5 层" + (tower ? " ✓" : " 未过") : ""),
  };
}
function activeRelic(r = player) {
  return r.relic !== undefined && matchesBranch(r, r.relic) ? r.relic : -1;
}
function equipRelic(id) {
  if (id === -1) delete viewed.relic;
  else if (relics[id] && matchesBranch(viewed, id) && relicProgress(id).open)
    viewed.relic = id;
  else return;
  if (viewed === player) {
    refreshSkills();
    aim();
    resetEfficiency();
  }
  panel(12);
}
function relicPanel() {
  const chosen = activeRelic(viewed);
  const order = relics
    .map((_, i) => i)
    .sort(
      (a, b) =>
        Number(matchesBranch(viewed, b)) - Number(matchesBranch(viewed, a)),
    );
  return (
    card(
      "<b>" +
        roleName(viewed) +
        " · " +
        (chosen < 0 ? "未佩戴遗物" : relics[chosen][0]) +
        "</b><br>已收集 " +
        order.filter((i) => relicProgress(i).open).length +
        "/12 · 每角色一件<br><small>账号共享，离线累计。佩戴后需学会并启用对应技能或被动。重选分支自动卸下。</small>",
    ) +
    order
      .map((id) => {
        const [name, desc] = relics[id],
          p = relicProgress(id),
          match = matchesBranch(viewed, id);
        return card(
          row(
            "<b>" +
              (p.open ? "✓ " : "◇ ") +
              name +
              "</b> · " +
              branches[Math.floor(id / 4)][Math.floor(id / 2) % 2],
            match
              ? btn(
                  chosen === id ? "卸下" : "佩戴",
                  "equipRelic(" + (chosen === id ? -1 : id) + ")",
                  chosen === id,
                  !p.open,
                )
              : "",
          ) +
            desc +
            "<br><small>" +
            p.text +
            "</small>",
        );
      })
      .join("")
  );
}
