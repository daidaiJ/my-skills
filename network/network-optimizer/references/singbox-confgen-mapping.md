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
   `fake-ip-filter` 含 `geosite:cn/private`、`nameserver-policy` 指向 `#<出口组>`。
4. 假节点（`剩余流量` 等）与重复节点不在 `proxies` 或任何组中；只含 `DIRECT`/`REJECT`
   的辅助组保持原样，混合组不残留内置项。
5. 用 FlClash 自带 `GEOSITE.dat` 与 `GEOIP.metadb` 跑 `mihomo -t` 通过；带自定义
   `rule-providers` 时把 FlClash 缓存文件复制到临时 `ruleset/`。
6. 同一 `script_id` 绑定的每个 profile 都执行以上校验，不只测当前订阅。
7. 安装后提醒重启 FlClash 或重选订阅（运行中的 FlClash 不会自动重载脚本文件）。

## 实景适配要点（多订阅 / 多组）

- **订阅假节点**：机场订阅常在节点列表里混入「剩余流量」「套餐到期」「新站地址」
  等提示项。它们不是可用节点，若保留会污染节点列表、测速和选择组；按名称正则过滤
  后需同步清理组内引用（脚本的 `cleanProxies` / `fakeNodePattern`）。
- **只含 DIRECT/REJECT 的辅助组**：真实订阅常用「绕过代理」组（仅 `DIRECT`）或
  「屏蔽访问」组（仅 `REJECT`）作为规则目标，并保留一个 `REJECT`+`DIRECT` 的广告组
  供用户切换。对规则目标按组内成员递归判定语义：直连/拒绝辅助组按字面量处理，
  混合可切换组按混合处理且不重排其规则；组卫生过滤后为空的组原样保留。
- **fake-ip 段不是直连 CIDR**：`IP-CIDR,198.18.0.0/16,DIRECT` 是 fake-ip 网段残留，
  会抢占 fake-ip 段匹配；从订阅规则中剥离这类指向直连的 fake-ip 网段规则，本地
  直连 CIDR 列表也不要包含它。
- **多出口组的 DNS 跟随目标**：订阅常同时有主代理组、AI 组、固定国家/目的出口组。
  `nameserver-policy` 若统一指向主组，会让走 AI/固定组域名的本地解析出口与流量
  出口不一致；`remoteDnsFollowRuleTarget` 开启时按规则的已知目标组/节点写
  `#<目标>`，否则回退主组。
- **既有 nameserver-policy 要分类**：不同订阅会自带 DoH 策略；按语义分为直连侧
  （`geosite:private`/`geosite:cn`、连通性检测域名 → `system`）和代理侧（其余 →
  `remoteDns#<组>`），而不是整份保留旧 DoH 或整份丢弃。
- **多订阅共用一个脚本**：一个 `script_id` 可被多个 profile 复用，组名、规则量和
  DNS 结构各不相同；脚本按名字探测组与目标语义，校验必须覆盖所有绑定该脚本的
  profile，且安装器按 `shared_preferences.json` 的 `currentProfileId` 找活跃 profile
  的 `script_id`，避免安装到其他订阅的脚本。
- **规则集下载出口**：自定义 `rule-providers` 放在本地扩展段时，`proxy` 指向主出口组，
  使规则集下载与代理流量同出口；通用模板不包含个人规则集。
