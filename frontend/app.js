const DEFAULT_API_URL = "const API_URL = "https://bcd790c97c8089.app.lhr.life";";
  const storageGet = (k, fallback) => {
    try { return localStorage.getItem(k) ?? fallback; } catch (e) { return fallback; }
  };
const storageSet = (k, v) => {
  try { localStorage.setItem(k, v); } catch (e) { }
};
const loadVerdicts = () => {
  try { return JSON.parse(storageGet('cg_verdicts', '{}')) || {}; } catch (e) { return {}; }
};

let API_URL = storageGet('cg_api_url', DEFAULT_API_URL).replace(/\/+$/, '') || DEFAULT_API_URL;
const $ = s => document.querySelector(s), app = $('#app');
let user = null, t = 20, play = false, speed = 1, attack = false, sel = 0, filter = 'All', verdict = loadVerdicts(), stop = null;
let apiOnline = null, apiHealth = null, datasetStats = null, datasetSummary = null, modelResults = null, sampleAlerts = null;
let liveIdx = 0, livePrediction = null, pendingFlowIdx = null;
let inflight = {};

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = n => Number(n).toLocaleString();
const saveVerdict = (key, val) => {
  verdict[String(key)] = val;
  storageSet('cg_verdicts', JSON.stringify(verdict));
};

const apiBadgeHtml = () => `<span class="state${apiOnline === true ? '' : ' bad'}" id="api-status">${apiOnline === true ? 'API Online' : apiOnline === false ? 'API Offline' : 'API Checking...'}</span>`;
const updateApiBadge = () => {
  const el = $('#api-status');
  if (!el) return;
  el.classList.toggle('bad', apiOnline !== true);
  el.textContent = apiOnline === true ? 'API Online' : apiOnline === false ? 'API Offline' : 'API Checking...';
};

async function fetchJson(path) {
  try {
    const res = await fetch(`${API_URL}${path}`);
    const data = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, status: res.status, data, error: (data && data.detail) || `HTTP ${res.status}` };
    return { ok: true, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: `Unable to reach API at ${API_URL}` };
  }
}

async function checkApiHealth() {
  const r = await fetchJson('/health');
  apiOnline = r.ok;
  apiHealth = r.ok ? r.data : null;
  updateApiBadge();
  return r;
}

async function loadOnce(key, path, onSuccess) {
  if (inflight[key]) return inflight[key];
  inflight[key] = fetchJson(path).then(r => {
    delete inflight[key];
    if (r.ok) {
      apiOnline = true;
      updateApiBadge();
      onSuccess(r.data);
    } else if (r.status === 0) {
      apiOnline = false;
      updateApiBadge();
    }
    return r;
  });
  return inflight[key];
}

function ensureDashboardData() {
  const activeRoute = () => location.hash.slice(1) || 'home';
  if (!datasetStats) {
    loadOnce('dataset', '/dataset', d => {
      datasetStats = d;
      if (activeRoute() === 'dashboard') live();
    });
  }
  if (!sampleAlerts) {
    loadOnce('alerts', '/sample-alerts?limit=12', d => {
      sampleAlerts = Array.isArray(d.alerts) ? d.alerts : [];
      if (['dashboard', 'alerts', 'reports'].includes(activeRoute())) render();
    });
  }
  if (!apiHealth) {
    loadOnce('health', '/health', d => {
      apiHealth = d;
      if (activeRoute() === 'dashboard') live();
    });
  }
}

function ensureModelsData() {
  if (!modelResults) {
    loadOnce('models', '/models', d => {
      modelResults = d;
      if ((location.hash.slice(1) || 'home') === 'models') render();
    });
  }
}

function ensureDatasetSummary() {
  if (!datasetSummary) {
    loadOnce('summary', '/dataset-summary', d => {
      datasetSummary = d;
      const r = location.hash.slice(1) || 'home';
      if (r === 'data' || r === 'training') render();
    });
  }
}

const T = (h, r) => `<div class="scroll"><table><tr>${h.split('|').map(x => `<th>${x}</th>`).join('')}</tr>${r.map(y => `<tr>${y.split('|').map((x, i) => `<td data-l="${h.split('|')[i]}">${x}</td>`).join('')}</tr>`).join('')}</table></div>`;
const S = (h, b) => `<section><h2>${h}</h2>${b}</section>`;
const H = (h, s) => `<h1>${h}</h1><p class="mut">${s}</p>`;
const F = (l, ty, ex = '') => `<label>${l}<input type="${ty}" required ${ex}></label>`;
const svg = (d, w = 18, h = 18, vb = '0 0 24 24') => `<svg class="ic" width="${w}" height="${h}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const sec = (k, h, b, c = '') => `<div class="story ${c}"><p class="kick">${k}</p><h2>${h}</h2>${b}</div>`;
const auth = (h, f, to, foot) => `<form class="form" data-to="${to}">${H(h, 'Cyber Guard console')}${f}<button class="pri">Continue</button><p class="mut">${foot}</p></form>`;

const A = [
  [60, '4809', '172.16.0.1', 'DDoS', 91.4, 'High'],
  [66, '4817', '172.16.0.1', 'DDoS', 97.9, 'Critical'],
  [72, '4821', '172.16.0.1', 'DDoS', 99.2, 'Critical'],
  [30, '4702', '192.168.10.9', 'Benign', 98.1, 'None']
];
const clock = s => '15:5' + (6 + Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0');
const rate = i => i < 55 ? 1200 + Math.sin(i * 1.7) * 180 : Math.min(48200, (i - 54) * 9000) + Math.sin(i) * 2000 * (i > 60);
const seen = () => A.filter(a => a[0] <= t && (filter == 'All' || a[5] == filter));

const liveAlertsFiltered = () => {
  const list = Array.isArray(sampleAlerts) ? sampleAlerts : [];
  return list.filter(a => filter == 'All' || a.severity == filter);
};

const queue = () => {
  if (Array.isArray(sampleAlerts) && sampleAlerts.length) {
    const rows = liveAlertsFiltered();
    return rows.length
      ? T('Flow|Prediction|True Label|Confidence|Severity|Status', rows.map(a => {
        const isBenign = a.status === 'BENIGN';
        const v = verdict[String(a.row_idx)] || (isBenign ? 'No action' : 'Open');
        const sevLabel = a.severity === 'None' ? 'Normal' : a.severity;
        return `<a href="#flow" data-flow-idx="${a.row_idx}">#${esc(a.row_idx)}</a>|${esc(a.predicted_class)}|${esc(a.true_label)}|${esc(a.confidence)}%|<b class="${isBenign ? '' : 'red'}">${esc(sevLabel)}</b>|${esc(v)}`;
      }))
      : '<p class="mut">No alerts match the selected severity filter.</p>';
  }
  return seen().length
    ? T('Time|Source|Flow|Prediction|Confidence|Severity|Status', seen().map(a => `<span class="mono">${clock(a[0])}</span>|<span class="mono">${a[2]}</span>|<a href="#flow" data-flow="${a[1]}">${a[1]}</a>|${a[3]}|${a[4]}%|<b class="${a[5] == 'None' ? '' : 'red'}">${a[5] == 'None' ? 'Normal' : a[5]}</b>|${verdict[a[1]] || (a[3] == 'Benign' ? 'No action' : 'Open')}`))
    : '<p class="mut">No alerts yet. Play the replay or jump to the attack.</p>';
};

