# 京东「商品评价」技术细节

## 入口与筛选

- 登录商家后台后在「商品 → 商品评价」，直接地址：`https://wares-jdm.jd.com/ware/goodsAppraise`
- 筛选控件：
  - 日期输入框两个：`input.jd-range-input[placeholder="开始日期"]` / `[placeholder="结束日期"]`，填完整时间 `YYYY-MM-DD 00:00:00` / `YYYY-MM-DD 23:59:59`。填完按 Tab 让组件生效。
  - "有图片"复选标签：`span.tag.mutiple`，文本"有图片"，选中后 class 含 `active`。若已 active 不要重复点。
  - 查询按钮：文本"查询"。
- 筛选后"共 N 条"显示结果数。京东一次查询返回全部（按页面渲染条数），通常无需翻页；若条数明显大于 DOM 行数，需检查是否有分页控件。

## 数据提取（直接从 DOM）

每条评价是一个 `tr`，含"订单编号"文本。字段：

```js
const order   = r.innerText.match(/订单编号：(\d+)/)?.[1] || '';
const account = r.querySelector('.appraise-manage_user')?.textContent.trim() || '';
const text    = r.querySelector('.appraise-content_main')?.textContent.trim() || '';
const time    = r.querySelector('.appraise-content_time')?.textContent.trim() || '';
const imgs    = [...r.querySelectorAll('.appraise-content_images img')].map(im => im.getAttribute('src'));
const product = r.children[3]?.innerText || '';
```

京东账号ID `.appraise-manage_user` 直接可读（如 `jd_186734ild`），**不需要点头像**，这是与天猫最大的区别。

## 图片 URL

评价图片 src 形如：
`//img10.360buyimg.com/afs/s50x50_jfs/t1/.../xxx.jpg`

其中 `s50x50_` 是 50×50 缩略图前缀。去掉后得到原图地址：
`//img10.360buyimg.com/afs/jfs/t1/.../xxx.jpg`

下载时拼 `https:` 前缀。`download_images.js` 已按平台自动处理。

## 登录

- 登录页 `https://passport.jd.com/new/login.aspx?ReturnUrl=http%3A%2F%2Fshop.jd.com%2Findex.action`
- 账号/密码输入框：`input[name="loginname"]` / `input[name="nloginpwd"]`。同样注意清空预填值。
- 京东登录常触发滑块拼图（"拖动箭头填充拼图"），需使用者本人完成；Agent 移交控制权等待。
- 换账号需退出后重新登录。
