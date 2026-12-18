# network-optimizer

客户端配置优化 skill 自带的可执行产物与说明（主流程见 [SKILL.md](./SKILL.md)，
设计对照见 [references/singbox-confgen-mapping.md](./references/singbox-confgen-mapping.md)）。

## 文件

- `scripts/flclash-override.js`：通用 FlClash 覆盖脚本（`function main(config)`），
  不含个人域名、节点、组名或路径。实现内容：
  - 直连使用本地 `system` DNS，移除国内 DoH 与 `fallback-filter`；
    `geosite:cn`、`geosite:private`、`+.cn` 和 `SETTINGS.directRules` 进入
    `fake-ip-filter`，拿到真实 IP。
  - 走代理域名保持 `fake-ip`，由出口节点远程解析；订阅里走代理的域名和
    `SETTINGS.extraRemotePolicySets` 的 `nameserver-policy` 走
    `remoteDns#<主组>`，DNS 与代理流量共用同一出口。
  - `ipv6: false` / `dns.ipv6: false`；代理组移除 `DIRECT` 等内置项与 IPv6 字面量
    节点，消除 IPv6 出口漂移。
  - 规则顺序：局域网/私有网段直连 → 广告 `REJECT` → `SETTINGS.directRules` →
    订阅原有规则 → `GEOSITE,cn,DIRECT` → `GEOIP,CN,DIRECT` → `MATCH,<主组>`。
  - 可选开启 HTTP/TLS/QUIC sniffer。
- `scripts/install.py`：定位当前 FlClash 活跃 profile 绑定的脚本
  （`%APPDATA%\com.follow\clash\scripts\<script_id>.js`），备份旧脚本到
  `scripts/backups/` 后替换。

## 用法

```bash
python scripts/install.py --dry-run    # 预览源与目标
python scripts/install.py              # 备份并安装
```

按需修改 `flclash-override.js` 顶部的 `SETTINGS`（`proxyGroupName`、`remoteDns`、
`extraRemotePolicySets`、`directRules`、`removeIPv6Nodes`、`enableSniffer`）后重装。
安装后重启 FlClash，或在配置页重新选择当前订阅使其生效。

## 校验

见 [SKILL.md](./SKILL.md) 的校验章节：Node 执行 `main(config)`，再用 mihomo
`-t` 配合 FlClash 自带 `GEOSITE.dat`、`GEOIP.metadb` 检查。

## 已知限制

- mihomo 没有 sing-box 的 `evaluate`/`race` DNS 并行流程，非 CN 模式下国内结果
  优先由 `GEOIP,CN` + fake-ip 路由近似实现。
- `ipv6: false` 全局关闭 IPv6，直连流量的 IPv6 也一并关闭。
- IPv6 节点仍保留在 `proxies` 中，但不再进入任何代理组。
- `proxy-providers` + `use` 组内的 IPv6 节点需在 provider 过滤条件里处理。