const why = () => [
  ['Packet rate 40× normal', '48,200 vs 1,200 packets/s', 96],
  ['Too many SYN flags', '18 vs 1', 70],
  ['Unusually small packets', '46 vs 420 bytes', 50]
].map(w => `<b>${w[0]}</b><div class="bar"><i style="width:${w[2]}%"></i></div><p class="mut">${w[1]}</p>`).join('');

const renderShapBars = (data) => {
  const isBenign = data.status === 'BENIGN';
  const barColor = isBenign ? 'var(--blue)' : 'var(--red)';
  const reasons = Array.isArray(data.reasons) ? data.reasons : [];
  const maxImpact = Math.max(...reasons.map(r => Math.abs(r.shap_impact)), 0.0001);
  return reasons.map(r => {
    const pct = Math.max(4, Math.round(Math.abs(r.shap_impact) / maxImpact * 100));
    const sign = r.shap_impact > 0 ? '+' : '';
    return `<b>${esc(r.feature)}</b><div class="bar"><i style="width:${pct}%;background:${barColor}"></i></div><p class="mut">Value: ${esc(r.value)} · SHAP impact: ${sign}${esc(r.shap_impact)}</p>`;
  }).join('');
};

const renderLivePredictionHtml = (data) => {
  const isAttack = data.status !== 'BENIGN';
  const bars = renderShapBars(data);
  return `<div class="cols kpi">`
    + `<section><span class="mut">Status</span><h1><span class="${isAttack ? 'red' : ''}" style="${isAttack ? '' : 'color:var(--blue)'}">${esc(data.status)}</span></h1></section>`
    + `<section><span class="mut">Predicted class</span><h1>${esc(data.predicted_class)}</h1></section>`
    + `<section><span class="mut">Confidence</span><h1>${esc(data.confidence)}%</h1></section>`
    + `</div>`
    + `<p class="mut">Row index: <span class="mono">${esc(data.row_idx)}</span> · True label: <b class="${data.true_label === 'BENIGN' ? '' : 'red'}" style="${data.true_label === 'BENIGN' ? 'color:var(--blue)' : ''}">${esc(data.true_label)}</b></p>`
    + (bars ? `<h2 style="margin-top:18px">Top 5 SHAP reasons</h2>${bars}` : '');
};

