// 职业顺序与 jobs 一致。每个分支保存完整方案，二转可向下补点。
const skillNames = [
  ["破甲斩", "回旋刃", "武器精通", "强健体魄", "迎击", "战斗意志"],
  ["星火印", "霜星扩散", "法杖精通", "星光护体", "星印共鸣", "奥术专注"],
  ["定弦箭", "贯风箭", "长弓精通", "轻盈步伐", "远瞄", "速射"],
];
const branchSkills = [
  [
    ["断峰斩", "裂地突进", "双手武器专精", "狂暴之心", "余势", "冲锋余震"],
    ["震盾击", "守阵回旋", "盾牌专精", "坚壁", "反震", "铁壁回春"],
  ],
  [
    ["雷火印", "天穹落雷", "雷霆精通", "蓄雷", "超载", "余电"],
    ["引星术", "双星结界", "星灵精通", "星光祝福", "回响", "星核脉冲"],
  ],
  [
    ["追风连射", "折返风矢", "风弦精通", "穿云", "顺风", "回旋加速"],
    ["合猎令", "分路围猎", "伙伴精通", "野性本能", "并肩", "围猎追击"],
  ],
];
const caps = [20, 20, 10, 10, 10, 10, 30, 30, 20, 20, 10, 10];
const requirements = [
  null,
  null,
  null,
  null,
  null,
  null,
  [0, 10],
  [1, 10],
  [2, 5],
  [5, 5],
  [7, 10],
  [7, 15],
];
const emptyBuild = () => ({
  points: Array(12).fill(0),
  original: [false, false],
});
function budget(level) {
  return [
    Math.max(0, Math.min(20, level - 9)) * 3,
    Math.max(0, level - 29) * 3,
  ];
}
function remaining(build, level) {
  const [first, second] = budget(level);
  const sum = (n, v) => n + v;
  const left = first - build.points.slice(0, 6).reduce(sum, 0);
  return [
    Math.max(0, left),
    second + Math.min(0, left) - build.points.slice(6).reduce(sum, 0),
  ];
}
function legal(build, level, branch) {
  if (
    (build?.configured !== undefined &&
      typeof build.configured !== "boolean") ||
    !Array.isArray(build?.points) ||
    build.points.length !== 12 ||
    !Array.isArray(build.original) ||
    build.original.length !== 2 ||
    !build.original.every((x) => typeof x === "boolean")
  )
    return false;
  return (
    build.points.every((v, i) => {
      const req = requirements[i];
      return (
        Number.isInteger(v) &&
        v >= 0 &&
        v <= caps[i] &&
        (!v || !req || (branch >= 0 && build.points[req[0]] >= req[1]))
      );
    }) && remaining(build, level)[1] >= 0
  );
}
function validPlans(row, level) {
  return (
    Array.isArray(row) &&
    row.length === 3 &&
    row.every((b, t) => legal(b, level, t - 1))
  );
}
function migrateTrees(v) {
  if (!v.trees)
    v.trees = Array.from({ length: 3 }, () => [
      emptyBuild(),
      emptyBuild(),
      emptyBuild(),
    ]);
  delete v.skills;
  delete v.sp;
}
// A deliberately reset branch must stay empty when selected again.
function initialPlan(role, branch) {
  const build = role.trees[branch + 1];
  return branch < 0 || build.configured || build.points.some(Boolean)
    ? build
    : role.trees[0];
}
function currentBuild(role = player) {
  return role.trees[role.branch + 1];
}
function skillLabel(j, b, i) {
  return i < 6 ? skillNames[j][i] : branchSkills[j][b][i - 6];
}
function recommended(level, branch) {
  const build = emptyBuild(),
    p = build.points;
  const fill = (i, goal) => {
    const reserve = remaining(build, level);
    p[i] += Math.min(goal - p[i], reserve[i < 6 ? 0 : 1]);
  };
  for (const [i, n] of [
    [1, 1],
    [0, 1],
    [1, 10],
    [0, 10],
    [2, 5],
    [5, 5],
    [1, 20],
    [2, 10],
    [4, 10],
    [5, 10],
  ])
    fill(i, n);
  if (branch >= 0)
    for (const [i, n] of [
      [7, 1],
      [6, 1],
      [7, 15],
      [10, 5],
      [11, 5],
      [7, 30],
      [6, 15],
      [8, 15],
      [9, 10],
      [10, 10],
      [11, 10],
      [6, 30],
    ])
      fill(i, n);
  return build;
}
const effects = [
  [
    "破甲 5 秒，受到伤害 +20%",
    "Lv.10 命中获盾，Lv.20 追加半伤旋斩",
    "残血目标伤害 ×1.5，保留破甲",
    "冲到最远命中点，失去旋斩护盾",
    "破甲并格挡下次攻击的 60%",
    "每命中一只，获得 3% 生命护盾",
  ],
  [
    "留下星印 6 秒",
    "Lv.10 跨层，Lv.15 冻结，Lv.20 击杀冰爆",
    "附加星印，学习蓄雷后积蓄电荷",
    "消耗电荷，对全屏落雷",
    "星灵追加 70% 伤害，保留星印",
    "脚下和另一层各释放一个星核",
  ],
  [
    "标记 6 秒，穿透触发额外伤害",
    "Lv.10 延长射程，Lv.20 每穿一只增伤 8%",
    "三箭集火，显示总倍率，末箭标记",
    "去程穿透，回程追加 85%",
    "标记并指挥伙伴追加 130%",
    "同层穿透，伙伴从另一层夹击",
  ],
];
function activeSpec(j, b, slot, build = currentBuild()) {
  const p = build.points;
  const advanced = b >= 0 && p[slot + 6] > 0 && !build.original[slot];
  const i = slot + (advanced ? 6 : 0),
    n = p[i];
  if (!n)
    return slot
      ? {
          name: "爆发",
          shape: "溅射",
          range: 32,
          count: 3,
          power: 140,
          cd: 10,
          slot,
        }
      : {
          name: "强击",
          shape: "单体",
          range: 240,
          count: 1,
          power: 200,
          cd: 3,
          slot,
        };
  const step = Math.floor(n / 5),
    tier = advanced ? b + 1 : 0;
  const id = tier * 2 + slot;
  const spec = [
    [
      ["近身", 34, 1, 200 + 2 * n, 3],
      [
        "环身",
        [36, 40, 48, 54, 60][step],
        3 + step,
        n === 1 ? 100 : 100 + 4 * n,
        n >= 15 ? 5 : 6,
      ],
      ["近身", 38, 1, 240 + 4 * n, 3],
      ["突进", 125, 5 + Math.floor(n / 10), 160 + 3 * n, 6],
      ["近身", 34, 1, 180 + 3 * n, 4],
      ["环身", 62, 6 + Math.floor(n / 10), 145 + 3 * n, 6],
    ],
    [
      ["锁定", 145, 1, 200 + 2 * n, 3],
      ["星环", n < 5 ? 48 : n < 10 ? 62 : 86, 3 + step, 95 + 4 * n, 7],
      ["锁定", 170, 1, 220 + 4 * n, 3],
      ["全屏", 240, 14, 155 + 3 * n, 15],
      ["锁定", 145, 1, 190 + 4 * n, 3],
      ["双星", 47, 6 + Math.floor(n / 10), 120 + 3 * n, 8],
    ],
    [
      ["锁定", 200, 1, 200 + 2 * n, 3],
      ["直线", n < 10 ? 142 : 185, Math.min(6, 3 + step), 100 + 4 * n, 5],
      ["锁定", 220, 1, 240 + 4 * n, 3],
      ["直线", 230, 6 + Math.floor(n / 10), 125 + 3 * n, 6],
      ["锁定", 200, 1, 180 + 3 * n, 4],
      ["分路", 190, 6 + Math.floor(n / 10), 130 + 3 * n, 7],
    ],
  ][j][id];
  let [shape, range, count, power, cd] = spec;
  if (advanced)
    power = Math.round(power * (1 + Math.max(0, p[slot] - 10) / 100));
  return {
    name: skillLabel(j, b, i),
    shape,
    range,
    count,
    power,
    cd,
    slot,
    n,
    id,
    advanced,
    effect: effects[j][id],
  };
}
function passiveText(j, b, i, n) {
  if (i === 2) return "攻击 +" + n * 2;
  if (i === 3)
    return ["生命 +" + n * 15, "受到伤害 −" + n + "%", "暴击 +" + n * 2 + "%"][
      j
    ];
  if (i === 4)
    return [
      "每第三次普攻拉近两只怪 " + (12 + n) + " 距离",
      "群攻引爆星印追加 " + (80 + n * 10) + "%，冷却 −1 秒",
      "距离 ≥80 增伤 " + n * 2 + "%",
    ][j];
  if (i === 5)
    return j === 1 ? "主动伤害 +" + n * 2 + "%" : "普攻速度 +" + n * 3 + "%";
  return [
    [
      [
        "双手剑攻击 +" + n * 2,
        "暴击 +" + n + "%",
        "突进击杀两只，断峰斩冷却 −" + (n * 3) / 10 + " 秒",
        "突进追加 " + n * 6 + "% 余震",
      ],
      [
        "持盾减伤 +" + n + "%",
        "生命 +" + n * 12,
        "护盾存在时每秒反震 " + n * 6 + "%，至多三只",
        "守阵回旋命中时恢复 " + n + "% 生命",
      ],
    ],
    [
      [
        "攻击 +" + n * 2,
        "最多三层电荷，每层落雷 +" + (5 + n) + "% 普攻伤害",
        "满电落雷额外增伤 " + n * 3 + "%",
        "落雷后雷火印冷却 −" + (n * 3) / 10 + " 秒",
      ],
      [
        "攻击 +" + n * 2,
        "生命 +" + n * 10,
        "结界命中恢复 " + n + "% 生命，圣典额外 +3%",
        "结界一秒后再造成 " + n * 10 + "% 伤害",
      ],
    ],
    [
      [
        "攻击 +" + n * 2,
        "暴击伤害 +" + n * 2 + "%",
        "折返命中三只，下次连射追加 " + n * 10 + "%",
        "折返命中三只，连射冷却 −" + (n * 3) / 10 + " 秒",
      ],
      [
        "伙伴伤害 +" + n * 3 + "%",
        "暴击 +" + n + "%",
        "每两秒伙伴攻击其他层，造成 " + (40 + n * 5) + "%",
        "围猎命中标记目标追加 " + n * 15 + "%",
      ],
    ],
  ][j][b][i - 8];
}
let draft,
  editJob,
  editBranch,
  showSecond,
  expanded = -1,
  repeatTimer;
