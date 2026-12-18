// FlClash / mihomo override script.
// Implements DNS, IPv4-only exit, single proxy exit and rule-order best practices.
// Customize SETTINGS below; no personal domains, group names or paths are hardcoded.
function main(config) {
  const SETTINGS = {
    // Leave empty to infer from the last MATCH rule, otherwise the first select group.
    proxyGroupName: '',
    // DNS server for proxied domains; '#' + proxy group is appended automatically.
    remoteDns: 'https://dns.cloudflare.com/dns-query',
    // Optional extra nameserver-policy keys routed through the proxy group,
    // e.g. ['geosite:geolocation-!cn'].
    extraRemotePolicySets: [],
    // Extra direct rules placed before subscription rules,
    // e.g. ['DOMAIN-SUFFIX,example.com,DIRECT'].
    directRules: [],
    // Keep the proxy exit on IPv4 by removing IPv6-literal nodes from groups.
    removeIPv6Nodes: true,
    // Enable protocol sniffing so IP-based connections can match domain rules.
    enableSniffer: true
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

  const groups = Array.isArray(config['proxy-groups']) ? config['proxy-groups'] : [];
  const proxies = Array.isArray(config.proxies) ? config.proxies : [];
  const inputRules = Array.isArray(config.rules) ? config.rules : [];
  const proxyMap = {};
  for (let i = 0; i < proxies.length; i++) {
    if (proxies[i] && proxies[i].name) proxyMap[proxies[i].name] = proxies[i];
  }

  function isIPv6Node(name) {
    const p = proxyMap[name];
    if (!p) return /^IPv6/i.test(String(name));
    const server = String(p.server || '');
    return server.indexOf(':') !== -1 || /^IPv6/i.test(String(name));
  }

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
  for (let i = 0; i < groups.length; i++) {
    if (proxyGroup && groups[i].name === proxyGroup) {
      mainGroup = groups[i];
      break;
    }
  }
  if (!mainGroup) {
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].type === 'select') {
        mainGroup = groups[i];
        break;
      }
    }
  }
  if (mainGroup) proxyGroup = mainGroup.name;
  if (!proxyGroup) proxyGroup = 'PROXY';

  // Single exit: keep DIRECT/REJECT out of every group and, when enabled, keep
  // IPv6-literal nodes out so the egress address does not drift between IPv4 and IPv6.
  for (let i = 0; i < groups.length; i++) {
    const gr = groups[i];
    if (!Array.isArray(gr.proxies)) continue;
    const kept = [];
    for (let j = 0; j < gr.proxies.length; j++) {
      const member = gr.proxies[j];
      if (isBuiltinExit(member)) continue;
      if (SETTINGS.removeIPv6Nodes && isIPv6Node(member)) continue;
      kept.push(member);
    }
    if (kept.length > 0) gr.proxies = kept;
  }

  const remoteDnsBase = String(SETTINGS.remoteDns || '').trim();
  const remoteDns = remoteDnsBase ? remoteDnsBase + '#' + proxyGroup : '';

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
    if (target === 'REJECT' || target === 'REJECT-DROP') {
      adRules.push(rule);
      continue;
    }
    if (isLocalRule(rule)) continue;
    if (type === 'MATCH') continue;
    if (type === 'GEOIP' && /^CN$/i.test(value) && target === 'DIRECT') continue;
    if (type === 'GEOSITE' && /^cn$/i.test(value) && target === 'DIRECT') continue;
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
  // and are resolved at the exit, with policy entries routed through the same group.
  const dns = (config.dns && typeof config.dns === 'object') ? config.dns : {};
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
  delete dns['proxy-server-nameserver-policy'];

  const policy = {};
  if (remoteDns) {
    for (let i = 0; i < rules.length; i++) {
      const p = ruleParts(rules[i]);
      const type = p[0];
      const value = p[1];
      const target = p[2];
      if (type !== 'DOMAIN-SUFFIX' && type !== 'DOMAIN') continue;
      const isDirect = target === 'DIRECT';
      if (!isDirect && (isBuiltinExit(target) || String(target).indexOf('REJECT') === 0)) continue;
      const key = type === 'DOMAIN-SUFFIX' ? '+.' + value : value;
      if (isDirect) {
        if (!policy[key]) policy[key] = 'system';
      } else {
        if (!policy[key]) policy[key] = remoteDns;
      }
    }
    const existingPolicy = dns['nameserver-policy'];
    if (existingPolicy && typeof existingPolicy === 'object') {
      const keys = Object.keys(existingPolicy);
      for (let i = 0; i < keys.length; i++) {
        if (!policy[keys[i]]) policy[keys[i]] = remoteDns;
      }
    }
    for (let i = 0; i < extraPolicySets.length; i++) {
      if (!policy[extraPolicySets[i]]) policy[extraPolicySets[i]] = remoteDns;
    }
  }
  if (Object.keys(policy).length > 0) dns['nameserver-policy'] = policy;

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