function live() {
  const el = $('#live');
  if (!el) return;
  const pts = Array.from({ length: t + 1 }, (_, i) => `${i * 10},${220 - Math.max(0, rate(i)) / 250}`).join(' ');
  attack = t >= 56;
  const hasLiveStats = !!datasetStats;
  const kpiItems = hasLiveStats
    ? [
      ['Cleaned rows', fmtNum(datasetStats.cleaned_unique_rows)],
      ['Features / Classes', `${datasetStats.features} / ${datasetStats.attack_classes}`],
      ['Test flows', apiHealth && apiHealth.test_samples ? fmtNum(apiHealth.test_samples) : '504,160']
    ]
    : [
      ['Replay time', clock(t)],
      ['Packets per second', Math.round(rate(t)).toLocaleString()],
      ['Status', attack ? '<span class="red">Under attack</span>' : 'Normal']
    ];

  el.innerHTML = `<div class="cols kpi">${kpiItems.map(x => `<section><span class="mut">${x[0]}</span><h1>${x[1]}</h1></section>`).join('')}</div>`
    + S('Traffic, packets per second (0 to 50,000)', `<svg viewBox="0 0 900 230" preserveAspectRatio="none" role="img" aria-label="Traffic graph"><path d="M0 20H900M0 120H900M0 220H900" stroke="var(--line)"/><polyline points="${pts}" fill="none" stroke="var(${attack ? '--red' : '--blue'})" stroke-width="2.5"/></svg>`)
    + S('Alert queue' + (Array.isArray(sampleAlerts) && sampleAlerts.length ? ' (live test flows)' : ''), queue());

  const on = t >= 56;
  const alertSource = Array.isArray(sampleAlerts) && sampleAlerts.length ? liveAlertsFiltered() : seen();
  const c = ['Critical', 'High', 'None'].map(k => alertSource.filter(a => (a.severity || a[5]) == k).length);
  const tot = alertSource.length || 1, p = c[0] / tot * 100, q = p + c[1] / tot * 100;
  el.insertAdjacentHTML('beforeend', '<div class="cols">'
    + S('Traffic sources', T('Source|State', ['192.168.10.9|Normal', '192.168.10.14|Normal', '172.16.0.1|' + (on ? '<b class="red">Flagged</b>' : 'Normal')]))
    + S('Alerts by severity', `<div class="donut" style="background:${alertSource.length ? `conic-gradient(var(--red) 0 ${p}%,var(--amber) 0 ${q}%,var(--blue) 0)` : 'var(--line)'}"><span>${alertSource.length}</span></div><p>Critical ${c[0]} · High ${c[1]} · Benign ${c[2]}</p>`)
    + S('Evidence', livePrediction ? renderShapBars(livePrediction) : (on ? why() : '<p>Evidence appears when an attack starts or when you analyze a live flow.</p>'))
    + '</div>'
    + S('Activity timeline', T('Time|Event', [[0, 'Replay started'], [56, 'Traffic spike detected'], [60, 'First high severity alert'], [66, 'Severity raised to critical'], [72, 'Flow 4821 explained']].filter(e => e[0] <= t).map(e => `<span class="mono">${clock(e[0])}</span>|${e[1]}`))));

  const g = document.createElement('div');
  g.className = 'dash';
  const [k, chart, qEl, trio, time] = [...el.children], [radar, sev, ev] = [...trio.children];
  [[chart, 'chart'], [ev, 'ev'], [qEl, 'queue'], [radar, 'radar'], [sev, 'sev'], [time, 'time']].forEach(([node, cls]) => {
    node.classList.add('a-' + cls);
    g.appendChild(node);
  });
  trio.remove();
  el.appendChild(g);
  radar.remove();
  sev.remove();
  time.remove();

  const line = chart.querySelector('polyline'), area = line.cloneNode();
  area.setAttribute('points', '0,230 ' + line.getAttribute('points') + ' ' + t * 10 + ',230');
  area.setAttribute('style', 'fill:var(' + (t >= 56 ? '--red' : '--blue') + ');fill-opacity:.12;stroke:none');
  line.before(area);
  chart.querySelector('svg').insertAdjacentHTML('afterend', '<div class="axis"><span>15:56:00</span><span>15:56:45</span><span>15:57:29</span></div>');

  const st = $('.top .state');
  if (st) {
    st.classList.toggle('bad', t >= 56);
    st.textContent = t >= 56 ? 'Attack in replay' : 'Replay normal';
  }

  const done = verdict['4821'] || (livePrediction && verdict[String(livePrediction.row_idx)]);
  const step = t < 56 && !livePrediction ? 1 : done ? 3 : 2;
  const m = [
    ['See an attack', 'Traffic is normal right now. Skip ahead or click any live flow below.', '<button class="pri" data-a="jump">Jump to attack</button>'],
    ['Find out why', 'Open a flagged flow to inspect the live prediction and SHAP explanation.', '<a class="btn pri" href="#flow" data-flow-idx="' + (Array.isArray(sampleAlerts) && sampleAlerts[0] ? sampleAlerts[0].row_idx : 0) + '">Investigate attack</a>'],
    ['Review the result', 'Your decision is saved. Check the summary report.', '<a class="btn pri" href="#reports">Open report</a>']
  ][step - 1];
  el.insertAdjacentHTML('afterbegin', `<div class="next"><i>${step}<small>/3</small></i><div><b>${m[0]}</b><p>${m[1]}</p></div>${m[2]}</div>`);
}

const DEFAULT_MODEL_RESULTS = {
  binary: {
    winner: { model: 'LightGBM', macro_f1: 0.9985, precision: 0.9965, recall: 0.9984, fp: 296, fn: 140, time_seconds: 46.56 },
    baselines: [
      { model: 'Decision Tree', macro_f1: 0.9968, fn: 517 },
      { model: 'Random Forest', macro_f1: 0.9979, fn: 347 },
      { model: 'XGBoost', macro_f1: 0.9982, fn: 212 }
    ]
  },
  multiclass: {
    num_classes: 15,
    winner: {
      model: 'XGBoost',
      macro_f1: 0.8579,
      weighted_f1: 0.9988,
      train_accuracy: 0.9990,
      test_accuracy: 0.9988,
      train_macro_f1: 0.9209,
      train_weighted_f1: 0.9989,
      zero_f1_classes: 0
    },
    baselines: [{ model: 'Default LightGBM', macro_f1: 0.2566, zero_f1_classes: 9 }]
  }
};

const findExampleIdx = (keywords) => {
  if (datasetSummary && datasetSummary.class_examples) {
    for (const [label, idx] of Object.entries(datasetSummary.class_examples)) {
      if (keywords.some(k => label.toLowerCase().includes(k.toLowerCase()))) return idx;
    }
  }
  if (Array.isArray(sampleAlerts)) {
    const match = sampleAlerts.find(a => keywords.some(k => a.predicted_class.toLowerCase().includes(k.toLowerCase()) || a.true_label.toLowerCase().includes(k.toLowerCase())));
    if (match) return match.row_idx;
  }
  return 0;
};

