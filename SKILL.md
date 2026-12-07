---
name: shop-review-collector
description: 从天猫/京东商家后台批量采集带图评价（晒图评价），提取品牌、平台、评价时间、账号ID、订单号、评价文字、商品信息，下载原图并按账号ID命名，最终生成带图片超链接的 Excel 清单。当需要"采集晒图评价/带图评价/买家秀"、"导出评价含图片和账号ID"、"按店铺和月份归档评价"时使用。适用于天猫评价管理与京东商品评价两个后台。
agent_created: true
---

# 店铺晒图评价采集

## 概述

该 skill 把"登录商家后台 → 筛选指定月份的带图评价 → 提取文字信息 → 获取买家真实账号ID → 下载原图 → 生成 Excel 清单"的端到端流程标准化。输出按 `品牌+平台-YYYY-MM` 分文件夹归档，每个文件夹内一份 Excel 清单 + 按账号ID命名的原图，Excel 内嵌图片超链接便于逐张查看。

**两个平台的账号、店铺、密码不随 skill 分发。** 使用前必须由使用者本人提供并填写（见"第一步：账号配置"）。本 skill 不含任何真实账号凭据。

## 前置条件

- WorkBuddy 桌面版 + `ego-browser` 浏览器技能可用（本 skill 依赖它操作浏览器）。
- 每台机器上已安装能打开 xlsx 的软件（Excel/WPS/Numbers 均可）。
- 使用者拥有各店铺商家后台的登录权限，且能接收登录时的滑块/短信验证。

## 输出规范（所有步骤以此为准）

- 根目录：由使用者在配置里指定，例如 `/Users/<姓名>/Downloads/晒图采集`。
- 每个店铺一个子文件夹，命名 `品牌+平台-YYYY-MM`，例如 `TW京东-2026-11`、`SKR天猫-2026-11`。
- 文件夹内：
  - `<品牌><平台>-<YYYY-MM>晒图评价清单.xlsx`
  - 图片文件，命名为 `<账号ID>_01.jpg`、`<账号ID>_02.jpg` …（同一账号多张用序号递增）。
- Excel 列：序号、品牌、平台、评价时间、账号ID、订单号、评价文字、商品信息、图片文件（文本），其后按该批最多图片数追加 `图片1…N` 列，每格是指向同目录图片的超链接（蓝色下划线，点击打开）。
- 图片用相对路径超链接，整个文件夹移动位置后仍可用。

---

## 工作流

### 第一步：账号配置（使用者必做，不可跳过）

引导使用者复制配置模板并填写自己的账号，模板见 `assets/accounts.template.json`。将其保存为工作区下的 `accounts.json`，格式为：

```json
{
  "output_root": "/Users/<姓名>/Downloads/晒图采集",
  "year_month": "2026-11",
  "date_start": "2026-11-01",
  "date_end": "2026-11-30",
  "accounts": [
    {"brand": "TW",   "platform": "天猫", "login_id": "<天猫子账号，如 xxx旗舰店:子账号名>", "password": "<密码>"},
    {"brand": "TW",   "platform": "京东", "login_id": "<京东店铺账号>", "password": "<密码>"},
    {"brand": "ZUTI", "platform": "天猫", "login_id": "", "password": ""}
  ]
}
```

字段说明：
- `output_root`：输出根目录，用绝对路径。
- `year_month`：归档月份，决定文件夹名后缀（如 `2026-11`）。
- `date_start` / `date_end`：筛选的评价时间区间。
- `accounts`：`platform` 只能是 `天猫` 或 `京东`；`login_id` 和 `password` 由使用者填写。`brand` 与 `platform` 相同的店铺可只配一条。

**安全约束**：不要把 `accounts.json` 提交到 git、不要发给他人、不要在对话外留存明文密码。采集完成后提醒使用者删除或妥善保管。若使用者不愿把密码写进文件，可改为在对话中逐个提供，由 Agent 在登录时临时填入，不落盘。

读取配置后，向使用者复述"将要采集的店铺清单 + 时间区间 + 输出目录"，确认无误再开始。

### 第二步：创建浏览器任务空间

用 ego-browser 创建一个专用任务空间（命名自定，例如 `晒图采集-<year_month>`），后续所有页面在这个空间内操作。每个店铺用独立的 Page 标签（p1、p2 …）管理，避免互相干扰。

### 第三步：逐店铺登录

对每个账号执行登录。**登录时的滑块验证、短信验证码必须由使用者本人完成**，Agent 不得也无法代替。流程：

1. 天猫打开 `https://login.taobao.com/havanaone/login/login.htm?bizName=taobao`，京东打开 `https://passport.jd.com/new/login.aspx?ReturnUrl=http%3A%2F%2Fshop.jd.com%2Findex.action`。
2. 填入 `login_id` 与 `password`。输入框常有预填/自动填充残留，用原生 setter 或先清空再逐字输入，并核对框内实际值。
3. 出现滑块/短信验证时，用 `task.handOff()` 把控制权交给使用者，请其完成后回"继续"，再用 `takeOverTaskSpace(spaceId)` 接管。
4. 登录成功后确认页面显示的店铺名与配置一致，再进行采集。

