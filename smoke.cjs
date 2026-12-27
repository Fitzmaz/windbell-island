require("./build.cjs"); // Generate both standalone pages, including the local-only level 60 fixture.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    let p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(5000);
    await p.goto(pathToFileURL(__dirname + "/index.html").href);
    await p.evaluate(() => {
      for (let i = 0; i < 25; i++) {
        tick();
        advanceCombat(1000, Date.now());
      }
      s.level = 10;
      stat = recalc();
      s.bag = [make(catalog[0], 2)];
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
      "保存",
      "✕",
    ]) {
      if (text === "已穿戴格") {
        await p.locator(".gear-grid button").nth(0).click();
        continue;
      }
      await (text === "装备" ? p.locator("#sheet") : p)
        .getByText(text, { exact: true })
        .first()
        .click();
    }
    assert.deepEqual(
      await p.evaluate(() => {
        for (let i = 0; i < 45 && !s.won.includes(0); i++) {
          tick();
          advanceCombat(1000, Date.now());
        }
        // Move cooldown deadlines back by the simulated eight hours.
        for (let slot = 0; slot < cd.length; slot++) cd[slot] -= 28800000;
        resume(28800);
        return [
          s.level,
          s.bag.length > 37 && s.bag.length <= 1 + 12 * 62,
          Object.values(player.wear)[0].plus,
          currentBuild().points[0],
          s.won[0],
        ];
      }),
      [17, true, 1, 1, 0],
    );
    const firstBagSize = await p.evaluate(() => s.bag.length);
    await p.reload();
    assert.deepEqual(await p.evaluate(() => [s.level, s.bag.length]), [
      17,
      firstBagSize,
    ]);
    assert.deepEqual(
      await p.evaluate((firstBagSize) => {
        for (let i = 1; i < 6; i++) {
          travel(i);
          for (let slot = 0; slot < cd.length; slot++) cd[slot] -= 28800000;
          resume(28800);
        }
        return [
          s.level,
          s.zone,
          s.bag.length > firstBagSize && s.bag.length < 6 + 81 * 62,
        ];
      }, firstBagSize),
      [60, 5, true],
    );
    // Import a pre-update save with a full bag and an advanced warrior.
    await p.evaluate(() => {
      const item = (id, base) => ({
        ...make(catalog[id], 1),
        base,
        a: 0,
        v: 1,
      });
      s = { ...s, job: 0, branch: 1, wear: {} };
      delete s.characters;
      delete s.activeId;
      delete s.nextId;
      s.wear = { 0: item(0, 9), 1: item(6, 4) };
      s.bag = [
        item(0, 8),
        item(2, 55),
        item(0, 22),
        ...Array.from({ length: 97 }, () => item(7, 4)),
      ];
      s.scroll = [5, 3, 2, 1, 3, 2, 1, 0, 2, 1, 0, 0];
      s.filter = 5; // Keep the test fixture stable while the UI is open.
      s.zone = 0;
      s.skills = [1, 2, 3, 4, 5, 6, 7, 8];
      s.sp = 23;
      delete s.jobBranches;
      delete s.jobGear;
      delete s.gearVersion;
      save();
    });
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => s.scroll),
      [5, 5, 1, 3, 3, 0, 2, 1, 0],
    );
    const click = async (text) => {
      if (text.startsWith("‹ 返回")) {
        const back = p.locator("#sheet button").filter({ hasText: /返回/ });
        assert.equal(await back.count(), 1);
        assert.equal(
          await p.locator("#sheet h3 button:first-child").innerText(),
          text,
        );
      }
      await p.getByText(text, { exact: true }).first().click();
    };
    await click("角色");
    const member = (n, label) =>
      p.locator(".member").nth(n).getByText(label, { exact: true }).click();
    assert.equal(await p.locator(".member .branchTabs").count(), 0);
    await member(1, "技能");
    assert.equal(
      await p.locator("h3 .backList").evaluate((el) => {
        const style = getComputedStyle(el);
        return (
          style.borderStyle === "solid" &&
          style.backgroundImage !== "none" &&
          el.closest("h3").scrollWidth <= el.closest("h3").clientWidth
        );
      }),
      true,
    );
    await click("元素术士");
    await click("保存");
    await click("‹ 返回角色列表");
    assert.equal(
      await p.locator(".member").nth(1).locator(".identity b").innerText(),
      "元素术士",
    );
    assert.deepEqual(
      await p.evaluate(() => [
        player.job,
        player.branch,
        s.bag.length,
        Object.keys(player.wear),
      ]),
      [0, 1, 100, ["0", "1"]],
    );
    await member(0, "装备");
    assert.deepEqual(
      await p.evaluate(() => [player.branch, player.wear[0].base]),
      [1, 9],
    );
    await p.locator(".gear-grid button").nth(0).click();
    assert.equal(await p.getByText("换上", { exact: true }).count(), 2);
    await click("换上");
    assert.deepEqual(
      await p.evaluate(() => [player.wear[0].base, s.bag.length]),
      [22, 100],
    );
    await click("‹ 返回角色列表");
    await member(1, "装备");
    await p.locator(".gear-grid button").nth(0).click();
    await click("穿戴");
    assert.deepEqual(
      await p.evaluate(() => [
        player.job,
        player.wear[0].base,
        s.characters[1].wear[0].base,
      ]),
      [0, 22, 55],
    );
    if (process.env.VIEW_PREVIEW)
      await p.screenshot({ path: process.env.VIEW_PREVIEW });
    await p.locator('[data-part="0"]').click();
    await click("详情");
    assert.doesNotMatch(await p.locator("#sheet").innerText(), /升阶/);
    await click("强化");
    const forgeText = await p.locator("#sheet").innerText();
    assert.deepEqual(forgeText.match(/\d+%/g), ["100%", "70%", "15%"]);
    assert.doesNotMatch(forgeText, /升阶/);
    assert.match(forgeText, /Lv\.1 /);
    const kills = await p.evaluate(() => s.kills);
    await p.waitForFunction((n) => s.kills > n, kills);
    await click("使用");
    assert.deepEqual(
      await p.evaluate(() => [
        player.job,
        player.branch,
        player.wear[0].plus,
        s.characters[1].wear[0].plus,
      ]),
      [0, 1, 0, 1],
    );
    await click("‹ 返回详情");
    await click("‹ 返回对比");
    await click("‹ 返回装备");
    await click("‹ 返回角色列表");
    await member(1, "切换出战");
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        player.job,
        player.branch,
        player.wear[0].base,
        s.characters[0].wear[0].base,
      ]),
      [1, 0, 55, 22],
    );
    await click("角色");
    assert.equal(await p.locator(".member").count(), 3);
    assert.deepEqual(
      await p.evaluate(() =>
        Array.from(document.querySelectorAll(".member"), (b) =>
          b.innerText.includes("分"),
        ),
      ),
      [true, true, true],
    );
    if (process.env.GEAR_PREVIEW)
      await p.screenshot({ path: process.env.GEAR_PREVIEW });
    const checks = await p.evaluate(() => {
      const results = [];
      const check = (ok, msg) => {
        if (!ok) results.push(msg);
      };
      function item(p, kind, job = player.job) {
        const d = catalog.find(
          (d) =>
            d.z === 0 &&
            d.p === p &&
            d.job === job &&
            (!kind || d.kind === kind),
        );
        return { ...make(d, 1), a: 0, v: 1, base: 8 };
      }
      function put(o) {
        s.bag.push(o);
        selected = o;
        equip();
      }
      const before = gearScore(s.characters[0]);
      check(gearScore(s.characters[2]) === 0, "空配装评分");
      s.bag = [];
      panel(2);
      resetDraft();
      switchDraft(1);
      applyDraft();
      const attack = stat.atk;
      put(item(9, "输出"));
      check(stat.atk === attack + 9, "宝珠输出");
      panel(2);
      resetDraft();
      applyDraft();
      check(stat.atk === attack + 9, "未配点时不叠加旧分支倍率");
      panel(2);
      resetDraft();
      switchDraft(1);
      applyDraft();
      put(item(9, "治疗"));
      check(stat.a[16] === 8 && stat.atk === attack + 1, "圣典治疗");
      put(item(7, null, -1));
      put(item(8, null, -1));
      const mageScore = gearScore(s.characters[1]);
      check(before === gearScore(s.characters[0]), "其他职业评分不变");
      switchCharacter(0 + 1);
      check(
        !player.wear[7] &&
          !player.wear[8] &&
          canWear(item(7, null, -1)) &&
          canWear(item(8, null, -1)),
        "通用首饰独立",
      );
      check(!canWear(item(9, "盾牌")), "双手与盾互斥");
      put(item(0, "单手"));
      put(item(9, "盾牌"));
      check(stat.block === 0.25, "盾牌减伤");
      const two = item(0, "双手");
      s.bag = [two, ...Array.from({ length: 99 }, () => item(3))];
      selected = two;

      const expected = gearScore(s.characters[0]) + candidates(0)[0].delta;
      equip();
      check(
        !player.wear[9] &&
          s.bag.length === 101 &&
          gearScore(s.characters[0]) === expected,
        "自动卸盾与评分一致",
      );
      switchCharacter(2 + 1);
      check(
        catalog
          .filter((d) => d.p === 0 && d.job === 2)
          .every((d) => d.kind === "双手") && candidates(9).length === 0,
        "弓手双手",
      );
      check(
        catalog.filter((d) => d.p === 6).every((d) => d.set),
        "披风来源",
      );
      for (const job of [0, 1, 2]) {
        switchCharacter(job + 1);
        for (let p = 1; p <= 5; p++)
          for (const j of [0, 1, 2])
            check(canWear(item(p, null, j)) === (j === job), "职业护甲");
      }
      check(mageScore === gearScore(s.characters[1]), "换系评分稳定");
      switchCharacter(1 + 1);
      return results;
    });
    assert.deepEqual(checks, []);
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        player.wear[9].id,
        s.characters[0].wear[9] === undefined,
        gearScore(s.characters[2]),
      ]),
      [101, true, 0],
    );
    await p.locator("#settings").click();
    await click("−");
    await p.reload();
    assert.equal(await p.evaluate(() => s.keepCount), 2);
    const bagChecks = await p.evaluate(() => {
      const results = [];
      function check(ok, label) {
        if (!ok) results.push(label);
      }
      s.bag = [];
      s.filter = 0;
      const piece = (base, q = 1) => ({
        ...make(catalog[0], q),
        base,
        a: 0,
        v: 1,
      });
      const locked = { ...piece(1), lock: true },
        used = { ...piece(2), used: 1 };
      collect(locked);
      collect(used);
      for (let i = 0; i < 105; i++) collect(make(catalog[10], 3));
      const gold = s.gold,
        ore = s.ore;
      collect(piece(8, 4));
      collect(piece(17));
      collect(piece(14));
      collect(piece(7, 4));
      check(
        s.bag
          .filter((x) => x.id === 0 && !protectedGear(x))
          .map((x) => x.base)
          .join() === "17,14",
        "按评分淘汰",
      );
      check(s.ore === ore + 2 && s.gold === gold + 80, "分解收益");
      check(
        s.bag.includes(locked) && s.bag.includes(used) && s.bag.length === 109,
        "保护不占名额",
      );
      craft(2);
      check(s.bag.length === 110, "超百件制作");
      collect({ ...make(catalog[11], 1), lock: true });
      s.filter = 5;
      panel(1);
      return results;
    });
    assert.deepEqual(bagChecks, []);
    if (process.env.BAG_PREVIEW)
      await p.screenshot({ path: process.env.BAG_PREVIEW });
    for (const [key, value] of [
      ["职业", "0"],
      ["部位", "0"],
      ["等级", "0"],
      ["品质", "1"],
    ])
      await p.getByLabel(key, { exact: true }).selectOption(value);
    assert.equal(await p.locator("#sheet .card").count(), 4);
    await click("分解灰白 (2)");
    assert.equal(await p.locator("#sheet .card").count(), 2);
    await click("重置筛选");
    assert.equal(await p.locator("#sheet .card").count(), 60);
    await click("下一页");
    assert.equal(await p.locator("#sheet .card").count(), 49);
    await click("查看");
    assert.equal(await p.evaluate(() => selected === displayedBag[60]), true);
    await click("‹ 返回背包");
    await click("✕");
    await click("图鉴");
    await p.locator("#sheet").getByText("›", { exact: true }).click();
    for (const job of ["弓手", "法师", "战士"]) {
      await p.locator(".profession").getByText(job, { exact: true }).click();
      const entries = await p.locator("#sheet .card").allInnerTexts();
      assert.ok(
        entries.some((t) => t.includes("通用")) &&
          entries.some((t) => t.includes(job)),
      );
      assert.ok(entries.every((t) => t.includes("通用") || t.includes(job)));
    }
    assert.equal(await p.evaluate(() => player.job), 1);
    if (process.env.BOOK_PREVIEW)
      await p.screenshot({ path: process.env.BOOK_PREVIEW });
    const craftBtn = p.getByRole("button", { name: "制作 15" }).last();
    await craftBtn.scrollIntoViewIfNeeded();
    const offset = await p.evaluate(() => $("sheet").scrollTop);
    assert.ok(offset > 0);
    await craftBtn.click();
    await click("锁定");
    await click("‹ 返回制作");
    assert.deepEqual(
      await p.evaluate(() => [page, bookZone, bookJob, $("sheet").scrollTop]),
      [4, 1, 0, offset],
    );
    await craftBtn.click();
    await click("分解");
    assert.equal(await p.evaluate(() => page), 4);
    // Batch crafting: 全部 uses every material, fixed sizes are capped by it.
    const pressCraft = (label) =>
      p.evaluate((label) => {
        const before = s.bag.length;
        [...document.querySelectorAll("#sheet button")]
          .find((b) => b.textContent === label)
          .click();
        return [page, s.ore, crafted && crafted.n, s.bag.length - before];
      }, label);
    const pickBatch = (label) =>
      p.getByRole("button", { name: label, exact: true }).click();
    const setOre = (ore) =>
      p.evaluate((ore) => {
        s.ore = ore;
        panel(4);
      }, ore);
    await setOre(3000);
    await pickBatch("全部");
    await p
      .getByRole("button", { name: "制作 ×200 · 3000" })
      .last()
      .scrollIntoViewIfNeeded();
    assert.deepEqual(await pressCraft("制作 ×200 · 3000"), [14, 0, 200, 200]);
    const craftedId = await p.evaluate(() => selected.id);
    assert.match(
      await p.locator("#sheet .card").first().innerText(),
      /^制作总览[\s\u3000]*本次制作 200 件/,
    );
    assert.equal(
      await p
        .getByRole("button", { name: "再次制作 · 材料不足", exact: true })
        .isDisabled(),
      true,
    );
    // The result page lists every piece by score; 查看 opens the shared detail page.
    const rows = p
      .locator("#sheet")
      .getByRole("button", { name: "查看", exact: true });
    assert.equal(await rows.count(), 200);
    assert.equal(
      await p.evaluate(() => {
        const scores = [...document.querySelectorAll("#sheet .card")]
          .slice(1)
          .map((c) => Number(c.innerText.match(/(\d+) 分/)[1]));
        return (
          scores.length === 200 &&
          scores.every((v, i) => !i || scores[i - 1] >= v)
        );
      }),
      true,
    );
    await rows.nth(150).click();
    assert.equal(
      await p.evaluate(() => page === 6 && selected === crafted.items[150]),
      true,
    );
    assert.doesNotMatch(
      await p.locator("#sheet .card").first().innerText(),
      /制作完成/,
    );
    await click("‹ 返回制作完成");
    assert.equal(await p.evaluate(() => page), 14);
    // 分解 from the detail returns to the result page without settling the batch.
    await rows.nth(150).click();
    await click("分解");
    assert.deepEqual(
      await p.evaluate(() => [page, s.bag.includes(crafted.items[150])]),
      [14, false],
    );
    assert.equal(await rows.count(), 199);
    await click("‹ 返回制作");
    assert.match(
      await p.locator("#toast").innerText(),
      /^本次制作 200 件，已分解 \d+ 件较差的同名装备并获得金币和碎片$/,
    );
    const kept = await p.evaluate(
      (id) => s.bag.filter((o) => o.id === id && !o.lock).length,
      craftedId,
    );
    assert.ok(kept >= 1 && kept <= 70);
    await setOre(100);
    await p.evaluate(() => ($("sheet").scrollTop = 120));
    assert.deepEqual(await pressCraft("制作 ×6 · 90"), [14, 10, 6, 6]);
    // 再次制作 keeps the recipe and batch size and settles the previous batch.
    assert.equal(
      await p
        .getByRole("button", { name: "再次制作 · 材料不足", exact: true })
        .isDisabled(),
      true,
    );
    await p.evaluate(() => {
      s.ore = 100;
      panel(14);
    });
    const again = await p.evaluate(() => {
      const before = sold;
      [...document.querySelectorAll("#sheet button")]
        .find((b) => b.textContent === "再次制作 ×6 · 90")
        .click();
      return [page, crafted.n, sold - before, $("sheet").scrollTop, s.ore];
    });
    assert.equal(again[0], 14);
    assert.equal(again[1], 6);
    assert.ok(again[2] >= 0 && again[2] <= 6);
    assert.equal(again[3], 0);
    assert.equal(again[4], 10 + again[2]);
    await click("‹ 返回制作");
    assert.equal(await p.evaluate(() => $("sheet").scrollTop), 120);
    await setOre(10);
    assert.deepEqual(await pressCraft("制作 15"), [4, 10, null, 0]);
    await setOre(3000);
    await pickBatch("×10");
    assert.deepEqual(await pressCraft("制作 ×10 · 150"), [14, 2850, 10, 10]);
    await click("‹ 返回制作");
    await pickBatch("×1");
    assert.equal(await p.evaluate(() => craftBatch), 1);
    assert.ok(
      await p.getByRole("button", { name: "制作 15" }).last().isEnabled(),
    );
    assert.deepEqual(
      await p.evaluate(() => {
        const piece = (base, bonus) => ({
          ...make(catalog[2], 2),
          base,
          bonus,
          a: 0,
          v: 2,
          used: bonus ? 2 : 0,
          plus: bonus ? 2 : 0,
        });
        closePanel();
        player.wear[0] = piece(10, 6);
        s.bag = [piece(12, 0), piece(9, 9)];
        const list = candidates(0);
        panel(10);
        return [
          list[0].item.base,
          list[0].baseDelta > 0,
          list[0].delta < 0,
          player.wear[0].bonus,
        ];
      }),
      [12, true, true, 6],
    );
    await p.locator('[data-part="0"]').click();
    assert.match(await p.locator("#sheet").innerText(), /值得培养/);
    if (process.env.BOOK_PREVIEW)
      await p.screenshot({ path: "/tmp/compare-view.png" });
    await p.getByText("详情", { exact: true }).nth(1).click();
    await click("锁定");
    await click("强化");
    assert.equal(await p.getByText("‹ 返回对比", { exact: true }).count(), 0);
    await click("‹ 返回详情");
    assert.equal(await p.evaluate(() => page), 6);
    await click("‹ 返回对比");
    assert.equal(await p.evaluate(() => candidates(0)[0].item.lock), true);
    await p.evaluate(() => {
      s.scroll[0] = 1;
    });
    await click("强化");
    const backToDetails = p.getByText("‹ 返回详情", { exact: true });
    assert.equal(await backToDetails.count(), 0);
    await click("使用");
    assert.equal(await backToDetails.count(), 0);
    await click("‹ 返回对比");
    assert.equal(await p.evaluate(() => page), 9);
    await click("全部 · 按当前收益");
    assert.equal(await p.evaluate(() => candidates(0)[0].item.base), 9);
    const loopChecks = await p.evaluate(() => {
      const errors = [];
      const check = (test, label) => {
        if (!test) errors.push(label);
      };
      closePanel();
      s.filter = 0;
      s.keepCount = 2;
      s.bag = [];
      const base = (id, a, n, v = 1) => ({
        ...make(catalog[id], 2),
        base: n,
        a,
        v,
      });
      const spent = (o, plus = 0) => ({
        ...o,
        used: limit(def(o).p),
        plus,
        bonus: plus,
      });
      const wand = 2;
      const ring = catalog.find((d) => d.p === 8 && !d.set).id;
      for (const n of [70, 75, 80, 85]) storeGear(base(wand, 0, n));
      for (const n of [4, 1, 3]) storeGear(base(wand, 5, n));
      check(
        s.bag.filter((o) => o.a === 0).length === 2 &&
          s.bag.some((o) => o.a === 5 && o.base === 4),
        "寻宝保底",
      );
      const treasure = base(wand, 5, 2, 7);
      storeGear(treasure);
      storeGear(base(wand, 5, 10, 1));
      check(s.bag.includes(treasure), "低基础高寻宝保留");
      for (const n of [6, 1, 7, 2, 8]) storeGear(base(ring, 5, n));
      check(
        s.bag
          .filter((o) => o.id === ring)
          .map((o) => o.base)
          .join() === "6,7,8",
        "通用三件",
      );
      const locked = { ...spent(base(wand, 5, 1)), lock: true },
        partial = { ...base(wand, 5, 1), used: 1 },
        perfect = spent(base(wand, 5, 1), 7);
      for (const item of [locked, partial, perfect]) storeGear(item);
      check(
        [locked, partial, perfect].every((o) => s.bag.includes(o)),
        "锁定、强化中和完美成品保护",
      );
      const good = spent(base(wand, 5, 3), 5),
        bad = spent(base(wand, 5, 3));
      storeGear(good);
      check(s.bag.includes(good) && !storeGear(bad), "失败品按实际收益清理");
      const previous = s.bag.length;
      selected = { ...base(wand, 5, 1), used: 6 };
      s.bag.push(selected);
      panel(7);
      const original = Math.random;
      s.scroll[2] = 1;
      try {
        Math.random = () => 0.99;
        forge(2);
      } finally {
        Math.random = original;
      }
      const inspected = selected;
      storeGear(base(wand, 5, 1));
      check(
        s.bag.includes(inspected) && !rollsLeft(inspected),
        "最后失败仍能查看",
      );
      panel(6);
      panel(9);
      check(
        !s.bag.includes(inspected) && s.bag.length === previous,
        "退出详情后分解",
      );
      player.wear[0] = { ...base(wand, 0, 10), used: 7, plus: 7, bonus: 30 };
      const exhausted = spent(base(wand, 0, 16));
      s.bag = [exhausted];
      activePart = 0;
      compareBy = "baseDelta";
      panel(10);
      check(
        !$("sheet").querySelector('[data-part="0"]').innerText.includes("潜力"),
        "耗尽无潜力",
      );
      panel(9);
      check(
        candidates(0).length === 0 &&
          !$("sheet").innerText.includes("值得培养"),
        "可强化排除耗尽",
      );
      compareBy = "delta";
      panel(9);
      check(
        candidates(0)[0].item === exhausted &&
          !$("sheet").innerText.includes("值得培养"),
        "全部可穿戴",
      );
      s.bag = [spent(base(wand, 0, 45), 3)];
      compareBy = "baseDelta";
      panel(10);
      check(
        $("sheet")
          .querySelector('[data-part="0"]')
          .innerText.includes("现在换"),
        "耗尽成品可直接推荐穿戴",
      );
      return errors;
    });
    assert.deepEqual(loopChecks, []);
    await p.evaluate(() => localStorage.clear());
    await p.goto(pathToFileURL(__dirname + "/windbell.html").href);
    const mode = p.locator("#belt .auto");
    await mode.click();
    assert.equal(await mode.innerText(), "半自动");
    const semi = await p.evaluate(() => {
      spawn();
      cd.fill(0);
      s.hp = 30;
      s.gold = 100;
      mob.hp = 10000;
      mob.max = 10000;
      tick();
      advanceCombat(270, Date.now() + 270);
      hud();
      return [mob.hp < 10000, s.gold, ...cd];
    });
    assert.deepEqual(semi, [true, 100, 0, 0, 0]);
    await p.getByLabel("强击", { exact: true }).click();
    await p.waitForFunction(() => cd[0] > Date.now());
    const deadline = await p.evaluate(() => cd[0]);
    await mode.click();
    assert.equal(await mode.innerText(), "全自动");
    await p.evaluate(() => {
      s.hp = 20;
      mob.hp = 10000;
      combat.wait = 2;
      s.gold = 100;
      const now = Date.now();
      tick(now);
      hud();
    });
    await p.waitForFunction(() => cd[1] > Date.now());
    const full = await p.evaluate(() => {
      const now = Date.now();
      return [cd[0], cd[1] > now, cd[2] > now, s.gold, s.hp > 60];
    });
    assert.deepEqual(full, [deadline, true, true, 85, true]);
    const reading = () =>
      p.evaluate(() => [
        getComputedStyle(skillButtons[1], "::before").getPropertyValue(
          "--sweep",
        ),
        parseFloat(skillButtons[1].style.getPropertyValue("--elapsed")),
      ]);
    const start = await reading();
    await p.waitForTimeout(320);
    const later = await reading();
    assert.notEqual(start[0], later[0]);
    assert.ok(later[1] > start[1]);
    await p.evaluate(() => {
      const now = Date.now();
      cd[0] = now + 1100;
      cd[1] = now + 6800;
      cd[2] = now + 2400;
      hud();
    });
    if (process.env.AUTO_PREVIEW)
      await p.locator("#belt").screenshot({ path: process.env.AUTO_PREVIEW });
    await mode.click();
    assert.equal(await p.locator("#belt.automatic").count(), 0);
    await p.waitForFunction(() => !skillButtons[0].disabled);
    assert.equal(await p.locator(".skill span").first().innerText(), "");
    await p.reload();
    assert.equal(await mode.innerText(), "半自动");
    assert.equal(await p.locator(".skill").nth(1).isDisabled(), true);
    await p.locator("#settings").click();
    await p.evaluate(() => {
      s.filter = 0;
    }); // Remove the synthetic all-drops filter used by the equipment tests.
    const download = p.waitForEvent("download");
    await click("导出存档");
    const path = await (await download).path();
    const backup = JSON.parse(require("node:fs").readFileSync(path, "utf8"));
    await p.evaluate(() => {
      s.gold = 123456;
      save();
    });

    await p.evaluate((b) => readSave(JSON.stringify(b)), backup);

    const input = p.locator("#saveFile");
    await input.setInputFiles({
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          ...backup,
          state: { ...backup.state, bag: [{ id: -1 }] },
        }),
      ),
    });
    await p.waitForFunction(() =>
      document.getElementById("toast").innerText.includes("无效"),
    );
    assert.equal(await p.evaluate(() => s.gold), 123456);
    const cancelDialog = () => p.locator("#decision").getByText("取消").click();
    await input.setInputFiles(path);
    await cancelDialog();
    assert.equal(await p.evaluate(() => s.gold), 123456);
    await input.setInputFiles(path);
    await Promise.all([p.waitForEvent("load"), click("确认导入")]);
    assert.deepEqual(
      await p.evaluate(() => [
        s.gold,
        s.level,
        s.characters,
        s.activeId,
        s.bag,
      ]),
      ["gold", "level", "characters", "activeId", "bag"].map(
        (k) => backup.state[k],
      ),
    );
    const testTrees = await p.evaluate(() => {
      const failures = [];
      const check = (ok, msg) => {
        if (!ok) failures.push(msg);
      };
      const legacy = structuredClone(s);
      Object.assign(legacy, {
        job: player.job,
        branch: player.branch,
        wear: player.wear,
        jobGear: s.characters.map((r) => (r === player ? {} : r.wear)),
        jobBranches: s.characters.map((r) => r.branch),
        trees: s.characters.map((r) =>
          [-1, 0, 1].map((b) => (r.branch === b ? r.build : emptyBuild())),
        ),
      });
      for (const k of ["characters", "activeId", "nextId"]) delete legacy[k];
      const migrated = readSave(
        JSON.stringify({ format: "windbell-v2", state: legacy }),
      );
      check(
        JSON.stringify(migrated.characters) === JSON.stringify(s.characters) &&
          migrated.activeId === s.activeId,
        "二版迁移",
      );
      const v3 = structuredClone(s);
      for (const r of v3.characters) {
        r.trees = [-1, 0, 1].map((b) =>
          b === r.branch ? r.build : recommended(s.level, b),
        );
        delete r.build;
      }
      const converted = readSave(
        JSON.stringify({ format: "windbell-v3", state: v3 }),
      );
      check(
        JSON.stringify(converted.characters) === JSON.stringify(s.characters),
        "三版只保留生效分支",
      );
      delete legacy.trees;
      legacy.sp = 0;
      legacy.skills = Array(8).fill(1);
      check(
        readSave(
          JSON.stringify({ format: "windbell-v1", state: legacy }),
        ).characters.every((r) => legal(r.build, s.level, r.branch)),
        "旧版导入",
      );
      const bad = structuredClone(s);
      bad.characters[0].build.points[0] = 99;
      let rejected = false;
      try {
        readSave(JSON.stringify({ format: "windbell-v4", state: bad }));
      } catch {
        rejected = true;
      }
      check(rejected, "拒绝超额配点");
      for (let level = 1; level <= 60; level++) {
        for (let b = -1; b < 2; b++) {
          const build = recommended(level, b);
          check(legal(build, level, b), "推荐合法 " + level);
          if (level < 30 || b >= 0)
            check(
              remaining(build, level).every((n) => !n),
              "推荐用完 " + level,
            );
        }
      }
      s.level = 60;
      s.zone = 5;
      s.wave = 1;
      for (let j = 0; j < 3; j++)
        for (let b = 0; b < 2; b++) {
          switchCharacter(j + 1);
          panel(2);
          resetDraft();
          switchDraft(b);
          draft = recommended(60, b);
          applyDraft();
          const plan = currentBuild();
          check(remaining(plan, 60).join() === "0,0", "点数上限");
          const invalid = structuredClone(plan);
          invalid.points[1] = 9;
          check(!legal(invalid, 60, b), "前置校验");
          spawn();
          stat = recalc();
          check(enemies.length === 14, "满员刷新");
          check(actions[0].advanced && actions[1].advanced, "二转替换");
          plan.original[1] = true;
          refreshSkills();
          check(actions[1].name === skillNames[j][1], "切回原技能");
          plan.original[1] = false;
          refreshSkills();
          let hits = targets(actions[1]);
          if (j === 1 && b === 0)
            check(
              hits.length === 14 &&
                actions[1].cd === 10 &&
                actions[1].count === 15,
              "全屏",
            );
          if (j === 1 && b === 0) {
            const now = Date.now();
            const wasAuto = s.auto;
            s.auto = true;
            s.hp = stat.hp;
            cd.fill(0);
            check(shouldUseArea(hits), "满波放落雷");
            requestAttack(1, now, true);
            beginAttack(now);
            enemies = [(mob = hits.find((t) => !t.elite))];
            combat.wait = 10;
            advanceCombat(300, now + 300);
            check(
              !cd[1] && !skillPending(1) && !shouldUseArea([mob]),
              "前摇中只剩一只，保留群攻",
            );
            check(requestAttack(1, now + 300), "手动可对单怪放群攻");
            advanceCombat(300, now + 600);
            check(cd[1] > now + 600, "手动施法生效");
            cd.fill(0);
            spawn(true);
            check(shouldUseArea([mob]), "首领不留群攻");
            s.auto = wasAuto;
            spawn();
            hits = targets(actions[1]);
            check(shouldUseArea(hits), "新波可放群攻");
          }
          if (j === 0 || (j === 2 && b === 0))
            check(
              hits.every((t) => t.lane === stance.lane),
              "同层范围",
            );
          if (j === 2 && b === 1)
            check(
              hits.some((t) => t.lane !== stance.lane),
              "伙伴跨层",
            );
          const before = hits.map((t) => t.hp);
          strike(actions[1], Date.now());
          if (j === 2) advanceCombat(420, Date.now() + 420);
          check(
            hits.length > 0 && hits.every((t, i) => t.hp < before[i]),
            "群体命中",
          );
          if (j === 2 && b === 1) {
            check(!!fox?.attack, "伙伴扑击");
            drawFox(performance.now() + 400, 0.05);
            check(!fox.attack, "扑击完成");
          }
          if (j === 0 && b === 0) {
            const from = stance.x;
            advanceMotion(0.04);
            check(Math.abs(stance.x - from) > walkSpeed * 0.04, "突进快速移动");
          }
          for (let i = 0; i < 8; i++) {
            advanceCombat(1000, Date.now() + i * 1000);
            tick(Date.now() + i * 1000);
          }
          spawn();
          if (j !== 1) {
            stance = { x: 120, lane: 0, dir: 1 };
            const near = makeEnemy({ x: 106, lane: 0 });
            enemies = [near];
            if (j === 0)
              enemies.push(makeEnemy({ x: 200, lane: 0 }, false, true));
            mob = enemies.at(-1);
            aim();
            advanceMotion(0.2);
            if (j === 0)
              check(
                mob === near && stance.x === 120 && stance.dir === -1,
                "近战原地转身",
              );
            else check(stance.x !== 120, "弓手走位");
            spawn();
          }
          const start = stance.x;
          enemies = [makeEnemy({ x: 220, lane: 0 })];
          aim();
          check(stance.x === start, "选敌不瞬移");
          advanceMotion(0.1);
          check(
            Math.abs(stance.x - start) <= walkSpeed * 0.1 + 1e-6,
            "限制步行速度",
          );
          enemies = [makeEnemy({ x: 42, lane: 1 })];
          aim();
          advanceMotion(4);
          check(stance.lane === 1, "到达左平台");
          enemies = [makeEnemy({ x: 200, lane: 2 })];
          aim();
          advanceMotion(0.1);
          check(!strike(null, Date.now()), "跨层不隔空普攻");
          advanceMotion(4);
          check(stance.lane === 2 && !jump, "跳到右平台");
        }
      switchCharacter(1);
      panel(2);
      resetDraft();
      draft = recommended(60, 0);
      applyDraft();
      closePanel();
      return failures;
    });
    assert.deepEqual(testTrees, []);
    await click("技能");
    const checkActions = async (disabled) => {
      for (const label of ["保存", "取消"])
        assert.equal(
          await p
            .locator(".skillActions")
            .getByText(label, { exact: true })
            .isDisabled(),
          disabled,
        );
    };
    await checkActions(true);
    assert.equal(await p.locator(".backList").count(), 0);
    assert.ok(await p.getByText("盾卫骑士", { exact: true }).isDisabled());
    await click("重置");
    await checkActions(false);
    assert.equal(await p.evaluate(() => currentBuild().points[7]), 30);
    await click("盾卫骑士");
    await click("取消");
    await checkActions(true);
    assert.deepEqual(
      await p.evaluate(() => [editBranch, draft.points[7]]),
      [0, 30],
    );
    await click("重置");
    await click("推荐");
    await checkActions(true);
    await click("重置");
    await click("盾卫骑士");
    await click("＋");
    assert.equal(await p.evaluate(() => player.branch), 0);
    await click("保存");
    await checkActions(true);
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        player.branch,
        player.build.points[0],
        player.build.points[7],
        s.characters[2].build.points[7],
        s.characters.some((r) => "trees" in r),
      ]),
      [1, 1, 0, 30, false],
    );
    await click("技能");
    await click("重置");
    assert.deepEqual(
      await p.evaluate(() => [editBranch, draft.points[0], player.branch]),
      [0, 0, 1],
    );
    await click("保存");
    await checkActions(true);
    await click("＋");
    await checkActions(false);
    await click("−");
    await checkActions(true);
    await p.getByRole("button", { name: /一转 ·/ }).click();
    await p.locator(".talentName").first().click();
    assert.equal(await p.locator(".growth div").count(), 20);
    await p.locator(".talentName").first().click();
    const plus = await p.getByText("＋", { exact: true }).first().boundingBox();
    await p.mouse.move(plus.x + plus.width / 2, plus.y + plus.height / 2);
    await p.mouse.down();
    await p.waitForFunction(() => draft.points[0] >= 3);
    await p.mouse.up();
    const held = await p.evaluate(() => draft.points[0]);
    await p.waitForTimeout(250);
    assert.equal(await p.evaluate(() => draft.points[0]), held);
    await click("取消");
    assert.equal(await p.evaluate(() => draft.points[0]), 0);
    await p.evaluate(() => {
      panel(2);
      resetDraft();
      draft = recommended(60, 0);
      applyDraft();
      closePanel();
      panel(2);
    });
    if (process.env.SKILL_PREVIEW)
      await p.screenshot({ path: process.env.SKILL_PREVIEW });
    await p.goto(pathToFileURL(__dirname + "/windbell-max.html").href);
    assert.deepEqual(await p.locator("#nav button").allTextContents(), [
      "角色",
      "装备",
      "技能",
      "背包",
      "图鉴",
    ]);
    await p.locator("#place").click();
    assert.equal(await p.evaluate(() => page), 3);
    await click("✕");
    await click("角色");
    await click("✕");
    await click("装备");
    assert.equal(await p.locator(".backList").count(), 0);
    await click("✕");
    await click("角色");
    await click("＋ 新增角色");
    await click("‹ 返回角色列表");
    await click("＋ 新增角色");
    await p.locator(".createRole").first().click();
    assert.equal(await p.locator(".member").count(), 4);
    const scrollBefore = await p
      .locator("#sheet")
      .evaluate((el) => el.scrollTop);
    await member(3, "技能");
    await click("狂刃战士");

    assert.equal(await p.locator(".profession").count(), 0);
    assert.deepEqual(
      await p.evaluate(() => [
        s.level,
        s.activeId,
        currentBuild().points[7],
        draft.points[7],
      ]),
      [60, 1, 30, 0],
    );
    await click("＋");
    await click("‹ 返回角色列表");
    if (process.env.CONFIRM_PREVIEW)
      await p.screenshot({ path: process.env.CONFIRM_PREVIEW });
    await cancelDialog();
    assert.equal(await p.evaluate(() => draft.points[0]), 1);
    await click("保存");
    await click("‹ 返回角色列表");
    assert.equal(
      await p.locator("#sheet").evaluate((el) => el.scrollTop),
      scrollBefore,
    );
    await member(3, "装备");
    assert.equal(await p.locator(".profession").count(), 0);
    await p.locator('[data-part="0"]').click();
    await click("穿戴");
    await click("‹ 返回角色列表");
    await member(3, "切换出战");
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        s.activeId,
        def(player.wear[0]).kind,
        currentBuild().points[0],
        currentBuild().points[7],
        currentBuild(s.characters[0]).points[7],
        def(s.characters[0].wear[0]).kind,
      ]),
      [4, "单手", 1, 0, 30, "双手"],
    );
    await click("角色");
    await member(3, "删除");
    await cancelDialog();
    assert.equal(await p.locator(".member").count(), 4);
    for (const n of [3, 2, 1]) {
      await member(n, "删除");
      await click("确认删除");
      await p.locator(".member").nth(n).waitFor({ state: "detached" });
      assert.equal(await p.locator(".member").count(), n);
    }
    assert.ok(await p.getByText("删除", { exact: true }).isDisabled());
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        s.activeId,
        s.characters.length,
        currentBuild().points[7],
        s.bag.some((o) => def(o).job === 0 && def(o).kind === "单手" && o.lock),
      ]),
      [1, 1, 30, true],
    );
    await p.evaluate(() => {
      s.level = 60;
      player.job = 2;
      player.branch = 1;
      player.build = recommended(60, 1);
      spawn();
      hud();
    });
    await p.waitForFunction(() => !!fox);
    if (process.env.PET_PREVIEW)
      await p.screenshot({ path: process.env.PET_PREVIEW });
    const sequence = await p.evaluate(() => {
      player.job = 0;
      stat = recalc();
      spawn(true);
      s.auto = true;
      cd.fill(0);
      mob.hp = mob.max = 1000000;
      const now = Date.now();
      const hits = [];
      tick(now);
      let time = 0;
      for (const dt of [119, 1, 329, 1, 439, 1, 260]) {
        time += dt;
        const hp = mob.hp;
        advanceCombat(dt, now + time);
        if (mob.hp < hp) hits.push(time);
      }
      const finished = !combat.attack && !combat.queue.length;
      spawn(true);
      s.auto = false;
      cd.fill(0);
      mob.hp = mob.max = 1000000;
      const manual = useSkill(0, now) && !useSkill(0, now) && useSkill(1, now);
      advanceCombat(180, now + 180);
      const pending = cd[0] > now && !cd[1] && skillPending(1);
      advanceCombat(440, now + 620);
      const landed = cd[1] > now;
      refreshSkills();
      return [
        hits,
        finished,
        manual,
        pending,
        landed,
        !combat.attack && !combat.queue.length,
      ];
    });
    assert.deepEqual(sequence, [[120, 450, 890], true, true, true, true, true]);
    const flightChecks = await p.evaluate(() => {
      player.job = 2;
      player.branch = 0;
      player.build = recommended(60, 0);
      stat = recalc();
      s.auto = false;
      const now = Date.now();
      const results = [];
      for (const dir of [1, -1]) {
        spawn();
        damageStacks.length = 0;
        const x = dir === 1 ? 20 : 220;
        stance = { x, lane: 0, dir };
        destination = { ...stance };
        enemies = [40, 95, 155].map((d, id) =>
          makeEnemy({ x: x + dir * d, id, lane: 0 }),
        );
        mob = enemies[0];
        for (const m of enemies) m.hp = m.max = 1e6;
        const victims = enemies.slice();
        strike(actions[1], now);
        const shot = combat.shots[0];
        const order = [];
        let elapsed = 0;
        while (elapsed < shot.duration) {
          const before = victims.map((m) => m.hp);
          advanceCombat(1, now + ++elapsed);
          victims.forEach((m, i) => {
            if (m.hp < before[i]) order.push(i);
          });
          if (elapsed === 100 || elapsed === shot.duration - 100) drawArrows();
        }
        results.push([
          order,
          damageStacks.map((s) => s.rows.length),
          combat.shots.length,
        ]);
      }
      spawn();
      enemies = [makeEnemy({ lane: 0, x: 120, id: 1 })];
      mob = enemies[0];
      mob.hp = 1;
      stance = { lane: 0, x: 20, dir: 1 };
      destination = { ...stance };
      const kills = s.kills;
      strike(actions[1], now);
      const { flight, duration } = combat.shots[0];
      advanceCombat(flight, now + flight);
      const fresh = makeEnemy({ x: 120, lane: 0, id: 1 });
      enemies = [fresh];
      mob = fresh;
      advanceCombat(duration - flight, now + duration);
      return [results, s.kills - kills, fresh.hp === fresh.max];
    });
    const pass = [[0, 1, 2, 2, 1, 0], [2, 2, 2], 0];
    assert.deepEqual(flightChecks, [[pass, pass], 1, true]);
    const floatingHits = await p.evaluate(() => {
      damageStacks.length = 0;
      player.branch = 0;
      player.build = recommended(60, 0);
      spawn(true);
      mob.hp = mob.max = 1000000;
      strike(actions[0], Date.now());
      const { flight } = combat.shots[0];
      advanceCombat(flight, Date.now() + flight);
      const start = damageStacks[0].start;
      const first = damageLayout(start).length;
      advanceCombat(160, Date.now() + flight + 160);
      const arrows = damageLayout(start + 200);
      const stacked =
        rowStep < glyphHeight &&
        rowStep >= glyphHeight - 2 &&
        arrows[0].y === ledges[mob.lane][2] - 74 &&
        arrows.every(
          ({ x, y }, i) => x === arrows[0].x && y === arrows[0].y - i * rowStep,
        );
      damageLayout(start + damageLife + 200);
      s.wave = 1;
      spawn();
      const now = start + 1000;
      for (const target of enemies) addDamageRow(target, 1234, true, now);
      addDamageRow(makeEnemy(enemies[0]), 987, false, now);
      const all = damageLayout(now + 200);
      const anchored = all.every(({ x, y, row }, i) => {
        const m = enemies[i % enemies.length];
        const half = Math.ceil(row.width / 2);
        return (
          x === clamp(m.x, half, 240 - half) && y === ledges[m.lane][2] - 43
        );
      });
      return [
        first,
        arrows.length,
        stacked,
        all.length,
        anchored,
        damageLayout(now + damageLife).length,
      ];
    });
    assert.deepEqual(floatingHits, [1, 3, true, 15, true, 0]);
    const wards = await p.evaluate(() => {
      player.job = 1;
      player.branch = 1;
      player.build = recommended(60, 1);
      s.zone = 5;
      s.auto = false;
      spawn();
      stat = recalc();
      const expected = targets(actions[1]);
      for (const m of enemies) m.hp = m.max = 1000000;
      strike(actions[1], Date.now());
      const ward = castEffects[0];
      const [local, remote] = ward.centers;
      const match =
        local.x === stance.x &&
        local.lane === stance.lane &&
        remote.lane !== stance.lane &&
        expected.every((m) =>
          ward.centers.some(
            (center) => distance(m, center) <= actions[1].range,
          ),
        );
      const victim = expected.find((m) => m.lane === remote.lane);
      const hp = victim.hp;
      drawCast(ward.start + 600);
      const visible = castEffects.includes(ward);
      advanceCombat(999, Date.now() + 999);
      const waiting = victim.hp === hp;
      // Simulate the frame timestamp preceding the pulse handler by 1 ms.
      ward.start = performance.now() - 1000;
      advanceCombat(1, Date.now() + 1000);
      const pulse = waiting && victim.hp < hp && ward.pulseAt !== undefined;
      const pulseTime = ward.start + ward.pulseAt;
      drawCast(pulseTime - 1);
      drawCast(pulseTime + 16);
      drawCast(ward.start + ward.duration + 1);
      const ended = !castEffects.includes(ward);
      spawn(true);
      mob.hp = mob.max = 1000000;
      strike(actions[1], Date.now());
      drawCast(performance.now() + 300);
      return [match, visible, pulse, ended, castEffects[0].centers.length];
    });
    assert.deepEqual(wards, [true, true, true, true, 1]);
    p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(5000);
    await p.goto(pathToFileURL(__dirname + "/windbell-max.html").href);
    await p.locator("#place").click();
    assert.doesNotMatch(
      await p.locator("#sheet").innerText(),
      /统计|每小时|击败怪物/,
    );
    await click("困难");
    assert.match(await p.locator("#sheet").innerText(), /2-2 落霞林地/);
    assert.doesNotMatch(
      await p.locator("#sheet").innerText(),
      /重置统计|每小时/,
    );
    assert.equal(
      await p.getByText("噩梦 🔒", { exact: true }).isDisabled(),
      true,
    );
    await p.getByText("掉落", { exact: true }).nth(1).click();
    assert.match(
      await p.locator("#sheet").innerText(),
      /高概率 [◇✓] Lv[.]60 星辉重剑/,
    );
    await click("前往挂机");
    assert.deepEqual(await p.evaluate(() => [s.zone, s.world]), [1, 1]);
    await p.setViewportSize({ width: 320, height: 640 });
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    assert.equal(
      await p.evaluate(() => {
        const el = $("place"),
          rect = el.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        return (
          el.textContent.includes("2-2 落霞林地 · 困难") &&
          range.getBoundingClientRect().height < rect.height &&
          el.scrollWidth <= el.clientWidth &&
          rect.right <= el.nextElementSibling.getBoundingClientRect().left
        );
      }),
      true,
    );
    await click("统计");
    await p.waitForFunction(() => efficiency.seconds >= 1);
    assert.match(await p.locator("#liveStats").innerText(), /每小时击杀/);
    await click("重置统计");
    assert.equal(await p.evaluate(() => efficiency.kills), 0);
    await click("✕");
    const fields = await p.evaluate(() => {
      const results = [];
      for (let k = 0; k < 6; k++) {
        travel(k);
        const left = enemies[0].x;
        if (k === 0) {
          for (const lane of [0, 1, 2]) {
            const pack = enemies.filter((m) => m.lane === lane);
            if (
              pack.length !== 5 ||
              ledges[lane][2] !== ground - heightOf[lane]
            )
              throw new Error("平台层高");
          }
          stance = { x: 43, lane: 1, dir: 1 };
          const piercing = targets({
            id: 3,
            shape: "直线",
            range: 230,
            count: 10,
          });
          if (piercing.length !== 5 || piercing.some((m) => m.lane !== 1))
            throw new Error("穿透只命中同层");
          stance.x = 120;
          const area = targets({ id: 5, shape: "环身", range: 62, count: 12 });
          if (
            new Set(area.map((m) => m.lane)).size !== 3 ||
            heroHeight() !== heightOf[stance.lane]
          )
            throw new Error("三层范围命中");
        }
        if (k === 3) {
          if (player.job !== 0 || destination.x !== 120)
            throw new Error("战士应在中间等怪");
          advanceCombat(5000, Date.now());
          if (stance.x !== 120 || new Set(enemies.map((m) => m.x)).size !== 2)
            throw new Error("夹攻怪物未重叠");
        }
        results.push([
          ledges.length,
          enemies.length,
          enemies.filter((m) => m.elite).length,
          enemies[0].x > left,
        ]);
        if (
          !enemies.every(
            (m) =>
              m.x >= bounds[m.lane][0] &&
              m.x <= bounds[m.lane][1] &&
              ledges[m.lane][2] === ground - heightOf[m.lane],
          )
        )
          throw new Error("平台坐标不匹配");
      }
      travel(1);
      return results;
    });
    assert.deepEqual(fields, [
      [3, 15, 0, false],
      [1, 12, 0, false],
      [4, 11, 0, false],
      [1, 8, 0, true],
      [2, 7, 3, false],
      [1, 3, 1, false],
    ]);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator("#place").click();
    await p.getByText("前往", { exact: true }).last().click();
    await p.locator("#place").click();
    await click("挑战第 1 层");
    assert.deepEqual(await p.evaluate(() => [s.world, s.raid, randomTerrain]), [
      1,
      1,
      true,
    ]);
    await p.evaluate(() => {
      const check = (ok, label) => {
        if (!ok) throw new Error(label);
      };
      const reload = (v) =>
        readSave(JSON.stringify({ format: "windbell-v4", state: v }));
      const old = structuredClone(s);
      for (const k of ["world", "towers", "bosses", "elites", "shards"])
        delete old[k];
      old.legacyTower = { best: 30, dust: 210, ranks: parts.map(() => 29) };
      old.best = 30;
      old.dust = 210;
      old.slotRanks = parts.map(() => 29);
      const restored = reload(old);
      check(
        restored.world === 0 &&
          !("legacyTower" in restored) &&
          !("best" in restored) &&
          !("dust" in restored) &&
          !restored.slotRanks &&
          restored.towers[1] === 0,
        "清除旧塔纪念",
      );
      const clear = () => {
        for (const m of enemies) m.hp = 0;
        settle();
      };
      clear();
      round = towerTime;
      tick();
      check(
        s.raid < 0 && checkpoint() === 2 && !randomTerrain,
        "超时与逐层进度",
      );
      startTower();
      cd.fill(0);
      resume(600);
      check(
        s.raid === -1 &&
          s.towers[1] === 1 &&
          efficiency.seconds === 600 &&
          efficiency.gear &&
          efficiency.target &&
          s.bosses[5] > 0 &&
          s.shards[0] > 0,
        "离线结算与效率",
      );
      closePanel();
      startTower();
      for (let n = 2; n <= 10; n++) {
        check(s.raid === n && boss === (n === 10), "关卡 " + n);
        if (n === 5)
          check(
            enemies.every((m) => m.elite),
            "精英层",
          );
        if (n === 9) check(!worldOpen(2), "通关前锁定噩梦");
        clear();
      }
      check(s.raid < 0 && s.towers[1] === 10 && worldOpen(2), "噩梦解锁");
      const oldOre = s.ore;
      travel(1, 2);
      check($("place").textContent.includes("2-3 落霞林地"), "噩梦编号");
      cd.fill(0);
      resume(900);
      closePanel();
      check(
        s.ore === oldOre && s.shards[1] > 0 && efficiency.target > 0,
        "分世界材料及定向掉落",
      );
      const loot = s.bag.filter((o) => gearWorld(def(o)) === 2);
      check(
        loot.length &&
          loot.every(
            (o) =>
              o.a !== o.a2 &&
              o.v2 &&
              allowedAffix(def(o), o.a) &&
              allowedAffix(def(o), o.a2),
          ),
        "双词条",
      );
      const weapon = catalog.find(
        (d) => d.z === 7 && d.job === 0 && d.kind === "双手",
      );
      const piece = { ...make(weapon, 4), a: 0, v: 7, a2: 10, v2: 7 };
      const single = { ...piece, a2: undefined };
      check(
        gearLevel(weapon) === 70 &&
          canWear(piece) &&
          statsFor({ 0: piece }).atk - statsFor({ 0: single }).atk === 14,
        "双词条实装",
      );
      const bad = structuredClone(s);
      bad.bag.push({ ...piece, a2: 0 });
      let rejected = false;
      try {
        reload(bad);
      } catch {
        rejected = true;
      }
      check(rejected, "导入拦截重复词条");
      s.shards[1] = 100;
      craft(weapon.id);
      check(s.shards[1] === 55 && selected.a2 !== undefined, "噩梦制作");
      craftBatch = 10;
      s.shards[1] = 100;
      craft(weapon.id);
      check(s.shards[1] === 10 && crafted.n === 2, "噩梦批量制作");
      craftBatch = 1;
      closePanel();
      s.bosses.fill(0);
      s.elites.fill(0);
      travel(1, 1);
      cd.fill(0);
      resume(28800);
      closePanel();
      check(
        relicProgress(0).open &&
          relicProgress(8).open &&
          s.bosses[1] > 8 &&
          report.includes("回风之羽"),
        "真实离线战斗解锁遗物",
      );
      check(
        s.bag
          .filter((o) => gearWorld(def(o)) === 1)
          .every((o) => !o.v2 && allowedAffix(def(o), o.a)),
        "困难词条",
      );
      s.bosses.fill(8);
      s.elites.fill(30);
      travel(1, 2);
      startTower();
      for (let n = 1; n <= 10; n++) clear();
      check(s.towers[2] === 10 && s.raid < 0, "噩梦通关");
      travel(0, 0);
      for (const expected of [1, 2, 3, 4, 5, 1]) {
        check(s.wave === expected && boss === (expected === 5), "自动波次");
        clear();
      }
      const comboStats = statsFor({});
      const before = rating(comboStats);
      comboStats.a[9] = 10;
      const expected =
        (comboStats.atk + comboStats.a[15]) *
        (1 + ((8 + comboStats.a[2]) / 100) * (0.6 + comboStats.a[14] / 100)) *
        0.5;
      check(Math.abs(expected - rating(comboStats) + before) < 1, "连击评分");
      save();
    });
    await click("装备");
    await click("职业遗物");
    await click("佩戴");
    assert.equal(await p.evaluate(() => activeRelic()), 0);
    await click("‹ 返回装备");
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        s.towers,
        activeRelic(),
        s.characters[1].relic ?? -1,
      ]),
      [[0, 10, 10], 0, -1],
    );
    await p.evaluate(() => {
      const check = (ok, label) => {
        if (!ok) throw new Error(label);
      };
      const now = Date.now();
      for (let id = 0; id < 12; id++) {
        player = viewed = s.characters[Math.floor(id / 4)];
        player.branch = Math.floor(id / 2) % 2;
        player.build = recommended(60, player.branch);
        delete player.relic;
        stat = recalc();
        equipRelic(id);
        closePanel();
        check(activeRelic() === id, "遗物佩戴 " + id);
        cd.fill(0);
        s.hp = stat.hp;
        s.auto = false;
        spawn(![4, 6].includes(id));
        for (const m of enemies) m.hp = m.max = 1e7;
        const target = mob;
        if (id === 0) target.hp = 1;
        if (id === 4 || id === 5) target.mark = 6;
        if (id === 2 || id === 3) {
          combat.shield = id === 2 ? 1 : 1000;
          combat.until = 5;
          round = 1;
          tick(now);
          check(target.hp < target.max, "护盾遗物 " + id);
        } else if (id >= 10) {
          round = 1;
          tick(now);
          check(target.hp < target.max, "飞狐 " + id);
        } else {
          const slot = [5, 9].includes(id) ? 0 : 1;
          check(strike(actions[slot], now), "遗物施法 " + id);
          if (id === 0) check(cd[1] === now, "刷新突进");
          if (id === 1) check(!dash, "原地连斩");
          if (id === 4)
            check(
              enemies.some((m) => m !== target && m.mark > 0),
              "传播星印",
            );
          if (id === 5) check(target.hp < target.max, "引爆");
          if (id === 6) check(twinCenters(80).length === 3, "三星");
          if (id === 7) check(targets(actions[1]).length === 1, "孤星");
          if (id === 8 || id === 9) {
            const shot = combat.shots[0];
            check(shot.hits.length === (id === 8 ? 4 : 5), "飞行段数 " + id);
            advanceCombat(shot.duration, now + shot.duration);
            check(!combat.shots.length, "弹道结束");
          }
        }
      }
    });
    assert.deepEqual(errors, []);
    console.log(
      "通过：窄屏地图标题、独立统计、批量制作、高难度六区布局、词条保底、失败品择优、背包分页、可强化候选、世界切换、双词条、定向掉落、效率统计、十二遗物、进阶塔、自动波次首领、旧档迁移、连击评分、折返风矢双向穿透和击杀去重、双星结界和星核脉冲、连射伤害逐行上叠、群攻数字固定、攻击前后摇与手动排队、伙伴扑击、行走、跳跃、突进、角色增删、同职业切换、共享背包、装备、强化、技能、首领、离线收益、存档、等级上限、职业配装、武器互斥、整套评分、后台强化、卷轴迁移、背包保留数量、评分淘汰、筛选、职业图鉴、制作返回、双重评分、自动战斗、冷却动画、存档导入导出、错误文件保护、六分支技能、长按加点、洗点和前置校验",
    );
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
