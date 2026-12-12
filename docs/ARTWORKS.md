# 光影雕塑馆、微粒暗房与借景

[使用指南](GUIDE.md) · [作品预览](PREVIEWS.md)

三件作品分别取材于 WindPlay 的[影子工坊](https://github.com/tingfeng347/windplay/tree/main/works/shadow-atelier)、[点云照片](https://github.com/tingfeng347/windplay/tree/main/works/point-cloud-studio)和[烟雨江南](https://github.com/tingfeng347/windplay/tree/main/works/jiangnan-garden)。WindArt 重新设计了场景、构图和交互，通过 Three.js 与自定义着色器在浏览器中绘制。[画布控制](../src/studios/art-surface.js)负责切换作品时暂停渲染、处理减少动态效果偏好和临时提高导出分辨率。

## 光影雕塑馆

把[归燕、望月、蝶梦、鲸落、银杏](../src/studios/silhouette.js)或访客的笔迹绘到遮罩上，按 Voronoi 分区切片。每块沿灯光方向移到不同深度，再加厚和倒角。[展厅](../src/studios/exhibition.js)根据旋转后各个顶点重新计算投影，将投影画在墙上。吻合度取当前剪影和目标剪影的交并比。更换横竖屏布局时，投影方向也会改变。

浏览器保存最后选中的展品、材质和一份自制轮廓。下一次生成自制雕塑会替换上一次的轮廓。保存的 PNG 长边为 3000 像素。

## 微粒暗房

[采样器](../src/studios/emulsion.js)按照片宽高比读取像素，记录颜色、亮度和边缘走向。全透明和接近黑色的像素会留空。[渲染器](../src/studios/granules.js)为四种材质建立不同的实例几何。针雕带有针杆和倒角，玻璃珠按法线折射邻近像素，丝线沿等亮度线弯曲。导出 PNG 时按原图宽高比绘制，长边为 3200 像素。

[示例图《胶片相机》](../public/grain/camera.webp)用 Three.js 建模并渲染，保存为 WebP。红色机身、金属拨盘和蓝紫色镜头是底图的一部分，四种微粒效果则由浏览器实时生成。访客选择的照片不写入本地存储，也不会上传。[文件读取与设置](../src/studios/grain.js)

## 借景

[远山和对岸](../src/studios/scroll.js)与[花枝、竹叶、荷塘](../src/studios/garden-foliage.js)分别绘制到透明纹理。拖动视角时，各层采用不同的偏移量。[水面着色器](../src/studios/pond.js)用同一幅对岸风景计算倒影，叠加水波、雨圈与游鱼。[窗棂、花器、花束和茶具](../src/studios/tea.js)使用三维几何，花和陶器沿用花种实验室与一日陶坊的参数。

保存窗景时按窗口比例绘制长边 3000 像素的 PNG。寄明信片时改用 3000 × 1800 的横幅构图。[明信片编码](../src/studios/letter.js)保存[季节、时间、天气、视角、花种与器型](../src/studios/garden-state.js)，收件时在本机重绘，不传输整张截图。游鱼和天气取固定时刻，临时触碰的水波不写入明信片。不同设备上的字体、抗锯齿和 WebGL 支持可能影响细节。拿到完整链接的人可以读到留言和署名。
