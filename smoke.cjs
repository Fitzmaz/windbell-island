const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(5000);
    await p.goto(pathToFileURL(__dirname + "/index.html").href);
    await p.evaluate(() => {
      for (let i = 0; i < 25; i++) tick();
    });
    for (const text of [
      "背包",
      "查看",
      "装备",
      "已穿戴格",
      "详情",
      "强化",
      "使用",
      "✕",
      "技能",
      "＋",
      "✕",
      "挑战首领",
    ]) {
      if (text === "已穿戴格") {
        await p
          .locator(".gear-grid button")
          .nth(await p.evaluate(() => Number(Object.keys(s.wear)[0])))
          .click();
        continue;
      }
      await p.getByText(text, { exact: true }).first().click();
    }
    assert.deepEqual(
      await p.evaluate(() => {
        for (let i = 0; i < 45; i++) tick();
        resume(28800);
        return [
          s.level,
          s.bag.length,
          Object.values(s.wear)[0].plus,
          s.skills[0],
          s.won[0],
        ];
      }),
      [17, 100, 1, 1, 0],
    );
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [s.level, s.bag.length]),
      [17, 100],
    );
    assert.deepEqual(
      await p.evaluate(() => {
        for (let i = 1; i < 6; i++) {
          travel(i);
          resume(28800);
        }
        return [s.level, s.zone, s.bag.length];
      }),
      [60, 5, 100],
    );
    // Import a pre-update save with a full bag and an advanced warrior.
    await p.evaluate(() => {
      const item = (id, base) => ({
        ...make(catalog[id], 1),
        base,
        a: 0,
        v: 1,
      });
      s.wear = { 0: item(0, 9), 1: item(6, 4) };
      s.bag = [
        item(0, 8),
        item(2, 55),
        item(0, 22),
        ...Array.from({ length: 97 }, () => item(7, 4)),
      ];
      s.job = 0;
      s.branch = 1;
      delete s.jobBranches;
      delete s.jobGear;
      save();
    });
    await p.reload();
    const click = async (text) =>
      p.getByText(text, { exact: true }).first().click();
    await click("角色");
    await click("法师");
    await p.getByRole("button", { name: /元素术士/ }).click();
    assert.deepEqual(
      await p.evaluate(() => [
        s.job,
        s.branch,
        s.bag.length,
        Object.keys(s.wear),
      ]),
      [1, 0, 100, ["1"]],
    );
    await click("战士");
    assert.deepEqual(
      await p.evaluate(() => [s.branch, s.wear[0].base]),
      [1, 9],
    );
    await p.locator(".gear-grid button").nth(0).click();
    assert.equal(await p.getByText("换上", { exact: true }).count(), 2);
    await click("换上");
    assert.deepEqual(
      await p.evaluate(() => [s.wear[0].base, s.bag.length]),
      [22, 100],
    );
    await click("法师");
    await p.locator(".gear-grid button").nth(0).click();
    await click("穿戴");
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        s.job,
        s.branch,
        s.wear[0].base,
        s.jobGear[0][0].base,
      ]),
      [1, 0, 55, 22],
    );
    assert.deepEqual(errors, []);
    console.log(
      "通过：装备、强化、技能、首领、离线收益、存档、等级上限、二转切换和推荐换装",
    );
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
