const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'public');
const allowedExtensions = new Set([
  '.html', '.css', '.js', '.svg', '.png', '.jpg', '.jpeg',
  '.webp', '.ico', '.webmanifest', '.woff', '.woff2', '.ttf'
]);

function copyStaticTree(source, destination) {
  if (!fs.existsSync(source)) return;
  fs.mkdirSync(destination, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);

    if (entry.isDirectory()) {
      copyStaticTree(from, to);
    } else if (entry.isFile() && allowedExtensions.has(path.extname(entry.name).toLowerCase())) {
      fs.copyFileSync(from, to);
    }
  }
}

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

// Public B2C pages and their static asset directories.
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.html')) {
    fs.copyFileSync(path.join(root, entry.name), path.join(output, entry.name));
  }
}
copyStaticTree(path.join(root, 'css'), path.join(output, 'css'));
copyStaticTree(path.join(root, 'js'), path.join(output, 'js'));

// POS workspace and the legacy counter redirect.
copyStaticTree(path.join(root, 'pos', 'public'), path.join(output, 'pos'));
copyStaticTree(path.join(root, 'pos', 'counter'), path.join(output, 'pos', 'counter'));

for (const required of [
  'index.html',
  'pos/index.html',
  'pos/counter/index.html',
  'js/main.js'
]) {
  if (!fs.existsSync(path.join(output, required))) {
    throw new Error(`Vercel static asset missing after preparation: ${required}`);
  }
}

console.log('Prepared LuviaPlace static assets for Vercel.');
