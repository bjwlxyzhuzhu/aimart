# 呼吸科智能体超市（huxi）

先脱敏 · 再问AI · 医护核对。面向呼吸科医护人员的智能体货架（6 个智能体）和气道慢病全程管理工作台，患者信息先在浏览器本机脱敏再发送。

- 线上地址：https://aimart.app.tokenone.work/huxi/
- 部署：随 aimart 主镜像 `ghcr.io/bjwlxyzhuzhu/aimart:latest` 一起发布，由主站挂到子路径；也可在本目录 `node server.js` 单独运行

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

## 气道慢病全程管理工作台（`#/wb`）

对标国家临床重点专科六项一级指标，按“筛—评—诊—治—康—管”组织，覆盖气道慢病组五个方向。

| 栏目 | 做什么 |
| --- | --- |
| 驾驶舱 | 在管人数、规范管理率、随访完成率、逾期、肺康复入组进度、肺功能 A+B 级率；全程管理链；五个方向；六项一级指标佐证情况 |
| 专病库 | 慢阻肺 / 哮喘建档与评估：GOLD 肺功能分级与 ABE 分组、ACT 控制水平；规范管理缺项提示 |
| 随访台账 | 逾期 / 7 天 / 30 天到期清单；记录随访后按病情自动排下一次（E 组或未控制每月，B 组或部分控制每 3 个月，其余每 6 个月） |
| 肺康复 | 三张表（基线、床旁训练、复评），4 周入组 ≥10 例进度，前后对比（配对 t 检验），空白表 Word 下载 |
| 肺功能质控 | 按 ATS/ERS 2019 自动分级 A–F，近 30 天分布与问题排行，月报 Word |
| 戒烟门诊 | FTND 评估建档，1 周 / 1 月 / 3 月 / 6 月随访节点，院外干预活动登记 |
| 睡眠初筛 | STOP-Bang 评分与分流（便携过筛 / PSG），年度检查量 |
| 科研统计 | 慢阻肺、哮喘基线特征表（Table 1），肺康复前后对比；复制、Word、脱敏 CSV；一键转科研助手写结果段落 |
| 创建台账 | 六项一级指标佐证材料（已有 / 进行中 / 待补），对照表 Word |

演示版的数据全部虚构（固定种子生成，编号如 QD-001），只存在访问者浏览器的 localStorage，不上传服务器；“重置演示数据”可恢复。评分与统计逻辑在 `public/chronic.js`（浏览器与 Node 通用），单测 `test/chronic.test.js`。正式落地时部署在院内网、数据落服务器，HIS 走只读导入或厂家接口。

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

## 部署

本平台不再单独发镜像，随根目录的 aimart 主镜像一起部署，挂在 `https://aimart.app.tokenone.work/huxi/`（管理端 `/huxi/admin`）。
数据在 aimart 容器的 `/data/huxi`（宿主机即 `/opt/aibank/huxi`）。管理员登录与金融、医疗、海关、工匠另外三个后台统一：同一个密码、登录一处四处通用，登录后在“管理员密码”页签修改。`LLM_*` 用 aimart Stack 的环境变量。单独运行时用本平台自己的密码，同样可在后台修改。
更新：推送 main → 等 Actions 构建 aimart 镜像 → Portainer 里对 aimart Stack 点 “Pull and redeploy”。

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
public/wb.js         气道慢病全程管理工作台
public/chronic.js    慢病评分、指标、统计与演示数据（纯函数）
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
