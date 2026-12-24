/* くらしの場面の 3D（7〜9章）と、10章で使う家具。
   ステージの scene の名前（stages.js の life(...)）ごとに、置く物と動きを決める。見た目だけを担当し、判定には関係しない
   - c（view3d.js から受けとる）: g＝置く場所、world、anims＝毎フレームの動き、say()＝ふきだし、at()／note()＝ふきだし・音符の場所
   - 座標は 床の絵と同じ（x 0〜600、y 0〜420。y が小さいほど奥）。高さは上が＋ */
(function(global){
  const K = global.VPView.kit, { T, X, Z, std, toy, mesh, group, cyl, roundedBox, canvasTex, glowSprite, makeChappy, clamp, rnd } = K;
  const W = VPSim.W, H = VPSim.H, FONT = '"BIZ UDPGothic","Yu Gothic UI",sans-serif';
  const box = (w, h, d, color, x = 0, y = 0, z = 0, r = 3, o) => mesh(roundedBox(w, h, d, r), toy(color, Object.assign({ clearcoat:0.25 }, o)), x, y, z);
  const flat = (w, h, material, x, y, z) => mesh(new T.PlaneGeometry(w, h), material, x, y, z, false);
  const put = (c, x, y, h = 0) => { const g = group(X(x), h, Z(y)); c.g.add(g); return g; };
  const ease = (v, to, dt, k = 6) => v + (to - v) * Math.min(1, dt * k);
  const wood = () => std('#B07A4A', { roughness:0.7 }), woodDark = () => std('#7A5230', { roughness:0.8 }), metal = () => std('#AEB8C4', { metalness:0.4, roughness:0.4 });

  // ---------- 共通の道具 ----------
  // 明るさ kf()（0＝夜〜1＝昼）で、光・空・背景の色を変える。min は暗いときの見やすさ
  function ambient(c, kf, sky, { over = () => 0, min = 0.3, outside = kf } = {}){   // outside：窓の外の明るさ（へやの明かりとは別にするとき）
    const N1 = new T.Color('#8FA3DC'), D1 = new T.Color('#EAF4FF'), N2 = new T.Color('#9FB4F0'), D2 = new T.Color('#FFF4E2');
    let key = '';
    c.anims.push(() => {
      const k = clamp(kf(), 0, 1), o = over(), e = clamp(outside(), 0, 1);
      c.hemi.intensity = min + (1.4 - min) * k; c.sun.intensity = 0.2 + 2.2 * k * (1 - o * 0.6);
      c.hemi.color.lerpColors(N1, D1, k); c.sun.color.lerpColors(N2, D2, k);
      const now = e.toFixed(2) + o.toFixed(2);
      if(now !== key){ key = now; if(sky) sky.redraw(e, o); c.host.style.background = c.roomBg(e * (1 - o * 0.45)); }
    });
  }
  const day = P => P.light / 100;
  function indoor(c, curtain, kf = () => day(c.world.panel), o){ const sky = c.roomShell(c.g, curtain); ambient(c, kf, sky, o); }
  function outdoor(c, kf = () => day(c.world.panel), o){ ambient(c, kf, null, o); }

  // チャッピー。返す set({ show, mood, wave, jump, walk, x, y, yaw }) を毎フレームよぶ
  function person(c, x, y, { size = 1.2, yaw = 0.2, bubble = true } = {}){
    const cp = makeChappy(), root = put(c, x, y); cp.g.scale.setScalar(size); root.add(cp.g); root.rotation.y = yaw;
    if(bubble) c.at(X(x), cp.headTop * size + 16, Z(y));
    let s = 1;
    const p = { root, size, h:cp.headTop * size, set(t, dt, o){
      s = ease(s, o.show === false ? 0.001 : 1, dt, 10); root.scale.setScalar(Math.max(0.001, s)); root.visible = s > 0.02;
      if(o.x != null) root.position.x = X(o.x); if(o.y != null) root.position.z = Z(o.y); if(o.yaw != null) root.rotation.y = o.yaw;
      if(bubble) c.at(root.position.x, p.h + 16 + root.position.y, root.position.z);
      cp.update(t, dt, { mood:o.mood || 'normal', wave:!!o.wave, jump:!!o.jump, walk:!!o.walk });
    } };
    return p;
  }
  // 光るランプ（球）。set(on, dt)
  function lamp(parent, x, y, z, color, { r = 7, glow = 110, power = 9000 } = {}){
    const m = std(color, { emissive:color, emissiveIntensity:0, roughness:0.3 });
    const gl = glowSprite(color, glow), li = new T.PointLight(color, 0, 0, 2);
    gl.position.set(x, y, z); li.position.set(x, y, z + 8); let k = 0;
    parent.add(mesh(new T.SphereGeometry(r, 20, 14), m, x, y, z, false), gl, li);
    return (on, dt) => { k = ease(k, on ? 1 : 0, dt, 14); m.emissiveIntensity = 2.6 * k; gl.material.opacity = 0.85 * k; li.intensity = power * k; };
  }
  // 文字の出る画面。set(文字, 色)
  function screen(parent, title, w, h, x, y, z, ry = 0, bg = '#0D1B14'){
    let last = null;
    const tex = canvasTex(256, Math.round(256 * h / w), (g, text, color) => {
      const ch = Math.round(256 * h / w); g.fillStyle = bg; g.fillRect(0, 0, 256, ch); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `800 ${Math.round(ch * 0.17)}px ${FONT}`; g.fillText(title, 128, ch * 0.18);
      let s = ch * 0.44; g.font = `800 ${s}px ${FONT}`; const tw = g.measureText(text).width; if(tw > 236){ s *= 236 / tw; g.font = `800 ${s}px ${FONT}`; }
      g.fillStyle = color; g.fillText(text, 128, ch * 0.62);
    });
    const s = group(x, y, z); s.rotation.y = ry;
    s.add(mesh(roundedBox(w + 8, h + 8, 5, 3), std('#1A1F27', { roughness:0.4 }), 0, 0, 0), flat(w, h, new T.MeshBasicMaterial({ map:tex, toneMapped:false }), 0, 0, 2.8)); parent.add(s);
    return (text, color = '#5AE07A') => { const k = text + color; if(k !== last){ last = k; tex.redraw(String(text), color); } };
  }
  // 立て札の表示パネル（「📟 表示する」の値）
  function board(c, x = 560, y = 350){
    const s = put(c, x, y); s.rotation.y = 0.2; s.add(mesh(cyl(2.5, 3, 40, 10), metal(), 0, 20, 0));
    const set = screen(s, '表示パネル', 58, 36, 0, 56, 0); c.anims.push(() => set(c.world.out.display === '' ? '--' : c.world.out.display));
  }
  // 壁や看板の文字
  function sign(parent, text, w, h, x, y, z, { bg = '#FFFFFF', color = '#1E2A38', ry = 0 } = {}){
    const tex = canvasTex(512, Math.round(512 * h / w), g => { const ch = Math.round(512 * h / w); g.fillStyle = bg; g.fillRect(0, 0, 512, ch); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      let s = ch * 0.6; g.font = `800 ${s}px ${FONT}`; const tw = g.measureText(text).width; if(tw > 470){ s *= 470 / tw; g.font = `800 ${s}px ${FONT}`; } g.fillText(text, 256, ch * 0.54); });
    tex.redraw(); const p = flat(w, h, new T.MeshBasicMaterial({ map:tex }), x, y, z); p.rotation.y = ry; parent.add(p); return p;
  }
  // 点が流れる（水・雨・風・けむり・しぶき）。pos(i, 進み0〜1) が場所を返す
  function flow(parent, n, geo, color, pos, { speed = 1, opacity = 0.7, add = false } = {}){
    const m = new T.MeshBasicMaterial({ color, transparent:true, opacity:0, depthWrite:false, toneMapped:false, blending:add ? T.AdditiveBlending : T.NormalBlending });
    const im = new T.InstancedMesh(geo, m, n); im.frustumCulled = false; parent.add(im);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), s = new T.Vector3(); let k = 0, ph = 0;
    return (on, dt) => {
      k = ease(k, typeof on === 'number' ? on : on ? 1 : 0, dt, 7); ph += dt * speed; m.opacity = opacity * k; im.visible = k > 0.02; if(!im.visible) return;
      for(let i = 0; i < n; i++){ const r = pos(i, (ph + rnd(i, 3)) % 1); v.set(r[0], r[1], r[2]); s.setScalar(r[3] == null ? 1 : Math.max(0.001, r[3])); im.setMatrixAt(i, m4.compose(v, q, s)); }
      im.instanceMatrix.needsUpdate = true;
    };
  }
  const glad = () => { let was = false, k = 0; return (bad, dt) => { if(was && !bad) k = 2; was = bad; k -= dt; return k > 0; }; };   // 困りごとが直ったら少し喜ぶ
  function tree(c, x, y, s = 1){ const o = global.VPView.BUILD.tree({ x:x - 12, y:y - 12, w:24, h:24 }); o.scale.multiplyScalar(1.5 * s); c.g.add(o); }
  // 家の正面（げんかん）：ドア・窓・屋根
  function houseFront(c){
    const g = put(c, 300, 42), wall = '#F7E6CC';
    g.add(box(520, 170, 60, wall, 0, 85, 0, 4), box(560, 14, 96, '#D9644A', 0, 176, 8, 4), box(540, 12, 78, '#C4553D', 0, 188, 0, 4));
    g.add(box(84, 128, 6, '#FFFFFF', 0, 64, 31, 3), box(72, 122, 6, '#8B5E3C', 0, 61, 34, 3), mesh(new T.SphereGeometry(3.6, 14, 10), std('#E3C27A', { metalness:0.7, roughness:0.3 }), 26, 60, 40));
    const glass = std('#CFEFFF', { roughness:0.15, emissive:'#FFD27A', emissiveIntensity:0 });
    for(const s of [-1, 1]){ g.add(box(96, 68, 5, '#FFFFFF', s * 165, 96, 30, 3), mesh(new T.BoxGeometry(84, 56, 3), glass, s * 165, 96, 32.5), box(3, 56, 4, '#FFFFFF', s * 165, 96, 33, 1), box(100, 14, 16, '#9A6A44', s * 165, 54, 36, 3));
      for(let i = 0; i < 5; i++) g.add(mesh(new T.IcosahedronGeometry(8, 0), std(['#F2708A', '#FFD23F', '#FFFFFF'][i % 3], { flatShading:true }), s * 165 - 38 + i * 19, 66, 38)); }
    g.add(box(130, 8, 50, '#D8D1C4', 0, 4, 50, 3), box(130, 6, 60, '#D9644A', 0, 142, 50, 3));
    return { g, glass };
  }
  // かべの時計（時刻を大きく出す）
  const clockText = P => `${P.hour}:00`;
  function table(c, x, y, w, d, h = 44){ const t = put(c, x, y); t.add(mesh(roundedBox(w, 7, d, 3), wood(), 0, h, 0)); for(const a of [-1, 1]) for(const b of [-1, 1]) t.add(mesh(cyl(3, 3, h, 8), woodDark(), a * (w / 2 - 8), h / 2, b * (d / 2 - 8))); t.top = h + 3.5; return t; }
  function sofa(c, x, y, color, ry = 0){ const s = put(c, x, y), m = toy(color, { clearcoat:0.1, roughness:0.8 }); s.rotation.y = ry;
    s.add(mesh(roundedBox(180, 26, 74, 8), m, 0, 17, 0), mesh(roundedBox(180, 46, 18, 8), m, 0, 42, -28)); for(const k of [-1, 1]) s.add(mesh(roundedBox(16, 36, 74, 7), m, k * 82, 29, 0), box(80, 12, 54, '#FFFFFF', k * 40, 35, 8, 6, { color:new T.Color(color).lerp(new T.Color('#FFFFFF'), 0.25) })); return s; }
  // 台所のならび（たな・コンロ台）
  function kitchenUnit(c, x0, x1){ const w = x1 - x0, g = put(c, (x0 + x1) / 2, 34); g.add(box(w, 70, 62, '#F6F1E7', 0, 35, 0, 3), box(w + 6, 6, 68, '#8D99A8', 0, 73, 0, 2));
    const n = Math.round(w / 60); for(let i = 0; i < n; i++) g.add(box(w / n - 6, 52, 3, '#7FC1B8', -w / 2 + (i + 0.5) * w / n, 36, 31.5, 2), box(18, 3, 4, '#F4F6FA', -w / 2 + (i + 0.5) * w / n, 54, 34, 1)); g.top = 76; return g; }

  function burglar(c, x, y){   // どろぼうの かげ
    const th = put(c, x, y), dk = std('#2B2F3F', { roughness:0.9 }); th.add(mesh(new T.CapsuleGeometry(24, 54, 10, 24), dk, 0, 52, 0), mesh(new T.SphereGeometry(23, 28, 20), dk, 0, 106, 0), mesh(cyl(30, 30, 4, 28), dk, 0, 120, 0), mesh(cyl(19, 20, 18, 28), dk, 0, 130, 0)); for(const s of [-1, 1]) th.add(mesh(new T.SphereGeometry(4.6, 12, 8), new T.MeshBasicMaterial({ color:'#FFFFFF', toneMapped:false }), s * 9, 108, 20.5, false)); const bag = mesh(new T.SphereGeometry(20, 18, 14), toy('#6CA06C', { clearcoat:0, roughness:0.9 }), -36, 40, 0); th.add(bag); return th;
  }
  // まどに 引くカーテン。返す関数(開ける, dt) → 閉まりぐあい（1＝閉まっている）
  function drapes(c, color){
    const cm = std(color, { roughness:0.85 }), cx = X(390), N = 9, strips = []; let shut = 1;
    for(const s of [-1, 1]) for(let i = 0; i < N; i++){ const m = mesh(roundedBox(14, 146, 6, 3), cm, 0, 123, -H / 2 + 15 + (i % 2) * 3); c.g.add(m); strips.push({ m, s, i }); }
    return (open, dt) => { shut = ease(shut, open ? 0 : 1, dt, 5); strips.forEach(({ m, s, i }) => { const f = i / (N - 1); m.position.x = cx + s * ((98 + f * 26) * (1 - shut) + (6 + f * 100) * shut); }); return shut; };
  }
  function rainOutside(c){ return flow(c.g, 40, new T.BoxGeometry(0.8, 11, 0.8), '#BFE0FF', (i, k) => [X(390) + (rnd(i, 1) - 0.5) * 176, 188 - k * 104, -H / 2 - 16 - rnd(i, 2) * 8], { speed:2, opacity:0.8 }); }

  const SCENES = {
    // ---------- 7章 ----------
    chime(c){
      const { world:{ panel:P, out:O } } = c; outdoor(c); const h = houseFront(c); tree(c, 40, 190); tree(c, 560, 200, 0.9);
      const post = group(66, 78, 33); h.g.add(post); post.add(box(22, 34, 6, '#2F6FB0', 0, 0, 0, 3)); const btn = mesh(cyl(7, 7, 6, 24, 'z'), toy('#E8432F', { emissive:'#FF4D3D', emissiveIntensity:0 }), 0, -4, 4); post.add(btn); sign(post, 'チャイム', 20, 7, 0, 11, 3.6);
      const bell = group(0, 158, 44); h.g.add(bell); const gold = std('#F2C14E', { metalness:0.6, roughness:0.3 });
      bell.add(mesh(new T.CylinderGeometry(5, 13, 18, 24), gold, 0, -9, 0), mesh(new T.SphereGeometry(4, 14, 10), gold, 0, -20, 0)); c.note(X(300), 150, Z(100));
      const cp = person(c, 388, 180, { size:1.15, yaw:-0.5 }), g = glad();
      c.anims.push((t, dt) => {
        const wait = P.button_red && !O.buzzer; btn.position.z = P.button_red ? 1.5 : 4; btn.material.emissiveIntensity = P.button_red ? 1.4 : 0;
        bell.rotation.z = O.buzzer ? Math.sin(t * 40) * 0.35 : 0;
        cp.set(t, dt, { x:P.button_red ? 384 : 420, y:P.button_red ? 130 : 220, walk:false, mood:wait ? 'ouch' : O.buzzer ? 'happy' : 'normal', wave:!P.button_red });
        c.say(wait ? 'あれ？ 鳴らないよ…' : P.button_red ? 'ピンポーン♪' : O.buzzer ? '鳴りっぱなしだよ！' : null, P.button_red && O.buzzer);
      });
      board(c);
    },
    tap(c){
      const { world:{ panel:P, out:O } } = c; indoor(c, '#8CC8E8');
      const u = put(c, 300, 226); u.add(box(260, 62, 84, '#FFFFFF', 0, 31, 0, 6), box(272, 8, 94, '#A8C9D8', 0, 66, 0, 4), box(110, 6, 60, '#EAF4F8', 0, 70, 4, 14), box(92, 3, 44, '#B7D3E0', 0, 73, 4, 12));
      const m = metal(); u.add(mesh(cyl(5, 6, 74, 18), m, -72, 107, 0), mesh(cyl(4.5, 4.5, 78, 16, 'x'), m, -36, 142, 0), mesh(cyl(4.5, 5.5, 16, 16), m, 2, 135, 0), mesh(new T.SphereGeometry(3, 12, 8), std('#FF4D4D', { emissive:'#FF4D4D', emissiveIntensity:1.5 }), 2, 140, 6));
      const water = mesh(cyl(3.6, 4.6, 54, 16), new T.MeshBasicMaterial({ color:'#7CC8F2', transparent:true, opacity:0, depthWrite:false }), 2, 100, 0, false); u.add(water);
      const drops = flow(u, 24, new T.SphereGeometry(1.8, 8, 6), '#BFE6FA', (i, k) => { const a = i * 2.4; return [2 + Math.cos(a) * k * 26, 76 + Math.sin(k * Math.PI) * 14, Math.sin(a) * k * 18 + 2]; }, { speed:1.8 });
      const hands = [-1, 1].map(s => { const h = mesh(new T.CapsuleGeometry(7, 14, 8, 14), toy('#F1F9F7'), 0, 0, 0); h.rotation.x = 1.2; u.add(h); return h; });
      const lab = screen(c.g, '手までの きょり', 74, 42, X(130), 140, -H / 2 + 3);
      const cp = person(c, 300, 142, { size:1.25, yaw:0 }), g = glad(); let d = 60; c.note(X(300), 160, Z(226));
      c.anims.push((t, dt) => {
        d = ease(d, P.distance, dt, 9); const near = P.distance < 10, k = clamp((d - 4) / 56, 0, 1);
        hands.forEach((h, i) => { h.position.set(2 + (i ? 10 : -10) + k * 70, 118 - Math.min(16, d) - k * 14, -4 - k * 26 + Math.sin(t * 8 + i * 3) * (near && O.pump ? 3 : 0)); });
        water.material.opacity = ease(water.material.opacity, O.pump ? 0.8 : 0, dt, 12); drops(O.pump, dt); lab(P.distance + 'cm', near ? '#FFD23F' : '#5AE07A');
        const bad = near && !O.pump, waste = !near && O.pump, ok = near && O.pump;
        cp.set(t, dt, { mood:bad || waste ? 'ouch' : ok ? 'happy' : 'normal' }); c.say(bad ? '水が 出ないよ…' : waste ? '水が もったいない！' : ok ? 'きれいに なったよ！' : null, ok);
      });
      board(c);
    },
    noodle(c){
      const { world } = c, { panel:P, out:O } = world; indoor(c, '#F2A65A'); kitchenUnit(c, 20, 260);
      const tb = table(c, 330, 270, 190, 90), cup = group(-30, tb.top, 0); tb.add(cup);
      cup.add(mesh(new T.CylinderGeometry(24, 18, 40, 32), toy('#FFFFFF'), 0, 20, 0), mesh(new T.CylinderGeometry(23, 20.5, 16, 32), toy('#E8432F'), 0, 22, 0)); cup.children[1].scale.set(1.02, 1, 1.02);
      const lid = group(-24, 41, 0); cup.add(lid); lid.add(mesh(cyl(25, 25, 1.6, 32), toy('#F7C744'), 24, 0, 0)); cup.add(mesh(cyl(22, 22, 2, 32), std('#E9B44C'), 0, 37, 0, false));
      const steam = flow(cup, 12, new T.SphereGeometry(5, 10, 8), '#FFFFFF', (i, k) => [Math.sin(i * 2 + k * 5) * 9, 46 + k * 54, Math.cos(i * 3) * 7, 0.5 + k], { speed:0.6, opacity:0.35 });
      const tm = group(48, tb.top, 8); tb.add(tm); tm.add(box(46, 34, 24, '#4D9DE0', 0, 17, 0, 6)); const lcd = screen(tm, 'タイマー', 34, 17, 0, 22, 11.5), btn = mesh(cyl(6, 6, 5, 20), toy('#E8432F', { emissive:'#FF4D3D', emissiveIntensity:0 }), 0, 36, 0); tm.add(btn);
      const cp = person(c, 330, 190, { size:1.25, yaw:0 }); let was = false, t0 = -9, done = 9; c.note(X(380), 110, Z(270));
      c.anims.push((t, dt) => {
        if(world.simTime < 0.1){ t0 = -9; done = 9; } if(P.button_red && !was) t0 = world.simTime; was = P.button_red; if(O.buzzer) done = 0; done += dt;
        const e = world.simTime - t0, brew = world.active && e < 3, eat = done < 2.5; btn.position.y = P.button_red ? 34 : 36; btn.material.emissiveIntensity = P.button_red ? 1.4 : 0;
        lcd(brew ? (3 - e).toFixed(1) : O.buzzer ? 'できた' : '0.0', O.buzzer ? '#FFD23F' : '#5AE07A'); lid.rotation.z = ease(lid.rotation.z, eat && !brew ? 1.9 : 0, dt, 7); steam(brew || eat, dt); tm.rotation.z = O.buzzer ? Math.sin(t * 50) * 0.06 : 0;
        const early = brew && O.buzzer, late = !brew && e < 4.4 && e > 3.4 && done > 2.5 && world.active;
        cp.set(t, dt, { mood:early || late ? 'ouch' : eat ? 'happy' : 'normal', wave:eat && !early }); c.say(early ? 'まだ かたいよ！' : brew ? 'まだかな〜' : late ? 'のびちゃう〜！' : eat ? 'できた！ いただきます！' : null, !early && !late);
      });
      board(c);
    },
    aircon(c){
      const { world:{ panel:P, out:O } } = c; indoor(c, '#5CC2BA'); sofa(c, 150, 70, '#4D8FD0');
      const a = group(X(170), 168, -H / 2 + 15); c.g.add(a); a.add(box(130, 38, 28, '#FFFFFF', 0, 0, 0, 7), box(112, 5, 6, '#AEB8C4', 0, -14, 13, 2)); const flap = box(112, 3, 14, '#E6ECF2', 0, -18, 15, 1); a.add(flap); const li = lamp(a, 52, -4, 15, '#3DDC84', { r:2.6, glow:22, power:0 });
      const wind = flow(c.g, 46, new T.BoxGeometry(1.6, 1.6, 20), '#8FDCFF', (i, k) => [X(170) + (rnd(i, 1) - 0.5) * 120 + k * 130, 152 - k * 96 - Math.sin(k * 3) * 8, -H / 2 + 30 + k * 210], { speed:0.7, opacity:0.75 });
      const th = c.makeThermo(c.g, Z(170)), cp = person(c, 330, 250, { size:1.3 }), g = glad(); table(c, 470, 130, 90, 60, 34);
      c.anims.push((t, dt) => {
        const hot = P.pir && P.temp >= 28 && !O.fan, waste = O.fan && !P.pir, cold = O.fan && P.pir && P.temp < 28, ok = g(hot, dt) || (O.fan && P.pir && P.temp >= 28);
        th(P.temp, dt); wind(O.fan, dt); li(O.fan, dt); flap.rotation.x = ease(flap.rotation.x, O.fan ? 0.7 : 0, dt); c.at(X(waste ? 150 : 330), waste ? 226 : cp.h + 16, waste ? -H / 2 + 20 : Z(250));
        cp.set(t, dt, { show:P.pir, mood:hot || cold ? 'ouch' : ok ? 'happy' : 'normal' }); if(waste) c.at(X(150), 226, -H / 2 + 20); c.say(waste ? 'だれも いないのに もったいない！' : hot ? 'あつい〜 💦' : cold ? 'さむいよ…' : ok ? 'すずしい〜！' : null, ok && !waste);
      });
      board(c);
    },
    alarm(c){
      const { world } = c, { panel:P, out:O } = world; indoor(c, '#7F8FD8', () => day(P), { min:0.55 });
      const bed = put(c, 180, 190); bed.add(box(130, 26, 230, '#B07A4A', 0, 13, 0, 5), box(122, 20, 222, '#FFFFFF', 0, 34, 0, 8), box(130, 66, 12, '#8B5E3C', 0, 40, -112, 5), box(82, 14, 40, '#EAF1FA', 0, 50, -84, 7));
      const quilt = box(128, 22, 130, '#F2A0B5', 0, 50, 44, 10); bed.add(quilt);
      const st = table(c, 312, 110, 66, 60, 54), ck = group(0, st.top, 4); st.add(ck); ck.add(mesh(cyl(24, 24, 14, 32, 'z'), toy('#E8604C'), 0, 27, 0), mesh(cyl(20, 20, 14.6, 32, 'z'), std('#FFFFFF'), 0, 27, 0.4));
      for(const s of [-1, 1]) ck.add(mesh(new T.SphereGeometry(9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toy('#F7C744'), s * 14, 48, 0), mesh(cyl(2, 2, 8, 8), woodDark(), s * 12, 4, 0));
      const btn = mesh(cyl(6, 6, 6, 18), toy('#2F7DE0', { emissive:'#4DA0FF', emissiveIntensity:0 }), 0, 54, 0); ck.add(btn); const hand = box(2.4, 13, 2, '#1E2A38', 0, 6, 0, 0.6), hg = group(0, 27, 8); hg.add(hand, mesh(new T.SphereGeometry(2.4, 10, 8), std('#1E2A38'))); ck.add(hg);
      const cl = screen(c.g, 'いまの 時刻', 96, 52, X(545), 150, -H / 2 + 3); c.note(X(312), 130, Z(110));
      const sleeper = person(c, 180, 262, { size:1.15, yaw:0, bubble:false }), cp = person(c, 400, 260, { size:1.25, yaw:-0.2 }); let up = false, off = false;
      sleeper.root.rotation.order = 'YXZ'; sleeper.root.rotation.x = -Math.PI / 2; sleeper.root.position.y = 58;
      c.anims.push((t, dt) => {
        if(world.simTime < 0.1){ up = false; off = false; } if(O.buzzer && P.hour >= 7) up = true; if(up && !O.buzzer) off = true;
        const early = O.buzzer && P.hour < 7, late = !up && P.hour >= 8; cl(clockText(P)); hg.rotation.z = -P.hour / 12 * Math.PI * 2; ck.rotation.z = O.buzzer ? Math.sin(t * 50) * 0.12 : 0;
        btn.position.y = P.button_blue ? 51 : 54; btn.material.emissiveIntensity = P.button_blue ? 1.5 : 0; quilt.visible = true;
        sleeper.set(t, dt, { show:!up, mood:early ? 'ouch' : 'blink' }); cp.set(t, dt, { show:up, mood:off ? 'happy' : 'normal', wave:up && off, x:P.button_blue ? 352 : 400, y:P.button_blue ? 170 : 260 });
        if(!up) c.at(X(180), 150, Z(130)); c.say(early ? 'まだ 夜だよ〜！' : late ? 'ねぼう しちゃう…' : !up ? 'zzz…' : off ? 'おはよう！' : 'う〜ん、もう朝？', !early && !late);
      });
      board(c, 540, 340);
    },
    corridor(c){
      const { world:{ panel:P, out:O } } = c; let lit = 0; indoor(c, '#6E7FA8', () => 0.06 + lit * 0.45, { min:0.42, outside:() => 0.05 });
      for(const [x, col] of [[90, '#8B5E3C'], [220, '#8B5E3C'], [545, '#8B5E3C']]){ c.g.add(box(76, 150, 6, '#F4EFE6', X(x), 75, -H / 2 + 2, 2), box(64, 142, 6, col, X(x), 71, -H / 2 + 5, 2), mesh(new T.SphereGeometry(3.4, 12, 8), std('#E3C27A', { metalness:0.7 }), X(x) + 24, 70, -H / 2 + 11)); }
      const L = [150, 300, 450].map(x => { const g = group(X(x), 205, -H / 2 + 60); c.g.add(g); g.add(mesh(cyl(1.4, 1.4, 60, 8, 'z'), metal(), 0, 6, -30), mesh(new T.CylinderGeometry(7, 20, 14, 24, 1, true), std('#F7C744', { side:T.DoubleSide }), 0, 4, 0)); return lamp(g, 0, -4, 0, '#FFD27A', { r:8, glow:150, power:16000 }); });
      const rug = mesh(roundedBox(560, 2, 90, 1), std('#B7495A'), X(300), 1.4, Z(250)); c.g.add(rug); const pirs = lamp(c.g, X(300), 160, -H / 2 + 6, '#FF4D4D', { r:4, glow:26, power:0 });
      const cp = person(c, 60, 250, { size:1.25, yaw:Math.PI / 2 }); let k = 0, after = 9, gone = 0;
      c.anims.push((t, dt) => {
        after = P.pir ? 0 : after + dt; k = P.pir ? Math.min(0.75, k + dt * 0.22) : after < 3 ? Math.min(1, k + dt * 0.12) : 0; lit = ease(lit, O.led ? 1 : 0, dt); L.forEach(f => f(O.led, dt)); pirs(P.pir, dt);
        const here = P.pir || after < 2.6, dark = here && !O.led, waste = !here && O.led && after > 3.6;
        cp.set(t, dt, { show:here, x:80 + k * 440, y:250, walk:here, yaw:Math.PI / 2 - 0.5, mood:dark ? 'ouch' : 'normal' }); if(waste) c.at(X(300), 170, Z(100));
        c.say(waste ? 'だれも いないよ' : dark ? (P.pir ? 'まっくらで こわいよ…' : 'わっ、急に 消えた！') : here ? '明るくて 安心！' : null, here && !dark);
      });
      board(c, 560, 370);
    },
    toilet(c){
      const { world } = c, { panel:P, out:O } = world; let lit = 0; indoor(c, '#9BD1B5', () => 0.45 + lit * 0.45, { outside:() => 0.8 });
      const wc = put(c, 180, 110); wc.add(box(64, 56, 24, '#FFFFFF', 0, 62, -34, 6), mesh(new T.CylinderGeometry(27, 20, 36, 32), toy('#FFFFFF'), 0, 18, 8), mesh(new T.TorusGeometry(24, 5, 12, 36).rotateX(Math.PI / 2), toy('#F4F8FC'), 0, 38, 8)); const lid = group(0, 40, -18); lid.rotation.x = -1.25; lid.add(mesh(cyl(27, 27, 4, 32), toy('#FFFFFF'), 0, 0, 26)); wc.add(lid);
      c.g.add(box(4, 26, 30, '#FFFFFF', -W / 2 + 4, 92, Z(130), 3), mesh(cyl(11, 11, 24, 20, 'z'), std('#FFFFFF'), -W / 2 + 18, 86, Z(130)));
      const v = group(X(180), 198, -H / 2 + 6); c.g.add(v); v.add(box(62, 62, 8, '#F4F6FA', 0, 0, 0, 5)); const bl = group(0, 0, 6); v.add(bl); for(let i = 0; i < 4; i++){ const a = new T.Group(); a.rotation.z = i * Math.PI / 2; const b = box(9, 22, 2, '#6CB6E8', 0, 13, 0, 3); b.rotation.y = 0.5; a.add(b); bl.add(a); } v.add(mesh(new T.TorusGeometry(26, 2, 8, 36), metal(), 0, 0, 8));
      const L = lamp(c.g, X(330), 214, Z(130), '#FFE3A3', { r:12, glow:170, power:24000 }); c.g.add(mesh(cyl(1.2, 1.2, 30, 8), metal(), X(330), 232, Z(130)));
      let smell = 0; const puff = flow(c.g, 16, new T.SphereGeometry(8, 10, 8), '#A6C95A', (i, k) => [X(180) + Math.sin(i * 2.1 + k * 4) * 46 * (1 - k * 0.6), 60 + k * 130, Z(130) + Math.cos(i * 1.7) * 34 * (1 - k) - k * 60, 0.5 + rnd(i, 9) * 0.7], { speed:0.4, opacity:0.5 });
      const cp = person(c, 330, 230, { size:1.25 }); let sp = 0, after = 9;
      c.anims.push((t, dt) => {
        after = P.pir ? 0 : after + dt; if(world.simTime < 0.1) smell = 0; smell = clamp(smell + (P.pir ? 0.35 : 0) * dt - (O.fan ? (P.pir ? 0.15 : 0.32) : 0) * dt, 0, 1); puff(smell, dt);
        sp = ease(sp, O.fan ? 22 : 0, dt, 3); bl.rotation.z += sp * dt; lit = ease(lit, O.led ? 1 : 0, dt); L(O.led, dt); const dark = P.pir && !O.led, waste = !P.pir && O.led && after > 0.8, stink = !P.pir && smell > 0.2 && !O.fan;
        cp.set(t, dt, { show:P.pir, mood:dark ? 'ouch' : 'normal' }); if(!P.pir) c.at(X(waste ? 330 : 180), waste ? 190 : 150, Z(130)); c.say(dark ? 'くらいよ…' : waste ? '明かりが つけっぱなし！' : stink ? 'においが のこってるよ…' : !P.pir && O.fan && after < 5 ? '換気中〜' : null, !dark && !waste && !stink);
      });
      board(c);
    },
    curtain(c){
      const { world } = c, { panel:P, out:O } = world; let lit = 0; indoor(c, '#F29C8E', () => Math.max(day(P) * (0.35 + 0.65 * (1 - shut)), lit * 0.6), { min:0.5, outside:() => day(P) });
      let shut = 1;   // 1＝閉まっている
      const pull = drapes(c, '#F4AFA2');
      const bed = put(c, 140, 150); bed.add(box(120, 24, 210, '#B07A4A', 0, 12, 0, 5), box(112, 18, 202, '#FFFFFF', 0, 31, 0, 8), box(120, 60, 12, '#8B5E3C', 0, 36, -102, 5), box(76, 13, 38, '#EAF1FA', 0, 45, -76, 7), box(118, 20, 120, '#8CB8E8', 0, 45, 40, 10));
      const sleeper = person(c, 140, 214, { size:1.05, yaw:0, bubble:false }), cp = person(c, 390, 200, { size:1.25, yaw:0.1 });
      sleeper.root.rotation.order = 'YXZ'; sleeper.root.rotation.x = -Math.PI / 2; sleeper.root.position.y = 52;
      const L = lamp(c.g, X(250), 206, Z(160), '#FFE3A3', { r:12, glow:150, power:16000 }); c.g.add(mesh(cyl(1.2, 1.2, 34, 8), metal(), X(250), 228, Z(160)));
      const cl = screen(c.g, 'いまの 時刻', 84, 46, X(110), 160, -H / 2 + 3), rain = rainOutside(c);
      table(c, 480, 280, 90, 60, 36);
      c.anims.push((t, dt) => {
        shut = pull(O.door, dt);
        const dark = P.light < 30, up = P.hour >= 7 && P.hour < 21, storm = P.cloud < 0.5, on = up && dark; lit = ease(lit, on ? 1 : 0, dt); L(on, dt); rain(storm, dt); cl(clockText(P));
        const early = O.door && P.hour < 7, late = up && !dark && !O.door, peek = up && dark && O.door, ok = up && O.door !== dark;
        sleeper.set(t, dt, { show:!up, mood:early ? 'ouch' : 'blink' }); cp.set(t, dt, { show:up, mood:late || peek ? 'ouch' : 'happy', wave:up && P.hour === 7 && O.door });
        if(!up) c.at(X(140), 130, Z(110));
        c.say(early ? 'まぶしい！ まだ ねむいよ…' : !up ? 'zzz…' : late ? '外は 明るいのに まっくら…' : peek ? '外から 見えちゃう！' : storm ? 'すごい 雨だね。閉めて 安心！' : dark ? '夜は 閉めて 安心！' : 'いい 天気！', ok);
      });
      board(c);
    },
    bath(c){
      const { world } = c, { panel:P, out:O } = world; indoor(c, '#7CC6D8');
      const u = put(c, 330, 200), wall = '#FFFFFF', TW = 230, TD = 130, TH = 66;   // 浴そう
      u.add(box(TW, 6, TD, '#EAF4F8', 0, 3, 0, 2), box(TW, TH, 12, wall, 0, TH / 2, -TD / 2 + 6, 5), box(TW, TH, 12, wall, 0, TH / 2, TD / 2 - 6, 5), box(12, TH, TD, wall, -TW / 2 + 6, TH / 2, 0, 5), box(12, TH, TD, wall, TW / 2 - 6, TH / 2, 0, 5), box(TW - 40, 4, 3, '#7CC6D8', 0, 46, TD / 2 + 0.5, 1));
      const water = mesh(new T.BoxGeometry(TW - 24, 1, TD - 24), new T.MeshStandardMaterial({ color:'#6FC7EE', transparent:true, opacity:0.78, roughness:0.15 }), 0, 6, 0, false); u.add(water);
      const m = metal(); u.add(mesh(cyl(5, 6, 44, 16), m, -TW / 2 + 6, TH + 22, -20), mesh(cyl(4.5, 4.5, 40, 16, 'x'), m, -TW / 2 + 26, TH + 42, -20), mesh(cyl(4.5, 5.5, 12, 16), m, -TW / 2 + 44, TH + 37, -20));
      const jetM = new T.MeshBasicMaterial({ color:'#8FD6F6', transparent:true, opacity:0, depthWrite:false }), jet = mesh(cyl(4, 5, 1, 16), jetM, -TW / 2 + 44, 60, -20, false); u.add(jet);
      const cold = new T.Color('#8FD6F6'), hotC = new T.Color('#FF8A5C');
      u.add(box(30, 12, 20, '#2F6FB0', 60, 196, 0, 4), mesh(cyl(3.5, 3.5, 3, 16), std('#FFFFFF'), 54, 189, 0), mesh(cyl(3.5, 3.5, 3, 16), std('#FFFFFF'), 66, 189, 0), mesh(cyl(1.6, 1.6, 40, 8), m, 60, 220, 0));   // 天井のセンサー
      const ray = mesh(cyl(1, 1, 1, 8), new T.MeshBasicMaterial({ color:'#FF6B5C', transparent:true, opacity:0.45, depthWrite:false }), 60, 100, 0, false); u.add(ray);
      const steam = flow(u, 18, new T.SphereGeometry(7, 10, 8), '#FFFFFF', (i, k) => [(rnd(i, 1) - 0.5) * 180, 60 + k * 70, (rnd(i, 2) - 0.5) * 90, 0.5 + k], { speed:0.35, opacity:0.3 });
      const spill = flow(c.g, 40, new T.SphereGeometry(4, 8, 6), '#8FD6F6', (i, k) => [X(330) + (rnd(i, 1) - 0.5) * TW, 66 * (1 - k * k), Z(200) + TD / 2 + 4 + k * 20], { speed:1.4, opacity:0.8 });
      const ls = screen(c.g, '水面までの きょり', 84, 46, X(100), 160, -H / 2 + 3), lt = screen(c.g, 'お湯の 温度', 84, 46, X(210), 160, -H / 2 + 3); c.note(X(330), 160, Z(200));
      const cp = person(c, 500, 235, { size:1.15, yaw:-0.3 }), duck = group(50, 0, 24); duck.add(mesh(new T.SphereGeometry(9, 18, 12), toy('#FFD23F'), 0, 5, 0), mesh(new T.SphereGeometry(6, 16, 12), toy('#FFD23F'), 6, 15, 0), mesh(new T.ConeGeometry(2.4, 6, 12).rotateZ(-Math.PI / 2), toy('#F2893A'), 14, 14, 0)); u.add(duck);
      let d = P.distance, inTub = 0;
      c.anims.push((t, dt) => {
        d = ease(d, P.distance, dt, 9); const top = 6 + clamp((60 - d) / 50, 0, 1) * 58; water.scale.y = top - 5; water.position.y = 5 + (top - 5) / 2; duck.position.y = top + Math.sin(t * 2) * 1.2; duck.rotation.y = Math.sin(t * 0.5);
        const full = P.distance < 20, hot = P.temp >= 45, over = P.distance <= 10, bathe = full && O.buzzer && !O.pump;
        jetM.opacity = ease(jetM.opacity, O.pump ? 0.85 : 0, dt, 12); jetM.color.lerpColors(cold, hotC, hot ? 1 : 0); jet.scale.y = TH + 32 - top; jet.position.y = (TH + 32 + top) / 2; ray.scale.y = 188 - top; ray.position.y = (188 + top) / 2;
        steam(O.pump || full, dt); spill(over, dt); ls(P.distance + 'cm', full ? '#FFD23F' : '#5AE07A'); lt(P.temp + '℃', hot ? '#FF6B5C' : '#5AE07A');
        inTub = ease(inTub, bathe ? 1 : 0, dt, 6); cp.root.position.y = inTub * 14 + Math.sin(inTub * Math.PI) * 60;
        const burn = O.pump && hot, late = full && O.pump, quiet = full && !O.buzzer, stop = world.active && !full && !hot && !O.pump, noisy = !full && O.buzzer;
        cp.set(t, dt, { x:500 - inTub * 190, y:235 - inTub * 35, mood:burn || late || quiet || noisy || stop ? 'ouch' : O.pump || bathe ? 'happy' : 'normal', jump:false });
        c.say(over ? 'お湯が あふれちゃう！' : burn ? 'あちち！ あつすぎるよ！' : late ? 'もう いっぱいだよ！' : quiet ? 'まだかな…（たまったのに 気づかない）' : noisy ? 'まだ たまっていないよ！' : bathe ? 'いい湯だな〜♪' : hot ? 'あついから ちょっと 待とう' : O.pump ? 'たまるの 楽しみ！' : stop ? 'お湯が 出ないよ…' : null, !(over || burn || late || quiet || noisy || stop));
      });
      board(c, 560, 350);
    },
    home(c){
      const { world:{ panel:P, out:O } } = c; let lit = 0, shut = 1; indoor(c, '#5CC2BA', () => Math.max(day(P) * (0.35 + 0.65 * (1 - shut)), lit * 0.6), { min:0.5, outside:() => day(P) });
      const pull = drapes(c, '#8FD6CF'), rain = rainOutside(c); sofa(c, 140, 70, '#4D8FD0'); table(c, 480, 300, 90, 60, 36);
      const a = group(X(190), 150, -H / 2 + 15); c.g.add(a); a.add(box(116, 34, 26, '#FFFFFF', 0, 0, 0, 7), box(100, 4, 6, '#AEB8C4', 0, -13, 12, 2)); const li = lamp(a, 46, -4, 14, '#3DDC84', { r:2.6, glow:22, power:0 });
      const wind = flow(c.g, 40, new T.BoxGeometry(1.6, 1.6, 20), '#8FDCFF', (i, k) => [X(190) + (rnd(i, 1) - 0.5) * 100 + k * 120, 132 - k * 80 - Math.sin(k * 3) * 8, -H / 2 + 30 + k * 200], { speed:0.7, opacity:0.75 });
      const L = lamp(c.g, X(330), 206, Z(190), '#FFE3A3', { r:12, glow:150, power:16000 }); c.g.add(mesh(cyl(1.2, 1.2, 34, 8), metal(), X(330), 228, Z(190)));
      const cl = screen(c.g, 'いまの 時刻', 84, 46, X(60), 128, -H / 2 + 3), th = c.makeThermo(c.g, Z(170)), cp = person(c, 330, 240, { size:1.25, yaw:0.1 });
      const ck = group(0, 39.5, 0), stand = put(c, 480, 300); stand.add(ck); ck.add(mesh(cyl(15, 15, 10, 28, 'z'), toy('#E8604C'), 0, 16, 0), mesh(cyl(12, 12, 10.6, 28, 'z'), std('#FFFFFF'), 0, 16, 0.4)); for(const s of [-1, 1]) ck.add(mesh(new T.SphereGeometry(5.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), toy('#F7C744'), s * 9, 29, 0)); c.note(X(480), 100, Z(300));
      c.anims.push((t, dt) => {
        const dark = P.light < 30, hot = P.temp >= 28, me = P.pir, wake = P.hour === 7;
        shut = pull(O.door, dt); lit = ease(lit, O.led ? 1 : 0, dt); L(O.led, dt); wind(O.fan, dt); li(O.fan, dt); rain(P.cloud < 0.5, dt); th(P.temp, dt); cl(clockText(P)); ck.rotation.z = O.buzzer ? Math.sin(t * 50) * 0.14 : 0;
        const bad = !me && (O.led || O.fan) ? 'だれも いないのに もったいない！' : O.buzzer && !wake ? '目覚ましは 7時だけで いいよ！' : wake && !O.buzzer ? 'ねぼう しちゃう！' : !dark && !O.door ? 'カーテンを 開けてほしいな' : dark && O.door ? '外から 見えちゃう！'
          : me && dark && !O.led ? 'まっくらだよ…' : me && hot && !O.fan ? 'あつい〜 💦' : me && !dark && O.led ? '昼なのに 明かりが ついてる…' : me && !hot && O.fan ? 'さむいよ…' : null;
        cp.set(t, dt, { show:me, mood:bad ? 'ouch' : 'happy', wave:me && !bad && wake }); if(!me) c.at(X(330), 130, Z(240));
        c.say(bad || (!me ? '（おでかけ中）' : wake ? 'おはよう！' : hot ? 'すずしくて かいてき！' : dark ? '明るくて 安心！' : 'いい 天気！'), !bad);
      });
      board(c, 560, 380);
    },
    fridge(c){
      const { world } = c, { panel:P, out:O } = world; indoor(c, '#F2A65A', () => 0.78); kitchenUnit(c, 300, 590);
      const f = put(c, 170, 60); const sh = '#D7E6EE'; f.add(box(130, 196, 8, sh, 0, 100, -40, 4), box(8, 196, 84, sh, -61, 100, 0, 3), box(8, 196, 84, sh, 61, 100, 0, 3), box(130, 8, 84, sh, 0, 196, 0, 3), box(130, 10, 84, sh, 0, 7, 0, 3));
      const inM = std('#F6FBFF', { emissive:'#FFF1C9', emissiveIntensity:0 }); f.add(mesh(new T.BoxGeometry(114, 184, 2), inM, 0, 102, -34)); for(const y of [52, 100, 146]) f.add(mesh(new T.BoxGeometry(114, 3, 66), std('#BFD9E6', { transparent:true, opacity:0.8 }), 0, y, -3));
      [['#E8432F', -36, 12, 26, 24], ['#6CC27A', 4, 12, 30, 20], ['#F7C744', 38, 12, 22, 28], ['#FFFFFF', -34, 54, 20, 34], ['#4D9DE0', -4, 54, 22, 26], ['#F79A3E', 34, 54, 30, 18], ['#9B7FD1', -30, 102, 34, 18], ['#F2708A', 18, 102, 44, 14], ['#FFFFFF', 0, 148, 60, 20]].forEach(([col, x, y, w, h]) => f.add(box(w, h, 30, col, x, y + h / 2, -4, 5)));
      const door = group(-65, 100, 42); f.add(door); door.add(box(130, 194, 12, '#7FC1B8', 65, 0, 6, 6), box(5, 60, 8, '#F4F6FA', 118, 10, 15, 2)); const li = new T.PointLight('#FFF1C9', 0, 0, 2); li.position.set(0, 150, 20); f.add(li);
      const mist = flow(f, 18, new T.SphereGeometry(7, 10, 8), '#DDF4FF', (i, k) => [(rnd(i, 1) - 0.5) * 100, 90 - k * 80 + rnd(i, 2) * 60, 40 + k * 70, 0.6 + k * 0.8], { speed:0.5, opacity:0.35 });
      const cp = person(c, 300, 200, { size:1.25, yaw:-0.7 }); let open = 0, long = 0; c.note(X(170), 215, Z(60)); const warn = lamp(f, 46, 206, 30, '#FF4D4D', { r:5, glow:50, power:0 });
      c.anims.push((t, dt) => {
        const o = P.light >= 30; open = ease(open, o ? 1 : 0, dt, 7); long = o ? long + dt : 0; if(world.simTime < 0.1) long = 0; door.rotation.y = -1.9 * open; inM.emissiveIntensity = 0.9 * open; li.intensity = 14000 * open; mist(o, dt); warn(O.buzzer && Math.sin(t * 14) > 0, dt);
        const forgot = o && long > 3.3 && !O.buzzer, noisy = O.buzzer && !(o && long > 2.5), ok = O.buzzer && !noisy;
        cp.set(t, dt, { yaw:o && long < 2.5 ? -2.2 : 0.3, mood:forgot || noisy ? 'ouch' : 'normal' }); c.say(noisy ? 'まだ 閉め忘れじゃ ないよ！' : forgot ? '冷たい空気が にげちゃう…' : ok ? 'あっ、閉めなくちゃ！' : o ? 'なにを 食べようかな〜' : null, !forgot && !noisy);
      });
      board(c);
    },

    // ---------- 8章 ----------
    fire(c){
      const { world:{ panel:P, out:O } } = c; indoor(c, '#F2A65A', () => 0.8); const k0 = kitchenUnit(c, 30, 290);
      const st = group(0, k0.top, 0); k0.add(st); st.add(box(86, 7, 54, '#2A303A', 0, 3, 0, 3), mesh(new T.TorusGeometry(18, 2.6, 8, 28).rotateX(Math.PI / 2), metal(), 0, 8, 0), mesh(new T.CylinderGeometry(27, 21, 13, 32), std('#3A4350', { metalness:0.4, roughness:0.4 }), 0, 17, 0), mesh(cyl(3, 3, 44, 10, 'x'), std('#22272F'), 46, 21, 0));
      const flames = flow(st, 34, new T.ConeGeometry(9, 24, 8), '#FF8A2A', (i, k) => [Math.cos(i * 2.4) * 24 * (1 - k), 26 + k * 74, Math.sin(i * 2.4) * 18 * (1 - k), (1 - k) * 1.5], { speed:1.5, opacity:0.75, add:true }), core = flow(st, 18, new T.ConeGeometry(6, 18, 8), '#FFE27A', (i, k) => [Math.cos(i * 1.9) * 14 * (1 - k), 24 + k * 48, Math.sin(i * 1.9) * 10 * (1 - k), (1 - k) * 1.4], { speed:1.8, opacity:0.9, add:true });
      const smoke = flow(st, 24, new T.SphereGeometry(11, 10, 8), '#6B7280', (i, k) => [Math.sin(i * 1.3 + k * 3) * 26 + k * 30, 50 + k * 110, Math.cos(i) * 14 + k * 26, 0.4 + k * 1.3], { speed:0.45, opacity:0.4 }), steam = flow(st, 12, new T.SphereGeometry(6, 10, 8), '#FFFFFF', (i, k) => [Math.sin(i * 2 + k * 4) * 12, 26 + k * 60, 0, 0.5 + k], { speed:0.6, opacity:0.4 });
      const fl = new T.PointLight('#FF7A2A', 0, 0, 2); fl.position.set(0, 60, 40); st.add(fl); c.g.add(box(62, 20, 62, '#FFFFFF', X(400), 206, Z(70), 9)); c.g.add(mesh(cyl(2, 2, 60, 8, 'z'), metal(), X(400), 212, Z(30))); const L = lamp(c.g, X(400), 194, Z(76), '#FF3B30', { r:10, glow:170, power:26000 });
      const m = screen(c.g, '温度', 80, 48, X(545), 150, -H / 2 + 3), cp = person(c, 330, 250, { size:1.25, yaw:-0.2 }); c.note(X(400), 180, Z(80)); let was = false;
      c.anims.push((t, dt) => {
        const fire = P.temp >= 60, cook = P.temp >= 35 && !fire, alarm = O.buzzer || O.led; flames(fire, dt); core(fire, dt); smoke(fire, dt); steam(cook, dt); fl.intensity = ease(fl.intensity, fire ? 22000 * (0.85 + Math.sin(t * 17) * 0.15) : 0, dt); L(O.led && (O.led && Math.sin(t * 10) > -0.4), dt); m(P.temp + '℃', fire ? '#FF6B5B' : '#5AE07A');
        const bad = fire && !(O.buzzer && O.led), fals = !fire && alarm; cp.set(t, dt, { mood:fire || fals ? 'ouch' : cook ? 'happy' : 'normal', jump:fire && !bad, x:fire ? 400 : 330 }); c.say(bad ? '火が！ だれか 気づいて！' : fire ? '火事だ！ にげよう！' : fals ? '火事じゃ ないよ！' : cook ? 'おいしく できるかな〜' : null, !bad && !fals && !fire);
      });
      board(c);
    },
    heat(c){
      const { world:{ panel:P, out:O } } = c; outdoor(c, () => 0.9); [60, 170, 430, 540].forEach((x, i) => tree(c, x, 30, 1.1 - i % 2 * 0.2));
      const sun = group(X(500), 235, -H / 2 - 20); c.g.add(sun); const sm = new T.MeshBasicMaterial({ color:'#FFD23F', toneMapped:false }), sg = glowSprite('#FFB13F', 260); sun.add(mesh(new T.SphereGeometry(30, 28, 20), sm, 0, 0, 0, false), sg); const rays = group(); sun.add(rays); for(let i = 0; i < 10; i++){ const r = new T.Group(); r.rotation.z = i * Math.PI / 5; r.add(mesh(new T.ConeGeometry(6, 20, 8), sm, 0, 48, 0, false)); rays.add(r); }
      const b = put(c, 180, 120); for(const s of [-1, 1]) b.add(mesh(cyl(3.5, 3.5, 130, 10), metal(), s * 56, 65, 0)); b.add(box(140, 82, 10, '#2F6FB0', 0, 122, 0, 6)); const m = screen(b, '運動場の 温度', 118, 60, 0, 122, 6), L = lamp(b, 0, 178, 0, '#FFB52E', { r:12, glow:150, power:12000 });
      const heat = flow(c.g, 26, new T.SphereGeometry(5, 8, 6), '#FFB37A', (i, k) => [(rnd(i, 1) - 0.5) * 480, 4 + k * 70, (rnd(i, 2) - 0.3) * 260, 1 - k], { speed:0.5, opacity:0.45 }), cp = person(c, 370, 250, { size:1.3 }), drink = box(14, 26, 14, '#4DC3F0', 0, 58, 26, 5); cp.root.add(drink); c.note(X(180), 190, Z(120));
      c.anims.push((t, dt) => {
        const lv = P.temp >= 31 ? 2 : P.temp >= 28 ? 1 : 0, bad = (lv > 0) !== O.led || (lv === 2) !== O.buzzer; m(P.temp + '℃', ['#5AE07A', '#FFD23F', '#FF6B5B'][lv]); L(O.led, dt); heat(lv / 2, dt); sun.scale.setScalar(ease(sun.scale.x, 1 + lv * 0.18, dt, 3)); rays.rotation.z += dt * 0.3; drink.visible = lv > 0 && O.led;
        cp.set(t, dt, { mood:lv && bad ? 'ouch' : lv === 2 ? 'ouch' : lv ? 'happy' : 'normal', jump:!lv }); c.say(!lv ? (O.led || O.buzzer ? 'まだ だいじょうぶだよ' : '運動 たのしい！') : bad ? 'くらくら する…' : lv === 2 ? 'きけん！ 日かげで 休もう' : '水分を とろう！', !bad);
      });
      board(c);
    },
    river(c){
      const { world:{ panel:P, out:O } } = c, rain = () => clamp((90 - P.distance) / 76, 0, 1); outdoor(c, () => 0.85 - rain() * 0.45, { over:rain });
      c.g.add(box(600, 84, 130, '#9CCB7E', 0, 42, Z(65), 4), box(600, 8, 12, '#8D99A8', 0, 88, Z(126), 2)); for(let i = 0; i < 12; i++) c.g.add(box(48, 26, 6, ['#A9B2BE', '#B7BFCA'][i % 2], -275 + i * 50, 20 + (i % 3) * 22, Z(132), 3));
      c.g.add(box(600, 10, 250, '#B8A182', 0, 1, Z(270), 3)); [[90, 40, '#F6C28B', '#D9644A'], [470, 40, '#A7D3F2', '#3E7CB1']].forEach(([x, y, a, b]) => { const h = global.VPView.BUILD.house({ x:x - 42, y:y - 28, w:84, h:56, color:a, roof:b }); h.position.y = 84; c.g.add(h); });
      const wm = new T.MeshPhysicalMaterial({ color:'#3E9BD8', transparent:true, opacity:0.78, roughness:0.08, clearcoat:1 }), water = mesh(new T.BoxGeometry(596, 1, 246), wm, 0, 6, Z(268), false); c.g.add(water);
      const foam = flow(c.g, 40, new T.BoxGeometry(26, 1, 2.4), '#FFFFFF', (i, k) => [-300 + k * 600, water.top || 8, Z(155 + rnd(i, 1) * 225)], { speed:0.35, opacity:0.6 });
      const pole = put(c, 300, 128, 84); pole.add(mesh(cyl(4, 5, 74, 12), metal(), 0, 37, 0), mesh(cyl(3.5, 3.5, 90, 12, 'z'), metal(), 0, 72, 44), box(24, 14, 20, '#2F6FB0', 0, 66, 84, 4)); const L = lamp(pole, 0, 86, 0, '#FFB52E', { r:11, glow:140, power:12000 }), m = screen(pole, '水面まで', 66, 40, 58, 46, 6); c.note(X(300), 180, Z(128));
      const beam = mesh(cyl(1.4, 1.4, 1, 8), new T.MeshBasicMaterial({ color:'#FF6B5B', transparent:true, opacity:0.75, toneMapped:false }), 0, 0, 84, false); pole.add(beam);
      const pump = put(c, 470, 124, 84); pump.add(box(48, 34, 34, '#F5B301', 0, 17, 0, 6), mesh(cyl(6, 6, 80, 14), metal(), 0, -26, 26)); const out = flow(pump, 30, new T.SphereGeometry(4, 8, 6), '#8FD3F7', (i, k) => [30 + k * 74, 26 + Math.sin(k * Math.PI) * 26 - k * 22, -k * 14, 1], { speed:1.4, opacity:0.85 });
      const drops = flow(c.g, 140, new T.BoxGeometry(0.9, 16, 0.9), '#A9CDEB', (i, k) => [(rnd(i, 1) - 0.5) * 600, 300 - k * 290, (rnd(i, 2) - 0.5) * 420], { speed:1.3, opacity:0.7 }), cp = person(c, 180, 84, { size:0.8 }); cp.root.position.y = 84; let lv = 6;
      c.anims.push((t, dt) => {
        lv = ease(lv, 8 + rain() * 66, dt, 2.2); water.scale.y = lv; water.position.y = lv / 2 + 5; water.top = lv + 6 + Math.sin(t * 2) * 1; wm.color.set(rain() > 0.6 ? '#8A7A5A' : '#3E9BD8'); const top = 60 - 0, len = Math.max(2, 84 + top - water.top); beam.scale.y = len; beam.position.y = top - len / 2; foam(true, dt); drops(rain(), dt); m(P.distance + 'cm', P.distance < 20 ? '#FF6B5B' : P.distance < 50 ? '#FFD23F' : '#5AE07A');
        L(O.led, dt); out(O.pump, dt); pump.rotation.z = O.pump ? Math.sin(t * 45) * 0.02 : 0; const s = P.distance < 20 ? 2 : P.distance < 50 ? 1 : 0, bad = (s > 0) !== O.led || (s === 2) !== O.buzzer || (s === 2) !== O.pump;
        cp.set(t, dt, { mood:s === 2 || (s && bad) ? 'ouch' : 'normal', wave:s === 2 && !bad }); c.say(!s ? (bad ? 'まだ だいじょうぶだよ' : null) : bad ? '水が ふえてきたよ…！' : s === 2 ? 'きけん！ 高い所へ！' : '注意しよう！', !bad && s < 2);
      });
      board(c, 545, 392);
    },
    pet(c){
      const { world:{ panel:P, out:O } } = c; indoor(c, '#F2A0B5'); sofa(c, 150, 70, '#E8A04C'); const fan = c.makeFan(c.g, 500, 270, 300, 270), th = c.makeThermo(c.g, Z(170));
      const bed = put(c, 290, 280); bed.add(mesh(new T.TorusGeometry(44, 13, 14, 40).rotateX(Math.PI / 2), toy('#7FC1B8', { roughness:0.9, clearcoat:0 }), 0, 12, 0), mesh(cyl(42, 42, 8, 36), toy('#F4EFE6', { roughness:0.9 }), 0, 5, 0));
      // 子犬
      const dog = group(0, 10, 0), fur = toy('#D9A05B', { roughness:0.85, clearcoat:0 }), cream = toy('#FBEBD0', { roughness:0.85, clearcoat:0 }), blk = std('#22272F', { roughness:0.3 }); bed.add(dog); const body = mesh(new T.SphereGeometry(23, 28, 20), fur, 0, 21, -6); body.scale.set(0.95, 0.9, 1.2); dog.add(body);
      for(const s of [-1, 1]) dog.add(mesh(new T.CapsuleGeometry(6, 14, 8, 12), cream, s * 11, 11, 14)); const head = group(0, 46, 14); dog.add(head); const hd = mesh(new T.SphereGeometry(20, 28, 20), fur); hd.scale.set(1.08, 0.95, 0.95); const mz = mesh(new T.SphereGeometry(10, 20, 14), cream, 0, -6, 15); head.add(hd, mz, mesh(new T.SphereGeometry(3.4, 12, 8), blk, 0, -2, 24.5));
      for(const s of [-1, 1]){ head.add(mesh(new T.SphereGeometry(2.9, 12, 8), blk, s * 8, 4, 17.5)); const e = mesh(new T.SphereGeometry(9, 16, 12), toy('#A8713A', { roughness:0.9, clearcoat:0 }), s * 19, 4, 0); e.scale.set(0.5, 1.35, 0.8); e.rotation.z = s * 0.25; head.add(e); }
      const tongue = box(7, 11, 2, '#F2708A', 0, -17, 21, 3); head.add(tongue); const tail = group(0, 28, -30); tail.add(mesh(new T.CapsuleGeometry(4, 16, 8, 10), fur, 0, 10, 0)); dog.add(tail);
      const cp = person(c, 400, 200, { size:1.25, yaw:-0.4, bubble:false }), g = glad(); c.at(X(290), 108, Z(280));
      c.anims.push((t, dt) => {
        const hot = P.temp >= 28, bad = hot && !P.pir && !O.fan, waste = O.fan && !(hot && !P.pir), ok = hot && !bad && !waste; fan(O.fan, dt); th(P.temp, dt); tongue.visible = bad; body.scale.y = 0.9 + Math.sin(t * (bad ? 14 : 3)) * (bad ? 0.04 : 0.015); head.rotation.z = Math.sin(t * 1.4) * 0.08; head.position.y = 46 - (bad ? 5 : 0); tail.rotation.z = Math.sin(t * (bad ? 2 : 13)) * (bad ? 0.1 : 0.5);
        cp.set(t, dt, { show:P.pir, wave:P.pir, mood:'happy' }); c.say(bad ? 'ハァハァ… あついワン' : waste ? (P.pir ? '人が いるから だいじょうぶ' : 'さむいワン…') : P.pir ? 'おかえりワン！' : ok ? 'すずしいワン！' : null, !bad && !waste);
      });
      board(c, 565, 380);
    },
    security(c){
      const { world:{ panel:P, out:O } } = c; outdoor(c, () => day(P), { min:0.5 }); const h = houseFront(c); tree(c, 40, 190); tree(c, 560, 200, 0.9); const m = screen(h.g, 'いまの 時刻', 78, 42, -66, 118, 34); h.g.add(box(26, 18, 18, '#F4F6FA', 66, 122, 38, 5)); const L = lamp(h.g, 66, 122, 50, '#FF3B30', { r:6, glow:120, power:9000 }); c.note(X(366), 150, Z(100));
      const moon = mesh(new T.SphereGeometry(22, 24, 18), new T.MeshBasicMaterial({ color:'#FFF6D8', toneMapped:false }), X(80), 240, -H / 2 - 40, false); c.g.add(moon);
      const friend = person(c, 390, 220, { size:1.15, yaw:-0.4, bubble:false }), th = burglar(c, 390, 230);
      let k = 0;
      c.anims.push((t, dt) => {
        const night = P.hour >= 22 || P.hour < 5, bad = P.pir && night; m(clockText(P), night ? '#8FB4FF' : '#FFD23F'); h.glass.emissiveIntensity = P.hour >= 18 && P.hour < 22 ? 1.2 : 0; moon.visible = P.light < 40; L(O.buzzer && Math.sin(t * 16) > -0.3, dt);
        k = ease(k, bad ? 1 : 0.001, dt, 9); th.scale.setScalar(k); th.visible = k > 0.02; th.position.x = X(390) + (O.buzzer ? Math.sin(t * 40) * 3 : Math.sin(t * 2) * 6); friend.set(t, dt, { show:P.pir && !night, wave:true, mood:O.buzzer ? 'ouch' : 'happy' }); c.at(X(390), night ? 160 : 145, Z(225));
        c.say(bad ? (O.buzzer ? 'わっ！ にげろ〜！' : 'しめしめ… だれも 気づかない') : P.pir ? (O.buzzer ? 'わっ、びっくりした！' : 'こんにちは！') : null, bad ? O.buzzer : !O.buzzer);
      });
      board(c);
    },

    guard(c){
      const { world } = c, { panel:P, out:O } = world; let red = 0; indoor(c, '#6E7FA8', () => 0.7, { min:0.5, outside:() => 0.35 }); sofa(c, 130, 70, '#7A8FD0');
      const tb = table(c, 330, 150, 80, 70, 46), gem = group(0, tb.top + 22, 0); tb.add(gem, box(50, 8, 40, '#7A3E8C', 0, tb.top + 4, 0, 3)); gem.add(mesh(new T.OctahedronGeometry(16, 0), std('#63D8F2', { emissive:'#2FA6D8', emissiveIntensity:0.5, roughness:0.1, flatShading:true }), 0, 4, 0));
      const pl = group(X(210), 130, -H / 2 + 6); c.g.add(pl); pl.add(box(96, 84, 8, '#F4F6FA', 0, 0, 0, 5)); const lcd = screen(pl, '見はり', 76, 38, 0, 15, 5), btn = mesh(cyl(9, 9, 7, 24, 'z'), toy('#2F7DE0', { emissive:'#4DA0FF', emissiveIntensity:0 }), 0, -24, 6); pl.add(btn);
      const L = lamp(c.g, X(210), 196, -H / 2 + 14, '#FF3B30', { r:9, glow:150, power:16000 }); c.note(X(250), 190, Z(40));
      const me = person(c, 430, 260, { size:1.2, yaw:-0.2, bubble:false }), th = burglar(c, 400, 200); let armed = false, was = false, caught = false, k = 0, press = 9;
      c.anims.push((t, dt) => {
        if(world.simTime < 0.1){ armed = was = caught = false; press = 9; } if(P.button_blue && !was){ armed = !armed; press = 0; if(!armed) caught = false; } was = P.button_blue; press += dt;
        const bad = P.pir && armed, alarm = O.buzzer && O.led; if(bad) caught = true; k = ease(k, bad ? 1 : 0.001, dt, 9); th.scale.setScalar(Math.max(0.001, k)); th.visible = k > 0.02; th.position.x = X(400) + (O.buzzer ? Math.sin(t * 40) * 3 : Math.sin(t * 2) * 6);
        lcd(caught ? '警報！' : armed ? '見はり中' : '切', caught ? '#FF6B5C' : armed ? '#FFD23F' : '#8FA0B5'); btn.position.z = P.button_blue ? 3 : 6; btn.material.emissiveIntensity = P.button_blue ? 1.5 : 0; L(O.led && Math.sin(t * 12) > -0.4, dt);
        gem.rotation.y += dt; const home = press < 1.3 || (P.pir && !armed), wrong = home && !armed && O.buzzer && press > 0.3, miss = caught && !alarm;
        me.set(t, dt, { show:home, x:press < 1.3 ? 250 : 430, y:press < 1.3 ? 130 : 260, yaw:-0.2, mood:wrong ? 'ouch' : 'happy', wave:press < 1.3 }); if(bad) c.at(X(400), 160, Z(200)); else if(home) c.at(X(press < 1.3 ? 250 : 430), me.h + 16, Z(press < 1.3 ? 130 : 260)); else c.at(X(330), 130, Z(150));
        c.say(bad ? (alarm ? 'わっ！ 見つかった〜！' : 'しめしめ… だれも 気づかない') : wrong ? 'ぼくだよ〜！ 鳴らさないで！' : press < 1.3 ? (armed ? 'いってきまーす！' : 'ただいま！') : home ? 'おうちで のんびり〜' : miss ? 'まだ どこかに かくれてるよ！' : caught ? '警報は つづいているよ！' : O.buzzer ? 'だれも いないのに 鳴ってるよ！' : null, bad ? alarm : !wrong && !miss && (caught || home));
      });
      board(c, 560, 360);
    },

    // ---------- 9章 ----------
    safe(c){
      const { world } = c, { panel:P, out:O } = world; indoor(c, '#8D99A8', () => 0.85);
      const s = put(c, 250, 130), st = std('#5B6878', { metalness:0.5, roughness:0.4 }), wall = (w, h, d, x, y, z) => s.add(mesh(roundedBox(w, h, d, 4), st, x, y, z));
      wall(150, 14, 96, 0, 7, 0); wall(150, 14, 96, 0, 143, 0); wall(14, 150, 96, -68, 75, 0); wall(14, 150, 96, 68, 75, 0); wall(150, 150, 10, 0, 75, -43);
      const gold = std('#F2C14E', { metalness:0.65, roughness:0.25, emissive:'#8A5A00', emissiveIntensity:0.3 }); for(let r = 0; r < 3; r++) for(let i = 0; i < 3 - r; i++) s.add(mesh(roundedBox(34, 15, 22, 3), gold, (i - (2 - r) / 2) * 38, 22 + r * 16, -4)); s.add(mesh(new T.SphereGeometry(14, 22, 16), toy('#E2432F'), 0, 76, -4), mesh(cyl(1.4, 1.4, 9, 8), woodDark(), 0, 92, -4));
      const door = group(-72, 75, 48); s.add(door); door.add(mesh(roundedBox(144, 146, 10, 4), std('#7A8899', { metalness:0.5, roughness:0.35 }), 72, 0, 4), mesh(new T.TorusGeometry(22, 3.6, 12, 32), gold, 72, 0, 13), mesh(cyl(6, 6, 12, 20, 'z'), gold, 72, 0, 12)); const spin = group(72, 0, 13); door.add(spin); for(let i = 0; i < 3; i++){ const b = box(44, 4, 4, '#F2C14E', 0, 0, 0, 1.5); b.rotation.z = i * Math.PI / 3; spin.add(b); }
      const pd = put(c, 400, 190); pd.add(box(20, 62, 20, '#5B6574', 0, 31, 0, 4), box(84, 62, 16, '#F4F6FA', 0, 88, 0, 6)); const lcd = screen(pd, 'おした回数', 66, 30, 0, 100, 8.5), red = mesh(cyl(8, 8, 7, 22, 'z'), toy('#E8432F', { emissive:'#FF4D3D', emissiveIntensity:0 }), -18, 72, 10), blue = mesh(cyl(8, 8, 7, 22, 'z'), toy('#2F7DE0', { emissive:'#4DA0FF', emissiveIntensity:0 }), 18, 72, 10); pd.add(red, blue);
      const al = lamp(s, 0, 160, 20, '#FF3B30', { r:7, glow:90, power:7000 }), cp = person(c, 480, 220, { size:1.2, yaw:-0.5 }); c.note(X(250), 180, Z(130)); let n = 0, wr = false, wb = false, res = 0, age = 9;
      c.anims.push((t, dt) => {
        if(world.simTime < 0.1){ n = 0; res = 0; age = 9; wr = wb = false; } if(P.button_red && !wr){ if(age > 1.5){ if(res) n = 0; res = 0; } n++; } wr = P.button_red; if(P.button_blue && !wb){ res = n === 3 ? 1 : -1; age = 0; } wb = P.button_blue; age += dt;
        door.rotation.y = ease(door.rotation.y, O.door ? -1.9 : 0, dt, 5); spin.rotation.z = ease(spin.rotation.z, O.door ? 4 : 0, dt, 5); al(O.buzzer, dt); lcd(O.count + '回', '#5AE07A');
        red.position.z = P.button_red ? 7 : 10; red.material.emissiveIntensity = P.button_red ? 1.5 : 0; blue.position.z = P.button_blue ? 7 : 10; blue.material.emissiveIntensity = P.button_blue ? 1.5 : 0;
        const late = age > 0.25, win = res === 1 && age < 3, miss = res === -1 && age < 1.4; let say = null, good = true;
        if(win && late){ good = O.door; say = O.door ? '開いた〜！ 金の りんごだ！' : '正しい番号なのに 開かないよ…'; }
        else if(miss && late){ good = !O.door; say = O.door ? 'ちがう番号で 開いちゃった！' : n < 3 ? 'あれ、回数が たりない？' : 'あれ、おしすぎた？'; }
        else if(O.door && age > 3.4){ good = false; say = '開けっぱなしは あぶないよ！'; }
        else if(P.button_blue) say = 'どうかな…？'; else if(n && !res) say = 'ポチッ！ ' + n + '回';
        cp.set(t, dt, { mood:!good || (miss && late) ? 'ouch' : win && O.door ? 'happy' : 'normal', jump:win && O.door && age < 1.5 }); c.say(say, good);
      });
      board(c, 560, 370);
    },
    laundry(c){
      const { world:{ panel:P, out:O } } = c, wet = () => P.moisture >= 50 ? 1 : 0; let w = 0; outdoor(c, () => 0.92 - w * 0.42, { over:() => Math.round(w * 20) / 20 });
      c.g.add(box(600, 200, 14, '#F3E8D6', 0, 100, -H / 2 - 7, 2)); for(const s of [-1, 1]) c.g.add(box(110, 160, 6, '#FFFFFF', X(420) + s * 57, 82, -H / 2 + 2, 2), mesh(new T.BoxGeometry(98, 148, 4), std('#BFE3F5', { roughness:0.1 }), X(420) + s * 57, 82, -H / 2 + 4));
      const rail = metal(); c.g.add(mesh(cyl(4, 4, 596, 12, 'x'), rail, 0, 72, Z(400))); for(let i = 0; i <= 14; i++) c.g.add(mesh(cyl(1.8, 1.8, 72, 8), rail, -294 + i * 42, 36, Z(400)));
      for(const s of [-1, 1]) c.g.add(mesh(cyl(4, 5, 170, 12), rail, X(230) + s * 170, 85, Z(170)), mesh(cyl(20, 24, 8, 24), std('#8D99A8'), X(230) + s * 170, 4, Z(170))); c.g.add(mesh(cyl(2.4, 2.4, 356, 10, 'x'), rail, X(230), 166, Z(170)));
      const cl = [['#4D9DE0', -120], ['#FFFFFF', -40], ['#F7C744', 40], ['#F2708A', 120]].map(([col, x], i) => { const g = group(X(230) + x, 164, Z(170)), m = toy(col, { roughness:0.9, clearcoat:0 }); if(i % 2) g.add(mesh(roundedBox(56, 76, 3, 1.5), m, 0, -42, 0)); else { g.add(mesh(roundedBox(44, 60, 6, 3), m, 0, -40, 0)); for(const s of [-1, 1]){ const a = mesh(roundedBox(17, 30, 6, 3), m, s * 27, -24, 0); a.rotation.z = s * 0.5; g.add(a); } } c.g.add(g); return { g, m, base:new T.Color(col) }; });
      const sen = put(c, 470, 300); sen.add(mesh(cyl(3, 3, 60, 10), rail, 0, 30, 0), box(44, 5, 34, '#2F6FB0', 0, 62, 0, 2), box(34, 2, 24, '#C9D6E2', 0, 65, 0, 1)); const m = screen(sen, '水分', 50, 30, 0, 38, 8); c.note(X(470), 80, Z(300));
      const drops = flow(c.g, 170, new T.BoxGeometry(1, 16, 1), '#8DB9DE', (i, k) => [(rnd(i, 1) - 0.5) * 600, 310 - k * 306, (rnd(i, 2) - 0.45) * 400], { speed:1.4, opacity:0.75 }), splash = flow(c.g, 50, new T.SphereGeometry(2.4, 8, 6), '#BFDDF2', (i, k) => [(rnd(i, 5) - 0.5) * 580, Math.sin(k * Math.PI) * 9, (rnd(i, 6) - 0.45) * 390, 1 - k], { speed:2.2, opacity:0.7 }), cp = person(c, 380, 230, { size:1.2, yaw:-0.2 }), dark = new T.Color('#7C8896');
      c.anims.push((t, dt) => {
        const r = wet(); w = ease(w, r, dt, 3); drops(r, dt); splash(r, dt); m(P.moisture, r ? '#7CC8F2' : '#5AE07A'); cl.forEach((q, i) => { q.g.rotation.x = Math.sin(t * 1.8 + i) * (0.08 + w * 0.14); q.m.color.copy(q.base).lerp(dark, w * 0.35); });
        const bad = r && !O.buzzer, fals = !r && O.buzzer; cp.set(t, dt, { mood:bad || fals ? 'ouch' : 'normal', wave:!!r && O.buzzer }); c.say(bad ? 'せんたく物が ぬれちゃう！' : r ? '雨だ！ とりこもう！' : fals ? '雨は ふってないよ' : 'いい天気〜！', !bad && !fals);
      });
      board(c, 575, 360);
    },
    parking(c){
      const { world:{ panel:P, out:O } } = c; outdoor(c); c.g.add(box(600, 96, 26, '#C9D2DC', 0, 48, Z(18), 4)); for(let i = 0; i < 12; i++) c.g.add(box(26, 14, 3, i % 2 ? '#2A303A' : '#F7C744', -275 + i * 50, 16, Z(32), 1)); tree(c, 40, 390, 0.8); tree(c, 570, 170, 0.9);
      const s = put(c, 305, 34); s.add(box(40, 26, 12, '#2F6FB0', 0, 34, 0, 5)); for(const k of [-1, 1]) s.add(mesh(cyl(7, 7, 6, 22, 'z'), metal(), k * 10, 34, 7)); const L = lamp(s, -60, 112, 0, '#FFB52E', { r:12, glow:140, power:12000 }), m = screen(s, 'かべから', 76, 44, 30, 122, 0); c.note(X(305), 150, Z(40));
      const car = global.VPView.BUILD.car({ x:0, y:0, w:44, h:74, color:'#4D8FD0' }); car.scale.setScalar(2.35); car.rotation.y = Math.PI; c.g.add(car); const beam = mesh(new T.BoxGeometry(3, 3, 1), new T.MeshBasicMaterial({ color:'#FF6B5B', transparent:true, opacity:0.7, toneMapped:false }), X(305), 34, 0, false); c.g.add(beam); const cp = person(c, 470, 170, { size:1.1, yaw:-0.7 }); let d = 100;
      c.anims.push((t, dt) => {
        d = ease(d, P.distance, dt, 3); const back = 42 + d * 1.75; car.position.set(X(305), 0, Z(back + 87)); beam.scale.z = Math.max(1, back - 42); beam.position.z = Z((42 + back) / 2); const lv = P.distance < 20 ? 2 : P.distance < 50 ? 1 : 0, bad = (lv > 0) !== O.led || (lv === 2) !== O.buzzer; m(P.distance + 'cm', ['#5AE07A', '#FFD23F', '#FF6B5B'][lv]); L(O.led, dt);
        cp.set(t, dt, { mood:bad ? 'ouch' : 'normal', wave:lv === 0 }); c.say(bad ? (lv === 2 ? 'ぶつかる〜！' : lv ? 'もう 近いよ！' : 'まだ 遠いよ') : ['オーライ！ オーライ！', 'もうすぐだよ', 'ストップ！'][lv], !bad);
      });
      board(c, 80, 330);
    },
    street(c){
      const { world:{ panel:P, out:O } } = c; outdoor(c, () => day(P), { min:0.42 }); [[90, 70, '#F6C28B', '#D9644A'], [250, 66, '#A7D3F2', '#3E7CB1'], [520, 70, '#F3E2C7', '#6CA06C']].forEach(([x, y, a, b]) => { const h = global.VPView.BUILD.house({ x:x - 50, y:y - 32, w:100, h:64, color:a, roof:b }); h.scale.setScalar(1.25); c.g.add(h); }); tree(c, 170, 110, 0.8); tree(c, 430, 110, 0.9);
      const p = put(c, 380, 164), st = std('#38506B', { metalness:0.3, roughness:0.5 }); p.add(mesh(cyl(4, 6, 190, 14), st, 0, 95, 0), mesh(cyl(3.5, 3.5, 70, 12, 'z'), st, 0, 188, 32), mesh(new T.CylinderGeometry(8, 22, 14, 24), st, 0, 184, 66), box(20, 16, 12, '#2F6FB0', 0, 70, 8, 4)); const L = lamp(p, 0, 174, 66, '#FFE09A', { r:11, glow:170, power:42000 }), m = screen(p, '人まで', 56, 34, 36, 100, 4);
      const cone = mesh(new T.CylinderGeometry(14, 96, 168, 36, 1, true), new T.MeshBasicMaterial({ color:'#FFE09A', transparent:true, opacity:0, depthWrite:false, side:T.DoubleSide, toneMapped:false }), 0, 86, 66, false); p.add(cone); const cp = person(c, 100, 240, { size:1.15 }); let x = 60;
      c.anims.push((t, dt) => {
        const want = P.distance > 60 ? (c.world.simTime > 11 ? 560 : 60) : 380 - P.distance * 2.4, far = P.distance > 60, nx = x + clamp(want - x, -170 * dt, 170 * dt), walk = Math.abs(nx - x) > 0.05, dir = Math.sign(nx - x); x = nx; const dark = P.light < 30, near = P.distance < 50, bad = dark && near && !O.led, waste = O.led && !(dark && near);
        m(P.distance + 'cm', near ? '#FFD23F' : '#5AE07A'); L(O.led, dt); cone.material.opacity = ease(cone.material.opacity, O.led ? 0.16 : 0, dt); cp.set(t, dt, { x, y:240, walk, yaw:walk ? dir * 1.2 : 0.2, mood:bad ? 'ouch' : dark && near ? 'happy' : 'normal' }); if(waste) c.at(X(380), 216, Z(200)); c.say(waste ? (dark ? 'だれも いないのに もったいない' : '明るいから いらないよ') : bad ? 'くらくて こわいよ…' : dark && near ? '明るくて 安心！' : null, dark && near && !bad);
      });
      board(c);
    },
    freezer(c){
      const { world } = c, { panel:P, out:O } = world; indoor(c, '#8CC8E8', () => 0.9);
      const f = put(c, 270, 120), b = '#EAF2F8'; f.add(box(360, 200, 10, b, 0, 100, -40, 4), box(10, 200, 88, b, -178, 100, 0, 3), box(10, 200, 88, b, 178, 100, 0, 3), box(364, 34, 92, '#2F6FB0', 0, 202, 0, 5), box(364, 18, 92, '#2F6FB0', 0, 9, 0, 4)); sign(f, 'アイス', 120, 26, -96, 202, 47, { bg:'#2F6FB0', color:'#FFFFFF' }); const m = screen(f, '中の 温度', 78, 30, 96, 202, 46);
      const ice = []; [20, 78, 136].forEach((y, r) => { f.add(mesh(new T.BoxGeometry(346, 4, 74), std('#C9DDEA'), 0, y, -2)); for(let i = 0; i < 9; i++){ const g = group(-150 + i * 37.5, y + 2, 6 - (i % 2) * 12), col = ['#F2A0B5', '#FFF1C9', '#A5DDB8', '#9B7A5A', '#A9C8F0'][(i + r * 2) % 5]; const top = mesh(new T.SphereGeometry(12, 18, 14), toy(col, { roughness:0.6 }), 0, 28, 0); g.add(mesh(new T.CylinderGeometry(12, 8, 22, 20), toy(i % 2 ? '#FFFFFF' : '#F7C744'), 0, 11, 0), top); f.add(g); ice.push(top); } });
      const gl = [-1, 1].map(s => { const d = group(s * 172, 100, 46); d.add(mesh(new T.BoxGeometry(170, 178, 3), new T.MeshPhysicalMaterial({ color:'#CFEFFF', transparent:true, opacity:0.16, roughness:0.05, depthWrite:false }), -s * 86, 0, 0, false), box(5, 60, 8, '#F4F6FA', -s * 160, 0, 5, 2)); f.add(d); return d; });
      const cold = flow(f, 60, new T.OctahedronGeometry(2.6), '#FFFFFF', (i, k) => [(rnd(i, 1) - 0.5) * 330 + Math.sin(k * 6 + i) * 6, 186 - k * 170, 26 + rnd(i, 2) * 14, 1], { speed:0.6, opacity:0.95 }), fanG = group(0, 176, 20), bl = group(); f.add(fanG); fanG.add(bl); for(let i = 0; i < 4; i++){ const a = new T.Group(); a.rotation.y = i * Math.PI / 2; a.add(box(20, 2, 7, '#4D9DE0', 12, 0, 0, 1)); bl.add(a); }
      const cp = person(c, 510, 250, { size:1.25, yaw:-0.5 }); let sp = 0, o = 0;
      c.anims.push((t, dt) => {
        const T1 = P.temp, melt = clamp((T1 + 14) / 4, 0, 1), over = T1 < -22; m(Math.round(T1) + '℃', T1 >= -12 ? '#FF6B5B' : T1 >= -15 ? '#FFD23F' : over ? '#8FB4FF' : '#5AE07A'); sp = ease(sp, O.fan ? 20 : 0, dt, 4); bl.rotation.y += sp * dt; cold(O.fan, dt); ice.forEach((q, i) => { q.scale.set(1 + melt * 0.25, 1 - melt * 0.45, 1 + melt * 0.25); q.position.y = 28 - melt * 5; }); o = ease(o, P.warm > 2 && world.active ? 1 : 0, dt, 4); gl[0].rotation.y = -1.3 * o;
        const bad = T1 >= -12.5; cp.set(t, dt, { mood:bad || over ? 'ouch' : 'normal' }); c.say(bad ? 'アイスが とけちゃう！' : over ? '冷やしすぎだよ！' : o > 0.5 ? 'ドアが 開いて 早く 上がるよ' : O.fan ? '冷えてきた！' : null, !bad && !over);
      });
      board(c);
    },
    shop(c){
      const { world:{ panel:P, out:O } } = c; outdoor(c); const s = put(c, 300, 60); s.add(box(170, 170, 90, '#FBE3C0', -165, 85, 0, 4), box(170, 170, 90, '#FBE3C0', 165, 85, 0, 4), box(500, 46, 90, '#FBE3C0', 0, 174, 0, 4), box(516, 12, 104, '#2FA39A', 0, 200, 0, 4), box(160, 150, 6, '#FFF6E2', 0, 75, -42, 2)); sign(s, 'チャッピー商店', 210, 32, 0, 174, 46, { bg:'#2FA39A', color:'#FFFFFF' });
      const gm = std('#BFE3F5', { roughness:0.1 }); for(const k of [-1, 1]) s.add(box(116, 86, 4, '#FFFFFF', k * 165, 84, 45, 3), mesh(new T.BoxGeometry(104, 74, 3), gm, k * 165, 84, 47)); for(let i = 0; i < 10; i++) s.add(box(26, 7, 44, i % 2 ? '#FFFFFF' : '#E8604C', (i < 5 ? -217 : 113) + (i % 5) * 26, 136, 62, 2)); for(let i = 0; i < 4; i++) s.add(box(30, 24, 20, ['#F26B5B', '#F7C744', '#6CC27A', '#4D9DE0'][i], -54 + i * 36, 14, -26, 4), box(30, 20, 20, ['#6CC27A', '#4D9DE0', '#F79A3E', '#9B7FD1'][i], -54 + i * 36, 56, -26, 4)); s.add(box(156, 4, 26, '#B07A4A', 0, 42, -26, 1));
      const dm = new T.MeshPhysicalMaterial({ color:'#A9DDF5', transparent:true, opacity:0.55, roughness:0.05 }), doors = [-1, 1].map(k => { const g = group(k * 40, 76, 40); g.add(mesh(new T.BoxGeometry(78, 148, 4), dm, 0, 0, 0), box(78, 5, 6, '#5B6574', 0, 72, 0, 1), box(78, 5, 6, '#5B6574', 0, -72, 0, 1), box(5, 148, 6, '#5B6574', -k * 37, 0, 0, 1)); s.add(g); return g; }), pl = lamp(s, 0, 158, 48, '#3DDC84', { r:4, glow:36, power:0 }); tree(c, 40, 230, 0.8); tree(c, 560, 230, 0.8);
      const cp = person(c, 300, 330, { size:1.05, yaw:Math.PI }); let k = 0, a = 0, y = 380, n = 0, was = false;
      c.anims.push((t, dt) => {
        if(P.pir && !was){ y = 350; n++; } was = P.pir; k = ease(k, O.door ? 1 : 0, dt, 5); doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (40 + 76 * k); }); pl(P.pir, dt); a = P.pir ? 0 : a + dt; const here = P.pir || a < 1.6, stop = k < 0.6 && y > 150 && y < 175, bad = here && !O.door, waste = !here && O.door && a > 2.8; if(here && !stop) y = Math.max(60, y - 82 * dt); 
        cp.set(t, dt, { show:here && y > 62, y, x:300, walk:here && !stop, mood:bad ? 'ouch' : 'normal', yaw:stop ? 0.3 : Math.PI - 0.35 }); if(waste) c.at(X(300), 226, Z(80)); c.say(waste ? 'ドアが 開けっぱなしだよ' : bad ? (y > 150 ? 'ドアが 開かないよ…' : 'はさまれちゃう！') : here ? 'こんにちは〜！' : null, here && !bad);
      });
      board(c, 90, 350);
    },
    crossing(c){
      const { world } = c, { panel:P, out:O } = world; outdoor(c); [[90, 70, '#F6C28B', '#D9644A'], [510, 70, '#A7D3F2', '#3E7CB1']].forEach(([x, y, a, b]) => { const h = global.VPView.BUILD.house({ x:x - 50, y:y - 32, w:100, h:64, color:a, roof:b }); h.scale.setScalar(1.2); c.g.add(h); }); tree(c, 200, 60, 0.8); tree(c, 400, 60, 0.8);
      const mk = (x, y, ry) => { const g = put(c, x, y); g.rotation.y = ry; g.add(mesh(cyl(3.5, 4.5, 130, 12), std('#5B6574'), 0, 65, 0), box(44, 84, 24, '#2A303A', 0, 150, 0, 6)); const L = [['#FF3B30', 170, 'red'], ['#2EE58A', 131, 'green']].map(([col, h, k]) => { const m = std('#10151C', { emissive:col, emissiveIntensity:0.04 }); g.add(box(34, 34, 3, '#10151C', 0, h, 12, 3)); const b = group(0, h, 14.5); b.add(mesh(new T.SphereGeometry(4.6, 14, 10), m, 0, 9, 0, false), mesh(new T.CapsuleGeometry(4.6, 8, 6, 12), m, 0, -1, 0, false)); for(const s of [-1, 1]){ const l = mesh(new T.CapsuleGeometry(2, 8, 5, 8), m, s * (k === 'green' ? 4 : 2), -11, 0, false); l.rotation.z = s * (k === 'green' ? 0.45 : 0); b.add(l); } g.add(b); const gl = glowSprite(col, 80); gl.position.set(0, h, 18); g.add(gl); return { m, gl, k }; }); return { g, L }; };
      const sg = [mk(384, 128, 0.1), mk(216, 352, 0.5)], bx = group(0, 62, 8); sg[1].g.add(bx); bx.add(box(24, 32, 12, '#F7C744', 0, 0, 0, 4)); const btn = mesh(cyl(7, 7, 6, 20, 'z'), toy('#E8432F', { emissive:'#FF4D3D', emissiveIntensity:0 }), 0, 0, 8); bx.add(btn);
      const cars = [['#E8604C', 215, 1], ['#4D8FD0', 285, -1]].map(([col, y, d]) => { const o = global.VPView.BUILD.car({ x:0, y:0, w:30, h:54, color:col }); o.scale.setScalar(1.25); o.rotation.y = d > 0 ? -Math.PI / 2 : Math.PI / 2; c.g.add(o); return { o, y, d, x:d > 0 ? 60 : 540 }; }), cp = person(c, 260, 365, { size:1, yaw:Math.PI }); let y = 365, go = false, was = 'red';
      c.anims.push((t, dt) => {
        if(world.simTime < 0.1){ y = 365; go = false; } if(O.sig === 'green' && was === 'red' && !go && (y > 300 || y < 190)) { go = true; cp.dir = y > 250 ? -1 : 1; } was = O.sig; sg.forEach(s => s.L.forEach(l => { const on = O.sig === l.k; l.m.emissiveIntensity = on ? 2.4 : 0.04; l.gl.material.opacity = on ? 0.6 : 0; })); btn.material.emissiveIntensity = P.button_red ? 1.6 : 0; btn.position.z = P.button_red ? 5.5 : 8;
        if(go){ y += (cp.dir || -1) * 56 * dt; if(y < 140 || y > 365){ y = clamp(y, 140, 365); go = false; } } cars.forEach(q => { const stop = q.d > 0 ? 180 : 420, hold = (O.sig !== 'red' || go) && Math.abs(q.x - stop) < 12; if(!hold) q.x += q.d * 130 * dt; if(q.x > 660) q.x = -60; if(q.x < -60) q.x = 660; q.o.position.set(X(q.x), 0, Z(q.y)); q.o.visible = q.x > 30 && q.x < 570; });
        const danger = go && O.sig === 'red'; cp.set(t, dt, { x:290, y, walk:go, yaw:go ? (cp.dir < 0 ? Math.PI - 0.3 : 0.2) : 0.3, mood:danger ? 'ouch' : 'normal', wave:!go && P.button_red }); c.say(danger ? 'まだ わたってるよ！' : go ? '右見て 左見て、わたろう' : O.sig === 'off' && world.active && world.simTime > 0.4 ? '信号が 消えてるよ' : P.button_red ? 'ボタンを おしたよ' : null, !danger && O.sig !== 'off');
      });
      board(c, 560, 385);
    },
    railway(c){
      const { world } = c, { panel:P, out:O } = world; outdoor(c); for(let i = 0; i < 20; i++) c.g.add(box(12, 4, 82, '#8B6B4E', -290 + i * 31, 2.4, Z(165), 1)); for(const z of [148, 182]) c.g.add(mesh(new T.BoxGeometry(600, 6, 4), metal(), 0, 6, Z(z))); tree(c, 60, 50); tree(c, 180, 60, 0.8); tree(c, 440, 50, 0.9); tree(c, 560, 60);
      const mk = (x, y, s) => { const g = put(c, x, y); g.add(mesh(cyl(4, 5, 130, 12), std('#F4F6FA'), 0, 65, 0)); for(let i = 0; i < 4; i++) g.add(mesh(cyl(5.4, 5.4, 10, 12), std('#2A303A'), 0, 22 + i * 24, 0)); for(const r of [-0.6, 0.6]){ const b = box(66, 11, 4, '#F7C744', 0, 128, 5, 2); b.rotation.z = r; g.add(b); } g.add(box(58, 20, 10, '#2A303A', 0, 98, 4, 5)); const L = [-1, 1].map(k => lamp(g, k * 18, 98, 11, '#FF3B30', { r:7, glow:80, power:4000 })), arm = group(0, 36, 12); g.add(arm); for(let i = 0; i < 8; i++) arm.add(box(17, 7, 5, i % 2 ? '#2A303A' : '#F7C744', s * (14 + i * 17), 0, 0, 1)); return { L, arm, s }; }, gates = [mk(385, 100, -1), mk(215, 232, 1)]; c.note(X(215), 140, Z(232));
      const tr = group(0, 6, Z(165)); c.g.add(tr); for(let i = 0; i < 3; i++){ const q = group(-i * 172, 0, 0); q.add(box(164, 72, 62, '#F4F6FA', 0, 48, 0, 9), box(165, 14, 63, '#2FA39A', 0, 26, 0, 4), box(150, 6, 52, '#AEB8C4', 0, 86, 0, 3)); for(let k = 0; k < 4; k++) q.add(box(26, 24, 64, '#4A6684', -57 + k * 38, 58, 0, 3)); for(const k of [-1, 1]) q.add(box(40, 10, 48, '#2A303A', k * 48, 6, 0, 3)); tr.add(q); } for(const z of [-1, 1]) tr.add(mesh(new T.SphereGeometry(4, 12, 8), std('#FFF6C8', { emissive:'#FFE38A', emissiveIntensity:2 }), 82, 34, z * 20, false));
      const m = screen(c.g, '電車まで', 74, 40, X(490), 76, Z(236)); c.g.add(mesh(cyl(3, 3, 60, 10), metal(), X(490), 30, Z(236))); const cp = person(c, 300, 330, { size:1.05, yaw:Math.PI }); let x = -200, pass = false, a = gates.map(() => 0), y = 330, near = 0;
      c.anims.push((t, dt) => {
        const d = P.distance, n = d < 60; near = n ? near + dt : 0; if(world.simTime < 0.1){ x = -200; pass = false; y = 330; } if(d >= 95){ if(pass){ x += 620 * dt; if(x > 1250){ x = -200; pass = false; } } else x = -200; } else { pass = d < 20; const to = d < 20 ? 420 : -60 - d * 1.6; x = ease(x, to, dt, d < 20 ? 1.3 : 2); } tr.position.x = X(x); tr.children.forEach(q => { q.visible = Math.abs(X(x) + q.position.x) < 330; });
        gates.forEach((g, i) => { a[i] = ease(a[i], O.door ? 1 : 0, dt, 3.5); g.arm.rotation.z = g.s * 1.35 * a[i]; g.L.forEach((f, k) => f(O.led && Math.sin(t * 9 + k * Math.PI) > 0, dt)); }); m(d + 'cm', n ? '#FF6B5B' : '#5AE07A');
        const cross = n && near < 1.9; if(cross) y = Math.max(40, (near < 0.1 ? 200 : y) - 85 * dt); else if(!n) y = ease(y, 330, dt, 9); const caught = cross && !O.door, bad = n && (!O.buzzer || !O.led || (near > 2.5 && O.door)), fals = !n && (O.buzzer || !O.door) && world.active && world.simTime > 0.5;
        cp.set(t, dt, { x:300, y:cross ? y : 330, walk:cross, yaw:cross ? Math.PI - 0.3 : 0.2, mood:caught || bad ? 'ouch' : 'normal' }); c.say(caught ? 'まだ わたってるよ！' : bad ? 'あぶない！ 電車だ！' : cross ? 'いそいで わたろう！' : n ? '電車が 通るよ〜' : fals ? 'もう 通れるよね？' : null, !caught && !bad && !fals);
      });
      board(c, 80, 350);
    },
    carpark(c){
      const { world } = c, { panel:P, out:O } = world; outdoor(c); c.g.add(box(600, 40, 12, '#C9D2DC', 0, 20, Z(14), 3)); tree(c, 40, 60, 0.8); tree(c, 560, 60, 0.8);
      const s = put(c, 175, 330); s.add(mesh(cyl(4, 5, 120, 12), metal(), 0, 60, 0), box(110, 70, 12, '#1A1F27', 0, 140, 0, 6)); const m = screen(s, '数えた 台数', 60, 52, -20, 140, 5); const R = lamp(s, 34, 156, 8, '#FF3B30', { r:9, glow:80, power:3000 }), G = lamp(s, 34, 126, 8, '#2EE58A', { r:9, glow:80, power:3000 });
      const pad = (x, col) => { const p = mesh(roundedBox(74, 5, 26, 2), toy(col, { emissive:col, emissiveIntensity:0 }), X(x), 2.6, Z(290)); c.g.add(p); return p; }, pi = pad(70, '#E8432F'), po = pad(530, '#2F7DE0');
      const SL = [200, 300, 400], cars = ['#E8604C', '#F7C744', '#4D9DE0', '#9B7FD1'].map(col => { const o = global.VPView.BUILD.car({ x:0, y:0, w:34, h:58, color:col }); o.scale.setScalar(1.35); c.g.add(o); return { o, st:'out', p:0, slot:0 }; }), cp = person(c, 300, 330, { size:1 }); let real = 0, wi = false, wo = false, n = 0;
      const path = (pts, k) => { const i = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1))), f = k * (pts.length - 1) - i, A = pts[i], B = pts[i + 1]; return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, Math.atan2(B[0] - A[0], B[1] - A[1])]; };
      c.anims.push((t, dt) => {
        if(world.simTime < 0.1){ cars.forEach(q => { q.st = 'out'; }); real = 0; n = 0; wi = wo = false; }
        if(P.button_red && !wi){ const q = cars[n++ % 4], used = cars.filter(k => k.st !== 'out' && k.st !== 'leave').map(k => k.slot); q.st = 'enter'; q.p = 0; q.slot = [0, 1, 2].find(i => !used.includes(i)) || 0; real++; } wi = P.button_red; if(P.button_blue && !wo){ const q = cars.find(k => k.st === 'park') || cars.find(k => k.st === 'enter'); if(q){ q.st = 'leave'; q.p = 0; real--; } } wo = P.button_blue;
        cars.forEach(q => { q.o.visible = q.st !== 'out'; if(q.st === 'out') return; q.p = Math.min(1, q.p + dt / 1.7); const sx = SL[q.slot], r = q.st === 'leave' ? path([[sx, 115], [sx, 240], [530, 240], [530, 400]], q.p) : path([[70, 330], [70, 240], [sx, 240], [sx, 115]], q.st === 'park' ? 1 : q.p); q.o.position.set(X(r[0]), 0, Z(r[1])); q.o.rotation.y = r[2] + Math.PI; if(q.p >= 1) q.st = q.st === 'leave' ? 'out' : 'park'; });
        pi.material.emissiveIntensity = P.button_red ? 1.5 : 0; po.material.emissiveIntensity = P.button_blue ? 1.5 : 0; m(O.count + '台', O.count >= 3 ? '#FF6B5B' : '#5AE07A'); R(O.sig === 'red', dt); G(O.sig === 'green', dt); const full = real >= 3, bad = world.active && world.simTime > 0.5 && !P.button_red && !P.button_blue && (O.count !== real || (O.sig !== (full ? 'red' : 'green')));
        cp.set(t, dt, { mood:bad ? 'ouch' : 'normal', wave:P.button_red }); c.say(bad ? (O.count !== real ? `ほんとうは ${real}台だよ` : full ? 'もう いっぱいだよ！' : 'まだ 空いてるよ') : full ? '満車です！' : world.active ? '空いてるよ！ どうぞ〜' : null, !bad);
      });
      board(c, 300, 392);
    },
  };

  // ---------- 10章の家具（ロボットカーのコースに置く。w は stages.js の walls） ----------
  const at = w => group(X(w.x + w.w / 2), 0, Z(w.y + w.h / 2));
  Object.assign(global.VPView.BUILD, {
    rsofa(w){ const g = at(w), m = toy('#4D8FD0', { clearcoat:0.1, roughness:0.8 }); g.add(mesh(roundedBox(w.w, 20, w.h, 7), m, 0, 10, 0), mesh(roundedBox(w.w, 40, 16, 7), m, 0, 26, -w.h / 2 + 8)); for(const s of [-1, 1]) g.add(mesh(roundedBox(14, 30, w.h, 6), m, s * (w.w / 2 - 7), 16, 0), box(w.w / 2 - 20, 9, w.h - 22, '#8DBBE8', s * (w.w / 4 - 5), 23, 6, 4)); return g; },
    rshelf(w){ const g = at(w); g.add(mesh(roundedBox(w.w, 84, w.h, 3), wood(), 0, 42, 0)); for(let s = 0; s < 3; s++) for(let i = 0; i < 8; i++) g.add(mesh(new T.BoxGeometry(6, 18, 9), std(['#F26B5B', '#4D9DE0', '#F7C744', '#6CC27A', '#9B7FD1'][(s * 3 + i) % 5]), w.w / 2, 16 + s * 26, -w.h / 2 + 16 + i * 12.6)); return g; },
    rbed(w){ const g = at(w); g.add(box(w.w, 16, w.h, '#B07A4A', 0, 8, 0, 4), box(w.w - 8, 14, w.h - 8, '#FFFFFF', 0, 21, 0, 6), box(w.w - 2, 12, w.h * 0.6, '#F2A0B5', 0, 27, w.h * 0.18, 6), box(56, 10, 28, '#EAF1FA', 0, 31, -w.h * 0.34, 5), box(w.w, 44, 8, '#8B5E3C', 0, 26, -w.h / 2 + 4, 4)); return g; },
    rplant(w){ const g = at(w); g.add(mesh(cyl(14, 10, 22, 20), toy('#E07A5F'), 0, 11, 0)); [[0, 36, 0, 15], [-7, 47, 4, 11], [7, 46, -4, 12], [0, 58, 0, 9]].forEach(([x, y, z, r]) => g.add(mesh(new T.IcosahedronGeometry(r, 0), std('#4CAF6A', { flatShading:true, roughness:0.8 }), x, y, z))); return g; },
    dining(w){ const g = at(w); g.add(mesh(cyl(4, 5, 30, 12), woodDark(), 0, 15, 0), box(w.w, 6, w.h, '#B9793F', 0, 32, 0, 3), box(w.w * 0.4, 1.4, w.h + 1, '#E8604C', 0, 34.4, 0, 0.6), mesh(cyl(2.4, 3.4, 12, 12), toy('#7FC1B8'), 0, 40, 0), mesh(new T.IcosahedronGeometry(6, 0), std('#F2708A', { flatShading:true }), 0, 50, 0)); for(const s of [-1, 1]) g.add(mesh(cyl(9, 9, 1.4, 24), toy('#EAF1FA'), s * w.w * 0.3, 35.6, 0)); return g; },
    counter(w){ const g = at(w); g.add(box(w.w, 40, w.h, '#C98F55', 0, 20, 0, 3), box(w.w + 4, 5, w.h + 4, '#F4EFE6', 0, 42, 0, 2), mesh(new T.CylinderGeometry(13, 11, 16, 24), metal(), -14, 52, 0), mesh(new T.SphereGeometry(10, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), metal(), 20, 45, 6)); return g; },
  });

  global.VPScenes = { build(name, c){ SCENES[name](c); }, names:Object.keys(SCENES) };
})(window);
