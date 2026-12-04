# 匠链 Web（jianglian）

查保密 · 脱敏 · 工匠作答，原文不出本机。面向制造业一线工人、班组长、工匠和企业管理员的工匠智能体货架（Web 版，J1–J5）。移动端 MVP 仍在 AIshalong 的 `/jianglian/`。

- 线上地址：https://jianglian.app.tokenone.work
- 镜像：`ghcr.io/bjwlxyzhuzhu/aibank-jianglian:latest`（推送 main 后由 GitHub Actions 自动构建）
- 首页 `/` 是 3D 塔楼门户（四块频道面板 + 入口环，配色沿用本平台浅色主题），工作台在 `/app`；旧的 `/#/…` 链接会自动跳到 `/app#/…`。塔楼引擎在 `public/core/tower/`（三个平台共用），本平台的配色和页面内容在 `public/assets/tower-config.js`。

## 页面

| 页面 | 路由 | 内容 | 效果图 |
| --- | --- | --- | --- |
| 干活 | `#/` | 问候、拍照（只在本机预览）/ 按住说话（Web Speech，zh-CN）/ 打字，本机查保密并路由到对口的 Skill；待我审批、今日练习进度环、智能助手推荐 | J1 |
| 货架 | `#/shelf` | 搜索（可直接描述问题）、产业链与岗位族筛选、Skill 与工匠智能体两栏、详情抽屉与开通（开通状态存本机） | J2 |
| 工作台 | `#/a/:id` | 锻造缺陷诊断：材料牌号、锻件类型、温度/变形量/火次、缺陷现象 → 最多 5 个原因（相对可能性，非统计概率）+ 排查顺序 + “以下判断需现场师傅确认” | J3 |
| 师徒 | `#/mentor` | 每日 5 题（点选或语音作答）、师傅文字与语音点评（≤60 秒）、工匠档案五维雷达 | J4 |
| 驾驶舱 | `#/cockpit` | 企业管理员：KPI、各车间调用、合规率环图、待审批 Skill、工匠影响力榜；演示数据可一键清除 | J5 |
| 我的 | `#/me` | 称呼与车间（存本机）、提交 Skill（名称、适用工序、要点、3 个示例问答）、提交记录 | — |
| 消息 | `#/msg` | Skill 审批结果、工单审批、师傅新点评 | — |

## 货架

| ID | 名称 | 类型 | 工匠 |
| --- | --- | --- | --- |
| jl-forge | 钛合金锻造缺陷诊断 | Skill | 李师傅 v1.2 |
| jl-weld | 钛合金焊接技能包 | Skill | 赵师傅 v1.1 |
| jl-grind | 磨齿机故障诊断 | Skill | 王师傅 v2.1 |
| jl-stock | 库存与材质书 | Skill | 陈工 v1.2 |
| jl-order | 工单流转（起草 → 提交审批） | 工匠智能体 | — |
| jl-machining | 钛合金加工助手 | 工匠智能体 | 王师傅 |
| jl-maint | 设备维护专家 | 工匠智能体 | 陈工 |
| jl-process | 工艺优化顾问 | 工匠智能体 | 李师傅 |
| jl-weldqc | 焊接质量管控 | 工匠智能体 | 赵师傅 |

工匠均为演示人物。用户提交的 Skill 经企业管理员审批后上架，由 `jl-skill` 执行；同名 Skill 再次通过时版本号 +0.1。没有配置模型时，按工匠经验库规则作答，页面标注“示例输出（未接入模型）”。

## 角色

一线工人 / 班组长 / 工匠 / 企业管理员，右上角切换，存本机。选“企业管理员”需输入管理员密码（与管理端同一密码，连续输错 5 次锁 15 分钟），通过后显示驾驶舱，可审批 Skill 和工单。选“工匠”可在师徒页给练习题录点评。

## 合规

- 红色（本机拦截，不发送）：军品、涉密、机密、绝密、秘密级、军工型号、保密项目、国防订单、型号任务、`JP-xxxx` 军品编号、军图号、GJB/WJ 标准。
- 黄色自动脱敏（无需确认）：客户名、工单/订单号（GD/WO/DD/PO）、批次号、图号（TH-xxx）、设备编号（“3号锻压机”）、金额，以及姓名、电话等个人信息 → `[客户1]`、`[单号1]`、`[图号1]`、`[设备1]`。规则在管理端“合规规则”可改，第三列写 `脱敏:customer` 即自动脱敏。
- 本机路由：一句话交给哪个 Skill 在浏览器里按关键词判断，原文不出本机。照片只在本机预览，不上传。语音转文字由浏览器的语音识别完成。
- Skill、点评、题库是全厂共享内容，含涉密字样拒收（403），含客户名、单号等内部信息拒收（422）。
- 工单提交的是脱敏后的单据，审批人只看到占位符。

## 本地运行

```bash
npm install
ADMIN_PASSWORD=change-me PORT=8093 DATA_DIR=./data node server.js
# 打开 http://localhost:8093 ，管理端 http://localhost:8093/admin
npm test
```

环境变量与呼吸科、海关平台一致：`PORT`、`DATA_DIR`、`ADMIN_PASSWORD`、`LLM_PROVIDER`、`LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`。

## 数据（/data）

`skills.json` 用户提交的 Skill · `approvals.json` 工单 · `quiz.json` 题库 · `reviews.json` 点评 · `audio/` 点评语音 · `crafts.json` 工匠档案 · `jl-config.json` 驾驶舱（演示开关、影响力权重）· 以及通用的 `agents.json`、`rules.json`、`stats.json`、`config.json`。

## Portainer 部署

1. 首次部署前在 GitHub → Packages → aibank-jianglian → Package settings 把镜像设为 Public（或在 Portainer 里配置 ghcr.io 登录）。
2. Portainer → Stacks → Add stack，粘贴 `docker-compose.portainer.yml`，填 `ADMIN_PASSWORD`、`LLM_*`。
3. 宿主机端口 8093，数据卷 `/opt/jianglian:/data`。反向代理把 `jianglian.app.tokenone.work` 指到 8093。
4. 更新：推送 main → 等 Actions 构建完成 → Portainer 里对 Stack 点 “Pull and redeploy”。

## 目录

```
server.js            入口
core/                三平台共用服务端骨架（core v1.0.0）
agents/              货架定义、工匠经验库、合规规则、题库、匠链接口（routes.js）
public/core/         三平台共用前端（脱敏、合规门、请求、图标、管理端）
public/app.js        匠链前台
public/admin-extra.js 管理端专属页签：Skill 审批、工单审批、练习题库、师傅点评、驾驶舱设置
docs/design/         J1–J5 效果图
```
