# WindArt

WindArt 收录了十五件浏览器互动作品。展开一块八层电路板，开车沿海岸追落日，或把自己种的花插进亲手做的陶瓶，连同窗外的四季寄给朋友。

[在线体验](https://tingfeng347.github.io/windart/) · [作品预览](docs/PREVIEWS.md) · [本地体验](#本地体验) · [使用指南](docs/GUIDE.md)

<a href="https://tingfeng347.github.io/windart/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/gallery-dark.webp">
    <img src="docs/gallery.webp" alt="WindArt 作品集，展示工程拆解室、棕榈海湾、光影雕塑馆等十五件作品">
  </picture>
</a>

## 作品

| 作品 | 类型 | 试一试 |
| --- | --- | --- |
| [工程拆解室 · Astra](https://tingfeng347.github.io/windart/?demo=astra) | 工程可视化 | 剖开金属支架，逐层看 PCB 走线，再把柔性电路铺成一张图。 |
| [棕榈海湾 · Palmline](https://tingfeng347.github.io/windart/?demo=palmline) | 海滨驾驶 | 沿着棕榈大道兜风，参加环城计时赛，或停下车去沙滩寻宝。 |
| [光影雕塑馆 · Shadow](https://tingfeng347.github.io/windart/?demo=shadow) | 三维光影 | 把悬空的碎片转到合适的角度，或写一个字做自己的雕塑。 |
| [微粒暗房 · Grain](https://tingfeng347.github.io/windart/?demo=grain) | 照片创作 | 拖入一张照片，看星尘、针雕、玻璃和丝线如何重现它。 |
| [借景 · Borrowed Garden](https://tingfeng347.github.io/windart/?demo=garden) | 四季窗景 | 给窗前换一束花，等夏夜的萤火亮起，寄一张明信片。 |
| [花种实验室 · Pollen](https://tingfeng347.github.io/windart/?demo=pollen) | 花卉培育 | 选两种花粉杂交，把喜欢的新花收进花册。 |
| [轨道唱机 · Groove](https://tingfeng347.github.io/windart/?demo=groove) | 节奏创作 | 沿着五圈音轨编一段鼓点，听它随着唱片循环。 |
| [远方邮局 · Faraway Post](https://tingfeng347.github.io/windart/?demo=post) | 风景明信片 | 把太阳拖到山边，等晚霞映上水面，翻到背面写信。 |
| [引力剧场 · Lagrange](https://tingfeng347.github.io/windart/?demo=gravity) | 粒子模拟 | 倒回十秒，挪动一颗星核，看星群如何改变轨迹。 |
| [一日陶坊 · Kiln](https://tingfeng347.github.io/windart/?demo=kiln) | 三维制陶 | 拉坯、上釉、烧制，把器型导出为 STL 模型。 |
| [微缩轨道城 · Rail Town](https://tingfeng347.github.io/windart/?demo=metro) | 轨道规划 | 接通小岛上的九座车站，看看乘客在哪儿换车。 |
| [双面活字 · Fold Type](https://tingfeng347.github.io/windart/?demo=press) | 折纸排版 | 写下两句话，折好纸，从左右两侧各读一句。 |
| [蓝图掌机 · Pocket Arcade](https://tingfeng347.github.io/windart/?demo=arcade) | 互动拆解 | 切换朱砂、黑金或经典蓝图，装回掌机，玩 12 款游戏。 |
| [家具店 · BAY](https://tingfeng347.github.io/windart/?demo=bay) | 家具设计 | 给货架加一列，换个饰面，再点亮台灯。 |
| [冰淇淋店 · Fruup!](https://tingfeng347.github.io/windart/?demo=fruup) | 礼盒搭配 | 挑几种口味装成一盒冰棒，给收礼人留句话。 |

## 本地体验

使用 Node.js 24，在项目目录运行以下命令。

```sh
npm ci
npm run lan
```

打开[本机首页](http://localhost:4173/)即可浏览全部作品，也可以直接看[本期新作](http://localhost:4173/?gallery=new)。手机和电脑连上同一 Wi-Fi 后，点作品集右上角的二维码图标，就能用手机扫码打开。

[运行与测试](docs/GUIDE.md#启动) · [静态部署](docs/GUIDE.md#静态部署) · [参考与素材来源](docs/GUIDE.md#实现和参考来源)
