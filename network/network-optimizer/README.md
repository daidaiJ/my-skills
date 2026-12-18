# network-optimizer

客户端配置优化 skill 自带的可执行产物与说明（主流程见 [SKILL.md](./SKILL.md)，
设计对照见 [references/singbox-confgen-mapping.md](./references/singbox-confgen-mapping.md)）。

## 文件

- `scripts/flclash-override.js`：通用 FlClash 覆盖脚本（`function main(config)`），
  不含个人域名、节点、组名或路径。实现内容：
  - 节点与代理组卫生：清理订阅信息假节点（`SETTINGS.fakeNodePattern`）并按
    server/port/sni/ws-path 去重、移除组内引用；代理组移除 `DIRECT` 等内置项与
    IPv6 字面量节点，过滤后为空的组保持原样。
  - 目标语义识别：规则指向只含 `DIRECT`/`REJECT` 的辅助组时，按组内成员递归判定
    真实出口语义，用于 DNS 策略与 CN 规则去重。
  - 直连使用本地 `system` DNS，移除国内 DoH 与 `fallback-filter`；
    `geosite:cn`、`geosite:private`、`+.cn` 和 `SETTINGS.directRules` 进入
    `fake-ip-filter`，拿到真实 IP。
  - 走代理域名保持 `fake-ip`，由出口节点远程解析；订阅里走代理的域名和
    `SETTINGS.extraRemotePolicySets` 的 `nameserver-policy` 走
    `remoteDns#<出口组>`（默认跟随规则自身的目标组，回退主组），DNS 与代理流量
    共用同一出口。
  - `ipv6: false` / `dns.ipv6: false`；代理组移除 `DIRECT` 等内置项与 IPv6 字面量
    节点，消除 IPv6 出口漂移。
  - 规则顺序：局域网/私有网段直连 → 广告 `REJECT` → `SETTINGS.directRules` →
    订阅原有规则 → `GEOSITE,cn,DIRECT` → `GEOIP,CN,DIRECT` → `MATCH,<主组>`；
    剥离重复的本地规则、CN 直连规则和 fake-ip 段直连 CIDR 规则。
  - 可选开启 HTTP/TLS/QUIC sniffer。
- `scripts/install.py`：通过 `shared_preferences.json` 的 `currentProfileId` 定位
  活跃 profile 绑定的脚本（`%APPDATA%\com.follow\clash\scripts\<script_id>.js`），
  把旧脚本备份到目标脚本同级的 `scripts/backups/` 后替换。

## 用法

```bash
python scripts/install.py --dry-run    # 预览源与目标
python scripts/install.py              # 备份并安装
```

按需修改 `flclash-override.js` 顶部的 `SETTINGS`（`proxyGroupName`、`remoteDns`、
`remoteDnsFollowRuleTarget`、`extraRemotePolicySets`、`directRules`、`removeIPv6Nodes`、
`enableSniffer`、`cleanProxies`、`fakeNodePattern`）后重装。
安装后重启 FlClash，或在配置页重新选择当前订阅使其生效。

真实订阅的额外定制（固定出口组、自定义 `rule-providers`、个人直连域名、多订阅共用
脚本）建议放在本地脚本副本的扩展段中，不要把个人项写回通用模板；做法见
[SKILL.md](./SKILL.md) 的「真实订阅定制」。

## 校验

见 [SKILL.md](./SKILL.md) 的校验章节：对所有绑定该脚本的 profile 用 Node 执行
`main(config)`，再用 mihomo `-t` 配合 FlClash 自带 `GEOSITE.dat`、`GEOIP.metadb` 检查；
带自定义 `rule-providers` 时把 FlClash 缓存复制到临时 `ruleset/`。

## 已知限制

- mihomo 没有 sing-box 的 `evaluate`/`race` DNS 并行流程，非 CN 模式下国内结果
  优先由 `GEOIP,CN` + fake-ip 路由近似实现。
- `ipv6: false` 全局关闭 IPv6，直连流量的 IPv6 也一并关闭。
- IPv6 节点仍保留在 `proxies` 中，但不再进入任何代理组。
- `proxy-providers` + `use` 组内的 IPv6 节点需在 provider 过滤条件里处理。
- 只含 `DIRECT`/`REJECT` 的辅助组会原样保留；混合 `REJECT`+`DIRECT` 的可切换广告组
  不做拆分，避免破坏原有选择语义。
