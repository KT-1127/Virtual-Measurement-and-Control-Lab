/* チャッピーの声（VOICEVOX：ずんだもん）を作る道具。教材を使う人には 必要ありません。
   使い方：VOICEVOX を起動してから、プロジェクトのフォルダで
     node tools/make-voice.mjs            … 全部の声を作る（数分）
     node tools/make-voice.mjs 1-3 7-2    … せりふを直した ステージだけ 作り直す（ほかの声は そのまま）
     node tools/make-voice.mjs --new      … まだ ない声だけ 作る（ステージを足したとき）
     node tools/make-voice.mjs --check    … 音声は作らず、読みと とぎれだけ 確かめる
   できるもの：assets/voice/*.mp3 と js/voices.js（せりふ → 音声ファイルの表）
   画面のせりふは 読みやすいように 空白で区切ってあるので、空白をつめてから 読ませます（つめないと とぎれとぎれになる）。 */
import fs from 'fs'; import { createHash } from 'crypto'; import vm from 'vm';
const API = process.env.VOICEVOX_URL || 'http://127.0.0.1:50021', SPEAKER = 3;                 // 3＝ずんだもん（ノーマル）
const TUNE = { speedScale:1.05, intonationScale:1.15, prePhonemeLength:0.05, postPhonemeLength:0.15 };
// どのステージでも使うせりふ（js/app.js の画面の文と 同じにする）
const COMMON = {
  hello:'ようこそ！ どの せかいで あそぶ？ はじめてなら 1-1 からが おすすめだよ！',
  again:'つぎは どれに ちょうせんする？',
  master:'ぜんぶ クリア！ きみは 計測と制御の 名人だ！',
  clear:'クリア！ やったね！ つぎの ステージに ちょうせんしよう！',
  clear_all:'クリア！ ぜんぶの ステージを クリアしたよ！ きみは 計測と制御の 名人だ！',
  oshii:'おしい！',
  hint:'ヒントだよ！',
  demo_end:'こんなふうに 動けば クリア！ こんどは きみが プログラムを 作ってみよう。 お手本の プログラムは ないしょだよ。',
};
// 記号や ブロックの名前が 多い ヒントは、そのまま読むと 耳では わからない。同じ中身を 話しことばにした文を 読ませる
// （画面の文字は js/stages.js の hint の まま。hint の中身を 変えたら、ここも 直す）
const HINT_SAY = {
  '1-3':'道路の白い点線の長さを目安に、マスを数えよう。はやさ50なら、1秒で1マス進むよ。',
  '3-1':'ずっとブロックの中に、もしブロックを入れよう。明るさのあたいで、LEDをつけるか消すかを切りかえるよ。',
  '3-2':'何度以上かをくらべるときは、大なりイコールの記号を使うよ。',
  '3-3':'かつブロックを使おう。左には明るさのくらべ、右にはひとがいるを入れるよ。',
  '3-4':'明かりとファンとブザーは、それぞれべつのもしブロックで決められるよ。3つとも、ずっとブロックの中に入れよう。',
  '4-1':'なになにになるまでくりかえす、というブロックを使うと、きょりが小さくなるまで進みつづけられるよ。',
  '5-2':'左モーターと右モーターのはやさをかえると、カーブしながら進めるよ。',
  '6-2':'土の水分が30より小さいならポンプを動かす。そうでなければ止める。これをずっとくりかえそう。',
  '6-3':'時刻が7時、または17時のときに、ポンプを動かそう。またはブロックを使うよ。',
  '6-4':'明るさが30より小さい。時刻が6時以上。時刻が18時より前。この3つがそろったときだけ、つけよう。かつブロックを2つ使うと、3つの条件をつなげられるよ。',
  '6-5':'ポンプとライトとファンは、それぞれべつのもしブロックで決められるよ。',
  '7-1':'赤ボタンがおされていたら鳴らす。そうでなければ止める。これを、ずっとブロックの中に入れよう。',
  '7-3':'赤ボタンがおされたら、3秒待つ、鳴らす、1秒待つ、止める。このじゅんばんにならべよう。',
  '7-4':'かつブロックを使おう。左には温度が28度以上、右にはひとがいるを入れるよ。',
  '7-5':'まず、時刻が7時になるまで待とう。くりかえしの中は、からっぽでだいじょうぶ。7時になったら鳴らして、青ボタンがおされるまで待ってから、止めるよ。',
  '7-6':'明かりをつけたら、ひとがいなくなるまで待とう。それから3秒待って消すよ。ではないブロックは、はんだんの中にあるよ。',
  '7-7':'ひとがいなくなるまで待つ。明かりを消す。3秒待つ。ファンを止める。このじゅんばんだよ。',
  '7-8':'明るさが30以上なら、まず3秒待とう。そのあともう一度明るさを調べて、まだ30以上なら鳴らす。そうでなければ止めるよ。',
  '7-9':'かつブロックを使おう。時刻が7時以上で、明るさが30以上。両方そろったら開ける。そうでなければ閉めるよ。',
  '7-10':'お湯を出すのは、きょりが20以上で、温度が45度より低いときだけ。ブザーは、きょりが20より小さくなったら鳴らそう。もしブロックを2つ、ずっとの中にならべるよ。',
  '7-11':'ずっとブロックの中に、もしブロックを4つならべよう。カーテンは、明るさが30以上のとき。明かりは、暗くてひとがいるとき。エアコンは、28度以上でひとがいるとき。目覚ましは、時刻が7時のときだよ。',
  '8-1':'温度が60度以上なら、ブザーを鳴らして、LEDもつけよう。止めるほうも、2つともわすれずにね。',
  '8-2':'ランプは28度以上、ブザーは31度以上。もしブロックをべつべつに作って、ずっとの中にならべよう。',
  '8-3':'きょりが50より小さいときはランプ。20より小さいときは、ブザーとポンプ。もしブロックを2つならべよう。',
  '8-4':'ひとがいるに、ではないブロックをつけると、ひとがいないという意味になるよ。それと、温度が28度以上を、かつブロックでつなごう。',
  '8-5':'時刻が22時以上、または5時より前。これが夜だよ。それと、ひとがいるを、かつブロックでつなごう。',
  '8-6':'青ボタンがおされたとき、カウントが0なら1ふやそう。そうでなければ、0にもどして、ブザーと明かりを止めるよ。そのあとボタンがはなれるまで待とう。もう1つのもしブロックでは、カウントが1で、ひとがいるときに、警報を鳴らすよ。止めるブロックは、そこには入れないでね。',
  '9-1':'土の水分が50以上なら鳴らす。そうでなければ止める、だよ。',
  '9-2':'きょりのさかいめが2つあるね。ランプのもしブロックと、ブザーのもしブロックを、べつべつに作ろう。',
  '9-3':'明るさが30より小さい。きょりが50より小さい。この2つを、かつブロックでつなごう。',
  '9-4':'温度がマイナス15度以上なら、ファンをつける。そうでなければ消す。数字のブロックには、マイナスの数も入れられるよ。',
  '9-5':'ひとがいるなら、ドアを開けよう。ひとがいなくなるまで待って、それから2秒待つよ。ひとがいないときは、閉めるよ。',
  '9-6':'さいしょに、信号を赤にしておこう。点めつは、消す、0.5秒待つ、青、0.5秒待つ。これを3回くりかえすよ。',
  '9-7':'きょりが60より小さいなら、ランプとブザーをつけて、2秒待ってから閉めよう。きょりが60以上になるまで待ったら、ぜんぶもとにもどすよ。',
  '9-8':'赤ボタンがおされたら、1ふやそう。そして、赤ボタンがはなれるまで待つよ。青ボタンも同じ考え方だよ。さいごに、カウントの数で、信号の色を決めよう。',
  '9-9':'赤ボタンがおされたら、1ふやして、ボタンがはなれるまで待とう。青ボタンがおされたとき、カウントが3なら、開けて、3秒待って、閉める。そうでなければ、1秒だけ鳴らすよ。さいごに、カウントを0にしよう。',
  '10-1':'きょりが15より小さいなら曲がる。そうでなければ進む。これがきほんだよ。90度を45度にかえたり、組み合わせたりして、いろいろな向きに進ませよう。はやさは100まで出せるよ。',
  '10-2':'まず、きょりを調べて、20cmより近ければ止まろう。そうでなければ、ライントレースだよ。黒なら右へ、白なら左へ。',
};
// 読みまちがいを直す表（空白をつめたあとの文に使う）
const YOMI = [
  ['満車・空きの', '駐車場の'], ['はい水', '排水'], ['ドア・', 'ドア'], ['・', '、'], ['」「', '、'],
  ['1-1からが', '1の1からが'], [/（[^（）]{1,4}）/g, ''], [/-(?=\d)/g, 'マイナス'], ['℃', '度'], ['°', '度'], ['①②③', '1、2、3'], ['：', '、'],
  ['通っ', 'とおっ'], ['黒い', 'くろい'], ['じゃ口', '蛇口'], ['おかわり', 'お代わり'], ['人が', 'ひとが'], ['その間', 'そのあいだ'], ['おうちに防犯', 'おうちにぼうはん'],
  ['まどを', '窓を'], ['そのあと', 'そのあと、'],
  ['かんたん', '簡単'], ['値', 'あたい'], ['→', '、'], [/[「」『』]/g, '']];

