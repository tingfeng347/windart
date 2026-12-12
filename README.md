# WindArt

WindArt 收录了十件浏览器互动作品。用自己培育的花做邮票，画一道山脊，配一段鼓点，就能寄出一张有声音的明信片。

[在线体验](https://tingfeng347.github.io/windart/) · [作品预览](docs/PREVIEWS.md) · [本地体验](#本地体验) · [使用指南](docs/GUIDE.md)

<a href="https://tingfeng347.github.io/windart/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/gallery-dark.webp">
    <img src="docs/gallery.webp" alt="WindArt 作品集，展示花种实验室、轨道唱机、远方邮局等十件作品">
  </picture>
</a>

## 作品

| 作品 | 类型 | 试一试 |
| --- | --- | --- |
| [花种实验室 · Pollen](https://tingfeng347.github.io/windart/?demo=pollen) | 花卉培育 | 选两种花粉杂交，把喜欢的新花收进花册。 |
| [轨道唱机 · Groove](https://tingfeng347.github.io/windart/?demo=groove) | 节奏创作 | 沿着五圈音轨编一段鼓点，听它随着唱片循环。 |
| [远方邮局 · Faraway Post](https://tingfeng347.github.io/windart/?demo=post) | 风景明信片 | 把太阳拖到山边，等晚霞映上水面，翻到背面写信。 |
| [引力剧场 · Lagrange](https://tingfeng347.github.io/windart/?demo=gravity) | 粒子模拟 | 倒回十秒，挪动一颗星核，看星群如何改变轨迹。 |
| [一日陶坊 · Kiln](https://tingfeng347.github.io/windart/?demo=kiln) | 三维制陶 | 拉坯、上釉、烧制，把器型导出为 STL 模型。 |
| [微缩轨道城 · Rail Town](https://tingfeng347.github.io/windart/?demo=metro) | 轨道规划 | 接通小岛上的九座车站，看看乘客在哪儿换车。 |
| [双面活字 · Fold Type](https://tingfeng347.github.io/windart/?demo=press) | 折纸排版 | 写下两句话，折好纸，从左右两侧各读一句。 |
| [蓝图掌机 · Pocket Arcade](https://tingfeng347.github.io/windart/?demo=arcade) | 互动拆解 | 翻看电路板，装回掌机，从 12 款游戏里挑一款。 |
| [家具店 · BAY](https://tingfeng347.github.io/windart/?demo=bay) | 家具设计 | 给货架加一列，换个饰面，再点亮台灯。 |
| [冰淇淋店 · Fruup!](https://tingfeng347.github.io/windart/?demo=fruup) | 礼盒搭配 | 挑几种口味装成一盒冰棒，给收礼人留句话。 |

## 本地体验

使用 Node.js 24，在项目目录运行以下命令。

```sh
npm ci
npm run lan
```

打开[完整作品集](http://localhost:4173/?gallery=all)，点封面进入作品。手机和电脑连上同一 Wi-Fi 后，点作品集右上角的二维码图标，就能用手机扫码打开。

[运行与测试](docs/GUIDE.md#启动) · [静态部署](docs/GUIDE.md#静态部署) · [参考与素材来源](docs/GUIDE.md#实现和参考来源)
