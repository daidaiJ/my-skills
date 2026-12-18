---
name: network-optimizer
description: >
  优化客户端配置文件：规范化 DNS 解析、地址族、出口一致性、规则顺序与协议识别，
  生成或调整可重复安装的覆盖脚本，支持备份与校验。用户要求优化网络配置、
  整理分流规则、处理 DNS / IPv6 / TUN 问题、编写配置覆盖脚本时使用。
---

# Network Optimizer（FlClash / mihomo）

把公开的 sing-box 配置最佳实践（来源见[参考](#参考)）固化成可重复执行的
FlClash 覆盖脚本，而不是手改订阅 YAML：订阅更新后覆盖脚本仍然生效，且每次修改
都能备份、校验、回滚。脚本不包含个人域名、节点、组名或路径，可直接复用和分享。

## 工作流

### 1. 定位当前 FlClash 配置

Windows 默认目录 `%APPDATA%\com.follow\clash`；其他路径用 `--clash-dir` 指定：

| 路径 | 作用 |
|------|------|
| `database.sqlite`（含 `-wal`/`-shm`） | `profiles` 表记录当前 profile、绑定的 `script_id`、`extend_type` |
| `profiles/<id>.yaml` | 当前订阅配置，含节点凭据；仅在本地校验时读取，不提交、不整份打印 |
| `scripts/<script_id>.js` | 覆盖脚本，FlClash 加载订阅时调用 `function main(config)` |
| `GEOSITE.dat` / `GEOIP.metadb` | FlClash 自带规则库；脚本里的 `geosite:*` 和 `GEOIP,CN` 依赖它们 |

### 2. 安装覆盖脚本

`scripts/flclash-override.js` 是通用模板；`scripts/install.py` 定位活跃 profile
绑定的脚本并备份替换：

```bash
python scripts/install.py --dry-run    # 预览源与目标
python scripts/install.py              # 备份旧脚本到 scripts/backups/ 后安装
python scripts/install.py --content <自定义.js> --target <路径/脚本.js>
```

安装器通过 sqlite 读取当前 profile 的 `script_id`（复制临时库以兼容 WAL）；找不到
唯一脚本时提示用 `--target` 指定。其他 mihomo 客户端没有 FlClash 脚本机制时，
可在本地用 Node 调用 `main(config)` 后把返回对象写成 YAML 使用。

### 3. 校验（先校验，再让用户重载）

用 Node 执行 `main(config)`，再把结果交给 mihomo `-t` 检查。Windows 示例
（Git Bash / PowerShell 思路相同；所有中间文件放临时目录，避免把订阅内容带出本机）：

```bash
python - <<'PY'
import json, os, pathlib, yaml
src = pathlib.Path(os.environ['APPDATA']) / 'com.follow/clash/profiles/<当前id>.yaml'
dst = pathlib.Path(os.environ['TEMP']) / 'flclash-input.json'
dst.write_text(json.dumps(yaml.safe_load(src.read_text(encoding='utf-8')), ensure_ascii=False), encoding='utf-8')
PY

node - <<'JS'
const fs = require('fs');
const src = fs.readFileSync('scripts/flclash-override.js', 'utf8');
const input = JSON.parse(fs.readFileSync(process.env.TEMP + '/flclash-input.json', 'utf8'));
const out = new Function(src + '; return main;')()(input);
fs.writeFileSync(process.env.TEMP + '/flclash-out.json', JSON.stringify(out));
console.log('rules', out.rules.length, 'ipv6', out.ipv6, 'main', out.rules[out.rules.length - 1]);
JS

python - <<'PY'
import json, os, pathlib, yaml
o = json.loads((pathlib.Path(os.environ['TEMP']) / 'flclash-out.json').read_text(encoding='utf-8'))
(pathlib.Path(os.environ['TEMP']) / 'flclash-out.yaml').write_text(yaml.safe_dump(o, allow_unicode=True, sort_keys=False), encoding='utf-8')
PY
```

把 `flclash-out.yaml` 与 FlClash 自带 `GEOSITE.dat`、`GEOIP.metadb` 放进同一临时目录
（`Country.mmdb` 用 `GEOIP.metadb` 复制改名），运行：

```bash
mihomo -t -d <临时目录> -f flclash-out.yaml
```

没有 mihomo 时可从 https://github.com/MetaCubeX/mihomo/releases 取
`mihomo-windows-amd64-compatible-*.zip`。最低也要确认：Node 语法通过、输出以
`MATCH,<代理组>` 结尾、主组无 `DIRECT` 和 IPv6 字面量节点、`dns.ipv6: false`、
`dns.nameserver` 为 `system`。

### 4. 生效

重启 FlClash，或在配置页重新选择当前订阅。运行中的 FlClash 不会自动重载已被
替换的脚本文件。

## 覆盖脚本内容

脚本开头是 `SETTINGS` 配置块，执行顺序与约束如下（细节和理由见
[references/singbox-confgen-mapping.md](references/singbox-confgen-mapping.md)）：

1. **主出口识别**：`proxyGroupName` 留空时，从最后一条 `MATCH` 规则推断主组，
   找不到则取第一个 `select` 组。
2. **代理组卫生**：所有组移除 `DIRECT`/`REJECT`/`PASS` 等内置项；`removeIPv6Nodes`
   为 true 时移除 IPv6 字面量节点（`server` 含 `:` 或名称以 `IPv6` 开头），让走代理
   流量只用一个 IPv4 出口；过滤后为空的组保持原样以避免无效配置。
3. **规则重排**：本地/私有网段直连 → 广告 `REJECT` → 自选直连规则（`directRules`）
   → 订阅原有规则 → `GEOSITE,cn,DIRECT` → `GEOIP,CN,DIRECT` → `MATCH,<主组>`；
   按完整规则字符串去重。
4. **DNS**：`nameserver` / `direct-nameserver` / `proxy-server-nameserver` 都用
   `system`；移除 `fallback`/`fallback-filter`；`fake-ip` 模式下直连名单和
   `geosite:cn/private` 进 `fake-ip-filter` 拿真实 IP；订阅中走代理的域名及
   `extraRemotePolicySets` 的 `nameserver-policy` 指向 `remoteDns#<主组>`；
   `ipv6: false` 与 `dns.ipv6: false`。
5. **嗅探**：`enableSniffer` 为 true 时开启 HTTP/TLS/QUIC sniffer，IP 连接也能按
   域名分流。

## SETTINGS 配置点

| 字段 | 默认 | 说明 |
|------|------|------|
| `proxyGroupName` | `''` | 留空自动推断；订阅主组命名不固定时也可显式指定 |
| `remoteDns` | `https://dns.cloudflare.com/dns-query` | 代理域名使用的远程 DNS，脚本自动附加 `#<主组>` |
| `extraRemotePolicySets` | `[]` | 额外的 `nameserver-policy` 键，例如 `['geosite:geolocation-!cn']` |
| `directRules` | `[]` | 自选直连规则，每条是完整 Clash 规则，如 `DOMAIN-SUFFIX,example.com,DIRECT` |
| `removeIPv6Nodes` | `true` | 从代理组移除 IPv6 字面量节点 |
| `enableSniffer` | `true` | 开启协议嗅探 |

其它调整位置：非 Windows 默认路径用 `install.py --clash-dir <目录>`；替换安装内容用
`install.py --content <文件>`。

## 边界与限制

- mihomo 没有 sing-box 的 `evaluate`/`race`/`speculative` DNS 并行流程；非 CN
  分流下“本地 DNS 与远程 DNS 并行、国内结果优先”只能由 `GEOIP,CN` + fake-ip
  近似实现。
- `ipv6: false` 是 mihomo 全局开关，会同时关闭直连 IPv6；这是用“直连可能失去
  IPv6”换“走代理只用 IPv4、不漂移不泄漏”。
- 使用 `proxy-providers` + `use` 的组无法在覆盖脚本里过滤 provider 内节点，
  需要在 provider 过滤条件里处理 IPv6 节点。
- 订阅里若出现脚本未覆盖的新代理组/新出口，重跑校验并确认 `MATCH` 指向预期主组。
- 不把订阅 YAML、节点密码、自选直连域名等个人配置贴进对话或提交到仓库。

## 参考

- [references/singbox-confgen-mapping.md](references/singbox-confgen-mapping.md)：
  设计原则与 mihomo 字段对照、迁移取舍。
- 上游设计：https://github.com/riverscn/singbox-confgen/blob/main/DESIGN.md
- 上游 skill：https://github.com/riverscn/singbox-confgen/blob/main/skills/sing-box-best-practice/SKILL.md
