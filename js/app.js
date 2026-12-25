/* 画面のうごき：ステージの選択・はじめの説明（チャッピーとのやりとり）・お手本の再生・実行・
   クリア／失敗のモーダル・プログラムの保存（いまはこのブラウザの中だけ。あとで Firebase に置きかえる） */
(function(){
  const $ = id => document.getElementById(id);
  const STAGES = VPStages.STAGES, CHAPTERS = VPStages.CHAPTERS;
  const LS = {
    get(k, d){ try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } },
    set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} },
  };
  const status = (msg, cls) => { $('status').textContent = msg; $('status').className = 'status ' + (cls || ''); };
  const starText = n => '★'.repeat(n);

  // ---------- ブロックの画面 ----------
  VPBlocks.defineBlocks();
  const theme = Blockly.Theme.defineTheme('vplab', {
    base: Blockly.Themes.Classic,
    componentStyles:{ workspaceBackgroundColour:'#FBFDFF', toolboxBackgroundColour:'#EFF4FA',
      flyoutBackgroundColour:'#E7EEF6', flyoutOpacity:0.96, scrollbarColour:'#C3D0DE' },
    fontStyle:{ family:'"Hiragino Maru Gothic ProN","BIZ UDPGothic","Yu Gothic UI",sans-serif', size:12 },
  });
  const ws = Blockly.inject('blocklyDiv', {
    toolbox: VPBlocks.toolbox, theme, media:'lib/blockly/media/', renderer:'zelos',
    grid:{ spacing:24, length:3, colour:'#E3EAF2', snap:true },
    zoom:{ controls:false, wheel:true, startScale:0.85, maxScale:2.5, minScale:0.4 },
    move:{ scrollbars:true, drag:true, wheel:true }, trashcan:true,
  });
  window.addEventListener('resize', () => Blockly.svgResize(ws));
  $('zin').onclick = () => ws.zoomCenter(1);
  $('zout').onclick = () => ws.zoomCenter(-1);

  // ---------- 仮想空間 ----------
  let cur = Math.max(0, STAGES.findIndex(s => s.id === LS.get('vp-last', '1-1')));
  const world = VPSim.createWorld();
  world.setStage(STAGES[cur]);
  const view = VPView.createView($('stage'), world);
  let resetCam = false;
  world.on.layout = () => { if(view) view.setCourse(resetCam); resetCam = false; };

  // ブザー（Web Audio）とクリアの音
  let audio = null, osc = null;
  function buzzer(on){
    if(on && !osc && audio){
      osc = audio.createOscillator(); const g = audio.createGain(); g.gain.value = 0.06;
      osc.frequency.value = 880; osc.connect(g).connect(audio.destination); osc.start();
    } else if(!on && osc){ osc.stop(); osc = null; }
  }
  function jingle(){
    if(!audio) return;
    const t0 = audio.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = t0 + i * 0.12;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.45);
    });
  }

  let demo = false, demoTimer = 0;
  const runner = VPSim.createRunner({
    world, onBuzzer: buzzer,
    highlight: id => ws.highlightBlock(id),
    onEnd: natural => {
      if(!natural || demo) return;
      // プログラムが最後まで終わったのに、クリアも失敗もしていない（へやのテストは台本の最後まで続く）
      setTimeout(() => {
        if(world.cleared || world.failed || world.isRoom() || demo) return;
        world.endSession(); setRunningUI(false);
        failed(world.course.clean ? `プログラムが おわったけど、床は ${world.clean.rate}% しか きれいに なって いないよ` : 'プログラムが おわったけど、ゴールまで 行けなかったよ');
      }, 600);
    },
  });

  // アクセス解析（Google アナリティクス）。送るのはステージ番号だけ（プログラムや名前は送らない）
  const track = (name, stage) => { try{ if(window.gtag) gtag('event', name, { stage_id:stage }); }catch(e){} };
  world.on.clear = goal => {
    world.endSession(); runner.stop(); setRunningUI(false);
    if(view) view.celebrate(goal);
    jingle();
    if(demo){ endDemo(); return; }
    const st = STAGES[cur], cleared = LS.get('vp-cleared', {});
    track('stage_clear', st.id);
    cleared[st.id] = true; LS.set('vp-cleared', cleared); updateProgress();
    VPLog.clear(st.id, runJson, world.isRoom() ? null : Math.round(world.simTime * 10) / 10);
    status('🎉 クリア！', 'ok');
    showResult(true, 'クリア！');
    setTimeout(() => showClear(st), 1300);
  };
  world.on.fail = reason => {
    world.endSession(); runner.stop(); setRunningUI(false);
    if(demo){ endDemo(); return; }
    failed(reason);
  };
  // 失敗したときは、すぐにモーダルを出さない。仮想空間（走った跡・秒数の札・止まった場所）はそのまま残し、
  // 下の結果バーから「くわしく（ヒント）」「もう一度」を選べるようにする（何秒でどこまで行ったかをふりかえれる）
  let lastReason = '', runJson = null;      // runJson：いま実行しているプログラム（学びの記録に残す）
  function failed(reason){
    track('stage_fail', STAGES[cur].id);
    VPLog.fail(STAGES[cur].id, runJson, reason);
    lastReason = reason;
    status('😢 ' + reason, 'err');
    showResult(false, reason);
    Voice.say('おしい！', VPFailVoice.text(reason));       // くわしい数字は 画面で見る。声は 大事なところだけ
  }
  function showResult(ok, text){
    const bar = $('resultBar'), time = world.isRoom() ? '' : `　⏱ ${world.simTime.toFixed(1)}秒`;
    bar.className = 'result-bar on ' + (ok ? 'ok' : 'ng');
    $('resultText').textContent = (ok ? '🎉 ' : '😢 おしい！ ') + text + time;
    $('resultMore').textContent = ok ? '🏆 結果を見る' : '💡 くわしく・ヒント';
    $('resultNext').hidden = !(ok && cur + 1 < STAGES.length);
  }
  function hideResult(){ $('resultBar').className = 'result-bar'; Voice.stop(); }

  // ---------- モーダルウィンドウ（説明・お手本・クリア・失敗・ステージ一覧・おしらせ） ----------
  let openModal = null;
  // ---------- チャッピーの声（VOICEVOX:ずんだもん） ----------
  // 声は tools/make-voice.mjs で先に作った MP3。js/voices.js の表に ある せりふだけ しゃべる（無いときは だまったまま）
  const Voice = (() => {
    const table = window.VP_VOICES || {}, el = new Audio(); let on = LS.get('vp-voice', true) !== false, lines = [], at = 0, waiting = false;
    const talking = v => document.body.classList.toggle('talking', v);
    const play = () => {
      waiting = false; while(at < lines.length && !table[lines[at]]) at++;      // 声が ない せりふは とばす
      const key = table[lines[at]]; if(!on || !key) return;
      const p = el.src = `assets/voice/${key}.mp3`, r = el.play();
      // 開いてすぐは ブラウザが 音を 止めることがある → 画面を さわったときに 鳴らす
      if(r) r.catch(e => { if(e.name === 'NotAllowedError' && el.src.endsWith(p)) waiting = true; });
    };
    const stop = () => { lines = []; at = 0; waiting = false; el.pause(); talking(false); };
    const paint = () => document.querySelectorAll('.voice-sw button').forEach(b => { const me = (b.dataset.voice === 'on') === on; b.classList.toggle('on', me); b.setAttribute('aria-pressed', me); });
    el.onplaying = () => talking(true); el.onpause = () => talking(false); el.onended = () => { talking(false); if(at < lines.length - 1){ at++; play(); } };
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('.voice-sw button');
      if(b){ on = b.dataset.voice === 'on'; LS.set('vp-voice', on); paint(); if(on){ if(at >= lines.length - 1 && el.ended) at = 0; play(); } else { waiting = false; el.pause(); } }
      else if(waiting) play();
    });
    document.addEventListener('visibilitychange', () => { if(document.hidden) el.pause(); });
    return { stop, paint, say(...text){ stop(); lines = text.map(t => t.replace(/<[^>]*>/g, '').replace(/[\s　]+/g, '')); play(); },   // いくつか わたすと、じゅんばんに 話す
      html:'<div class="voice-sw" role="group" aria-label="チャッピーの声"><button data-voice="on">🔊 音声ON</button><button data-voice="off">🔇 音声OFF</button></div>' };
  })();
  $('voiceSlot').innerHTML = Voice.html; Voice.paint();

  // voice：開いたときに チャッピーが しゃべる せりふ（音声ON／OFF の ボタンも つく）
  function modal({ html, wide, buttons = [], onOpen, voice }){
    if(openModal) openModal(undefined);
    return new Promise(resolve => {
      const back = document.createElement('div'); back.className = 'modal-back';
      back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}">${html}<div class="actions"></div></div>`;
      const box = back.querySelector('.modal'), acts = back.querySelector('.actions');
      const close = v => { if(!back.isConnected) return; back.remove(); Voice.stop(); document.removeEventListener('keydown', onKey); openModal = null; resolve(v); };
      const onKey = e => { if(e.key === 'Escape' && buttons.some(b => b.value === 'cancel')) close('cancel'); };
      buttons.forEach(b => { const e = document.createElement('button'); e.className = 'btn ' + (b.cls || ''); e.textContent = b.label; e.onclick = () => close(b.value); acts.appendChild(e); });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(back);
      openModal = close;
      if(voice != null && !box.querySelector('.voice-sw')) box.insertAdjacentHTML('afterbegin', Voice.html);
      if(onOpen) onOpen(box, close, acts);
      Voice.paint(); if(voice) Voice.say(...[].concat(voice));
    });
  }
  const say = (text, mood = 'normal', cls = '') =>
    `<div class="talk"><div class="avatar">${Chappy2D.svg(mood, cls)}</div><div class="say">${text}</div></div>`;
  const addButton = (acts, label, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.onclick = fn; acts.appendChild(b); return b; };
  const notice = (text, mood) => modal({ html:say(text, mood), buttons:[{ label:'わかった', value:'ok', cls:'primary' }] });
  // Blockly が出すかくにん（例：右クリックで「ブロックをぜんぶ消す」）も、ブラウザのポップアップではなくモーダルにする
  if(Blockly.dialog){
    Blockly.dialog.setConfirm((msg, cb) => modal({ html:say(msg), buttons:[{ label:'やめる', value:false }, { label:'OK', value:true, cls:'primary' }] }).then(v => cb(v === true)));
    Blockly.dialog.setAlert((msg, cb) => notice(msg).then(() => { if(cb) cb(); }));
    Blockly.dialog.setPrompt((msg, def, cb) => {
      let input = null;
      modal({ html:say(msg) + '<input class="dlg-input">', buttons:[{ label:'やめる', value:'cancel' }, { label:'OK', value:'ok', cls:'primary' }],
              onOpen(box){ input = box.querySelector('.dlg-input'); input.value = def || ''; input.focus(); } })
        .then(v => cb(v === 'ok' ? input.value : null));
    });
  }

  // ---------- 目安（きじゅんの値） ----------
  const SENSE = { light:['💡', '明るさ', '', 0, 100], distance:['📏', 'きょり', 'cm', 0, 100], temp:['🌡️', '温度', '℃', 0, 40],
                  moisture:['💧', '土の水分', '', 0, 100], hour:['🕐', '時刻', '時', 0, 23] };
  // 温度の目もりは、火災や冷とう庫の課題で はんいを かえる
  const range = s => s === 'temp' && world.course.tempRange || [SENSE[s][3], SENSE[s][4]];
  const ruleText = r => {
    if(r.text) return r.text;
    const [icon, name, u] = SENSE[r.s];
    return `${icon} ${name} ${r.v}${u}より小さい ＝ ${r.lo}　／　${r.v}${u}以上 ＝ ${r.hi}`;
  };
  // 3D画面の上のミッション欄には、みじかい形で出す
  const ruleShort = r => {
    if(r.text) return r.short || r.text;
    const [icon, name, u] = SENSE[r.s];
    return r.s === 'temp' || r.up ? `${icon} ${name} ${r.v}${u}以上＝${r.hi}` : `${icon} ${name} ${r.v}${u}より小さい＝${r.lo}`;
  };
  // いまの値が、このステージの目安で「暗い」「近い」…のどれに あたるか
  function stateWord(key, v){
    const rs = STAGES[cur].rule.filter(r => r.s === key).sort((a, b) => a.v - b.v);
    if(!rs.length) return '';
    let w = rs[0].lo; rs.forEach(r => { if(v >= r.v) w = r.hi; });
    return w;
  }
  // センサー欄の小さな説明（だいたい どのくらいの値になるか）
  function markText(key){
    const c = world.course, car = !world.isRoom();
    if(c.marks) return c.marks[key] || '';                  // 7章からは、課題ごとの説明
    if(key === 'distance') return car ? '1マス ＝ 30cm。前に何もないときは 100' : '';
    if(key === 'light') return car ? '白い床・芝生 85〜95くらい、黒い線 10くらい'
      : c.plant ? '晴れの昼 85・朝夕 50・くもりの昼 20くらい・夜 8' : '明るい部屋 80くらい・暗い部屋 10〜15';
    if(key === 'temp') return car ? '' : 'ふつう 22〜25℃。あつい日は 30℃をこえる';
    if(key === 'moisture') return '水やり直後 60〜90。時間がたつと へっていく';
    if(key === 'hour') return '1秒で 1時間 すすむ';
    return '';
  }
  function renderRules(){
    const st = STAGES[cur];
    $('rule').innerHTML = st.rule.length ? '📐 目安：' + st.rule.filter(r => !r.limit).map(r => `<span>${ruleShort(r)}</span>`).join('') : '';
    document.querySelectorAll('.sensor .ticks').forEach(el => {
      const [lo, hi] = range(el.dataset.s);
      el.innerHTML = st.rule.filter(r => r.s === el.dataset.s)
        .map(r => `<i style="left:${(r.v - lo) / (hi - lo) * 100}%"><b>${r.v}</b></i>`).join('');
    });
    document.querySelectorAll('.sensor .mark').forEach(el => { el.textContent = markText(el.dataset.s); });
  }

  // はじめの説明：チャッピーが話す → さいごに「お手本を見る」「プログラムを作る」
  function showTalk(st){
    const html = `<div class="sub">ステージ ${st.id}　${starText(st.stars)}</div><h3>${st.title}</h3>`
      + `<div class="talk"><div class="avatar">${Chappy2D.svg('normal', 'wave')}</div><div class="say"></div></div>`
      + `<div class="mission-box"><small>ミッション</small>${st.mission}</div>`
      + (st.rule.length ? `<div class="rule-box"><small>📐 このステージの目安（どの数で 分けるか）</small>${st.rule.map(ruleText).join('<br>')}</div>` : '')
      + `<div class="hint-box">💡 ${st.hint}</div>`;
    return modal({ html, voice:'', onOpen(box, close, acts){
      const bubble = box.querySelector('.say'); let i = 0;
      const btn = (label, cls, fn) => addButton(acts, label, cls, fn);
      const render = () => {
        bubble.innerHTML = st.talk[i] + `<span class="pager">${i + 1} / ${st.talk.length}</span>`;
        bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
        Voice.say(st.talk[i]);
        acts.innerHTML = '';
        if(i > 0) btn('◀ もどる', '', () => { i--; render(); });
        if(i < st.talk.length - 1) btn('つぎへ ▶', 'primary', () => { i++; render(); });
        else {
          if(teacher) btn('📖 答え', '', () => close('answer'));
          btn('💡 ヒント', '', () => { if(box.querySelector('.hint-box').classList.toggle('on')) Voice.say(st.hint); else Voice.stop(); });
          btn('🎬 お手本を見る', 'warm', () => close('demo'));
          btn('✏️ プログラムを作る', 'primary', () => close('build'));
        }
      };
      render();
    }}).then(r => { if(r === 'demo') playDemo(); else if(r === 'answer') showAnswer(st); });
  }

  // ---------- ステージ一覧（最初の画面）：写真つきのカードで「どんな場面か」を見せる ----------
  // 写真は assets/stages/番号.jpg（お手本の一場面）。章の色・絵文字・よびかけは ここで決める
  const CH_LOOK = { 1:['🚗', '#2F6FB0', 'ロボットカーで 出発だ！'], 2:['🔁', '#0FA59B', '同じ動きは まとめて らくらく！'], 3:['🏠', '#E08A00', 'おうちが かしこく 大へんしん！'],
    4:['📏', '#E8604C', 'ぶつかる前に ピタッ！'], 5:['〰️', '#7B5CC4', '黒い線を おいかけろ！'], 6:['🌱', '#10915F', 'トマトを 元気に そだてよう！'], 7:['🛁', '#D4608B', '「あったらいいな」を 作ろう！'],
    8:['🚨', '#D9442F', 'みんなを 守る ヒーローに なろう！'], 9:['🚃', '#3E7CB1', 'まちの しくみを 動かそう！'], 10:['🤖', '#7A5CC9', 'はたらく ロボットに なりきろう！'] };
  const STAR_LOOK = { 1:['🐣', '#10915F', 'はじめの一歩！'], 2:['🚲', '#0F8FB5', 'なれてきたら ここ！'], 3:['🧠', '#E08A00', 'じっくり 考えて 作ろう！'], 4:['🔥', '#E8604C', 'くふうが ものを いう！'], 5:['👑', '#7B5CC4', '名人に ちょうせん！'] };
  function showStageList(first){
    first = first === true;
    const cleared = LS.get('vp-cleared', {}), total = STAGES.filter(s => cleared[s.id]).length;
    const next = STAGES.findIndex(s => !cleared[s.id]), played = LS.get('vp-last', null) !== null;
    const hello = total === STAGES.length ? 'ぜんぶ クリア！ きみは 計測と制御の 名人だ！' : total ? `${total}こ クリア！ つぎは どれに ちょうせんする？` : 'ようこそ！ どの せかいで あそぶ？ はじめてなら 1-1 からが おすすめだよ！';
    const groups = mode => mode === 'star'
      ? [1, 2, 3, 4, 5].map(n => ({ look:STAR_LOOK[n], head:`<span class="stars">${starText(n)}</span>`, note:'', has:s => s.stars === n }))
      : CHAPTERS.map(ch => ({ look:CH_LOOK[ch.n] || ['⭐', '#2F6FB0', ''], head:`${ch.n}章　${ch.title}`, note:ch.note, has:s => s.ch === ch.n }));
    const card = ([s, i]) => `<button class="stage-card ${i === cur && played ? 'cur' : ''} ${cleared[s.id] ? 'ok' : ''}" data-i="${i}">`
      + `<span class="pic"><img src="assets/stages/${s.id}.jpg" alt="" loading="lazy" width="560" height="350">`
      + (cleared[s.id] ? '<span class="done">クリア</span>' : i === next ? `<span class="nextup">${total ? 'つぎは これ！' : 'ここから スタート！'}</span>` : '') + '</span>'
      + `<span class="txt"><span class="ttl"><span class="sid">${s.id}</span>${s.title}</span><span class="stars" aria-label="難しさ ${s.stars}">${starText(s.stars)}<i>${'★'.repeat(5 - s.stars)}</i></span></span></button>`;
    const list = mode => groups(mode).map(gr => {
      const ss = STAGES.map((s, i) => [s, i]).filter(([s]) => gr.has(s)), n = ss.filter(([s]) => cleared[s.id]).length, all = n === ss.length;
      return `<div class="chapter" style="--c:${gr.look[1]}"><h4><span class="ico">${gr.look[0]}</span><span class="ch-t">${gr.head}${gr.note ? `<small>${gr.note}</small>` : ''}<em>${gr.look[2]}</em></span>`
        + `<span class="count${all ? ' all' : ''}">${all ? '🎉 ' : ''}${n} / ${ss.length}</span></h4><div class="stage-grid">${ss.map(card).join('')}</div></div>`;
    }).join('');
    const html = `<div class="list-hero"><div class="avatar">${Chappy2D.svg('happy', 'wave')}</div><div class="hero-t"><h3>ステージを えらぼう</h3><p>${hello}</p>`
      + `<div class="bar" role="img" aria-label="クリア ${total} / ${STAGES.length}"><i style="width:${total / STAGES.length * 100}%"></i></div></div><div class="hero-b">${Voice.html}`
      + (first && played ? `<button class="btn warm" data-go="${cur}">▶ つづきから<small>${STAGES[cur].id} ${STAGES[cur].title}</small></button>` : '') + '</div></div>'
      + `<div class="list-head"><div class="jump"></div><div class="seg"><button data-m="ch">📚 章ごと</button><button data-m="star">⭐ 難しさごと</button></div>${first ? '' : '<button class="x" aria-label="とじる" title="とじる">✕</button>'}</div><div class="chapters"></div><p class="voice-credit">チャッピーの声　VOICEVOX:ずんだもん</p>`;
    return modal({ html, wide:true, voice:hello.replace(/^\d+こ クリア！ /, ''), buttons:[{ label:'とじる', value:'cancel' }], onOpen(box, close){
      box.classList.add('stage-list');
      const show = (mode, jump) => {
        LS.set('vp-list', mode);
        box.querySelectorAll('.seg button').forEach(b => { b.classList.toggle('on', b.dataset.m === mode); b.setAttribute('aria-pressed', b.dataset.m === mode); });
        box.querySelector('.chapters').innerHTML = list(mode);
        // 絵文字のボタンで、その章まで とべる
        box.querySelector('.jump').innerHTML = groups(mode).map((gr, i) => `<button data-j="${i}" style="--c:${gr.look[1]}" title="${mode === 'star' ? '★' + (i + 1) : CHAPTERS[i].n + '章 ' + CHAPTERS[i].title}">${gr.look[0]}<b>${i + 1}</b></button>`).join('');
        box.querySelectorAll('.jump button').forEach(b => { b.onclick = () => box.querySelectorAll('.chapter')[+b.dataset.j].scrollIntoView({ block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
        box.querySelectorAll('.stage-card').forEach(b => { b.onclick = () => close(+b.dataset.i); });
        const c = box.querySelector('.stage-card.cur'); if(c && jump) c.scrollIntoView({ block:'center' });   // 作業の とちゅうで開いたときは、いまの ステージが 見えるところまで
      };
      box.querySelectorAll('.seg button').forEach(b => { b.onclick = () => show(b.dataset.m, !first); });
      const x = box.querySelector('.x'); if(x) x.onclick = () => close('cancel');
      const go = box.querySelector('[data-go]'); if(go) go.onclick = () => close(+go.dataset.go);
      show(LS.get('vp-list', 'ch') === 'star' ? 'star' : 'ch', !first);
      if(first) box.scrollTop = 0;
    }}).then(r => { if(typeof r === 'number') openStage(r, true); });
  }

  function showClear(st){
    const hasNext = cur + 1 < STAGES.length;
    const html = `<div class="result"><div class="avatar">${Chappy2D.svg('happy', 'wave')}</div><div class="sub">ステージ ${st.id}　${st.title}</div>`
      + `<h3>クリア！ 🎉</h3><div class="big-stars">${starText(st.stars)}</div>`
      + `<p>${hasNext ? 'やったね！ つぎの ステージに ちょうせんしよう！' : 'ぜんぶの ステージを クリアしたよ！ きみは 計測と制御の 名人だ！'}</p></div>`
      + '<label class="memo">📝 くふうした こと・気づいた こと<small>書いておくと 学習レポートに のるよ（書かなくても OK）</small><textarea rows="2"></textarea></label>';
    const buttons = [{ label:'👀 ふりかえる', value:'look' }, { label:'もう一度', value:'retry' }, { label:'ステージ一覧', value:'list' }];
    if(hasNext) buttons.push({ label:'つぎのステージへ ▶', value:'next', cls:'primary' });
    return modal({ html, buttons, voice:hasNext ? 'クリア！ やったね！ つぎの ステージに ちょうせんしよう！' : 'クリア！ ぜんぶの ステージを クリアしたよ！ きみは 計測と制御の 名人だ！', onOpen(box){
      const memo = box.querySelector('.memo textarea');
      memo.value = VPLog.get(st.id).memo || '';
      memo.oninput = () => VPLog.memo(st.id, memo.value.trim());
    } }).then(r => {
      if(r === 'next') openStage(cur + 1, true);
      else if(r === 'list') showStageList();
      else if(r === 'retry') restartStage();
      // 「ふりかえる」・とじたときは、仮想空間をそのまま残す
    });
  }
  function showFail(st, reason){
    const html = `<div class="result fail"><div class="avatar">${Chappy2D.svg('ouch')}</div><h3>おしい！</h3><div class="reason">${reason}</div>`
      + `<p>プログラムを 見なおして、もう一度 ちょうせんしよう。</p><div class="hint-box on">💡 ${st.hint}</div></div>`;
    const buttons = [{ label:'👀 ふりかえる', value:'look' }, { label:'🎬 お手本を見る', value:'demo', cls:'warm' }, { label:'もう一度', value:'retry', cls:'primary' }];
    if(teacher) buttons.unshift({ label:'📖 答え', value:'answer' });
    return modal({ html, buttons, voice:['ヒントだよ！', st.hint] })
      .then(r => { if(r === 'demo') playDemo(); else if(r === 'answer') showAnswer(st); else if(r === 'retry') restartStage(); });
  }

  // ---------- 先生用：シークレットキーで「答え（例）」をブロックで見る ----------
  // キーが正しいと「先生モード」になり、このタブを閉じるまで「📖 答え」ボタンが使える
  const SS = {
    get(k){ try { return sessionStorage.getItem(k); } catch(e){ return null; } },
    set(k, v){ try { if(v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch(e){} },
  };
  const KEY_HASH = (window.VP_CONFIG || {}).answerKeyHash || '';
  let teacher = !!KEY_HASH && SS.get('vp-teacher') === KEY_HASH, wrongTries = 0, lockUntil = 0, answerWs = null;
  function setTeacher(on){
    teacher = on; SS.set('vp-teacher', on ? KEY_HASH : null);
    $('answerBtn').hidden = !on; $('teacherBadge').hidden = !on;
    $('keyBtn').textContent = on ? '🔓' : '🔑';
    $('keyBtn').title = on ? '先生モード中（クリックで おわる）' : '先生用：シークレットキー（Ctrl＋Shift＋K）';
  }
  function openKey(){
    if(demo) return;
    if(teacher){
      modal({ html:say('先生モードを おわりにしますか？<br>答え（例）は 見えなくなります。'),
              buttons:[{ label:'やめる', value:'cancel' }, { label:'🔒 おわりにする', value:'lock', cls:'primary' }] })
        .then(v => { if(v === 'lock'){ setTeacher(false); status('🔒 先生モードを おわりにしました'); } });
      return;
    }
    modal({ html:say('先生用の シークレットキーを 入れてください。<br>正しいキーを 入れると、ステージの 答え（例）を ブロックで 見られます。')
        + '<input class="dlg-input" type="password" autocomplete="off" placeholder="シークレットキー"><div class="key-msg"></div>',
      onOpen(box, close, acts){
        const input = box.querySelector('.dlg-input'), msg = box.querySelector('.key-msg');
        addButton(acts, 'やめる', '', () => close('cancel'));
        addButton(acts, '🔑 ひらく', 'primary', submit);
        input.addEventListener('keydown', e => { if(e.key === 'Enter') submit(); if(e.key === 'Escape') close('cancel'); });
        input.focus();
        function submit(){
          const wait = Math.ceil((lockUntil - Date.now()) / 1000);
          if(wait > 0){ msg.textContent = `あと ${wait} 秒 まってから 入れてね`; return; }
          if(KEY_HASH && VPSecret.check(input.value)){ setTeacher(true); close('ok'); return; }
          wrongTries++; input.value = ''; input.focus();
          box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
          if(wrongTries >= 3){ wrongTries = 0; lockUntil = Date.now() + 10000; msg.textContent = 'キーが ちがうよ。10秒 まってから もう一度 入れてね'; }
          else msg.textContent = 'キーが ちがうよ';
        }
      } }).then(v => { if(v === 'ok'){ status('🔓 先生モード：「📖 答え」で 答え（例）が 見られます', 'ok'); showAnswer(STAGES[cur]); } });
  }
  // 答え（例）：お手本と同じプログラムを、読むだけのブロック画面で見せる
  function showAnswer(st){
    if(!teacher){ openKey(); return; }
    const json = VPBlocks.programToJson(st.solution);
    modal({ wide:true,
      html:`<div class="sub">ステージ ${st.id}　${st.title}（先生用）</div><h3>📖 答えの例</h3><div class="answer-ws"></div>`
        + '<p class="answer-note">これは 答えの 一例です。ほかの 作り方でも クリアできます。ブロックは ドラッグで 動かして 見られます。</p>',
      buttons:[{ label:'とじる', value:'cancel' }, { label:'このプログラムを読みこむ', value:'load', cls:'primary' }],
      onOpen(box){
        answerWs = Blockly.inject(box.querySelector('.answer-ws'), { readOnly:true, theme, media:'lib/blockly/media/', renderer:'zelos',
          zoom:{ controls:false, wheel:true, startScale:0.85, maxScale:1.1, minScale:0.3 }, move:{ scrollbars:true, drag:true, wheel:true } });
        Blockly.serialization.workspaces.load(json, answerWs);
        const fit = () => { if(answerWs){ Blockly.svgResize(answerWs); answerWs.zoomToFit(); } };
        fit(); setTimeout(fit, 350);                     // モーダルが開くアニメーションのあとに大きさを合わせ直す
      } })
      .then(v => {
        if(answerWs){ answerWs.dispose(); answerWs = null; }
        if(v !== 'load') return;
        modal({ html:say('答えの プログラムを 読みこむよ。いまの ブロックは 消えるけど いい？'),
                buttons:[{ label:'やめる', value:'cancel' }, { label:'読みこむ', value:'ok', cls:'primary' }] })
          .then(r => {
            if(r !== 'ok') return;
            loading = true; ws.clear(); Blockly.serialization.workspaces.load(json, ws); loading = false;
            saveWorkspace(); status('📖 答え（例）を 読みこみました', 'ok');
          });
      });
  }

  // ---------- お手本（プログラムは見せずに、ゴールまでの動きだけを見せる） ----------
  function playDemo(){
    const st = STAGES[cur];
    world.endSession(); runner.stop();
    demo = true; setDemoUI(true); hideResult(); VPLog.demo(st.id);
    try { audio = audio || new AudioContext(); audio.resume(); } catch(e){}
    world.restart(st.random ? (st.demoSeed || 1) : undefined);
    if(view) view.resetFx();
    lastWatch = ''; if(view) view.setSegmentLabels(false);   // お手本では秒数のラベルを出さない（答えになってしまうので）
    world.startSession(); runner.start(st.solution);
    setRunningUI(true); status('🎬 お手本を再生中…');
    clearTimeout(demoTimer); demoTimer = setTimeout(() => { if(demo) endDemo(true); }, world.course.clean ? world.course.clean.limit * 1000 : 60000);
  }
  function endDemo(skipped){
    if(!demo) return;
    demo = false; clearTimeout(demoTimer);
    world.endSession(); runner.stop(); setDemoUI(false); setRunningUI(false); status('');
    setTimeout(() => modal({
      html:`<div class="result"><div class="avatar">${Chappy2D.svg('happy', 'wave')}</div><h3>こんなふうに 動けば クリア！</h3>`
        + `<p>こんどは きみが プログラムを 作ってみよう。<br>お手本の プログラムは ないしょだよ。</p></div>`,
      voice:'こんなふうに 動けば クリア！ こんどは きみが プログラムを 作ってみよう。 お手本の プログラムは ないしょだよ。',
      buttons:[{ label:'🎬 もう一度見る', value:'demo' }, { label:'✏️ プログラムを作る', value:'build', cls:'primary' }],
    }).then(r => { if(r === 'demo') playDemo(); else restartStage(); }), skipped ? 0 : 1300);
  }
  function setDemoUI(on){
    $('demoCover').classList.toggle('on', on); $('demoLabel').classList.toggle('on', on);
    ['runBtn', 'stopBtn', 'resetBtn', 'stageBtn', 'demoBtn', 'talkBtn', 'saveBtn', 'loadBtn', 'reportBtn', 'answerBtn', 'keyBtn'].forEach(id => { $(id).disabled = on; });
  }
  function setRunningUI(on){ $('sensorCard').classList.toggle('panel-locked', on && world.isRoom()); }

  // ---------- 実行・止める・はじめから ----------
  const newSeed = () => (Math.random() * 1e9) | 0;
  function run(){
    if(demo) return;
    const prog = VPBlocks.buildProgram(ws);
    if(!prog.threads.some(t => t.actions.length)){
      notice('「▶ 実行したとき」ブロックを 置いて、その下に ブロックを つなげてね。');
      return;
    }
    try { audio = audio || new AudioContext(); audio.resume(); } catch(e){}
    world.endSession(); runner.stop();
    world.restart(STAGES[cur].random ? newSeed() : undefined);   // 毎回はじめから。🎲のステージは並びもかわる
    if(view) view.resetFx();
    lastWatch = ''; if(view) view.setSegmentLabels(!world.course.clean);
    runJson = Blockly.serialization.workspaces.save(ws); VPLog.run(STAGES[cur].id);
    world.startSession(); runner.start(prog);
    hideResult(); setRunningUI(true); status('実行中…', 'ok');
  }
  function stopRun(){ world.endSession(); runner.stop(); setRunningUI(false); status('止めました'); }
  function restartStage(){
    world.endSession(); runner.stop(); setRunningUI(false);
    world.restart(STAGES[cur].random ? newSeed() : undefined);
    if(view) view.resetFx();
    lastWatch = ''; hideResult(); status('');
  }

  // ---------- ステージをひらく ----------
  let loading = false, saveTimer = 0;
  function saveWorkspace(){ if(!loading) LS.set('vp-ws-' + STAGES[cur].id, Blockly.serialization.workspaces.save(ws)); }
  function loadWorkspace(st){
    loading = true;
    ws.clear();
    const data = LS.get('vp-ws-' + st.id, null);
    try {
      if(data) Blockly.serialization.workspaces.load(data, ws);
      else Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom('<xml><block type="vc_start" x="30" y="30"></block></xml>'), ws);
    } catch(e){ console.error(e); }
    loading = false;
  }
  ws.addChangeListener(e => { if(e.isUiEvent || loading) return; clearTimeout(saveTimer); saveTimer = setTimeout(saveWorkspace, 600); });

  function openStage(i, withTalk){
    if(demo){ demo = false; setDemoUI(false); }
    world.endSession(); runner.stop(); setRunningUI(false);
    clearTimeout(saveTimer); saveWorkspace();
    cur = i; const st = STAGES[i]; LS.set('vp-last', st.id);
    resetCam = true; world.setStage(st);
    loadWorkspace(st);
    lastWatch = ''; hideResult(); updateHud(); status('');
    if(withTalk) showTalk(st);
  }
  function updateHud(){
    const st = STAGES[cur];
    $('stageId').textContent = st.id; $('stageTitle').textContent = st.title;
    $('missionTitle').innerHTML = `${st.id}　${st.title}<span class="stars">${starText(st.stars)}</span>`;
    $('mission').textContent = st.mission;
    const room = world.isRoom();
    document.querySelectorAll('.views .carview').forEach(b => { b.hidden = room; });
    // その課題で使う センサーと出力だけを出す（ロボットカーは、ボタンなども ためせるように そのまま）
    const c = world.course, env = courseEnv(), uses = k => env.includes(k);
    $('rMoist').closest('.sensor').hidden = !uses('moisture'); $('rHour').closest('.sensor').hidden = !uses('hour');
    [['sDist', 'distance'], ['sLight', 'light'], ['sTemp', 'temp'], ['bPir', 'pir'], ['bRed', 'button_red'], ['bBlue', 'button_blue']].forEach(([id, k]) => { $(id).hidden = room && !uses(k); });
    $('oMot').hidden = room; $('oPump').hidden = !(c.plant || (c.names && c.names.pump));
    const short = (k, d) => ((c.names || {})[k] || d).replace(/（.*）/, '');
    [['oLed', 'led', 'LED'], ['oFan', 'fan', 'ファン'], ['oPump', 'pump', 'ポンプ'], ['oBuz', 'buzzer', 'ブザー'], ['o_door', 'door', 'ドア'], ['o_sig', 'sig', '信号']]
      .forEach(([id, k, d]) => { $(id).querySelector('.n').textContent = short(k, d); });
    hist.length = 0; setSeries();
    [$('rTemp').min, $('rTemp').max] = range('temp');
    ['door', 'sig', 'count'].forEach(k => { $('o_' + k).hidden = !(c.outs && c.outs.includes(k)); });
    ['sDist', 'sLight'].forEach(id => {
      $(id).classList.toggle('auto', !room);
      $(id).querySelector('.note').textContent = room ? '' : 'コースから自動で測っています';
    });
    renderRules();
    updateProgress();
  }
  const courseEnv = () => { const c = world.course; return c.env || (c.plant ? ['light', 'temp', 'moisture', 'hour'] : c.room ? ['light', 'temp', 'pir'] : ['distance', 'light']); };
  function updateProgress(){
    const cleared = LS.get('vp-cleared', {}), n = STAGES.filter(s => cleared[s.id]).length;
    $('progress').textContent = `クリア ${n} / ${STAGES.length}`;
  }
  // 仮想空間の左下に、すすみぐあいを出す
  // 実行・お手本のあいだはストップウォッチ（直進の秒数を考えるヒント）。終わったあとも最後の時間を残す
  let lastWatch = '';
  function chipText(){
    if(!world.isRoom()){
      if(world.active) lastWatch = `⏱ ${world.simTime.toFixed(1)}秒`;
      const info = chipInfo();
      return lastWatch ? lastWatch + (info ? '　｜　' + info : '') : info;
    }
    return chipInfo();
  }
  function chipInfo(){
    const c = world.course;
    const clock = c.script && c.script.clock != null ? `🕐 ${world.panel.hour}時　｜　` : '';
    if(c.script) return clock + (world.active ? `テスト中 ${Math.min(c.script.end, world.simTime).toFixed(0)} / ${c.script.end}秒` : '▶ 実行すると テストが はじまるよ' + (c.script.clock != null ? '（1秒で1時間）' : ''));
    if(c.clean) return `🧹 きれいな床 ${world.clean.rate}%（目標 ${c.clean.need}%）｜ 🔋 あと ${Math.max(0, Math.ceil(c.clean.limit - world.simTime))}秒`;
    if(c.lap) return `周回 ${world.laps} / ${c.lap.need || 1}`;
    if(c.checkpoints) return `チェックポイント ${world.cp} / ${c.checkpoints.length}`;
    if(world.stage.random) return '🎲 実行するたびに 場所がかわるよ';
    return '';
  }

  // ---------- ボタン ----------
  $('runBtn').onclick = run;
  $('stopBtn').onclick = stopRun;
  $('resetBtn').onclick = restartStage;
  $('stageBtn').onclick = () => showStageList();
  $('demoBtn').onclick = playDemo;
  $('talkBtn').onclick = () => showTalk(STAGES[cur]);
  $('skipBtn').onclick = () => endDemo(true);
  $('keyBtn').onclick = openKey;
  $('resultMore').onclick = () => { if($('resultBar').classList.contains('ok')) showClear(STAGES[cur]); else showFail(STAGES[cur], lastReason); };
  $('resultRetry').onclick = restartStage;
  $('resultNext').onclick = () => openStage(cur + 1, true);
  $('answerBtn').onclick = () => showAnswer(STAGES[cur]);
  document.addEventListener('keydown', e => {          // Ctrl＋Shift＋K でもシークレットキーの画面をひらく
    if(e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'k'){ e.preventDefault(); if(!openModal && !VPReport.isOpen()) openKey(); }
  });
  $('saveBtn').onclick = () => {
    LS.set('vp-save-' + STAGES[cur].id, Blockly.serialization.workspaces.save(ws));
    status('💾 保存しました（このブラウザの中）', 'ok');
  };
  $('loadBtn').onclick = () => {
    const data = LS.get('vp-save-' + STAGES[cur].id, null);
    if(!data){ notice('このステージでは、まだ「💾 保存」していないよ。'); return; }
    modal({ html:say('保存した プログラムを 読みこむよ。いまの ブロックは 消えるけど いい？'),
            buttons:[{ label:'やめる', value:'cancel' }, { label:'読みこむ', value:'ok', cls:'primary' }] })
      .then(r => { if(r !== 'ok') return; loading = true; ws.clear(); Blockly.serialization.workspaces.load(data, ws); loading = false; saveWorkspace(); status('📂 読みこみました', 'ok'); });
  };

  // 学習レポート（学びの記録をまとめて、印刷 →「PDFに保存」）
  VPReport.init({ stages:STAGES, chapters:CHAPTERS, theme, modal, say, cleared:() => LS.get('vp-cleared', {}),
    onOpen(){ if(world.active) stopRun(); clearTimeout(saveTimer); saveWorkspace(); setBig(false); } });
  $('reportBtn').onclick = VPReport.open;

  // せまい画面（タブレットなど）では、ミッションの欄を 3D の上に重ねず、すぐ上に出す
  const narrow = matchMedia('(max-width:1180px)');
  const placeHud = () => { const st = $('stage'), hud = $('hudTop'); st.classList.toggle('hud-out', narrow.matches); if(narrow.matches) st.before(hud); else st.prepend(hud); };
  if(narrow.addEventListener) narrow.addEventListener('change', placeHud);
  placeHud();

  // 視点と「大きく見る」
  if(view) view.onMode = m => document.querySelectorAll('.views [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === m));
  document.querySelectorAll('.views [data-view]').forEach(b => { b.onclick = () => view && view.setView(b.dataset.view); });
  function setBig(on){
    $('stageCard').classList.toggle('big', on); $('backdrop').classList.toggle('on', on);
    $('bigBtn').textContent = on ? '✕ もどす' : '⛶ 大きく';
  }
  $('bigBtn').onclick = () => setBig(!$('stageCard').classList.contains('big'));
  $('backdrop').onclick = () => setBig(false);
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && !openModal) setBig(false); });

  // ---------- センサーパネル ----------
  const bind = (rid, key) => { $(rid).oninput = () => { world.panel[key] = Number($(rid).value); }; };
  bind('rDist', 'distance'); bind('rLight', 'light'); bind('rTemp', 'temp'); bind('rMoist', 'moisture'); bind('rHour', 'hour');
  $('bPir').onclick = () => { world.panel.pir = !world.panel.pir; };
  [['bRed', 'button_red'], ['bBlue', 'button_blue']].forEach(([id, key]) => {
    const set = v => () => { world.panel[key] = v; $(id).classList.toggle('on', v); };
    $(id).onpointerdown = set(true); $(id).onpointerup = $(id).onpointerleave = set(false);
  });

  // ---------- 計測グラフ・表示の更新 ----------
  const gc = $('graph'), g = gc.getContext('2d'), hist = [], N = 300;
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  // [値, 色, 名前, ボタンなどの ON／OFF]
  const SERIES = [['distance', '--coral', 'きょり'], ['light', '--amber', '明るさ'], ['temp', '--blue', '温度'], ['moisture', '--teal', '水分'],
    ['pir', '--purple', '人', true], ['button_red', '--coral', '赤ボタン', true], ['button_blue', '--blue', '青ボタン', true]];
  let series = [], axis = [0, 100], limits = [];
  // グラフに出すのは、その課題で使うセンサーだけ。さかいめの値（目安）は点線で出す
  function setSeries(){
    const env = courseEnv(), tr = world.course.tempRange;
    series = SERIES.filter(s => env.includes(s[0]));
    axis = tr && !series.some(s => !s[3] && s[0] !== 'temp') ? tr : [0, 100];
    limits = STAGES[cur].rule.filter(r => r.s).map(r => [r.v, (SERIES.find(s => s[0] === r.s) || [])[1]]).filter(l => l[1]);
    $('legend').innerHTML = series.map(s => `<span><i style="background:var(${s[1]})"></i>${s[2]}</span>`).join('') + (limits.length ? '<span class="lim">┄ 目安</span>' : '');
  }
  function drawGraph(){
    const dpr = window.devicePixelRatio || 1, w = gc.clientWidth, h = gc.clientHeight;
    if(gc.width !== w * dpr){ gc.width = w * dpr; gc.height = h * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const pad = 22, y = v => h - 6 - (h - 12) * Math.max(0, Math.min(1, (v - axis[0]) / (axis[1] - axis[0])));
    g.strokeStyle = '#E3EAF2'; g.fillStyle = '#8A99AB'; g.font = '10px sans-serif'; g.lineWidth = 1;
    [axis[0], (axis[0] + axis[1]) / 2, axis[1]].forEach(v => { g.beginPath(); g.moveTo(pad, y(v)); g.lineTo(w, y(v)); g.stroke(); g.fillText(v, 2, y(v) + 3); });
    g.setLineDash([4, 4]); limits.forEach(([v, c]) => { g.strokeStyle = css(c); g.globalAlpha = 0.55; g.beginPath(); g.moveTo(pad, y(v)); g.lineTo(w, y(v)); g.stroke(); }); g.setLineDash([]); g.globalAlpha = 1;
    const onoff = series.filter(s => s[3]).length;
    series.forEach(([k, c, , bit]) => {                      // ON／OFF は、ON の間だけ 高くなる線
      const row = bit ? series.filter(s => s[3]).findIndex(s => s[0] === k) : 0, bh = (h - 12) / Math.max(2, onoff);
      const at = v => bit ? h - 6 - bh * row - (v ? bh * 0.75 : 1) : y(v);
      g.strokeStyle = css(c); g.lineWidth = 2; g.beginPath();
      hist.forEach((s, i) => { const x = pad + (w - pad) * i / (N - 1), py = at(s[k]); if(!i) g.moveTo(x, py); else { if(bit) g.lineTo(x, at(hist[i - 1][k])); g.lineTo(x, py); } });
      g.stroke();
    });
  }
  function setOut(id, on, text){ $(id).classList.toggle('on', on); $(id).querySelector('.v').textContent = text; }
  setInterval(() => {
    const s = world.sensors(), o = world.out, p = world.panel;
    hist.push(s); if(hist.length > N) hist.shift();
    drawGraph();
    const word = (key, v) => { const w = stateWord(key, v); return w ? '・' + w : ''; };
    $('vDist').textContent = s.distance + ' cm' + word('distance', s.distance);
    $('vLight').textContent = s.light + word('light', s.light); $('vTemp').textContent = s.temp + ' ℃' + word('temp', s.temp);
    $('rDist').value = s.distance; $('rLight').value = s.light; $('rTemp').value = p.temp;
    $('vMoist').textContent = s.moisture + word('moisture', s.moisture);
    $('vHour').textContent = s.hour + ' 時・' + (s.hour >= 6 && s.hour < 18 ? '昼間' : '夜'); $('rMoist').value = s.moisture; $('rHour').value = s.hour;
    $('bPir').classList.toggle('on', p.pir); $('bRed').classList.toggle('on', p.button_red); $('bBlue').classList.toggle('on', p.button_blue);
    setOut('oLed', o.led, o.led ? '点灯' : '消');
    setOut('oFan', o.fan, o.fan ? '回転' : '止');
    setOut('oBuz', o.buzzer, o.buzzer ? '♪' : '－');
    setOut('oPump', o.pump, o.pump ? (world.course.plant ? '水やり' : '出ている') : '止');
    setOut('o_door', o.door, o.door ? '開' : '閉');
    setOut('o_sig', o.sig !== 'off', { green:'🟢 青', red:'🔴 赤', off:'消' }[o.sig]);
    setOut('o_count', o.count !== 0, String(o.count));
    setOut('oMot', !!(o.l || o.r), Math.round(o.l) + ' / ' + Math.round(o.r));
    const t = chipText(); if($('chip').textContent !== t) $('chip').textContent = t;
  }, 100);

  // ---------- はじめ ----------
  loadWorkspace(STAGES[cur]);
  updateHud();
  setTimeout(() => Blockly.svgResize(ws), 0);
  setTeacher(teacher);                                   // 同じタブで先生モードだったら、そのまま続ける
  showStageList(true);                                   // 「はじめる」で開いたら、まず ステージ一覧
})();
