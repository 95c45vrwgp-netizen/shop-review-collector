# 已知问题与处理

## 1. 滑块 / 短信验证（必须人工）

天猫登录可能弹"向右滑动验证"，京东弹拼图滑块，部分账号触发短信验证码。Agent 无法代替，处理流程：

```js
await task.handOff();        // 交出控制权，请使用者完成验证并回"继续"
// …使用者完成后…
const task = await takeOverTaskSpace(spaceId);
```

每次需要人工介入都要明确告诉使用者是哪个账号、哪个验证。

## 2. 浏览器提示"旺旺未安装"弹窗导致页面卡死

天猫逐条点头像时会弹 JS alert，打断 evaluate 甚至挂起渲染器。
- 预防：每页加载后立即 `window.alert = () => {}; window.confirm = () => true;`
- 若已卡死：新建 Page 重来，已存 `pageN*.json` 可续跑；不要重试同一个卡死的 Page。

## 3. 账号切换串号

天猫同 profile 内 JS/CDP 都清不掉登录 cookie。必须访问 `login.taobao.com/member/logout.jhtml` 真正退出。每次登录成功后核对页面店铺名与配置一致，避免采错店铺数据。

## 4. 输入框预填 / 自动填充

登录框常有残留值导致账号密码拼接（如把上一个店铺账号和新账号拼在一起）。先清空：

```js
const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
s.call(el, ''); el.dispatchEvent(new Event('input', {bubbles: true}));
```

填完核对 `el.value` 与预期一致再提交。

## 5. 逐条点击的账号ID错位 / 缺失

- 必须逐条点击 + 逐条轮询事件，不能批量点击后一次性读事件。
- 每条找不到时多等几轮（脚本 10 轮 × 100ms），再做整轮补漏（脚本 3 轮）。
- 抓不到时该行账号留空，校验阶段会报"空账号ID"，需重点排查该行。

## 6. Excel 临时锁文件误判

用 openpyxl/openpyxl 统计目录时，Excel 打开 xlsx 会生成 `~$` 开头的临时锁文件，若用 `endswith('.xlsx')` 匹配会误选它并报 `BadZipFile`。校验时排除：`not x.startswith('~$')`。

## 7. 图片体积与下载时长

天猫原图单张 1–4 MB，一个大店铺可上千张、超过 1 GB。下载要分批（每批 200–300 条评价），每批单独调用，避免单轮超时。下载失败会打印 `BAD`/`ERR`，需记录并重试。

## 8. 表格超链接的相对路径

图片超链接用文件名（相对路径）， Excel/WPS 点击时相对 xlsx 所在目录解析。整体移动文件夹不会失效；但若单独移动 xlsx 而不带图片，链接会断。

## 9. 平台差异速查

见 SKILL.md 的"平台差异速查"表。最容易出错的两点：天猫账号ID必须逐条点头像抓 `aliim:` 请求的 `touid`（不能用脱敏昵称）；京东图片要去掉 `s50x50_` 前缀才是原图。
