'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'js/software-update.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'software-update.html'), 'utf8');
assert.match(html, /js\/software-update\.js/);
assert.match(html, /href="\.\/index\.html#account"/);
assert.doesNotMatch(html, /next-update-panel|install-next/);

function redirect(returnPath) {
  const url = new URL('https://example.test/site/software-update.html');
  if (returnPath) url.searchParams.set('return', returnPath);
  let destination;
  const location = { href: url.href, search: url.search, replace(value) { destination = value; } };
  vm.runInNewContext(script, { location, URL, URLSearchParams });
  return destination;
}

const account = 'https://example.test/site/index.html#account';
assert.equal(redirect(), account);
assert.equal(redirect('/site/index?code=ABC%26DEF#account'), 'https://example.test/site/index.html?code=ABC%26DEF#account');
assert.equal(redirect('/site/?view=home'), 'https://example.test/site/index.html?view=home#account');
assert.equal(redirect('//example.org/site/index.html'), account);
assert.equal(redirect('/site/Access.html'), account);
assert.equal(redirect('http://['), account);
console.log('PASS: legacy update links safely return to account details.');
