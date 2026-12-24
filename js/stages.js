/* ステージの一覧（10章・51ステージ。あとのステージほどむずかしい）
   - talk    : はじめにチャッピーが話すこと（説明のやりとり）
   - build   : コースを作る。rng はステージが random のとき、実行するたびにちがう並びを作るための乱数
   - solution: お手本の動き。画面にはプログラムを出さず、3D の動きだけを見せる
   1マス = 60（= 30cm）、はやさ50で 1秒に1マス、その場回転は はやさ50・0.5秒で 90° */
(function(global){
  const P = VPSim.paint;

  // ---------- お手本のプログラムを書く道具（ブロックと同じ形） ----------
  const M = (l, r) => ({ type:'motor', l, r });
  const FWD = (s = 50) => M(s, s), STOP = M(0, 0), LEFT = (s = 50) => M(-s, s), RIGHT = (s = 50) => M(s, -s);
  const WAIT = v => ({ type:'wait', value:v });
  const TURN = (dir, deg = 90) => ({ type:'turn', dir, deg });   // 「左／右に90°曲がる」ブロック
  const LED = on => ({ type:'led', value:on }), FAN = on => ({ type:'fan', value:on }), BUZ = on => ({ type:'buzzer', value:on });
  const PUMP = on => ({ type:'pump', value:on });
  const DOOR = on => ({ type:'door', value:on }), SIG = c => ({ type:'signal', value:c }), COUNT = op => ({ type:'count', op });
  const FOREVER = (...a) => ({ type:'forever', actions:a });
  const REPEAT = (n, ...a) => ({ type:'repeat', times:n, actions:a });
  const UNTIL = (c, ...a) => ({ type:'until', condition:c, actions:a });
  const IF = (c, then, els = []) => ({ type:'if', branches:[{ condition:c, actions:then }], else:els });
  const S = name => ({ k:'sensor', name }), N = v => ({ k:'num', v });
  const LT = (name, v) => ({ k:'cmp', op:'<', a:S(name), b:N(v) }), GE = (name, v) => ({ k:'cmp', op:'>=', a:S(name), b:N(v) });
  const EQ = (name, v) => ({ k:'cmp', op:'==', a:S(name), b:N(v) });
  const NOT = a => ({ k:'not', a });
  const AND = (a, b) => ({ k:'and', a, b }), OR = (a, b) => ({ k:'or', a, b });
  const prog = (...actions) => ({ threads:[{ actions }] });

  // ---------- コースに置く物 ----------
  const COLORS = ['#F26B5B','#F7C744','#4D9DE0','#6CC27A','#F79A3E','#9B7FD1'];
  const tree = (x, y) => ({ kind:'tree', x:x - 12, y:y - 12, w:24, h:24 });
  const cheer = (x, y, face = 0) => ({ kind:'chappy', x:x - 12, y:y - 12, w:24, h:24, face });   // 応援するチャッピー
  const block = (x, y, w, h, height, color) => ({ kind:'block', x, y, w, h, height, color });
  const house = (x, y, w, h, color, roof) => ({ kind:'house', x, y, w, h, color, roof });
  const MAT = g => P.mat(g, '#EAF2FB', '#D5E3F2');
  const LANE = '#DCE8F6';

  // ブロックの島（4章のめいろ）：60×60 のおもちゃブロックをすきまなく並べる
  const ISLAND = [
    [0,120,60,40],[60,120,120,30],[180,120,60,62],[240,120,120,36],[360,120,60,48],[420,120,60,40],
    [0,180,120,50],[120,180,60,84],[180,180,120,34],[300,180,60,72],[360,180,120,44],
    [0,240,60,36],[60,240,120,46],[180,240,60,40],[240,240,60,58],[300,240,120,38],[420,240,60,52],
  ].map(([x, y, w, ht], i) => block(x, y, w, 60, ht, COLORS[(i * 5 + 2) % 6]));
  function mazeFloor(g){
    P.mat(g, '#EAF2FB', '#D5E3F2');
    P.checker(g, 10, 12, 90, 90, 15);
    [[300, 360, 0], [540, 210, -Math.PI / 2], [300, 60, Math.PI]].forEach(([x, y, a]) => P.arrow(g, x, y, a, 'rgba(47,111,176,.3)'));
    P.startMark(g, 60, 360, 0);
  }

  // まち（1-3）
  function townFloor(g){
    P.mat(g, '#BFE3A5');
    [[0,0,140,290],[220,0,200,100],[220,100,220,190],[520,100,80,190],[0,370,600,50]]
      .forEach(([x, y, w, h]) => P.box(g, x + 4, y + 4, w - 8, h - 8, '#E6E9EE', 10));
    P.box(g, 236, 236, 190, 46, '#BFE3A5', 10);
    g.fillStyle = '#5B6574'; g.fillRect(0, 290, 600, 80); g.fillRect(140, 0, 80, 290); g.fillRect(440, 100, 80, 190);
    g.fillStyle = '#6B7686'; g.fillRect(420, 0, 180, 100);
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 3; g.setLineDash([16, 12]);
    g.beginPath(); g.moveTo(0, 330); g.lineTo(600, 330); g.moveTo(180, 0); g.lineTo(180, 290); g.moveTo(480, 290); g.lineTo(480, 100); g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#FFFFFF';
    for(let i = 0; i < 6; i++){ g.fillRect(230, 296 + i * 12, 34, 7); g.fillRect(398, 296 + i * 12, 34, 7); }
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 3;
    [450, 510, 570].forEach(x => { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, 92); g.stroke(); });
    g.fillStyle = 'rgba(255,210,63,.35)'; g.fillRect(452, 10, 56, 80);
    g.strokeStyle = '#FFD23F'; g.lineWidth = 4; g.strokeRect(452, 10, 56, 80);
    P.label(g, 'P', 480, 50, 34, '#FFFFFF');
    P.startMark(g, 60, 330, 0);
  }

  // だ円のライン（4-2・5-4）
  const ELLIPSE = Array.from({ length:96 }, (_, i) => { const t = i / 96 * Math.PI * 2; return [300 + 220 * Math.cos(t), 210 + 140 * Math.sin(t)]; });
  function ellipseFloor(g){
    P.mat(g, '#F6F0E1', '#ECE3CC');
    g.fillStyle = '#CDEBB4'; g.beginPath(); g.ellipse(300, 210, 178, 104, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#A9DCF5'; g.beginPath(); g.ellipse(395, 245, 32, 17, -0.2, 0, Math.PI * 2); g.fill();
    P.flowers(g, 150, 140, 300, 140, 22, 3);
    P.line(g, ELLIPSE, 20, true);
    P.startMark(g, 300, 392, 0); P.label(g, 'スタート', 300, 410, 11, 'rgba(47,111,176,.75)');
  }
  const ellipseWalls = () => [house(262, 182, 76, 54, '#F6C28B', '#D9644A'), tree(200, 200), tree(400, 175),
                              tree(40, 40), tree(560, 40), tree(40, 380), tree(560, 380)];

  // くねくねライン（5-3）
  const LINE_PTS = [[300,365],[430,360],[505,328],[535,262],[525,175],[478,108],[405,78],[352,100],[300,145],
                    [248,100],[195,78],[122,108],[75,175],[65,262],[95,328],[170,360]];
  function wavyFloor(g){
    P.mat(g, '#F6F0E1', '#ECE3CC');
    // 線の内側の芝生と池（どれも明るい色なので、明るさセンサーは黒い線とまちがえない）
    const inner = P.curve(LINE_PTS.map(([x, y]) => [300 + (x - 300) * 0.8, 240 + (y - 240) * 0.74]), 24);
    g.fillStyle = '#CDEBB4'; g.beginPath(); inner.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    g.fillStyle = '#A9DCF5'; g.beginPath(); g.ellipse(410, 300, 34, 18, -0.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#E9C98F'; g.beginPath(); g.moveTo(300, 278); g.quadraticCurveTo(250, 300, 230, 330); g.lineTo(244, 333); g.quadraticCurveTo(262, 305, 308, 284); g.fill();
    P.flowers(g, 140, 175, 320, 120, 26, 1);
    P.line(g, P.curve(LINE_PTS, 24), 20, true);
    P.startMark(g, 300, 395, 0); P.label(g, 'スタート', 300, 410, 11, 'rgba(47,111,176,.75)');
  }

  // へや（3章）：script = 明るさ・人・温度を変える台本と、そのときの正しい出力
  const room = script => () => ({ room:true, floor:P.roomFloor, walls:[], script });
  // 植物の部屋（6章）：clock 時から 1秒で1時間すすむ。明るさは時刻と くもり（cloud）で決まる。
  // soil = 土の水分（start から dry／秒 でへり、ポンプで pump／秒 ふえる。min より少ない・max より多いと失敗）
  const plant = script => () => ({ room:true, plant:true, floor:P.plantFloor, walls:[], script:Object.assign({ plant:true, checks:[] }, script) });
  // くらしの場面（7〜9章）：scene は 3D の場面（scenes.js）の名前。opt.env ＝ その課題に関係するセンサー
  // はじめの値をそろえてから、台本（steps）で センサーの値を変え、checks の秒数に 出力が正しいか調べる
  const life = (scene, opt, script) => () => noTemp(Object.assign({ room:true, scene, cam:{ ty:92, top:275 }, floor:g => SCENE_FLOOR[scene](g), walls:[] }, opt,
    { script:Object.assign({}, script, { steps:[Object.assign({ light:80, temp:22, distance:100, pir:false, button_red:false, button_blue:false, moisture:20, cloud:1 }, script.steps[0]), ...script.steps.slice(1)] }) }));
  const noTemp = c => { if(c.script.cooler) delete c.script.steps[0].temp; if(c.script.bath) delete c.script.steps[0].distance; return c; };   // 冷とう庫の温度・おふろの水面は 台本ではなく 計算で変わる
  const C = (t, expect) => ({ t, expect });
  const tiles = (a, b, line) => g => { for(let y = 0; y < 420; y += 60) for(let x = 0; x < 600; x += 60){ P.box(g, x, y, 60, 60, line); P.box(g, x + 1.5, y + 1.5, 57, 57, (x + y) / 60 % 2 ? a : b); } };
  const boards = colors => g => { for(let y = 0, j = 0; y < 420; y += 30, j++) for(let x = -(j % 2) * 90, i = 0; x < 600; x += 180, i++) P.box(g, x + 1, y + 1, 178, 28, colors[(i + j) % colors.length]); };
  const grass = seed => g => { P.mat(g, '#BFE3A5'); P.flowers(g, 10, 200, 580, 210, 34, seed); };
  const road = g => { P.mat(g, '#BFE3A5'); P.box(g, 0, 150, 600, 200, '#E3E7EC'); P.box(g, 0, 178, 600, 144, '#5B6574'); g.strokeStyle = '#FFFFFF'; g.lineWidth = 4; g.setLineDash([24, 18]); g.beginPath(); g.moveTo(0, 250); g.lineTo(600, 250); g.stroke(); g.setLineDash([]); };
  const kitchen = tiles('#F4EFE6', '#E7DECF', '#D3C8B6');
  const SCENE_FLOOR = {
    chime(g){ grass(3)(g); P.path(g, [[300, 420], [300, 90]], 110, '#E5D9C3'); },
    tap:tiles('#EAF4F8', '#DCEBF2', '#C4D8E2'), noodle:kitchen, fridge:kitchen, fire:kitchen,
    aircon:g => P.roomFloor(g), pet:g => P.roomFloor(g),
    alarm:boards(['#C9A27C', '#D1AB86', '#C39A72']), corridor:boards(['#B98A5E', '#C29468', '#B08256']), toilet:tiles('#E9F3EE', '#D8E9E1', '#BFD4CA'),
    curtain:boards(['#E3C79C', '#EACFA8', '#DDBF92']), bath:tiles('#DCEFF5', '#CCE5EE', '#AFCFDC'),
    home:boards(['#E8D2AE', '#EED9B8', '#E2CAA3']), guard:boards(['#C9A27C', '#D1AB86', '#C39A72']), safe:tiles('#E3E8EE', '#D7DDE5', '#BCC6D1'),
    heat(g){ P.mat(g, '#E9D3A6'); g.strokeStyle = '#FFFFFF'; g.lineWidth = 6; g.beginPath(); g.ellipse(300, 230, 250, 140, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(300, 230, 190, 95, 0, 0, Math.PI * 2); g.stroke(); },
    river:grass(5),
    security(g){ grass(3)(g); P.path(g, [[300, 420], [300, 90]], 110, '#E5D9C3'); },
    laundry:tiles('#DCE3EA', '#D2DAE3', '#B8C3CF'),
    parking(g){ P.mat(g, '#7A8493'); g.strokeStyle = '#FFFFFF'; g.lineWidth = 6; [210, 400].forEach(x => { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 330); g.stroke(); }); },
    street:road,
    freezer:tiles('#F4F7FA', '#E6ECF2', '#CBD5DF'),
    shop(g){ P.mat(g, '#D9DEE5'); P.grid(g, '#C5CCD6'); P.path(g, [[300, 420], [300, 120]], 150, '#F0E4CF'); },
    crossing(g){ road(g); P.crosswalk(g, 250, 178, 100, 144); },
    railway(g){ P.mat(g, '#BFE3A5'); P.box(g, 230, 0, 140, 420, '#5B6574'); P.box(g, 234, 0, 4, 420, '#FFFFFF'); P.box(g, 362, 0, 4, 420, '#FFFFFF'); P.box(g, 0, 120, 600, 90, '#B9AFA2'); },
    carpark(g){ P.mat(g, '#7A8493'); g.strokeStyle = '#FFFFFF'; g.lineWidth = 5; [150, 250, 350, 450].forEach(x => { g.beginPath(); g.moveTo(x, 50); g.lineTo(x, 190); g.stroke(); });
      P.label(g, '入口', 70, 385, 26, '#FFFFFF'); P.label(g, '出口', 530, 385, 26, '#FFFFFF'); P.arrow(g, 70, 335, -Math.PI / 2, '#FFFFFF'); P.arrow(g, 530, 335, Math.PI / 2, '#FFFFFF'); },
  };
  // おそうじロボットの部屋・レストラン（10章）
  const homeFloor = g => { boards(['#EAD2AC', '#F0DAB8', '#E5CBA2'])(g); P.box(g, 400, 220, 130, 110, '#CFE6F5', 16); P.startMark(g, 70, 350, 0); };
  const SERVE = [[40, 352], [150, 352], [260, 350], [360, 345], [440, 328], [496, 292], [518, 240], [520, 180], [520, 120]];
  const restaurantFloor = g => { tiles('#FBF3E4', '#F6EAD4', '#EBDCC0')(g); P.line(g, SERVE.flatMap((p, i) => i ? [0.25, 0.5, 0.75, 1].map(k => { const q = SERVE[i - 1]; return [q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k]; }) : [p]), 20); P.label(g, 'ちゅうぼう', 40, 310, 13, '#9A7B4F'); };
  const DAYTIME = AND(GE('hour', 6), LT('hour', 18));

  const CHAPTERS = [
    { n:1, title:'じゅんばんに動かそう', note:'順次' },
    { n:2, title:'くりかえしで動かそう', note:'反復' },
    { n:3, title:'へやをかしこくしよう', note:'センサーで判断（分岐）' },
    { n:4, title:'きょりセンサーで止まろう', note:'計測と制御' },
    { n:5, title:'明るさセンサーで走ろう', note:'ライントレース' },
    { n:6, title:'植物をそだてよう', note:'時刻・土の水分センサー' },
    { n:7, title:'くらしを便利にしよう', note:'家の中の計測・制御' },
    { n:8, title:'安全を守ろう', note:'災害・防犯の計測・制御' },
    { n:9, title:'まち・お店ではたらくしくみ', note:'信号・ドア・カウント' },
    { n:10, title:'はたらくロボット', note:'センサーの組み合わせ' },
  ];

  const STAGES = [
    // ===== 1章 順次 =====
    { id:'1-1', ch:1, stars:1, title:'まっすぐ進もう',
      mission:'まっすぐ進んで、光っているゴールの中で止まろう',
      talk:['こんにちは！ ぼくはチャッピー。きょうは ぼくが ロボットカーに へんしんするよ！',
            'さいしょは、まっすぐ進んで、光っている ゴールの中で 止まってみよう。',
            'ゴールの中で「止まる」ところまで できたら クリア！ まずは お手本を 見てね。'],
      hint:'「前にすすむ」「待つ」「止まる」を じゅんばんに ならべよう。はやさ50だと 1秒で 1マス（30cm）進むよ。',
      build:() => ({
        floor(g){ MAT(g); P.box(g, 40, 168, 520, 84, LANE, 14); P.arrow(g, 230, 210, 0, 'rgba(47,111,176,.28)'); P.startMark(g, 90, 210, 0); },
        start:{ x:90, y:210, a:0 }, goal:{ x:350, y:172, w:80, h:76, park:true, flag:[442, 166] },
        walls:[tree(40, 40), tree(560, 40), tree(40, 380), tree(560, 380), tree(300, 70), cheer(470, 330, -0.3)],
      }),
      solution:prog(FWD(), WAIT(5), STOP) },

    { id:'1-2', ch:1, stars:1, title:'曲がってみよう',
      mission:'角を左に曲がって、ゴールの中で止まろう',
      talk:['つぎは 曲がる練習だよ。',
            '曲がるときは「左に 90° 曲がる」ブロックを 使うと かんたんだよ。',
            '進む → 曲がる → 進む → 止まる。じゅんばんが だいじだよ！'],
      hint:'まず 何マス 進んだら 曲がるか 数えよう。曲がったあとも、ゴールまで 何マスか 数えてね。',
      build:() => ({
        floor(g){
          MAT(g); P.box(g, 50, 290, 322, 82, LANE, 14); P.box(g, 290, 108, 82, 264, LANE, 14);
          P.arrow(g, 200, 330, 0, 'rgba(47,111,176,.28)'); P.arrow(g, 330, 240, -Math.PI / 2, 'rgba(47,111,176,.28)'); P.startMark(g, 90, 330, 0);
        },
        start:{ x:90, y:330, a:0 }, goal:{ x:290, y:110, w:80, h:80, park:true, flag:[382, 108] },
        walls:[block(412, 292, 60, 78, 42, COLORS[0]), block(472, 292, 60, 78, 58, COLORS[2]),
               tree(60, 60), tree(540, 60), tree(160, 190), tree(520, 200), cheer(450, 150, -0.3)],
      }),
      solution:prog(FWD(), WAIT(4), TURN('left'), FWD(), WAIT(3), STOP) },

    { id:'1-3', ch:1, stars:2, title:'ちゅう車場に止めよう',
      mission:'道路を走って、光っているちゅう車場（P）に止めよう',
      talk:['ここは まち！ 道路を 走って、ちゅう車場（P）まで 行こう。',
            '道路から はみ出すと、建物に ぶつかっちゃうよ。',
            'どこで 曲がるか、マスを 数えて 考えてみよう。'],
      hint:'道路の 白い点線の 長さを 目安に、マスを 数えよう。1マス = はやさ50で 1秒。',
      build:() => ({
        floor:townFloor, cam:{ theta:-0.55, phi:0.92, ty:10, top:165 },
        start:{ x:60, y:330, a:0 }, goal:{ x:450, y:15, w:60, h:80, park:true, flag:[505, 10] },
        walls:[
          house(20, 20, 92, 66, '#F6C28B', '#D9644A'), house(20, 132, 92, 66, '#A7D3F2', '#3E7CB1'),
          { kind:'building', x:240, y:18, w:90, h:74, height:150, color:'#DCE7F2', accent:'#4D7FB8' },
          { kind:'building', x:346, y:18, w:66, h:74, height:86, color:'#F3E2C7', accent:'#D9644A' },
          { kind:'building', x:236, y:122, w:190, h:96, height:62, color:'#F7F3EA', accent:'#6CC27A' },
          { kind:'building', x:530, y:116, w:60, h:160, height:96, color:'#C9E6C1', accent:'#3F8F5A' },
          { kind:'car', x:522, y:24, w:36, h:58, color:'#E8604C' },
          { kind:'chappy', x:574, y:40, w:22, h:24, face:-0.5 },
          { kind:'signal', x:224, y:274, w:10, h:10 }, { kind:'signal', x:426, y:274, w:10, h:10 },
          tree(70, 240), tree(122, 110), tree(258, 258), tree(300, 258), tree(342, 258), tree(400, 258),
          tree(40, 396), tree(160, 396), tree(280, 396), tree(400, 396), tree(520, 396)],
      }),
      solution:prog(FWD(), WAIT(7), TURN('left'), FWD(), WAIT(4.5), STOP) },

    { id:'1-4', ch:1, stars:2, title:'くねくね道',
      mission:'くねくね道を通って、ゴールの中で止まろう',
      talk:['くねくね道に ちょうせん！ 右にも 左にも 曲がるよ。',
            '「左に 90°」と「右に 90°」を まちがえないようにね。',
            '長い プログラムに なるけど、一つずつ たしかめれば だいじょうぶ！'],
      hint:'曲がり角は 3つ。それぞれ 右か左か、その前に 何マス 進むかを 書き出してみよう。',
      build:() => ({
        floor(g){
          P.mat(g, '#C5E6AE'); P.flowers(g, 20, 20, 560, 380, 40, 7);
          P.path(g, [[20, 360], [300, 360], [300, 180], [480, 180], [480, 16]], 80, '#EDE3CC', '#FFFFFF');
          P.startMark(g, 60, 360, 0);
        },
        start:{ x:60, y:360, a:0 }, goal:{ x:440, y:22, w:80, h:76, park:true, flag:[528, 24] },
        walls:[house(60, 40, 96, 70, '#F6C28B', '#D9644A'), house(360, 240, 80, 68, '#A7D3F2', '#3E7CB1'),
               tree(150, 270), tree(215, 250), tree(550, 260), tree(380, 90), tree(560, 130), tree(40, 250), tree(250, 60),
               cheer(565, 45, -0.4)],
      }),
      solution:prog(FWD(), WAIT(4), TURN('left'), FWD(), WAIT(3), TURN('right'), FWD(), WAIT(3), TURN('left'), FWD(), WAIT(2), STOP) },

    // ===== 2章 反復 =====
    { id:'2-1', ch:2, stars:2, title:'池のまわりを1周',
      mission:'①②③を じゅんばんに通って、スタートにもどって止まろう',
      talk:['池のまわりを ぐるっと 1周しよう！ ①②③を じゅんばんに 通って、スタートに もどってきてね。',
            '「進む」と「曲がる」を 4回 ならべても できるけど…',
            '「くりかえし」を 使うと、同じ動きを まとめて 書けるよ！'],
      hint:'1辺の 動きは どれも 同じ。「くりかえし」の 回数と、中に入れる 動きを 考えよう。',
      build:() => ({
        floor(g){
          P.mat(g, '#F1ECE2', '#E4DCCB');
          g.strokeStyle = 'rgba(47,111,176,.28)'; g.lineWidth = 3; g.setLineDash([10, 10]); g.strokeRect(150, 90, 240, 240); g.setLineDash([]);
          P.flowers(g, 430, 60, 150, 300, 16, 5); P.startMark(g, 150, 330, 0);
        },
        start:{ x:150, y:330, a:0 }, goal:{ x:110, y:290, w:80, h:80, park:true },
        checkpoints:[{ x:390, y:330, r:36 }, { x:390, y:90, r:36 }, { x:150, y:90, r:36 }],
        walls:[{ kind:'pond', x:215, y:150, w:110, h:120 }, tree(40, 40), tree(560, 40), tree(40, 380), tree(560, 380),
               tree(500, 210), cheer(480, 395, -0.3)],
      }),
      solution:prog(REPEAT(4, FWD(), WAIT(4), TURN('left')), STOP) },

    { id:'2-2', ch:2, stars:3, title:'階段をのぼろう',
      mission:'階段のような道をのぼって、ゴールの中で止まろう',
      talk:['こんどは 階段みたいな 道。のぼって ゴールまで 行こう！',
            'よく見ると、同じ形が くりかえし 出てくるね。',
            'どの動きが くりかえされて いるかな？ 見つけられたら かんたんだよ。'],
      hint:'階段の「1段分」の 動きを 考えて、それを 何回 くりかえすか 数えよう。',
      build:() => ({
        floor(g){
          MAT(g);
          P.path(g, [[30, 390], [180, 390], [180, 330], [300, 330], [300, 270], [420, 270], [420, 210], [540, 210], [540, 150]], 76, LANE);
          P.startMark(g, 60, 390, 0);
        },
        cam:{ top:110 },
        start:{ x:60, y:390, a:0 }, goal:{ x:500, y:110, w:80, h:80, park:true },
        walls:[block(40, 220, 100, 130, 40, COLORS[3]), block(140, 160, 120, 130, 60, COLORS[2]),
               block(260, 100, 120, 130, 80, COLORS[5]), block(380, 40, 120, 130, 100, COLORS[0]),
               block(220, 370, 80, 50, 30, COLORS[1]), block(340, 310, 80, 110, 50, COLORS[4]), block(460, 250, 80, 170, 70, COLORS[3]),
               cheer(575, 60, -0.5)],
      }),
      solution:prog(REPEAT(4, FWD(), WAIT(2), TURN('left'), FWD(), WAIT(1), TURN('right')), STOP) },

    // ===== 3章 へや（分岐） =====
    { id:'3-1', ch:3, stars:2, title:'自動ライト',
      mission:'暗くなったら明かりをつけ、明るくなったら消そう（実行すると明るさが自動でかわるよ）',
      talk:['ここは ぼくの へや。だんだん 暗く なってきたよ…',
            '暗くなったら 明かりを つけて、明るくなったら 消す。そんな かしこい ライトを 作りたいな！',
            '「明るさ」センサーの 値を「もし」で くらべてみよう。実行すると、明るさが 自動で かわって テストするよ。'],
      hint:'「ずっと」の中に「もし〜なら／そうでなければ」を 入れて、明るさの 値で LED を 切りかえよう。',
      build:room({ end:13.5,
        steps:[{ t:0, light:80, pir:true, temp:22 }, { t:3, light:15 }, { t:7, light:85 }, { t:10, light:10 }],
        checks:[{ t:2.5, expect:{ led:false } }, { t:6, expect:{ led:true } }, { t:9.5, expect:{ led:false } }, { t:13, expect:{ led:true } }] }),
      solution:prog(FOREVER(IF(LT('light', 30), [LED(true)], [LED(false)]))) },

    { id:'3-2', ch:3, stars:2, title:'自動ファン',
      mission:'28℃以上になったらファンを回し、すずしくなったら止めよう（自動テスト）',
      talk:['あつい日は ファンを 回したいな。',
            '温度が 28℃ 以上に なったら ファンを 回して、すずしくなったら 止めよう。',
            '温度センサーの 値を くらべてみよう！'],
      hint:'「〜以上」は「≧」で くらべるよ。',
      build:room({ end:13.5,
        steps:[{ t:0, light:80, pir:true, temp:22 }, { t:3, temp:31 }, { t:7, temp:24 }, { t:10, temp:33 }],
        checks:[{ t:2.5, expect:{ fan:false } }, { t:6, expect:{ fan:true } }, { t:9.5, expect:{ fan:false } }, { t:13, expect:{ fan:true } }] }),
      solution:prog(FOREVER(IF(GE('temp', 28), [FAN(true)], [FAN(false)]))) },

    { id:'3-3', ch:3, stars:3, title:'人がいるときだけ',
      mission:'暗くて人がいるときだけ明かりをつけよう（自動テスト）',
      talk:['明かりが つけっぱなしだと もったいないね。',
            'だれも いないときは、暗くても 明かりを 消したいな。',
            '「暗い」と「人がいる」の 両方が そろったときだけ つけよう。「かつ」を 使うよ！'],
      hint:'「かつ」ブロックの 左右に、明るさの くらべと「人がいる」を 入れよう。',
      build:room({ end:14.5,
        steps:[{ t:0, light:80, pir:true, temp:22 }, { t:3, light:15 }, { t:6, pir:false }, { t:9, light:80 }, { t:11, light:12, pir:true }],
        checks:[{ t:2.5, expect:{ led:false } }, { t:5.5, expect:{ led:true } }, { t:8.5, expect:{ led:false } },
                { t:10.5, expect:{ led:false } }, { t:14, expect:{ led:true } }] }),
      solution:prog(FOREVER(IF(AND(LT('light', 30), S('pir')), [LED(true)], [LED(false)]))) },

    { id:'3-4', ch:3, stars:3, title:'スマートルーム',
      mission:'明かり・ファン・ブザー（35℃以上で鳴らす）を全部じどうで動かそう（自動テスト）',
      talk:['へやを まるごと かしこくしよう！',
            '暗くて 人がいたら 明かり、28℃ 以上で ファン。35℃ 以上は あぶないから ブザーで 知らせてね。',
            '「もし」を 3つ ならべると できるかも！'],
      hint:'明かり・ファン・ブザーは それぞれ べつの「もし」で 決められるよ。3つとも「ずっと」の中に 入れよう。',
      build:room({ end:15,
        steps:[{ t:0, light:80, pir:true, temp:24 }, { t:3, light:15 }, { t:6, temp:31 }, { t:9, pir:false, temp:36 }, { t:12, light:80, temp:25 }],
        checks:[{ t:2.5, expect:{ led:false, fan:false, buzzer:false } }, { t:5.5, expect:{ led:true, fan:false, buzzer:false } },
                { t:8.5, expect:{ led:true, fan:true, buzzer:false } }, { t:11.5, expect:{ led:false, fan:true, buzzer:true } },
                { t:14.5, expect:{ led:false, fan:false, buzzer:false } }] }),
      solution:prog(FOREVER(
        IF(AND(LT('light', 30), S('pir')), [LED(true)], [LED(false)]),
        IF(GE('temp', 28), [FAN(true)], [FAN(false)]),
        IF(GE('temp', 35), [BUZ(true)], [BUZ(false)]))) },

    // ===== 4章 きょりセンサー =====
    { id:'4-1', ch:4, stars:3, title:'かべの手前で止まろう', random:true, demoSeed:3,
      mission:'かべにぶつからずに、かべの手前（光っているところ）で止まろう 🎲かべの場所は毎回かわる',
      talk:['かべの 手前で ピタッと 止まろう！',
            'でも、かべの 場所は 実行するたびに かわるよ。時間で 止めるのは むずかしいね。',
            '距離センサーで かべまでの きょりを 測って、近くなったら 止まろう。かべに ぶつかったら アウトだよ！'],
      hint:'「〜になるまで くりかえす」を 使うと、きょりが 小さくなるまで 進みつづけられるよ。',
      build(rng){
        const X = 330 + Math.floor(rng() * 8) * 25;
        return {
          floor(g){ MAT(g); P.box(g, 30, 168, 560, 84, LANE, 14); P.startMark(g, 60, 210, 0); },
          start:{ x:60, y:210, a:0 }, goal:{ x:X - 62, y:172, w:41, h:76, park:true }, noBump:true,
          walls:[block(X, 120, 60, 90, 70, COLORS[0]), block(X, 210, 60, 90, 70, COLORS[4]),
                 tree(40, 40), tree(40, 380), tree(200, 60), tree(220, 370), cheer(560, 390, -0.5)],
        };
      },
      solution:prog(UNTIL(LT('distance', 10), FWD()), STOP) },

    { id:'4-2', ch:4, stars:3, title:'ブロックのめいろ',
      mission:'ブロックにぶつからないように走って、旗のゴールまで行こう',
      talk:['ブロックの めいろ！ かべに 近づいたら 曲がって、旗の ゴールまで 行こう。',
            '曲がり角を ぜんぶ 時間で 決めなくても、距離センサーを 使えば 同じ動きの くりかえしで 行けるよ。',
            'ぶつかったら アウト！'],
      hint:'「ずっと」の中で、きょりが 近いときと 遠いときで 動きを かえよう。曲がる向きは いつも 同じで だいじょうぶ。',
      build:() => ({
        floor:mazeFloor, start:{ x:60, y:360, a:0 }, goal:{ x:0, y:0, w:110, h:120, flag:[28, 28] }, noBump:true,
        walls:ISLAND.concat([cheer(28, 96, 0.9)]),
      }),
      solution:prog(FOREVER(IF(LT('distance', 15), [TURN('left')], [FWD(80)]))) },

    { id:'4-3', ch:4, stars:4, title:'横断歩道のチャッピー',
      mission:'横断歩道をわたるチャッピーにぶつからないように進み、通行止めの手前で止まろう',
      talk:['あっ、横断歩道で ぼくの 友だちの チャッピーが わたろうと してる！',
            'チャッピーが 前に いるときは 止まって、いなくなったら 進もう。ぶつかったら いたいよ〜。',
            '道の さいごは 通行止め。そこでも ちゃんと 止まってね！'],
      hint:'前に 何かが 近いときは 止まる、そうでなければ 進む。これを ずっと くりかえそう。',
      build:() => ({
        floor(g){
          P.mat(g, '#C5E6AE'); P.flowers(g, 20, 330, 560, 80, 20, 4);
          P.box(g, 0, 108, 600, 42, '#E6E9EE'); P.box(g, 0, 270, 600, 42, '#E6E9EE');
          P.box(g, 0, 150, 600, 120, '#5B6574'); P.box(g, 0, 154, 600, 3, '#FFFFFF'); P.box(g, 0, 263, 600, 3, '#FFFFFF');
          P.crosswalk(g, 280, 150, 40, 120); P.startMark(g, 60, 210, 0);
        },
        start:{ x:60, y:210, a:0 }, goal:{ x:470, y:175, w:72, h:70, park:true, flag:[548, 160] },
        walls:[{ kind:'barrier', x:562, y:150, w:38, h:120 },
               house(40, 16, 92, 70, '#F6C28B', '#D9644A'), house(420, 16, 92, 70, '#A7D3F2', '#3E7CB1'),
               { kind:'building', x:400, y:330, w:110, h:72, height:70, color:'#F3E2C7', accent:'#D9644A' },
               tree(230, 60), tree(330, 60), tree(200, 365), tree(540, 365), tree(60, 360)],
        movers:[{ a:[300, 128], b:[300, 292], speed:28, pause:2.5, meet:{ x:300, y:210, gap:90, stay:2.2 }, yieldDist:110 }],
      }),
      solution:prog(FOREVER(IF(LT('distance', 20), [STOP], [FWD()]))) },

    { id:'4-4', ch:4, stars:4, title:'かべ？それともチャッピー？',
      mission:'チャッピーにも かべにも ぶつからずに進み、旗の前のかべの手前で止まろう',
      talk:['むずかしい めいろだよ！ めいろの中を チャッピーが 横切るんだ。',
            '前に 何かあるとき、それが かべなのか チャッピーなのか、どうやって 見分ける？',
            'ヒント：チャッピーは 少し 待つと いなくなるけど、かべは ずっと そこに あるよね。さいごは 旗の前の かべの 手前で 止まってね。'],
      hint:'止まって 少し 待ってから、もう一度 きょりを 測ってみよう。まだ 近ければ、それは かべだよ。',
      build:() => ({
        floor:mazeFloor, start:{ x:60, y:360, a:0 }, goal:{ x:30, y:22, w:72, h:76, park:true, flag:[14, 14] }, noBump:true,
        walls:ISLAND,
        movers:[{ a:[300, 314], b:[300, 406], speed:34, pause:2.5, meet:{ x:300, y:360, gap:70 }, yieldDist:120 },
                { a:[250, 106], b:[250, 14], speed:34, pause:2.5, meet:{ x:250, y:60, gap:70 }, yieldDist:120 }],
      }),
      solution:prog(FOREVER(IF(LT('distance', 20),
        [STOP, WAIT(2), IF(LT('distance', 20), [TURN('left')])],
        [FWD(60)]))) },

    // ===== 5章 明るさセンサー =====
    { id:'5-1', ch:5, stars:3, title:'黒い線で止まろう', random:true, demoSeed:5,
      mission:'黒い「とまれ」の線の上で止まろう 🎲線の場所は毎回かわる',
      talk:['明るさセンサーは、車の 前の下に ある 赤い光の ところで、床の 明るさを 測っているよ。',
            '黒い「とまれ」の 線の上だと、明るさの 値が 小さく なるんだ。',
            '線の 場所は 毎回 かわるよ。明るさセンサーで 線を 見つけて 止まろう！'],
      hint:'明るさが 小さく（黒く）なるまで 進みつづけよう。',
      build(rng){
        const X = 300 + Math.floor(rng() * 9) * 25;
        return {
          floor(g){
            P.mat(g, '#C5E6AE'); P.flowers(g, 20, 20, 560, 110, 16, 2); P.flowers(g, 20, 300, 560, 110, 16, 6);
            P.box(g, 0, 150, 600, 120, '#EFE4CC'); P.box(g, 0, 150, 600, 4, '#FFFFFF'); P.box(g, 0, 266, 600, 4, '#FFFFFF');
            P.box(g, X - 8, 150, 16, 120, '#141414'); P.label(g, 'とまれ', X, 132, 16, '#E8604C');
            P.startMark(g, 60, 210, 0);
          },
          start:{ x:60, y:210, a:0 }, goal:{ x:X - 46, y:172, w:56, h:76, park:true },
          walls:[tree(100, 80), tree(250, 70), tree(540, 60), tree(150, 340), tree(330, 350), tree(500, 350), cheer(X + 60, 300, -0.4)],
        };
      },
      solution:prog(UNTIL(LT('light', 50), FWD()), STOP) },

    { id:'5-2', ch:5, stars:3, title:'ライントレース（だ円）',
      mission:'黒い線にそって走り、コースを1周しよう',
      talk:['いよいよ ライントレース！ 黒い線に そって 1周しよう。',
            'センサーが 黒い線の 上なら 少し 右へ、白い床なら 少し 左へ…',
            'ジグザグ しながら 線の ふちを たどるのが コツだよ！'],
      hint:'左右の モーターの はやさを かえると、カーブしながら 進めるよ（「左モーター ○ 右モーター ○」ブロック）。',
      build:() => ({ floor:ellipseFloor, start:{ x:300, y:350, a:0 }, lap:{ cx:300, cy:210, need:1 },
                     walls:ellipseWalls().concat([cheer(90, 385, 0.4)]) }),
      solution:prog(FOREVER(IF(LT('light', 50), [M(80, 20)], [M(20, 80)]))) },

    { id:'5-3', ch:5, stars:4, title:'ライントレース（くねくね）',
      mission:'くねくねの線にそって走り、コースを1周しよう',
      talk:['くねくね コースに ちょうせん！ くぼんだ ところでは 反対向きに 曲がるよ。',
            'さっきの プログラムで うまく いくかな？ だめなら はやさを 調整してみよう。'],
      hint:'カーブが きつい ところで 線から はずれるなら、はやさを 下げたり、左右の 差を 大きく したり してみよう。',
      build:() => ({ floor:wavyFloor, start:{ x:300, y:365, a:0 }, lap:{ cx:300, cy:240, need:1 },
        walls:[house(258, 215, 84, 58, '#F6C28B', '#D9644A'), tree(175, 240), tree(425, 240), tree(210, 300), tree(390, 300),
               tree(35, 35), tree(565, 35), tree(35, 385), tree(565, 385), cheer(300, 40, 0)] }),
      solution:prog(FOREVER(IF(LT('light', 50), [M(80, 20)], [M(20, 80)]))) },

    { id:'5-4', ch:5, stars:5, title:'線の上のチャッピー',
      mission:'線にそって1周しよう。とちゅうで横切るチャッピーにぶつからないでね',
      talk:['さいごの ステージ！ ライントレースの コースを チャッピーが 横切るよ。',
            '線に そって 走りながら、前に チャッピーが いたら 止まって 待とう。',
            '明るさセンサーと 距離センサー、2つの センサーを 使いこなせるかな？'],
      hint:'まず きょりを 調べて、近ければ 止まる。そうでなければ、ライントレースの 動きを しよう。',
      build:() => ({ floor:ellipseFloor, start:{ x:300, y:350, a:0 }, lap:{ cx:300, cy:210, need:1 }, walls:ellipseWalls(),
        movers:[{ a:[440, 210], b:[588, 210], speed:30, pause:3, meet:{ x:536, y:210, gap:80, stay:1.5 }, yieldDist:120 }] }),
      solution:prog(FOREVER(IF(LT('distance', 20), [STOP], [IF(LT('light', 50), [M(80, 20)], [M(20, 80)])]))) },

    // ===== 6章 植物（時刻・土の水分） 1秒 ＝ 1時間 =====
    { id:'6-1', ch:6, stars:2, title:'暗くなったら植物ライト',
      mission:'暗くなったら植物ライト（LED）をつけ、明るくなったら消そう（1秒で1時間すすむよ）',
      talk:['ここは ぼくの 植物の へや。トマトを そだてて いるんだ！',
            '植物は 光が ないと そだたないよ。くもって 暗くなったら、植物ライト（LED）で 光を あげたいな。',
            'この へやは 1秒で 1時間 すすむよ。朝8時から 夜10時まで、明るさが どう かわるか 見ていてね。'],
      hint:'3章の「自動ライト」と 同じ考え方だよ。「明るさ」が 30より 小さいときに LED を つけよう。',
      build:plant({ clock:8, end:14,
        steps:[{ t:0, temp:24, cloud:1 }, { t:3, cloud:0.25 }, { t:6, cloud:1 }],
        checks:[{ t:2.5, expect:{ led:false } }, { t:4.5, expect:{ led:true } }, { t:7.5, expect:{ led:false } }, { t:12.5, expect:{ led:true } }] }),
      solution:prog(FOREVER(IF(LT('light', 30), [LED(true)], [LED(false)]))) },

    { id:'6-2', ch:6, stars:3, title:'土がかわいたら水やり',
      mission:'土の水分が少なくなったら水やりポンプを動かそう。水が少なすぎても 多すぎても だめだよ（朝6時〜夜0時）',
      talk:['お昼は あつくて、土が どんどん かわいて いくよ。',
            '「土の水分」センサーで しめりぐあいを 測って、かわいたら ポンプで 水を あげよう。',
            'でも、水を あげすぎると 根が くさっちゃう！ 水分が もどったら ポンプを 止めてね。'],
      hint:'「もし 土の水分 ＜ 30 なら ポンプを動かす、そうでなければ 止める」を「ずっと」で くりかえそう。',
      build:plant({ clock:6, end:18,
        soil:{ start:60, dry:3, pump:12, min:15, max:95 },
        steps:[{ t:0, temp:24 }, { t:5, temp:29, dry:5 }, { t:11, temp:25, dry:3 }] }),
      solution:prog(FOREVER(IF(LT('moisture', 30), [PUMP(true)], [PUMP(false)]))) },

    { id:'6-3', ch:6, stars:3, title:'朝と夕方に水やり',
      mission:'毎日 朝7時と 夕方5時（17時）の 1時間だけ、水やりポンプを動かそう（朝5時〜夜1時）',
      talk:['植物の 水やりは、すずしい 朝と 夕方が いいんだって。',
            '「時刻」センサーを 使えば、決まった 時間に 水やりが できるよ。',
            '朝7時と 夕方17時の あいだだけ ポンプを 動かそう。ほかの 時間は 止めておいてね。'],
      hint:'「時刻 ＝ 7」または「時刻 ＝ 17」のときに ポンプを 動かそう。「または」ブロックを 使うよ。',
      build:plant({ clock:5, end:20,
        soil:{ start:50, dry:2.5, pump:14, min:15, max:95 },
        steps:[{ t:0, temp:23 }],
        checks:[{ t:1.5, expect:{ pump:false } }, { t:2.5, expect:{ pump:true } }, { t:3.5, expect:{ pump:false } },
                { t:12.5, expect:{ pump:true } }, { t:13.5, expect:{ pump:false } }] }),
      solution:prog(FOREVER(IF(OR(EQ('hour', 7), EQ('hour', 17)), [PUMP(true)], [PUMP(false)]))) },

    { id:'6-4', ch:6, stars:4, title:'くもりの日はライトでおぎなう',
      mission:'昼間（6時〜17時台）に くもって暗いときだけ 植物ライトをつけよう。夜は 植物も 休むので 消しておこう',
      talk:['植物も 夜は ねむって 休むんだ。夜じゅう 光を あてると つかれちゃう。',
            'だから、ライトを つけるのは「昼間なのに くもって 暗いとき」だけに したいな。',
            '「明るさ」と「時刻」、2つの センサーを 組み合わせて 考えてみよう！'],
      hint:'「明るさ ＜ 30」かつ「時刻 ≧ 6」かつ「時刻 ＜ 18」。「かつ」を 2つ 使うと 3つの 条件を つなげられるよ。',
      build:plant({ clock:4, end:21, rest:true,
        steps:[{ t:0, temp:22, cloud:1 }, { t:5, cloud:0.25 }, { t:8, cloud:1 }, { t:11, cloud:0.2 }, { t:13, cloud:1 }],
        checks:[{ t:1.5, expect:{ led:false } }, { t:3.5, expect:{ led:false } }, { t:6.5, expect:{ led:true } }, { t:9.5, expect:{ led:false } },
                { t:12.5, expect:{ led:true } }, { t:15.5, expect:{ led:false } }, { t:19.5, expect:{ led:false } }] }),
      solution:prog(FOREVER(IF(AND(LT('light', 30), DAYTIME), [LED(true)], [LED(false)]))) },

    { id:'6-5', ch:6, stars:5, title:'全自動ビニールハウス',
      mission:'水やり（水分30未満）・植物ライト（昼間に暗いとき）・ファン（30℃以上）を、ぜんぶ じどうで 動かそう',
      talk:['いよいよ さいごの ステージ！ ぼくの へやを 全自動の ビニールハウスに しよう。',
            '土が かわいたら 水やり、昼間に くもったら 植物ライト、30℃ 以上に なったら ファンで すずしく してね。',
            '3つの「もし」を 1つの「ずっと」に ならべてみよう。これまでの 考え方が ぜんぶ 生きるよ！'],
      hint:'ポンプ・ライト・ファンは それぞれ べつの「もし〜なら／そうでなければ」で 決められるよ。',
      build:plant({ clock:5, end:20, rest:true,
        soil:{ start:55, dry:3, pump:12, min:15, max:95 },
        steps:[{ t:0, temp:22, cloud:1 }, { t:4, cloud:0.25 }, { t:6, cloud:1, temp:27, dry:4 }, { t:7, temp:31, dry:5 },
               { t:9, cloud:0.2 }, { t:10, temp:33 }, { t:11, cloud:1 }, { t:12, temp:26, dry:3 }],
        checks:[{ t:0.5, expect:{ led:false, fan:false } }, { t:4.5, expect:{ led:true, fan:false } }, { t:6.5, expect:{ led:false, fan:false } },
                { t:9.5, expect:{ led:true, fan:true } }, { t:11.5, expect:{ led:false, fan:true } }, { t:13.5, expect:{ led:false, fan:false } },
                { t:18.5, expect:{ led:false, fan:false } }] }),
      solution:prog(FOREVER(
        IF(LT('moisture', 30), [PUMP(true)], [PUMP(false)]),
        IF(AND(LT('light', 30), DAYTIME), [LED(true)], [LED(false)]),
        IF(GE('temp', 30), [FAN(true)], [FAN(false)]))) },

    // ===== 7章 くらしを便利に =====
    { id:'7-1', ch:7, stars:1, title:'呼び出しチャイム',
      mission:'赤ボタンが おされている間だけ、チャイム（ブザー）を鳴らそう',
      talk:['ここは ぼくの おうちの げんかん。お客さんが 来るのに、チャイムが こわれちゃった！',
            'げんかんの ボタンが「赤ボタン」、チャイムが「ブザー」だよ。',
            'ボタンが おされている間だけ 鳴らそう。はなしたら 止めてね。'],
      hint:'「もし 赤ボタン なら 鳴らす、そうでなければ 止める」を「ずっと」の中に 入れよう。',
      build:life('chime', { env:['button_red'], names:{ buzzer:'チャイム' } }, { end:10.5,
        steps:[{ t:0 }, { t:2, button_red:true }, { t:4.5, button_red:false }, { t:7, button_red:true }, { t:8.5, button_red:false }],
        checks:[C(1.5, { buzzer:false }), C(3, { buzzer:true }), C(6, { buzzer:false }), C(8, { buzzer:true }), C(10, { buzzer:false })] }),
      solution:prog(FOREVER(IF(S('button_red'), [BUZ(true)], [BUZ(false)]))) },

    { id:'7-2', ch:7, stars:2, title:'手をかざすと出る水道',
      mission:'手が 10cmより近い間だけ、水（ポンプ）を出そう',
      talk:['手を 洗うとき、じゃ口に さわらなくても 水が 出たら べんりだよね。',
            'じゃ口の「きょり」センサーが、手までの きょりを 測っているよ。水は「水やりポンプ」の ブロックで 出せるんだ。',
            '近くを 通っただけで 出たら もったいない！ 10cmより 近いときだけ 出そう。'],
      hint:'きょりが 10より 小さいときに ポンプを 動かし、そうでなければ 止めよう。',
      build:life('tap', { env:['distance'], names:{ pump:'水道の水' }, verbs:{ pump:['出て', '止まって'] }, marks:{ distance:'じゃ口から 手までの きょり' } }, { end:12.5,
        steps:[{ t:0, distance:60 }, { t:2.5, distance:6 }, { t:5, distance:25 }, { t:7.5, distance:4 }, { t:10, distance:60 }],
        checks:[C(2, { pump:false }), C(4, { pump:true }), C(7, { pump:false }), C(9, { pump:true }), C(12, { pump:false })] }),
      solution:prog(FOREVER(IF(LT('distance', 10), [PUMP(true)], [PUMP(false)]))) },

    { id:'7-3', ch:7, stars:2, title:'カップめんタイマー',
      mission:'赤ボタンが おされたら、3秒待ってから ブザーを1秒鳴らそう（2回 作るよ）',
      talk:['おなかが すいた〜！ カップめんを 作ろう。',
            'お湯を 入れて「赤ボタン」を おしたら、3秒後に ブザーで 教えてほしいな。（ほんとうは 3分だけど、3秒に ちぢめているよ）',
            'ブザーは 1秒 鳴らして 止めてね。おかわりも するから、もう一度 おしても 動くように しよう！'],
      hint:'「もし 赤ボタン なら」の中に、「3秒待つ → 鳴らす → 1秒待つ → 止める」を じゅんばんに 入れよう。',
      build:life('noodle', { env:['button_red'] }, { end:14,
        steps:[{ t:0 }, { t:2, button_red:true }, { t:2.8, button_red:false }, { t:8.5, button_red:true }, { t:9.3, button_red:false }],
        checks:[C(1.5, { buzzer:false }), C(4, { buzzer:false }), C(5.5, { buzzer:true }), C(7, { buzzer:false }),
                C(10.5, { buzzer:false }), C(12, { buzzer:true }), C(13.5, { buzzer:false })] }),
      solution:prog(FOREVER(IF(S('button_red'), [WAIT(3), BUZ(true), WAIT(1), BUZ(false)]))) },

    { id:'7-4', ch:7, stars:3, title:'エアコンの消し忘れ防止',
      mission:'28℃以上で、人がいるときだけ エアコン（ファン）をつけよう',
      talk:['あつい日は エアコンが うれしいね。でも、だれも いないのに ついていたら 電気が もったいない！',
            'エアコンは「ファン」の ブロックで 動くよ。',
            '「あつい」と「人がいる」が 両方 そろったときだけ つけよう。'],
      hint:'「かつ」の 左右に、「温度 ≧ 28」と「人がいる」を 入れよう。',
      build:life('aircon', { env:['temp', 'pir'], names:{ fan:'エアコン' }, verbs:{ fan:['ついて', '消えて'] } }, { end:14.5,
        steps:[{ t:0, temp:24, pir:true }, { t:3, temp:31 }, { t:6, pir:false }, { t:9, temp:23 }, { t:11, temp:32, pir:true }],
        checks:[C(2.5, { fan:false }), C(5.5, { fan:true }), C(8.5, { fan:false }), C(10.5, { fan:false }), C(14, { fan:true })] }),
      solution:prog(FOREVER(IF(AND(GE('temp', 28), S('pir')), [FAN(true)], [FAN(false)]))) },

    { id:'7-5', ch:7, stars:3, title:'目覚まし時計',
      mission:'朝7時になったらブザーを鳴らし、青ボタンが おされるまで 鳴らしつづけよう（1秒で1時間すすむよ）',
      talk:['むにゃむにゃ… ぼくは 朝が にがてなんだ。',
            '7時に なったら ブザーで 起こして！ ねぼすけだから、8時を すぎても 鳴らしつづけてね。',
            '起きたら「青ボタン」を おすから、そうしたら 止めてほしいな。'],
      hint:'「時刻＝7 に なるまで くりかえす」（中は 空っぽで OK）→ 鳴らす →「青ボタンに なるまで くりかえす」→ 止める、の じゅんばんだよ。',
      build:life('alarm', { env:['hour', 'button_blue'] }, { clock:4, end:9,
        steps:[{ t:0 }, { t:5.5, button_blue:true }, { t:6.3, button_blue:false }],
        checks:[C(2.5, { buzzer:false }), C(3.6, { buzzer:true }), C(5, { buzzer:true }), C(6.8, { buzzer:false }), C(8.5, { buzzer:false })] }),
      solution:prog(UNTIL(EQ('hour', 7)), BUZ(true), UNTIL(S('button_blue')), BUZ(false)) },

    { id:'7-6', ch:7, stars:3, title:'ろうかのライト',
      mission:'人が来たら明かりをつけ、いなくなってから 3秒たったら 消そう',
      talk:['夜の ろうかは まっくら。人が 来たら 明かりを つけたいな。',
            'でも、いなくなって すぐに 消えると、まだ 歩いている とちゅうで まっくらに なっちゃう！',
            'いなくなってから 3秒は つけておいて、それから 消してね。'],
      hint:'明かりを つけたら、「人がいる ではない」に なるまで 待って、それから 3秒 待って 消そう。「ではない」は「はんだん」に あるよ。',
      build:life('corridor', { env:['pir'], names:{ led:'ろうかの明かり' } }, { end:18.5,
        steps:[{ t:0, light:10 }, { t:2, pir:true }, { t:4, pir:false }, { t:10, pir:true }, { t:14, pir:false }],
        checks:[C(1.5, { led:false }), C(3, { led:true }), C(6, { led:true }), C(8.5, { led:false }), C(13.7, { led:true }), C(16, { led:true }), C(18.3, { led:false })] }),
      solution:prog(FOREVER(IF(S('pir'), [LED(true), UNTIL(NOT(S('pir'))), WAIT(3), LED(false)]))) },

    { id:'7-7', ch:7, stars:3, title:'トイレの換気せん',
      mission:'人がいる間は 明かりとファンをつけよう。出たら 明かりはすぐ消し、ファンは 3秒後に止めよう',
      talk:['トイレに 入ったら、明かりと 換気せん（ファン）が つくように しよう。',
            '出たら 明かりは すぐに 消したいけど、換気せんは においが なくなるまで もう少し 回したいな。',
            '「すぐ消す もの」と「3秒後に 止める もの」、じゅんばんを 考えてみてね。'],
      hint:'人が いなくなるまで 待つ → 明かりを 消す → 3秒待つ → ファンを 止める、の じゅんばんだよ。',
      build:life('toilet', { env:['pir'], names:{ fan:'換気せん（ファン）' } }, { end:18.5,
        steps:[{ t:0, light:60 }, { t:2, pir:true }, { t:5, pir:false }, { t:11, pir:true }, { t:13, pir:false }],
        checks:[C(1.5, { led:false, fan:false }), C(4, { led:true, fan:true }), C(6.5, { led:false, fan:true }), C(9.5, { led:false, fan:false }),
                C(12, { led:true, fan:true }), C(14.5, { led:false, fan:true }), C(18, { led:false, fan:false })] }),
      solution:prog(FOREVER(IF(S('pir'), [LED(true), FAN(true), UNTIL(NOT(S('pir'))), LED(false), WAIT(3), FAN(false)]))) },

    { id:'7-8', ch:7, stars:4, title:'冷蔵庫の閉め忘れ',
      mission:'冷蔵庫の中が 3秒間 明るいまま（ドアが開いたまま）なら ブザーを鳴らし、閉まったら止めよう',
      talk:['冷蔵庫の 中は、ドアを 開けると 明るく、閉めると まっくらに なるよ。明るさセンサーで 開け閉めが わかるね。',
            'ちょっと 開けて すぐ 閉めたときは、鳴らさなくて いいよ。',
            '開いたら 3秒 待って、もう一度 明るさを 調べてみよう。まだ 明るかったら、閉め忘れだ！'],
      hint:'「もし 明るさ ≧ 30 なら」の中に、「3秒待つ」と、もう1つの「もし 明るさ ≧ 30 なら 鳴らす、そうでなければ 止める」を 入れよう。',
      build:life('fridge', { env:['light'], marks:{ light:'ドアが閉まっている 5くらい・開いている 80くらい' } }, { end:14.5,
        steps:[{ t:0, light:5 }, { t:2, light:80 }, { t:3.5, light:5 }, { t:6.5, light:80 }, { t:11, light:5 }],
        checks:[C(1, { buzzer:false }), C(3.3, { buzzer:false }), C(5.4, { buzzer:false }), C(8.5, { buzzer:false }), C(10.5, { buzzer:true }), C(14, { buzzer:false })] }),
      solution:prog(FOREVER(IF(GE('light', 30), [WAIT(3), IF(GE('light', 30), [BUZ(true)], [BUZ(false)])], [BUZ(false)]))) },

    { id:'7-9', ch:7, stars:3, title:'自動カーテン',
      mission:'朝7時から、外が明るい間だけ カーテンを開けよう。暗くなったら閉めよう（1秒で1時間すすむよ）',
      talk:['朝に なったら ひとりでに 開く カーテンって、すてきだよね！ カーテンは「ドア・しゃ断機」の ブロックで 動くよ。',
            '夏は 朝6時でも もう 明るいけど、ぼくは まだ ねむいんだ。開けるのは 7時からに してね。',
            '外が 暗いと、明かりの ついた へやの中が 外から 見えちゃう。夜や、大雨で まっくらに なったときは 閉めよう。'],
      hint:'「かつ」の 左右に「時刻 ≧ 7」と「明るさ ≧ 30」を 入れよう。両方 そろったら 開ける、そうでなければ 閉める、だよ。',
      build:life('curtain', { env:['light', 'hour'], outs:['door'], names:{ door:'カーテン' }, marks:{ light:'外の明るさ。昼 85・朝夕 50・大雨の昼 17くらい・夜 8', hour:'1秒で 1時間 すすむ' } }, { clock:4, end:17,
        steps:[{ t:0 }, { t:9, cloud:0.2 }, { t:11, cloud:1 }],
        checks:[C(1.5, { door:false }), C(2.6, { door:false }), C(4.5, { door:true }), C(8.5, { door:true }), C(10.2, { door:false }), C(12.5, { door:true }), C(15.5, { door:false })] }),
      solution:prog(FOREVER(IF(AND(GE('hour', 7), GE('light', 30)), [DOOR(true)], [DOOR(false)]))) },

    { id:'7-10', ch:7, stars:4, title:'おふろのお湯はり',
      mission:'水面まで 20cmより近くなるまで お湯をためて、たまったら お湯を止めて ブザーで知らせよう。45℃以上の あついお湯が 出ている間は 止めてね',
      talk:['おふろを わかそう！ お湯は「水やりポンプ」の ブロックで 出せるよ。',
            '天井の「きょり」センサーが、水面までの きょりを 測っているんだ。お湯が たまるほど、きょりは 小さく なるよ。出しっぱなしだと あふれちゃう！',
            '「温度」は じゃ口の お湯の 温度。ときどき 45℃ 以上の あつい お湯に なるから、やけどを しないように、その間は 止めてね。'],
      hint:'お湯は「きょり ≧ 20」かつ「温度 ＜ 45」のときだけ 出そう。ブザーは「もし きょり ＜ 20 なら 鳴らす」。2つの「もし」を「ずっと」の中に ならべよう。',
      build:life('bath', { env:['distance', 'temp'], names:{ pump:'お湯' }, verbs:{ pump:['出て', '止まって'] }, tempRange:[0, 60],
        marks:{ distance:'センサーから 水面までの きょり。空っぽ 60・10より小さいと あふれる', temp:'じゃ口の お湯の 温度。ふつう 40℃くらい' } }, { end:15, bath:{ start:60, rate:6, min:10 },
        steps:[{ t:0, temp:40 }, { t:3, temp:52 }, { t:5.5, temp:41 }],
        checks:[C(2, { pump:true, buzzer:false }), C(4.5, { pump:false, buzzer:false }), C(7, { pump:true, buzzer:false }), C(11.5, { pump:false, buzzer:true }), C(14.5, { pump:false, buzzer:true })] }),
      solution:prog(FOREVER(
        IF(AND(GE('distance', 20), LT('temp', 45)), [PUMP(true)], [PUMP(false)]),
        IF(LT('distance', 20), [BUZ(true)], [BUZ(false)]))) },

    { id:'7-11', ch:7, stars:5, title:'まるごとスマートホーム',
      mission:'カーテン・明かり・エアコン・目覚ましの 4つを 1つのプログラムで動かそう（1秒で1時間すすむよ）',
      talk:['7章の しあげだよ！ おうちの ものを まるごと 自動に しよう。',
            'カーテンは 明るい間だけ 開ける。明かり（LED）は「暗い」かつ「人がいる」ときだけ つける。',
            'エアコン（ファン）は「28℃以上」かつ「人がいる」ときだけ。目覚まし（ブザー）は 朝7時台だけ 鳴らしてね。',
            'いっぺんに 考えると たいへん！ 1つ 作ったら 実行して、できたら つぎを 足していこう。'],
      hint:'「ずっと」の中に「もし〜なら／そうでなければ」を 4つ ならべよう。①明るさ ≧ 30 → カーテン　②明るさ ＜ 30 かつ 人がいる → 明かり　③温度 ≧ 28 かつ 人がいる → エアコン　④時刻 ＝ 7 → 目覚まし。',
      build:life('home', { env:['light', 'pir', 'temp', 'hour'], outs:['door'], names:{ door:'カーテン', fan:'エアコン', buzzer:'目覚まし' }, verbs:{ fan:['ついて', '消えて'] },
        marks:{ light:'外の明るさ。昼 85・朝夕 50・大雨の昼 17くらい・夜 8', temp:'ふつう 22〜26℃。昼は 32℃に なる', hour:'1秒で 1時間 すすむ' } }, { clock:6, end:18,
        steps:[{ t:0, pir:true }, { t:4, pir:false }, { t:5, temp:32 }, { t:7, pir:true }, { t:9, cloud:0.2 }, { t:11, cloud:1, temp:26 }, { t:14, pir:false }, { t:16, pir:true }],
        checks:[C(0.7, { door:true, led:false, fan:false, buzzer:false }), C(1.6, { buzzer:true, door:true }), C(2.6, { buzzer:false }), C(6.5, { door:true, led:false, fan:false }), C(8.5, { fan:true, door:true, led:false }),
                C(10.5, { door:false, led:true, fan:true }), C(11.7, { door:true, led:false, fan:false }), C(13.6, { door:false, led:true }), C(15.6, { led:false, door:false }), C(17.6, { led:true, fan:false, buzzer:false })] }),
      solution:prog(FOREVER(
        IF(GE('light', 30), [DOOR(true)], [DOOR(false)]),
        IF(AND(LT('light', 30), S('pir')), [LED(true)], [LED(false)]),
        IF(AND(GE('temp', 28), S('pir')), [FAN(true)], [FAN(false)]),
        IF(EQ('hour', 7), [BUZ(true)], [BUZ(false)]))) },

    // ===== 8章 安全を守る =====
    { id:'8-1', ch:8, stars:2, title:'火災報知器',
      mission:'60℃以上になったら ブザーと明かり（LED）で知らせよう。下がったら 両方 止めよう',
      talk:['火事は 早く 気づくことが だいじ！ 台所に 火災報知器を つけよう。',
            '料理を していると、火事でなくても 少し あつくなるよ。そのときは 鳴らさないでね。',
            '60℃ 以上に なったら、音（ブザー）と 光（LED）の 両方で 知らせよう！'],
      hint:'「もし 温度 ≧ 60 なら」の中に、「ブザーを鳴らす」と「LEDをつける」の 2つを 入れよう。止めるほうも 2つだよ。',
      build:life('fire', { env:['temp'], names:{ led:'警報ランプ（LED）' }, tempRange:[0, 100], marks:{ temp:'ふつう 24℃・料理中 40℃くらい' } }, { end:12,
        steps:[{ t:0, temp:24 }, { t:3, temp:40 }, { t:5.5, temp:72 }, { t:9, temp:30 }],
        checks:[C(2.5, { buzzer:false, led:false }), C(5, { buzzer:false, led:false }), C(8, { buzzer:true, led:true }), C(11.5, { buzzer:false, led:false })] }),
      solution:prog(FOREVER(IF(GE('temp', 60), [BUZ(true), LED(true)], [BUZ(false), LED(false)]))) },

    { id:'8-2', ch:8, stars:3, title:'熱中症アラート',
      mission:'28℃以上で 注意ランプ（LED）、31℃以上なら ブザーも鳴らそう',
      talk:['夏の 運動場は とっても あつい！ 熱中症に ならないように、アラートを 作ろう。',
            '28℃ 以上で「注意」の ランプ。31℃ 以上は「きけん」だから、ランプと いっしょに ブザーも 鳴らしてね。',
            'さかいめが 2つ あるよ。「もし」を 2つ 使って 考えてみよう！'],
      hint:'ランプの「もし 温度 ≧ 28」と、ブザーの「もし 温度 ≧ 31」を べつべつに 作って、「ずっと」の中に ならべよう。',
      build:life('heat', { env:['temp'], names:{ led:'注意ランプ（LED）' } }, { end:12.5,
        steps:[{ t:0, temp:24 }, { t:2.5, temp:29 }, { t:5, temp:33 }, { t:7.5, temp:30 }, { t:10, temp:25 }],
        checks:[C(2, { led:false, buzzer:false }), C(4.5, { led:true, buzzer:false }), C(7, { led:true, buzzer:true }), C(9.5, { led:true, buzzer:false }), C(12, { led:false, buzzer:false })] }),
      solution:prog(FOREVER(IF(GE('temp', 28), [LED(true)], [LED(false)]), IF(GE('temp', 31), [BUZ(true)], [BUZ(false)]))) },

    { id:'8-3', ch:8, stars:3, title:'川の増水アラート',
      mission:'水面まで 50cmより近いと 注意ランプ（LED）、20cmより近いと ブザーとはい水ポンプも動かそう',
      talk:['大雨が ふると、川の 水が ふえて あぶないんだ。',
            '橋の上の「きょり」センサーが、水面までの きょりを 測っているよ。水が ふえると、きょりは 小さく なるね。',
            '50cmより 近いと「注意」の ランプ。20cmより 近いと「きけん」！ ブザーを 鳴らして、ポンプで 水を くみ出そう。'],
      hint:'「もし きょり ＜ 50」で ランプ、「もし きょり ＜ 20」で ブザーと ポンプ。2つの「もし」を ならべよう。',
      build:life('river', { env:['distance'], names:{ led:'注意ランプ（LED）', pump:'はい水ポンプ' }, marks:{ distance:'センサーから 水面までの きょり。水がふえると 小さくなる' } }, { end:12.5,
        steps:[{ t:0, distance:85 }, { t:2.5, distance:42 }, { t:5, distance:14 }, { t:7.5, distance:35 }, { t:10, distance:75 }],
        checks:[C(2, { led:false, buzzer:false, pump:false }), C(4.5, { led:true, buzzer:false, pump:false }), C(7, { led:true, buzzer:true, pump:true }),
                C(9.5, { led:true, buzzer:false, pump:false }), C(12, { led:false, buzzer:false, pump:false })] }),
      solution:prog(FOREVER(IF(LT('distance', 50), [LED(true)], [LED(false)]), IF(LT('distance', 20), [BUZ(true), PUMP(true)], [BUZ(false), PUMP(false)]))) },

    { id:'8-4', ch:8, stars:3, title:'ペットの見守り',
      mission:'人がいなくて、28℃以上の部屋のときだけ ファンを回そう',
      talk:['おるすばんの ペットは、あつくても 自分で まどを 開けられないんだ。',
            '人が いるときは、人が すずしく してくれるから だいじょうぶ。',
            'だから「人が いない」かつ「あつい」ときに、ファンを 回してあげよう！'],
      hint:'「人がいる」に「ではない」を つけると、「人がいない」に なるよ。それと「温度 ≧ 28」を「かつ」で つなごう。',
      build:life('pet', { env:['pir', 'temp'] }, { end:14.5,
        steps:[{ t:0, temp:24 }, { t:3, temp:31 }, { t:6, pir:true }, { t:9, temp:25, pir:false }, { t:11.5, temp:30 }],
        checks:[C(2.5, { fan:false }), C(5.5, { fan:true }), C(8.5, { fan:false }), C(11, { fan:false }), C(14, { fan:true })] }),
      solution:prog(FOREVER(IF(AND(NOT(S('pir')), GE('temp', 28)), [FAN(true)], [FAN(false)]))) },

    { id:'8-5', ch:8, stars:4, title:'夜の防犯ブザー',
      mission:'夜22時〜朝5時になる前に 人が来たときだけ ブザーを鳴らそう（1秒で1時間すすむよ）',
      talk:['夜おそくに、あやしい 人が 来たら こわいよね。おうちに 防犯ブザーを つけよう。',
            'でも、ゆうがたに お友だちが 来たときに 鳴ったら びっくりしちゃう。鳴らすのは 22時から 朝5時に なる前までだよ。',
            '夜中の 0時で 時刻は 0に もどるよ。「22時 以上」と「5時より 前」、つなぐのは「かつ」？「または」？'],
      hint:'「時刻 ≧ 22 または 時刻 ＜ 5」が 夜。それと「人がいる」を「かつ」で つなごう。',
      build:life('security', { env:['hour', 'pir'], names:{ buzzer:'防犯ブザー' } }, { clock:18, end:14,
        steps:[{ t:0 }, { t:1.2, pir:true }, { t:2.8, pir:false }, { t:5, pir:true }, { t:6.5, pir:false }, { t:9, pir:true }, { t:10.6, pir:false }, { t:12, pir:true }],
        checks:[C(2.5, { buzzer:false }), C(5.7, { buzzer:true }), C(8, { buzzer:false }), C(10, { buzzer:true }), C(11.5, { buzzer:false }), C(13, { buzzer:false })] }),
      solution:prog(FOREVER(IF(AND(S('pir'), OR(GE('hour', 22), LT('hour', 5))), [BUZ(true)], [BUZ(false)]))) },

    { id:'8-6', ch:8, stars:5, title:'おるすばん警備システム',
      mission:'青ボタンで「見はり」を 入れたり切ったりしよう。見はり中に 人が来たら、青ボタンが おされるまで ブザーと明かり（LED）を つづけよう',
      talk:['ぼくが るすの間、たからものを 守る システムを 作ろう！ でかける ときに 青ボタンで「見はり」を 入れて、帰ったら もう一度 おして 切るよ。',
            '見はり中か どうかは「カウント」で おぼえられるよ。0 なら 切れている、1 なら 見はり中、と きめよう。',
            'どろぼうが かくれても、警報は 止めちゃ だめ！ ぼくが 青ボタンを おすまで つづけてね。',
            'おうちに いるときは、人が いても 鳴らさないように しよう。'],
      hint:'「もし 青ボタン なら」の中で、カウントが 0 なら 1 ふやす、そうでなければ 0 にして ブザーと 明かりを 止める。そのあと ボタンが はなれるまで 待とう。もう1つの「もし」は「カウント ＝ 1 かつ 人がいる」で 警報 ON。止める ブロックは そこには 入れないよ。',
      build:life('guard', { env:['button_blue', 'pir'], outs:['count'], names:{ led:'警報ランプ（LED）', buzzer:'警報ブザー' } }, { end:22,
        steps:[{ t:0 }, { t:1, pir:true }, { t:3, pir:false }, { t:4, button_blue:true }, { t:4.8, button_blue:false }, { t:7, pir:true }, { t:8.5, pir:false },
               { t:12, button_blue:true }, { t:12.8, button_blue:false }, { t:14, pir:true }, { t:16, pir:false }, { t:17, button_blue:true }, { t:17.8, button_blue:false }, { t:19.5, pir:true }, { t:20.2, pir:false }],
        checks:[C(2.5, { buzzer:false, led:false }), C(6, { buzzer:false, led:false }), C(8, { buzzer:true, led:true }), C(11, { buzzer:true, led:true }), C(13.4, { buzzer:false, led:false }),
                C(15.5, { buzzer:false, led:false }), C(18.7, { buzzer:false, led:false }), C(21.5, { buzzer:true, led:true })] }),
      solution:prog(FOREVER(
        IF(S('button_blue'), [IF(EQ('count', 0), [COUNT('up')], [COUNT('reset'), BUZ(false), LED(false)]), UNTIL(NOT(S('button_blue')))]),
        IF(AND(EQ('count', 1), S('pir')), [BUZ(true), LED(true)]))) },

    // ===== 9章 まち・お店 =====
    { id:'9-1', ch:9, stars:2, title:'洗たく物の雨センサー',
      mission:'水分が 50以上（雨でぬれた）になったら ブザーを鳴らし、かわいたら止めよう',
      talk:['いい天気だから せんたく物を ほしたよ。でも、急に 雨が ふってきたら たいへん！',
            'ベランダに「土の水分」センサーを おいたよ。じつは このセンサー、雨の 水も 測れるんだ。',
            '水分が 50 以上に なったら 雨！ ブザーで 教えてね。'],
      hint:'「もし 土の水分 ≧ 50 なら 鳴らす、そうでなければ 止める」だよ。',
      build:life('laundry', { env:['moisture'], marks:{ moisture:'かわいている 5くらい・雨 70〜90' } }, { end:12,
        steps:[{ t:0, moisture:5 }, { t:3, moisture:75 }, { t:6.5, moisture:10 }, { t:9, moisture:90 }],
        checks:[C(2.5, { buzzer:false }), C(5.5, { buzzer:true }), C(8.5, { buzzer:false }), C(11.5, { buzzer:true })] }),
      solution:prog(FOREVER(IF(GE('moisture', 50), [BUZ(true)], [BUZ(false)]))) },

    { id:'9-2', ch:9, stars:3, title:'駐車のおしらせ',
      mission:'車が 50cmより近づいたら ランプ（LED）、20cmより近づいたら ブザーも鳴らそう',
      talk:['車を バックで 止めるのって むずかしいよね。かべの センサーで 手つだって あげよう！',
            '50cmより 近づいたら ランプで「もうすぐ」。20cmより 近づいたら ブザーで「ストップ！」',
            '車が はなれたら、どちらも 止めてね。'],
      hint:'きょりの さかいめが 2つ あるね。ランプの「もし」と ブザーの「もし」を べつべつに 作ろう。',
      build:life('parking', { env:['distance'], marks:{ distance:'かべから 車までの きょり' } }, { end:12.5,
        steps:[{ t:0, distance:100 }, { t:2.5, distance:40 }, { t:5, distance:12 }, { t:7.5, distance:35 }, { t:10, distance:90 }],
        checks:[C(2, { led:false, buzzer:false }), C(4.5, { led:true, buzzer:false }), C(7, { led:true, buzzer:true }), C(9.5, { led:true, buzzer:false }), C(12, { led:false, buzzer:false })] }),
      solution:prog(FOREVER(IF(LT('distance', 50), [LED(true)], [LED(false)]), IF(LT('distance', 20), [BUZ(true)], [BUZ(false)]))) },

    { id:'9-3', ch:9, stars:3, title:'かしこい街灯',
      mission:'暗くて、人が 50cmより近いときだけ 街灯（LED）をつけよう',
      talk:['夜の 道は 街灯が あると 安心だね。でも、だれも いないのに つけておくのは もったいない。',
            '街灯の「きょり」センサーで、人が 近くに 来たか わかるよ。',
            '「暗い」と「近い」が そろったときだけ つけよう。昼間は、近くても つけなくて いいよ。'],
      hint:'「明るさ ＜ 30」と「きょり ＜ 50」を「かつ」で つなごう。',
      build:life('street', { env:['light', 'distance'], names:{ led:'街灯' }, marks:{ light:'昼 80くらい・夜 10くらい', distance:'街灯から 人までの きょり' } }, { end:14.5,
        steps:[{ t:0, light:80, distance:100 }, { t:2.5, distance:30 }, { t:5, light:10, distance:100 }, { t:8, distance:25 }, { t:11.5, distance:90 }],
        checks:[C(2, { led:false }), C(4.5, { led:false }), C(7.5, { led:false }), C(11, { led:true }), C(14, { led:false })] }),
      solution:prog(FOREVER(IF(AND(LT('light', 30), LT('distance', 50)), [LED(true)], [LED(false)]))) },

    { id:'9-4', ch:9, stars:3, title:'スーパーの冷とう庫',
      mission:'-15℃以上になったら 冷やし（ファン）、下がったら止めて、アイスを守ろう',
      talk:['スーパーの 冷とう庫だよ。アイスが いっぱい！ ほうっておくと、だんだん 温度が 上がって しまうんだ。',
            '温度が -10℃に なると アイスが とけちゃう。でも、冷やしすぎて -25℃より 下がると 電気の むだづかい。',
            '冷やす風は「ファン」の ブロックで 出るよ。-15℃ 以上に なったら 冷やそう。ドアが 開くと 早く 上がるから 気をつけて！'],
      hint:'「もし 温度 ≧ -15 なら ファンをつける、そうでなければ 消す」。数字の ブロックには -15 のように マイナスも 入れられるよ。',
      build:life('freezer', { env:['temp'], names:{ fan:'冷やすファン' }, tempRange:[-30, 10], marks:{ temp:'-10℃になると とける・-25℃より下は 冷やしすぎ' } }, { end:16,
        cooler:{ start:-19, cool:5, max:-10.5, min:-25 }, steps:[{ t:0, warm:1.6 }, { t:6, warm:3 }, { t:9, warm:1.6 }], checks:[] }),
      solution:prog(FOREVER(IF(GE('temp', -15), [FAN(true)], [FAN(false)]))) },

    { id:'9-5', ch:9, stars:4, title:'お店の自動ドア',
      mission:'人が来たらドアを開け、いなくなってから 2秒待って閉めよう。人がいるときに 閉めないでね',
      talk:['いらっしゃいませ！ ここは ぼくの お店だよ。自動ドアを 作ろう。',
            '人が いなくなって すぐ 閉めると、通っている とちゅうの 人が はさまれちゃう！ 2秒 待ってから 閉めてね。',
            'お客さんは つづけて 来ることも あるよ。人が いるときに 閉まらないように しよう。'],
      hint:'「もし 人がいる なら」の中に、開ける →「人がいる ではない」に なるまで くりかえす → 2秒待つ。「そうでなければ」に 閉める、だよ。',
      build:life('shop', { env:['pir'], outs:['door'], names:{ door:'自動ドア' } }, { end:18,
        steps:[{ t:0 }, { t:2, pir:true }, { t:5, pir:false }, { t:10, pir:true }, { t:11.5, pir:false }, { t:12.5, pir:true }, { t:14, pir:false }],
        checks:[C(1.5, { door:false }), C(4, { door:true }), C(6, { door:true }), C(8.5, { door:false }), C(11, { door:true }), C(12.2, { door:true }), C(13.7, { door:true }), C(15, { door:true }), C(17.5, { door:false })] }),
      solution:prog(FOREVER(IF(S('pir'), [DOOR(true), UNTIL(NOT(S('pir'))), WAIT(2)], [DOOR(false)]))) },

    { id:'9-6', ch:9, stars:4, title:'押しボタン信号',
      mission:'いつもは赤。赤ボタンが おされたら 青を3秒 → 点めつ（0.5秒消す・0.5秒青）を3回 → 赤 にしよう',
      talk:['横断歩道の おしボタン信号を 作ろう。いつもは「赤」だよ。',
            'ボタンが おされたら、まず「青」を 3秒。そのあと「点めつ」で もうすぐ 赤だよと 知らせて、さいごに「赤」。',
            '点めつは「0.5秒 消す → 0.5秒 青」を 3回。同じ動きが 出てきたら… あの ブロックの 出番だね！'],
      hint:'さいしょに 信号を 赤に しておこう。点めつは「くりかえし 3回」の中に、消す → 0.5秒待つ → 青 → 0.5秒待つ。',
      build:life('crossing', { env:['button_red'], outs:['sig'], names:{ sig:'歩行者の信号' } }, { end:17.5,
        steps:[{ t:0 }, { t:2, button_red:true }, { t:2.8, button_red:false }, { t:10, button_red:true }, { t:10.8, button_red:false }],
        checks:[C(1.5, { sig:'red' }), C(3.5, { sig:'green' }), C(4.7, { sig:'green' }), C(5.25, { sig:'off' }), C(5.75, { sig:'green' }), C(6.3, { sig:'off' }), C(8.7, { sig:'red' }),
                C(12, { sig:'green' }), C(13.25, { sig:'off' }), C(17, { sig:'red' })] }),
      solution:prog(SIG('red'), FOREVER(IF(S('button_red'), [SIG('green'), WAIT(3), REPEAT(3, SIG('off'), WAIT(0.5), SIG('green'), WAIT(0.5)), SIG('red')]))) },

    { id:'9-7', ch:9, stars:5, title:'ふみきり',
      mission:'電車が 60cmより近づいたら ランプとブザー → 2秒後に しゃ断機を閉める。通りすぎたら 全部もとにもどそう',
      talk:['カンカンカン…！ ふみきりを 作ろう。「きょり」センサーが、電車までの きょりを 測っているよ。',
            '電車が 60cmより 近づいたら、まず ランプ（LED）と ブザーで 知らせてね。',
            'すぐに しゃ断機を 閉めると、わたっている 人が 出られなくなっちゃう。2秒 待ってから 閉めよう。通りすぎたら、ブザーと ランプを 止めて、しゃ断機を 開けてね。'],
      hint:'「もし きょり ＜ 60 なら」の中に、ランプ・ブザー → 2秒待つ → 閉める →「きょり ≧ 60 に なるまで くりかえす」。「そうでなければ」で ぜんぶ もとに もどそう。',
      build:life('railway', { env:['distance'], outs:['door'], init:{ door:true }, names:{ led:'警報ランプ', door:'しゃ断機' }, marks:{ distance:'センサーから 電車までの きょり。電車がいないと 100' } }, { end:20,
        steps:[{ t:0, distance:100 }, { t:2, distance:80 }, { t:3, distance:55 }, { t:4.2, distance:30 }, { t:5.4, distance:10 }, { t:8, distance:100 },
               { t:12, distance:80 }, { t:13, distance:50 }, { t:14.2, distance:25 }, { t:15.4, distance:8 }, { t:17.5, distance:100 }],
        checks:[C(2.7, { led:false, buzzer:false, door:true }), C(4, { led:true, buzzer:true, door:true }), C(6, { led:true, buzzer:true, door:false }), C(7.7, { door:false }),
                C(10, { led:false, buzzer:false, door:true }), C(14, { led:true, buzzer:true, door:true }), C(16.5, { led:true, buzzer:true, door:false }), C(19.5, { led:false, buzzer:false, door:true })] }),
      solution:prog(FOREVER(IF(LT('distance', 60),
        [LED(true), BUZ(true), WAIT(2), DOOR(false), UNTIL(GE('distance', 60))],
        [LED(false), BUZ(false), DOOR(true)]))) },

    { id:'9-8', ch:9, stars:5, title:'駐車場の空き表示',
      mission:'車を数えて、3台になったら信号を赤（満車）、3台より少なければ青（空き）にしよう',
      talk:['3台まで 止められる 駐車場だよ。いま 何台 いるか、「カウント」の ブロックで 数えよう。',
            '車が 入ると 入口の「赤ボタン」が、出ると 出口の「青ボタン」が おされるよ。入ったら 1 ふやす、出たら 1 へらす。',
            '気をつけて！ ボタンは しばらく おされたままに なるから、1台を 何回も 数えないように、はなれるまで 待とう。3台に なったら 信号を 赤に してね。'],
      hint:'「もし 赤ボタン なら」の中に、「1 ふやす」と「赤ボタン ではない に なるまで くりかえす」を 入れよう。青ボタンも 同じだよ。さいごに カウントで 信号の 色を 決めよう。',
      build:life('carpark', { env:['button_red', 'button_blue'], outs:['count', 'sig'], names:{ sig:'満車・空きの信号' } }, { end:18,
        steps:[{ t:0 }, { t:1.5, button_red:true }, { t:2.3, button_red:false }, { t:4, button_red:true }, { t:4.8, button_red:false }, { t:6.5, button_red:true }, { t:7.3, button_red:false },
               { t:9.5, button_blue:true }, { t:10.3, button_blue:false }, { t:12, button_red:true }, { t:12.8, button_red:false }, { t:14.5, button_blue:true }, { t:15.3, button_blue:false }],
        checks:[C(1, { count:0, sig:'green' }), C(3, { count:1, sig:'green' }), C(5.5, { count:2, sig:'green' }), C(8.5, { count:3, sig:'red' }), C(11.3, { count:2, sig:'green' }), C(13.8, { count:3, sig:'red' }), C(17.5, { count:2, sig:'green' })] }),
      solution:prog(FOREVER(
        IF(S('button_red'), [COUNT('up'), UNTIL(NOT(S('button_red')))]),
        IF(S('button_blue'), [COUNT('down'), UNTIL(NOT(S('button_blue')))]),
        IF(GE('count', 3), [SIG('red')], [SIG('green')]))) },

    { id:'9-9', ch:9, stars:5, title:'ひみつの番号の金庫',
      mission:'赤ボタンを ちょうど3回 おしてから 青ボタンを おすと、金庫が 3秒 開いて 閉まるようにしよう。回数が ちがったら 開けずに ブザーを 1秒 鳴らそう',
      talk:['銀行の 金庫に、ひみつの番号を つけよう！ あけ方は「赤ボタンを 3回、そのあと 青ボタン」だよ。',
            '赤ボタンが おされた 回数を「カウント」で 数えよう。青ボタンが おされたら、答えあわせ！',
            '2回でも 4回でも ハズレ。ハズレなら ブザーを 1秒 鳴らしてね。',
            '答えあわせが おわったら、カウントを 0 に もどすのを わすれずに。つぎの 人が こまっちゃうよ！'],
      hint:'「もし 赤ボタン なら」→ 1 ふやす → 赤ボタンが はなれるまで 待つ。「もし 青ボタン なら」→ カウント ＝ 3 なら 開ける・3秒待つ・閉める、そうでなければ 鳴らす・1秒待つ・止める → さいごに カウントを 0 にする。',
      build:life('safe', { env:['button_red', 'button_blue'], outs:['door', 'count'], names:{ door:'金庫のドア' } }, { end:29,
        steps:[{ t:0 }, ...[[1, 'r'], [2.2, 'r'], [3.4, 'r'], [4.6, 'b'], [9, 'r'], [10.2, 'r'], [11.4, 'b'], [14, 'r'], [15.2, 'r'], [16.4, 'r'], [17.6, 'r'], [18.8, 'b'], [21.4, 'r'], [22.6, 'r'], [23.8, 'r'], [25, 'b']]
          .flatMap(([t, b]) => { const k = b === 'r' ? 'button_red' : 'button_blue'; return [{ t, [k]:true }, { t:t + 0.6, [k]:false }]; })],
        checks:[C(4.3, { door:false, buzzer:false }), C(6, { door:true, buzzer:false }), C(8.5, { door:false }), C(11.9, { door:false, buzzer:true }), C(13.3, { door:false, buzzer:false }),
                C(19.3, { door:false, buzzer:true }), C(20.9, { door:false, buzzer:false }), C(26.5, { door:true, buzzer:false }), C(28.7, { door:false, buzzer:false })] }),
      solution:prog(FOREVER(
        IF(S('button_red'), [COUNT('up'), UNTIL(NOT(S('button_red')))]),
        IF(S('button_blue'), [IF(EQ('count', 3), [DOOR(true), WAIT(3), DOOR(false)], [BUZ(true), WAIT(1), BUZ(false)]), COUNT('reset')]))) },

    // ===== 10章 はたらくロボット =====
    { id:'10-1', ch:10, stars:4, title:'おそうじロボット',
      mission:'家具やかべの前で曲がりながら、90秒以内に 床の60%を きれいにしよう',
      talk:['ぼく、おそうじロボットに へんしん！ 通った ところの 床が きれいに なるよ。',
            'かべや 家具が 近づいたら、向きを かえて 進もう。「きょり」センサーの 出番だね。',
            'いつも 90° 曲がると、同じ道ばかり 通っちゃうかも。曲がる 角度を くふうして、90秒で 床の 60%を きれいに してね！'],
      hint:'「もし きょり ＜ 15 なら 曲がる、そうでなければ 進む」が きほん。90°を 45°に かえたり、90°と 45°を 組み合わせたりして、いろいろな 向きに 進ませよう。はやさは 100まで 出せるよ。',
      build:() => ({ floor:homeFloor, start:{ x:70, y:350, a:0 }, clean:{ r:42, need:60, limit:90 },
        walls:[{ kind:'rsofa', x:180, y:0, w:180, h:62 }, { kind:'rshelf', x:0, y:120, w:36, h:120 },
               { kind:'rbed', x:470, y:0, w:130, h:150 }, { kind:'rplant', x:560, y:380, w:40, h:40 }] }),
      solution:prog(FOREVER(IF(LT('distance', 15), [TURN('right', 90), TURN('right', 45)], [FWD(100)]))) },

    { id:'10-2', ch:10, stars:5, title:'レストランの配ぜん',
      mission:'黒い線にそって料理を運ぼう。お客さんがいたら待って、線の先のテーブルの前で止まろう',
      talk:['ここは レストラン。ロボットに なった ぼくが、料理を テーブルまで 運ぶよ！',
            '黒い線に そって 走れば、テーブルに つくんだ。でも、お客さんの チャッピーが とちゅうで 横切るよ。',
            'ぶつかったら 料理が ひっくりかえっちゃう！ 前が 近いときは 止まってね。線の さいごの テーブルの 前でも 止まろう。'],
      hint:'まず きょりを 調べて、20cmより 近ければ 止まる。そうでなければ、ライントレース（黒なら 右へ・白なら 左へ）を しよう。',
      build:() => ({ floor:restaurantFloor, start:{ x:62, y:352, a:0 }, noBump:true, carry:true, goal:{ x:478, y:104, w:84, h:84, park:true },
        walls:[{ kind:'counter', x:0, y:230, w:80, h:60 }, { kind:'dining', x:484, y:14, w:72, h:56 }, { kind:'dining', x:210, y:210, w:72, h:56 },
               { kind:'dining', x:70, y:60, w:72, h:56 }, { kind:'dining', x:270, y:40, w:72, h:56 }, { kind:'rplant', x:556, y:376, w:36, h:36 }],
        movers:[{ a:[240, 408], b:[240, 292], speed:28, pause:3, meet:{ x:240, y:352, gap:80, stay:1.5 }, yieldDist:120 },
                { a:[588, 232], b:[448, 232], speed:28, pause:3, meet:{ x:520, y:232, gap:80, stay:1.5 }, yieldDist:120 }] }),
      solution:prog(FOREVER(IF(LT('distance', 20), [STOP], [IF(LT('light', 50), [M(70, 20)], [M(20, 70)])]))) },
  ];

  // ===== 目安（きじゅんの値） =====
  // 「暗い」「近い」「かわいた」「あつい」を、どの数で 分けるかを はっきり 見せる（ミッション・センサー欄に出す）
  // up:true は、画面の上に「○以上＝…」のほうを出す
  // { s:センサー, v:さかいめの値, lo:v より小さいとき, hi:v 以上のとき }、または { text:そのまま出す文 }
  const DARK = { s:'light', v:30, lo:'暗い', hi:'明るい' };
  const BLACK = { s:'light', v:50, lo:'黒い線', hi:'白い床' };
  const NEAR = v => ({ s:'distance', v, lo:'近い', hi:'遠い' });
  const HOT = (v, lo = 'すずしい', hi = 'あつい') => ({ s:'temp', v, lo, hi });
  // limit:true は失敗のさかいめ（画面上のミッション欄には出さない）
  const DRY = [{ s:'moisture', v:15, lo:'しおれる（失敗）', hi:'かわいた', limit:true }, { s:'moisture', v:30, lo:'かわいた', hi:'ちょうどよい' },
               { s:'moisture', v:96, lo:'ちょうどよい', hi:'多すぎ（失敗）', limit:true }];
  const DAY = { text:'🕐 昼間 ＝ 6時〜17時台（時刻が 6以上 かつ 18より小さい）。18時〜5時台は 夜', short:'🕐 昼間＝6〜17時台' };
  const RULES = {
    '3-1':[DARK], '3-2':[{ s:'temp', v:28, lo:'すずしい', hi:'あつい' }], '3-3':[DARK],
    '3-4':[DARK, { s:'temp', v:28, lo:'ふつう', hi:'あつい' }, { s:'temp', v:35, lo:'あつい', hi:'あぶない' }],
    '4-1':[NEAR(10)], '4-2':[NEAR(15)], '4-3':[NEAR(20)], '4-4':[NEAR(20)],
    '5-1':[BLACK], '5-2':[BLACK], '5-3':[BLACK], '5-4':[NEAR(20), BLACK],
    '6-1':[DARK], '6-2':DRY, '6-3':[{ text:'🕐 水やりの時間 ＝ 時刻が 7（朝7時台）または 17（夕方5時台）', short:'🕐 水やり＝7時台と17時台' }],
    '7-2':[NEAR(10)], '7-4':[HOT(28)], '7-5':[{ text:'🕐 起きる時間 ＝ 時刻が 7', short:'🕐 起きる時間＝7時' }], '7-8':[{ s:'light', v:30, lo:'閉まっている', hi:'開いている', up:true }],
    '7-9':[{ s:'light', v:30, lo:'暗い', hi:'明るい', up:true }, { text:'🕐 開けてよい時間 ＝ 時刻が 7以上', short:'🕐 開けてよい＝7時から' }],
    '7-11':[DARK, HOT(28), { text:'🕐 起きる時間 ＝ 時刻が 7（7時台だけ）', short:'🕐 起きる時間＝7時台' }],
    '8-6':[{ text:'🔢 カウント 0 ＝ 見はりは 切れている　／　1 ＝ 見はり中', short:'🔢 カウント 1＝見はり中' }],
    '9-9':[{ text:'🔢 正しい番号 ＝ カウントが ちょうど 3', short:'🔢 正しい番号＝3回' }],
    '7-10':[{ s:'distance', v:20, lo:'たまった', hi:'まだ' }, HOT(45, 'ちょうどよい', 'あつすぎ')],
    '8-1':[{ s:'temp', v:60, lo:'火事ではない', hi:'火事！' }], '8-2':[HOT(28, 'だいじょうぶ', '注意'), HOT(31, '注意', 'きけん')],
    '8-3':[{ s:'distance', v:20, lo:'きけん', hi:'注意' }, { s:'distance', v:50, lo:'注意', hi:'だいじょうぶ' }], '8-4':[HOT(28)],
    '8-5':[{ text:'🕐 夜 ＝ 時刻が 22以上 または 5より小さい（22・23・0・1・2・3・4時台）', short:'🕐 夜＝22〜4時台' }],
    '9-1':[{ s:'moisture', v:50, lo:'かわいている', hi:'雨', up:true }], '9-2':[{ s:'distance', v:20, lo:'ストップ', hi:'もうすぐ' }, { s:'distance', v:50, lo:'もうすぐ', hi:'遠い' }],
    '9-3':[DARK, NEAR(50)], '9-4':[HOT(-15, '冷えている', '冷やす')], '9-7':[{ s:'distance', v:60, lo:'電車が近い', hi:'電車がいない' }],
    '9-8':[{ text:'🔢 満車 ＝ カウントが 3以上', short:'🔢 満車＝3台' }], '10-1':[NEAR(15)], '10-2':[NEAR(20), BLACK],
    '6-4':[DARK, DAY], '6-5':[...DRY, DARK, DAY, { s:'temp', v:30, lo:'すずしい', hi:'あつい' }],
  };
  STAGES.forEach(st => { st.rule = RULES[st.id] || []; });

  global.VPStages = { CHAPTERS, STAGES };
})(window);
