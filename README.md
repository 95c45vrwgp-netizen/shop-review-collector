# shop-review-collector

一个 [WorkBuddy](https://www.workbuddy.cn/) Skill：自动采集天猫 / 京东商家后台的**带图评价**，导出 Excel 清单并把图片按买家账号 ID 命名归档。

给 WorkBuddy 一句话，它会登录后台、筛选指定月份的有图评价，把评价文字、买家真实账号 ID、订单号、商品信息整理成 Excel，并下载全部评价原图。Excel 里点图片文件名即可打开对应原图。

## 功能

- 平台：天猫、京东商家后台
- 筛选：按日期区间 + 仅带图评价
- 账号 ID：天猫点击买家头像跳转聊天，解析真实账号（列表页昵称不可用）
- 输出：每个「品牌+平台+月份」一个文件夹，内含 Excel 清单 + 按账号 ID 命名的图片
- Excel 支持图片超链接，点击即看原图
- 断点续采：已抓的分页会缓存，中断后重跑只补剩余部分

## 安装

1. 下载本仓库（Code → Download ZIP），解压。
2. 把解压出的 `shop-review-collector` 文件夹整个放到：
   - macOS / Linux：`~/.workbuddy/skills/`
   - Windows：`C:\Users\你的用户名\.workbuddy\skills\`
3. 重启 WorkBuddy，在技能列表里确认能看到 `shop-review-collector`。

## 配置账号

账号密码**不随工具分发**，需要你自己填。

1. 打开 `assets/accounts.template.json`，另存为 `accounts.json` 放到你的工作区目录。
2. 填写 `output_root`（绝对路径）、`year_month`、`date_start`、`date_end` 和 `accounts` 列表。
3. `accounts` 每条填 `brand`、`platform`（`天猫` / `京东`）、`login_id`、`password`，用不到的删掉。

示例：

```json
{
  "output_root": "/Users/你的用户名/Downloads/晒图采集",
  "year_month": "2026-11",
  "date_start": "2026-11-01",
  "date_end": "2026-11-30",
  "accounts": [
    {"brand": "MY", "platform": "天猫", "login_id": "my旗舰店:子账号名", "password": "你的密码"},
    {"brand": "MY", "platform": "京东", "login_id": "MY旗舰店-账号名", "password": "你的密码"}
  ]
}
```

> **安全提醒**：`accounts.json` 含明文密码，不要提交到 git、不要发群、不要截图。采集完成后删除。本仓库不含任何真实账号凭据，也请你在 fork / 提交时不要加入 `accounts.json`。

## 使用

在 WorkBuddy 里说清楚三件事：**采集哪几个店铺、哪个月、账号配置在哪**。例如：

> 用 shop-review-collector 采集我 accounts.json 里配置的几个店铺 2026 年 11 月的晒图评价，按品牌+月份归档到配置的输出目录。

WorkBuddy 会先复述店铺清单和时间区间让你确认，然后开始操作浏览器。

过程中需要你配合两件事：

- **滑块 / 验证码**：登录时天猫可能弹滑动验证、京东弹拼图、个别账号要短信验证码。这些必须你本人完成——WorkBuddy 会把浏览器控制权交给你，你手动完成后回一句「继续」，它自动接管往下跑。
- **确认身份**：换店铺登录时可能让你确认页面显示的店铺名是否正确，照实回答即可。

采集大店铺（几百上千条）会比较久，浏览器由它操作期间先别动那个窗口。

## 输出结果

```
晒图采集/
├── MY天猫-2026-11/
│   ├── MY天猫-2026-11晒图评价清单.xlsx
│   ├── zhangsan001_01.jpg
│   └── ...
└── MY京东-2026-11/
    ├── MY京东-2026-11晒图评价清单.xlsx
    └── ...
```

Excel 列：序号、品牌、平台、评价时间、账号ID、订单号、评价文字、商品信息、图片文件，后面还有 `图片1`、`图片2`… 每列是可点击的蓝色链接，点一下用系统看图软件打开原图。

> 图片是相对路径链接，整个文件夹一起移动没问题；单独拷走 Excel、不带图片文件夹，链接会失效。

更详细的说明见 [使用指南.md](使用指南.md)。

## 文件结构

```
shop-review-collector/
├── SKILL.md                  # Skill 定义与执行流程
├── README.md                 # 本文件
├── 使用指南.md                # 完整使用指南
├── assets/
│   └── accounts.template.json # 账号配置模板（需复制填写）
├── references/
│   ├── tmall.md              # 天猫后台操作要点
│   ├── jd.md                 # 京东后台操作要点
│   └── pitfalls.md           # 常见坑与规避
└── scripts/
    ├── collect_tmall.js
    ├── collect_jd.js
    ├── download_images.js
    ├── make_manifest.js
    └── build_review_sheet.py
```

## 许可

仅供个人 / 团队内部使用。请在遵守各平台服务条款和商家后台使用规范的前提下使用。
