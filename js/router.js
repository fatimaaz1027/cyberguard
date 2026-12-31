/* Client-side hash router, navigation renderer, and scroll backdrop dimmer */
function render() {
  const currentRoute = location.hash.slice(1);
  document.body.classList.toggle('in', inApp.includes(currentRoute));

  if (stop) stop();
  stop = null;

  let r = currentRoute || 'home';
  if (!V[r]) r = 'home';

  $('#nav').innerHTML = '<b>Cyber Guard</b>'
    + (inApp.includes(r) ? inApp : ['home', 'login', 'signup'])
      .map(x => `<a href="#${x}" class="${x == r ? 'on' : ''}">${x == 'prefs' ? 'Settings' : x[0].toUpperCase() + x.slice(1)}</a>`)
      .join('');

  app.innerHTML = V[r]();
  live();

  if (r == 'home') {
    attack = false;
    stop = scene($('#three'));
  }

  scrollTo(0, 0);
}

const dim = () => {
  const f = $('.feat');
  const r = f && f.getBoundingClientRect();
  document.body.classList.toggle('dim', !!r && r.top < innerHeight * .65 && r.bottom > innerHeight * .3);
};
