(() => {
  "use strict";
  const act = document.getElementById("act2");
  const table = document.getElementById("talk-table");
  const paper = document.getElementById("talk-paper");
  const entry = document.getElementById("talk-entry");
  let stage = 1;
  let submitted = false;
  const money = new Intl.NumberFormat("zh-CN", {maximumFractionDigits: 1});

  const next = (label, action) => '<button type="button" class="talk-next" data-talk="' + action + '">' + label + '</button>';
  const slider = (id, label, min, max, value) =>
    '<label class="talk-slider" for="' + id + '"><span>' + label + '</span><output id="' + id + '-value" for="' + id + '"></output><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" value="' + value + '"></label>';
  const party = (kind, name) =>
    '<article class="talk-party ' + kind + '"><h4>' + name + '</h4><p></p></article>';
  function render() {
    let content;
    if (stage === 1) {
      content = `<h3 tabindex="-1">眼下的 60 元，怎么分？</h3>
        <p>两类债权人原本各应收 50 元。拖动标尺，看看同一笔钱怎样改变双方的损失。</p>
        ${slider("talk-share", "眼下分给官方债权人的金额", 10, 50, 30)}
        <div class="talk-parties">${party("official","官方债权人")}${party("commercial","商业债权人")}</div>
        <p class="talk-note" id="talk-response" aria-live="polite"></p>${next("看一份真实方案 →","history")}`;
    } else if (stage === 2) {
      content = `<h3 tabindex="-1">一份未获通过的协议</h3>
        <p>2023 年 11 月，赞比亚政府宣布，修订后的债券协议暂时无法实施。委员会除了看各方让了多少，还看还款能推迟多久，以及近期能少付多少。</p>
        <div class="talk-papers">
          <p><b>官方债权人</b><br>已同意延长还款时间。其他债权人的方案也要给赞比亚留下相当的喘息空间。</p>
          <p><b>债券持有人</b><br>希望尽可能保留回款。延长到期日会改变债券持有人什么时候拿回钱。</p>
        </div>
        <p class="talk-note">这就是可比待遇在这场谈判里的实际问题。还款金额接近，还款时间和近期资金压力也可能不同。</p>
        <p><a href="https://www.investegate.co.uk/announcement/rns/the-republic-of-zambia--32bt/update-on-agreement-in-principle-with-bondholders/7891250" target="_blank" rel="noreferrer">赞比亚政府公告 · 2023 年 11 月 ↗</a></p>
        ${next("拟一份新协议 →","draft")}`;
    } else {
      content = `<h3 tabindex="-1">今天少还，明天怎么办？</h3>
        <p>模拟从总本金 100 元算起。两类债权人平分还款，每年归还相同数额的本金，利息按年初未还本金计算。</p>
        <div class="talk-controls">
          ${slider("talk-cut","免掉多少本金",0,40,0)}
          ${slider("talk-rate","剩余本金的年利率",0,8,4)}
          ${slider("talk-years","用几年还清",3,20,5)}
        </div>
        <dl class="talk-metrics" id="talk-metrics"></dl>
        <p class="talk-note">模拟底线 · 赞比亚首年最多付 15 元。按名义金额计算，官方债权人至少收回 40 元，商业债权人至少收回 45 元。较晚收到同样多的钱，实际价值还会受时间影响。</p>
        ${next("提交草案","submit")}
        <p id="talk-response" role="status"></p>
        <div id="talk-end" hidden>${next("查看真实谈判结果 →","report")}${next("重新谈判","start")}</div>`;
    }
    paper.innerHTML = content;
    update();
    paper.querySelector("h3").focus({preventScroll:true});
    paper.scrollIntoView({block:"start"});
  }

  function value(id, suffix) {
    const amount = Number(document.getElementById(id).value);
    document.getElementById(id + "-value").textContent = amount + suffix;
    return amount;
  }
  function update() {
    if (stage === 1) {
      const official = value("talk-share", " 元");
      const commercial = 60 - official;
      paper.querySelector(".official p").textContent = "收到 " + official + " 元，少收 " + (50 - official) + " 元";
      paper.querySelector(".commercial p").textContent = "收到 " + commercial + " 元，少收 " + (50 - commercial) + " 元";
      document.getElementById("talk-response").textContent = official === commercial ?
        "双方各少收 20 元。各退一步之后，双方还得谈剩下的钱怎样还。" :
        (official < commercial ? "官方债权人" : "商业债权人") + "承担了更大的损失，有理由要求修改分配。";
    }
    if (stage === 3) {
      const principal = 100 - value("talk-cut"," 元");
      const rate = value("talk-rate","%") / 100;
      const years = value("talk-years"," 年");
      const first = principal / years + principal * rate;
      const total = principal + principal * rate * (years + 1) / 2;
      document.getElementById("talk-metrics").innerHTML = [
        ["首年要付", first], ["仍欠本金", principal], ["债权人合计到手", total]
      ].map(([label, amount]) => '<div><dt>' + label + '</dt><dd>' + money.format(amount) + ' 元</dd></div>').join("");
      if (submitted) {
        const objections = [];
        if (first > 15) objections.push("赞比亚首年付不起");
        if (total / 2 < 40) objections.push("官方债权人回收额低于底线");
        if (total / 2 < 45) objections.push("商业债权人回收额低于底线");
        const response = document.getElementById("talk-response");
        response.textContent = objections.length ? "草案未获一致同意。" + objections.join("，") + "。可以调整后再提交。" :
          "按本轮设定，三方接受草案。赞比亚首年要付 " + money.format(first) + " 元，仍有 " + principal + " 元本金待还。";
        response.dataset.accepted = String(!objections.length);
        document.getElementById("talk-end").hidden = false;
      }
    }
  }

  entry.hidden = false;
  act.addEventListener("click", event => {
    const action = event.target.closest("[data-talk]")?.dataset.talk;
    if (action === "start") {
      stage = 1;
      submitted = false;
      table.hidden = false;
      render();
    } else if (action === "history" || action === "draft") {
      stage += 1;
      render();
    } else if (action === "report") {
      document.dispatchEvent(new CustomEvent("story03:act-complete", {detail:{act:2}}));
    } else if (action === "submit") {
      submitted = true;
      update();
    }
  });
  paper.addEventListener("input", () => {
    if (submitted) {
      submitted = false;
      document.getElementById("talk-response").textContent = "";
    }
    update();
  });
})();