function startDraft(branch = viewed.branch, second) {
  editJob = viewed.job;
  editBranch = branch;
  draft = structuredClone(initialPlan(viewed, branch));
  showSecond = second ?? (branch >= 0 && draft.points.some(Boolean));
  expanded = -1;
}
function draftChanged() {
  return (
    JSON.stringify(draft) !== JSON.stringify(initialPlan(viewed, editBranch))
  );
}
function discardDraft() {
  return ask("放弃加点", "尚未确认的技能加点将丢失。", "确认放弃");
}
async function switchDraft(branch) {
  if (branch === editBranch) return;
  if (draftChanged() && !(await discardDraft())) return;
  startDraft(branch);
  panel(2);
  $("sheet").scrollTop = 0;
}
function pointAllowed(i, amount) {
  const p = draft.points;
  p[i] += amount;
  const ok = legal(draft, s.level, editBranch);
  p[i] -= amount;
  return ok;
}
function adjust(i, amount) {
  if (page !== 2 || !pointAllowed(i, amount)) return stopRepeat();
  draft.points[i] += amount;
  if (
    i >= 6 &&
    i <= 7 &&
    (draft.points[i] === 0 || (amount > 0 && draft.points[i] === 1))
  )
    draft.original[i - 6] = false;
  panel(2);
}
function stopRepeat() {
  clearTimeout(repeatTimer);
}
document.addEventListener("pointerup", stopRepeat);
document.addEventListener("pointercancel", stopRepeat);
window.addEventListener("blur", stopRepeat);
function holdPoint(e, i, amount) {
  if (e.button !== 0) return;
  stopRepeat();
  function again() {
    if (page !== 2 || !pointAllowed(i, amount)) return;
    adjust(i, amount);
    repeatTimer = setTimeout(again, 105);
  }
  repeatTimer = setTimeout(again, 430);
}
function applyDraft(activate = false) {
  if (activate && (s.level < 30 || editBranch < 0)) return;
  if (!legal(draft, s.level, editBranch)) return;
  if (activate) viewed.branch = editBranch;
  draft.configured = true;
  viewed.trees[editBranch + 1] = structuredClone(draft);
  if (viewed === player && editBranch === player.branch) {
    refreshSkills();
    aim();
  }
  panel(2);
  toast(
    (activate ? "已转职 · " : "已保存 · ") +
      (branches[editJob][editBranch] || jobs[editJob]),
  );
}
function skillInfo(i, n) {
  if (!n) return "未学习";
  if (i !== 0 && i !== 1 && i !== 6 && i !== 7)
    return passiveText(editJob, editBranch, i, n);
  const copy = structuredClone(draft);
  copy.points[i] = n;
  copy.original[i % 6] = i < 6;
  const a = activeSpec(editJob, editBranch, i % 6, copy);
  return (
    a.power +
    "% · " +
    a.shape +
    (a.shape === "全屏" ? "" : " " + a.range) +
    " · " +
    a.count +
    " 只 · " +
    a.cd +
    " 秒"
  );
}
function skillRow(i) {
  const n = draft.points[i],
    req = requirements[i],
    active = i % 6 < 2;
  const locked = req && draft.points[req[0]] < req[1];
  const adjustBtn = (text, amount) =>
    '<button class="step" ' +
    (pointAllowed(i, amount) ? "" : "disabled") +
    ' onpointerdown="holdPoint(event,' +
    i +
    "," +
    amount +
    ')" onclick="adjust(' +
    i +
    "," +
    amount +
    ')">' +
    text +
    "</button>";
  const label = skillLabel(editJob, editBranch, i);
  let info = locked
    ? "需 " + skillLabel(editJob, editBranch, req[0]) + " Lv." + req[1]
    : skillInfo(i, n || 1);
  if (!locked && n === 0) info = "Lv.1　" + info;
  if (req && !locked && n)
    info += " · 需" + skillLabel(editJob, editBranch, req[0]) + req[1] + "级";
  let html =
    '<div class="talent"><button class="talentName" onclick="expanded=expanded===' +
    i +
    "?-1:" +
    i +
    ';panel(2)"><small>' +
    (["单体", "群攻"][i % 6] || "被动") +
    "</small> " +
    label +
    " " +
    (expanded === i ? "▴" : "▾") +
    "</button>" +
    adjustBtn("−", -1) +
    "<b>" +
    n +
    "/" +
    caps[i] +
    "</b>" +
    adjustBtn("＋", 1) +
    "</div><small>" +
    info +
    "</small>";
  if (n > 0 && n < caps[i])
    html +=
      '<br><small class="upgrade">下一级　' + skillInfo(i, n + 1) + "</small>";
  if (i >= 6 && active && n)
    html +=
      "<br>" +
      btn(
        draft.original[i - 6]
          ? "改用" + label
          : "改用" + skillNames[editJob][i - 6],
        "draft.original[" +
          (i - 6) +
          "]=!draft.original[" +
          (i - 6) +
          "];panel(2)",
        true,
      );
  if (expanded === i) {
    if (active)
      html +=
        "<p>" +
        effects[editJob][i < 6 ? i : 2 + 2 * editBranch + i - 6] +
        (i >= 6 ? "。前置技能超过 10 级后每级加成 1%。" : "") +
        "</p>";
    html +=
      '<div class="growth">' +
      Array.from(
        { length: caps[i] },
        (_, k) =>
          '<div class="' +
          (n === k + 1 ? "gold" : "") +
          '">Lv.' +
          (k + 1) +
          "　" +
          skillInfo(i, k + 1) +
          "</div>",
      ).join("") +
      "</div>";
  }
  return card(html);
}
function skillPanel() {
  const [a, b] = remaining(draft, s.level);
  const changing = editBranch >= 0 && editBranch !== viewed.branch;
  let t = "";
  if (s.level >= 30)
    t +=
      '<div class="branchTabs">' +
      branches[editJob]
        .map((j, k) => btn(j, "switchDraft(" + k + ")", editBranch !== k))
        .join("") +
      "</div>";
  if (s.level >= 30) {
    const label = viewed.branch < 0 ? "尚未二转" : "当前 · " + roleName(viewed);
    t += row(
      "<small>" + label + "</small>",
      changing
        ? btn(viewed.branch < 0 ? "确认二转" : "切换分支", "applyDraft(true)")
        : "<small>选择分支可预览加点</small>",
    );
    if (changing)
      t += "<small>转职时同时保存加点，原分支方案会保留。</small><br>";
  }
  t +=
    "<small>" +
    (viewed === player ? "出战角色" : "备用角色") +
    " · Lv.10 起每级 3 SP · 可免费重置</small>";
  if (s.level < 10)
    t += card("Lv.10 开放加点，当前使用强击和范围爆发。可点技能名预览成长。");
  t +=
    '<div class="branchTabs">' +
    btn(
      "一转 · " + a + " SP",
      "showSecond=false;expanded=-1;panel(2)",
      showSecond,
    ) +
    btn(
      "二转 · " + b + " SP",
      "showSecond=true;expanded=-1;panel(2)",
      !showSecond,
      editBranch < 0,
    ) +
    "</div>";
  const preview = [0, 1].map(
    (i) => activeSpec(editJob, editBranch, i, draft).name,
  );
  t +=
    '<div class="row"><small>生效预览</small><b>' +
    preview.join("　＋　") +
    "</b></div>";
  t += "<small>点名称看成长 · 长按加减 · 二转 SP 可补一转</small>";
  for (let k = 0; k < 6; k++) t += skillRow(k + (showSecond ? 6 : 0));
  t +=
    '<div class="skillActions">' +
    btn("重置", "draft=emptyBuild();panel(2)", true) +
    btn(
      "推荐",
      "draft=recommended(s.level,editBranch);panel(2)",
      true,
      s.level < 10,
    ) +
    btn("取消", "startDraft(editBranch,showSecond);panel(2)", true) +
    btn(
      changing ? "保存方案" : "确认加点",
      "applyDraft()",
      false,
      s.level < 10,
    ) +
    "</div>";
  return t;
}
