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
| `shared_preferences.json` | `flutter.config.currentProfileId` 指向当前活跃 profile |
| `profiles/<id>.yaml` | 当前订阅配置，含节点凭据；仅在本地校验时读取，不提交、不整份打印 |
| `scripts/<script_id>.js` | 覆盖脚本，FlClash 加载订阅时调用 `function main(config)` |
| `scripts/backups/` | 安装器替换前对旧脚本的备份目录 |
| `GEOSITE.dat` / `GEOIP.metadb` | FlClash 自带规则库；脚本里的 `geosite:*` 和 `GEOIP,CN` 依赖它们 |

一个 `script_id` 可能同时被多个 profile 绑定（切换订阅后仍共用同一覆盖脚本）。
安装前先确认活跃 profile 对应的 `script_id`，校验时对所有绑定该脚本的 profile 都跑一遍
`main(config)`，不要只测当前订阅。

### 2. 安装覆盖脚本

`scripts/flclash-override.js` 是通用模板；`scripts/install.py` 读取
`shared_preferences.json` 的活跃 profile id，定位其绑定的脚本并备份替换：

```bash
python scripts/install.py --dry-run                  # 预览源与目标
python scripts/install.py                            # 备份旧脚本到 <scripts>/backups/ 后安装
python scripts/install.py --content <自定义.js> --target <路径/脚本.js>
```

安装器通过 sqlite 读取活跃 profile 的 `script_id`（复制临时库以兼容 WAL）；活跃
profile 未绑定脚本或找不到唯一脚本时提示用 `--target` 指定。其他 mihomo 客户端没有
FlClash 脚本机制时，可在本地用 Node 调用 `main(config)` 后把返回对象写成 YAML 使用。

### 3. 校验（先校验，再让用户重载）

先对每个绑定该脚本的 profile 用 Node 执行 `main(config)`，再把结果交给 mihomo `-t`
检查。Windows 示例（Git Bash / PowerShell 思路相同；所有中间文件放临时目录，避免把
订阅内容带出本机）：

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

脚本若定义了自定义 `rule-providers`，`mihomo -t` 会按输出里的 `path`（通常
`./ruleset/<file>`）读取缓存；先从 FlClash 的 `profiles/providers/<profile>/rules/`
缓存按 URL 对应复制到临时目录的 `ruleset/`，或允许测试时联网下载，再跑 `-t`。

没有 mihomo 时可从 https://github.com/MetaCubeX/mihomo/releases 取
`mihomo-windows-amd64-compatible-*.zip`。最低也要确认：Node 语法通过、输出以
`MATCH,<代理组>` 结尾、主组无 `DIRECT` 和 IPv6 字面量节点、`dns.ipv6: false`、
`dns.nameserver` 为 `system`、假节点与重复节点不在代理/组中、走代理规则的
`nameserver-policy` 值带 `#` 出口、最终规则顺序为 `GEOSITE,cn` → `GEOIP,CN` →
`MATCH`。

### 4. 生效

重启 FlClash，或在配置页重新选择当前订阅。运行中的 FlClash 不会自动重载已被
替换的脚本文件。

## 覆盖脚本内容

脚本开头是 `SETTINGS` 配置块，执行顺序与约束如下（细节和理由见
[references/singbox-confgen-mapping.md](references/singbox-confgen-mapping.md)）：

1. **主出口识别**：`proxyGroupName` 留空时，从最后一条 `MATCH` 规则推断主组，
   找不到则取第一个 `select` 组。
2. **节点与代理组卫生**：`cleanProxies` 开启时移除订阅信息假节点（如
   `剩余流量`/`距离下次`/`套餐到期`）并按 server/port/sni/ws-path 去重，同时剔除组内
   对这些节点的引用；所有组移除 `DIRECT`/`REJECT`/`PASS` 等内置项；`removeIPv6Nodes`
   为 true 时移除 IPv6 字面量节点（`server` 含 `:` 或名称以 `IPv6` 开头），让走代理
   流量只用一个 IPv4 出口；过滤后为空的组保持原样以避免无效配置。
3. **目标语义识别**：规则目标可能不是字面量 `DIRECT`/`REJECT`，而是只含内置项的
   辅助组（如「绕过代理」只含 `DIRECT`、「屏蔽访问」只含 `REJECT`）。脚本按组内
   成员递归判定目标实际是直连 / 拒绝 / 代理 / 混合，用于 DNS 策略、CN 直连去重和
   规则重排，避免把绕过组误当代理。
4. **规则重排**：本地/私有网段直连 → 广告 `REJECT`（含订阅里的字面量 `REJECT` 规则）
   → 自选直连规则（`directRules`）→ 订阅原有规则 → `GEOSITE,cn,DIRECT` →
   `GEOIP,CN,DIRECT` → `MATCH,<主组>`；按完整规则字符串去重，并从订阅规则中剥离
   与前置本地规则重复的项、指向直连组/`DIRECT` 的 CN 规则、以及把 fake-ip 段
   （`198.18.0.0/16` 等）写成直连 CIDR 规则的无意义项。
