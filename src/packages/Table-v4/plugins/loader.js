// vxe-table 2 使用 xe-utils/ctor，必须先加载完整入口来注册 browse 等方法。
import 'xe-utils';
import VXETable from 'vxe-table';

import renderer from '../renderer/index.js';

Object.values(renderer).forEach(r => {
  VXETable.renderer.add(r.name, r.render);
});
