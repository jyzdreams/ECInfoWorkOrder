// Standalone synthetic data shared by the browser and the Node validator.
(() => {
  const asOf = '2026-12-19';
  const records = ['prd', 'qa', 'progress'].flatMap(category =>
    ['新增', '修订', '复核', '归档'].map((action, index) => {
      const key = category.toUpperCase() + '-' + (index + 1);
      return {
        id: 'DEMO-LOG-' + key, category, action: action + '示例 ' + key,
        date: asOf, actor: '示例记录员', ids: ['DEMO-ITEM-' + key],
        before: '示例条目 ' + key + ' 待处理', after: '示例条目已记录' + action,
        basis: '合成场景，仅演示字段展示', version: 'DEMO-1',
        state: '合成示例', proof: '示例证据 ' + key + '，不代表实测结果。'
      };
    })
  );
  const fixture = { asOf, records };
  if (typeof window === 'undefined') module.exports = fixture;
  else window.harnessQAFixture = fixture;
})();
