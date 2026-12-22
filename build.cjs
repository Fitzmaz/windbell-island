const fs = require("node:fs");
const html = fs
  .readFileSync("index.html", "utf8")
  .replace(
    /<script src="(art|skills|combat|game)\.js"><\/script>/g,
    (_, name) =>
      "<script>\n" + fs.readFileSync(name + ".js", "utf8") + "\n</script>",
  );
fs.writeFileSync("windbell.html", html);

// This isolated build stays out of the published game and uses its own save.
function prepareMaxLevel() {
  document.title = "风铃岛 · Lv.60 本地测试";
  if (data) return;
  s.level = 60;
  s.zone = 5;
  s.gold = 100000;
  s.ore = 1000;
  s.scroll.fill(50);
  s.branch = 0;
  s.jobBranches.fill(0);
  s.trees = jobs.map(() => [-1, 0, 1].map((b) => recommended(60, b)));
  const gear = (d) => {
    if (!s.seen.includes(d.id)) s.seen.push(d.id);
    return { ...make(d, 3), a: 0, v: 2 };
  };
  for (let job = 0; job < jobs.length; job++) {
    const outfit = job === s.job ? s.wear : s.jobGear[job];
    for (const d of catalog) {
      if (d.z !== s.zone || (d.job >= 0 && d.job !== job)) continue;
      if (
        d.kind === "盾牌" ||
        d.kind === "治疗" ||
        (job === 0 && d.kind === "单手")
      ) {
        s.bag.push({ ...gear(d), lock: true });
      } else if (!outfit[d.p]) outfit[d.p] = gear(d);
    }
  }
  s.hp = statsFor(s.wear).hp;
}
const init = "let stat = recalc()";
if (!html.includes(init) || !html.includes('key = "bells-v1"')) {
  throw new Error("Check local test save isolation before rebuilding");
}
fs.writeFileSync(
  "windbell-max.html",
  html
    .replace('key = "bells-v1"', 'key = "bells-test-max-v1"')
    .replace(init, () => "(" + prepareMaxLevel.toString() + ")();\n" + init),
);
