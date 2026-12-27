const jobs = ["战士", "法师", "弓手"],
  branches = [
    ["狂刃战士", "盾卫骑士"],
    ["元素术士", "星灵术士"],
    ["逐风射手", "驯兽猎人"],
  ],
  zones = [
    "风铃草坡",
    "落霞林地",
    "紫晶山谷",
    "翠叶丘陵",
    "霜蓝高地",
    "绯红秘境",
  ],
  levels = [1, 10, 20, 30, 40, 50],
  parts = [
    "武器",
    "帽子",
    "上衣",
    "裤子",
    "手套",
    "鞋子",
    "披风",
    "项链",
    "戒指",
    "副手",
  ],
  quality = ["粗糙", "普通", "优良", "精良", "极品"],
  colors = ["#b2b3bc", "#fff5dc", "#88ed95", "#7acaff", "#d999ff"],
  aff = [
    "攻击",
    "生命",
    "暴击",
    "金币",
    "经验",
    "寻宝",
    "首领伤害",
    "吸血",
    "离线经验",
    "连击",
    "力量",
    "敏捷",
    "智力",
    "幸运",
    "暴伤",
    "穿透",
    "回复",
    "精英伤害",
    "节约",
    "反击",
  ],
  key = "bells-v1";
const data = JSON.parse(localStorage.getItem(key) || "null");
let s = data || {
  level: 1,
  exp: 0,
  gold: 320,
  job: 0,
  branch: -1,
  zone: 0,
  hp: 120,
  bag: [],
  wear: {},
  seen: [],
  scroll: [5, 5, 1, 3, 3, 0, 2, 1, 0],
  ore: 0,
  kills: 0,
  won: [],
  auto: true,
  filter: 0,
  hat: true,
  time: Date.now(),
};

s.keepCount ??= 3;
// Merge retired 40% rolls into 70% rolls within the same equipment category.
if (s.scroll.length === 12) {
  s.scroll = [0, 4, 8].flatMap((i) => [
    s.scroll[i],
    s.scroll[i + 1] + s.scroll[i + 2],
    s.scroll[i + 3],
  ]);
}
const rates = [100, 70, 15],
  gains = [1, 2, 6];
const pick = (n) => Math.floor(Math.random() * n),
  clamp = (v, a, b) => Math.min(b, Math.max(v, a)),
  fmt = (n) => n.toLocaleString("en-US");
const catalog = [];
const prefixes = ["旅风", "红枫", "月影", "青藤", "寒星", "赤霞"];
const materials = ["板甲", "布甲", "皮甲"];
const slotOrder = [0, 9, 1, 2, 3, 4, 5, 6, 7, 8];
function add(z, p, name, job = -1, set = false, kind = "") {
  catalog.push({
    z,
    p,
    name: prefixes[z] + name,
    job,
    set,
    kind,
    id: catalog.length,
  });
}
function armor(z, p, job, set = false) {
  add(
    z,
    p,
    (set ? "领主" : "") +
      materials[job] +
      ["", "盔", "衣", "裤", "手套", "靴"][p],
    job,
    set,
    materials[job],
  );
}
// Preserve the original 99 IDs. Former shared armor IDs represent plate.
for (let z = 0; z < 6; z++) {
  for (let j = 0; j < 3; j++) {
    add(z, 0, ["重剑", "法杖", "长弓"][j], j, false, j === 1 ? "单手" : "双手");
    armor(z, 2, j);
  }
  for (const p of [1, 3, 4, 5]) armor(z, p, 0);
  add(z, 6, "斗篷", -1, true);
  add(z, 7, "吊坠");
  add(z, 8, "指环");
  add(z, 9, "坚盾", 0, false, "盾牌");
  if (z % 2) {
    armor(z, 1, 0, true);
    armor(z, 4, 0, true);
    add(z, 6, "领主披风", -1, true);
  }
  add(
    z,
    8,
    ["晨露之环", "落日余晖", "魔晶星芒", "林间之歌", "雪之心", "烈焰印记"][z],
    -1,
    true,
  );
}
for (let z = 0; z < 6; z++) {
  add(z, 0, "短剑", 0, false, "单手");
  add(z, 9, "奥术宝珠", 1, false, "输出");
  add(z, 9, "祈愈圣典", 1, false, "治疗");
  for (const job of [1, 2]) {
    for (const p of [1, 3, 4, 5]) armor(z, p, job);
    if (z % 2) for (const p of [1, 4]) armor(z, p, job, true);
  }
}
addWorldCatalog();
function migrateGear() {
  if (s.gearVersion === 2) return;
  function convert(id) {
    const d = catalog[id];
    if (id >= 99 || ![1, 3, 4, 5, 9].includes(d.p)) return id;
    const job = d.p === 9 && s.job === 2 ? 0 : s.job;
    return catalog.find(
      (x) => x.z === d.z && x.p === d.p && d.set === x.set && x.job === job,
    ).id;
  }
  for (const o of [...s.bag, ...Object.values(s.wear)]) o.id = convert(o.id);
  s.seen = [...new Set(s.seen.map(convert))];
  // Keep legacy offhands even when the backpack was full.
  if (s.wear[9] && s.job !== 1) {
    s.bag.unshift(s.wear[9]);
    delete s.wear[9];
  }
  s.gearVersion = 2;
}
function migrateCharacters(v) {
  delete v.skills;
  delete v.sp;
  v.characters = jobs.map((_, job) => {
    const branch = job === v.job ? v.branch : (v.jobBranches?.[job] ?? -1);
    return {
      id: job + 1,
      job,
      branch,
      wear: job === v.job ? v.wear : (v.jobGear?.[job] ?? {}),
      build: v.trees?.[job][branch + 1] ?? emptyBuild(),
    };
  });
  v.activeId = v.job + 1;
  v.nextId = jobs.length + 1;
  for (const k of ["job", "branch", "wear", "jobGear", "jobBranches", "trees"])
    delete v[k];
}
if (!s.characters) {
  migrateGear();
  migrateCharacters(s);
}
migrateBuilds(s);
const activeCharacter = (state) =>
  state.characters.find((r) => r.id === state.activeId);
let player = activeCharacter(s),
  viewed = player;
function roleName(r) {
  return r.branch < 0 ? jobs[r.job] : branches[r.job][r.branch];
}

function gearType(d) {
  const effect = {
    盾牌: "盾牌 · 减伤 25%",
    输出: "输出 · 增加攻击",
    治疗: "治疗 · 每击回血",
    双手: "双手 · 占用副手",
    单手: "单手",
  }[d.kind];
  return [jobs[d.job] || "通用", effect || d.kind].filter(Boolean).join(" · ");
}
const def = (o) => catalog[o.id];
raidDefaults(s);
function valueOfGear(o) {
  const d = def(o),
    base = o.base + o.bonus;
  if (d.p === 0 && d.job === 0 && d.kind === "单手")
    return ["攻击", Math.ceil(base * 0.72)];
  if (d.kind === "治疗") return ["每击回血", base];
  if (d.kind === "输出" || [0, 4, 7, 8].includes(d.p)) return ["攻击", base];
  return ["生命", base * 6];
}
const nameOf = (o) =>
  '<span style="color:' +
  colors[o.q] +
  '">' +
  "Lv." +
  gearLevel(def(o)) +
  " " +
  def(o).name +
  (o.plus ? " +" + o.plus : "") +
  "</span>";
const make = randomGear;
function statsFor(wear, role = player) {
  const { job, branch } = role;
  let a = Array(20).fill(0),
    atk = 8 + s.level * 3,
    hp = 100 + 20 * s.level,
    sets = {};
  for (let o of Object.values(wear)) {
    const d = def(o),
      [type, v] = valueOfGear(o);
    if (type === "攻击") atk += v;
    else if (type === "生命") hp += v;
    else a[16] += v;
    a[o.a] += o.v;
    if (o.a2 !== undefined) a[o.a2] += o.v2;
    if (d.set) {
      sets[d.z] = (sets[d.z] || 0) + 1;
      if (d.p === 8) a[5] += 10;
    }
  }
  for (let count of Object.values(sets)) {
    if (count >= 2) atk += 10;
    if (count >= 3) a[2] += 10;
  }
  const p = currentBuild(role).points;
  let block = wear[9] && def(wear[9]).kind === "盾牌" ? 0.25 : 0;
  atk += a[0] + a[[10, 12, 11][job]] * 2 + p[2] * 2;
  hp += a[1] * 10;
  if (s.level >= 10) {
    if (job === 0) hp += 50 + 15 * p[3];
    if (job === 1) {
      atk += 12;
      block += p[3] * 0.01;
    }
    if (job === 2) a[2] += 15 + p[3] * 2;
  }
  if (branch >= 0) {
    if (job === 0 && branch === 0) {
      if (wear[0] && def(wear[0]).kind === "双手") atk += p[8] * 2;
      a[2] += p[9];
    }
    if (job === 0 && branch === 1) {
      if (wear[9]) block += p[8] * 0.01;
      hp += p[9] * 12;
    }
    if (job === 1) {
      atk += p[8] * 2;
      if (branch === 1) hp += p[9] * 10;
    }
    if (job === 2 && branch === 0) {
      atk += p[8] * 2;
      a[14] += p[9] * 2;
    }
    if (job === 2 && branch === 1) a[2] += p[9];
  }
  return {
    job,
    a,
    atk,
    hp,
    block,
  };
}
function recalc() {
  const result = statsFor(player.wear);
  s.hp = Math.min(result.hp, s.hp);
  return result;
}
let stat = recalc(),
  mob,
  boss = false,
  logs = [],
  offline = false,
  fx = [],
  page = -1,
  selected = null,
  drops = 0,
  sold = 0;
