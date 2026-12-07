// 天猫商家后台「评价管理」有图评价采集（ego-browser nodejs 运行）
//
// 运行方式：
//   1) 把参数写入 /tmp/collect_params.json
//   2) ego-browser nodejs < 本脚本路径
//
// 参数：
//   {
//     "spaceName": "晒图采集-2026-11",   // ego-browser 任务空间名
//     "pageLabel": "p1",                 // 已登录天猫后台的 Page 标签
//     "outDir": "/tmp/tmall_pages",      // 逐页结果输出目录
//     "startPage": 1, "endPage": 3,      // 本次采集的页码范围
//     "totalPages": 9,                   // 总页数（用于判断最后一页最少行数）
//     "dateStart": "20261101",           // 起始日期 YYYYMMDD
//     "dateEnd": "20261130"              // 结束日期 YYYYMMDD
//   }
//
// 产出：outDir/pageN.json（评价数据）与 outDir/pageN_accounts.json（按行顺序的真实账号ID）
// 特性：断点续跑（文件已存在则跳过）、逐条点头像抓账号ID、屏蔽旺旺弹窗。
import fs from 'node:fs/promises';

const params = JSON.parse(await fs.readFile('/tmp/collect_params.json', 'utf8'));
const {spaceName, pageLabel, outDir, startPage, endPage, totalPages, dateStart, dateEnd} = params;

const task = await taskSpace(spaceName);
const page = task.page(pageLabel);

const extract = () => page.evaluate(() => {
  const trs = [...document.querySelectorAll('tr.next-table-row')].filter(t => t.innerText.includes('主评ID'));
  return trs.map(el => {
    const fk = Object.keys(el).find(k => k.startsWith('__reactFiber$'));
    let f = el[fk];
    while (f && !f.memoizedProps?.record) f = f.return;
    const r = f.memoizedProps.record;
    const m = r.rateContent.mainRate;
    return {
      securityuid: r.userInfo.securityuid,
      masked: r.userInfo.userName,
      feedId: m.feedId,
      date: m.date,
      content: m.contentTitle || m.content,
      order: r.orderInfo.orderId,
      item: r.itemInfo.title,
      images: (m.mediaList || []).filter(x => x.uiType === 'image').map(x => x.thumbnail)
    };
  });
});

const urlFor = p =>
  `https://myseller.taobao.com/home.htm/comment-manage/list/rateWait4PC?current=${p}&pageSize=100&dateRange=${dateStart}%2C${dateEnd}&content=hasPic`;
const minRows = p => (p === totalPages ? 1 : 50);
const suppressDialog = () => page.evaluate(() => { window.alert = () => {}; window.confirm = () => true; });

await fs.mkdir(outDir, {recursive: true});

for (let p = startPage; p <= endPage; p++) {
  const dataFile = `${outDir}/page${p}.json`;
  const accFile = `${outDir}/page${p}_accounts.json`;
  let rows;
  try { rows = JSON.parse(await fs.readFile(dataFile, 'utf8')); }
  catch {
    await page.goto(urlFor(p), {timeout: 120000});
    await page.waitForFunction(min => document.querySelectorAll('.ww-light').length >= min, minRows(p), {timeout: 60000});
    await suppressDialog();
    rows = await extract();
    await fs.writeFile(dataFile, JSON.stringify(rows, null, 2), 'utf8');
  }

  let accounts;
  try { accounts = JSON.parse(await fs.readFile(accFile, 'utf8')); }
  catch {
    await page.goto(urlFor(p), {timeout: 120000});
    await page.waitForFunction(min => document.querySelectorAll('.ww-light').length >= min, minRows(p), {timeout: 60000});
    await suppressDialog();
    await page.cdp("Network.enable");
    const n = Math.min(rows.length, await page.evaluate(() => document.querySelectorAll('.ww-light').length));
    accounts = Array(n).fill('');
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < n; i++) {
        if (accounts[i]) continue;
        await page.events();
        await page.evaluate(idx => document.querySelectorAll('.ww-light a')[idx]?.click(), i);
        let found = '';
        for (let t = 0; t < 10; t++) {
          await page.waitForTimeout(100);
          const ev = await page.events();
          const u = ev.filter(e => e.method === 'Network.requestWillBeSent')
                      .map(e => e.params.request.url)
                      .find(u => u.startsWith('aliim:'));
          if (u) {
            found = decodeURIComponent((u.match(/touid=([^&]+)/) || [])[1] || '').replace(/^cntaobao/, '');
            break;
          }
        }
        accounts[i] = found;
      }
      if (accounts.every(Boolean)) break;
    }
    await fs.writeFile(accFile, JSON.stringify(accounts, null, 2), 'utf8');
  }
  console.log(`page ${p}: rows=${rows.length} accounts=${accounts.filter(Boolean).length}/${accounts.length}`);
}
console.log(`DONE pages ${startPage}-${endPage}`);
