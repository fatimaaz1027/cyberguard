/* Application event listeners, replay loop, and initial render */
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
  const d = e.target.dataset;

  if (d.flow) sel = d.flow;
  if (d.v) {
    verdict[sel || '4821'] = d.v;
    render();
  }
  if (d.q) {
    $('#ans').textContent = d.q == '1'
      ? 'Correct: a port scan probes many ports.'
      : 'Not quite. Look at how many ports are tried.';
  }
  if (d.a == 'play') {
    play = !play;
    if (t >= 89) t = 0;
    render();
  }
  if (d.a == 'speed') {
    speed = speed == 4 ? 1 : speed * 2;
    render();
  }
  if (d.a == 'jump') {
    t = 72;
    live();
  }
  if (d.a == 'out') user = null;
  if (d.a == 'reset') {
    t = 20;
    play = false;
    speed = 1;
    attack = false;
    verdict = {};
    sel = 0;
    filter = 'All';
    const h = $('[data-hud]');
    h.textContent = 'Show a demo attack';
    render();
  }
  if (d.a == 'sim') {
    attack = !attack;
    e.target.textContent = attack ? 'Stop simulation' : 'Simulate DDoS attack';
    $('#st').textContent = attack
      ? 'Simulated DDoS: red packets are flooding the server.'
      : 'Normal traffic (simulation).';
  }
});

setInterval(() => {
  if (play && $('#live')) {
    t = Math.min(89, t + speed);
    live();
    if (t == 89) {
      play = false;
      render();
    }
  }
}, 700);

addEventListener('click', e => {
  const h = e.target.closest('[data-hud]');
  if (h) {
    attack = !attack;
    h.textContent = attack ? 'Stop attack' : 'Show a demo attack';
  }
});

addEventListener('hashchange', () => render());
addEventListener('scroll', dim, { passive: true });
addEventListener('hashchange', dim);

addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) {
    document.querySelectorAll('.story')[b.dataset.go].scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

render();
