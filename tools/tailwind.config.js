// Tailwind 設定：掃描 src/index.src.html 裡用到的 class。
// 有些顏色是程式裡用變數組出來的 (例如 bg-${stageColor}-500)，掃描抓不到，
// 所以用 safelist 先列出來。
const colors = ['rose', 'indigo', 'sky', 'emerald', 'amber', 'violet', 'pink'];
const shades = ['50', '100', '200', '300', '500', '600', '700', '800'];
const safelist = [];
colors.forEach(c => shades.forEach(s => {
  ['bg', 'text', 'border', 'ring'].forEach(p => safelist.push(`${p}-${c}-${s}`));
  safelist.push(`hover:bg-${c}-${s}`);
}));
module.exports = {
  content: [process.env.NYPS_SRC || require('path').join(__dirname, '..', 'src', 'index.src.html')],
  safelist,
  theme: { extend: {} },
  plugins: [],
};
