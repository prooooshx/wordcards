# 字卡 · 梦角

一个只保存在手机里的梦角陪伴站。纯静态 PWA，无构建工具，部署到 GitHub Pages。

## 当前状态

**M1～M8 已完成，M6～M8 待 iPhone 真机验收**：

- 可安装的全屏深色外壳，包含首页、字卡库、设置三个页签
- IndexedDB 数据层与 53 张系统字卡种子
- 字卡库模块计数、搜索、系统/自定义/已停用筛选
- 自定义字卡新增、编辑、删除；系统字卡启停
- 联系人创建/编辑/删除、头像上传、个人资料、多联系人切换
- 首页真实数据：在一起天数、今日寄语、打卡
- 聊天：文字、图片、Emoji、内置表情包、拍一拍、红包、礼物
- 字卡回复：延迟范围、每次 1～9 条、已读不回、离线补收
- 联系人未读角标与最后消息预览；联系人资料内可调整回复设置
- 音效设置：开关与音量
- 数据管理：gzip 备份导出、合并/覆盖导入、存储仪表盘、缩略图/旧图/孤立图片清理
- 已读不回时发送「已读不回」状态消息
- 拍一拍独立字卡库：24 张初始内容，可自行增删改，聊天中随机抽取并支持 `{name}` 占位符
- 信箱：收件/寄件、写信、梦角从信件字卡抽取 10～30 张回信、未读与离线补收
- 主流 iPhone 尺寸启动图、全局错误提示、输入面板动效
- 1 万条消息压测通过；离线加载、Service Worker、PWA 安装性检查通过

后续里程碑见 `docs/开发文档.md`。

## 本地预览

需要 Python 3：

```bash
python -m http.server 8000
```

然后打开 <http://localhost:8000>。Service Worker 在 `localhost` 下可用。

## 部署到 GitHub Pages

1. 把整个目录推送到 GitHub 仓库。
2. 仓库 `Settings → Pages → Deploy from a branch`，选择 `main` 和 `/(root)`。
3. 等待发布后，用 iPhone Safari 打开 `https://<用户名>.github.io/<仓库名>/`。
4. 点 Safari 的「分享」→「添加到主屏幕」。

注意：

- 所有资源使用相对路径，兼容 `用户名.github.io/仓库名/` 子路径。
- `.nojekyll` 已包含，避免 GitHub Pages 的 Jekyll 处理。
- 正式使用前尽早确定最终网址；换网址相当于新站点，本地数据不会跟过去。

## 数据说明

聊天、图片、字卡、联系人都写入 iPhone 的浏览器本地数据库（IndexedDB），**不会上传到 GitHub 或任何服务器**。

代价是：删除网站数据、系统清理、换手机都会丢失。请在「设置 → 导出 / 导入数据」定期备份到文件 App 或 iCloud；备份文件包含联系人、聊天、字卡和图片。

## 目录

| 目录 | 说明 |
|---|---|
| `index.html`、`manifest.webmanifest`、`sw.js` | PWA 入口、清单、Service Worker |
| `src/` | 页面、组件、样式、数据、仓储、聊天回复与信箱引擎 |
| `assets/` | PWA 图标与内置素材 |
| `docs/` | 需求文档、设计图、开发文档 |
| `tools/` | 开发辅助脚本（图标生成、截图、PWA 检查） |

## 开发辅助

```bash
# 重新生成 PWA 图标
python tools/make_icons.py

# 重新生成 iOS 启动图
python tools/make_splash.py

# 语法检查
for f in $(find src -name '*.js') sw.js; do node --check "$f"; done
```

截图与离线检查脚本需要先启动带调试端口的 Chrome：

```bash
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=.preview/chrome-profile about:blank
node tools/screenshot.mjs "http://127.0.0.1:8000/" ".preview/home.png" 393 852
node tools/offline-test.mjs ".preview/offline.png"
node tools/pwa-check.mjs
```
