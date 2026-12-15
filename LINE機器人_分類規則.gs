/***** LINE 記帳機器人「Q記帳士」— 聰明分類 *****
 * bot 的程式在 Google Drive 的 Apps Script 專案「個人記帳本」裡（不在這個 repo）。
 *
 * 這份做了什麼：
 *   1. 先查你的帳：記過的項目照你最後一次的類別；
 *      沒有一模一樣的，就找名字互相包含的（「漁先生 晚餐」↔「漁先生」）
 *   2. 沒記過才用關鍵字猜，餐飲放最後；猜不到歸「其他」，不再亂丟餐飲
 *   3. 每筆記完，LINE 下方跳出類別按鈕：
 *      - 猜不到（其他）→ 直接問你是哪類
 *      - 有猜 → 猜錯就點一下換掉
 *      點了就改好，下次同一個項目會直接記對
 *
 * 安裝（約 1 分鐘，舊的「程式碼.gs」完全不用動）：
 *   1. 打開「個人記帳本」Apps Script：
 *      https://script.google.com/d/1N_1BjX1tofdy6nDzrRc-iY06p42i538_2l6opuud8IxMYOKm0mQ3PGL3/edit
 *   2. 左邊「檔案」旁的 ＋ →「指令碼」→ 取名「聰明分類」
 *      → 把裡面預設的內容全部刪掉，貼上這整份 → 按儲存（Ctrl+S / ⌘S）
 *      （這個檔案要排在「程式碼.gs」下面，新增的檔案預設就在下面）
 *   3. 右上「部署」→「管理部署作業」→ 鉛筆 → 版本選「新版本」→「部署」
 *      （網址不會變，App 跟 LINE webhook 都不用改）
 *   完成。傳一則訊息給 bot，第一次會自動把以前分錯的 33 筆舊帳改好。
 *
 * 原理：這個檔案裡的 handleLine_、lineGuessCat_ 跟舊的同名，
 *       Apps Script 會用排在後面的檔案，所以會直接取代舊版。
 ********************************************/

/* ---------- 分類：先查帳，再查關鍵字 ---------- */
var LINE_GUESS_NOTE_ = '';   // 模糊比對時告訴你參考了哪一筆