const V = {
  home: () => `<div class="story"><p class="kick">Explainable network defence</p><h1>Attacks caught.<br><em>Reasons shown.</em></h1><p class="mut">CyberGuard monitors network traffic, flags intrusions with classical ML models (LightGBM and XGBoost), and explains why.</p><div><a class="btn pri" href="#signup">Get started</a><a class="btn" href="#dashboard">Open dashboard</a></div></div>`
    + sec('The problem', 'Why signature tools <em>fall short</em>', '<p class="mut">Signature systems miss new attacks and bury analysts in alerts with no reasons.</p>', 'right')
    + sec('How it works', 'How an alert <em>is made</em>', [
      ['Detect', 'LightGBM (binary) and XGBoost (15-class) score every flow.'],
      ['Decide', 'Classical ML flags malicious flows and identifies the attack class.'],
      ['Explain', 'The top five SHAP feature impacts are shown.']
    ].map(x => S(x[0], '<p>' + x[1] + '</p>')).join(''))
    + sec('Evidence', 'What an alert <em>shows</em>', S('Sample: flow 4821', why()), 'right')
    + sec('Attack types', 'Six threats it is <em>built to catch</em>', T('Attack|What gives it away', [
      'DDoS|A sudden flood of packets',
      'Brute force|Repeated login attempts',
      'Port scan|One source probing many ports',
      'Web attack|Malicious web requests',
      'Infiltration|Unusual activity inside the network',
      'Botnet|Regular contact with a controller'
    ]) + '<p></p><div><a class="btn pri" href="#signup">Create account</a></div>', 'feat'),

  signup: () => auth('Create account', F('Full name', 'text') + F('Email', 'email') + F('Password', 'password', 'minlength="12"'), 'verify', 'Have an account? <a href="#login">Sign in</a>'),
  login: () => auth('Sign in', F('Email', 'email') + F('Password', 'password'), 'verify', '<a href="#forgot">Forgot password?</a> · <a href="#signup">Create account</a>'),
  verify: () => auth('Verify your email', F('6-digit code', 'text', 'pattern="[0-9]{6}" inputmode="numeric"'), 'dashboard', 'Enter your 6-digit verification code to continue.'),
  forgot: () => auth('Reset password', F('Email', 'email'), 'login', 'Enter your email to receive reset instructions.'),

  dashboard: () => H('Dashboard', datasetStats ? `Cleaned CICIDS2017 · ${fmtNum(datasetStats.cleaned_unique_rows)} unique flows · ${datasetStats.features} features · ${datasetStats.attack_classes} classes.` : 'Friday afternoon DDoS traffic replay.')
    + `<button class="pri" data-a="play">${play ? 'Pause' : 'Play'}</button><button data-a="speed">Speed ${speed}×</button><button data-a="jump">Jump to attack</button><button data-a="reset">Reset</button><div id="live"></div>`,

  alerts: () => {
    const all = Array.isArray(sampleAlerts) && sampleAlerts.length ? sampleAlerts : A.filter(a => a[0] <= t);
    const getSev = a => a.severity || a[5];
    return H('Alerts', Array.isArray(sampleAlerts) && sampleAlerts.length ? 'Real flows sampled from the CICIDS2017 test split. Click any row to analyze live.' : 'Flows detected in the current replay.')
      + '<div class="chips">' + ['All', 'Critical', 'High', 'None'].map(k => `<button data-f="${k}" class="${filter == k ? 'sel' : ''}" aria-pressed="${filter == k}">${k == 'None' ? 'Normal' : k}<b>${all.filter(a => k == 'All' || getSev(a) == k).length}</b></button>`).join('') + '</div>'
      + S('Queue', queue() + (all.length ? '' : '<button class="pri" data-a="jump">Jump to attack</button>'));
  },

  flow: () => {
    const lp = livePrediction;
    const verdictKey = lp ? String(lp.row_idx) : String(sel || '4821');
    const a = A.find(x => x[1] == sel) || A[2];
    const conf = lp ? lp.confidence : a[4];
    const isBenign = lp ? lp.status === 'BENIGN' : a[3] === 'Benign';
    const titleLabel = lp ? `Flow #${lp.row_idx}` : `Flow ${a[1]}`;
    const subLabel = lp ? `${lp.predicted_class} · True: ${lp.true_label} · ${lp.confidence}% confidence` : `${a[2]} · ${a[3]} · ${a[4]}% confidence`;
    const ringHeading = lp ? (isBenign ? 'Normal traffic (BENIGN)' : lp.predicted_class) : (isBenign ? 'Normal traffic' : 'DDoS attack');
    const ringSub = lp ? `True label: ${lp.true_label} · Live XGBoost prediction` : `Source ${a[2]}, severity ${a[5].toLowerCase()}`;
    const savedStatus = verdict[verdictKey] || 'Open';
    return H(titleLabel, subLabel)
      + `<section class="verdict"><div class="ring" style="--v:${conf};--c:var(${isBenign ? '--blue' : '--red'})"><span>${conf}%</span></div><div><h2>${esc(ringHeading)}</h2><p class="mut">${esc(ringSub)}</p></div></section>`
      + '<div class="cols">'
      + S('Why it was flagged', lp ? renderShapBars(lp) : (!isBenign ? (a[1] == '4821' ? why() : '<p class="mut">Run Live Flow Analysis below to inspect SHAP feature impacts.</p>') : '<p>All features are close to normal.</p>'))
      + S('Triage', `<ol class="check"><li>Check the traffic graph</li><li>Confirm whether the source is trusted</li><li>Block or rate-limit at the firewall</li><li>Record the outcome</li></ol><button class="pri" data-v="Confirmed" data-vkey="${esc(verdictKey)}">Confirm attack</button><button data-v="False alarm" data-vkey="${esc(verdictKey)}">False alarm</button><p class="mut">Status: ${esc(savedStatus)}</p>`)
      + '</div>'
      + S('Live Flow Analysis', `<div class="cols"><label>Test Traffic Sample Index (0 to 504159)<input id="live-idx" type="number" min="0" max="504159" value="${esc(liveIdx)}" inputmode="numeric"></label><div style="display:flex;align-items:flex-end;margin-bottom:14px"><button class="pri" type="button" id="analyze-btn" style="margin:0">Analyze Live Flow</button></div></div><div id="live-result" aria-live="polite">${lp ? renderLivePredictionHtml(lp) : ''}</div>`);
  },

  models: () => {
    const m = modelResults || DEFAULT_MODEL_RESULTS;
    const bw = m.binary.winner;
    const mw = m.multiclass.winner;
    const d = [
      'M80 8v14M80 22L40 40M80 22l40 18M40 40L20 58M40 40l20 18M120 40l-20 18M120 40l20 18',
      'M10 55V35h22v20M44 55V20h22v35M78 55V12h22v43M112 55V28h22v27',
      'M10 12h35l35 22h70M10 56h35l35-22'
    ];
    const binRows = [
      `${esc(bw.model)}|Winner|${bw.macro_f1}|${bw.precision}|${bw.recall}|${bw.fp}|${bw.fn}|${bw.time_seconds}s`,
      ...m.binary.baselines.map(b => `${esc(b.model)}|Baseline|${b.macro_f1}|—|—|—|${b.fn}|—`).reverse()
    ];
    const mcRows = [
      `${esc(mw.model)}|Winner|${mw.macro_f1}|${mw.weighted_f1}|${mw.zero_f1_classes}`,
      ...m.multiclass.baselines.map(b => `${esc(b.model)}|Baseline|${b.macro_f1}|—|${b.zero_f1_classes}`)
    ];
    const tvtRows = [
      `Accuracy|${(mw.train_accuracy ?? 0.9990).toFixed(4)}|${(mw.test_accuracy ?? 0.9988).toFixed(4)}|${((mw.train_accuracy ?? 0.9990) - (mw.test_accuracy ?? 0.9988)).toFixed(4)}`,
      `Macro F1|${(mw.train_macro_f1 ?? 0.9209).toFixed(4)}|${Number(mw.macro_f1).toFixed(4)}|${((mw.train_macro_f1 ?? 0.9209) - Number(mw.macro_f1)).toFixed(4)}`,
      `Weighted F1|${(mw.train_weighted_f1 ?? 0.9989).toFixed(4)}|${Number(mw.weighted_f1).toFixed(4)}|${((mw.train_weighted_f1 ?? 0.9989) - Number(mw.weighted_f1)).toFixed(4)}`
    ];
    return H('Models', `Classical ML results on cleaned CICIDS2017 (2,520,798 unique rows, 69 features, ${m.multiclass.num_classes} classes).` + (modelResults ? ' Loaded live from API.' : ''))
      + '<div class="cols">' + [
        [`Binary Winner: ${bw.model}`, `Macro F1: ${bw.macro_f1} · Precision: ${bw.precision} · Recall: ${bw.recall} · FP: ${bw.fp} · FN: ${bw.fn} · Time: ${bw.time_seconds}s.`],
        [`Multiclass Winner: ${mw.model}`, `${m.multiclass.num_classes} classes · Macro F1: ${mw.macro_f1} · Weighted F1: ${mw.weighted_f1} · ${mw.zero_f1_classes} zero-F1 classes.`],
        ['Classical ML Baselines', 'Evaluated Decision Tree, Random Forest, XGBoost (binary), and default LightGBM (multiclass).']
      ].map((c, i) => S(c[0], svg(d[i], '100%', 70, '0 0 160 70') + `<p class="mut">${c[1]}</p>`)).join('') + '</div>'
      + S('Binary Classification Results', T('Model|Role|Macro F1|Precision|Recall|FP|FN|Time', binRows))
      + S(`Multiclass Classification Results (${m.multiclass.num_classes} classes)`, T('Model|Role|Macro F1|Weighted F1|Zero-F1 classes', mcRows))
      + S('Train vs Test Verification (Multiclass XGBoost)', T('Metric|Train|Test|Gap', tvtRows));
  },

  data: () => {
    const raw = datasetSummary ? fmtNum(datasetSummary.raw_rows) : '2,830,743';
    const clean = datasetSummary ? fmtNum(datasetSummary.cleaned_unique_rows) : '2,520,798';
    const feats = datasetSummary ? datasetSummary.features : 69;
    const classes = datasetSummary ? datasetSummary.attack_classes : 15;
    const distTable = datasetSummary && Array.isArray(datasetSummary.classes)
      ? S('Class Distribution (cleaned dataset)', T('Class|Rows|Share|Inspect', datasetSummary.classes.map(c =>
        `${esc(c.label)}|${fmtNum(c.count)}|${c.percent.toFixed(3)}%|${c.example_row_idx !== null && c.example_row_idx !== undefined ? `<a href="#flow" data-flow-idx="${c.example_row_idx}">Analyze #${c.example_row_idx}</a>` : '—'}`
      )))
      : S('Class Distribution (cleaned dataset)', `<p class="mut">${apiOnline === false ? 'Start the backend API to load live class distribution counts.' : 'Loading live class distribution from /dataset-summary...'}</p>`);
    return H('Dataset', 'CICIDS2017 (cleaned), Canadian Institute for Cybersecurity')
      + S('Contents', `<p>Cleaned CICIDS2017 dataset: ${raw} raw rows → ${clean} unique cleaned rows, ${feats} features, and ${classes} attack classes, including flow duration, packets per second, SYN flag count, forward packet length and destination port.</p>`)
      + S('Known problems', '<p><a href="https://lirias.kuleuven.be/retrieve/713070">Engelen et al. 2021</a> and <a href="https://hal.archives-ouvertes.fr/hal-03775466">Lanvin et al. 2022</a> report errors. Use a corrected version and test on a separate day.</p>')
      + S('Preparation pipeline', '<ol class="pipe">' + [
        ['Load', 'Read the CICIDS2017 flow files', `${raw} raw rows`],
        ['Clean', 'Remove missing, infinite and duplicate rows', `${clean} unique cleaned rows`],
        ['Select', 'Keep the most useful features', `${feats} features`],
        ['Normalize', 'Put values on a common scale', 'Scaled data'],
        ['Split', 'Stratified training and test sets', `${classes} attack classes`]
      ].map((x, i) => `<li><i>Step ${i + 1}</i><b>${x[0]}</b><p>${x[1]}</p><span>Result: ${x[2]}</span></li>`).join('') + '</ol>')
      + distTable;
  },

  reports: () => {
    const useLive = Array.isArray(sampleAlerts) && sampleAlerts.length > 0;
    const attackRows = useLive ? sampleAlerts.filter(a => a.status !== 'BENIGN') : seen().filter(a => a[3] != 'Benign');
    const getKey = a => useLive ? String(a.row_idx) : String(a[1]);
    const confirmed = attackRows.filter(a => verdict[getKey(a)] === 'Confirmed').length;
    const falseAlarms = attackRows.filter(a => verdict[getKey(a)] === 'False alarm').length;
    const reviewed = confirmed + falseAlarms;
    const stillOpen = Math.max(0, attackRows.length - reviewed);
    return H('Report', useLive ? 'Live summary from sampled CICIDS2017 alerts and saved analyst verdicts.' : 'Summary from the current replay.')
      + `<button class="pri" type="button" id="download-csv">Download Report (CSV)</button>`
      + '<div class="cols kpi">' + [
        ['Total attack alerts', attackRows.length],
        ['Reviewed', reviewed],
        ['Still open', stillOpen]
      ].map(x => `<section><span class="mut">${x[0]}</span><h1>${x[1]}</h1></section>`).join('') + '</div>'
      + '<div class="cols kpi">' + [
        ['Confirmed attacks', confirmed],
        ['False alarms', falseAlarms],
        ['Saved verdicts (all)', Object.keys(verdict).length]
      ].map(x => `<section><span class="mut">${x[0]}</span><h1>${x[1]}</h1></section>`).join('') + '</div>'
      + S('Alerts', queue());
  },

  training: () => {
    const cards = [
      ['DDoS', 'Flood of packets to one target', 'M0 50H60L75 8 90 16 105 6 120 12', ['DDoS']],
      ['Brute force', 'Repeated logins to one service', 'M0 50H20V20h8v30h12V20h8v30h12V20h8v30h12V20h8v30h32', ['Patator', 'Brute']],
      ['Port scan', 'One source probes many ports', 'M0 52L15 46h10l5-8h12l5-8h12l5-8h12l5-8h12l5-8h27', ['PortScan', 'Port']],
      ['Web attack', 'Malicious requests to a web app', 'M0 45h30l8-30 8 30h25l8-22 8 22h33', ['Web Attack', 'SQL', 'XSS']],
      ['Infiltration', 'Quiet, unusual internal activity', 'M0 46h25l10-6 12 4 15-10 14 6 12-12 14 8 18-6', ['Infiltration']],
      ['Botnet', 'Regular contact with a controller', 'M0 45h15l5-20 5 20h20l5-20 5 20h20l5-20 5 20h20l5-20 5 20h5', ['Bot']]
    ];
    return H('Training', 'Learn the shape of each attack, then test yourself or inspect a live flow.')
      + '<div class="lessons">' + cards.map(a => {
        const idx = findExampleIdx(a[3]);
        return `<section>${svg(a[2], '100%', 60, '0 0 120 60')}<h2>${a[0]}</h2><p class="mut">${a[1]}</p><button type="button" data-flow-idx="${idx}" style="margin:6px 0 0">Try this attack live</button></section>`;
      }).join('') + '</div>'
      + S('Quick check', '<p>One source tries hundreds of ports. What is it?</p><button data-q="0">DDoS</button><button data-q="1">Port scan</button><button data-q="0">Brute force</button><p id="ans" aria-live="polite"></p>');
  },

  prefs: () => H('Settings', user ? 'Signed in' : 'Not signed in')
    + S('Backend API connection', `<label>API URL<input id="api-url-input" type="url" value="${esc(API_URL)}" placeholder="${DEFAULT_API_URL}"></label><button class="pri" type="button" id="save-api-url">Test Connection</button><button type="button" id="reset-api-url">Reset to default</button><p class="mut" id="api-test-msg" aria-live="polite">${apiOnline === true ? `Connected to ${esc(API_URL)}` : apiOnline === false ? `Currently offline (${esc(API_URL)})` : 'Click Test Connection to verify /health.'}</p>`)
    + S('Detection', '<div class="cols"><label>Alert threshold<select><option>90% confidence</option><option>80% confidence</option></select></label><label>Active model<select><option>LightGBM (Binary Winner)</option><option>XGBoost (Multiclass Winner)</option><option>Random Forest</option><option>Decision Tree</option></select></label></div><p class="mut">Planned features: live capture, automatic blocking, notifications and zero-day detection.</p>')
    + '<a class="btn" href="#home" data-a="out">Sign out</a>'
};

