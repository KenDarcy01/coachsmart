// node tools/drills-kit/build.js <N>  ->  website/drills/engine-N.js from tools/drills-kit/games/N.js + kit.js
const fs = require('fs'), path = require('path');
const n = process.argv[2];
const kit = fs.readFileSync(path.join(__dirname, 'kit.js'), 'utf8').replace(/^\/\/.*\n/gm, '');
const spec = fs.readFileSync(path.join(__dirname, 'games', n + '.js'), 'utf8');
const out = `(window.DrillEngines = window.DrillEngines || {})['${n}'] = (() => {\n// Built by tools/drills-kit/build.js from games/${n}.js (edit there, then rebuild).\n${spec}\n${kit}\nreturn KIT(SPEC);\n})();\n`;
fs.writeFileSync(path.join(__dirname, '..', '..', 'website', 'drills', `engine-${n}.js`), out);
console.log('built engine-' + n + '.js');
