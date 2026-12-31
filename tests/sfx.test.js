// Every sound the games can name points at a file that exists (a missing one fails silently in the browser), and Spirit Duel has a sound for each move.
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), src = fs.readFileSync(path.join(root, 'js/sfx.js'), 'utf8');
const map = src.slice(src.indexOf('const MAP = {'), src.indexOf('let muted'));
const files = [...map.matchAll(/'(sfx\/\w+)'/g)].map((m) => m[1]), names = new Set([...map.matchAll(/(\w+): \[/g)].map((m) => m[1]));
assert.ok(files.length > 20, 'the sound map was read');
files.forEach((f) => assert.ok(fs.existsSync(path.join(root, 'assets/kenney', f + '.m4a')), f + ' is missing'));
fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js')).forEach((f) => {
  for (const m of fs.readFileSync(path.join(root, 'js', f), 'utf8').matchAll(/Sfx\.play\('(\w+)'\)/g)) assert.ok(names.has(m[1]), f + ' plays an unknown sound: ' + m[1]);
});
['hop', 'fire', 'earth', 'wind', 'shield', 'splash', 'hit'].forEach((n) => assert.ok(names.has(n), 'no sound for ' + n));
console.log('sfx ok (' + files.length + ' files)');
