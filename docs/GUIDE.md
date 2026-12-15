# WindArt 使用指南

[在线体验](https://tingfeng347.github.io/windart/) · [返回仓库](../README.md) · [作品预览](PREVIEWS.md) · [启动](#启动) · [游戏操作](#玩游戏) · [素材来源](#实现和参考来源)

下文的本地链接需要先[启动服务](#启动)。打开[本期新作](http://localhost:4173/?gallery=new)可直接点图体验，也可以在[完整作品集](http://localhost:4173/?gallery=all)里按创作、游玩和商店筛选，或随机打开一件。十五件作品都支持中英文，可随窗口大小和屏幕方向调整布局。

点九点图标，顶部是当前作品，下面列出其他作品。点封面回到当前画面，点「作品集」浏览大图。掌机的组装、游戏库、设备和操作说明都在掌机封面下方。也可以用方向键选择作品，按 Enter 打开，按 Esc 收起菜单。两家商店保留了原站入口。

![英文横屏的 WindArt 作品切换菜单](menu.webp)

## 切换外观

在作品集或掌机首页点右上角的月亮、太阳图标，可一键切换亮暗色。在任意演示的九点菜单里，可选「亮色」「暗色」或「跟随系统」。首次打开默认跟随系统。手动选择保存在当前浏览器，同一站点的其他标签页会同步更新，换设备后可以单独设置。

掌机首页右上角有两张色卡。左边是经典「蓝图」，保留浅蓝和深蓝工程图。右边是默认配色，亮色「朱砂」用暖白方格纸和朱红电路板，暗色「黑金」用金色刻线和深红按键。在游戏库或游玩时，也可以点九点菜单里的「切换配色」。色卡选择只用于掌机，浏览器会单独记住它。切换时，屏幕里的游戏预览和游玩画面保持原色，进度也会保留。

轨道城与邮局的初始风景会随主题变换昼夜，也可在画面上单独切换。编辑过的明信片、收到的卡片与手动选择的城市昼夜模式会保留原有时间。商品、釉色和印刷纸样保留原色。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="studios-dark.png">
  <img alt="工程拆解室、棕榈海湾、光影雕塑馆、微粒暗房和借景的作品集封面" src="studios.png">
</picture>

[亮色预览](studios.png) · [暗色预览](studios-dark.png)

## 启动

本机使用 Node.js 24 验证。安装依赖后，推荐用局域网模式启动，这样手机和掌机也能接力。

```sh
npm ci
npm run lan
```

打开 [本机首页](http://localhost:4173/)。手机和掌机使用终端显示的 LAN 地址，也可以在电脑的作品集右上角打开二维码。默认端口被占用时，可用 `PORT=4180 npm run lan` 更换。电脑需要保持运行，设备之间要能通过同一局域网互访。页面及字体、模型、图片均由本机提供，使用时不依赖外部站点。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 只在本机开发，Vite 热更新 |
| `npm run build` | 生成静态文件到 `dist/` |
| `npm run preview` | 本机预览静态构建 |
| `npm run lan` | 构建并启动局域网服务，支持扫码和链接接力 |
| `npm run previews` | 用支持 WebGL 2 的 Chrome 在空白会话中重新截取中英文、亮暗色共 60 张作品集封面并构建 |
| `npm test` | 测试游戏、存档、各工作室的计算逻辑、货架尺寸和接力接口 |
| `npm run test:browser` | 使用已安装的 Chrome 和临时回环服务验证完整交互，可通过 `CHROME_PATH` 指定浏览器 |

仅 `npm run lan` 包含本项目的接力服务。开发或静态预览仍能切换游戏、设备视图和语言，保存本地进度。启动局域网服务时，请使用可信网络。服务只提供 `dist/` 下的站点及接力接口，不提供账号同步。

## 静态部署

[本机首页](http://localhost:4173/)和 [GitHub Pages](https://tingfeng347.github.io/windart/) 都默认打开作品集的「全部」分类。要直接进入[蓝图掌机](http://localhost:4173/?demo=arcade)，使用 `?demo=arcade`。分享单件作品时，复制地址栏中的链接即可，例如[远方邮局](https://tingfeng347.github.io/windart/?demo=post)。

在仓库的 **Settings → Pages** 中选择 **GitHub Actions** 作为发布来源。[发布工作流](../.github/workflows/pages.yml)在推送到 `main` 时使用 Node.js 24 安装依赖、运行测试，随后构建并发布 `dist/`。在本机执行 `VITE_GITHUB_PAGES=true npm run build` 和 `npm run preview` 可以预览同一版本。

[GitHub Pages 只托管静态文件](https://docs.github.com/zh/pages/getting-started-with-github-pages/what-is-github-pages)。线上版可直接扫码分享作品集或明信片，游戏进度保存在当前浏览器。游戏的跨设备接力需要[局域网服务](../scripts/serve.mjs)，只在本地版提供。

## 本期新作

### 工程拆解室

在[金属支架](http://localhost:4173/?demo=astra)上拖动旋转，用滚轮或双指缩放。打开「标注」，点击尺寸放大细节。切到「动态剖切」移动剖面，或切到「工程图」平移、缩放图纸。底部可以下载 STEP 模型或 SVG 图纸。

点右上角的全屏图标或按 F，模型会移到窗口中央。放大时说明文字自动收起，视图按钮移到底部。按住 Shift 拖动、用鼠标右键拖动或用双指移动可以平移。点缩放百分比恢复原始比例，双击画面还可以复位角度。

- [PCB 分层](http://localhost:4173/?demo=astra#model=pcb&view=layers)可以调整层间距。点 L1 到 L8 单看一层，再点一次回到叠层。「信号」视图展示了处理器和内存之间的走线。
- [柔性电路](http://localhost:4173/?demo=astra#model=flex&view=bend&progress=37)可以拖动滑杆，在折叠和铺平之间停在任意位置。

复制地址栏链接可以分享所选模型、视图、滑杆位置和板层。浏览器没有 WebGL 2 或显卡暂时中断时，Canvas 继续绘制同一套模型。旋转、剖切、分层和弯折仍可操作，材质和光照会简化。点击「原版演示」或打开视频片段链接可观看视频，点击「交互模型」返回。模型和图纸用于观察结构，未做制造或电气验证。

### 棕榈海湾

打开[棕榈海湾](http://localhost:4173/?demo=palmline)，按 W、A、S、D 或方向键驾驶，空格拉手刹。停车后按 F 下车步行，再靠近车辆按 F 上车。按 C 切换视角，按 R 回到道路。触屏可以同时按住方向和油门，拖动画面环顾四周。

点小地图或按 M 可以标记目的地。按 Esc 打开暂停菜单，在「任务」里选择落日巡游、环城计时赛、午夜速递或沙滩寻宝。车库可以换漆，余额、任务纪录、已购车漆和当前颜色保存在当前浏览器。初始光线随 WindArt 主题变化，按 T 手动切换时段后以游戏里的选择为准。

打开九点菜单或离开作品，驾驶和声音会暂停。驾驶需要 WebGL 2，不支持时会显示场景预览和返回作品集的入口。

### 光影、照片和庭院

- [光影雕塑馆](http://localhost:4173/?demo=shadow)里，拖动雕塑，让墙上的碎影拼成归燕。按住 Shift 可以微调，接近目标时会自动对齐。点「自制雕塑」输入一个字，或用手指画轮廓，再试试黄铜、胡桃木和雾面玻璃。
- [微粒暗房](http://localhost:4173/?demo=grain)接受拖放或从设备打开照片。选星尘、针雕、玻璃或丝线，调整密度、起伏和光向。拖动旋转，滚轮或双指缩放，双击复位。照片只在本机处理，刷新后会回到胶片相机示例图。浏览器会记住材质和三个滑杆的值。
- [借景](http://localhost:4173/?demo=garden)里，拖动画面换视角，轻点池水，调时间和天气。花种实验室和一日陶坊的「去插花」可以把作品带到窗前。「寄明信片」会把窗景交给远方邮局，可继续写字、换邮票或配乐。点「原风景」能恢复之前的山水画稿。

三件作品均支持导出 PNG。未启用 WebGL 2 时提供 Canvas 简化预览，光泽、景深和动态天气等细节会有差异。[实现、参考作品与示例图来源](ARTWORKS.md)

## 其他创作和游玩作品

| 入口 | 可以试什么 | 实现 |
| --- | --- | --- |
| [花种实验室](http://localhost:4173/?demo=pollen) | 选花粉杂交，拖动花朵换角度，调节开放程度，把喜欢的花收进花册或印成邮票。 | [种子、性状和花名](../src/studios/flowers.js)、[三维花瓣](../src/studios/botanical.js) |
| [轨道唱机](http://localhost:4173/?demo=groove) | 在五圈音轨上点按或滑动写节拍，调整速度和摇摆，混合四种预设的变奏，导出四小节 WAV。 | [音色和离线混音](../src/studios/beats.js)、[Web Audio 播放](../src/studios/transport.js) |
| [远方邮局](http://localhost:4173/?demo=post) | 拖太阳换光线，沿天空划出自己的山脊，切换海湾、岬角和沙谷。写字、翻面、保存双面图片或分享有配乐的链接。 | [程序绘景](../src/studios/landscape.js)、[明信片编码](../src/studios/letter.js) |
| [引力剧场](http://localhost:4173/?demo=gravity) | 拖星核，长按留出一个吸引或排斥点。回拨最近十秒，改变星核位置后继续，观察新的运动轨迹。 | [粒子积分与轨迹快照](../src/studios/orbit.js)、[WebGL 星光](../src/studios/starlight.js) |
| [一日陶坊](http://localhost:4173/?demo=kiln) | 在不同高度水平拖动拉坯，调棱纹、选釉色，烧制后保存作品图或导出带内壁的 STL。 | [旋转体与 STL](../src/studios/pottery.js)、[釉面着色](../src/studios/wheel.js) |
| [微缩轨道城](http://localhost:4173/?demo=metro) | 选 C 线依次点 7、4、1、2、3，接通九站。切到夜晚，观察乘客换乘与送达人数。 | [寻路、换乘](../src/studios/railway.js)、[等距城市](../src/studios/harbour.js) |
| [双面活字](http://localhost:4173/?demo=press) | 输入两句话，点 A、B 或横向拖动看另一面。打开纸样，横向打印，沿实线向外、虚线向内折叠。也可直接用[白昼与夜色样张](fold-type.pdf)。 | [折面投影](../src/studios/folds.js)、[排版与印刷](../src/studios/poster.js) |

试着串起前三件作品。在花种实验室点「做成邮票」，在邮局写下留言后关掉卡片。通过九点菜单进入轨道唱机，编好节拍后点「做配乐」。邮局会保留刚才的花和字，再附上新谱子。收件人需要点音符才能听到配乐，PNG 图片只保留静态画面。

在写卡片窗口点「手机扫码」可把明信片送到另一台设备。线上版用公开链接，本地版需要两台设备在同一局域网。明信片的图案、文字和节拍放在链接的 `#letter=` 部分，拿到完整链接的人都能读取内容。电脑用 `localhost` 打开时，「复制作品链接」只适合本机使用，扫码弹窗里的地址才指向局域网。作品集二维码打开当前分类，游戏进度通过下文的单次接力码转移。花册、节拍、邮局草稿、器型、线路和印刷设置保存在当前浏览器。

花卉性状、引力场和窑火均为艺术化模拟。STL 按毫米数值导出几何，釉色保留在作品图中。对未开启 WebGL 的设备，花朵、星群和陶器提供 Canvas 简化预览。

## 玩游戏

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/previews/arcade.zh.dark.webp">
  <img src="../public/previews/arcade.zh.webp" alt="掌机分解图和正在运行的彩色游戏预览">
</picture>

[朱砂](arcade-vermilion.webp) · [黑金](arcade-gilt.webp) · [经典蓝图](blueprint.png)

先用左右箭头选卡带，或点击名称进入[游戏库预览](library.png)。点击屏幕、A 键或“开始”进入游戏。支持拖动查看掌机、滚轮组装和拆开、点零件看分层结构。四个主要组件都可翻转或拆分。桌面上还有跟随模型的部件标注。

| 操作 | 键盘 | 触屏或标准手柄 |
| --- | --- | --- |
| 移动或选择卡带 | 方向键、WASD | 十字键或左摇杆 |
| A、B | Z 或空格、X | 掌机实体键位置或虚拟按键 |
| 开始、暂停、继续 | Enter、P | 开始键、工具栏暂停按钮 |
| 选游戏 | Shift | Select、游戏库按钮 |
| 直接切换到上一款、下一款 | `[`、`]` | 顶部左右箭头或手柄肩键 |
| 重新开始、返回 | R、Esc | 工具栏重玩、返回 |
| 放大游戏画面、全屏 | V、F | 点击屏幕、工具栏全屏 |
| 静音 | M | 喇叭按钮 |
| 组装、拆开 | Page Down、Page Up | 顶部工具栏或九点菜单的组装按钮 |

[电脑大屏](gameplay.png)适合键盘和手柄，[手机视图](mobile.png)支持多点触控和横竖屏切换。手柄支持取决于系统和浏览器开放的 Gamepad API。进入后台或切到商店会暂停当前游戏。

![12 款游戏预览，按编号从左到右排列](games.png)

| 卡带 | 游戏 | 操作与目标 |
| --- | --- | --- |
| 01 | [星际奇航 · Astra Adventures](http://localhost:4173/?game=astra-adventures) | 方向键移动，按住 A 发射，B 开护盾 |
| 02 | [苔原奇旅 · Mossbound](http://localhost:4173/?game=mossbound) | 操作松鼠穿越三关，按 A 二段跳，踩怪，按住 B 奔跑 |
| 03 | [霓虹迷宫 · Neon Maze](http://localhost:4173/?game=neon-maze) | 提前按方向转弯，A 冲刺。收集粉色能量后可反追守卫 |
| 04 | [落日冲浪 · Sunset Skip](http://localhost:4173/?game=sunset-skip) | 按 A 越过浮标，收集金币 |
| 05 | [萤光森林 · Glow Grove](http://localhost:4173/?game=glow-grove) | 方向键追逐萤火虫，补充时间 |
| 06 | [霓虹飞驰 · Neon Drive](http://localhost:4173/?game=neon-drive) | 左右变道，避开前车 |
| 07 | [极地邮差 · Polar Post](http://localhost:4173/?game=polar-post) | 用方向键在浮冰上移动，及时收集信件 |
| 08 | [月球卫士 · Lunar Guard](http://localhost:4173/?game=lunar-guard) | 左右转动护盾拦截彗星 |
| 09 | [便当节拍 · Bento Beat](http://localhost:4173/?game=bento-beat) | 在音符到达判定线时按对应方向 |
| 10 | [追云者 · Cloud Chaser](http://localhost:4173/?game=cloud-chaser) | 左右控制落点，借云朵弹跳 |
| 11 | [黄沙宝库 · Sand Vault](http://localhost:4173/?game=sand-vault) | 在倒计时结束前找到宝石 |
| 12 | [泡泡珊瑚礁 · Bubble Reef](http://localhost:4173/?game=bubble-reef) | 按住 A 上浮，松开下潜，穿过珊瑚收集气泡 |

## 跨设备接力

游戏进度接力仅限用 `npm run lan` 启动的局域网版本。线上版仍可切换本机布局。

1. 在当前游戏里打开“切换设备”。选择“电脑”“掌机”或“手机”，可以在本机切换布局，保留当前游戏状态。
2. 要换到另一台设备，选择“在另一台设备继续”。在同一局域网内扫码，或把生成的链接在另一台设备上打开。
3. 新设备会停在移交时的画面，按“继续”开始。一条链接只能领取一次，5 分钟后失效。发送端保留原存档，两端后续的操作各自独立。

每款游戏在浏览器本地分别保存进度和最高分。接力只包含当前一局和语言。服务在内存中暂存记录，重启后未领取的链接失效。二维码包含领取凭据，请只分享给接收设备。只看到本机地址时，请先检查 Wi-Fi、访客网络隔离和系统的局域网访问权限。

[记录器](../src/replay.js)按每秒 60 次的固定模拟步长记录按键变化，在另一端用同一初始状态重放。单局最多记录 30 分钟或 12,500 次输入状态变化。超限仍可在当前页面玩，但无法继续保存或接力。浏览器清除站点数据后，本机记录也会清除。

## 两家商店

- [家具店](http://localhost:4173/?demo=bay)提供四款[三维货架](furniture.png)，可拖动旋转、缩放、切正视图，配置列数、宽高、深度与饰面。视图菜单里可以隐藏尺寸和摆件，也能开关柜门和台灯。支持本地保存、加入购物袋和编辑已有方案。
- [冰淇淋店](http://localhost:4173/?demo=fruup)可[直接打开英文版](http://localhost:4173/?demo=fruup&lang=en)，滑动浏览[五种口味](fruit.png)，切换盒型、替换单支、混搭补满、写礼物留言和预览配送。第五款用于演示售罄与替代推荐。

商品、价格、配料和配送内容用于交互演示。两家店均不收款、不提交订单。

## 实现和参考来源

[工程拆解室](../src/studios/astra/index.js)沿用本地 `gpt1` 项目的重建模型和[交互逻辑](../src/studios/astra/viewer.js)，与其他工作室共用 [Three.js](../public/licenses/THREE-LICENSE.txt)。原项目的[素材清单](../public/astra/sources.json)记录了 [OpenAI 工程演示](https://openai.com/zh-Hans-CN/index/introducing-gpt-6-3-astra/#technical-drawing)中的三段视频和封面来源。WindArt 使用本地转码的视频，只在进入视频模式后加载。

[棕榈海湾](../src/studios/palmline/index.js)来自本地 `gpt` 项目。[城市](../src/studios/palmline/city.js)、[建筑](../src/studios/palmline/architecture.js)、车辆和人物由代码生成。地表使用 Poly Haven 的 [Asphalt 02](https://polyhaven.com/a/asphalt_02)、[Coast Sand 01](https://polyhaven.com/a/coast_sand_01) 和 [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark)，天空使用 [Evening Road 01](https://polyhaven.com/a/evening_road_01_puresky) 和 [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)。项目附有 [Barlow Condensed](../public/licenses/barlowcondensed-OFL.txt) 和 [Yellowtail](../public/licenses/yellowtail-LICENSE.txt) 的字体许可。

蓝图掌机和两家商店参考了 [OpenAI 中文介绍页](https://openai.com/zh-Hans-CN/index/introducing-gpt-6-3-astra/)和三个嵌入演示的公开页面及脚本。

| 原站观察 | 本地实现 |
| --- | --- |
| [Pocket Arcade 蓝图脚本](https://pocket.openai.chatgpt.site/run/blueprint-4c79cd10e769.js)加载压缩的工程模型，使用 WebGL 2 绘制 | [模型解码](../src/cad.js)、[着色器](../src/shaders.js)、[渲染器](../src/renderer.js)和[场景控制](../src/scene.js)处理 58 个节点、轮廓线、部件拾取及装配。缺少 WebGL 2 时使用预渲染的分件投影 |
| [原版播放器](https://pocket.openai.chatgpt.site/run/play-4d9b91a374dd.js)使用 binjgb WebAssembly 和 Game Boy Color 游戏数据 | [12 款独立实现的小游戏](../src/games.js)使用 Canvas 2D 与 Web Audio，未打包原站 ROM。保留 160 × 144 逻辑坐标，[画布](../src/pixel/ink.js)为 640 × 576，并绘制细分精灵、光影与场景 |
| [BAY](https://bay.openai.chatgpt.site/)使用 Three.js | [参数化货架](../src/shops/shelves.js)驱动[三维预览](../src/shops/cabinet.js)和二维正视图，按需加载 Three.js |
| [Fruup!](https://fruup.petergostev.chatgpt.site/)通过 DOM、CSS 和 Web Animations 展示商品 | [本地双语选购逻辑](../src/shops/fruit.js)和[响应式布局](../src/shops/fruit.css)，盒内选择保存在浏览器中 |

硬件展示使用原站公开的 [engineering.bin](https://pocket.openai.chatgpt.site/scenes/blueprint/engineering.bin) 和 [engraving.webp](https://pocket.openai.chatgpt.site/scenes/blueprint/engraving.webp)。备用分件图片由本地渲染器从这份模型生成。[BAY 标志](https://bay.openai.chatgpt.site/mark.svg)、[Fruup! 标志](https://fruup.petergostev.chatgpt.site/assets/mark.svg)、[商品摄影](https://fruup.petergostev.chatgpt.site/assets/ice0.webp)、包装、英文品名字图和颗粒纹理由对应演示的公开资源提供。第三方素材的再发布许可尚未核实。如需复用这些素材，请先向原作者确认授权范围。

## 验证范围

[工程模型测试](../tests/astra.test.js)检查支架网格、柔性电路弯折长度和分享参数。[海湾测试](../tests/palmline.test.js)检查四条任务路线、奖励结算、步行和时段切换。[场景浏览器测试](../scripts/scenes.mjs)检查按需加载、文件下载、刷新后恢复板层、视频播放、驾驶、车库、作品切换和无 WebGL 时的返回路径。

[主题测试](../scripts/appearance.mjs)验证系统外观实时切换、手动选择的优先级、刷新与多标签页同步、中英文封面切换、手机菜单及已编辑明信片的光线保留。[主题控制](../src/theme.js)独立于游戏存档和分享链接。

[创作逻辑测试](../tests/studios.test.js)覆盖花种复现、音频混音、明信片往返、时间回拨、网格方向和边界、轨道连通与纸样分条。[新作测试](../tests/artworks.test.js)检查几何投影、图像采样和庭院明信片编码。[作品集浏览器测试](../scripts/studios.mjs)覆盖实图导航、跨作品传递、独立会话收件、PNG、WAV 和 STL 下载、横竖屏与无 WebGL 预览。

[单元与集成测试](../tests/)覆盖游戏画面重放、平台三关通关、迷宫连通性、异常输入、一次性接力、过期、容量、文件范围和柜体尺寸。[浏览器脚本](../scripts/smoke.mjs)在两个独立会话中比较接力前后的画布 RGBA 摘要，检查演示区域的四边与窗口对齐，并验证模拟触屏、手柄、原生全屏、方向切换、WebGL 降级和本地购物流程。

已使用本机 Chrome 与 Playwright WebKit 验证。运行 WebKit 检查可先执行 `./node_modules/.bin/playwright-core install webkit`，再执行 `ENGINE=webkit npm run test:browser`。浏览器模拟未覆盖具体手机型号、实体掌机和蓝牙手柄。
