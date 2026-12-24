/* 学びの記録と学習レポート（PDF）。エネルギーシティの「学習レポート」と同じ流れ：
   自動の記録 ＋ 自分のことば ＋ ふりかえり（評価のめやす）を1つにまとめ、印刷 →「PDFに保存」
   - VPLog    : ステージごとの ちょうせん回数・お手本を見た回数・クリアしたプログラム・メモを記録（localStorage だけ。どこにも送らない）
   - VPReport : レポートの画面。open() でひらく */
(function(global){
  const KEY = 'vp-log', RKEY = 'vp-report';
  const load = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch(e){ return {}; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

  // ---------- 記録 ----------
  // { ステージ番号: { runs, demo, at, runsToClear, clearAt, time, ok:クリアしたプログラム, ng:{ json, reason }, memo } }
  // ng は、はじめてクリアする前の さいごの失敗（「直す前」としてレポートにのせる）
  function edit(id, fn){ const L = load(KEY), e = L[id] || (L[id] = { runs:0, demo:0 }); fn(e); save(KEY, L); }
  const VPLog = {
    all:() => load(KEY),
    get:id => load(KEY)[id] || { runs:0, demo:0 },
    run(id){ edit(id, e => { e.runs++; e.at = Date.now(); }); },
    demo(id){ edit(id, e => { e.demo++; }); },
    fail(id, json, reason){ edit(id, e => { if(!e.clearAt) e.ng = { json, reason }; }); },
    clear(id, json, time){ edit(id, e => { if(!e.clearAt){ e.runsToClear = e.runs; e.clearAt = Date.now(); } e.ok = json; e.time = time; }); },
    memo(id, text){ edit(id, e => { e.memo = text; }); },
    reset(){ save(KEY, {}); save(RKEY, {}); },
  };

  // ---------- 自分のことば・評価のめやす ----------
  const OPINIONS = [
    ['op1', 'プログラムを 直すとき、どんなことに 気をつけた？（どこを 見て、どう 直したか）'],
    ['op2', '身のまわりで、センサーを 使って 動いている ものは？（何を 計測して、何を 制御している？）'],
    ['op3', 'これから 作ってみたい もの・もっと 知りたい こと'],
  ];
  const RUBRIC = [
    { k:'r1', name:'プログラムの しくみ', kind:'知識・技能',
      A:'順次・反復・分岐を 目的に 合わせて 使い分け、その理由を 説明できる', B:'順次・反復・分岐を 使って プログラムを 作れる', C:'プログラムを 作るのに 助けが 必要' },
    { k:'r2', name:'計測と 制御', kind:'知識・技能',
      A:'センサーの 値と さかいめの数（目安）を 根拠に、動きを 説明できる', B:'センサーの 値を 使って、動きを かえられる', C:'センサーの 値と 動きの つながりの 説明に 助けが 必要' },
    { k:'r3', name:'ためして 直す', kind:'思考・判断・表現',
      A:'走った跡・秒数・グラフから 原因を 見つけ、よりよく 直して 説明できる', B:'うまくいかない ところを 見つけて 直せる', C:'原因を 見つけるのに 助けが 必要' },
    { k:'r4', name:'くらしと つなげる', kind:'主体的に 学習に 取り組む 態度',
      A:'学んだことを くらしの 計測・制御と 結びつけ、自分の アイデアを 理由と ともに 表している', B:'くらしの 中の 計測・制御を 見つけて 表している', C:'考えの 表し方が 十分でない' },
  ];

  let opt = null;                       // app.js から受けとるもの：{ stages, chapters, cleared(), theme, modal, say, onOpen }
  let el = null, printing = '';

  // ---------- プログラム → ブロックの絵（SVG） ----------
  // 画面の外に読むだけのブロック画面を作り、そこから絵だけを写しとる（印刷してもくっきり）
  function drawPrograms(list){
    if(!list.length) return [];
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-3000px;top:0;width:1200px;height:900px';
    document.body.appendChild(host);
    const main = Blockly.getMainWorkspace();
    const ws = Blockly.inject(host, { readOnly:true, theme:opt.theme, media:'lib/blockly/media/', renderer:'zelos' });
    const cls = [...host.querySelector('.injectionDiv').classList].filter(c => c !== 'injectionDiv').join(' ');
    const out = list.map(json => {
      try {
        ws.clear(); Blockly.serialization.workspaces.load(json, ws);
        if(Blockly.renderManagement) Blockly.renderManagement.triggerQueuedRenders(ws);
        const g = ws.getCanvas(), b = g.getBBox();
        if(!b.width) return '';
        const copy = g.cloneNode(true); copy.removeAttribute('transform');
        copy.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
        copy.querySelectorAll('[tabindex]').forEach(n => n.removeAttribute('tabindex'));
        const w = Math.ceil(b.width + 8), h = Math.ceil(b.height + 8);
        // 大きなプログラムも紙1枚に入る大きさにちぢめる
        const k = Math.min(0.62, 640 / h);
        return `<div class="rp-svg ${cls}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.x - 4} ${b.y - 4} ${w} ${h}" width="${Math.round(w * k)}" height="${Math.round(h * k)}">${new XMLSerializer().serializeToString(copy)}</svg></div>`;
      } catch(e){ console.error(e); return ''; }
    });
    ws.dispose(); host.remove();
    if(main) Blockly.common.setMainWorkspace(main);
    return out;
  }

  // ---------- レポートの中身 ----------
  const day = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  // のせられるステージ：プログラムの記録があるもの。えらんでいないときは、直してクリアしたもの → 新しいもの の順に2つ
  function candidates(L){ return opt.stages.filter(s => L[s.id] && (L[s.id].ok || L[s.id].ng)); }
  function picked(L, me){
    const c = candidates(L);
    if(me.pick) return c.filter(s => me.pick.includes(s.id));
    const rank = s => { const e = L[s.id]; return (e.ok ? 2 : 0) + (e.ok && e.ng ? 1 : 0); };
    const top = c.slice().sort((a, b) => rank(b) - rank(a) || (L[b.id].at || 0) - (L[a.id].at || 0)).slice(0, 2);
    return c.filter(s => top.includes(s));
  }
  function worksHtml(L, me){
    const items = picked(L, me);
    if(!candidates(L).length) return '<div class="rp-none">まだ 記録なし（ステージに ちょうせんすると、プログラムが ここに のこるよ）</div>';
    if(!items.length) return '<div class="rp-none">のせる ステージを えらんでね</div>';
    const jobs = [];
    items.forEach(s => { const e = L[s.id]; if(e.ng) jobs.push(e.ng.json); if(e.ok) jobs.push(e.ok); });
    const pics = drawPrograms(jobs); let i = 0;
    return items.map(s => {
      const e = L[s.id];
      const ng = e.ng ? `<div class="rp-prog ng"><b>${e.ok ? '😢 直す前' : '✏️ ちょうせん中'}</b><small>${esc(e.ng.reason)}</small>${pics[i++]}</div>` : '';
      const ok = e.ok ? `<div class="rp-prog ok"><b>🎉 クリアした プログラム</b>${pics[i++]}</div>` : '';
      return `<div class="rp-work"><h4><span>${s.id}</span>${s.title}</h4><p>ミッション：${s.mission}</p>
        <div class="rp-progs">${ng}${ng && ok ? '<i>▶</i>' : ''}${ok}</div>
        <div class="rp-q">くふうした こと・気づいた こと</div><div class="rp-ed box small" contenteditable="true" data-memo="${s.id}">${esc(e.memo)}</div></div>`;
    }).join('');
  }
  const fixedCount = L => opt.stages.filter(s => L[s.id] && L[s.id].ok && L[s.id].ng).length;   // 失敗してから 直してクリアした数
  // 評価のめやすの「記録から」の らん
  function evidence(L, me){
    const S = opt.stages, done = opt.cleared();
    const part = (label, ch) => { const list = S.filter(s => s.ch === ch); return `${label} ${list.filter(s => done[s.id]).length}/${list.length}`; };
    return {
      r1:`クリア：${part('順次', 1)}・${part('反復', 2)}・${part('分岐', 3)}`,
      r2:`クリア：${part('きょり', 4)}・${part('明るさ', 5)}・${part('植物', 6)}・${part('まち', 9)}`,
      r3:`実行 ${S.reduce((n, s) => n + (L[s.id] ? L[s.id].runs : 0), 0)}回／失敗から 直して クリア ${fixedCount(L)}ステージ`,
      r4:`クリア：${part('くらし', 7)}・${part('安全', 8)}／メモ ${S.filter(s => L[s.id] && L[s.id].memo).length}件／自分のことば ${OPINIONS.filter(([k]) => me[k]).length}/${OPINIONS.length}`,
    };
  }
  function sheetHtml(){
    const L = VPLog.all(), me = load(RKEY), done = opt.cleared(), S = opt.stages, d = new Date();
    const get = id => L[id] || { runs:0, demo:0 };
    const sum = k => S.reduce((n, s) => n + (get(s.id)[k] || 0), 0);
    const clears = list => list.filter(s => done[s.id]).length;
    const inCh = (...n) => S.filter(s => n.includes(s.ch));
    const fixed = fixedCount(L), ev = evidence(L, me);
    const row = s => { const e = get(s.id);
      return `<tr class="${done[s.id] ? 'ok' : ''}"><td><b>${s.id}</b> ${s.title}</td><td>${done[s.id] ? '✅' : e.runs ? '挑戦中' : '—'}</td>
        <td>${e.runs ? e.runs + '回' : '—'}</td><td>${e.runsToClear ? e.runsToClear + '回目' : '—'}</td><td>${e.demo ? e.demo + '回' : '—'}</td><td>${e.clearAt ? day(e.clearAt) : '—'}</td></tr>`; };
    const table = chs => `<table class="rp-tbl"><thead><tr><th>ステージ</th><th>結果</th><th>実行</th><th>クリア</th><th>お手本</th><th>日</th></tr></thead><tbody>${
      chs.map(c => `<tr class="ch"><td colspan="6">${c.n}章　${c.title}<small>${c.note}</small></td></tr>` + inCh(c.n).map(row).join('')).join('')}</tbody></table>`;
    // 左右の表の長さが だいたい同じになる章で 分ける
    const size = chs => chs.reduce((n, c) => n + 1 + inCh(c.n).length, 0), tall = i => Math.max(size(opt.chapters.slice(0, i)), size(opt.chapters.slice(i)));   // 左右の表の長い方が、いちばん短くなる章で分ける
    const half = opt.chapters.reduce((best, c, i) => tall(i) < tall(best) ? i : best, 0);
    return `<div class="rp-sheet">
      <header class="rp-hd"><div><small>バーチャル計測制御ラボ</small><h2>🔧 計測と制御 学習レポート</h2></div>
        <div class="rp-who"><span>${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日</span>${
          [['yr', '年'], ['cl', '組'], ['no', '番'], ['name', '名前']].map(([k, t]) => `<label>${k === 'name' ? t : ''}<span class="rp-ed in ${k}" contenteditable="true" data-k="${k}">${esc(me[k])}</span>${k === 'name' ? '' : t}</label>`).join('')}</div></header>
      <div class="rp-sum"><span>クリア <b>${clears(S)}</b> / ${S.length}</span><span>実行 <b>${sum('runs')}</b> 回</span><span>直して クリア <b>${fixed}</b> ステージ</span></div>
      <section><h3>📘 ステージの 記録</h3><div class="rp-two">${table(opt.chapters.slice(0, half))}${table(opt.chapters.slice(half))}</div></section>
      <section class="long"><h3>🧩 わたしの プログラム</h3>
        <div class="rp-pick"><b>のせる ステージ：</b>${candidates(L).map(s => `<button data-pick="${s.id}">${s.id}</button>`).join('') || '—'}</div>
        <div id="rpWorks"></div></section>
      <section class="long"><h3>✍️ 自分の ことばで まとめよう</h3>${OPINIONS.map(([k, h]) => `<div class="rp-op"><div class="rp-q">${h}</div><div class="rp-ed box" contenteditable="true" data-k="${k}">${esc(me[k])}</div></div>`).join('')}</section>
      <section><h3>🔎 ふりかえり（評価の めやす）<small>自分で えらぼう。右の らんは 先生が 記入</small></h3>
        <table class="rp-tbl rub"><thead><tr><th>観点</th><th>A（十分）</th><th>B（おおむね）</th><th>C（もう少し）</th><th>記録から</th><th>自分</th><th>先生</th></tr></thead><tbody>${
        RUBRIC.map(r => `<tr><td><b>${r.name}</b><small>${r.kind}</small></td><td>${r.A}</td><td>${r.B}</td><td>${r.C}</td><td class="ev" data-ev="${r.k}">${ev[r.k]}</td>
          <td class="self">${['A', 'B', 'C'].map(x => `<button data-r="${r.k}" data-v="${x}" class="${me['self_' + r.k] === x ? 'on' : ''}">${x}</button>`).join('')}</td><td class="tc"></td></tr>`).join('')}</tbody></table></section>
      <footer>この レポートの 記録は、使っている ブラウザの 中だけに 保存されています。　TAKANO tools／Open EduTech Lab</footer></div>`;
  }

  // ---------- 画面 ----------
  function renderWorks(){
    const L = VPLog.all(), me = load(RKEY), on = picked(L, me).map(s => s.id);
    el.querySelector('#rpWorks').innerHTML = worksHtml(L, me);
    el.querySelectorAll('[data-pick]').forEach(b => { b.classList.toggle('on', on.includes(b.dataset.pick)); b.setAttribute('aria-pressed', on.includes(b.dataset.pick)); });
  }
  function onInput(e){
    const t = e.target, text = t.innerText.trim();
    if(!text && t.innerHTML) t.innerHTML = '';                 // 空にしたら、案内の文字がまた出るようにする
    if(t.dataset.memo) VPLog.memo(t.dataset.memo, text);
    else if(t.dataset.k){ const me = load(RKEY); me[t.dataset.k] = text; save(RKEY, me); }
    const ev = evidence(VPLog.all(), load(RKEY));             // 書いた数を「記録から」にも すぐに出す
    el.querySelectorAll('[data-ev]').forEach(td => { td.textContent = ev[td.dataset.ev]; });
  }
  function onClick(e){
    const b = e.target.closest('button'); if(!b) return;
    if(b.dataset.pick){
      const me = load(RKEY), on = picked(VPLog.all(), me).map(s => s.id), id = b.dataset.pick;
      me.pick = on.includes(id) ? on.filter(x => x !== id) : on.concat(id);
      save(RKEY, me); renderWorks();
    } else if(b.dataset.r){
      const me = load(RKEY), k = 'self_' + b.dataset.r;
      me[k] = me[k] === b.dataset.v ? '' : b.dataset.v; save(RKEY, me);
      el.querySelectorAll(`[data-r="${b.dataset.r}"]`).forEach(x => x.classList.toggle('on', x.dataset.v === me[k]));
    }
  }
  function print(){
    // PDF のファイル名になる。名前は入れない（ページの題名はアクセス解析にも使われるため）
    const d = new Date(), p = n => String(n).padStart(2, '0');
    printing = printing || document.title;
    document.title = `学習レポート_バーチャル計測制御ラボ_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
    global.print();
  }
  global.addEventListener('afterprint', () => { if(printing){ document.title = printing; printing = ''; } });

  function askClear(){
    opt.modal({ html:opt.say('学びの 記録と、レポートに 書いた ことを ぜんぶ 消すよ。もとには もどせないけど いい？<br><small>つぎの 人が 使うときは「クリアと プログラムも 消す」を えらんでね。</small>'),
      buttons:[{ label:'やめる', value:'cancel' }, { label:'クリアと プログラムも 消す', value:'all' }, { label:'記録だけ 消す', value:'log', cls:'primary' }] })
      .then(v => {
        if(v !== 'log' && v !== 'all') return;
        VPLog.reset();
        if(v === 'all'){
          try { Object.keys(localStorage).filter(k => /^vp-(cleared$|last$|ws-|save-)/.test(k)).forEach(k => localStorage.removeItem(k)); } catch(e){}
          location.reload(); return;
        }
        close(); open();
      });
  }
  function open(){
    if(el) return;
    opt.onOpen();
    el = document.createElement('div'); el.id = 'rp';
    el.innerHTML = `<div class="rp-bar"><button class="btn" id="rpBack">◀ もどる</button><b>📝 学習レポート</b>
      <span class="rp-tip">名前と 考えを 書いてから 保存 → 送信先で <b>「PDFに保存」</b>を えらぶ</span>
      <button class="btn" id="rpClear">🗑 記録を消す</button><button class="btn primary" id="rpPrint">🖨 PDFで保存</button></div>${sheetHtml()}`;
    document.body.appendChild(el); document.body.classList.add('report-open');
    renderWorks();
    el.addEventListener('input', onInput);
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', e => e.stopPropagation());   // 文字を書いているときに、うしろのブロックが反応しないように
    // はりつけは文字だけにする
    el.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
    el.querySelector('#rpBack').onclick = close;
    el.querySelector('#rpPrint').onclick = print;
    el.querySelector('#rpClear').onclick = askClear;
    el.querySelector('#rpBack').focus();
  }
  function close(){ if(!el) return; el.remove(); el = null; document.body.classList.remove('report-open'); }

  global.VPLog = VPLog;
  global.VPReport = { init(o){ opt = o; }, open, close, isOpen:() => !!el };
})(window);
