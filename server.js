'use strict';
// FreeWeenyNode: Node shell + official Xray-core, VLESS+WS over the app HTTPS URL.
// Free plan notes: authenticated personal proxy over HTTPS/WebSocket is allowed by
// weeny AUP; direct TCP/UDP ports are trial/paid only, so WS is the free path.
const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const PORT = parseInt(process.env.PORT || '3000', 10);
const XRAY_PORT = 10000;
const DATA_DIR = process.env.WEENY_DATA_DIR || path.join(__dirname, '.data');
fs.mkdirSync(DATA_DIR, { recursive: true });

function loadUUID() {
  if (process.env.UUID) return process.env.UUID.trim();
  const file = path.join(DATA_DIR, 'uuid.txt');
  try {
    const saved = fs.readFileSync(file, 'utf8').trim();
    if (/^[0-9a-f-]{36}$/i.test(saved)) return saved;
  } catch (_) {}
  const uuid = crypto.randomUUID();
  fs.writeFileSync(file, uuid, { mode: 0o600 });
  return uuid;
}
const UUID = loadUUID();
const WS_PATH = '/' + UUID;

function xrayConfig() {
  return {
    log: { loglevel: 'warning' },
    inbounds: [{
      listen: '127.0.0.1', port: XRAY_PORT, protocol: 'vless',
      settings: { clients: [{ id: UUID }], decryption: 'none' },
      streamSettings: { network: 'ws', wsSettings: { path: WS_PATH } },
    }],
    outbounds: [{ protocol: 'freedom', tag: 'direct' }],
  };
}

let xray = null;
function startXray() {
  const bin = path.join(__dirname, 'bin', 'xray');
  const cfg = path.join(DATA_DIR, 'xray.json');
  fs.writeFileSync(cfg, JSON.stringify(xrayConfig()), { mode: 0o600 });
  xray = spawn(bin, ['run', '-c', cfg], { stdio: ['ignore', 'pipe', 'pipe'] });
  xray.stdout.on('data', d => process.stdout.write('[xray] ' + d));
  xray.stderr.on('data', d => process.stderr.write('[xray] ' + d));
  xray.on('exit', (code) => {
    console.error('xray exited', code, '- restarting in 3s');
    setTimeout(startXray, 3000);
  });
}

function hostOf(req) {
  return (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
}

function vlessLink(host) {
  const q = new URLSearchParams({
    encryption: 'none', security: 'tls', type: 'ws',
    host, path: WS_PATH, sni: host,
  });
  return `vless://${UUID}@${host}:443?${q.toString()}#FreeWeenyNode`;
}

function clashYaml(host) {
  return [
    'mixed-port: 7890', 'allow-lan: false', 'mode: rule', 'log-level: info',
    'proxies:',
    '  - name: FreeWeenyNode', '    type: vless', `    server: ${host}`,
    '    port: 443', `    uuid: ${UUID}`, '    network: ws', '    tls: true',
    `    servername: ${host}`, '    ws-opts:', `      path: ${WS_PATH}`,
    '      headers:', `        Host: ${host}`,
    'proxy-groups:', '  - name: PROXY', '    type: select',
    '    proxies: [FreeWeenyNode, DIRECT]',
    'rules:', '  - MATCH,PROXY', '',
  ].join('\n');
}

function singboxJson(host) {
  return JSON.stringify({
    log: { level: 'info' },
    inbounds: [{ type: 'mixed', tag: 'mixed-in', listen: '127.0.0.1', listen_port: 2080 }],
    outbounds: [{
      type: 'vless', tag: 'FreeWeenyNode', server: host, server_port: 443,
      uuid: UUID, tls: { enabled: true, server_name: host },
      transport: { type: 'ws', path: WS_PATH, headers: { Host: host } },
    }, { type: 'direct', tag: 'direct' }],
    route: { final: 'FreeWeenyNode' },
  }, null, 2);
}

const HOME = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>山茶小站</title><style>body{font-family:system-ui,sans-serif;max-width:640px;
margin:12vh auto;padding:0 20px;color:#234;line-height:1.8}h1{font-size:28px}</style>
</head><body><h1>山茶小站</h1><p>一个安静的小站，记录日常与远方。</p>
<p>茶凉了再续，日子慢慢过。</p></body></html>`;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const host = hostOf(req);
  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  if (url.pathname === '/sub/' + UUID) {
    const target = (url.searchParams.get('target') || '').toLowerCase();
    const ua = (req.headers['user-agent'] || '').toLowerCase();
    let body, type = 'text/plain; charset=utf-8';
    if (target === 'clash' || (!target && /clash|mihomo|flclash/.test(ua))) {
      body = clashYaml(host);
    } else if (target === 'singbox' || (!target && /sing-box|hiddify/.test(ua))) {
      body = singboxJson(host); type = 'application/json';
    } else {
      body = Buffer.from(vlessLink(host)).toString('base64');
    }
    res.writeHead(200, {
      'Content-Type': type,
      'Profile-Title': 'FreeWeenyNode',
      'Profile-Update-Interval': '24',
    });
    return res.end(body);
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HOME);
});

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== WS_PATH) return socket.destroy();
  const upstream = net.connect(XRAY_PORT, '127.0.0.1', () => {
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    }
    upstream.write(lines.join('\r\n') + '\r\n\r\n');
    if (head && head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});

startXray();
server.listen(PORT, () => console.log(`FreeWeenyNode listening on ${PORT}`));
