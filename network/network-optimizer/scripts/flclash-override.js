// FlClash / mihomo override script.
// Implements DNS, IPv4-only exit, single proxy exit, rule-order and node
// hygiene best practices. Customize SETTINGS below; no personal domains,
// group names or paths are hardcoded.
function main(config) {
  const SETTINGS = {
    // Leave empty to infer from the last MATCH rule, otherwise the first select group.
    proxyGroupName: '',
    // DNS server for proxied domains; '#' + proxy group is appended automatically.
    remoteDns: 'https://dns.cloudflare.com/dns-query',
    // Follow each proxied rule's own exit group for nameserver-policy when it is
    // a known group/proxy; fall back to the main group otherwise.
    remoteDnsFollowRuleTarget: true,
    // Optional extra nameserver-policy keys routed through the proxy group,
    // e.g. ['geosite:geolocation-!cn'].
    extraRemotePolicySets: [],
    // Extra direct rules placed before subscription rules,
    // e.g. ['DOMAIN-SUFFIX,example.com,DIRECT'].
    directRules: [],
    // Keep the proxy exit on IPv4 by removing IPv6-literal nodes from groups.
    removeIPv6Nodes: true,
    // Enable protocol sniffing so IP-based connections can match domain rules.
    enableSniffer: true,
    // Remove subscription-info fake nodes and duplicate proxies from proxies/groups.
    cleanProxies: true,
    // Node names matching this regex are treated as subscription info, not proxies.
    fakeNodePattern: '剩余流量|距离下次|套餐到期'
  };

  const builtinExits = ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'COMPATIBLE'];
  const directRules = Array.isArray(SETTINGS.directRules) ? SETTINGS.directRules : [];
  const extraPolicySets = Array.isArray(SETTINGS.extraRemotePolicySets) ? SETTINGS.extraRemotePolicySets : [];

  function isBuiltinExit(name) {
    return builtinExits.indexOf(String(name)) !== -1;
  }

  function ruleParts(rule) {
    return String(rule).split(',');
  }

  const inputRules = Array.isArray(config.rules) ? config.rules : [];

  // Proxy hygiene: drop subscription-info fake nodes and duplicate endpoints.
  const rawProxies = Array.isArray(config.proxies) ? config.proxies : [];
  const droppedNames = [];
  let proxies = rawProxies;
  if (SETTINGS.cleanProxies) {
    let fakeRe = null;
    if (SETTINGS.fakeNodePattern) {
      try {
        fakeRe = new RegExp(String(SETTINGS.fakeNodePattern), 'i');
      } catch (e) {
        fakeRe = null;
      }
    }
    const seenEndpoints = {};
    proxies = [];
    for (let i = 0; i < rawProxies.length; i++) {
      const p = rawProxies[i];
      if (!p || !p.name) continue;
      if (fakeRe && fakeRe.test(String(p.name))) {
        droppedNames.push(p.name);
        continue;
      }
      const ws = (p['ws-opts'] && p['ws-opts'].path) || '';
      const key = [p.server, p.port, p.servername || '', ws, p.sni || ''].join('|');
      if (seenEndpoints[key]) {
        droppedNames.push(p.name);
        continue;
      }
      seenEndpoints[key] = true;
      proxies.push(p);
    }
  }
  config.proxies = proxies;
  const proxyMap = {};
  for (let i = 0; i < proxies.length; i++) {
    if (proxies[i] && proxies[i].name) proxyMap[proxies[i].name] = proxies[i];
  }
  const removedProxyNames = {};
  for (let i = 0; i < droppedNames.length; i++) {
    const n = droppedNames[i];
    if (!proxyMap[n]) removedProxyNames[n] = true;
  }

  function isIPv6Node(name) {
    const p = proxyMap[name];
    if (!p) return /^IPv6/i.test(String(name));
    const server = String(p.server || '');
    return server.indexOf(':') !== -1 || /^IPv6/i.test(String(name));
  }

  const groups = Array.isArray(config['proxy-groups']) ? config['proxy-groups'] : [];
  const groupMap = {};
  function refreshGroupMap() {
    for (const k in groupMap) delete groupMap[k];
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      if (g && g.name) groupMap[g.name] = g;
    }
  }
  refreshGroupMap();

  // Single exit: keep DIRECT/REJECT out of mixed groups and, when enabled,
  // keep IPv6-literal nodes out so the egress does not drift between IPv4/IPv6.
  // Groups that would become empty keep their original members to stay valid.
  for (let i = 0; i < groups.length; i++) {
    const gr = groups[i];
    if (!gr || !Array.isArray(gr.proxies)) continue;
    const valid = [];
    for (let j = 0; j < gr.proxies.length; j++) {
      const member = gr.proxies[j];
      if (removedProxyNames[member]) continue;
      valid.push(member);
    }
    const kept = [];
    for (let j = 0; j < valid.length; j++) {
      const member = valid[j];
      if (isBuiltinExit(member)) continue;
      if (SETTINGS.removeIPv6Nodes && isIPv6Node(member)) continue;
      kept.push(member);
    }
    if (kept.length > 0) gr.proxies = kept;
    else if (valid.length > 0) gr.proxies = valid;
    else gr.proxies = gr.proxies.slice();
  }

  // Main exit: last MATCH target first, then the first select group.
  let proxyGroup = String(SETTINGS.proxyGroupName || '').trim();
  if (!proxyGroup) {
    for (let i = inputRules.length - 1; i >= 0; i--) {
      const p = ruleParts(inputRules[i]);
      if (p[0] === 'MATCH' && p[1]) {
        proxyGroup = p[1];
        break;
      }
    }
  }
  let mainGroup = null;
  if (proxyGroup && groupMap[proxyGroup]) mainGroup = groupMap[proxyGroup];
  if (!mainGroup) {
    for (let i = 0; i < groups.length; i++) {
      if (groups[i] && groups[i].type === 'select') {
        mainGroup = groups[i];
        break;
      }
    }
  }
  if (mainGroup) proxyGroup = mainGroup.name;
  if (!proxyGroup) proxyGroup = 'PROXY';

  // Resolve what a rule target actually means, including helper groups that
  // exist only to hold DIRECT (bypass) or REJECT (block) built-ins.
  function resolveTargetKind(name) {
    return resolveTargetKindInner(name, {});
  }

  function resolveTargetKindInner(name, visited) {
    if (name === 'DIRECT') return 'direct';
    if (name === 'REJECT' || name === 'REJECT-DROP') return 'reject';
    if (!name) return 'proxy';
    const gr = groupMap[name];
    if (!gr) return 'proxy';
    if (visited[name]) return 'proxy';
    const nextVisited = {};
    for (const k in visited) nextVisited[k] = true;
    nextVisited[name] = true;
    const members = Array.isArray(gr.proxies) ? gr.proxies : [];
    if (members.length === 0) return 'proxy';
    let hasProxy = false;
    let hasDirect = false;
    let hasReject = false;
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      let kind;
      if (m === 'DIRECT') kind = 'direct';
      else if (m === 'REJECT' || m === 'REJECT-DROP') kind = 'reject';
      else if (groupMap[m]) kind = resolveTargetKindInner(m, nextVisited);
      else kind = 'proxy';
      if (kind === 'direct') hasDirect = true;
      else if (kind === 'reject') hasReject = true;
      else hasProxy = true;
    }
    if (hasProxy) return 'proxy';
    if (hasDirect && hasReject) return 'mixed';
    if (hasDirect) return 'direct';
    if (hasReject) return 'reject';
    return 'proxy';
  }

  const privateCidrs = [
    '10.0.0.0/8', '17.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16',
    '172.16.0.0/12', '192.168.0.0/16', '224.0.0.0/4', '240.0.0.0/4',
    '::1/128', 'fc00::/7', 'fe80::/10'
  ];

  function isLocalRule(rule) {
    const p = ruleParts(rule);
    const type = p[0];
    const value = p[1];
    if (type === 'DOMAIN-SUFFIX' || type === 'DOMAIN') {
      return /^(local|localhost|lan|home\.arpa)$/i.test(value) ||
        /\.(local|localhost|lan|home\.arpa)$/i.test(value);
    }
    if (type === 'IP-CIDR' || type === 'IP-CIDR6') {
      return privateCidrs.indexOf(value) !== -1;
    }
    if (type === 'GEOSITE' && /^private$/i.test(value)) return true;
    return false;
  }

  function isFakeIPDirectRule(rule) {
    const p = ruleParts(rule);
    if (p[0] !== 'IP-CIDR') return false;
    if (!/^198\.(18|19)\./.test(String(p[1] || ''))) return false;
    return resolveTargetKind(p[2]) === 'direct';
  }

  const localRules = [
    'DOMAIN-SUFFIX,local,DIRECT',
    'DOMAIN-SUFFIX,localhost,DIRECT',
    'DOMAIN-SUFFIX,lan,DIRECT',
    'DOMAIN-SUFFIX,home.arpa,DIRECT',
    'GEOSITE,private,DIRECT',
    'IP-CIDR,10.0.0.0/8,DIRECT,no-resolve',
    'IP-CIDR,17.0.0.0/8,DIRECT,no-resolve',
    'IP-CIDR,100.64.0.0/10,DIRECT,no-resolve',
    'IP-CIDR,127.0.0.0/8,DIRECT,no-resolve',
    'IP-CIDR,169.254.0.0/16,DIRECT,no-resolve',
    'IP-CIDR,172.16.0.0/12,DIRECT,no-resolve',
    'IP-CIDR,192.168.0.0/16,DIRECT,no-resolve',
    'IP-CIDR,224.0.0.0/4,DIRECT,no-resolve',
    'IP-CIDR,240.0.0.0/4,DIRECT,no-resolve',
    'IP-CIDR6,::1/128,DIRECT,no-resolve',
    'IP-CIDR6,fc00::/7,DIRECT,no-resolve',
    'IP-CIDR6,fe80::/10,DIRECT,no-resolve'
  ];

  const adRules = [];
  const rest = [];
  for (let i = 0; i < inputRules.length; i++) {
    const rule = String(inputRules[i]);
    const p = ruleParts(rule);
    const type = p[0];
    const value = p[1];
    const target = p[2];
    if (type === 'MATCH') continue;
    if (target === 'REJECT' || target === 'REJECT-DROP') {
      adRules.push(rule);
      continue;
    }
    if (isLocalRule(rule)) continue;
    if (type === 'GEOIP' && /^CN$/i.test(value) && resolveTargetKind(target) === 'direct') continue;
    if (type === 'GEOSITE' && /^cn$/i.test(value) && resolveTargetKind(target) === 'direct') continue;
    if (isFakeIPDirectRule(rule)) continue;
    rest.push(rule);
  }

  const seen = {};
  const rules = [];
  function addRule(rule) {
    const key = String(rule);
    if (seen[key]) return;
    seen[key] = true;
    rules.push(key);
  }

  for (let i = 0; i < localRules.length; i++) addRule(localRules[i]);
  for (let i = 0; i < adRules.length; i++) addRule(adRules[i]);
  for (let i = 0; i < directRules.length; i++) addRule(directRules[i]);
  for (let i = 0; i < rest.length; i++) addRule(rest[i]);
  addRule('GEOSITE,cn,DIRECT');
  addRule('GEOIP,CN,DIRECT');
  addRule('MATCH,' + proxyGroup);

  config.rules = rules;

  // DNS: local/system DNS handles direct traffic; proxied domains stay fake-ip
  // and are resolved at the exit, with policy entries routed through the same
  // exit group as the matching rule (falling back to the main group).
  const dns = (config.dns && typeof config.dns === 'object') ? config.dns : {};
  const remoteDnsBase = String(SETTINGS.remoteDns || '').trim();
  const remoteDns = remoteDnsBase ? remoteDnsBase + '#' + proxyGroup : '';

  function remoteForTarget(target) {
    const kind = resolveTargetKind(target);
    if (kind === 'direct') return 'system';
    if (kind === 'reject' || kind === 'mixed') return '';
    if (!remoteDnsBase) return '';
    let name = proxyGroup;
    if (SETTINGS.remoteDnsFollowRuleTarget && (groupMap[target] || proxyMap[target])) name = target;
    return remoteDnsBase + '#' + name;
  }

  function isDirectPolicyKey(key) {
    return /geosite:(private|cn)\b|captive\.apple|msftconnecttest|msftncsi|connectivitycheck|connect\.rom|wifi\.vivo|hicloud/i.test(String(key));
  }

  const policy = {};
  for (let i = 0; i < rules.length; i++) {
    const p = ruleParts(rules[i]);
    const type = p[0];
    const value = p[1];
    const target = p[2];
    if (type !== 'DOMAIN-SUFFIX' && type !== 'DOMAIN') continue;
    const key = type === 'DOMAIN-SUFFIX' ? '+.' + value : value;
    if (policy[key]) continue;
    const server = remoteForTarget(target);
    if (server) policy[key] = server;
  }
  const existingPolicy = dns['nameserver-policy'];
  if (existingPolicy && typeof existingPolicy === 'object') {
    const keys = Object.keys(existingPolicy);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (policy[key]) continue;
      if (isDirectPolicyKey(key)) policy[key] = 'system';
      else if (remoteDns) policy[key] = remoteDns;
    }
  }
  if (remoteDns) {
    for (let i = 0; i < extraPolicySets.length; i++) {
      if (!policy[extraPolicySets[i]]) policy[extraPolicySets[i]] = remoteDns;
    }
  }
  if (Object.keys(policy).length > 0) dns['nameserver-policy'] = policy;
  else delete dns['nameserver-policy'];

  config.ipv6 = false;
  dns.enable = true;
  dns.ipv6 = false;
  dns['enhanced-mode'] = 'fake-ip';
  dns['fake-ip-range'] = dns['fake-ip-range'] || '198.18.0.1/16';
  dns['use-hosts'] = true;
  dns['use-system-hosts'] = true;
  dns['respect-rules'] = false;
  dns.nameserver = ['system'];
  dns['default-nameserver'] = ['223.5.5.5', '119.29.29.29'];
  dns['proxy-server-nameserver'] = ['system'];
  dns['direct-nameserver'] = ['system'];
  dns['direct-nameserver-follow-policy'] = false;
  delete dns.fallback;
  delete dns['fallback-filter'];
  delete dns['fallback-lazy-query'];
  delete dns['proxy-server-nameserver-policy'];
  delete dns['follow-rule'];

  const existingFilter = Array.isArray(dns['fake-ip-filter']) ? dns['fake-ip-filter'] : [];
  const filter = existingFilter.slice();
  function addFilter(value) {
    if (filter.indexOf(value) === -1) filter.push(value);
  }
  addFilter('geosite:private');
  addFilter('geosite:cn');
  addFilter('+.cn');
  for (let i = 0; i < directRules.length; i++) {
    const p = ruleParts(directRules[i]);
    const type = p[0];
    const value = p[1];
    if (type === 'DOMAIN-SUFFIX') addFilter('+.' + value);
    if (type === 'DOMAIN') addFilter(value);
  }
  dns['fake-ip-filter'] = filter;
  dns['fake-ip-filter-mode'] = 'blacklist';
  dns['cache-algorithm'] = 'arc';
  config.dns = dns;

  if (SETTINGS.enableSniffer) {
    config.sniffer = {
      enable: true,
      'override-destination': true,
      'force-dns-mapping': true,
      'parse-pure-ip': true,
      'skip-domain': [],
      sniff: {
        HTTP: { ports: [80, '8080-8880'], 'override-destination': true },
        TLS: { ports: [443, 8443] },
        QUIC: { ports: [443, 8443] }
      }
    };
  }

  return config;
}
