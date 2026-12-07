// 京东商家后台「商品评价」有图评价采集（ego-browser nodejs 运行）
//
// 运行方式：
//   1) 把参数写入 /tmp/collect_params.json
//   2) ego-browser nodejs < 本脚本路径
//
// 参数：
//   {
//     "spaceName": "晒图采集-2026-11",
//     "pageLabel": "p2",                    // 已登录京东商家后台的 Page
//     "dateStartFull": "2026-11-01 00:00:00",
//     "dateEndFull": "2026-11-30 23:59:59",
//     "outFile": "/tmp/jd_raw.json"
//   }
//
// 产出：outFile，内容为评价行数组，每行含 account/time/order/text/imgs/product。
import fs from 'node:fs/promises';

const params = JSON.parse(await fs.readFile('/tmp/collect_params.json', 'utf8'));
const {spaceName, pageLabel, dateStartFull, dateEndFull, outFile} = params;

const task = await taskSpace(spaceName);
const page = task.page(pageLabel);

await page.goto("https://wares-jdm.jd.com/ware/goodsAppraise", {timeout: 60000});
await page.waitForSelector('input.jd-range-input[placeholder="开始日期"]', {timeout: 30000});

// 填写日期区间
await page.fill('input.jd-range-input[placeholder="开始日期"]', dateStartFull);
await page.press('input.jd-range-input[placeholder="开始日期"]', "Tab");
await page.fill('input.jd-range-input[placeholder="结束日期"]', dateEndFull);
await page.press('input.jd-range-input[placeholder="结束日期"]', "Tab");

// 勾选「有图片」——若已选中则不要重复点击
const picTag = await page.evaluate(() => {
  const el = [...document.querySelectorAll('span.tag.mutiple')].find(t => t.textContent.trim() === '有图片');
  return el ? el.className : '';
});
if (!picTag.includes('active')) {
  await page.click('css=span.tag.mutiple:text-is("有图片")', {label: "筛选有图片评价"});
}
await page.waitForTimeout(400);

// 查询
await page.click('text="查询"', {label: "查询评价"});
await page.waitForTimeout(2000);

const rows = await page.evaluate(() =>
  [...document.querySelectorAll('tr')]
    .filter(r => r.innerText.includes('订单编号'))
    .map((r, i) => {
      const cellText = r.innerText;
      const order = cellText.match(/订单编号：(\d+)/)?.[1] || "";
      const account = r.querySelector('.appraise-manage_user')?.textContent.trim() || "";
      const text = r.querySelector('.appraise-content_main')?.textContent.trim() || "";
      const time = r.querySelector('.appraise-content_time')?.textContent.trim() || "";
      const imgs = [...r.querySelectorAll('.appraise-content_images img')].map(im => im.getAttribute('src'));
      const product = r.children[3]?.innerText || "";
      return {i, account, time, order, text, imgs, product};
    })
);

await fs.writeFile(outFile, JSON.stringify(rows, null, 2), 'utf8');
const total = await page.evaluate(() => document.body.innerText.match(/共\s*\d+\s*条/)?.[0] || '?');
console.log({total, rows: rows.length, withImages: rows.filter(r => r.imgs.length).length,
             images: rows.reduce((s, r) => s + r.imgs.length, 0)});