function lineGuessCat_(text, cats){
  LINE_GUESS_NOTE_ = '';
  var hist = lineHistory_(text, cats);
  // 0) 你以前記過一模一樣的項目 → 照你最後一次的類別（App 或按鈕改過也算）
  if (hist.exact) return hist.exact;
  text = ('' + text).toLowerCase();
  // 1) 直接打類別名稱（「250 交通」「醫療貼布」）→ 就用那個類別
  for (var k = 0; k < cats.length; k++){
    if (cats[k] !== '其他' && text.indexOf(('' + cats[k]).toLowerCase()) >= 0) return cats[k];
  }
  // 2) 關鍵字：越具體越前面
  var map = [
    ['餐飲','(咖啡|星巴克|星冰樂|路易莎|cama|85度c).{0,3}(儲值|加值)'],
    ['醫療','看醫|看病|看診|醫生|醫院|診所|掛號|回診|拿藥|藥局|中藥|牙醫|牙科|眼科|皮膚科|中醫|復健|健保|疫苗|處方|貼布|醫材|體檢|健檢|ok繃|整脊|脊椎|維生素|過敏|醫療用品|護具|繃帶|口罩|枇杷膏|保健|維他命'],
    ['美容','美髮|美甲|美睫|睫毛|做臉|指甲|光療|沙龍|salon|燙髮|剪髮|染髮|護髮|頭髮|髮基因|美容|美美|按摩|spa|護膚|保養|寶藝|洗面乳|洗面奶|卸妝|面膜|精華|乳液|化妝水'],
    ['善心','捐款|捐贈|樂捐|善捐|捐|香油|功德|愛心|公益'],
    ['交際','弔唁|奠儀|白包|帛金|禮金|賀禮|紅包|喜餅|包禮|送禮|禮物|伴手禮|喜酒|彌月|滿月'],
    ['住宿','飯店|hotel|airbnb|民宿|住宿|旅館|訂房|青旅'],
    ['交通','捷運|高鐵|台鐵|火車|計程|小黃|taxi|uber(?!\\s?eats)|停車|加油|中油|油錢|客運|公車|ubike|youbike|悠遊|一卡通|儲值|加值|機票|車票|航空|租車|過路|etag|車費|車資'],
    ['娛樂','電影|影城|ktv|唱歌|遊戲|steam|switch|netflix|spotify|disney|訂閱|展覽|演唱會|門票|遊樂'],
    ['生活','全聯|家樂福|超市|costco|好市多|大潤發|日用|生活用品|居家|水費|電費|電話費|話費|網路費|手機費|瓦斯|房租|管理費|繳費|帳單|保險|保費|洗衣|寵物|水電|勞保|稅|遠傳|中華電信|台灣大哥大|電信|護照|證件|憑證|戶政|貢品|拜拜|租借充電|充電租借'],
    ['購物','購物|百貨|蝦皮|shopee|momo|pchome|博客來|amazon|淘寶|網購|服飾|衣服|外套|洋裝|褲|裙|鞋|包包|飾品|uniqlo|zara|lativ|gozo|3c|電器|家電|藥妝|屈臣|康是美|寶雅|美妝|化妝|眼線|眉筆|隔離霜|口紅|唇膏|粉底|眼藥水|藥膏|感冒藥|成藥|保溫瓶|水壺|sabon|充電線|傳輸線|線材|耳機|手機殼|文具']
  ];
  // 餐飲大網子（食、飲、茶、冰這種單字）放到模糊比對之後
  var broad = ['餐飲','餐|食|飯|麵|咖啡|茶|飲|早餐|午餐|晚餐|早午餐|宵夜|下午茶|拉麵|壽司|火鍋|燒肉|牛排|便當|小吃|甜點|蛋糕|麵包|吐司|冰|手搖|珍奶|奶茶|7-?11|全家|便利|超商|麥當勞|肯德基|摩斯|星巴克|路易莎|cafe|starbucks|foodpanda|ubereats|外送|雙月|黑毛屋|挽肉|漁先生|優橋|餐敘|女子會|果汁|豆漿|優格|豆腐|地瓜|餅乾|零食|水果|柿|蘋果|香蕉|芭樂|草莓|葡萄'];
  for (var i = 0; i < map.length; i++){
    if (new RegExp(map[i][1], 'i').test(text) && cats.indexOf(map[i][0]) >= 0) return map[i][0];
  }
  // 3) 模糊比對：名字互相包含的舊紀錄（「漁先生 晚餐」↔「漁先生」）
  if (hist.fuzzy){ LINE_GUESS_NOTE_ = '參考你記過的「' + hist.fuzzyItem + '」'; return hist.fuzzy; }
  if (new RegExp(broad[1], 'i').test(text) && cats.indexOf(broad[0]) >= 0) return broad[0];
  // 4) 沒中但有「買」（買線、買東西）→ 購物；「買午餐」前面已被餐飲抓走
  if (/買/.test(text) && cats.indexOf('購物') >= 0) return '購物';
  // 5) 都沒中 → 「其他」，不再亂丟餐飲
  return cats.indexOf('其他') >= 0 ? '其他' : cats[cats.length - 1];
}
// 查帳本：exact＝一模一樣的項目（最後一筆）；fuzzy＝名字互相包含的（重疊最長、最近的）
// 比對時忽略大小寫、空白和標點；至少 2 個字才做模糊比對；「其他」不拿來模糊參考
function lineNorm_(s){ return ('' + s).toLowerCase().replace(/[\s（）()「」【】,，.。、!！?？~～\-_/]+/g, ''); }
function lineHistory_(text, cats){
  var res = { exact: null, fuzzy: null, fuzzyItem: '' };
  try {
    var key = lineNorm_(text); if (!key) return res;
    var vals = ensure_().e.getDataRange().getValues(), head = vals[0];
    var ic = head.indexOf('item'), cc = head.indexOf('category'), best = 0;
    for (var i = 1; i < vals.length; i++){
      var it = lineNorm_(vals[i][ic]), c = vals[i][cc];
      if (!it || cats.indexOf(c) < 0) continue;
      if (it === key){ res.exact = c; continue; }
      if (c === '其他') continue;
      var len = 0;
      if (it.length >= 2 && key.indexOf(it) >= 0) len = it.length;          // 你打的包含舊項目
      else if (key.length >= 2 && it.indexOf(key) >= 0) len = key.length;   // 舊項目包含你打的
      if (len && len >= best){ best = len; res.fuzzy = c; res.fuzzyItem = vals[i][ic]; }
    }
  } catch (e) {}
  return res;
}

/* ---------- LINE：記帳後跳類別按鈕，點了就改 ---------- */
// 取代原本的 handleLine_（同名，排在後面的檔案優先）；多處理「點按鈕」事件
function handleLine_(body){
  lineAutoFix_();
  var events = body.events || [];
  for (var i = 0; i < events.length; i++){
    var ev = events[i];
    var isText = ev.type === 'message' && ev.message && ev.message.type === 'text';
    var isTap = ev.type === 'postback' && ev.postback;
    if (!isText && !isTap) continue;
    var uid = (ev.source && ev.source.userId) || '';
    if (LINE_ALLOWED_USER && uid !== LINE_ALLOWED_USER){
      lineReply_(ev.replyToken, '這個記帳本沒有開放給你喔。');
      continue;
    }
    var res;
    if (isTap) res = lineTap_(ev.postback.data);
    else {
      var text = ('' + ev.message.text).trim();
      res = /^(取消|刪除|刪掉|undo)$/i.test(text) ? { text: lineUndo_() } : lineRecordV2_(text);
    }
    if (!LINE_ALLOWED_USER && uid) res.text += '\n（你的 userId：' + uid + ' — 想鎖定只有你能用，把它貼進程式的 LINE_ALLOWED_USER）';
    lineReplyQR_(ev.replyToken, res.text, res.quick);
  }
  return out_({ ok: true });
}

