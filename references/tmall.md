# 天猫「评价管理」技术细节

## 入口与筛选

- 登录商家中心后进入「交易 → 评价管理」，也可直接访问：
  `https://myseller.taobao.com/home.htm/comment-manage/list/rateWait4PC?current=1&pageSize=100&dateRange=20261101%2C20261130&content=hasPic`
- 关键 URL 参数：`current` 页码、`pageSize=100`（每页上限）、`dateRange=YYYYMMDD%2CYYYYMMDD`、`content=hasPic`（仅带图）。
- 页面上"共 N 条 / 第 X 页"文本可用来确认总数；总页数 = ceil(N / 100)。

## 数据提取：React fiber 的 record

列表 DOM 只有脱敏信息，完整数据在 React fiber 里。对每条 `tr.next-table-row`：

```js
const fk = Object.keys(el).find(k => k.startsWith('__reactFiber$'));
let f = el[fk];
while (f && !f.memoizedProps?.record) f = f.return;
const r = f.memoizedProps.record;
// r.userInfo.securityuid / r.userInfo.userName（脱敏昵称）
// r.rateContent.mainRate.date / contentTitle / content / feedId / mediaList
// r.orderInfo.orderId / r.itemInfo.title
// 图片：(m.mediaList || []).filter(x => x.uiType === 'image').map(x => x.thumbnail)
```

注意 `date` 是秒级时间戳字符串（10 位），转本地时间需 `new Date(Number(date) + 8*3600*1000)`。`contentTitle || content` 取评价文字；部分评价只有图片没有文字，此时留空。

## 真实账号ID的获取（关键且易错）

列表里 `userInfo.userName` 是脱敏昵称（如 `2**`），不能用作账号ID。真实账号ID要通过点击买家头像触发的聊天跳转请求拿到：

1. 每条评价行有一个 `.ww-light` 元素，内含 `<a>`，属性 `data-encryptuid`。
2. 点击 `.ww-light a` 会发出一个以 `aliim:` 开头的请求，URL 中的 `touid` 参数即真实账号，形如 `cntaobao<账号名>`，去掉 `cntaobao` 前缀即为账号ID。
3. **不要用 `data-encryptuid` 与聊天请求里的 `encryptuid` 做匹配**——两者不同，匹配会全部对不上。正确做法是按 DOM 行顺序逐条点击、逐条抓 `touid`，用数组下标一一对应。
4. 逐条点击后要等待并轮询 CDP 事件（Network.requestWillBeSent），每条最多约 1 秒；一次批量点击后再读事件会错位或丢失。脚本已实现逐条点击 + 最多 3 轮补漏。
5. 抓到的账号ID用同一 `securityuid` 的多条评价应一致；脚本会校验冲突数，正常为 0。

## 弹窗与页面卡死

逐条点击头像会触发 JS alert「如果无法打开聊天窗口，请确保已经安装阿里旺旺或千牛客户端」，打断 `page.evaluate` 甚至让渲染器卡死。脚本在每页加载后立即注入 `window.alert = () => {}; window.confirm = () => true;` 屏蔽。若页面已卡死，新建 Page（p2/p3…）重来，已写出的 `pageN*.json` 可断点续跑。

## 多账号切换

同一 profile 的 cookie 无法通过页面 JS 或 CDP 清除（HttpOnly + CDP 权限限制）。必须访问 `https://login.taobao.com/member/logout.jhtml` 退出，回到登录页（确认无预填账号）后再登下一个店铺，否则会沿用上一个店铺登录态采错数据。

## 登录注意

- 输入框常有预填值或浏览器自动填充，先清空再填。用原生 setter：
  `Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el, val)` 并触发 `input`/`change` 事件。
- 登录可能触发滑块（"向右滑动验证"）或短信验证码，需使用者本人完成；Agent 用 `task.handOff()` 移交、`takeOverTaskSpace()` 接管。