const need = () => 40 + s.level * s.level * 3 + s.level * 18;
function log(t) {
  if (!offline) {
    logs.push(t);
    $("feed").innerHTML = logs
      .slice(-2)
      .map((x) => "<div>" + x + "</div>")
      .join("");
    logs = logs.slice(-2);
  }
}
function save() {
  s.time = Date.now();
  localStorage.setItem(key, JSON.stringify(s));
}
function exportSave() {
  const time = Date.now();
  const file = new Blob(
    [JSON.stringify({ format: "windbell-v4", state: { ...s, time } })],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.download =
    "windbell-Lv" +
    s.level +
    "-" +
    new Date(time).toISOString().replace(/[:.]/g, "-") +
    ".json";
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function readSave(text) {
  const { format, state: v } = JSON.parse(text);
  const int = (n, min = 0, max = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(n) && n >= min && n <= max;
  const record = (x) =>
    x !== null && typeof x === "object" && !Array.isArray(x);
  const list = (x, n, check) =>
    Array.isArray(x) &&
    (n === null || x.length === n) &&
    x.every((item) => check(item));
  function gear(o) {
    return (
      record(o) &&
      int(o.id, 0, catalog.length - 1) &&
      int(o.q, 0, 4) &&
      int(o.a, 0, aff.length - 1) &&
      int(o.v, 1, 1000) &&
      validRolls(o, def(o), int) &&
      worldOpen(gearWorld(def(o)), v) &&
      (o.rank === undefined ||
        (v.slotRanks === undefined && int(o.rank, 1, v.best ?? 0))) &&
      (o.repeatDrop === undefined || typeof o.repeatDrop === "boolean") &&
      int(o.base, 1, 10000) &&
      int(o.used, 0, limit(def(o).p)) &&
      int(o.plus, 0, o.used) &&
      int(o.bonus, 0, o.plus * 6) &&
      (o.lock === undefined || typeof o.lock === "boolean")
    );
  }
  function outfit(w, j) {
    return (
      record(w) &&
      Object.entries(w).every(
        ([p, o]) =>
          gear(o) &&
          String(def(o).p) === p &&
          (def(o).job < 0 || def(o).job === j) &&
          (gearWorld(def(o)) ? v.level === 60 : levels[def(o).z] <= v.level),
      ) &&
      (!w[9] || j === 1 || (j === 0 && w[0] && def(w[0]).kind === "单手"))
    );
  }
  function validCharacters() {
    if (format === "windbell-v3" || format === "windbell-v4") {
      return (
        int(v.nextId, 2, Number.MAX_SAFE_INTEGER - 1) &&
        list(
          v.characters,
          null,
          (r) =>
            record(r) &&
            int(r.id, 1, v.nextId - 1) &&
            int(r.job, 0, 2) &&
            int(r.branch, -1, v.level >= 30 ? 1 : -1) &&
            (r.relic === undefined ||
              (int(r.relic, 0, 11) &&
                matchesBranch(r, r.relic) &&
                relicProgress(r.relic, v).open)) &&
            outfit(r.wear, r.job) &&
            (format === "windbell-v3"
              ? validPlans(r.trees, v.level)
              : r.trees === undefined && legal(r.build, v.level, r.branch)),
        ) &&
        new Set(v.characters.map((r) => r.id)).size === v.characters.length &&
        activeCharacter(v)
      );
    }
    return (
      int(v.job, 0, 2) &&
      list(v.jobBranches, 3, (x) => int(x, -1, v.level >= 30 ? 1 : -1)) &&
      v.branch === v.jobBranches[v.job] &&
      outfit(v.wear, v.job) &&
      list(v.jobGear, 3, record) &&
      v.jobGear.every(outfit) &&
      !Object.keys(v.jobGear[v.job]).length &&
      (format === "windbell-v1"
        ? list(v.skills, 8, (x) => int(x, 0, 10)) &&
          int(v.sp) &&
          v.trees === undefined
        : format === "windbell-v2" &&
          list(v.trees, 3, (row) => validPlans(row, v.level)))
    );
  }
  if (
    !record(v) ||
    v.gearVersion !== 2 ||
    !int(v.time, 1, 8640000000000000) ||
    !int(v.level, 1, 60) ||
    !validWorldSave(v, int, list) ||
    !int(v.best ?? 0, 0, v.level === 60 ? 30 : 0) ||
    !int(v.dust ?? 0) ||
    !int(v.wave ?? 1, 1, mapWaves + 1) ||
    (v.slotRanks !== undefined &&
      !list(v.slotRanks, parts.length, (n) => int(n, 0, v.best ?? 0))) ||
    !int(v.zone, 0, zones.length - 1) ||
    ![v.exp, v.gold, v.hp, v.ore, v.kills].every((x) => int(x)) ||
    !int(v.filter, 0, 3) ||
    !int(v.keepCount, 1, 10) ||
    typeof v.auto !== "boolean" ||
    typeof v.hat !== "boolean" ||
    !list(v.scroll, 9, int) ||
    !list(v.cooldowns, 3, int) ||
    !list(v.won, null, (x) => int(x, 0, zones.length - 1)) ||
    !list(v.seen, null, (x) => int(x, 0, catalog.length - 1)) ||
    !list(v.bag, null, gear) ||
    !validCharacters()
  )
    throw new Error("invalid save");
  if (format === "windbell-v3") migrateBuilds(v);
  else if (format !== "windbell-v4") migrateCharacters(v);
  raidDefaults(v);
  return v;
}
function ask(title, message, accept) {
  const dialog = $("decision");
  $("decisionTitle").textContent = title;
  $("decisionText").textContent = message;
  $("acceptDecision").textContent = accept;
  dialog.returnValue = "";
  return new Promise((resolve) => {
    dialog.onclose = () => resolve(dialog.returnValue === "ok");
    dialog.showModal();
  });
}
async function importSave(input) {
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  let next;
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error();
    next = readSave(await file.text());
  } catch {
    return toast("存档无效或版本不兼容，未覆盖进度");
  }
  const restored = activeCharacter(next);
  if (
    !(await ask(
      "导入存档",
      "导入 " +
        roleName(restored) +
        " · " +
        next.characters.length +
        " 个角色" +
        " Lv." +
        next.level +
        " · 背包 " +
        next.bag.length +
        " 件\n保存于 " +
        new Date(next.time).toLocaleString() +
        "\n\n将覆盖本机当前进度，建议先导出备份。",
      "确认导入",
    ))
  )
    return;
  next.time = Date.now();
  next.cooldowns = next.cooldowns.map((t, i) =>
    Math.min(
      t,
      next.time +
        (i === 2
          ? 5000
          : activeSpec(restored.job, restored.branch, i, currentBuild(restored))
              .cd * 1000),
    ),
  );
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    return toast("本机存储空间不足，未覆盖进度");
  }
  // The pagehide autosave must also see the restored state.
  s = next;
  location.reload();
}

function rollsLeft(o) {
  return limit(def(o).p) - o.used;
}
function spentWithFailures(o) {
  return !rollsLeft(o) && o.plus < o.used;
}
function protectedGear(item) {
  return (
    item.lock ||
    (item.used > 0 && !spentWithFailures(item)) ||
    (def(item).set && !item.repeatDrop)
  );
}
// Score a single piece against an empty loadout. Shared gear uses its best eligible job.
function itemScore(item) {
  const d = def(item);
  const score = (role) =>
    rating(statsFor({ [d.p]: item }, role)) - rating(statsFor({}, role));
  const roles = s.characters.filter((r) => d.job < 0 || r.job === d.job);
  return roles.length
    ? Math.max(...roles.map(score))
    : score({ job: d.job, branch: -1, build: emptyBuild() });
}
function storeGear(item) {
  s.bag.push(item);
  return trimCopies(item);
}
function trimCopies(item) {
  const copies = s.bag.filter(
    (o) =>
      o.id === item.id &&
      !protectedGear(o) &&
      !(o === selected && [6, 7].includes(page) && o !== item),
  );
  const minimum = def(item).job < 0 ? 3 : 1;
  if (copies.length <= minimum) return true;
  const ranked = copies
    .map((o) => ({ o, score: itemScore(o) }))
    .sort((a, b) => b.score - a.score || a.o.used - b.o.used || b.o.q - a.o.q);
  // A high base stat must not displace the best roll of a utility affix.
  // Stable sorting retains the actual score order for equal affix rolls.
  const bases = ranked.filter(({ o }) => !o.used);
  const keep = new Set(bases.slice(0, s.keepCount).map(({ o }) => o));
  const fresh = aff.map(() => 0);
  const rolls = bases.flatMap(({ o }) =>
    rolledStats(o).map(([a, v]) => ({ o, a, v })),
  );
  for (const { o, a } of rolls.sort((x, y) => y.v - x.v))
    if (++fresh[a] <= minimum) keep.add(o);
  // Only retained alternatives count against a finished piece with misses.
  const usable = aff.map(() => 0);
  const excess = new Set();
  for (const { o } of ranked) {
    const stats = rolledStats(o);
    if (
      keep.has(o) ||
      (spentWithFailures(o) && stats.some(([a]) => usable[a] < minimum))
    ) {
      for (const [a] of stats) usable[a]++;
    } else excess.add(o);
  }
  if (excess.size) {
    for (const o of excess) sell(o);
    s.bag = s.bag.filter((o) => !excess.has(o));
  }
  return !excess.has(item);
}
function collect(o) {
  if (!s.seen.includes(o.id)) s.seen.push(o.id);
  drops++;
  if (o.q < s.filter && !def(o).set && !protectedGear(o)) {
    sell(o);
    return;
  }
  if (storeGear(o) && !offline) log("获得　" + nameOf(o));
}
function sell(o) {
  s.gold += (def(o).z + 1) * (o.q + 1) * 8;
  grantOre(gearWorld(def(o)), 1);
  sold++;
}
function drop(rare = false, repeatDrop = false) {
  let pool = catalog.filter(
    (d) =>
      d.z === (s.world ? s.world + 5 : s.zone) &&
      (rare ? d.set : !d.set) &&
      (d.job < 0 || d.job === player.job),
  );

  if (s.world && !rare && focusParts[s.zone].length && pick(100) < 65) {
    const focus = pool.filter(targetDrop);
    if (focus.length) pool = focus;
  }
  let n = pick(100);
  const loot = make(
    pool[pick(pool.length)],
    rare ? 3 + pick(2) : n < 15 ? 0 : n < 70 ? 1 : n < 92 ? 2 : n < 99 ? 3 : 4,
  );
  if (s.raid < 0) {
    efficiency.gear++;
    if (targetDrop(def(loot))) efficiency.target++;
  }
  if (repeatDrop) loot.repeatDrop = true;
  collect(loot);
}
function reward(victim) {
  if (s.raid > 0) return;
  const boss = victim.big,
    m = boss ? 10 : victim.elite ? 3 : 1,
    z = s.zone,
    a = stat.a;
  let xp =
      s.level >= levels[z] + 16
        ? 0
        : Math.ceil(
            ((12 + z * 38) *
              Math.min(1, (levels[z] + 16 - s.level) / 7) *
              m *
              (100 + a[4] + (offline ? a[8] : 0))) /
              100,
          ),
    cash = Math.ceil(((7 + pick(6) + z * 5) * m * (100 + a[3] + a[13])) / 100);
  s.gold += cash;
  s.kills++;
  efficiency.kills++;
  if (victim.elite && s.world) advanceHunt(false);
  if (s.level < 60) s.exp += xp;
  else xp = 0;
  if (!offline)
    log(
      "击败 " +
        (boss ? "花冠领主" : victim.elite ? "精英芽团" : "芽团") +
        "　<b>金币 +" +
        cash +
        "</b>　经验 +" +
        xp,
    );
  while (s.exp >= need() && s.level < 60) {
    s.exp -= need();
    s.level++;
    if (s.level === 60) {
      s.exp = 0;
      if (!offline) toast("困难世界已开放 · 点击地图切换");
    }
    stat = recalc();
    s.hp = stat.hp;
    if (!offline)
      log(
        "<b>升级！ Lv." + s.level + (s.level >= 10 ? "　SP +3" : "") + "</b>",
      );
  }
  if (boss) {
    const repeat = s.world ? advanceHunt(true) : s.won.includes(z);
    if (!s.world && !repeat) s.won.push(z);
    raidKills++;
    efficiency.bosses++;
    efficiency.bossTime += round;
    drop(true, repeat);
    if (s.world && z === 5) drop(true, true);
    grantOre(s.world, 5);
  } else if (s.kills === 1 || pick(100) < 15 + a[5]) drop();
  if (boss || pick(100) < (s.world && z === 0 ? 24 : 9)) {
    let i = pick(s.scroll.length);
    recordScroll(i);
    log("获得　" + scrollName(i) + " ×1");
  }
}
function travel(i, w = s.world) {
  if (!worldOpen(w)) return;
  if (i < 0 || i >= 6) return panel(3);
  if (s.level < levels[i]) return toast("需要 Lv." + levels[i]);
  if (s.zone === i && w === s.world && s.raid > 0) {
    leaveTower("已退出爬塔");
    closePanel();
    return;
  }
  s.raid = -1;
  s.world = w;
  bookFocus = -1;
  bookZone = w ? 5 + w : i;
  resetEfficiency();
  s.zone = i;
  s.wave = 1;
  damageStacks.length = 0;
  spawn();
  closePanel();
  log("抵达　" + zones[i]);
  hud();
  save();
}
let raidKills = 0;
function startTower() {
  if (!s.world || s.level < 60 || s.raid > 0 || checkpoint() > towerLimit)
    return;
  s.raid = checkpoint();
  enterFloor();
  closePanel();
}
function enterFloor() {
  damageStacks.length = 0;
  spawn(s.raid === towerLimit);
  log("风铃塔 " + s.raid + " 层 · " + floorKind(s.raid));
}
function finishFloor() {
  const n = s.raid;
  if (!s.world || n !== checkpoint()) return;
  const before = relics.map((_, id) => relicProgress(id).open);
  s.towers[s.world] = n;
  if (n === towerLimit) {
    drop(true);
    return leaveTower(
      s.world === 1
        ? "击败守门人 · 噩梦已解锁，获得首领装备"
        : "噩梦通关 · 获得首领装备",
    );
  }
  const i = pick(9);
  s.scroll[i] += 3;
  grantOre(s.world, 10);
  let reward = "首通 " + n + " 层 · " + scrollName(i) + " ×3 · 碎片 +10";
  if (n >= 6) {
    const choices = catalog.filter(
      (d) =>
        gearWorld(d) === s.world &&
        !d.set &&
        d.job === player.job &&
        d.p === [0, 4, 2, 5][n - 6],
    );
    const loot = make(choices[pick(choices.length)], 4);
    loot.lock = true;
    collect(loot);
    reward += " · 极品" + parts[def(loot).p];
  }
  const unlocked = newRelics(before);
  if (unlocked.length) reward += " · 遗物 " + unlocked.join("、");
  toast(reward);
  s.raid++;
  enterFloor();
  save();
}
function leaveTower(reason) {
  s.raid = -1;
  damageStacks.length = 0;
  spawn(s.wave > mapWaves);
  log(reason);
  toast(reason);
  hud();
  save();
}
const icons = Object.fromEntries(
  [
    "role",
    "bag",
    "sword",
    "armor",
    "mage",
    "archer",
    "book",
    "gear",
    "slash",
    "pot",
    "auto",
    "fire",
    "coin",
  ].map((i) => [i, icon(i)]),
);
$("settings").innerHTML = icons.gear;
const titles = [
  "角色",
  "背包",
  "技能",
  "地图",
  "图鉴",
  "设置",
  "装备详情",
  "强化",
  "离线收获",
  "换装",
  "装备",
  "新增角色",
  "职业遗物",
  "挂机统计",
];
$("nav").innerHTML = [
  ["role", 0],
  ["armor", 10],
  ["sword", 2],
  ["bag", 1],
  ["book", 4],
]
  .map(
    ([k, i]) =>
      '<button onclick="panel(' +
      i +
      ')">' +
      icons[k] +
      titles[i] +
      "</button>",
  )
  .join("");
const durations = [
  activeSpec(player.job, player.branch, 0).cd * 1000,
  activeSpec(player.job, player.branch, 1).cd * 1000,
  5000,
];
const cd = (s.cooldowns ??= [0, 0, 0]);
function useSkill(i, now) {
  if (now < cd[i]) return false;
  if (i === 2) {
    const cost = Math.max(0, 15 - stat.a[18]);
    if (s.hp === stat.hp || s.gold < cost) return false;
    s.gold -= cost;
    if (s.raid < 0) efficiency.potions++;
    s.hp = Math.min(stat.hp, s.hp + Math.ceil(stat.hp * 0.5));
  } else return requestAttack(i, now);
  cd[i] = now + durations[i];
  return true;
}
function cast(i) {
  const now = Date.now();
  if (now < cd[i]) return;
  if (!useSkill(i, now))
    return toast(i === 2 ? "生命已满或金币不足" : "范围内没有目标");
  hud();
  save();
}
function toggleAuto() {
  s.auto = !s.auto;
  log(
    s.auto
      ? "全自动 · 自动释放技能和低血量治疗"
      : "半自动 · 自动普攻，手动释放技能和喝药",
  );
  hud();
  save();
}
// Keep these nodes mounted so HUD refreshes never restart the border sweep.
const belt = $("belt");
belt.innerHTML =
  ["slash", "fire", "pot"]
    .map(
      (k, i) =>
        '<button aria-label="' +
        ["强击", "爆发", "治疗"][i] +
        '" class="slot skill" onclick="cast(' +
        i +
        ')">' +
        icons[k] +
        "<em></em><b hidden></b><span></span></button>",
    )
    .join("") +
  '<button class="auto" onclick="toggleAuto()">' +
  icons.auto +
  '<span></span></button><button class="action statsButton" onclick="panel(13)"><span aria-hidden="true"></span>统计</button>';
const skillButtons = Array.from(belt.querySelectorAll(".skill"));
function paintCooldowns(now) {
  skillButtons.forEach((button, i) => {
    const remaining = clamp(cd[i] - now, 0, durations[i]);
    const pending = i < 2 && skillPending(i);
    if (!remaining && !button.disabled && !pending) return;
    const cooling = remaining > 0 || pending;
    if (button.disabled !== cooling) button.disabled = cooling;
    const label = pending
      ? "…"
      : remaining
        ? String(Math.ceil(remaining / 1000))
        : "";
    const counter = button.lastElementChild;
    if (counter.textContent !== label) counter.textContent = label;
    button.style.setProperty(
      "--elapsed",
      (360 * (1 - remaining / durations[i])).toFixed(1) + "deg",
    );
  });
}
function hud() {
  let char =
    s.level < 10
      ? "初心者"
      : player.branch < 0
        ? jobs[player.job]
        : branches[player.job][player.branch];
  $("stats").innerHTML =
    '<div class="row"><b>Lv.' +
    s.level +
    "</b>" +
    char +
    "</div>" +
    meter(s.hp, stat.hp, "#f15b61") +
    meter(s.level === 60 ? need() : s.exp, need(), "#3ebef6");
  $("money").innerHTML =
    icons.coin +
    " " +
    (s.gold > 99999 ? (s.gold / 10000).toFixed(1) + "万" : fmt(s.gold));
  $("place").innerHTML =
    s.raid > 0
      ? "风铃塔 " + s.raid + " 层 · " + Math.max(0, towerTime - round) + "s ›"
      : "<b>" +
        mapCode() +
        "</b> " +
        zones[s.zone] +
        (s.level === 60
          ? " · " + worlds[s.world] + " ›"
          : s.level >= levels[s.zone] + 16
            ? " · 换图"
            : " ›");
  $("xp").firstChild.style.width =
    (s.level === 60 ? 100 : (s.exp / need()) * 100) + "%";
  $("nav").children[3].className = s.bag.length ? "dot" : "";
  $("nav").children[2].className = remaining(currentBuild(), s.level).some(
    (n) => n > 0,
  )
    ? "dot"
    : "";
  skillButtons.forEach((el, i) => {
    const name = actions[i]?.name || "治疗";
    el.querySelector("em").textContent = name;
    el.setAttribute("aria-label", name);
    if (i === 1) {
      const chip = el.querySelector("b");
      chip.hidden = false;
      chip.textContent = "×" + targets(actions[1]).length;
    }
  });
  belt.classList.toggle("automatic", s.auto);
  belt.querySelector(".auto span").textContent = s.auto ? "全自动" : "半自动";
  paintCooldowns(Date.now());
  c = $("portrait").getContext("2d");
  c.clearRect(0, 0, 30, 30);
  c.save();
  c.scale(1.4, 1.4);
  hero(
    10,
    24,
    player.job,
    0,
    hat(),
    player.wear[9] && def(player.wear[9]).kind,
  );
  c.restore();
  c = ctx;
}
function meter(v, m, col) {
  return (
    '<div class="meter"><i style="width:' +
    (v / m) * 100 +
    "%;background-color:" +
    col +
    '"></i><span>' +
    v +
    " / " +
    m +
    "</span></div>"
  );
}
function hat() {
  return s.hat && player.wear[1] ? colors[player.wear[1].q] : null;
}
function toast(t) {
  $("toast").innerHTML = "<span>" + t + "</span>";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("toast").innerHTML = ""), 2000);
}
const btn = (txt, fn, blue = false, disabled = false) =>
    '<button class="action ' +
    (blue ? "blue" : "") +
    '" onclick="' +
    fn +
    '" ' +
    (disabled ? "disabled" : "") +
    ">" +
    txt +
    "</button>",
  card = (t) => '<div class="card">' + t + "</div>",
  row = (a, b) =>
    '<div class="row"><div class="grow">' + a + "</div>" + b + "</div>";
