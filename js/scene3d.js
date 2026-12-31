/* Three.js 3D background network visualization and interactive host inspection */
function scene() {
  return null;
}

(function () {
  try {
    const box = $('#world');
    const R = new THREE.WebGLRenderer({ antialias: true });
    const S = new THREE.Scene();
    const C = new THREE.PerspectiveCamera(48, 1, .1, 200);

    box.appendChild(R.domElement);
    R.setPixelRatio(Math.min(devicePixelRatio, 2));

    S.background = new THREE.Color(0x05090f);
    S.fog = new THREE.Fog(0x05090f, 18, 55);
    S.add(new THREE.HemisphereLight(0x9fdcff, 0x081018, 1));

    const sun = new THREE.DirectionalLight(0xffffff, .6);
    sun.position.set(5, 10, 4);
    S.add(sun);

    S.add(new THREE.GridHelper(80, 40, 0x1d4a55, 0x0f222c));

    const towers = [];
    const pk = [];

    for (let i = 0; i < 34; i++) {
      const a = i * 2.39996;
      const r = 5 + Math.sqrt(i) * 1.9;
      const h = 1 + (i * 7 % 5) * .7;
      const g = new THREE.BoxGeometry(1, h, 1);
      const m = new THREE.Mesh(
        g,
        new THREE.MeshStandardMaterial({
          color: 0x1b3146,
          metalness: .4,
          roughness: .5,
          emissive: 0x000000
        })
      );
      m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
      m.userData = { i, h };

      const e = new THREE.LineSegments(
        new THREE.EdgesGeometry(g),
        new THREE.LineBasicMaterial({ color: 0x35e0c2, transparent: true, opacity: .6 })
      );
      m.add(e);
      S.add(m);
      towers.push(m);
    }

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.7),
      new THREE.MeshStandardMaterial({
        color: 0x35e0c2,
        emissive: 0x0c5b50,
        flatShading: true
      })
    );
    core.position.y = 3;
    S.add(core);

    const dome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(4, 1),
      new THREE.MeshBasicMaterial({
        color: 0x35e0c2,
        wireframe: true,
        transparent: true,
        opacity: .14
      })
    );
    dome.position.y = 2;
    S.add(dome);

    const dg = new THREE.SphereGeometry(.11, 8, 8);
    for (let i = 0; i < 200; i++) {
      const m = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ color: 0x35e0c2 }));
      m.userData.t = i / 200 * 7 % 1;
      pk.push(m);
      S.add(m);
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
    let time = 0;
    let last = performance.now();

    (function loop(now = last) {
      requestAnimationFrame(loop);
      const d = Math.min(Math.max(now - last, 0) / 1000, .05);
      last = now;
      if (!calm) time += d;

      const k = scrollY / Math.max(1, document.body.scrollHeight - innerHeight);
      const wide = innerWidth > 700;
      const ang = time * .05 + k * 4;
      const rad = (wide ? 23 : 33) - k * 5;

      C.position.set(Math.cos(ang) * rad, 11 - k * 3, Math.sin(ang) * rad);
      C.lookAt(0, 1.5, 0);

      const q = Math.min(1, k * 5);
      C.setViewOffset(
        innerWidth,
        innerHeight,
        wide ? -innerWidth * .25 * (1 - q) : 0,
        wide ? 0 : innerHeight * .2,
        innerWidth,
        innerHeight
      );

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
        const tw = towers[i % 34];
        const bad = attack && (i % 34) % 5 == 0;
        m.visible = attack || i < 80;
        m.userData.t = (m.userData.t + (calm ? 0 : d) * (bad ? .9 : .22)) % 1;
        const u = m.userData.t;
        m.position.copy(tw.position).lerp(core.position, u);
        m.position.y += Math.sin(u * Math.PI) * 3;
        m.material.color.set(bad ? 0xff5d6c : 0x35e0c2);
      });

      $('#hs').textContent = 'Network: ' + (attack ? 'under DDoS attack' : 'normal');
      R.render(S, C);
    })();
  } catch (e) {}
})();