const inApp = ['dashboard', 'alerts', 'flow', 'models', 'data', 'reports', 'training', 'prefs'];
function scene() { return null; }

function render() {
  const hashRoute = location.hash.slice(1);
  document.body.classList.toggle('in', inApp.includes(hashRoute));

  if (stop) stop();
  stop = null;
  let r = hashRoute || 'home';
  if (!V[r]) r = 'home';

  $('#nav').innerHTML = '<b>Cyber Guard</b>' + (inApp.includes(r) ? inApp : ['home', 'login', 'signup']).map(x => `<a href="#${x}" class="${x == r ? 'on' : ''}">${{ prefs: 'Settings', flow: 'Investigate', data: 'Dataset', reports: 'Report', signup: 'Sign up', login: 'Sign in' }[x] || x[0].toUpperCase() + x.slice(1)}</a>`).join('');
  if (!inApp.includes(r)) {
    attack = false;
    const h = $('[data-hud]');
    if (h) h.textContent = 'Simulate attack';
  }
  app.innerHTML = V[r]();
  live();
  if (r == 'home') {
    attack = false;
    stop = scene($('#three'));
  }
  scrollTo(0, 0);

  if (inApp.includes(hashRoute)) {
    const on = t >= 56;
    app.insertAdjacentHTML('afterbegin', `<div class="top"><span class="state${on ? ' bad' : ''}">${on ? 'Attack in replay' : 'Replay normal'}</span><span style="display:flex;align-items:center;gap:18px">${apiBadgeHtml()}<span class="who"><i>SA</i>Security analyst</span></span></div>`);
  }
  if (hashRoute == 'flow') {
    const k = livePrediction ? String(livePrediction.row_idx) : String(sel || '4821');
    if (verdict[k]) {
      app.insertAdjacentHTML('beforeend', '<div class="next"><div><b>Decision saved</b><p>See it in the summary report.</p></div><a class="btn pri" href="#reports">Open report</a></div>');
    }
    if (pendingFlowIdx !== null) {
      const idxToRun = pendingFlowIdx;
      pendingFlowIdx = null;
      liveIdx = idxToRun;
      const idxInput = $('#live-idx');
      if (idxInput) idxInput.value = String(idxToRun);
      analyzeLive(idxToRun);
    }
  }

  if (r === 'dashboard' || r === 'alerts' || r === 'reports') ensureDashboardData();
  if (r === 'models') ensureModelsData();
  if (r === 'data' || r === 'training') ensureDatasetSummary();
}

