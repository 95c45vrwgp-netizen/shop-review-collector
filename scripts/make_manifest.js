// 合并评价数据 + 按账号ID生成图片文件名 + 产出 manifest（ego-browser nodejs 运行）
//
// 运行方式：把参数写入 /tmp/collect_params.json 后执行
//   ego-browser nodejs < 本脚本路径
//
// 参数（天猫模式）：
//   {
//     "mode": "tmall",
//     "pagesDir": "/tmp/tmall_pages",   // collect_tmall.js 的输出目录
//     "totalPages": 9,
//     "manifestFile": "/tmp/manifest.json",
//     "outputDir": "/Users/xxx/晒图采集/TW天猫-2026-11"   // 会自动创建
//   }
// 参数（京东模式）：
//   {
//     "mode": "jd",
//     "rawFile": "/tmp/jd_raw.json",    // collect_jd.js 的输出文件
//     "manifestFile": "/tmp/manifest.json",
//     "outputDir": "/Users/xxx/晒图采集/TW京东-2026-11"
//   }
//
// 产出 manifest.json：每行含 account/time/order/text/imgs/files/product/feedId。
// files 为按账号ID命名的图片文件名，同一账号多张用 _01/_02 递增。
import fs from 'node:fs/promises';

const params = JSON.parse(await fs.readFile('/tmp/collect_params.json', 'utf8'));
const {mode, manifestFile, outputDir} = params;

let all = [];
if (mode === 'tmall') {
  const {pagesDir, totalPages} = params;
  for (let p = 1; p <= totalPages; p++) {
    const rows = JSON.parse(await fs.readFile(`${pagesDir}/page${p}.json`, 'utf8'));
    const acc = JSON.parse(await fs.readFile(`${pagesDir}/page${p}_accounts.json`, 'utf8'));
    all.push(...rows.map((r, i) => ({...r, account: acc[i] || ''})));
  }
} else if (mode === 'jd') {
  const rows = JSON.parse(await fs.readFile(params.rawFile, 'utf8'));
  all = rows.map(r => ({
    account: r.account,
    date: r.time,
    order: r.order,
    content: r.text,
    images: r.imgs,
    item: r.product
  }));
} else {
  throw new Error(`Unknown mode: ${mode}`);
}

// 账号一致性检查：同一 securityuid（天猫）应映射到同一真实账号
const conflictCheck = () => {
  const byUid = new Map();
  for (const r of all) {
    if (!r.securityuid) continue;
    if (!byUid.has(r.securityuid)) byUid.set(r.securityuid, new Set());
    byUid.get(r.securityuid).add(r.account);
  }
  let conflicts = 0;
  for (const s of byUid.values()) if (s.size > 1) conflicts++;
  return conflicts;
};

const counts = new Map();
const rows = all.map(r => {
  const account = r.account || r.masked || '未知账号';
  const base = account.replace(/[\\/:*?"<>|\r\n\t]/g, '_').slice(0, 80);
  const files = (r.images || []).map(src => {
    const n = (counts.get(base) || 0) + 1;
    counts.set(base, n);
    const ext = (src.match(/\.(jpg|jpeg|png|webp|gif)(?:$|\?)/i) || [])[1] || 'jpg';
    return `${base}_${String(n).padStart(2, '0')}.${ext.toLowerCase()}`;
  });
  // 天猫 date 是秒级时间戳字符串；京东已是本地时间文本
  let d = r.date;
  if (typeof d === 'string' && /^\d+$/.test(d)) {
    d = new Date(Number(d) + 8 * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ');
  }
  return {
    account,
    masked: r.masked || '',
    time: d,
    order: r.order || '',
    text: (r.content || '').trim(),
    imgs: r.images || [],
    files,
    product: r.item || '',
    feedId: r.feedId || ''
  };
});

await fs.writeFile(manifestFile, JSON.stringify(rows, null, 2), 'utf8');
await fs.mkdir(outputDir, {recursive: true});

console.log(JSON.stringify({
  mode,
  rows: rows.length,
  accounts: counts.size,
  images: rows.reduce((s, r) => s + r.files.length, 0),
  emptyAccount: rows.filter(r => r.account === '未知账号').length,
  accountConflicts: conflictCheck(),
  sample: rows[0]
}, null, 2));
