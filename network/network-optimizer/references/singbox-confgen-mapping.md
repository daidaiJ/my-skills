# singbox-confgen → FlClash / mihomo 对照

来源：[riverscn/singbox-confgen](https://github.com/riverscn/singbox-confgen) 的 `DESIGN.md` 与
`skills/sing-box-best-practice/SKILL.md`（2026-12 查阅）。FlClash 内核是 mihomo（Clash.Meta），
字段与能力按 mihomo 1.19.x 核对。本 skill 的脚本是通用模板，不包含个人订阅内容。

## 设计原则与 mihomo 落地

| sing-box 最佳实践原则 | 理由 | mihomo / FlClash 落地 | 取舍 |
|----------------------|------|------------------------|------|
| 一个出口 `proxy`：代理流量、远程 DNS、规则集下载都经过它 | 换节点时 DNS 和下载跟着换，出口一致 | 主选择组移除 `DIRECT`；`nameserver-policy` 用 `remoteDns#<主组>`（`#组名` 让 DNS 走该组） | 组内不再能手动选 `DIRECT` 绕过代理 |
| 直连只用本地 DNS，不引入国内 DoH | 国内 DoH 仍可能被污染，更换只是增加依赖；部分网络可能封外部 DNS | `nameserver: [system]`、`direct-nameserver: [system]`、`proxy-server-nameserver: [system]`；删除 `fallback`/`fallback-filter` | `system` 使用系统/网络下发 DNS；直连首个未缓存国外域名会较慢 |
| 走代理的域名经代理问远程 DNS | 远程解析在出口完成，CDN 靠近出口；出口 IP 与 DNS 一致 | fake-ip 把域名交给节点解析；订阅代理域名的 `nameserver-policy` 指向 `DoH#主组`；可用 `extraRemotePolicySets` 追加集合（如 `geosite:geolocation-!cn`） | 规则关键字匹配的域名无需本地解析，fake-ip 直接映射域名；IP 规则触发解析时由 policy 覆盖 |
| 走代理的域名只给 IPv4，清空 AAAA/HTTPS/SVCB | 避免 IPv4/IPv6 从不同出口出去导致风控，以及 TUN 下应用拿到假连通 IPv6 不回退 | `ipv6: false`、`dns.ipv6: false`；组内移除 IPv6 字面量节点 | mihomo 无按流量类型的全局开关，直连 IPv6 一并关闭 |
| 直连域名与 CN 域名本地解析 | 国内域名应拿到国内 IP | `fake-ip-filter` 加入 `geosite:cn`、`geosite:private`、`+.cn` 与 `SETTINGS.directRules`；`GEOSITE,cn,DIRECT`、`GEOIP,CN,DIRECT` | fake-ip 黑名单模式下这些域名返回真实 IP |
| 局域网/私有地址永远直连 | 设备发现、路由器管理不受代理影响 | 规则最前：`.local`/`.localhost`/`.lan`/`.home.arpa`、`GEOSITE,private`、私有/保留 CIDR 与 IPv6 私网段 `no-resolve` 直连 | `198.18.0.0/16` 是 fake-ip 段，不作为真实直连 CIDR 规则 |
| 直连优先 | 同域名/段同时出现在直连与代理时直连生效 | 自选直连规则排在订阅代理规则之前；`nameserver-policy` 直连项记为 `system`，代理项在未设置时才写远程 | 规则第一条匹配生效 |
| 规则顺序：局域网 → 直连/规则 → 代理 → 国内直连 → `MATCH` | 第一条匹配生效，顺序即语义 | 本地/私有 → 广告 `REJECT` → 自选直连 → 订阅规则 → `GEOSITE,cn` → `GEOIP,CN` → `MATCH` | 订阅里代理规则在直连 CN 规则之前的顺序属于原订阅语义，予以保留 |
| 嗅探域名再分流 | IP 连接也能按域名规则走 | `sniffer` 开启 HTTP/TLS/QUIC，`override-destination: true` | 额外解析开销可忽略 |
| 远程 DNS 随 `proxy` 更新 | 换节点后立即使用新节点 | FlClash 订阅/provider 由客户端管理；覆盖脚本固定 `nameserver-policy` 的 `#主组` | 如订阅有额外规则集/provider 组，需人工确认入口 |

## sing-box 有而 mihomo 近似/缺失的部分

- **DNS 并行竞速**：sing-box 1.14 的 `evaluate`/`respond`/`race`/`speculative` 在非 CN
  模式下让本地 DNS 与远程 DNS 并行、国内结果优先、超时用远端结果。mihomo 无等价
  流程，只能靠 `GEOIP,CN` + fake-ip/`nameserver-policy` 近似。
- **按记录类型清空（AAAA/HTTPS/SVCB）**：sing-box 可仅对走代理域名清空，直连仍用
  IPv6；mihomo 用全局 `ipv6: false` 近似。
- **按域名指定任意 DNS 服务器（含 `detour` 到具体节点、tailnet 路由）**：mihomo 可通过
  `nameserver-policy` + `#组名` 覆盖常见场景；`#节点名` 亦可，但模板统一指向主出口
  以维持单一出口原则。
- **Tailscale / WireGuard 等端点与 split DNS**：属于客户端/订阅侧能力，不在覆盖脚本范围内。
- **出口一致性与 IPv6 拒绝**：sing-box 能在握手前拒绝直连国内 IPv6 并放行代理 IPv6；
  mihomo 通过全局关闭 IPv6 与移除 IPv6 节点达到更保守的一致性。

## 校验清单

1. `flclash-override.js` 通过 Node 解析，`main(config)` 返回的对象保留订阅节点与组。
2. 输出规则末尾是 `MATCH,<主组>`；主组无 `DIRECT`、`REJECT`，无 IPv6 字面量节点。
3. `ipv6: false`、`dns.ipv6: false`、`dns.nameserver: ['system']`、
   `fake-ip-filter` 含 `geosite:cn/private`、`nameserver-policy` 指向 `#<主组>`。
4. 用 FlClash 自带 `GEOSITE.dat` 与 `GEOIP.metadb` 跑 `mihomo -t` 通过。
5. 安装后提醒重启 FlClash 或重选订阅。