const scrollName = (i) =>
  ["武器", "防具", "饰品"][Math.floor(i / 3)] +
  ["基础", "标准", "奇迹"][i % 3] +
  "卷轴";
const limit = (p) => [7, 5, 7, 7, 5, 5, 5, 3, 3, 5][p],
  group = (p) => (p === 0 ? 0 : p === 7 || p === 8 ? 6 : 3);
const desc = (o) =>
  nameOf(o) +
  "<br><small>" +
  gearType(def(o)) +
  " · " +
  parts[def(o).p] +
  " · " +
  valueOfGear(o).join(" +") +
  "<br>" +
  rolledStats(o).map(affixText).join(" · ") +
  (o.lock ? "　已锁定" : "") +
  "</small>";
let displayedBag = [],
  bookJob = player.job;
function loadout() {
  return viewed.wear;
}
// Loot may replace a bag entry while a menu is open. Resolve the actual displayed item.
let pickerScroll = null,
  forgeFromPicker = false;
function bagAction(index, wearNow, forgeNow = false) {
  const item = displayedBag[index];
  if (!s.bag.includes(item)) {
    panel(page);
    return toast("这件装备已被自动处理，列表已更新");
  }
  selected = item;
  if (wearNow) equip();
  else panel(forgeNow && rollsLeft(item) ? 7 : 6);
}
let rosterScroll = null;
async function leaveSheet(back = false) {
  if (page === 2 && draftChanged() && !(await discardDraft())) return;
  if (back) panel(0);
  else closePanel();
}
function closePanel() {
  rosterScroll = null;
  stopRepeat();
  finishInspection();
  pickerScroll = null;
  viewed = player;
  bookJob = player.job;
  bookFocus = -1;
  selected = null;
  displayedBag = [];
  page = -1;
  $("shade").hidden = true;
  save();
  hud();
}
$("shade").onclick = (e) => {
  if (e.target === $("shade")) leaveSheet();
};
function manage(id, i) {
  rosterScroll = $("sheet").scrollTop;
  viewed = s.characters.find((r) => r.id === id);
  bookJob = viewed.job;
  panel(i);
}
function addCharacter(job) {
  const id = s.nextId++;
  s.characters.push({
    id,
    job,
    branch: -1,
    wear: {},
    build: emptyBuild(),
  });
  panel(0);
  $("sheet").scrollTop = $("sheet").scrollHeight;
  toast("已新增 " + jobs[job] + " #" + id);
}
function switchCharacter(id) {
  player = viewed = s.characters.find((r) => r.id === id);
  s.activeId = id;
  resetEfficiency();
  bookJob = player.job;
  refreshSkills();
  aim();
  panel(0);
}
async function removeCharacter(id) {
  const r = s.characters.find((r) => r.id === id);
  if (!r || s.characters.length === 1) return;
  const next = s.characters.find((other) => other !== r);
  if (
    !(await ask(
      "删除角色",
      "删除 " +
        roleName(r) +
        " #" +
        id +
        "？技能加点将永久删除，穿戴装备会锁定并退回共享背包。" +
        (player === r
          ? "将改由 " + roleName(next) + " #" + next.id + " 出战。"
          : ""),
      "确认删除",
    ))
  )
    return;
  for (const item of Object.values(r.wear)) {
    item.lock = true;
    s.bag.push(item);
  }
  s.characters = s.characters.filter((other) => other !== r);
  if (player === r) switchCharacter(next.id);
  else panel(0);
}
function roster() {
  return (
    row(
      "<small>共享等级 Lv." + s.level + " · 共享背包</small>",
      btn("＋ 新增角色", "panel(11)"),
    ) +
    s.characters
      .map((r) => {
        const current = r === player;
        return (
          '<div class="card member ' +
          (current ? "deployed" : "") +
          '">' +
          row(
            '<div class="identity">' +
              icons[["role", "mage", "archer"][r.job]] +
              "<div><b>" +
              roleName(r) +
              "</b> <small>#" +
              r.id +
              "</small><br>装备 " +
              fmt(gearScore(r)) +
              " 分</div></div>",
            current
              ? '<b class="online">出战中</b>'
              : btn("切换出战", "switchCharacter(" + r.id + ")"),
          ) +
          '<div class="memberActions">' +
          btn("装备", "manage(" + r.id + ",10)", true) +
          btn("技能", "manage(" + r.id + ",2)", true) +
          btn(
            "删除",
            "removeCharacter(" + r.id + ")",
            true,
            s.characters.length === 1,
          ) +
          "</div></div>"
        );
      })
      .join("") +
    "<small>装备和技能按角色保存。" +
    (s.level < 30 ? "Lv.30 开放二转。" : "在技能页选择二转分支。") +
    "</small>"
  );
}
let activePart = 0;
function offhandReason() {
  if (viewed.job === 2) return "长弓占用双手";
  if (viewed.job === 0 && (!loadout()[0] || def(loadout()[0]).kind === "双手"))
    return "先装备单手剑";
  return "";
}
function removesOffhand(item) {
  return (
    loadout()[9] &&
    def(item).p === 0 &&
    (def(item).kind === "双手" || (item === loadout()[0] && viewed.job === 0))
  );
}
function canWear(o) {
  const d = def(o);
  return (
    (d.job < 0 || d.job === viewed.job) &&
    (gearWorld(d) ? worldOpen(gearWorld(d)) : levels[d.z] <= s.level) &&
    (d.p !== 9 || !offhandReason())
  );
}
// One ranking for general play. Damage is weighted above sustain and farming.
function rating({ job, atk, hp, a, block }) {
  const damage =
    (atk + a[15] + (job === 1 && s.level >= 10 ? 5 : 0)) *
    (1 + Math.min(1, (8 + a[2]) / 100) * (0.6 + a[14] / 100)) *
    (1 + comboBonus * Math.min(1, a[9] / 100)) *
    (1 + (a[6] + a[17]) / 500);
  const sustain = hp / (12 * (1 - block)) + a[7] * 2 + a[16] + a[19];
  const farming = (a[3] + a[4] + a[8] + a[13] + a[18]) / 4 + a[5];
  return Math.round(10 * (damage + sustain + farming));
}
function gearScore(role) {
  return rating(statsFor(role.wear, role)) - rating(statsFor({}, role));
}
// Use the same loadout on both sides. Strip scroll bonuses only from
// slots involved in the swap, including a shield displaced by a greatsword.
let compareBy = "baseDelta";
function unenhanced(item) {
  return item?.bonus ? { ...item, bonus: 0 } : item;
}
function comparison(item) {
  const p = def(item).p;
  const current = { ...loadout() },
    next = { ...current, [p]: item };
  const score = (wear) => rating(statsFor(wear, viewed));
  if (removesOffhand(item)) delete next[9];
  const delta = score(next) - score(current);
  if (current[p]) current[p] = unenhanced(current[p]);
  if (current[9] && !next[9]) current[9] = unenhanced(current[9]);
  next[p] = unenhanced(item);
  return {
    delta,
    baseDelta: rollsLeft(item) ? score(next) - score(current) : null,
  };
}
function changeLabel(label, value) {
  return (
    '<span style="color:' +
    (value > 0 ? "#8df6b3" : value < 0 ? "#ff998d" : "#adc5de") +
    '">' +
    label +
    " " +
    (value > 0 ? "+" : "") +
    value +
    "</span>"
  );
}
function comparisonText({ baseDelta, delta }) {
  return (
    (baseDelta === null ? "" : changeLabel("潜力", baseDelta) + "　") +
    changeLabel("现在换", delta)
  );
}
function candidates(p, mode = compareBy) {
  return s.bag
    .flatMap((item, index) => {
      if (
        def(item).p !== p ||
        !canWear(item) ||
        (mode === "baseDelta" && !rollsLeft(item))
      )
        return [];
      return [{ item, index, ...comparison(item) }];
    })
    .sort(
      (a, b) =>
        b[mode] - a[mode] ||
        b.delta - a.delta ||
        b.baseDelta - a.baseDelta ||
        b.item.q - a.item.q,
    );
}
function picker(p) {
  const equipped = loadout()[p],
    list = candidates(p);
  let html =
    "<b>" +
    parts[p] +
    (compareBy === "baseDelta" ? " · 可强化 " : " · 可穿戴 ") +
    list.length +
    " 件</b>";
  html += equipped
    ? card(
        row(
          "当前 · " + desc(equipped),
          btn("详情", "selected=loadout()[" + p + "];panel(6)", true),
        ),
      )
    : card("当前未装备");
  html +=
    btn(
      "可强化 · 按潜力",
      "compareBy='baseDelta';panel(9)",
      compareBy !== "baseDelta",
    ) +
    btn(
      "全部 · 按当前收益",
      "compareBy='delta';panel(9)",
      compareBy !== "delta",
    ) +
    "<br><small>潜力忽略双方卷轴加成。可强化只列剩余次数大于 0 的装备，全部按实际换装收益排序。</small>";
  if (!list.length)
    return (
      html +
      card(
        row(
          compareBy === "baseDelta"
            ? "暂无可强化的" + parts[p] + "，可切换到全部查看成品。"
            : "背包暂无可用的" + parts[p],
          btn("查看来源", "bookZone=s.world?5+s.world:s.zone;panel(4)", true),
        ),
      )
    );
  return (
    html +
    list
      .map((entry, rank) => {
        const { item, index, delta, baseDelta } = entry;
        const change =
          comparisonText(entry) +
          (rollsLeft(item) > 0 && baseDelta > 0 && delta <= 0
            ? "<br><b>值得培养 · 暂不建议换上</b>"
            : "");
        return card(
          row(
            change +
              "<br>" +
              desc(item) +
              "<br><small>" +
              (rollsLeft(item)
                ? "剩余 " + rollsLeft(item) + " 次强化"
                : "强化次数已用完") +
              "</small>" +
              (removesOffhand(item) ? "<br><b>将卸下盾牌</b>" : ""),
            '<div style="display:grid">' +
              btn("详情", "bagAction(" + index + ",false)", true) +
              (compareBy === "baseDelta"
                ? btn(
                    "强化",
                    "bagAction(" + index + ",false,true)",
                    baseDelta <= 0,
                  )
                : "") +
              btn(
                equipped ? "换上" : "穿戴",
                "bagAction(" + index + ",true)",
                rank !== 0 || delta <= 0,
              ) +
              "</div>",
          ),
        );
      })
      .join("")
  );
}
function equip() {
  if (!canWear(selected)) return toast("当前无法穿戴");
  let p = def(selected).p,
    old = loadout()[p];
  const detach = removesOffhand(selected);
  const previousSold = sold;
  if (old === selected) {
    delete loadout()[p];
    storeGear(old);
  } else {
    let i = s.bag.indexOf(selected);
    if (i < 0) return toast("装备已自动出售");
    s.bag.splice(i, 1);
    if (old) storeGear(old);
    loadout()[p] = selected;
  }
  if (detach) {
    storeGear(loadout()[9]);
    delete loadout()[9];
  }
  if (sold > previousSold)
    toast("同名重复装备已自动分解 " + (sold - previousSold) + " 件");
  panel(craftScroll !== null ? 4 : 10);
}
function scrap(all = false) {
  const visible = new Set(displayedBag);
  s.bag = s.bag.filter((o) => {
    if (
      o.lock ||
      !(all ? visible.has(o) && o.q <= 1 && !protectedGear(o) : o === selected)
    )
      return true;
    sell(o);
    return false;
  });
  panel(craftScroll !== null ? 4 : pickerScroll !== null ? 9 : 1);
}
function forge(i) {
  let o = selected,
    k = i % 3;
  if (!s.scroll[i] || o.used >= limit(def(o).p)) return;
  s.scroll[i]--;
  o.used++;
  if (pick(100) < rates[k]) {
    o.bonus += gains[k];
    o.plus++;
    toast("强化成功！");
  } else toast("强化失败，消耗一次机会");
  panel(7);
}
// 0 crafts as many as the materials allow; material limits still cap fixed sizes.
let craftBatch = 1,
  crafted = null;
