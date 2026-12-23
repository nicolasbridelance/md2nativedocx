/**
 * The sample documents "Load an example" draws from (samples.mjs), in Simplified Chinese: same documents, same
 * order and same diagrams as en.mjs, only the words change.
 */

const FENCE = '```';

/** @type {string[]} */
export const samples = [
  `---
title: 发布一款手机应用
---

# 一个想法的旅程

${FENCE}mermaid
flowchart LR
  idea([想法]) --> proto[原型]
  proto --> test{测试通过？}
  test -- 是 --> launch[[发布]]
  test -- 否 --> rethink[重新构思]
  launch --> metrics[(数据)]
  classDef warm fill:#FDE68A,stroke:#B45309,color:#78350F
  classDef cool fill:#BFDBFE,stroke:#1D4ED8,color:#1E3A8A
  classDef green fill:#BBF7D0,stroke:#15803D,color:#14532D
  class idea,launch warm
  class proto,test,rethink cool
  class metrics green
${FENCE}

## 日程

${FENCE}mermaid
gantt
  title 距发布还有六周
  dateFormat YYYY-MM-DD
  section 设计
  原型图           :done, m1, 2026-03-02, 7d
  用户测试         :active, m2, after m1, 5d
  section 开发
  编码             :crit, d1, after m2, 14d
  发布             :milestone, l1, after d1, 0d
${FENCE}

## 团队看板

${FENCE}mermaid
kanban
  todo[待办]
    t1[首页]
    t2[通知]
  doing[进行中]
    t3[支付]@{ assigned: '小李' }
  done[已完成]
    t4[登录]
${FENCE}

## 用户的体验

${FENCE}mermaid
journey
  title 使用应用的第一天
  section 初识
    下载: 5: 顾客
    注册账号: 3: 顾客
  section 使用
    第一笔订单: 4: 顾客, 客服
    收到快递: 5: 顾客
${FENCE}

## 精力该花在哪里

${FENCE}mermaid
quadrantChart
  title 各项功能的投入与价值
  x-axis 投入少 --> 投入多
  y-axis 价值低 --> 价值高
  quadrant-1 排进计划
  quadrant-2 马上就做
  quadrant-3 放弃
  quadrant-4 再讨论
  通知: [0.25, 0.8] color: #16A34A
  深色模式: [0.3, 0.3] color: #F59E0B
  支付: [0.75, 0.85] color: #2563EB
  视频聊天: [0.85, 0.25] color: #DC2626
${FENCE}

## 代码的历史

${FENCE}mermaid
gitGraph
  commit id: "开始"
  branch payment
  commit id: "购物车"
  commit id: "银行卡"
  checkout main
  commit id: "首页"
  merge payment id: "1.0 版"
${FENCE}
`,

  `---
title: 合作社年度总结
---

# 数字里的一年

${FENCE}mermaid
pie showData
  title 营收来自哪里
  "蔬菜" : 42
  "水果" : 28
  "奶酪" : 18
  "面包" : 12
${FENCE}

## 逐月来看

${FENCE}mermaid
xychart-beta
  title "月销售额（千元）"
  x-axis [1月, 2月, 3月, 4月, 5月, 6月]
  y-axis "销售额" 0 --> 60
  bar [22, 25, 31, 38, 47, 55]
  line [20, 24, 30, 35, 44, 50]
${FENCE}

## 社员怎么说

${FENCE}mermaid
radar-beta
  title 满意度（满分 10）
  axis q["品质"], p["价格"], a["服务"], c["品类"], h["营业时间"]
  curve n["今年"]{9, 7, 8, 7, 6}
  curve v["去年"]{8, 6, 8, 5, 5}
  max 10
${FENCE}

## 每一元钱的去向

${FENCE}mermaid
sankey-beta

销售,生产者,62
销售,工资,21
销售,房租,9
销售,储备,8
生产者,蔬菜,30
生产者,水果,20
生产者,奶酪,12
${FENCE}

## 各区的占比

${FENCE}mermaid
treemap-beta
"食品"
    "蔬菜": 42
    "水果": 28
"乳品"
    "奶酪": 18
    "酸奶": 6
"烘焙"
    "面包": 12
${FENCE}

## 一年中的大事

${FENCE}mermaid
timeline
  title 合作社的一年
  section 春
    三月 : 新的草莓农户
    五月 : 十周年庆
  section 秋
    九月 : 散装区扩大
    十一月 : 社员达 500 人
${FENCE}
`,

  `---
title: 网店的架构
---

# 总览

${FENCE}mermaid
architecture-beta
  group cloud(cloud)[托管]
  service web(internet)[网站]
  service api(server)[API] in cloud
  service db(database)[数据库] in cloud
  service files(disk)[文件] in cloud
  web:R --> L:api
  api:R --> L:db
  api:B --> T:files
${FENCE}

## 上下文

${FENCE}mermaid
C4Context
  title 网店及其周边
  Person(customer, "顾客", "在线购物")
  System(shop, "网店", "商品目录和订单")
  System_Ext(bank, "银行", "刷卡支付")
  System_Ext(carrier, "快递公司", "配送")
  Rel(customer, shop, "下单")
  Rel(shop, bank, "收款")
  Rel(shop, carrier, "发货")
${FENCE}

## 一笔订单，一步一步

${FENCE}mermaid
sequenceDiagram
  autonumber
  actor C as 顾客
  participant S as 网店
  participant P as 支付
  C->>S: 结算购物车
  S->>P: 从银行卡扣款
  P-->>S: 已批准
  Note over S,P: 最多尝试三次
  S-->>C: 确认
${FENCE}

## 数据

${FENCE}mermaid
erDiagram
  CUSTOMER["顾客"] {
    int id PK
    string email
  }
  ORDER["订单"] {
    int id PK
    date day
  }
  ITEM["商品"] {
    int id PK
    string name
  }
  CUSTOMER ||--o{ ORDER : "下"
  ORDER ||--|{ ITEM : "包含"
${FENCE}

## 服务的组成部分

${FENCE}mermaid
block-beta
  columns 3
  front["网站"] space api["API"]
  space:3
  cache[("缓存")] space db[("数据库")]
  front --> api
  api --> db
  api --> cache
  style front fill:#FBCFE8,stroke:#BE185D
  style api fill:#DDD6FE,stroke:#6D28D9
  style db fill:#BBF7D0,stroke:#15803D
${FENCE}

## 一笔订单的网络数据包

${FENCE}mermaid
packet-beta
  0-15: "源端口"
  16-31: "目的端口"
  32-63: "序列号"
  64-95: "确认号"
  96-127: "数据"
${FENCE}
`,

  `---
title: 设计一个预订服务
---

# 对象

${FENCE}mermaid
classDiagram
  direction LR
  class Booking["预订"] {
    +Date day
    +int seats
    +confirm() void
  }
  class Customer["顾客"] {
    +String name
    +book() Booking
  }
  class Room["会议室"] {
    +String name
    +int capacity
  }
  Customer "1" --> "*" Booking : 发起
  Booking --> Room : 占用
${FENCE}

## 一个预订的一生

${FENCE}mermaid
stateDiagram-v2
  state "已申请" as Requested
  state "已确认" as Confirmed
  state "已取消" as Cancelled
  state "已结束" as Finished
  [*] --> Requested
  Requested --> Confirmed : 付款
  Requested --> Cancelled : 超时
  Confirmed --> Finished : 日期已过
  Confirmed --> Cancelled : 取消
  Finished --> [*]
  Cancelled --> [*]
${FENCE}

## 需求

${FENCE}mermaid
requirementDiagram
  requirement live {
    id: 1
    text: 实时显示空余座位。
    risk: medium
    verifymethod: test
  }
  performanceRequirement fast {
    id: 1.1
    text: 一秒之内响应。
    risk: high
    verifymethod: analysis
  }
  element app {
    type: application
  }
  app - satisfies -> live
  fast - derives -> live
${FENCE}

## 一次服务调用

${FENCE}mermaid
zenuml
  title 预订
  @Actor Customer as 顾客
  @Database Store as 数据库
  Service as 预订服务
  Customer->Service.预订(日期) {
    Store.查询空位(日期)
    if(有空位) {
      Store.保存(日期)
      return 已确认
    } else {
      return 已满
    }
  }
${FENCE}

## 预订码的格式

${FENCE}mermaid
railroad-ebnf-beta
title "预订码"

code = letter letter "-" digit digit digit ;
letter = "A" | "B" | "C" ;
digit = "0" | "1" | "2" ;
${FENCE}

## 事件

${FENCE}mermaid
eventmodeling
tf 01 ui RoomScreen
tf 02 cmd Book ->> 01
tf 03 evt BookingMade ->> 02
tf 04 rmo FreeSeats ->> 03
tf 05 ui ScreenUpdated ->> 04
${FENCE}
`,

  `---
title: 战略研讨会
---

# 研讨会的想法

${FENCE}mermaid
mindmap
  root((2027 战略))
    顾客
      留住老顾客
      新市场
    产品
      品质
      合理价格
    团队
      招聘
      培训
${FENCE}

## 团队会做什么

${FENCE}mermaid
venn-beta
  title 技能
  set A ["设计"]
  set B ["编程"]
  set C ["销售"]
  union A,B
    text ["产品"]
  union B,C
    text ["演示"]
  style A fill:#FBCFE8
  style B fill:#BFDBFE
  style C fill:#FDE68A
${FENCE}

## 配送为什么迟到

${FENCE}mermaid
ishikawa-beta
  配送延误
  方法
    订单集中处理
    没有优先级
  设备
    货车太小
  人员
    人手不足
  环境
    城里在修路
${FENCE}

## 价值链地图

${FENCE}mermaid
wardley-beta
title 送到家的购物篮
anchor 顾客 [0.95, 0.65]
component 订单 [0.8, 0.6]
component 网站 [0.65, 0.75]
component 仓库 [0.5, 0.45]
component 配送 [0.35, 0.7] (buy)
component 电力 [0.15, 0.9] (outsource)
顾客->订单
订单->网站
订单->仓库
仓库->配送
网站->电力
evolve 仓库 0.7
${FENCE}

## 给议题归类

${FENCE}mermaid
cynefin-beta
  title 我们的议题
  complex
    "新市场"
  complicated
    "物流"
  clear
    "开票"
  chaotic
    "网站宕机"
${FENCE}

## 研讨会的文件夹

${FENCE}mermaid
treeView-beta
  "研讨会/"
    "笔记/"
      第1天.md
      第2天.md
    "决定/"
      路线图.md
    照片/
${FENCE}
`,

  `---
title: 一个团队和它的智能体
---

# 谁做什么

${FENCE}mermaid
swimlane-beta TB
  subgraph Customer[顾客]
    request[提出请求]
    gets([收到答复])
  end
  subgraph Support[客服]
    triage{紧急吗？}
    reply[答复]
  end
  subgraph Tech[技术]
    fix[修复]
  end
  request --> triage
  triage -- 是 --> fix
  triage -- 否 --> reply
  fix --> reply
  reply --> gets
  style request fill:#FBCFE8,stroke:#BE185D
  style triage fill:#FDE68A,stroke:#B45309
  style fix fill:#BFDBFE,stroke:#1D4ED8
  style gets fill:#BBF7D0,stroke:#15803D
${FENCE}

## 帮忙的智能体

${FENCE}mermaid
agentflow-beta TB
  ticket["收到工单"]@{ shape: input }
  flow triage["分拣智能体"]
    read["阅读工单"]@{ shape: task }
    faq["search_faq"]@{ shape: tool }
    read --> faq
  end
  flow writer["答复智能体"]
    write["撰写答复"]@{ shape: task }
    ok["正确吗？"]@{ shape: decision }
    write --> ok
  end
  send["发送"]@{ shape: action }
  ticket --> triage
  triage --> writer
  ok --> send
${FENCE}

## 用例

${FENCE}mermaid
usecase-beta
direction LR
actor 顾客
actor 客服
systemBoundary 服务台
  Ask("提问")
  Track("跟踪工单")
end
顾客 --> Ask
顾客 --> Track
客服 --> Track
${FENCE}

## 典型的一周

${FENCE}mermaid
flowchart TB
  subgraph monday [周一]
    plan[计划]
  end
  subgraph week [周二到周四]
    handle[处理工单] --> review[检查答复]
  end
  subgraph friday [周五]
    wrap[总结]
  end
  plan --> handle
  review --> wrap
  classDef pink fill:#FBCFE8,stroke:#BE185D
  classDef blue fill:#BFDBFE,stroke:#1D4ED8
  classDef green fill:#BBF7D0,stroke:#15803D
  class plan pink
  class handle,review blue
  class wrap green
${FENCE}
`,
];

