/* Page view templates and supplemental console sections */
const V = {
  home: () => `<div class="story"><p class="kick">Explainable network defence</p><h1>Attacks caught.<br><em>Reasons shown.</em></h1><p class="mut">Cyber Guard watches network traffic, flags intrusions with two AI models and tells you why.</p><div><a class="btn pri" href="#signup">Get started</a><a class="btn" href="#dashboard">Open live demo</a></div><p class="guide">New here? Jump to a section, or scroll down.</p><div class="jump"><button data-go="1">The problem</button><button data-go="2">How it works</button><button data-go="3">Evidence</button><button data-go="5">Features</button></div></div>`
    + sec('01 The problem', "Old tools don't <em>explain.</em>", '<p class="mut">Signature systems miss new attacks and bury analysts in alerts with no reasons.</p>', 'right')
    + sec('02 How it works', 'Detect. Decide. <em>Explain.</em>', [
      ['Detect', 'XGBoost and a neural network score every flow.'],
      ['Decide', 'Weighted soft voting gives one verdict.'],
      ['Explain', 'The top three unusual features are shown.']
    ].map((x, i) => S('0' + (i + 1) + ' ' + x[0], '<p>' + x[1] + '</p>')).join(''))
    + sec('03 Evidence', 'Every alert has <em>proof.</em>', S('Sample: flow 4821', why()), 'right')
    + sec('04 Architecture', 'Five steps, <em>one console.</em>', steps())
    + sec('05 Features', 'What it does, and <em>what is next.</em>', T('Feature|Status', [
      'Traffic replay|In prototype',
      'Explained alerts|In prototype',
      'Attack training|In prototype',
      'Live packet capture|Planned',
      'Automatic IP blocking|Planned'
    ]) + '<p></p><div><a class="btn pri" href="#signup">Create account</a></div>', 'right feat'),

  signup: () => auth('Create account', F('Full name', 'text') + F('Email', 'email') + F('Password', 'password', 'minlength="12"'), 'verify', 'Have an account? <a href="#login">Sign in</a>'),

  login: () => auth('Sign in', F('Email', 'email') + F('Password', 'password'), 'verify', '<a href="#forgot">Forgot password?</a> · <a href="#signup">Create account</a>'),

  verify: () => auth('Verify your email', F('6-digit code', 'text', 'pattern="[0-9]{6}" inputmode="numeric"'), 'dashboard', 'Demo: any six digits work. No email is sent.'),

  forgot: () => auth('Reset password', F('Email', 'email'), 'login', 'Demo: no email is sent.'),

  dashboard: () => H('Dashboard', 'Friday afternoon DDoS replay. Sample data.')
    + `<button class="pri" data-a="play">${play ? 'Pause' : 'Play'}</button><button data-a="speed">Speed ${speed}×</button><button data-a="jump">Jump to attack</button><button data-a="reset">Reset</button><div id="live"></div>`,

  alerts: () => H('Alerts', 'Flows seen so far in the replay.')
    + `<label style="max-width:260px">Severity<select id="sev">${['All', 'Critical', 'High', 'None'].map(x => `<option ${x == filter ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`
    + S('Queue', queue()),

  flow: () => {
    const a = A.find(x => x[1] == sel) || A[2];
    const bad = a[3] != 'Benign';
    return H('Flow ' + a[1], `${a[2]} · ${a[3]} · ${a[4]}% confidence`)
      + '<div class="cols">'
      + S('Why', bad ? why() : '<p>All features are close to the normal baseline.</p>')
      + S('Triage', '<p>1. Check the traffic graph. 2. Is the source trusted? 3. Contain at the firewall. 4. Record the outcome.</p>'
        + (bad ? `<button class="pri" data-v="Confirmed">Confirm attack</button><button data-v="False alarm">False alarm</button><p>Status: ${verdict[a[1]] || 'Open'}</p>` : ''))
      + '</div>';
  },

  models: () => H('Models', 'Scores stay blank until real training and testing.')
    + S('Comparison', T('Model|Accuracy|Precision|Recall|F1|Inference time', [
      'XGBoost|—|—|—|—|—',
      'Neural network|—|—|—|—|—',
      'Hybrid ensemble|—|—|—|—|—'
    ]))
    + S('Design', T('Model|Role', [
      'XGBoost|Fast on tabular data, gives feature importance',
      'Neural network|Hidden layers, dropout, batch normalization',
      'Hybrid|Weighted soft voting'
    ]))
    + S('Confusion matrix', '<p class="mut">Will be generated for DDoS, brute force, port scan, web attack, infiltration, botnet and benign.</p>')
    + S('Targets', '<p>Hybrid F1 above 98% is a target, not a result.</p>'),

  data: () => H('Dataset', 'CICIDS2017, Canadian Institute for Cybersecurity')
    + S('Contents', '<p>Five days of benign and attack traffic with 78+ features per flow, such as flow duration, packets per second, SYN flag count, forward packet length and destination port.</p>')
    + S('Known problems', '<p><a href="https://lirias.kuleuven.be/retrieve/713070">Engelen et al. 2021</a> and <a href="https://hal.archives-ouvertes.fr/hal-03775466">Lanvin et al. 2022</a> report errors. Use a corrected version and test on a separate day.</p>'),

  reports: () => H('Report', 'Built from the replay so far. Sample data.')
    + S('Summary', `<p>${seen().filter(a => a[3] != 'Benign').length} attack alerts. ${Object.keys(verdict).length} reviewed.</p>`)
    + S('Alerts', queue()),

  training: () => H('Training', 'Practise recognizing attacks.')
    + S('Clues', T('Attack|What gives it away', [
      'DDoS|Flood of packets to one target',
      'Brute force|Repeated logins',
      'Port scan|One source probes many ports',
      'Web attack|Malicious web requests',
      'Infiltration|Unusual internal activity',
      'Botnet|Regular contact with a controller'
    ]))
    + S('Quiz', '<p>One source tries hundreds of ports. What is it?</p><button data-q="0">DDoS</button><button data-q="1">Port scan</button><button data-q="0">Brute force</button><p id="ans" aria-live="polite"></p>'),

  prefs: () => H('Settings', user ? 'Signed in (demo)' : 'Not signed in')
    + S('Planned features', T('Feature|Purpose', [
      'Live capture|Monitor real traffic',
      'Auto blocking|Block malicious IPs',
      'Notifications|Email and mobile alerts',
      'Zero-day detection|Anomaly detection'
    ]))
    + '<a class="btn" href="#home" data-a="out">Sign out</a>'
};

// Supplemental sections appended to each in-app console view
const extra = {
  alerts: () => '<div class="cols">'
    + S('Attack families', T('Family|In this replay', [
      'DDoS|' + seen().filter(a => a[3] == 'DDoS').length,
      'Brute force|0',
      'Port scan|0',
      'Web attack|0'
    ]))
    + S('Severity guide', T('Level|Action', [
      'Critical|Contain now',
      'High|Review within minutes',
      'None|No action'
    ]))
    + '</div>',

  flow: () => S('Flow compared with normal', T('Feature|This flow (4821)|Normal', [
    'Packets per second|48,200|1,200',
    'SYN flag count|18|1',
    'Forward packet length|46 bytes|420 bytes',
    'Destination port|80|Varies'
  ])),

  models: () => '<div class="cols">' + ['XGBoost', 'Neural network', 'Hybrid'].map((m, i) => S(m, [
    '<p>Boosted decision trees on selected features. Expected: fastest.</p>',
    '<p>Dense layers with dropout and batch normalization. Expected: most accurate.</p>',
    '<p>Weighted vote of both. Expected: best F1.</p>'
  ][i])).join('') + '</div>',

  data: () => S('Preparation pipeline', '<ol class="pipe">' + [
    ['Load', 'Read the CICIDS2017 flow files', 'Raw flows'],
    ['Clean', 'Remove missing, infinite and duplicate rows', 'Clean flows'],
    ['Select', 'Keep the most useful features', 'Fewer columns'],
    ['Normalize', 'Put values on a common scale', 'Scaled data'],
    ['Split', 'Stratified training and test sets', 'Ready to train']
  ].map((x, i) => `<li><i>Step ${i + 1}</i><b>${x[0]}</b><p>${x[1]}</p><span>Result: ${x[2]}</span></li>`).join('') + '</ol>'),

  reports: () => S('Recommended actions', '<p>Rate-limit the source, check server health, keep the flow records and review the block after the attack ends.</p>'),

  training: () => S('Study path', T('Step|Task', [
    '1|Play the replay and spot the spike',
    '2|Open the flagged flow',
    '3|Name the three clues',
    '4|Take the quiz'
  ])),

  prefs: () => S('Detection preferences', '<div class="cols"><label>Alert threshold<select><option>90% confidence</option><option>80% confidence</option></select></label><label>Active model<select><option>Hybrid ensemble</option><option>XGBoost</option><option>Neural network</option></select></label></div><p class="mut">Demo controls: they do not change the sample data.</p>')
};

Object.keys(extra).forEach(k => {
  const f = V[k];
  V[k] = () => f() + extra[k]();
});
