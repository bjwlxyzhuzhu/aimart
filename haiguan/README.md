# 关员智能体超市（haiguan）

守住保密红线 · 只用公开材料。面向海关关员的智能体货架：合规拦截网关是入口，其余四个助手的输入都先过网关判定。

- 线上地址：https://haiguan.app.tokenone.work
- 镜像：`ghcr.io/bjwlxyzhuzhu/aibank-haiguan:latest`（推送 main 后由 GitHub Actions 自动构建）
- 首页 `/` 是 3D 塔楼门户（四块频道面板 + 入口环，配色沿用本平台浅色主题），工作台在 `/app`；旧的 `/#/…` 链接会自动跳到 `/app#/…`。塔楼引擎在 `public/core/tower/`（三个平台共用），本平台的配色和页面内容在 `public/assets/tower-config.js`。
- 总入口：顶栏“行业超市”回到 https://aibank.app.tokenone.work/

## 智能体

| ID | 名称 | 适用岗位 | 说明 | 效果图 |
| --- | --- | --- | --- | --- |
| cus-gate | 合规拦截网关 | 全部 | 浏览器本机红黄绿判定，边输入边高亮，不调用模型、不发请求，断网可用 | H2 |
| cus-law | 法规学习助手 | 现场关员、综合岗 | 学习要点 + 自测题，每条标注并核验出处 | 复用 H3 |
| cus-proof | 公文校对助手 | 综合岗 | 逐条“原句 / 建议 / 理由”，一键采纳 | 复用 H3 |
| cus-policy | 政策宣讲助手 | 宣讲岗 | 企业问答、宣讲稿、一图读懂（PNG 1600×900）、短视频脚本 | H3 |
| cus-research | 调研写作助手 | 调研岗 | 报告提纲 + 分节草稿 + 建议补充的公开数据 | 复用 H3 |

- **出处校验**：模型返回的“第N条”会在原文里逐条核对（中文与阿拉伯数字条款号都支持），找不到的显示灰色“未找到出处”，不会展示编造的出处。点击出处标签可展开原文条款。
- **知识库**：管理端上传公开法规、政策原文（PDF / DOCX / TXT，≤20MB），服务端抽取纯文本并过合规门，红色内容拒收，文件名由服务端重新生成。镜像内置 3 份标注“示例”的演示材料（非官方原文），可在管理端删除。
- **离线**：网关页面由 Service Worker 缓存，培训现场断网后仍可打开使用；规则取不到时使用内置默认规则 `public/assets/rules-default.js`。
- **手机端（H4）**：首页顶部行业选择（金融、医疗、海关、工匠），列表与桌面端一致为 5 个智能体。

没有配置模型时，各助手返回规则版结果，页面标注“示例输出（未接入模型）”。

## 本地运行

```bash
npm install
ADMIN_PASSWORD=change-me PORT=8092 DATA_DIR=./data node server.js
# 打开 http://localhost:8092 ，管理端 http://localhost:8092/admin
npm test
```

## 环境变量

| 变量 | 说明 | 默认 |
| --- | --- | --- |
| `PORT` | 监听端口（容器内 80） | 8080 |
| `DATA_DIR` | 数据目录（容器内 /data，需挂载卷） | ./data |
| `ADMIN_PASSWORD` | 管理端密码；留空则首次启动生成到 `/data/admin-initial-password.txt` | 空 |
| `LLM_PROVIDER` | `tokenone` / `deepseek` / `custom` | tokenone |
| `LLM_BASE_URL` | OpenAI 兼容接口地址 | 空 |
| `LLM_API_KEY` | 模型 Key，只在服务端使用 | 空 |
| `LLM_MODEL` | 模型名 | deepseek-chat |

## Portainer 部署

1. 首次部署前在 GitHub → Packages → aibank-haiguan → Package settings 把镜像设为 Public（或在 Portainer 配置 ghcr.io 登录）。
2. Portainer → Stacks → Add stack，粘贴 `docker-compose.portainer.yml`，填写 `ADMIN_PASSWORD`、`LLM_*`。
3. 宿主机端口 8092，数据卷 `/opt/haiguan:/data`（知识库文件在 `/opt/haiguan/kb/`）。反向代理把 `haiguan.app.tokenone.work` 指到 8092。
4. 更新：推送 main → 等 Actions 构建完成 → Stack 点 “Pull and redeploy”。

## 默认合规规则

- 红色（拦截）：布控、布控指令、风险参数、查验指令、内部通报、未公开案件、秘密、机密、绝密、内部资料、缉私线索。
- 黄色（本人确认后脱敏）：企业名、手机号、身份证号等个人信息，报关单号、提运单号，18 位疑似报关单号。
- 管理端“合规规则”可以增删词条并写判定理由，保存后写入 `/data/rules.json`。

## 接口

除三平台通用接口外：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/kb | 知识库文档列表 |
| GET | /api/kb/:id/text | 文档纯文本与条款列表 |
| POST | /api/admin/kb | 上传（管理员；原始字节，文件名放 `X-Filename` 头，URL 编码） |
| DELETE | /api/admin/kb/:id | 删除（管理员） |

## 效果图

| 文件 | 内容 |
| --- | --- |
| docs/design/H1.png | 首页货架 |
| docs/design/H2.png | 合规拦截网关 |
| docs/design/H3.png | 政策宣讲助手 |
| docs/design/H4.png | 手机端三屏（列表按 PRD 修正为 5 个智能体） |
| docs/design/H5.png | 宣传主视觉（分享图） |

> 仅处理公开材料。涉密、内部敏感信息及个人信息不得输入。AI 结果须经本人审核。