// 文字を変えても直らない読みは、VOICEVOX の読みがな（' は アクセントの位置）で直す
const KANA = [["オ'オチニ/", "オウチニ'/"]];

const plain = t => t.replace(/<[^>]*>/g, '').replace(/[\s　]+/g, '');  // js/app.js の Voice と同じ
const read = t => YOMI.reduce((s, [a, b]) => s.replaceAll(a instanceof RegExp ? a : a, b), plain(t));
const ctx = vm.createContext({ console }); ctx.window = ctx;
let STAGES;
try { for(const f of ['js/sim.js', 'js/stages.js', 'js/failvoice.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx); STAGES = ctx.window.VPStages.STAGES; }
catch(e){ console.error('stages.js を読めません：', e.message); process.exit(1); }
const CHECK = process.argv.includes('--check'), NEW = process.argv.includes('--new'), args = process.argv.slice(2).filter(a => !a.startsWith('--')), ids = args.length ? args : STAGES.map(s => s.id);
// 失敗した理由：各ステージの 確かめ（checks）から、起こりうる「◯◯が ついていたよ」を ぜんぶ 出す。名前は 文から作るので、ステージが ふえても ずれない
function failLines(){
  const { names, verbs, signals } = ctx.VPSim, F = ctx.VPFailVoice, set = new Set(F.SENTENCES);
  for(const st of STAGES) for(let seed = 1; seed <= (20); seed++){
    let n = seed * 7919; const c = st.build(() => (n = (n * 16807) % 2147483647) / 2147483647), sc = c.script; if(!sc) continue;
    for(const ck of sc.checks) for(const [k, want] of Object.entries(ck.expect)){
      const name = sc.plant && k === 'led' ? '植物ライト（LED）' : (c.names || {})[k] || names[k], head = `1秒のとき（）、${name}が`;
      if(k === 'sig') Object.keys(signals).filter(x => x !== want).forEach(x => set.add(F.text(`${head}「${signals[x]}」だったよ（正しくは「${signals[want]}」）`)));
      else if(k === 'count') set.add(F.text(`${head} 1 だったよ（正しくは 2）`));
      else set.add(F.text(`${head}${((c.verbs || {})[k] || verbs[k])[want ? 1 : 0]}いたよ`));
    }
  }
  return [...set].map(t => ['r_' + createHash('sha1').update(plain(t)).digest('hex').slice(0, 8), t]);
}
const stageLines = s => [...s.talk.map((t, i) => [`${s.id}_${i + 1}`, t]), [`${s.id}_h`, s.hint, HINT_SAY[s.id]]];
const ALL = [...Object.entries(COMMON), ...failLines(), ...STAGES.flatMap(stageLines)];
const lines = (args.length ? STAGES.filter(s => ids.includes(s.id)).flatMap(stageLines) : ALL).filter(([k]) => !NEW || !fs.existsSync(`assets/voice/${k}.mp3`));

const lame = vm.runInNewContext(fs.readFileSync('tools/lame/lamejs.iife.js', 'utf8') + ';lamejs', { Int16Array, Int8Array, Uint8Array, Float32Array, Int32Array, Float64Array, ArrayBuffer, DataView, Math, console });
function mp3(wav){
  const rate = wav.readUInt32LE(24), at = wav.indexOf('data') + 8, n = (wav.length - at) >> 1, pcm = new Int16Array(n);
  for(let i = 0; i < n; i++) pcm[i] = wav.readInt16LE(at + i * 2);
  const enc = new lame.Mp3Encoder(1, rate, 64), out = [];
  for(let i = 0; i < n; i += 1152) out.push(Buffer.from(enc.encodeBuffer(pcm.subarray(i, i + 1152))));
  out.push(Buffer.from(enc.flush())); return [Buffer.concat(out), n / rate];
}
fs.mkdirSync('assets/voice', { recursive:true });
const table = {}; let bad = 0, bytes = 0;
for(const [key, text, say] of lines){
  const r = read(say || text);
  const q = await (await fetch(`${API}/audio_query?speaker=${SPEAKER}&text=${encodeURIComponent(r)}`, { method:'POST' })).json();
  const kana = KANA.reduce((s, [a, b]) => s.replaceAll(a, b), q.kana);
  if(kana !== q.kana){ q.accent_phrases = await (await fetch(`${API}/accent_phrases?speaker=${SPEAKER}&is_kana=true&text=${encodeURIComponent(kana)}`, { method:'POST' })).json(); q.kana = kana; }
  // 確かめ：間（ま）は「、。！？…」の数より 多くならないはず
  const stops = (r.replace(/[、。！？…（）]+$/, '').match(/[、。！？…（）]+/g) || []).length, pauses = q.accent_phrases.filter(p => p.pause_mora).length;
  if(pauses > stops){ bad++; }
  if(CHECK){ console.log(`${pauses > stops ? '×とぎれ ' : ''}${key} ${r}\n   ${q.kana.replace(/['_]/g, '')}`); continue; }
  const wav = Buffer.from(await (await fetch(`${API}/synthesis?speaker=${SPEAKER}`, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ ...q, ...TUNE }) })).arrayBuffer());
  const [m, sec] = mp3(wav); fs.writeFileSync(`assets/voice/${key}.mp3`, m); bytes += m.length;
  console.log(`${pauses > stops ? '×とぎれ' : '○'} ${key} ${sec.toFixed(1)}秒 間${pauses}/${stops}\n   ${q.kana}`);
}
if(CHECK){ console.log(`${lines.length}本 とぎれ ${bad}`); process.exit(); }
// 表は 音声がある せりふ全部。一部だけ作り直しても、ほかの声は消えない
ALL.forEach(([k, t]) => { if(fs.existsSync(`assets/voice/${k}.mp3`)) table[plain(t)] = k; });
fs.writeFileSync('js/voices.js', '/* tools/make-voice.mjs が作る表（手で直さない）。せりふ（空白なし） → assets/voice/ の音声。声：VOICEVOX:ずんだもん */\nwindow.VP_VOICES = ' + JSON.stringify(table, null, 1) + ';\n');
console.log(`${lines.length}本 ${(bytes / 1024).toFixed(0)}KB とぎれ ${bad}`);
