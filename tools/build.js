// =====================================================================
// 鳥嶼英語護照 - 上線版建置程式
//
// 原始碼在 src/index.src.html (裡面的程式是 JSX，以前是讓 iPad 每次打開
// 網頁時才用 Babel 現場翻譯，又慢又吃記憶體，是「一直轉圈/白畫面」的主因)。
// 這支程式事先把它翻譯好，產生：
//   index.html   上線用的網頁 (只剩殼 + 樣式)
//   app.js       預先編譯、壓縮好的程式
//   app.css      預先產生的 Tailwind 樣式 (不再用 cdn.tailwindcss.com 現場產生)
//   vendor/      React、Firebase 函式庫 (放在自己的 GitHub，不再從 unpkg 下載)
//
// 用法 (老師不需要自己執行，Claude 改完程式會順便建置好)：
//   cd tools && npm install && node build.js
// =====================================================================
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const NM = path.resolve(process.argv[3] || path.join(__dirname, 'node_modules'));
const esbuild = require(path.join(NM, 'esbuild'));

const srcPath = path.join(ROOT, 'src', 'index.src.html');
const src = fs.readFileSync(srcPath, 'utf8');
const hash = (buf) => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);

// 1. 取出 JSX 程式並編譯 (目標：iPad Safari 12 以上都能跑)
const m = src.match(/<script type="text\/babel">([\s\S]*?)<\/script>/);
if (!m) throw new Error('找不到 <script type="text/babel">');
const out = esbuild.transformSync(m[1], {
  loader: 'jsx',
  jsx: 'transform',
  jsxFactory: 'React.createElement',
  jsxFragment: 'React.Fragment',
  target: ['safari12'],
  minify: true,
  legalComments: 'none',
});
// 包在函式裡，避免跟其他 script 的全域變數互相衝突
const appJs = '(function(){' + out.code + '})();\n';
fs.writeFileSync(path.join(ROOT, 'app.js'), appJs);

// 2. 產生 Tailwind 樣式 (掃描原始碼裡用到的 class)
const twConfig = path.join(__dirname, 'tailwind.config.js');
const twIn = path.join(__dirname, 'tailwind.input.css');
execFileSync(process.execPath, [path.join(NM, 'tailwindcss', 'lib', 'cli.js'),
  '-c', twConfig, '-i', twIn, '-o', path.join(ROOT, 'app.css'), '--minify'],
  { stdio: 'inherit', env: { ...process.env, NYPS_SRC: srcPath } });
const appCss = fs.readFileSync(path.join(ROOT, 'app.css'));

// 3. 複製函式庫到 vendor/
const vendorDir = path.join(ROOT, 'vendor');
fs.mkdirSync(vendorDir, { recursive: true });
const vendors = [
  ['React', 'react/umd/react.production.min.js', 'react-18.3.1.min.js'],
  ['ReactDOM', 'react-dom/umd/react-dom.production.min.js', 'react-dom-18.3.1.min.js'],
  ['Firebase App', 'firebase/firebase-app-compat.js', 'firebase-app-compat-10.13.0.js'],
  ['Firebase Auth', 'firebase/firebase-auth-compat.js', 'firebase-auth-compat-10.13.0.js'],
  ['Firebase Firestore', 'firebase/firebase-firestore-compat.js', 'firebase-firestore-compat-10.13.0.js'],
];
const vendorTags = vendors.map(([name, from, to]) => {
  let code = fs.readFileSync(path.join(NM, from), 'utf8');
  code = code.replace(/\n\/\/# sourceMappingURL=.*$/m, '');
  fs.writeFileSync(path.join(vendorDir, to), code);
  return `    <script defer src="vendor/${to}" onerror="window.__nypsScriptFailed('${name}')"></script>`;
}).join('\n');

// 4. 組出上線用的 index.html
let html = src.replace(/    <!-- BUILD:LIBS 開始[\s\S]*?<!-- BUILD:LIBS 結束 -->\n/,
  `    <!-- 這個檔案是 tools/build.js 從 src/index.src.html 自動產生的，要改程式請改 src/ 裡的檔案 -->\n` +
  `    <link rel="stylesheet" href="app.css?v=${hash(appCss)}">\n` + vendorTags + '\n' +
  `    <script defer src="app.js?v=${hash(appJs)}" onerror="window.__nypsScriptFailed('App')"></script>\n`);
if (html === src) throw new Error('找不到 BUILD:LIBS 區塊');
html = html.replace(m[0], '');
fs.writeFileSync(path.join(ROOT, 'index.html'), html);

console.log('建置完成：index.html %d KB、app.js %d KB、app.css %d KB',
  Math.round(Buffer.byteLength(html) / 1024), Math.round(appJs.length / 1024), Math.round(appCss.length / 1024));
