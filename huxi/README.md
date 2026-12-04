# 呼吸科智能体超市（huxi）

先脱敏 · 再问AI · 医护核对。面向呼吸科医护人员的智能体货架，6 个智能体，患者信息先在浏览器本机脱敏再发送。

- 线上地址：https://huxi.app.tokenone.work
- 镜像：`ghcr.io/bjwlxyzhuzhu/aibank-huxi:latest`（推送 main 后由 GitHub Actions 自动构建）
- 首页 `/` 是 3D 塔楼门户（四块频道面板 + 入口环，配色沿用本平台浅色主题），工作台在 `/app`；旧的 `/#/…` 链接会自动跳到 `/app#/…`。塔楼引擎在 `public/core/tower/`（三个平台共用），本平台的配色和页面内容在 `public/assets/tower-config.js`。

## 智能体

| ID | 名称 | 适用岗位 | 工作台 | 效果图 |
| --- | --- | --- | --- | --- |
| med-redact | 病历脱敏助手 | 医生、护士 | 输入 → 本机脱敏 → 结果三行 + 对照表 | Y2 |
| med-handover | 交班记录助手 | 护士 | 分组床位 + 待办 → SBAR 交班记录（平板优先） | Y4 |
| med-edu | 健康宣教助手 | 医生、护士 | 病种/受众/形式 → 手机竖版步骤卡，可存为 PNG | Y4 |
| med-followup | 出院随访助手 | 护士 | 结构化选项 → 第 7/30/90 天方案 + 记录表（Word/打印） | Y3 |
| med-research | 文献与科研助手 | 科研骨干 | 摘要 → 结构化摘要、设计要点、追问 | 复用 Y2 |
| med-grant | 课题申报助手 | 科研骨干 | 方向/基础/类型 → 选题、提纲、创新点 | 复用 Y2 |

没有配置模型时，每个智能体返回内置的规则版结果，页面标注“示例输出（未接入模型）”。

## 本地运行

```bash
npm install
ADMIN_PASSWORD=change-me PORT=8091 DATA_DIR=./data node server.js
# 打开 http://localhost:8091 ，管理端 http://localhost:8091/admin
npm test   # 脱敏与合规门单元测试
```

## 环境变量

| 变量 | 说明 | 默认 |
| --- | --- | --- |
| `PORT` | 监听端口（容器内 80） | 8080 |
| `DATA_DIR` | 数据目录（容器内 /data，需挂载卷） | ./data |
| `ADMIN_PASSWORD` | 管理端密码；留空则首次启动生成到 `/data/admin-initial-password.txt` | 空 |
| `LLM_PROVIDER` | `tokenone` / `deepseek` / `custom` | tokenone |
| `LLM_BASE_URL` | OpenAI 兼容接口地址，留空用服务商默认 | 空 |
| `LLM_API_KEY` | 模型 Key，只在服务端使用 | 空 |
| `LLM_MODEL` | 模型名 | deepseek-chat |

管理端“模型配置”可以覆盖以上 LLM 设置（写入 `/data/config.json`），Key 只显示后 4 位。

## Portainer 部署

1. 首次部署前在 GitHub → Packages → aibank-huxi → Package settings 把镜像设为 Public（或在 Portainer 里配置 ghcr.io 登录）。
2. Portainer → Stacks → Add stack，粘贴 `docker-compose.portainer.yml`，在 Environment variables 填 `ADMIN_PASSWORD`、`LLM_*`。
3. 宿主机端口 8091，数据卷 `/opt/huxi:/data`。反向代理把 `huxi.app.tokenone.work` 指到 8091。
4. 更新：推送 main → 等 Actions 构建完成 → Portainer 里对 Stack 点 “Pull and redeploy”。

## 隐私与合规

- 脱敏在浏览器里完成：姓名、电话、座机、身份证、地址、住院号/病案号、邮箱、车牌、企业名、医保卡号替换为 `[姓名1]` 等占位符。对照表只在页面内存，不写 localStorage、不上传，关闭页面即清除。
- 合规门浏览器、服务端各判一次：红色拦截（403），黄色须本人确认（409），通过后签发 24 小时 HMAC 票据，票据绑定文本哈希。
- 服务端日志不记录请求正文；统计只记次数、耗时和判定结果。
- 医疗规则：剂量调整类请求为黄色，提示“剂量与医嘱须由医生决定”。

## 目录

```
server.js            入口
core/                三平台共用服务端模块（core v1.0.0，勿单独修改）
agents/              本平台智能体定义、默认规则、帮助内容
public/core/         三平台共用前端（脱敏、合规门、请求流程、样式、Word 导出、管理端）
public/app.js        前台单页（hash 路由）
public/assets/       主题样式、图标、封面
docs/design/         效果图 Y1–Y5
test/                单元测试（node --test）
```

## 效果图

| 文件 | 内容 |
| --- | --- |
| docs/design/Y1.png | 首页货架（弧形展台、岗位筛选） |
| docs/design/Y2.png | 病历脱敏助手 |
| docs/design/Y3.png | 出院随访助手 |
| docs/design/Y4.png | 交班记录（平板）与健康宣教（手机） |
| docs/design/Y5.png | 培训封面主视觉（用作分享图） |

> AI 生成内容仅供参考，须由医护人员核对后使用，不作为诊断或医嘱依据。
