'use strict';
// Downloads the official Xray-core release and verifies its published SHA256.
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const VERSION = process.env.XRAY_VERSION || 'v26.11.9';
const ARCH = process.arch === 'arm64' ? 'arm64-v8a' : '64';
const FILE = `Xray-linux-${ARCH}.zip`;
const BASE = `https://github.com/XTLS/Xray-core/releases/download/${VERSION}`;
const binDir = path.join(__dirname, '..', 'bin');
const zipPath = path.join(binDir, FILE);

function get(url, dest) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'FreeWeenyNode' } }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode)) {
        res.resume();
        return resolve(get(res.headers.location, dest));
      }
      if (res.statusCode !== 200) return reject(new Error(`GET ${url} -> ${res.statusCode}`));
      if (dest) {
        const out = fs.createWriteStream(dest);
        res.pipe(out);
        out.on('finish', () => out.close(resolve));
        out.on('error', reject);
      } else {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      }
    }).on('error', reject);
  });
}

(async () => {
  fs.mkdirSync(binDir, { recursive: true });
  const dgst = await get(`${BASE}/${FILE}.dgst`);
  const expected = (dgst.match(/SHA2-256=\s*([0-9a-fA-F]+)/) || [])[1];
  if (!expected) throw new Error('SHA256 not found in .dgst');
  await get(`${BASE}/${FILE}`, zipPath);
  const actual = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
  if (actual.toLowerCase() !== expected.toLowerCase()) {
    throw new Error(`SHA256 mismatch: ${actual} != ${expected}`);
  }
  execFileSync('python3', ['-m', 'zipfile', '-e', zipPath, binDir]);
  fs.chmodSync(path.join(binDir, 'xray'), 0o755);
  fs.unlinkSync(zipPath);
  console.log(`Xray ${VERSION} ready, SHA256 verified`);
})().catch((e) => { console.error(e.message); process.exit(1); });
