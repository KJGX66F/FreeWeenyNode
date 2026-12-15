# FreeWeenyNode

> ⚠️ **2026-12-15 实测：weeny.cloud 免费名额已满，2768 人排队，放量时间未定。**
> 现在注册只能加入免费等待名单（页面底部 Join the free waitlist），领不到服务器，
> 页面会推 $3/月付费档——**不要为了这个项目付费**。等免费名额放量再部署，
> 本 README 步骤届时照用。登录只有邮箱验证码，没有 GitHub 登录。

在 [weeny.cloud](https://weeny.cloud) 免费档上部署一个个人专属 VLESS+WS 节点：
Node 外壳 + 官方 Xray-core 内核，订阅含 v2ray / Clash(mihomo) / sing-box 三种格式。

## 先说清免费档的真实形态

- 免费档：1 vCPU / 1GB / 10GiB 持久磁盘，不用绑卡，每月出站流量 50GB，超了降速到 1Mbps 到下个月。
- 注册后前 7 天是 4GB 试用期（不休眠、能开直连端口）；第 8 天降回免费档。
- 免费档 30 分钟无人访问会休眠，**代理连接唤不醒**：先用浏览器打开你的应用地址唤醒，再连节点。
- 免费档没有直连 TCP/UDP 端口，只能走应用 HTTPS 地址的 WebSocket，所以本项目是 VLESS+WS。
- 官方 AUP 允许免费档跑**带认证的个人代理**（走 HTTPS/WebSocket）；禁止无认证开放代理。只给自己和家人用，别公开分享订阅。
- 平台还很新，免费政策随时可能变；「永久免费」是官方当前说法，不保证不变。

## 部署（三步）

1. 打开 https://weeny.cloud 点 **Start free**，用邮箱验证码登录，建好服务器。
   记下服务器就绪时间——7 天试用从那时开始算。
2. 在自己电脑上装好 Node.js，下载本项目后在项目目录运行：

   ```bash
   npx --yes weeny-cloud login
   npx --yes weeny-cloud push . freeweenynode --build "npm install" -- npm start
   npx --yes weeny-cloud ssh "weeny expose freeweenynode 3000"
   ```

   最后一条会打印你的应用地址，形如 `https://freeweenynode-xxxx.onweeny.com`。
3. 打开 `https://你的应用地址/sub/你的UUID` 就是订阅链接，导入 v2rayN / Clash Verge /
   FlClash / 小火箭即可。UUID 首次启动自动生成并保存在服务器数据目录，重启不变；
   也可以部署前用环境变量 `UUID` 自己指定：`weeny env freeweenynode UUID=你的UUID`。

> UUID 就是你的节点密码，不要截图发给任何人。订阅格式按客户端自动识别，
> 也可手动加 `?target=clash` / `?target=singbox` / `?target=v2ray`。

## 连不上时

1. 先浏览器打开应用地址，等它唤醒（看到「山茶小站」首页即醒了），再连节点。
2. 还不行就完全退出客户端重开，刷新订阅。
3. 检查是不是过了 50GB 月流量（降速 1Mbps）。

## 说明

- 首页是普通小站页，节点路径与订阅都以 UUID 为密钥，外人看不到。
- Xray 内核在构建时从官方 GitHub Release 下载并校验 SHA256。
- 本项目仅供个人学习使用，遵守 weeny.cloud 的服务条款与 AUP。