function craftCount(d) {
  const afford = Math.floor(stock(gearWorld(d)) / craftCost(d));
  return craftBatch ? Math.min(craftBatch, afford) : afford;
}
function setCraftBatch(n) {
  craftBatch = n;
  panel(4);
}
function showCrafted(all) {
  if (!crafted) return;
  crafted.show = all;
  // A drop can trim an unviewed copy while the batch is open, so re-pick from the bag.
  if (!all) selected = crafted.items.find((x) => s.bag.includes(x)) || selected;
  panel(6);
}
function viewCrafted(k) {
  const o = crafted && crafted.items[k];
  if (!o || !s.bag.includes(o)) return;
  selected = o;
  panel(6);
  // The picked detail sits below the whole list, so bring it into view.
  const pick = $("craftedPick");
  if (pick) pick.scrollIntoView();
}
function craftAgain() {
  if (crafted) craft(crafted.id, true);
}
// again reuses the open batch view: the previous batch is settled first and
// the saved list scroll is kept, so returning still lands on the same recipe.
function craft(id, again = false) {
  let d = catalog[id],
    cost = craftCost(d),
    w = gearWorld(d);
  if (
    d.set ||
    !worldOpen(w) ||
    (!w && levels[d.z] > s.level) ||
    (d.job >= 0 && d.job !== bookJob)
  )
    return;
  const n = craftCount(d);
  if (n < 1) return toast("材料不足");
  if (again) {
    const before = sold;
    trimCopies(crafted.items[0]);
    if (sold > before)
      toast(
        "上一批已分解 " +
          (sold - before) +
          " 件较差的同名装备并获得金币和碎片",
      );
  } else craftScroll = $("sheet").scrollTop;
  grantOre(w, -cost * n);
  const made = [],
    tally = quality.map(() => 0);
  for (let i = 0; i < n; i++) {
    const o = make(d, 2 + pick(3));
    tally[o.q]++;
    made.push(o);
    s.bag.push(o);
  }
  if (!s.seen.includes(id)) s.seen.push(id);
  const ranked = made
    .map((o) => ({ o, score: itemScore(o) }))
    .sort((x, y) => y.score - x.score || y.o.q - x.o.q || y.o.v - x.o.v);
  selected = ranked[0].o;
  crafted = n > 1
    ? { id, n, tally, items: ranked.map((x) => x.o), show: false }
    : null;
  panel(6);
  if (again) $("sheet").scrollTop = 0;
}
// Defer cleanup until the user has seen the last roll and can lock or equip it.
let craftScroll = null;
function finishInspection() {
  if (![6, 7].includes(page)) return;
  craftScroll = null;
  const batch = crafted;
  crafted = null;
  const before = sold;
  if (s.bag.includes(selected)) trimCopies(selected);
  const trimmed = sold - before;
  if (!trimmed) return;
  toast(
    batch
      ? "本次制作 " +
          batch.n +
          " 件，已分解 " +
          trimmed +
          " 件较差的同名装备并获得金币和碎片"
      : "已有更好的同名装备，已分解并获得金币和碎片",
  );
}
function bookTab(job) {
  bookJob = job;
  panel(4);
  $("sheet").scrollTop = 0;
}
const bagFilters = { job: -1, p: -1, z: -1, q: -1 };
const bagPageSize = 60;
let bagPage = 0;
function showBagPage(n) {
  bagPage = n;
  panel(1);
  $("sheet").scrollTop = 0;
}
function resetFilters() {
  bagPage = 0;
  for (const key in bagFilters) bagFilters[key] = -1;
}
function matchesBag(o) {
  const d = def(o),
    { job, p, z, q } = bagFilters;
  return (
    (job < 0 || (job === 3 ? d.job < 0 : d.job < 0 || d.job === job)) &&
    (p < 0 || d.p === p) &&
    (z < 0 || d.z === z) &&
    (q < 0 || o.q === q)
  );
}
function filterMenu(key, label, labels) {
  return (
    '<select aria-label="' +
    label +
    '" onchange="bagFilters.' +
    key +
    '=Number(this.value);showBagPage(0)">' +
    [label, ...labels]
      .map(
        (name, i) =>
          '<option value="' +
          (i - 1) +
          '" ' +
          (bagFilters[key] === i - 1 ? "selected" : "") +
          ">" +
          name +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function bagPanel() {
  displayedBag = s.bag.filter(matchesBag).reverse();
  const pages = Math.ceil(displayedBag.length / bagPageSize);
  bagPage = clamp(bagPage, 0, Math.max(0, pages - 1));
  const start = bagPage * bagPageSize;
  const nav =
    pages > 1
      ? row(
          btn("上一页", "showBagPage(bagPage-1)", true, !bagPage) +
            " " +
            (bagPage + 1) +
            " / " +
            pages,
          btn("下一页", "showBagPage(bagPage+1)", true, bagPage === pages - 1),
        )
      : "";
  const count = displayedBag.filter(
    (o) => o.q <= 1 && !protectedGear(o),
  ).length;
  return (
    row(
      "显示 " +
        displayedBag.length +
        " / " +
        s.bag.length +
        " 件　" +
        material(s.world) +
        " " +
        stock(s.world),
      btn("重置筛选", "resetFilters();showBagPage(0)", true),
    ) +
    '<div class="bag-filters">' +
    filterMenu("job", "职业", [...jobs, "通用"]) +
    filterMenu("p", "部位", parts) +
    filterMenu(
      "z",
      "等级",
      [...levels, 60, 70].map((l) => "Lv." + l),
    ) +
    filterMenu("q", "品质", quality) +
    "</div>" +
    row(
      "<small>同名胚子前 " +
        s.keepCount +
        " 件 · 每词条专属保底 1 件，通用 3 件</small>",
      btn("分解灰白 (" + count + ")", "scrap(true)", true, !count),
    ) +
    nav +
    (pages > 1
      ? "<small>分解灰白作用于全部筛选结果，包含其他页。</small>"
      : "") +
    (displayedBag
      .slice(start, start + bagPageSize)
      .map((x, k) =>
        card(
          row(
            "<b>" +
              itemScore(unenhanced(x)) +
              " 分</b>" +
              (x.bonus
                ? " <small>强化后 " + itemScore(x) + " 分</small>"
                : "") +
              " · " +
              desc(x) +
              (protectedGear(x) && !x.lock ? "　<small>已保护</small>" : ""),
            btn("查看", "bagAction(" + (start + k) + ",false)", true),
          ),
        ),
      )
      .join("") ||
      card(
        s.bag.length
          ? "没有符合筛选条件的装备。"
          : "暂无装备，击败芽团即可获得。",
      )) +
    nav
  );
}
let bookZone = s.world ? 5 + s.world : 0,
  report = "";
function sheetBack(i) {
  const back = (label, action) =>
    '<button class="backList" onclick="' +
    action +
    '">‹ 返回' +
    label +
    "</button>";
  if (i === 11 || (rosterScroll !== null && (i === 10 || i === 2)))
    return back("角色列表", "leaveSheet(true)");
  if (i === 12) return back("装备", "panel(10)");
  if (i === 9) return back("装备", "panel(10)");
  if (i === 7)
    return forgeFromPicker
      ? back("对比", "panel(9)")
      : back("详情", "panel(6)");
  if (i === 6) {
    if (craftScroll !== null) return back("制作", "panel(4)");
    if (pickerScroll !== null) return back("对比", "panel(9)");
    return back("背包", "panel(1)");
  }
  return "";
}
function panel(i) {
  if (page === 9 && (i === 6 || i === 7)) pickerScroll = $("sheet").scrollTop;
  if (page === 0 && i === 11) rosterScroll = $("sheet").scrollTop;
  if (i === 7 && page !== 7) forgeFromPicker = page === 9;
  let same = i === page,
    scroll = same ? $("sheet").scrollTop : 0;
  if (i !== 6 && i !== 7 && pickerScroll !== null) {
    if (i === 9) scroll = pickerScroll;
    pickerScroll = null;
  }
  if (i !== 6 && i !== 7) {
    if (i === 4 && craftScroll !== null) scroll = craftScroll;
    finishInspection();
  }
  if (i === 8 || i === 0) {
    if (i === 0 && rosterScroll !== null) scroll = rosterScroll;
    rosterScroll = null;
    viewed = player;
    bookJob = player.job;
  }

  if (i === 2 && !same) startDraft();
  if (i === 1 && !same && ![6, 7].includes(page)) bagPage = 0;
  page = i;
  if (i === 9) displayedBag = s.bag.slice();
  stat = recalc();
  hud();
  save();
  let t = "",
    o = selected,
    d = o && def(o),
    w = loadout();
  if (i === 0) t = roster();
  if (i === 11)
    t =
      card(
        "选择职业 · 可重复创建同职业角色<br><small>继承 Lv." +
          s.level +
          " 和共享背包，装备与技能从空白开始。</small>",
      ) +
      jobs
        .map(
          (job, j) =>
            '<button class="card identity createRole" onclick="addCharacter(' +
            j +
            ')">' +
            icons[["role", "mage", "archer"][j]] +
            "<b>" +
            job +
            "</b> <small>" +
            branches[j].join(" / ") +
            "</small></button>",
        )
        .join("");
  if (i === 12) t = relicPanel();
  if (i === 13) t = statisticsPanel();
  if (i === 10) {
    const shown = statsFor(w, viewed);
    t = card(
      "<b>装备 " +
        fmt(gearScore(viewed)) +
        " 分" +
        "　攻击 " +
        shown.atk +
        "　生命 " +
        shown.hp +
        "</b><br><small>" +
        [
          "板甲 · 单手剑配盾减伤 25%，双手剑主攻",
          "布甲 · 单手杖搭配输出宝珠或治疗圣典",
          "皮甲 · 长弓占用双手",
        ][viewed.job] +
        "</small>",
    );
    if (s.level === 60)
      t += card(
        row(
          "<b>遗物 · " +
            (activeRelic(viewed) < 0 ? "未佩戴" : relics[viewed.relic][0]) +
            "</b><br><small>已收集 " +
            relics.filter((_, id) => relicProgress(id).open).length +
            " / 12</small>",
          btn("职业遗物", "panel(12)", true),
        ),
      );
    t +=
      '<div class="gear-grid">' +
      slotOrder
        .map((k) => {
          const part = parts[k];
          if (k === 9 && offhandReason())
            return (
              '<button disabled class="card"><b>副手</b><br><small>' +
              offhandReason() +
              "</small></button>"
            );
          const item = w[k];
          const best = candidates(k)[0];
          const swap =
            compareBy === "baseDelta" && !(best?.baseDelta > 0)
              ? candidates(k, "delta")[0]
              : null;
          const showSwap = swap?.delta > 0;
          return (
            '<button class="card" data-part="' +
            k +
            '" onclick="activePart=' +
            k +
            (showSwap ? ";compareBy='delta'" : "") +
            ';panel(9)">' +
            row(
              "<b>" + part + "</b>",
              showSwap
                ? changeLabel("现在换", swap.delta)
                : best?.[compareBy] > 0
                  ? changeLabel(
                      compareBy === "baseDelta" ? "潜力" : "现在换",
                      best[compareBy],
                    )
                  : "<small>›</small>",
            ) +
            (item ? nameOf(item) : "<small>＋ 选择装备</small>") +
            "</button>"
          );
        })
        .join("") +
      "</div>";
  }
  if (i === 9) t = picker(activePart);
  if (i === 1) t = bagPanel();
  if (i === 2) t = skillPanel();
  if (i === 3) t = mapPanel();
  if (i === 4) {
    const bw = Math.max(0, bookZone - 5);
    const visible = catalog.filter(
      (x) => x.z === bookZone && (x.job < 0 || x.job === bookJob),
    );
    if (bw && bookFocus >= 0)
      visible.sort((a, b) => Number(isFocused(b)) - Number(isFocused(a)));
    t =
      (s.level === 60 ? worldTabs(bw, "bookWorld") : "") +
      '<div class="profession">' +
      jobs
        .map((job, k) => btn(job, "bookTab(" + k + ")", k !== bookJob))
        .join("") +
      "</div>" +
      row(
        bw
          ? "<b>" + worlds[bw] + "</b>"
          : btn("‹", "bookZone=(bookZone+5)%6;panel(4)", true),
        (bw ? "Lv." + 10 * bookZone : zones[bookZone]) +
          "　收集 " +
          visible.filter((x) => s.seen.includes(x.id)).length +
          "/" +
          visible.length +
          (bw ? "" : btn("›", "bookZone=(bookZone+1)%6;panel(4)", true)),
      ) +
      (bw && bookFocus >= 0
        ? card(
            row(
              "<b>" +
                mapCode(bookFocus, bw) +
                " " +
                zones[bookFocus] +
                " · " +
                focuses[bookFocus] +
                "</b>",
              btn(
                "前往挂机",
                "travel(" + bookFocus + "," + bw + ")",
                true,
                bookFocus === s.zone && bw === s.world,
              ),
            ) + "<small>其他部位也有机会掉落，首领套装仅首领掉落。</small>",
          )
        : "") +
      material(bw) +
      " " +
      stock(bw) +
      (bw
        ? " · " +
          bw +
          " 词条，每条 " +
          rollMin(visible[0], 0) +
          "～" +
          rollMax(visible[0], 4)
        : "") +
      "　<small>同区首领装备 2 件攻击 +10，3 件暴击 +10%。首领戒指寻宝 +10%。</small>" +
      row(
        "<small>每次制作数量，材料不足时按可制作的数量执行</small>",
        [1, 5, 10, 0]
          .map((k) =>
            btn(k ? "×" + k : "全部", "setCraftBatch(" + k + ")", craftBatch !== k),
          )
          .join(""),
      ) +
      visible
        .map((x) => {
          const n = craftCount(x);
          return card(
            row(
              (bw && bookFocus >= 0 && isFocused(x) ? "<b>高概率 </b>" : "") +
                (s.seen.includes(x.id) ? "✓ " : "◇ ") +
                "Lv." +
                gearLevel(x) +
                " " +
                x.name +
                "<br><small>" +
                gearType(x) +
                " · " +
                (x.set ? "首领专属" : "芽团掉落") +
                (bw ? " · 推荐 " + gearSource(x) : "") +
                "</small>",
              x.set
                ? btn(
                    "前往",
                    "travel(" + (bw ? 5 : bookZone) + "," + bw + ")",
                    true,
                  )
                : btn(
                    n > 1
                      ? "制作 ×" + n + " · " + n * craftCost(x)
                      : "制作 " + craftCost(x),
                    "craft(" + x.id + ")",
                    true,
                    (!bw && s.level < levels[x.z]) ||
                      (bookJob !== x.job && x.job >= 0),
                  ),
            ),
          );
        })
        .join("");
  }
  if (i === 5)
    t =
      card(
        "<b>本机存档 · Lv." +
          s.level +
          " " +
          jobs[player.job] +
          "</b><br>" +
          btn("导出存档", "exportSave()") +
          btn("导入存档", "document.getElementById('saveFile').click()", true) +
          '<input hidden id="saveFile" type="file" accept=".json,application/json" onchange="importSave(this)"><br><small>换设备前导出 JSON 文件。导入会恢复文件中的进度，不补算离线收益。</small>',
      ) +
      card(
        row(
          "同名高分胚子保留数",
          btn("−", "s.keepCount--;panel(5)", true, s.keepCount <= 1) +
            "<b>" +
            s.keepCount +
            " 件</b>" +
            btn("＋", "s.keepCount++;panel(5)", true, s.keepCount >= 10),
        ) +
          "<small>同名胚子保留评分前 " +
          s.keepCount +
          " 件。每种词条另保留数值最高的胚子，专属 1 件、通用 3 件，同值看评分。<br>次数用完且有失败的装备按实际评分参与同词条择优，专属留前 1、通用前 3。锁定、首胜、强化中和全成功的装备受保护。</small>",
      ) +
      card(
        "自动分解低于以下品质的掉落<br>" +
          quality
            .slice(0, 4)
            .map((x, k) =>
              btn(
                k ? x : "关闭",
                "s.filter=" + k + ";panel(5)",
                k !== s.filter,
              ),
            )
            .join("") +
          "<br><small>品质过滤先于评分，只影响新掉落的普通装备。分解可获得金币与碎片。</small>",
      ) +
      card(
        btn(s.hat ? "隐藏帽子" : "显示帽子", "s.hat=!s.hat;panel(5)", true) +
          "<br>本机自动保存 · 离线最多 8 小时<br><small>清除本站数据将删除进度。离线仅结算普通地图，风铃塔需手动开始。</small>",
      );
  if (i === 6 || i === 7) {
    let p = d.p,
      e = w[p] === o;
    t = card(
      (craftScroll !== null ? "<b>制作完成</b> · " : "") +
        quality[o.q] +
        "　当前 " +
        itemScore(o) +
        " 分" +
        "<br>" +
        desc(o) +
        "<br>来源　" +
        gearSource(d) +
        (d.set ? " · 首领" : "") +
        "<br><small>该品质词条范围 " +
        rollMin(d, o.q) +
        "～" +
        rollMax(d, o.q) +
        "</small>" +
        "<br>强化 " +
        o.plus +
        " 次成功　剩余 " +
        (limit(p) - o.used) +
        " 次<br><b>" +
        "◆".repeat(o.plus) +
        "×".repeat(o.used - o.plus) +
        "◇".repeat(limit(p) - o.used) +
        "</b>",
    );
    if (i === 6) {
      if (crafted) {
        const again = craftCount(d);
        t =
          card(
            "<b>制作总览</b>　本次制作 " +
              crafted.n +
              " 件<br>" +
              quality
                .map((name, q) =>
                  crafted.tally[q]
                    ? '<span style="color:' +
                      colors[q] +
                      '">' +
                      name +
                      " " +
                      crafted.tally[q] +
                      "</span>"
                    : "",
                )
                .filter(Boolean)
                .join("　") +
              row(
                btn("最高分", "showCrafted(false)", crafted.show) +
                  btn("全部", "showCrafted(true)", !crafted.show),
                btn(
                  again < 1
                    ? "再次制作 · 材料不足"
                    : again > 1
                      ? "再次制作 ×" + again + " · " + again * craftCost(d)
                      : "再次制作",
                  "craftAgain()",
                  true,
                  again < 1,
                ),
              ),
          ) +
          (crafted.show
            ? crafted.items
                .map((x, k) => ({ x, k }))
                .filter(({ x }) => s.bag.includes(x))
                .map(({ x, k }) =>
                  card(
                    row(
                      desc(x) + "　" + itemScore(x) + " 分",
                      x === selected
                        ? btn("当前", "void 0", false, true)
                        : btn("查看", "viewCrafted(" + k + ")", true),
                    ),
                  ),
                )
                .join("")
            : "") +
          '<div id="craftedPick">' +
          t +
          "</div>";
      }
      t +=
        (!e && w[p]
          ? card(
              "已装备　" +
                desc(w[p]) +
                (canWear(o) ? "<br>" + comparisonText(comparison(o)) : ""),
            )
          : "") +
        (craftScroll !== null ||
        (!e && spentWithFailures(o) && !protectedGear(o))
          ? "<small>离开详情后按同名和词条择优，想保留可先锁定。</small><br>"
          : "") +
        (removesOffhand(o) ? "<b>将同时卸下盾牌</b><br>" : "") +
        (d.p === 9 && d.job === viewed.job && offhandReason()
          ? offhandReason() + "<br>"
          : "") +
        btn(e ? "卸下" : "装备", "equip()", false, !canWear(o)) +
        btn(
          rollsLeft(o) ? "强化" : "次数已用完",
          "panel(7)",
          false,
          !rollsLeft(o),
        ) +
        btn(
          o.lock ? "解锁" : "锁定",
          "selected.lock=!selected.lock;panel(6)",
          true,
        ) +
        (!e ? btn("分解", "scrap()", true, o.lock) : "");
    } else
      t +=
        rates
          .map((_, k) => {
            let j = k + group(p);
            return card(
              row(
                scrollName(j) +
                  " ×" +
                  s.scroll[j] +
                  "<br><small>成功率 " +
                  rates[k] +
                  "% · 基础值 +" +
                  gains[k] +
                  "</small>",
                btn(
                  "使用",
                  "forge(" + j + ")",
                  false,
                  !s.scroll[j] || o.used >= limit(p),
                ),
              ),
            );
          })
          .join("") +
        (rollsLeft(o)
          ? "失败也消耗次数。"
          : !e && spentWithFailures(o) && !protectedGear(o)
            ? forgeFromPicker
              ? "次数已用完。离开后将按同名同词条择优。" +
                btn("锁定", "selected.lock=true;panel(7)", true)
              : "次数已用完。退出详情后将按同名同词条择优，可先返回详情锁定或穿戴。"
            : "强化次数已用完。");
  }
  if (i === 8) t = card(report) + btn("收下", "closePanel()");
  $("sheet").innerHTML =
    '<h3 class="row">' +
    sheetBack(i) +
    titles[i] +
    (i === 4
      ? " · " + jobs[bookJob]
      : [2, 6, 7, 9, 10, 12].includes(i)
        ? " · #" + viewed.id + (player !== viewed ? " 备用" : "")
        : "") +
    '<button onclick="leaveSheet()">✕</button></h3>' +
    t;
  $("shade").hidden = false;
  $("sheet").scrollTop = scroll;
}
let frameTime,
  last = Date.now(),
  hiddenAt = 0;
// Bursts are keyed by the enemy object. A respawn can reuse the same slot ID.
const damageStacks = [];
const damageLife = 940,
  rowStep = 10,
  glyphHeight = 12;
function addDamageRow(target, hit, crit, now) {
  let stack = damageStacks.find(
    (s) => s.target === target && now - s.start < damageLife,
  );
  if (!stack) {
    stack = { target, x: target.x, start: now, width: 0, rows: [] };
    damageStacks.push(stack);
  }
  const text = String(hit);
  const width = (text.length + Number(crit)) * 7 + 3;
  const previous = stack.rows.at(-1);
  const start = previous ? Math.max(now, previous.start + 55) : now;
  stack.rows.push({ text, crit, width, start });
  stack.width = Math.max(stack.width, width);
}
function damageLayout(time) {
  const visible = [];
  for (let i = 0; i < damageStacks.length; ) {
    const stack = damageStacks[i];
    const age = Math.max(0, time - stack.start);
    if (time - stack.rows.at(-1).start >= damageLife) {
      damageStacks.splice(i, 1);
      continue;
    }
    i++;
    const { target, rows, width } = stack;
    const half = Math.ceil(width / 2);
    const x = clamp(Math.round(stack.x), half, 240 - half);
    const y =
      ledges[target.lane][2] -
      (target.big ? 72 : target.elite ? 50 : 41) -
      Math.round(age * 0.012);
    for (const [n, row] of rows.entries()) {
      const elapsed = time - row.start;
      if (elapsed < 0) break;
      if (elapsed >= damageLife) continue;
      visible.push({
        row,
        x,
        y: y - n * rowStep,
        alpha: Math.min(1, (damageLife - elapsed) / 190),
      });
    }
  }
  return visible;
}
function drawDamage(time) {
  if (!damageStacks.length) return;
  c.save();
  for (const { row, x, y, alpha } of damageLayout(time)) {
    c.globalAlpha = alpha;
    drawDamageRow(row, x, y);
  }
  c.restore();
}
function impact(hit, crit, power, mob) {
  const hitAt = performance.now();
  addDamageRow(mob, hit, crit, hitAt);
  fx.push({
    x: mob.x,
    y: ledges[mob.lane][2] - 25,
    t: hitAt,
    power,
    dead: mob.hp <= 0,
  });
}
function label(t, x, y, color, size = 7) {
  c.font = "bold " + size + "px monospace";
  c.textAlign = "center";
  c.lineWidth = 2;
  c.strokeStyle = "#222138";
  c.strokeText(t, x, y);
  c.fillStyle = color;
  c.fillText(t, x, y);
}
function draw(t) {
  const dt = clamp((t - (frameTime ?? t)) / 1000, 0, 0.05);
  frameTime = t;
  if (battleRunning() && !document.hidden) {
    const level = s.level;
    if (advanceCombat(dt * 1000, Date.now())) {
      if ([0, 2, 10].includes(page) && level !== s.level) panel(page);
      else {
        hud();
        save();
      }
    }
  }
  paintCooldowns(Date.now());
  c = ctx;
  c.imageSmoothingEnabled = false;
  c.drawImage(bg, 0, 0);
  if (s.zone)
    r(
      0,
      0,
      240,
      H,
      ["", "#eb653629", "#7727ba42", "#93df1220", "#2e88fa3a", "#fa356b38"][
        s.zone
      ],
    );
  for (let i = 0; i < 19; i++)
    r(
      (i * 47 + t * 0.009) % 240,
      (i * 67 + t * 0.014) % ground,
      2,
      2,
      i % 3 ? "#fffbc389" : "#ffea75",
    );
  for (const target of enemies) {
    const x = target.x,
      y = ledges[target.lane][2] - 3,
      big = target.big;
    oval(x, y, 10, 2, "#19223d66");
    c.save();
    c.translate(Math.round(x), y);
    if (big) c.scale(2, 2);
    slime(0, 0, s.zone, Math.round(Math.sin(t / 250 + x)));
    c.restore();
    const h = y - (big ? 48 : 24);
    if (target === mob || target.hp < target.max) {
      r(x - 10, h, 20, 4, ink);
      r(
        x - 9,
        h + 1,
        Math.ceil((18 * target.hp) / target.max),
        2,
        target.freeze > round ? "#7feaff" : "#ff6565",
      );
    }
    if (big || target.elite) label(big ? "BOSS" : "精英", x, h - 3, gold);
    else if (target.mark > round) label("◆", x, h - 2, gold);
  }
  const hx = stance.x,
    hy = ground - 3 - heroHeight();
  const dir =
    combat.attack?.dir ??
    (walking ? Math.sign(destination.x - hx) || stance.dir : stance.dir);
  const step = jump ? 1 : walking ? Math.round(Math.sin(stride / 3)) : 0;
  const y = hy - (walking && step ? 1 : 0);
  if (dash)
    for (let i = 0; i < 3; i++)
      line(
        hx - dir * (16 + i * 4),
        hy - 8 - i * 6,
        hx,
        hy - 8 - i * 6,
        2,
        "#fff4ad",
      );
  c.save();
  c.translate(Math.round(hx), Math.round(y));
  c.scale(dir * 1.35, 1.35);
  const pose = attackPose();
  if (pose) c.rotate(pose * 0.11);
  hero(
    0,
    0,
    player.job,
    step,
    hat(),
    player.wear[9] && def(player.wear[9]).kind,
    pose,
  );
  c.restore();
  for (let j = 0; j < 4; j++)
    r(hx - 4 + j, y - 36 + j, 8 - j * 2, 1, "#ffde55");
  drawCast(t);
  drawArrows();
  drawFox(t, dt);
  if (combat.shield) label("盾 " + combat.shield, hx, y - 41, "#86faff");
  fx = fx.filter((f) => t - f.t < 820).slice(-8);
  for (let f of fx) {
    let p = (t - f.t) / 820;
    if (p < 0.28 && f.power === 1 && player.job !== 2) {
      let color = ["#fff5a0", "#eb9aff", "#aeff6d"][player.job];
      if (player.job === 0) {
        for (let k = 0; k < 15; k++) r(f.x - 15 + k, f.y + 20 - k, 3, 2, color);
      } else line(hx, hy - 15, f.x, f.y + 14, 2, color);
    }
    if (p < 0.32)
      for (let k = 0; k < 12; k++) {
        let a = k * 1.8;
        r(
          f.x + Math.cos(a) * p * 73,
          f.y + 16 + Math.sin(a) * p * 64,
          3,
          2,
          k % 2 ? cream : gold,
        );
      }
    if (f.dead)
      for (let k = -1; k <= 1; k++) {
        let x = f.x + k * p * 27,
          y = f.y + 15 - Math.sin(p * 3.14) * 22;
        oval(x, y, 3, 4, "#b85b23");
        oval(x, y - 1, 2, 3, gold);
        r(x - 1, y - 3, 1, 3, cream);
      }
  }
  drawDamage(t);
  requestAnimationFrame(draw);
}
function resume(seconds) {
  if (seconds < 30) return;
  if ($("decision").open) $("decision").close("cancel");
  const before = relics.map((_, id) => relicProgress(id).open);
  let n = s.kills,
    g = s.gold,
    l = s.level;
  raidKills = 0;
  resetEfficiency();
  s.raid = -1;
  damageStacks.length = 0;
  offline = true;
  drops = sold = 0;
  spawn(s.wave > mapWaves);
  // Replay each second on its own clock so cooldowns also advance offline.
  const end = Date.now();
  for (let left = Math.min(28800, seconds) - 1; left >= 0; left--) {
    const now = end - left * 1000;
    tick(now - 1000);
    advanceCombat(1000, now);
  }
  offline = false;
  report =
    "离线 " +
    Math.min(28800, seconds) +
    " 秒" +
    " · 首领 " +
    raidKills +
    " 次" +
    " · 击败 " +
    (s.kills - n) +
    " 只<br>金币净增 " +
    fmt(s.gold - g) +
    " · 升级 " +
    (s.level - l) +
    " 次<br>装备 " +
    drops +
    " 件 · 自动处理 " +
    sold +
    " 件<br><small>" +
    efficiencyText() +
    "</small>";
  if (l < 60 && s.level === 60)
    report += "<br><b>困难世界已开放 · 点击地图切换</b>";
  const unlocked = newRelics(before);
  if (unlocked.length)
    report += "<br><b>获得遗物 · " + unlocked.join("、") + "</b>";
  panel(8);
}
scenery();

spawn(s.wave > mapWaves);
log("抵达　" + zones[s.zone]);
log((s.auto ? "全自动" : "半自动") + " · 击败芽团收集装备");
resume(Math.floor((Date.now() - s.time) / 1000));
hud();
save();
requestAnimationFrame(draw);
window.addEventListener("resize", scenery);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    save();
  } else {
    if (hiddenAt) resume(Math.floor((Date.now() - hiddenAt) / 1000));
    hiddenAt = 0;
    last = Date.now();
  }
});
window.addEventListener("pagehide", () => {
  if (!hiddenAt) save();
});
function battleRunning() {
  if (s.raid > 0) return page === -1;
  return [-1, 0, 1, 2, 4, 6, 7, 9, 10, 11, 13].includes(page);
}
setInterval(() => {
  if (!document.hidden && Date.now() - last >= 990) {
    last = Date.now();
    if (battleRunning()) {
      const previousLevel = s.level;
      tick();
      if (page === 13) {
        $("statSeconds").textContent = fmt(efficiency.seconds);
        $("liveStats").innerHTML = statisticsBody();
      }
      if ([0, 2, 10].includes(page) && previousLevel !== s.level) panel(page);
      else {
        hud();
        save();
      }
    }
  }
}, 100);