**天猫多账号切换的关键**：同一 profile 的 cookie 无法通过 JS 或 CDP 清除来切换账号。必须用 `https://login.taobao.com/member/logout.jhtml` 真正退出，再登下一个账号，否则会沿用上一个店铺的登录态采到错误数据。

### 第四步：采集数据

按平台调用对应脚本。脚本从运行时参数文件读取配置（ego-browser 的 nodejs 环境不接收命令行参数与环境变量，统一用一个 JSON 文件传参）。约定参数文件路径：`/tmp/collect_params.json`（每步调用前由 Agent 写入）。

**天猫**（评价管理页，每页最多 100 条，账号ID需逐条点头像获取）：
- 脚本：`scripts/collect_tmall.js`
- 参数：`{"spaceName","pageLabel","outDir","startPage","endPage","totalPages","dateStart","dateEnd"}`
- `dateStart`/`dateEnd` 用 `YYYYMMDD`（如 `20261101`），脚本据此拼 URL。
- 脚本逐页提取数据并逐条点击买家头像抓真实账号ID，结果写入 `outDir/pageN.json` 与 `pageN_accounts.json`，支持断点续跑（已存在则跳过）。
- 先打开评价管理页确认总条数，算出 `totalPages = ceil(总条数/100)`，再分批调用脚本（每次 2–3 页，避免单轮超时）。

**京东**（商品评价页，账号ID在列表中直接可读）：
- 脚本：`scripts/collect_jd.js`
- 参数：`{"spaceName","pageLabel","dateStartFull","dateEndFull","outFile"}`
- `dateStartFull`/`dateEndFull` 用完整时间（如 `2026-11-01 00:00:00`）。
- 脚本设置日期、勾选"有图片"、点查询，提取所有评价行写入 `outFile`。

### 第五步：生成清单与图片

1. 合并数据、按账号ID生成图片文件名：脚本 `scripts/make_manifest.js`，参数见脚本头部注释。天猫会合并 `pageN*.json`，京东读原始行。产出 `manifest.json`。
2. 下载图片：脚本 `scripts/download_images.js`，参数见脚本头部注释。天猫图片 URL 直接加 `https:`；京东需先去掉 URL 中的 `s50x50_` 前缀才是原图。图片量大时分批（每批 200–300 条评价）。
3. 生成表格：`scripts/build_review_sheet.py <manifest.json> <输出xlsx> <品牌> <平台> <标题>`，生成后如环境提供 `aigc_label.py` 再写入合规标识。

### 第六步：校验与交付

- 用 openpyxl 打开每个 xlsx，检查：行数、图片超链接数量、每个链接文件是否存在、是否有失效或空账号ID。
- 汇总表格向使用者报告每个店铺的评价数、图片数、异常数（应为 0）。
- 提醒使用者删除包含明文密码的配置文件。

## 平台差异速查

| 项目 | 天猫 | 京东 |
|---|---|---|
| 后台入口 | 评价管理（交易 → 评价管理） | 商品 → 商品评价 `wares-jdm.jd.com/ware/goodsAppraise` |
| 每页条数 | 100（URL 带 `pageSize=100`） | 一次查询返回全部（按筛选） |
| 数据位置 | React fiber 的 `record` 里，比 DOM 全 | 直接在 `tr` DOM 里 |
| 账号ID | 列表仅脱敏昵称，须逐条点头像抓 `aliim:` 请求的 `touid` | 列表 `.appraise-manage_user` 直接可读 |
| 图片 URL | `//img.alicdn.com/...`，加 `https:` 即原图 | `.../s50x50_jfs/...`，去掉 `s50x50_` 得原图 |
| 多账号切换 | 必须 `logout.jhtml` 退出 | 换账号重新登录 |

## 资源

- `scripts/collect_tmall.js` — 天猫逐页采集 + 账号ID获取
- `scripts/collect_jd.js` — 京东筛选 + 采集
- `scripts/make_manifest.js` — 合并数据 + 按账号ID命名图片 + 生成 manifest
- `scripts/download_images.js` — 下载原图（分平台处理 URL）
- `scripts/build_review_sheet.py` — 生成带图片超链接的 Excel
- `references/tmall.md` — 天猫后台 DOM/React 结构、账号ID抓取、翻页细节
- `references/jd.md` — 京东后台筛选控件、字段提取细节
- `references/pitfalls.md` — 验证、弹窗、会话、编码等已知问题与处理
- `assets/accounts.template.json` — 账号配置模板（仅占位符，无任何真实凭据）
