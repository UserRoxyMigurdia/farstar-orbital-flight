# 远星 · 开发交接

给换了电脑或会话后继续做《远星 · 回声盲区》的人。玩法和完整键位见 [README](README.md)。本页记录已确认的取舍、工程入口、容易破坏的行为和最近一次验证。

**交接基线**　`main` 的游戏提交 [7502680](https://github.com/UserRoxyMigurdia/farstar-orbital-flight/commit/7502680bb359fb80ca6562c5d0c5042e3c5bd03d) 已包含月球车、A-03、回环舱室、电梯和跑步改进。上次发布的 `v3.4.0` 指向 `6a6c9cd`，不含这些改进。包版本仍为 3.4.0，判断进度请看提交和文件。下一项开发内容以新会话的要求为准。

## 在新机器上接着做

```sh
git clone https://github.com/UserRoxyMigurdia/farstar-orbital-flight.git
cd farstar-orbital-flight
git status -sb
git log -3 --oneline
```

- **只想玩**　用开启硬件加速、支持 WebGL 2 的 Chrome 或 Edge 打开根目录 [index.html](index.html)。这是自包含的离线版，直接双击即可。
- **要改代码**　使用 Node.js 和 npm。本次验证环境为 Node 24.24.0、npm 11.21.3。第一次在仓库根目录运行 `npm ci`。已有工作目录先看未提交改动，保留本地工作。
- **最快看到最新内容**　启动后按 **End → B**，等玄鲸升降台着地，按 **G** 朝向 07 号车，按住 **Shift + W** 走近，按 **E** 上车。详细路线见 [月球车与 A-03](README.md#月球车与-a-03-转运大厅)。
- **换机器会丢什么**　浏览器本地的调查日志、外勤进度和控制偏好不会随 Git 同步。月球车位置只随本局飞行状态保留。旧机器的 `dist/`、截图、录屏、ZIP 和 `node_modules/` 都由本地生成。

### 可直接贴到新会话的说明

> 继续开发 FARSTAR 远星。请先读仓库根目录 HANDOFF.md，检查当前分支、最近提交和未提交改动，然后按我这次的要求工作。用中文沟通，保留 WebGL 2、九艘飞船和现有操控。优先保证真实尺度、惯性、自然光和能步行通过的空间，界面保持克制。只改和验证本次涉及的系统。改游戏源码后更新根目录 index.html。等我明确要求再 push 或发布 Release。

## 已经定下来的方向

- **写实视觉，操作易上手。** 延续有服役痕迹的工程设计。结构有受力与使用逻辑，舱门、座椅、通道和设备按人的比例搭建。保留金属磨损、舱段接缝、热变色和自然明暗。放大看船时保持原有场景光源。
- **保留物理后果和驾驶辅助。** 保持惯性、提前反推、低重力、碰撞和结构损伤。早期“完全手动”的方向已调整，保留自动归零、持续对齐、巡航、自动对接和时间倍率。HUD 优先显示航向、距离、制动和下一步动作，详细数字放到按需展开的界面。
- **空间要连得上。** 对接后从船内沿接口走进站，使用感应门和站位触发。能靠走动完成的转场优先这样做。驾驶、上下车、使用设备等有明确意图的动作保留按键和触屏入口。
- **世界观与玩法。** 国际组织用“星际通航署 / Interplanetary Transit Authority / ITA”。保留中英文及不同语种的名称。天枢外勤已有探索、残骸打捞、救援和交付升级，主线调查另有日志。新玩法可沿这些系统扩展。场驱、反重力、星门和行程压缩是科幻设定，月面地形由程序生成。
- **保留探索尺度。** 太阳系直航、星门捷径和近距试飞共存。土星环可以实飞，近景环冰参与碰撞。行星近景按距离和接近速度提前加载，入气时应能穿过云层、看到零件逐步脱落。当前能让飞船着陆并出舱的是月球，地球赤道基地通过电梯进入。
- **控制改动范围。** 只追到真实依赖。例如改对接接口就看具备该接口的船和站，改月球车就看月面、上下车和车辆相关碰撞。保留旧飞船和选型稿。大型造型尚未定案时，先用独立白模页面比较再精做。

## 已选模型与可用空间

九舰注册表见 [harbor.js](src/harbor.js) 和 [prototypes.js](src/prototypes.js)。机库前六位为 Kestrel 鹰隼、游隼、远星七号、玄鲸、Ombra 日晷、Lumen 长炬。日晷、长炬分别沿用 A05、A08。

| 机位与代码 | 已确认的外形与空间 |
| --- | --- |
| 4 · 玄鲸 YX-12 · `heavy` | 默认舰，初代双层指挥舱，独立驾驶仪表 |
| 7 · 天碑 YX-13 · `tower` | F05 逆折型 078，悬浮停泊、舰腹反重力门，目前与玄鲸共用舱室 |
| 8 · 垒城 YX-14 · `cargo` | F06 紧凑型 049，六台圆喷口主机，大货舱、高架栈道和尾部气闸 |
| 9 · 回环 YX-15 · `halo` | F01 后掠型 024，悬浮停泊、舰腹反重力门，舰首经中轴和辐廊连通完整椭圆环舱 |

- **地月 A 期**　A01-2 双阙、A02-5 叠崖、A02-6 Kivi 岩港、A03-3 Ría 岔湾、A04-3 千帆。两座城市都保留，城市造型已放弃巨型圆环。千帆已移到月面。设施能导航到达，内部开放程度各不相同。
- **双阙 B 期**　B01-3 飞梁客货轿厢、B02-2 三岬、B03-3 折枝、B04-3 栖桥、B05-2 远弦。主要步行区域是换乘港、轿厢和地球赤道基地。沿线设施以外景为主。
- **造型参考**　[舰船选型](星舰白模选型.html) · [第二轮](星舰白模选型-第二轮.html) · [船体与舱室对照](船体与舱室对照.html) · [地球巨构](地球巨构选型-A期.html) · [双阙电梯](双阙电梯白模选型-B期.html)。这些页面独立于游戏。内外景分开渲染，外廓对照还需要实际走查净空。天碑与回环的实装尺寸已放大，修改时联动检查模型、碰撞分段、视点和入口。

## 上手路线与容易改错的行为

| 要看什么 | 从哪里开始 | 应当看到什么 |
| --- | --- | --- |
| 月面接驳 | 出航前 **End → B**，落地后按 **G**，走到 LRV 07 按 **E** | 07 初始朝向 A-03 下客区，12 在充电棚。**W/S** 前进或倒车，**A/D** 转向，**空格** 刹车，**C** 切视角，**G** 切换基地和飞船指引。车辆由玩家驾驶 |
| 转运大厅 | 刹停按 **E** 下车，走向 A-03 人员门 | 外门、均压、内门自动联锁。可去观景廊、休息区、货运调度区，能原路返回。设备为陈设，货运卷闸和其他厂房仍封闭 |
| 进回环、垒城 | 地球出航前 **B → 9 → Enter → F4** 看回环，换成 **8** 看垒城 | **WASD** 走动，**Shift** 快走，**C** 切视角。回环磁靴会改变脚下方向，垒城有上下层和横桥 |
| 近距试飞 | 出航前按 **N → D → 设施号 → K**，再按 **9** | **1** 双阙自动对接，**5** 千帆进场，**7** SELENE 门前停靠。地月菜单中的 **6** 是月球跟踪目标，**5** 才是船厂 |
| 双阙下行 | 锁紧后沿黄线步行进轿厢，站在前窗感应区 2.5 秒 | **8** 切 1/4/16 倍，**F** 使用服务设施。玩家飞船留在港口，运输的是货柜和独立的 YX-08 公务机。返程沿蓝线回座，按 **S** 脱锁 |
| 星门连接 | 接近初代门或月轨 SELENE，按提示用 **G** 连接，选节点后按 **Enter** | 两扇门独立记忆目的地。约 4.8 秒内收缩再展开，通道关闭，门体仍有碰撞。重开后手动穿门 |

**飞行时注意区分视角和离座。** 四艘重型舰默认鼠标转向、A/D 侧移、Q/E 滚转、W/S 正反推、Shift/Ctrl 升降，另有旧布局。空格开关相对速度匹配，0 跟踪朝向，9 巡航或自动对接，8 或下方滑条调到最高 16×。空格在月面步行时控制背包，在车内刹车。切换输入模式时检查按键释放和多指触控。

- **C** 进出第一人称时保留巡航和时间倍率。**F4** 真正离座会取消巡航、关主驱。注液后需要回收 30 秒，回收和舱内漫游时飞船仍按惯性飞行，碰撞仍生效。
- 重型舰 **X** 启动场驱准备。现行为 120 秒准备，再加 30 秒告警倒数。巡航等待期间仍跟踪目标。手动飞行需提前反推，推进中的剧烈转向可能导致结构损伤。

## 从哪里改

下表中游戏模块均位于 [src/](src/)。从相关的一行开始，按实际调用链展开。

| 范围 | 入口和联动点 |
| --- | --- |
| 游戏循环和输入 | `main.js` 切换飞行、漫游、对接等模式，`input.js` 处理飞行输入。界面从 `shell.html`、`hud.js`、`hud.css` 及各模块 CSS 进入 |
| 飞行状态 | `flight.js`、`sim-core.js`、`sim-driver.js`、`sim-worker.js`。飞行物理目标 120 Hz，支持 Worker 和主线程回退 |
| 导航和推进 | `navigation.js`、`autopilot.js`、`auto-profile.js`、`auto-world.js`、`velocity-match.js`、`titan.js`、`thrust-profile.js`、`docking.js` |
| 渲染与性能 | `scene.js` 组织场景，`fleet-models.js` 创建舰体，`residency.js` 负责缓存回收，`quality.js` 管理动态分辨率。F2 看帧率、比例和物理后端 |
| 舰内与人物 | `deck-walk.js`、`ship-decks.js`、`halo-layout.js` / `halo-deck.js`、`cargo-layout.js` / `cargo-deck.js`。复用 `cabin-kit.js`、`habitat-kit.js`、`crew.js`、`suit-gait.js`。玄鲸面板见 `whale-panel.js` |
| 对接与电梯 | `ship-passage.js`、`dock-bridge.js`、`transit-hall.js`。行程和活动范围见 `elevator.js` / `lift-motion.js`，轿厢见 `elevator-car.js`、`lift-fittings.js`、`lift-observatory.js`，外景见 `tether-view.js`、`tether-stops.js`、`equator-port.js` |
| 月球与船厂 | `lunar.js`、`lunar-grid.js`、`lunar-layout.js`、`lunar-yard.js`。机位与停放舰见 `lunar-berths.js`、`lunar-fleet.js`。设施状态与飞行碰撞见 `earthworks.js`，绘制见 `facility-mesh.js` |
| 天体和参考系 | `system.js`、`solar.js` 管理行星和日心飞行。物理量用米、秒、千克，切换参考系时同时处理姿态与相对速度。黑洞见 `blackhole.js`、`lensing.js`、`accretion.js`，土星环见 `ring-space.js` / `ring-mesh.js` |
| 星门、行星与损伤 | `gate-console.js`、`gate-switch.js`、`selene.js`、`gate-light.js`。行星近景与入气从 `surface-stream.js`、`weather-glsl.js`、`atmosphere.js`、`entry-fx.js`、`shedding.js`、`fracture.js` 进入 |
| 调查和外勤 | `survey.js` / `journal.js` 负责调查，`station.js`、`contracts.js`、`rescue.js` 负责外勤和结算 |

### 最近改动的关键约束

1. **月面坐标。** [eva-walk.js](src/eva-walk.js) 以当前降落点为局部切平面，[apron-visit.js](src/apron-visit.js) 在它和千帆场地坐标之间转换。场地以米为单位，+Y 向上，车头局部朝 −Z。初始 `(x, z)` 为 A-03 锚点 `(-106, -133)`、07 号车 `(-22, -50)`、12 号车 `(-95, -130)`。换舰后仍要回到同一块地面。
2. **气闸与实体。** [lunar-depot.js](src/lunar-depot.js) 负责外壳，[lunar-terminal.js](src/lunar-terminal.js) 负责室内和门扇，[terminal-layout.js](src/terminal-layout.js) 描述相对锚点的实体，[terminal-access.js](src/terminal-access.js) 处理联锁。两门局部 z 为 1.4 和 −3 米。飞行用外包围体 `stationHull`，步行排除它，改用墙、家具、顶棚和动态门缝。改门洞时同步改动可视模型、通过宽度、开门触发与相机避让。检查中途折返和第一人称候闸。
3. **驾驶与停放。** [rover-spec.js](src/rover-spec.js) 共享轮距、尺寸和眼点，[rover-drive.js](src/rover-drive.js) 处理六轮接地、转向与制动，[lunar-rover.js](src/lunar-rover.js) 画车，[eva-scene.js](src/eva-scene.js) 画人、轮印和月尘。月面活动按最多 1/60 秒子步推进。车速上限前进 18 m/s、倒车 6 m/s。检查打满方向时轮胎外缘、靠墙换侧下车、原车位清空和船旁起飞。长舰靠车时还要按舰体分段细查，单用大包围体会误撞。
4. **跨线程状态。** 玩家驾驶时车在 `pose.apron.cars`，下车后经 `act('parkRovers', …)` 写入 `Flight.parkedRovers`。若只改主线程的飞行对象，下一份 Worker 快照可能覆盖它。新增持久到本局的状态时，检查 `pilot`、`snapshot`、`restoreFlight` 和 `reset`，不要把 Three.js 场景节点传进物理线程。
5. **加载卡顿。** 继续用 Three.js / WebGL 2。保留月面网格增量更新、分帧预热、云层预取和电梯沿途模型的分批解压。改 B 期沿途三站或旁路模型后用 `npm run build:stops` 重生成 `src/tether-stops.json`，再构建游戏。部分运行时代码直接引用 `design/`，换机器请克隆完整仓库。

## 构建、验证与提交

[build.mjs](build.mjs) 用 esbuild 先打包飞行 Worker，再打包主程序并注入样式、脚本和署名。**只在源码里改逻辑**。根目录 `index.html` 是受 Git 跟踪的离线产物，约 76.6 MiB。不要整行打印或手工改它，也避免直接打印大型 JSON、压缩数据和选型 HTML。检索可用 `rg -n -M 160 "关键词" src -g "*.js"`。

| 什么时候 | 在仓库根目录运行 |
| --- | --- |
| 改游戏代码后 | `npm run build`，打开更新后的 `index.html`。如需静态站另跑 `npm run build:web`，通过 HTTP 提供整个 `dist/web/` |
| 改月球车或 A-03 | `node --test qa/rover-drive.test.js qa/lunar-transfer.test.js`。涉及行走或飞船起降再加 `qa/eva.test.js qa/lunar.test.js` |
| 验收出舱、开车、进站 | 构建后跑 `node qa/lunar-transfer.mjs` 和 `node qa/lunar-transfer.mjs --touch`。现有 `npm test` 采用显式清单，尚未包含上面两个新增测试文件 |
| 改舰内、步态或电梯 | 按需选择 `npm run test:ship-decks`、`node --test qa/suit-gait.test.js qa/lift-motion.test.js`、`npm run test:elevator`。取景用 `node qa/interior-views.mjs`，下降性能对比用 `node qa/lift-benchmark.mjs --warm` |
| 改导航、星门或物理线程 | 按需选择 `npm run test:autopilot`、`npm run test:gate-contact`、`npm run test:selene`、`npm run test:runtime` |
| 需要离线压缩包 | `npm run build:mini` 重新构建并校验 ZIP。Windows 用 `tar.exe`，其他系统用 `zip` 与 `unzip` |

[qa/browser.mjs](qa/browser.mjs) 用 Playwright 启动 Chrome 通道，机器上需要装 Chrome。默认回放根目录离线版，可用环境变量 `GAME` 指定文件。触屏回放是浏览器模拟。截图在 `qa/`，未纳入 Git。

**基线验证记录**　游戏提交 `7502680` 已通过月面、出舱、接驳和驾驶相关的 41 项逻辑测试，以及桌面和模拟触屏接驳回放。整理本页时用 Git 跟踪文件另建副本，重新安装依赖，两种构建通过，离线产物与仓库版本逐字节一致。单独重跑的 14 项接驳与驾驶测试通过。

**提交习惯**　推送目标为 `origin/main`。先核对工作区和暂存范围，保留他人改动。游戏更新一并提交源码、相关验证和构建后的 `index.html`。只改文档无需重打包。保留 HTML 内 Three.js 和贴图署名。用户说“push”时提交并推送，核对远端提交号。明确要求 Release 时再处理版本、标签、发布说明和附件。
