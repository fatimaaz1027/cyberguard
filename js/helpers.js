/* Reusable HTML template helpers and replay data utilities */
const T = (h, r) => `<div class="scroll"><table><tr>${h.split('|').map(x => `<th>${x}</th>`).join('')}</tr>${r.map(y => `<tr>${y.split('|').map((x, i) => `<td data-l="${h.split('|')[i]}">${x}</td>`).join('')}</tr>`).join('')}</table></div>`;
const S = (h, b) => `<section><h2>${h}</h2>${b}</section>`;
const H = (h, s) => `<h1>${h}</h1><p class="mut">${s}</p>`;
const F = (l, ty, ex = '') => `<label>${l}<input type="${ty}" required ${ex}></label>`;

const clock = s => '15:5' + (6 + Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0');
const rate = i => i < 55 ? 1200 + Math.sin(i * 1.7) * 180 : Math.min(48200, (i - 54) * 9000) + Math.sin(i) * 2000 * (i > 60);
const seen = () => A.filter(a => a[0] <= t && (filter == 'All' || a[5] == filter));

const queue = () => seen().length
  ? T('Time|Source|Flow|Prediction|Confidence|Severity|Status', seen().map(a => `<span class="mono">${clock(a[0])}</span>|<span class="mono">${a[2]}</span>|<a href="#flow" data-flow="${a[1]}">${a[1]}</a>|${a[3]}|${a[4]}%|<b class="${a[5] == 'None' ? '' : 'red'}">${a[5]}</b>|${verdict[a[1]] || (a[3] == 'Benign' ? 'No action' : 'Open')}`))
  : '<p class="mut">No alerts yet. Play the replay or jump to the attack.</p>';

const why = () => [
  ['Packet rate 40× normal', '48,200 vs 1,200 packets/s', 96],
  ['Too many SYN flags', '18 vs 1', 70],
  ['Unusually small packets', '46 vs 420 bytes', 50]
].map(w => `<b>${w[0]}</b><div class="bar"><i style="width:${w[2]}%"></i></div><p class="mut">${w[1]}</p>`).join('');

function auth(h, f, to, foot) {
  return `<form class="form" data-to="${to}">${H(h, 'Cyber Guard console')}${f}<button class="pri">Continue</button><p class="mut">${foot}</p></form>`;
}

const layers = () => '<div class="stack">' + [
  'Dashboard: replay, alerts, evidence',
  'Explanation: top three reasons',
  'Hybrid ensemble: XGBoost + neural network',
  'Pipeline: clean, select, normalize',
  'Data: CICIDS2017 network flows'
].map(x => `<div class="layer"><b>${x}</b></div>`).join('') + '</div>';

const steps = () => '<ol class="steps">' + [
  ['Data', 'CICIDS2017 network flows'],
  ['Prepare', 'Clean, select and normalize'],
  ['Detect', 'XGBoost and neural network vote'],
  ['Explain', 'Top three reasons per alert'],
  ['Act', 'Replay, alerts and evidence in one dashboard']
].map(x => `<li><b>${x[0]}</b><span>${x[1]}</span></li>`).join('') + '</ol>';

const sec = (k, h, b, c = '') => `<div class="story ${c}"><p class="kick">${k}</p><h2>${h}</h2>${b}</div>`;
