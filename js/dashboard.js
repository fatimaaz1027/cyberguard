/* Live traffic replay dashboard renderer */
function live() {
  const el = $('#live');
  if (!el) return;

  const pts = Array.from({ length: t + 1 }, (_, i) => `${i * 10},${220 - Math.max(0, rate(i)) / 250}`).join(' ');
  attack = t >= 56;

  // Base KPIs, traffic chart, and alert queue
  el.innerHTML = `<div class="cols kpi">${[
    ['Replay time', clock(t)],
    ['Packets per second', Math.round(rate(t)).toLocaleString()],
    ['Status', attack ? '<span class="red">Under attack</span>' : 'Normal']
  ].map(x => `<section><span class="mut">${x[0]}</span><h1>${x[1]}</h1></section>`).join('')}</div>`
    + S('Traffic, packets per second (0 to 50,000)', `<svg viewBox="0 0 900 230" preserveAspectRatio="none" role="img" aria-label="Traffic graph"><path d="M0 20H900M0 120H900M0 220H900" stroke="var(--line)"/><polyline points="${pts}" fill="none" stroke="var(${attack ? '--red' : '--blue'})" stroke-width="2.5"/></svg>`)
    + S('Alert queue', queue());

  // Radar, severity donut, evidence, and activity timeline
  const on = t >= 56;
  const n = seen();
  const c = ['Critical', 'High', 'None'].map(k => n.filter(a => a[5] == k).length);
  const tot = n.length || 1;
  const p = c[0] / tot * 100;
  const q = p + c[1] / tot * 100;

  el.insertAdjacentHTML('beforeend', '<div class="cols">'
    + S('Source radar', `<div class="radar" role="img" aria-label="${on ? 'One hostile source' : 'No hostile source'}"><i></i><b style="top:30%;left:28%"></b><b style="top:68%;left:40%"></b>${on ? '<b style="top:35%;left:72%;background:var(--red);scale:1.6"></b>' : ''}</div><p class="mono">${on ? '172.16.0.1 flagged' : 'All sources normal'}</p>`)
    + S('Alerts by severity', `<div class="donut" style="background:${n.length ? `conic-gradient(var(--red) 0 ${p}%,var(--amber) 0 ${q}%,var(--blue) 0)` : 'var(--line)'}"><span>${n.length}</span></div><p>Critical ${c[0]} · High ${c[1]} · Benign ${c[2]}</p>`)
    + S('Evidence', on ? why() : '<p>Evidence appears when an attack starts.</p>')
    + '</div>'
    + S('Activity timeline', T('Time|Event', [
      [0, 'Replay started'],
      [56, 'Traffic spike detected'],
      [60, 'First high severity alert'],
      [66, 'Severity raised to critical'],
      [72, 'Flow 4821 explained']
    ].filter(e => e[0] <= t).map(e => `<span class="mono">${clock(e[0])}</span>|${e[1]}`))));

  // Arrange sections into the 6-column dashboard grid, add area fill and time axis
  const g = document.createElement('div');
  g.className = 'dash';
  const [k, chart, qEl, trio, time] = [...el.children];
  const [radar, sev, ev] = [...trio.children];

  [
    [chart, 'chart'],
    [ev, 'ev'],
    [qEl, 'queue'],
    [radar, 'radar'],
    [sev, 'sev'],
    [time, 'time']
  ].forEach(([node, cls]) => {
    node.classList.add('a-' + cls);
    g.appendChild(node);
  });

  trio.remove();
  el.appendChild(g);

  const line = chart.querySelector('polyline');
  const area = line.cloneNode();
  area.setAttribute('points', '0,230 ' + line.getAttribute('points') + ' ' + t * 10 + ',230');
  area.setAttribute('style', 'fill:var(' + (t >= 56 ? '--red' : '--blue') + ');fill-opacity:.12;stroke:none');
  line.before(area);

  chart.querySelector('svg').insertAdjacentHTML('afterend', '<div class="axis"><span>15:56:00</span><span>15:56:45</span><span>15:57:29</span></div>');
}
