// The model data and saved view IDs stay the same in either language.
const names = {
  实体模型: 'Solid',
  动态剖切: 'Section',
  工程图: 'Drawing',
  剖切位置: 'Cut position',
  整板: 'Board',
  分层: 'Layers',
  信号: 'Signals',
  层间展开: 'Layer spacing',
  顶层信号: 'Top signal',
  参考地层: 'Ground',
  内层信号: 'Inner signal',
  电源层: 'Power',
  底层信号: 'Bottom signal',
  数据走线: 'Data lines',
  电源管理: 'Power supply',
  '槽宽 3.60': 'Slot 3.60',
  立体装配: 'Assembly',
  弯折展开: 'Unfold',
  展开图: 'Pattern',
  展开程度: 'Unfolding',
  'U1 传感器': 'U1 Sensor',
  '180° 回折': '180° fold',
  'J1 · 22 针': 'J1 · 22 pins',
  '12 个触点': '12 contacts',
  'SVG 图纸': 'SVG drawing',
  'SVG 板层': 'SVG layers',
  'SVG 展开图': 'SVG pattern',
}

export const modelText = (lang, name) =>
  lang === 'zh'
    ? name
    : name.replace(/^(L\d+ )?(.+)$/, (_, prefix = '', text) => prefix + (names[text] || text))

export const descriptions = {
  'technical-drawing': [
    [
      '转动支架，点开标注查看孔径和槽宽。',
      'Turn the bracket and open a dimension to inspect the bores and slot.',
    ],
    ['移动剖切面，观察内孔的台阶。', 'Slide the cutting plane through the stepped bore.'],
  ],
  'pcb-routing': [
    ['翻转电路板，看看芯片和接口的位置。', 'Turn the board to inspect the chips and connectors.'],
    [
      '点选一层查看走线，再点一次回到叠层。',
      'Pick a layer to trace its routes. Pick it again to see the stack.',
    ],
    ['沿高亮走线查看处理器与内存的连接。', 'Follow the highlighted traces from the processor to memory.'],
  ],
  'flexible-circuit': [
    ['打开标注，找出传感器和两端的连接器。', 'Use the labels to find the sensor and connectors.'],
    ['拖动滑杆，看看八处弯折如何收拢和展开。', 'Slide to fold and unfold all eight bends.'],
  ],
}