// 跟原本的 lineRecord_ 一樣記帳，另外回傳類別按鈕
function lineRecordV2_(text){
  var cfg = getConfig_();
  var now = new Date();
  LINE_GUESS_NOTE_ = '';
  var p = lineParse_(text, cfg, now);
  if (!p) return { text: '看不懂耶，試試「項目 金額」，例如：7-11 早餐 700' };
  if (p.error) return { text: '找不到金額。把價格放最後，例如：7-11 早餐 700' };
  var cur = cfg.base || 'TWD';
  var rec = {
    id: 'e' + Date.now() + Math.random().toString(36).slice(2,6),
    date: p.date, item: p.item, amount: p.amount, currency: cur, base: p.amount, rateUsed: 1,
    payer: p.payer, method: (LINE_DEFAULT_METHOD || (cfg.methods && cfg.methods[0]) || '其他'),
    category: p.category, kind: p.kind,
    note: 'LINE',
    ts: Date.now(), receipts: '', trip: '', day: '',
    bookType: p.bookType, sourceType: 'linebot', externalId: '', importedFromExternal: false, importedTransactionId: '',
    splitWith: '', splitRatio: ''
  };
  ensure_().e.appendRow(rowOf_(rec));
  PropertiesService.getScriptProperties().setProperty('lastBotEntry', rec.id);
  var bookTxt = (p.bookType === 'family') ? '家庭' : '個人';
  var head = lineSym_(cur) + Math.round(rec.amount);
  var tail = bookTxt + '・' + p.payer + ' 付・' + lineMMDD_(p.date);
  var cats = (cfg.categories && cfg.categories.length) ? cfg.categories : [p.category];
  var quick = lineCatChips_(rec.id, cats, p.category);
  if (p.category === '其他'){
    return { text: '🤔 已記　' + rec.item + '　' + head +
                   '\n不確定是哪一類，先放「其他」・' + tail +
                   '\n👇 點下面選一個，我會記住', quick: quick };
  }
  return { text: '✓ 已記　' + rec.item + '　' + head +
                 '\n' + p.category + '・' + tail +
                 (LINE_GUESS_NOTE_ ? '\n（' + LINE_GUESS_NOTE_ + '）' : '') +
                 '\n分錯了點下面換・打「取消」可刪掉', quick: quick };
}

// 類別按鈕（LINE 最多 13 個）：目前以外的類別 + 刪掉這筆
function lineCatChips_(id, cats, current){
  var items = [];
  for (var i = 0; i < cats.length && items.length < 12; i++){
    if (cats[i] === current) continue;
    items.push({ type: 'action', action: { type: 'postback', label: ('' + cats[i]).slice(0, 20),
      data: 'cat|' + id + '|' + cats[i], displayText: '改成' + cats[i] } });
  }
  items.push({ type: 'action', action: { type: 'postback', label: '刪掉這筆',
    data: 'del|' + id, displayText: '刪掉這筆' } });
  return items;
}

// 處理按鈕
function lineTap_(data){
  var p = ('' + data).split('|');
  if (p[0] === 'cat' && p[1] && p[2]) return { text: lineSetCat_(p[1], p[2]) };
  if (p[0] === 'del' && p[1]){
    var ok = deleteEntry(p[1]);
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('lastBotEntry') === p[1]) props.setProperty('lastBotEntry', '');
    return { text: ok ? '已刪掉這筆 ✓' : '那筆找不到了（可能已被刪）' };
  }
  return { text: '看不懂這個按鈕' };
}

// 改某筆的類別；改完帳本就有紀錄，下次同名項目會照這個記
function lineSetCat_(id, cat){
  var cats = getConfig_().categories || [];
  if (cats.indexOf(cat) < 0) return '沒有「' + cat + '」這個類別';
  var e = ensure_().e, vals = e.getDataRange().getValues(), head = vals[0];
  var ic = head.indexOf('id'), cc = head.indexOf('category'), nc = head.indexOf('item');
  for (var i = 1; i < vals.length; i++){
    if (vals[i][ic] === id){
      e.getRange(i + 1, cc + 1).setValue(cat);
      return '✓ 已改成「' + cat + '」\n下次「' + vals[i][nc] + '」會直接記成' + cat;
    }
  }
  return '那筆找不到了（可能已被刪）';
}

