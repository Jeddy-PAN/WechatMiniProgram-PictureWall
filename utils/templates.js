const TEMPLATE_PRESETS = [
  {
    id: 'grid-2x2',
    name: '2x2 网格',
    type: 'grid',
    gridConfig: {
      rows: 2,
      cols: 2,
      gap: 16,
      padding: 36,
    },
    slotCount: 4,
  },
  {
    id: 'layout-1-2',
    name: '1+2 拼图',
    type: 'grid',
    gridConfig: {
      rows: 2,
      cols: 2,
      gap: 16,
      padding: 36,
      items: [
        { slot: 0, row: 0, col: 0, rowSpan: 1, colSpan: 2 },
        { slot: 1, row: 1, col: 0, rowSpan: 1, colSpan: 1 },
        { slot: 2, row: 1, col: 1, rowSpan: 1, colSpan: 1 },
      ],
    },
    slotCount: 3,
  },
  {
    id: 'grid-3x3',
    name: '3x3 网格',
    type: 'grid',
    gridConfig: {
      rows: 3,
      cols: 3,
      gap: 12,
      padding: 28,
    },
    slotCount: 9,
  },
  {
    id: 'free-placeholder',
    name: '自由布局(预留)',
    type: 'free',
    gridConfig: null,
    slotCount: 0,
    disabled: true,
  },
];

const BACKGROUND_PRESETS = [
  { id: 'cream', name: '奶油白', value: '#fffaf0' },
  { id: 'paper', name: '浅纸灰', value: '#f3f3f1' },
  { id: 'mist', name: '雾蓝', value: '#eef3fb' },
  { id: 'peach', name: '桃粉', value: '#fff1ee' },
  { id: 'charcoal', name: '木炭灰', value: '#242424' },
];

module.exports = {
  TEMPLATE_PRESETS,
  BACKGROUND_PRESETS,
};