5. **DNS**：`nameserver` / `direct-nameserver` / `proxy-server-nameserver` 都用
   `system`；移除 `fallback`/`fallback-filter` 等旧字段；`fake-ip` 模式下直连名单和
   `geosite:cn/private`、`+.cn`、`directRules` 进 `fake-ip-filter` 拿真实 IP；订阅中
   走代理的域名规则在 `nameserver-policy` 指向 `remoteDns#<目标出口>`（
   `remoteDnsFollowRuleTarget` 开启且目标是已知组/节点时跟随该规则自己的出口组，
   否则回退 `#<主组>`）；既有 `nameserver-policy` 中的私有/CN/连通性检测键归为
   `system`，其余归为远程，`extraRemotePolicySets` 追加远程集合；`ipv6: false` 与
   `dns.ipv6: false`。
6. **嗅探**：`enableSniffer` 为 true 时开启 HTTP/TLS/QUIC sniffer，IP 连接也能按
   域名分流。

通用模板只保留可分享的通用逻辑；个人域名、固定出口组、自定义 `rule-providers`
等应放在本地脚本副本的扩展段中（见下文「真实订阅定制」），不要写回模板。

## SETTINGS 配置点

| 字段 | 默认 | 说明 |
|------|------|------|
| `proxyGroupName` | `''` | 留空自动推断；订阅主组命名不固定时也可显式指定 |
| `remoteDns` | `https://dns.cloudflare.com/dns-query` | 代理域名使用的远程 DNS，脚本自动附加 `#<出口组>` |
| `remoteDnsFollowRuleTarget` | `true` | 走代理规则的 DNS 跟随规则目标组/节点；关闭则统一走主组 |
| `extraRemotePolicySets` | `[]` | 额外的 `nameserver-policy` 键，例如 `['geosite:geolocation-!cn']`；使用了非 CN 规则集时建议加上 |
| `directRules` | `[]` | 自选直连规则，每条是完整 Clash 规则，如 `DOMAIN-SUFFIX,example.com,DIRECT` |
| `removeIPv6Nodes` | `true` | 从代理组移除 IPv6 字面量节点 |
| `enableSniffer` | `true` | 开启协议嗅探 |
| `cleanProxies` | `true` | 移除订阅假节点与重复节点，并清理组内引用 |
| `fakeNodePattern` | `'剩余流量\|距离下次\|套餐到期'` | 判定订阅信息假节点的正则，按订阅实际提示扩展 |

其它调整位置：非 Windows 默认路径用 `install.py --clash-dir <目录>`；替换安装内容用
`install.py --content <文件>`。

## 真实订阅定制

通用模板可以覆盖大多数订阅；真实订阅常见以下差异，优先在本地脚本副本中扩展并
按需沉淀回模板的通用逻辑：

- **固定出口**：某些域名需要稳定出口组（例如 AI 组或单独的国家组）时，可在脚本中
  按节点名/组名动态创建或复用 `select` 组，并把它作为对应规则的目标；`nameserver-policy`
  会自动跟随该目标组，保持 DNS 与流量同出口。组内成员也要过滤 IPv6 字面量节点。
- **自定义规则集**：订阅之外追加规则集（`rule-providers` + `RULE-SET` 规则）时，
  直连类集合放在订阅规则前，通用 CN 直连规则仍用内置 `GEOSITE,cn` / `GEOIP,CN` 收尾；
  `rule-providers` 的下载出口指向主组。
- **多订阅共用一个脚本**：同一 `script_id` 可能绑定多个 profile，组名和规则结构不同；
  所有逻辑按名字动态探测，校验时逐个 profile 跑 `main(config)` 和 `mihomo -t`，不要
  硬编码某个订阅的组名或节点名。
- **个人直连域名**只放 `SETTINGS.directRules`，同时自动进入 `fake-ip-filter`；不要把
  个人域名、节点、组名提交进仓库模板。

## 边界与限制

- mihomo 没有 sing-box 的 `evaluate`/`race`/`speculative` DNS 并行流程；非 CN
  分流下“本地 DNS 与远程 DNS 并行、国内结果优先”只能由 `GEOIP,CN` + fake-ip
  近似实现。
- `ipv6: false` 是 mihomo 全局开关，会同时关闭直连 IPv6；这是用“直连可能失去
  IPv6”换“走代理只用 IPv4、不漂移不泄漏”。
- 使用 `proxy-providers` + `use` 的组无法在覆盖脚本里过滤 provider 内节点，
  需要在 provider 过滤条件里处理 IPv6 节点。
- 名称只含 `DIRECT`/`REJECT` 的单一/可切换广告组会被保留原样（含 `REJECT`+`DIRECT`
  混合组按混合处理），不会强行拆分；要做严格单一出口时需确认这类组的选择项。
- 订阅里若出现脚本未覆盖的新代理组/新出口，重跑校验并确认 `MATCH` 指向预期主组。
- 不把订阅 YAML、节点密码、自选直连域名等个人配置贴进对话或提交到仓库。

## 参考

- [references/singbox-confgen-mapping.md](references/singbox-confgen-mapping.md)：
  设计原则与 mihomo 字段对照、迁移取舍。
- 上游设计：https://github.com/riverscn/singbox-confgen/blob/main/DESIGN.md
- 上游 skill：https://github.com/riverscn/singbox-confgen/blob/main/skills/sing-box-best-practice/SKILL.md
