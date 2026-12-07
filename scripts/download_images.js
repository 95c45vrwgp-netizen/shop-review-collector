// 下载晒图原图并按 manifest 中的文件名保存（ego-browser nodejs 运行）
//
// 运行方式：把参数写入 /tmp/collect_params.json 后执行
//   ego-browser nodejs < 本脚本路径
//
// 参数：
//   {
//     "spaceName": "晒图采集-2026-11",
//     "pageLabel": "p1",              // 任意已打开页面的标签（用其 fetch 能力）
//     "manifestFile": "/tmp/manifest.json",
//     "outputDir": "/Users/xxx/晒图采集/TW天猫-2026-11",
//     "platform": "天猫",             // 天猫 | 京东，决定图片 URL 处理
//     "batchStart": 0, "batchEnd": 200   // manifest 中评价行的索引区间（左闭右开）
//   }
//
// 天猫图片 URL 形如 //img.alicdn.com/...，加 https: 即原图。
// 京东缩略图 URL 形如 //img10.360buyimg.com/afs/s50x50_jfs/...，去掉 s50x50_ 才是原图。
import fs from 'node:fs/promises';

const params = JSON.parse(await fs.readFile('/tmp/collect_params.json', 'utf8'));
const {spaceName, pageLabel, manifestFile, outputDir, platform, batchStart, batchEnd} = params;

const task = await taskSpace(spaceName);
const page = task.page(pageLabel);
const manifest = JSON.parse(await fs.readFile(manifestFile, 'utf8'));

const slice = manifest.slice(batchStart, batchEnd ?? manifest.length);
const toUrl = src => {
  if (platform === '京东') return 'https:' + src.replace('s50x50_', '');
  return 'https:' + src;
};

let ok = 0, fail = 0;
for (const r of slice) {
  for (let k = 0; k < r.imgs.length; k++) {
    const url = toUrl(r.imgs[k]);
    try {
      const res = await page.fetch(url, {saveAs: `${outputDir}/${r.files[k]}`, timeout: 30000});
      if (res.status === 200) ok++;
      else { fail++; console.log('BAD', res.status, r.files[k]); }
    } catch (e) {
      fail++;
      console.log('ERR', r.files[k], e.message);
    }
  }
}
console.log({batch: `${batchStart}-${batchStart + slice.length}`, ok, fail});