/** The entries of "Load an example"’s list (samples.mjs). */
export const menu = {
  random: '随机示例',
  minutes: '会议纪要',
  procedure: '操作流程',
  orgchart: '组织结构图',
  quality: '质量改进',
  launch: '产品发布',
  review: '年度报告',
  architecture: '软件架构',
  design: '服务设计',
  workshop: '战略研讨会',
  support: '团队协作',
};

/** Short documents of everyday work, offered by name. */
export const jobs = {
  minutes: `---
title: 客户门户上线
---

## 6月8日的决定

委员会决定分步上线。十家试点网点于6月15日开通访问权限，全面推广取决于他们的反馈。

${FENCE}mermaid
flowchart LR
  a["准备"] --> b["试点"] --> c["总结"] --> d["开放"]
  style d fill:#BBF7D0,stroke:#15803D
${FENCE}

## 商定的行动

| 负责人 | 行动 | 期限 |
|---|---|---|
| 李娜 | 发送邀请 | 6月12日 |
| 王强 | 收集故障 | 6月18日 |
| 张敏 | 汇报总结 | 6月19日 |
`,
  procedure: `---
title: 待处理订单
---

## 恢复流程

如果订单待处理超过十分钟，请先在支付日志中查找订单编号，再进行重试。

${FENCE}mermaid
flowchart TD
  a["查找订单"] --> b{"已收到付款？"}
  b -- "是" --> c["确认订单"]
  b -- "否" --> d["联系客户"]
  style b fill:#FDE68A,stroke:#B45309
${FENCE}

## 收尾检查

在工单中记录付款编号或联系日期。客户确认后关闭工单。
`,
  orgchart: `---
title: 客户支持部门
---

## 汇报关系

三个团队负责答复客户，各有一名主管。

${FENCE}mermaid
flowchart TD
  n0["支持总监"]
  n1["一线团队"]
  n2["技术团队"]
  n3["账务团队"]
  n4["电话"]
  n5["在线聊天"]
  n6["故障处理"]
  n7["系统对接"]
  n8["发票"]
  n0 --> n1
  n0 --> n2
  n0 --> n3
  n1 --> n4
  n1 --> n5
  n2 --> n6
  n2 --> n7
  n3 --> n8
${FENCE}

## 联系方式

非工作时间遇到紧急情况，请致电技术主管。
`,
  quality: `---
title: 缩短响应时间
---

支持团队的目标是四小时内首次答复。上周，50个请求中有36个达到了目标。

## 为什么答复迟缓

${FENCE}mermaid
ishikawa-beta
  答复迟缓
  人员
    缺勤
    夜间积压
  方法
    没有优先级规则
    手工分拣
  工具
    搜索缓慢
    两个收件箱
${FENCE}

## 本周试行

每天早上由一人处理夜间收到的请求。周五，如果50个请求中至少有45个在四小时内得到答复，团队就保留这一轮值安排。
`,
};