// 回覆訊息（可帶按鈕）
function lineReplyQR_(replyToken, text, quick){
  if (!LINE_TOKEN || !replyToken) return;
  var msg = { type: 'text', text: text };
  if (quick && quick.length) msg.quickReply = { items: quick };
  UrlFetchApp.fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'post', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + LINE_TOKEN },
    payload: JSON.stringify({ replyToken: replyToken, messages: [msg] }),
    muteHttpExceptions: true
  });
}

/* ---------- 一次性修正：以前分錯的 33 筆 ---------- */
// 會在 bot 第一次收到訊息時自動跑一次（記在指令碼屬性 fix1215，之後就不再跑）。
// 想手動跑也可以：上方函式下拉選 fixBotCategories1215 →「執行」，多跑也沒關係。
function lineAutoFix_(){
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('fix1215')) return;
    var n = fixBotCategories1215();
    props.setProperty('fix1215', 'done ' + n + ' @ ' + new Date().toISOString());
  } catch (e) {}
}
// 只改「現在還是舊的錯類別」的那筆；你後來手動改過的不會被蓋掉。
function fixBotCategories1215(){
  var FIX = [ // [id, 原本錯的, 改成]
    ['e1785235904571jzfz', '餐飲', '購物'], // 日幣 sabon
    ['e17856644244923zs8', '餐飲', '購物'], // 保溫瓶 薫
    ['e17860052932821dnt', '餐飲', '生活'], // 貢品
    ['e1786153800730adaf', '餐飲', '美容'], // 髮基因
    ['e1786426091331uvxc', '餐飲', '其他'], // 國民年金（照你 11/10 手動選的）
    ['e1786521540040d680', '餐飲', '購物'], // 美妝（眼藥水
    ['e1787558504414tfor', '餐飲', '交際'], // 劉桑之女彌月
    ['e17877400462211o5j', '餐飲', '購物'], // 化妝品
    ['e17889981400833pus', '餐飲', '購物'], // 水壺Owala
    ['e1789106356214jnoj', '餐飲', '生活'], // 護照媽媽
    ['e17896318007981040', '餐飲', '美容'], // 頭髮
    ['e1790389713622j2gq', '餐飲', '醫療'], // 體檢
    ['e1790750493237e41g', '餐飲', '醫療'], // ok繃
    ['e1790751798872ygzv', '餐飲', '交通'], // 車費
    ['e1790751801586ul10', '餐飲', '交通'], // 車資
    ['e179084293868397sy', '餐飲', '生活'], // 遠傳手機
    ['e1791355870878hui1', '餐飲', '交通'], // 交通
    ['e1791355914658190m', '餐飲', '交通'], // 交通
    ['e1791355934350dtaw', '餐飲', '交通'], // 交通
    ['e17917657034379p0h', '餐飲', '購物'], // allsaint洋裝
    ['e1792133882208qsqn', '餐飲', '醫療'], // Eric 整脊
    ['e1792551528887a86n', '餐飲', '交通'], // 交通
    ['e1792560050279mht1', '餐飲', '醫療'], // 醫療
    ['e1793453579895dta1', '餐飲', '醫療'], // 醫療 Eric脊椎
    ['e1793453604183kf5u', '生活', '購物'], // 康是美眉筆
    ['e1793835740987mf0b', '餐飲', '醫療'], // 維生素d
    ['e1793863236063f4ff', '餐飲', '生活'], // 自然人憑證
    ['e1795179498980wupr', '餐飲', '交通'], // 交通
    ['e1796375785699ivl2', '餐飲', '醫療'], // 脊椎醫療
    ['e1796479116058bxzv', '餐飲', '購物'], // 買線
    ['e1797232556810wluy', '餐飲', '醫療'], // 醫材
    ['e1796269242533tc9r', '餐飲', '美容'], // 舒敏寶藝（保養品）
    ['e1794399287404nck9', '購物', '美容'], // 保養品補充（你手動記的，依你說保養品歸美容）
  ];
  var e = ensure_().e, vals = e.getDataRange().getValues(), head = vals[0];
  var idCol = head.indexOf('id'), catCol = head.indexOf('category'), map = {}, n = 0;
  FIX.forEach(function (f) { map[f[0]] = f; });
  for (var i = 1; i < vals.length; i++) {
    var f = map[vals[i][idCol]];
    if (f && vals[i][catCol] === f[1]) { e.getRange(i + 1, catCol + 1).setValue(f[2]); n++; }
  }
  Logger.log('已修正 ' + n + ' 筆');
  return n;
}