const analyzeLive = async (overrideIdx) => {
  const input = $('#live-idx'), out = $('#live-result');
  const raw = overrideIdx !== undefined ? String(overrideIdx) : (input ? input.value.trim() : String(liveIdx));
  const idx = Number(raw);
  if (raw === '' || !Number.isInteger(idx) || idx < 0 || idx > 504159) {
    if (out) out.innerHTML = '<p class="red">Please enter a valid integer between 0 and 504159.</p>';
    return;
  }
  liveIdx = idx;
  if (input) input.value = String(idx);
  if (out) out.innerHTML = `<p class="mut">Analyzing test flow #${idx}...</p>`;
  const r = await fetchJson(`/predict/${idx}`);
  if (!r.ok) {
    if (r.status === 0) {
      apiOnline = false;
      updateApiBadge();
    }
    if (out) out.innerHTML = `<p class="red">${esc(r.error || 'Prediction request failed.')}</p>`;
    return;
  }
  apiOnline = true;
  updateApiBadge();
  livePrediction = r.data;
  if ((location.hash.slice(1) || 'home') === 'flow') {
    render();
  }
};

const downloadReportCsv = () => {
  const useLive = Array.isArray(sampleAlerts) && sampleAlerts.length > 0;
  const header = ['Flow', 'Status', 'Predicted Class', 'True Label', 'Confidence', 'Severity', 'Verdict'];
  const rows = useLive
    ? sampleAlerts.map(a => [a.row_idx, a.status, a.predicted_class, a.true_label, `${a.confidence}%`, a.severity, verdict[String(a.row_idx)] || (a.status === 'BENIGN' ? 'No action' : 'Open')])
    : seen().map(a => [a[1], a[3] === 'Benign' ? 'BENIGN' : 'ATTACK', a[3], a[3], `${a[4]}%`, a[5], verdict[String(a[1])] || (a[3] === 'Benign' ? 'No action' : 'Open')]);
  const csv = [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cyberguard-report.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

app.addEventListener('submit', e => {
  e.preventDefault();
  const to = e.target.dataset.to;
  if (to == 'dashboard') user = true;
  location.hash = to;
});
app.addEventListener('change', e => {
  if (e.target.id == 'sev') {
    filter = e.target.value;
    render();
  }
});
app.addEventListener('click', e => {
  const flowIdxEl = e.target.closest('[data-flow-idx]');
  if (flowIdxEl) {
    e.preventDefault();
    const idx = Number(flowIdxEl.dataset.flowIdx);
    pendingFlowIdx = idx;
    if (location.hash === '#flow') render();
    else location.hash = 'flow';
    return;
  }
  const d = e.target.dataset;
  if (d.flow) { sel = d.flow; livePrediction = null; }
  if (d.v) {
    const key = d.vkey || (livePrediction ? String(livePrediction.row_idx) : String(sel || '4821'));
    saveVerdict(key, d.v);
    render();
  }
  if (d.q) $('#ans').textContent = d.q == '1' ? 'Correct: a port scan probes many ports.' : 'Not quite. Look at how many ports are tried.';
  if (d.a == 'play') { play = !play; if (t >= 89) t = 0; render(); }
  if (d.a == 'speed') { speed = speed == 4 ? 1 : speed * 2; render(); }
  if (d.a == 'jump') { t = 72; $('#live') ? live() : render(); }
  if (d.a == 'out') user = null;
  if (d.a == 'reset') {
    t = 20; play = false; speed = 1; attack = false; verdict = {}; sel = 0; filter = 'All'; livePrediction = null;
    storageSet('cg_verdicts', '{}');
    const h = $('[data-hud]');
    if (h) h.textContent = 'Simulate attack';
    render();
  }
  if (d.a == 'sim') {
    attack = !attack;
    e.target.textContent = attack ? 'Stop simulation' : 'Simulate DDoS attack';
    $('#st').textContent = attack ? 'Simulated DDoS: red packets are flooding the server.' : 'Normal traffic (simulation).';
  }
  if (e.target.id == 'analyze-btn') {
    analyzeLive();
  }
  if (e.target.id == 'download-csv') {
    downloadReportCsv();
  }
  if (e.target.id == 'save-api-url') {
    const inp = $('#api-url-input'), msg = $('#api-test-msg');
    const nextUrl = (inp ? inp.value.trim() : '').replace(/\/+$/, '');
    if (!nextUrl || !/^https?:\/\//i.test(nextUrl)) {
      if (msg) msg.innerHTML = '<span class="red">Enter a valid http:// or https:// URL.</span>';
      return;
    }
    API_URL = nextUrl;
    storageSet('cg_api_url', API_URL);
    datasetStats = datasetSummary = modelResults = sampleAlerts = apiHealth = null;
    if (msg) msg.textContent = `Testing ${API_URL}/health...`;
    checkApiHealth().then(r => {
      const m = $('#api-test-msg');
      if (!m) return;
      m.innerHTML = r.ok
        ? `<span style="color:var(--blue)">API Online</span> — ${esc(r.data.model || 'Ready')} (${fmtNum(r.data.test_samples || 0)} test flows).`
        : `<span class="red">API Offline</span> — ${esc(r.error || 'Could not reach server.')}`;
    });
  }
  if (e.target.id == 'reset-api-url') {
    API_URL = DEFAULT_API_URL;
    storageSet('cg_api_url', API_URL);
    datasetStats = datasetSummary = modelResults = sampleAlerts = apiHealth = null;
    const inp = $('#api-url-input');
    if (inp) inp.value = API_URL;
    checkApiHealth().then(r => {
      const m = $('#api-test-msg');
      if (!m) return;
      m.innerHTML = r.ok
        ? `<span style="color:var(--blue)">Reset & API Online</span> (${esc(API_URL)}).`
        : `Reset to ${esc(API_URL)} — <span class="red">API Offline</span>.`;
    });
  }
});

app.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'live-idx') {
    e.preventDefault();
    analyzeLive();
  }
});

app.addEventListener('click', e => {
  const tr = e.target.closest('tr');
  if (tr && !e.target.closest('a,button')) {
    const a = tr.querySelector('a[data-flow-idx],a[data-flow]');
    if (a) a.click();
  }
});
addEventListener('click', e => {
  const c = e.target.closest('[data-f]');
  if (c) { filter = c.dataset.f; render(); }
});
addEventListener('click', e => {
  const h = e.target.closest('[data-hud]');
  if (h) { attack = !attack; h.textContent = attack ? 'Stop attack' : 'Simulate attack'; }
});
addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) document.querySelectorAll('.story')[b.dataset.go].scrollIntoView({ behavior: 'smooth', block: 'start' });
});

setInterval(() => {
  if (play && $('#live')) {
    t = Math.min(89, t + speed);
    live();
    if (t == 89) { play = false; render(); }
  }
}, 700);

(function () {
  try {
    const box = $('#world'), R = new THREE.WebGLRenderer({ antialias: true }), sc = new THREE.Scene(), C = new THREE.PerspectiveCamera(48, 1, .1, 200);
    box.appendChild(R.domElement);
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    sc.background = new THREE.Color(0x05090f);
    sc.fog = new THREE.Fog(0x05090f, 18, 55);
    sc.add(new THREE.HemisphereLight(0x9fdcff, 0x081018, 1));
    const sun = new THREE.DirectionalLight(0xffffff, .6);
    sun.position.set(5, 10, 4);
    sc.add(sun);
    sc.add(new THREE.GridHelper(80, 40, 0x1d4a55, 0x0f222c));

    const towers = [], pk = [];
    for (let i = 0; i < 34; i++) {
      const a = i * 2.39996, r = 5 + Math.sqrt(i) * 1.9, h = 1 + (i * 7 % 5) * .7;
      const g = new THREE.BoxGeometry(1, h, 1);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1b3146, metalness: .4, roughness: .5, emissive: 0x000000 }));
      m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
      m.userData = { i, h };
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x35e0c2, transparent: true, opacity: .6 }));
      m.add(e);
      sc.add(m);
      towers.push(m);
    }

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.7), new THREE.MeshStandardMaterial({ color: 0x35e0c2, emissive: 0x0c5b50, flatShading: true }));
    core.position.y = 3;
    sc.add(core);
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 1), new THREE.MeshBasicMaterial({ color: 0x35e0c2, wireframe: true, transparent: true, opacity: .14 }));
    dome.position.y = 2;
    sc.add(dome);

    const dg = new THREE.SphereGeometry(.065, 10, 10);
    for (let i = 0; i < 200; i++) {
      const m = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ color: 0x35e0c2 }));
      m.userData.t = i / 200 * 7 % 1;
      pk.push(m);
      sc.add(m);
    }

    const size = () => {
      R.setSize(innerWidth, innerHeight);
      C.aspect = innerWidth / innerHeight;
      C.updateProjectionMatrix();
    };
    size();
    addEventListener('resize', size);

    const ray = new THREE.Raycaster();
    addEventListener('click', e => {
      if (document.body.classList.contains('in') || e.target.closest('a,button,section,form,nav,#hud,input')) return;
      ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, C);
      const h = ray.intersectObjects(towers)[0];
      if (h) {
        const i = h.object.userData.i;
        $('#hi').textContent = 'Host 192.168.10.' + (i + 5) + (attack && i % 5 == 0 ? ': sending flood traffic' : ': traffic normal');
      }
    });

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let time = 0, last = performance.now();
    (function loop(now = last) {
      requestAnimationFrame(loop);
      const d = Math.min(Math.max(now - last, 0) / 1000, .05);
      last = now;
      if (!calm) time += d;
      const k = scrollY / Math.max(1, document.body.scrollHeight - innerHeight);
      const wide = innerWidth > 700, ang = time * .05 + k * 4, rad = (wide ? 23 : 33) - k * 5;
      C.position.set(Math.cos(ang) * rad, 11 - k * 3, Math.sin(ang) * rad);
      C.lookAt(0, 1.5, 0);
      const q = Math.min(1, k * 5);
      C.setViewOffset(innerWidth, innerHeight, wide ? -innerWidth * .25 * (1 - q) : 0, wide ? 0 : innerHeight * .2, innerWidth, innerHeight);

      const col = attack ? 0xff5d6c : 0x35e0c2;
      core.rotation.y = time * (attack ? 3 : .6);
      core.material.color.set(col);
      core.material.emissive.set(attack ? 0x6b0f1c : 0x0c5b50);
      dome.material.color.set(col);
      dome.rotation.y = -time * .1;

      towers.forEach(m => {
        const bad = attack && m.userData.i % 5 == 0;
        m.material.emissive.set(bad ? 0x7a1522 : 0);
        m.children[0].material.color.set(bad ? 0xff5d6c : 0x35e0c2);
      });
      pk.forEach((m, i) => {
        const tw = towers[i % 34], bad = attack && (i % 34) % 5 == 0;
        m.visible = attack ? i < 120 : i < 34 && i % 2 == 0;
        m.userData.t = (m.userData.t + (calm ? 0 : d) * (bad ? .9 : .22)) % 1;
        const u = m.userData.t;
        m.position.copy(tw.position).lerp(core.position, u);
        m.position.y += Math.sin(u * Math.PI) * 3;
        m.material.color.set(bad ? 0xff5d6c : 0x35e0c2);
      });
      $('#hs').textContent = 'Network: ' + (attack ? 'under DDoS attack' : 'normal');
      R.render(sc, C);
    })();
  } catch (e) { }
})();

addEventListener('hashchange', () => render());
const dim = () => document.body.classList.toggle('dim', [$('.feat'), $('.arch')].some(f => {
  const r = f && f.getBoundingClientRect();
  return r && r.top < innerHeight * .65 && r.bottom > innerHeight * .3;
}));
addEventListener('scroll', dim, { passive: true });
addEventListener('hashchange', dim);
render();
checkApiHealth();
