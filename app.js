/* 蜕变73 · 个人体能与减脂引擎 (100% 本地离线存储版) */
(function () {
  'use strict';

  const STORAGE_KEY = 'fit_engine_73_local_v1';
  const START_WEIGHT = 80.0;
  const CNY_TARGET_WEIGHT = 73.5;
  const START_DATE_STR = '2026-12-06';
  const CNY_DATE_STR = '2027-02-06';

  function getLocalDateStr(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseLocalDate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  const DEFAULT_STATE = {
    settings: {
      privacyMode: false,
      pin: '',
      gymCardActive: true,
      gymEndDate: '2027-01-06',
      soundOn: true,
      canteenPricePer50g: 2.4
    },
    days: {}, // { 'YYYY-MM-DD': { weight, waist, watchKcal, watchMin, waterMl, tasks:{}, morningScore, energyScore, jointStatus, sets:{} } }
    lastWeights: {
      floor_press: { kg: 20, reps: 12 },
      bent_row: { kg: 20, reps: 12 },
      lat_raise: { kg: 4, reps: 15 },
      dead_bug: { kg: 0, reps: 12 },
      glute_bridge: { kg: 24, reps: 15 },
      barbell_rdl: { kg: 22, reps: 12 },
      wall_sit: { kg: 0, reps: 40 },
      curl_calf: { kg: 8, reps: 12 },
      gym_chest: { kg: 35, reps: 12 },
      gym_lat: { kg: 35, reps: 12 },
      gym_row: { kg: 35, reps: 12 },
      gym_ham: { kg: 30, reps: 12 },
      home_goblet: { kg: 16, reps: 12 }
    },
    swimDone: {},
    kegelTotal: 0
  };

  let state = loadState();
  let selectedWorkoutDow = new Date().getDay(); // 0=Sun..6=Sat

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      const parsed = JSON.parse(raw);
      return {
        ...JSON.parse(JSON.stringify(DEFAULT_STATE)),
        ...parsed,
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
        lastWeights: { ...DEFAULT_STATE.lastWeights, ...(parsed.lastWeights || {}) },
        days: parsed.days || {},
        swimDone: parsed.swimDone || {}
      };
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getTodayRecord() {
    const key = getLocalDateStr();
    if (!state.days[key]) {
      state.days[key] = {
        weight: null,
        waist: null,
        watchKcal: null,
        watchMin: null,
        waterMl: 0,
        tasks: {},
        morningScore: 0,
        energyScore: 0,
        jointStatus: 'good',
        sets: {}
      };
    }
    return state.days[key];
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove('show'), 1900);
  }

  // Web Audio gentle tone helper
  let audioCtx = null;
  function playTone(freq = 520, duration = 0.16, type = 'sine') {
    if (!state.settings.soundOn) return;
    try {
      const AudioContextCls = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCls) return;
      if (!audioCtx) audioCtx = new AudioContextCls();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration + 0.02);
    } catch (_) {}
    if (navigator.vibrate) {
      try { navigator.vibrate(35); } catch (_) {}
    }
  }

  // Privacy text helper
  function pText(fullStr, cleanStr) {
    return state.settings.privacyMode ? cleanStr : fullStr;
  }

  // Daily Checklist Definitions
  function getDailyTaskDefs() {
    const dow = new Date().getDay();
    const isRestWed = dow === 3;
    const isSun = dow === 0;
    const isSat = dow === 6;

    let workoutTitle = '20:30 居家哑铃/杠铃 + Switch拳击(关下蹲)';
    if (isRestWed) workoutTitle = '20:30 周三主动恢复：全身与梨状肌拉伸10分钟';
    if (isSat) workoutTitle = isGymActiveNow() ? '周末健身房固定器械 + 浅水区学游泳35分钟' : '周末居家全身综合塑形 + 户外骑行/快走';
    if (isSun) workoutTitle = '爸妈家聚餐控汤控酒 + 饭后陪老婆散步35分钟';

    return [
      { id: 't_breakfast', time: '07:15', title: '早餐：1根玉米 + 2个全蛋 + 1袋纯牛奶', desc: pText('双蛋黄补促睾胆固醇，纯牛奶促尿酸排泄', '双蛋补充上午优质蛋白，纯牛奶促尿酸排泄') },
      { id: 't_stretch1', time: '10:30', title: '上午工位：起立接水 + 坐姿4字拉伸60秒', desc: pText('松解梨状肌治久坐屁股痛，解除盆底血管压迫', '松解臀部深层梨状肌，缓解久坐屁股酸痛') },
      { id: 't_lunch', time: '12:00', title: '公司食堂：戒肉汤改温水 + 2拳菜1.5掌肉1拳饭', desc: '先吃菜肉5分钟再配饭，太油备温水涮一下' },
      { id: 't_caffeine', time: '15:00', title: '下午红线：咖啡浓茶截止 + 第2次坐姿拉伸', desc: pText('清空下午咖啡因，保住夜间REM睡眠睾酮分泌峰值', '避免咖啡因残留影响23:00深度睡眠恢复') },
      { id: 't_dinner', time: '19:20', title: isSun ? '周日晚餐清淡收尾 + 15g南瓜籽' : '10分钟独立快手低嘌呤晚餐 + 15g南瓜籽', desc: pText('避开重油炒菜面条；南瓜籽低嘌呤安全补锌促充血', '避开重油高碳水；一小把原味南瓜籽补充锌镁元素') },
      { id: 't_workout', time: '20:30', title: workoutTitle, desc: 'Apple Watch 目标燃脂心率 126~145 bpm' },
      { id: 't_kegel', time: '22:00', title: pText('5分钟核心机能（正反向凯格尔）跟练', '5分钟核心腹式呼吸与盆底节拍放松'), desc: pText('正收强化锁血硬度，反向放松延长持久控制力', '跟随第3页圆环节拍器完成深呼吸核心控制') },
      { id: 't_sleep', time: '23:00', title: '23:00前关灯睡觉（睡满8小时至07:00）', desc: pText('天然最强促睾与肌肉修复黄金窗口', '黄金8小时睡眠修复代谢与肌肉线条') }
    ];
  }

  // Workout Weekly Plan Definitions
  function isGymActiveNow() {
    if (!state.settings.gymCardActive) return false;
    if (state.settings.gymEndDate) {
      const today = getLocalDateStr();
      if (today > state.settings.gymEndDate) return false;
    }
    return true;
  }

  function getWorkoutPlanForDay(dow) {
    const gymOn = isGymActiveNow();
    const plans = {
      1: {
        badge: '周一 · 居家上肢A',
        title: '上肢倒三角显瘦（宽肩厚胸）+ 拳击20分',
        watchTip: '⌚ Apple Watch 先开「传统力量训练」25分钟，再开「拳击」20分钟（心率控在 126~145 bpm；Switch务必开启下蹲自动完成护膝！）',
        exercises: [
          { id: 'floor_press', name: '地板哑铃/拼装杠铃卧推', target: '4组 × 10-12次', sets: 4, cue: '躺运动垫上，大臂后侧轻触地即推起，零伤肩且高效把胸肌练厚' },
          { id: 'bent_row', name: '俯身双哑铃/杠铃划船', target: '4组 × 10-12次', sets: 4, cue: '屁股后推屈髋、腰背挺直，手肘贴身往小腹拉，练出背部倒三角' },
          { id: 'lat_raise', name: '站姿哑铃侧平举（显瘦王牌）', target: '4组 × 12-15次', sets: 4, cue: '换3~5kg轻片！微屈肘向两侧抬至肩高，把肩练宽视觉腰立细一圈' },
          { id: 'dead_bug', name: '垫上死虫式核心抗伸展', target: '3组 × 12次', sets: 3, cue: '后腰死死贴紧垫子交替伸手脚，强化腰腹耐力不伤腰（重量填0即可）' }
        ]
      },
      2: {
        badge: '周二 · 居家下肢B',
        title: pText('下肢屈髋促睾 & 治屁股痛 + 拳击20分', '下肢后链护膝强化 & 臀肌激活 + 拳击20分'),
        watchTip: pText('⌚ 专攻臀大肌与后侧链：0伤膝盖、直接治久坐屁股痛，更是全身促睾与骨盆充血头号引擎！练完接20分钟Switch拳击。', '⌚ 专攻臀肌与大腿后侧：0伤膝盖、直接缓解久坐屁股痛！练完接20分钟Switch有氧拳击（开启自动下蹲辅助）。'),
        exercises: [
          { id: 'glute_bridge', name: '杠铃/重哑铃负重臀桥（王牌）', target: '4组 × 12-15次', sets: 4, cue: pText('杠铃垫毛巾放胯部，脚跟发力顶臀停顿2秒！治屁股痛+强力促骨盆充血与推进耐力', '杠铃垫毛巾放胯部，脚跟发力顶起臀部夹紧停2秒，激活休眠臀肌护膝护腰') },
          { id: 'barbell_rdl', name: '拼装杠铃罗马尼亚硬拉', target: '4组 × 10-12次', sets: 4, cue: '膝盖微屈锁死角度不蹲！屁股往后推找墙，拉紧大腿后侧再用臀夹回站直' },
          { id: 'wall_sit', name: '浅角度靠墙静蹲（35°护膝版）', target: '3组 × 40秒', sets: 3, cue: '只微蹲35度避开膝痛角，膝盖不超脚尖，次数栏填坚持秒数（如40）' },
          { id: 'curl_calf', name: '站姿哑铃弯举 + 提踵组合', target: '3组 × 12次', sets: 3, cue: '弯举一次顺便踮脚尖提踵一次，修饰手臂线条并促进下肢静脉回流' }
        ]
      },
      3: {
        badge: '周三 · 主动恢复',
        title: '周三神经与关节恢复日（不举铁不打拳）',
        watchTip: '🧘 今晚给身体超量恢复排酸！洗碗后花10分钟做梨状肌拉伸与核心节拍，23:00前早睡掉秤最快。',
        exercises: [
          { id: 'dead_bug', name: '仰卧4字梨状肌拉伸 + 猫牛式松腰', target: '2组 × 60秒', sets: 2, cue: '彻底松开久坐紧绷的屁股深层肌肉与下背部，重量填0、次数填秒数打卡' }
        ]
      },
      4: {
        badge: '周四 · 居家上肢A',
        title: '上肢胸背肩强化 + 拳击20分',
        watchTip: '⌚ 对比周一记录，争取每组多做 1 次或动作更稳！Switch拳击保持 126~145 bpm 燃脂心率。',
        exercises: [
          { id: 'floor_press', name: '地板哑铃/拼装杠铃卧推', target: '4组 × 10-12次', sets: 4, cue: '下落慢数2秒控制离心，胸肌撑起T恤全靠它' },
          { id: 'bent_row', name: '俯身双哑铃/杠铃划船', target: '4组 × 10-12次', sets: 4, cue: '顶峰肩胛骨夹紧停1秒，改善久坐圆肩驼背' },
          { id: 'lat_raise', name: '站姿哑铃侧平举', target: '4组 × 12-15次', sets: 4, cue: '不耸肩借力，感受肩膀外侧酸胀发热' },
          { id: 'dead_bug', name: '死虫式 / 平板支撑交替', target: '3组 × 12次', sets: 3, cue: '收紧核心不塌腰' }
        ]
      },
      5: {
        badge: '周五 · 居家下肢B',
        title: pText('周末前下肢促睾冲刺 + 拳击20分', '周末前下肢后链燃脂 + 拳击20分'),
        watchTip: '⌚ 周五晚练完下肢大肌群，整个周六基础代谢都会处于高位燃脂状态！',
        exercises: [
          { id: 'glute_bridge', name: '杠铃/重哑铃负重臀桥', target: '4组 × 12-15次', sets: 4, cue: '脚后跟踩实垫子，顶峰夹紧臀大肌2秒，膝盖零负担' },
          { id: 'barbell_rdl', name: '拼装杠铃罗马尼亚硬拉', target: '4组 × 10-12次', sets: 4, cue: '杠铃全程贴着大腿滑下至膝盖下方一点，腰背像钢板挺直' },
          { id: 'wall_sit', name: '浅角度靠墙静蹲（护膝强化）', target: '3组 × 45秒', sets: 3, cue: '微蹲35度激活大腿内侧头保护膝关节' },
          { id: 'curl_calf', name: '哑铃锤式弯举 + 站姿提踵', target: '3组 × 12次', sets: 3, cue: '对握哑铃弯举同时练粗小臂与二头肌' }
        ]
      },
      6: gymOn
        ? {
            badge: '周六 · 健身房+学泳',
            title: '健身房固定大器械40分 + 浅水区学游泳35分',
            watchTip: '🏊 健身房轨迹稳定可放心上重量！撸完铁下泳池（Apple Watch开「泳池游泳」自动防水锁屏），水浮力对膝盖0压力！',
            exercises: [
              { id: 'gym_chest', name: '固定器械：坐姿推胸器', target: '4组 × 10-12次', sets: 4, cue: '调整座椅使把手与中下胸齐平，沉肩推出去' },
              { id: 'gym_lat', name: '固定器械：宽握高位下拉', target: '4组 × 10-12次', sets: 4, cue: '挺胸拉向下巴锁骨处，打造穿衣显瘦的宽背倒三角' },
              { id: 'gym_row', name: '固定器械：坐姿划船机', target: '3组 × 12次', sets: 3, cue: '拉到底夹紧后背停顿1秒' },
              { id: 'gym_ham', name: '固定器械：俯卧/坐姿腿弯举或臀推机', target: '3组 × 12次', sets: 3, cue: '绕开膝盖压力精准强化大腿后侧与臀部' }
            ]
          }
        : {
            badge: '周六 · 纯居家综合',
            title: '月卡后纯居家全身塑形 + 30分拳击/户外单车',
            watchTip: '🏠 纯居家模式已启用：全身复合动作拉高心率，练完可拉老婆出门散步或在家双人打拳！',
            exercises: [
              { id: 'glute_bridge', name: '杠铃负重臀桥', target: '4组 × 15次', sets: 4, cue: '髋部发力顶峰收缩2秒' },
              { id: 'floor_press', name: '地板杠铃/哑铃卧推', target: '4组 × 12次', sets: 4, cue: '慢放快推刺激胸肌' },
              { id: 'bent_row', name: '俯身杠铃划船', target: '4组 × 12次', sets: 4, cue: '挺腰收腹拉向肚脐' },
              { id: 'home_goblet', name: '箱式浅蹲（臀碰椅子即起·护膝）', target: '3组 × 12次', sets: 3, cue: '身后放把椅子，双手抱一只哑铃，屁股后坐轻触椅面即站起，安全不伤膝' }
            ]
          },
      0: {
        badge: '周日 · 爸妈家恢复',
        title: '家庭聚餐控酸日 + 陪老婆慢走散步40分',
        watchTip: '🚶 中午爸妈家正常吃好菜（不喝老火肉汤鱼汤、不碰啤酒、米饭半小碗）；饭后带老婆散步消食稳血糖！',
        exercises: [
          { id: 'dead_bug', name: '饭后陪老婆户外散步 + 睡前拉伸', target: '1组 × 40分钟', sets: 1, cue: '次数填散步分钟数打卡即可，轻松愉快开启新一周' }
        ]
      }
    };
    return plans[dow];
  }

  const SWIM_MILESTONES = [
    { id: 'sw1', week: '第1周', title: '扶池边水中呼吸20次 + 抱膝漂浮站起', desc: '嘴在水上大口吸气 → 埋头鼻子慢吐泡泡5秒；学会在1.2m浅水区抱膝踩底站稳就不怕水了' },
    { id: 'sw2', week: '第2周', title: '双手夹耳流线型蹬壁滑行5米 + 扶浮板蛙泳腿', desc: '借一块浮板练「慢收腿 → 勾脚尖外翻 → 用力向后蹬夹水 → 漂行2秒」' },
    { id: 'sw3', week: '第3周', title: '解锁黄金换气口诀：先手抬头吸、后腿低头蹬', desc: '记住手腿绝不同时动：划手抬头吸气 → 伸手低头 → 收腿蹬夹滑行' },
    { id: 'sw4', week: '第4周', title: '独立连续蛙泳换气游完 15~25 米！', desc: '慢节奏舒展滑行，学会游泳后终身拥有0伤膝王牌有氧技能' }
  ];

  const DINNER_RECIPES = [
    { id: 'd1', name: '白灼瘦牛肉生菜荞麦碗', time: '8分钟', meta: '约 510 kcal · 蛋白质 42g · 🟢焯水弃汤低嘌呤', steps: '水开加姜片下瘦牛肉片150g变色捞出（汤倒掉去嘌呤！），另烧水烫生菜250g+半块荞麦面(干重40g)，拌1勺生抽+陈醋+蒜末+几滴香油。' },
    { id: 'd2', name: '空气炸锅去皮鸡腿排 + 微波水蒸蛋', time: '10分钟', meta: '约 490 kcal · 蛋白质 46g · 🟢低碳快速掉秤夜', steps: '去皮鸡腿肉160g加生抽黑胡椒抓匀，空气炸锅180°C烤10分钟（或少油煎熟）；碗打1个蛋加温水微波中火叮3分钟，配大番茄1个直接啃。' },
    { id: 'd3', name: '番茄滑蛋瘦肉北豆腐煲（弃浓汤）', time: '9分钟', meta: '约 520 kcal · 蛋白质 39g · 🟢植物+动物双蛋白', steps: '番茄2个炒出沙加少量水，下北豆腐150g+瘦猪肉片100g煮熟，淋1个蛋液关火撒白胡椒，配半根玉米，只吃菜肉不喝汤底。' },
    { id: 'd4', name: '即食卤牛腱切片 + 微波时蔬玉米盘', time: '5分钟', meta: '约 480 kcal · 蛋白质 44g · 🟢加班累了免开火', steps: '提前备好的低盐卤牛腱切120g蘸醋蒜汁 + 速冻西蓝花胡萝卜200g与甜玉米粒80g放微波炉高火叮4分钟拌海盐黑胡椒。' },
    { id: 'd5', name: '手撕鸡腿丝拌拍黄瓜木耳 + 小红薯', time: '8分钟', meta: '约 495 kcal · 蛋白质 40g · 🟢清爽解腻高饱腹', steps: '去皮鸡腿或鸡胸150g煮熟撕条（弃肉汤）+ 拍黄瓜200g + 焯水木耳 + 蒸红薯100g，生抽香醋少许小米辣拌匀。' },
    { id: 'd6', name: '鲜虾仁滑双蛋配白灼菜心（每周限1次）', time: '8分钟', meta: '约 470 kcal · 蛋白质 41g · 🟡中嘌呤严控110g虾', steps: '鲜虾仁控制在110g以内焯水后与2个鸡蛋少油滑熟，配一大盘白灼菜心/秋葵250g，鲜美满足不超标。' }
  ];

  // Kegel Pacer Presets
  const KEGEL_PRESETS = {
    allround: {
      rounds: 15,
      phases: [
        { key: 'contract', name: '提拉收缩保持', sec: 5, freq: 620, cue: '呼气，会阴PC肌向上提拉锁紧（像憋尿感，屁股大腿别僵硬）' },
        { key: 'reverse', name: '反向吸气舒张', sec: 6, freq: 392, cue: '深吸气鼓肚子，主动把盆底肌向下柔和推开彻底放松（持久关键！）' },
        { key: 'relax', name: '自然平缓呼吸', sec: 3, freq: 480, cue: '全身自然放松过渡，准备下一轮' }
      ]
    },
    control: {
      rounds: 14,
      phases: [
        { key: 'reverse', name: '深吸反向扩张', sec: 7, freq: 392, cue: '慢吸气入小腹，感受盆底像降落伞柔和向下打开，降低神经兴奋度' },
        { key: 'contract', name: '轻度收缩感知', sec: 3, freq: 580, cue: '用6成力轻提盆底肌3秒，感知收缩与放松的反差' },
        { key: 'relax', name: '呼气彻底放空', sec: 5, freq: 460, cue: '慢呼气，让会阴与臀部彻底松软归零' }
      ]
    },
    office: {
      rounds: 12,
      phases: [
        { key: 'contract', name: '隐蔽提拉充血', sec: 4, freq: 560, cue: '坐姿挺腰，轻轻收缩提拉会阴4秒促进久坐盆腔血液流动' },
        { key: 'reverse', name: '腹式吸气松解', sec: 6, freq: 400, cue: '吸气放松臀部与盆底6秒，解除坐骨压迫' }
      ]
    }
  };

  // ==================== RENDER FUNCTIONS ====================
  function renderAll() {
    renderHeaderAndPrivacy();
    renderHeroAndMetrics();
    renderWaterAndCaffeine();
    renderDailyTasks();
    renderVitalityScores();
    renderWorkoutTab();
    renderDietTab();
    renderKegelStatic();
    renderStatsAndCharts();
  }

  function renderHeaderAndPrivacy() {
    const now = new Date();
    const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const plan = getWorkoutPlanForDay(now.getDay());
    document.getElementById('headerDayBadge').textContent = plan.badge;
    document.getElementById('headerDateSub').textContent = `${getLocalDateStr(now)} ${weekNames[now.getDay()]} · ${pText('减脂促睾控酸闭环', '科学减脂控酸闭环')}`;

    const pBtn = document.getElementById('privacyToggleBtn');
    const pIcon = document.getElementById('privacyIcon');
    const pLbl = document.getElementById('privacyLabel');
    if (state.settings.privacyMode) {
      pBtn.classList.add('is-private');
      pIcon.textContent = '🔒';
      pLbl.textContent = '隐私保护中';
      document.getElementById('navKegelLabel').textContent = '核心呼吸';
      document.getElementById('kegelHeaderTitle').textContent = '⚡ 核心腹式呼吸节拍器';
    } else {
      pBtn.classList.remove('is-private');
      pIcon.textContent = '🔓';
      pLbl.textContent = '完整模式';
      document.getElementById('navKegelLabel').textContent = '核心机能';
      document.getElementById('kegelHeaderTitle').textContent = '⚡ 核心机能正反向节拍器';
    }

    document.querySelectorAll('.privacy-sensitive').forEach((el) => {
      if (state.settings.privacyMode) {
        el.classList.add('hidden-by-privacy');
      } else {
        el.classList.remove('hidden-by-privacy');
      }
    });
  }

  function getLatestWeight() {
    const keys = Object.keys(state.days).sort();
    for (let i = keys.length - 1; i >= 0; i--) {
      const w = state.days[keys[i]].weight;
      if (w && !isNaN(w)) return Number(w);
    }
    return START_WEIGHT;
  }

  function renderHeroAndMetrics() {
    const today = parseLocalDate(getLocalDateStr());
    const cny = parseLocalDate(CNY_DATE_STR);
    const diffDays = Math.max(0, Math.round((cny - today) / 86400000));
    document.getElementById('cnyDaysLeftBadge').textContent = diffDays > 0 ? `距2027春节 ${diffDays} 天` : '春节里程碑已达';

    const curW = getLatestWeight();
    document.getElementById('kpiCurrentWeight').textContent = curW.toFixed(1);

    const totalNeedLose = START_WEIGHT - CNY_TARGET_WEIGHT; // 6.5kg
    const lost = Math.max(0, START_WEIGHT - curW);
    const remain = Math.max(0, curW - CNY_TARGET_WEIGHT);
    const pct = Math.min(100, Math.max(4, (lost / totalNeedLose) * 100));

    document.getElementById('cnyProgressBar').style.width = `${pct.toFixed(1)}%`;
    document.getElementById('cnyLostText').textContent = `已减 ${(START_WEIGHT - curW).toFixed(1)} kg（起点 80.0kg）`;
    document.getElementById('cnyRemainText').textContent = remain > 0 ? `距春节73.5kg差 ${remain.toFixed(1)} kg` : '🎉 已达成春节目标！';

    const bmi = curW / (1.65 * 1.65);
    document.getElementById('todayBmiTag').textContent = `BMI ${bmi.toFixed(1)}`;

    const rec = getTodayRecord();
    const wInput = document.getElementById('inputWeight');
    const waistInput = document.getElementById('inputWaist');
    const kcalInput = document.getElementById('inputWatchKcal');
    const minInput = document.getElementById('inputWatchMin');

    if (document.activeElement !== wInput) wInput.value = rec.weight ?? '';
    if (document.activeElement !== waistInput) waistInput.value = rec.waist ?? '';
    if (document.activeElement !== kcalInput) kcalInput.value = rec.watchKcal ?? '';
    if (document.activeElement !== minInput) minInput.value = rec.watchMin ?? '';
  }

  function renderWaterAndCaffeine() {
    const rec = getTodayRecord();
    const ml = rec.waterMl || 0;
    document.getElementById('waterCurrentText').textContent = ml;
    const pct = Math.min(100, (ml / 2800) * 100);
    document.getElementById('waterProgressBar').style.width = `${pct}%`;

    const hour = new Date().getHours();
    document.getElementById('caffeineBanner').style.display = (hour >= 15 && hour < 23) ? 'flex' : 'none';
  }

  function renderDailyTasks() {
    const rec = getTodayRecord();
    const defs = getDailyTaskDefs();
    const container = document.getElementById('dailyTaskList');
    let doneCount = 0;

    container.innerHTML = defs.map((t) => {
      const isDone = !!rec.tasks[t.id];
      if (isDone) doneCount++;
      return `
        <div class="task-item ${isDone ? 'done' : ''}" data-task-id="${t.id}">
          <div class="task-check">${isDone ? '✓' : ''}</div>
          <div class="task-body">
            <div class="task-time">${t.time}</div>
            <div class="task-title">${t.title}</div>
            <div class="task-desc">${t.desc}</div>
          </div>
        </div>
      `;
    }).join('');

    document.getElementById('taskDoneCountTag').textContent = `${doneCount} / ${defs.length} 完成`;
  }

  function renderVitalityScores() {
    const rec = getTodayRecord();
    const mWrap = document.getElementById('morningScorePills');
    const eWrap = document.getElementById('energyScorePills');

    mWrap.innerHTML = [1, 2, 3, 4, 5].map((n) =>
      `<button type="button" class="score-pill ${rec.morningScore === n ? 'active' : ''}" data-mscore="${n}">${n}</button>`
    ).join('');

    eWrap.innerHTML = [1, 2, 3, 4, 5].map((n) =>
      `<button type="button" class="score-pill ${rec.energyScore === n ? 'active' : ''}" data-escore="${n}">${n}</button>`
    ).join('');

    document.querySelectorAll('#jointStatusPills .joint-pill').forEach((btn) => {
      const val = btn.getAttribute('data-joint');
      btn.className = 'joint-pill';
      if (rec.jointStatus === val) {
        btn.classList.add(`active-${val}`);
      }
    });
    document.getElementById('jointAdviceBanner').style.display = rec.jointStatus === 'bad' ? 'flex' : 'none';
  }

  // ==================== WORKOUT TAB ====================
  function renderWorkoutTab() {
    const gymOn = isGymActiveNow();
    const gymBtn = document.getElementById('toggleGymModeBtn');
    gymBtn.textContent = gymOn ? '🏛️ 健身房月卡生效中' : '🏠 纯居家模式(无月卡)';

    const dayLabels = [
      { dow: 1, txt: '周一·上肢A' },
      { dow: 2, txt: '周二·下肢B' },
      { dow: 3, txt: '周三·恢复' },
      { dow: 4, txt: '周四·上肢A' },
      { dow: 5, txt: '周五·下肢B' },
      { dow: 6, txt: gymOn ? '周六·健身房学泳' : '周六·居家综合' },
      { dow: 0, txt: '周日·爸妈家' }
    ];

    document.getElementById('workoutDayTabs').innerHTML = dayLabels.map((d) =>
      `<button type="button" class="day-pill ${selectedWorkoutDow === d.dow ? 'active' : ''}" data-dow="${d.dow}">${d.txt}</button>`
    ).join('');

    const plan = getWorkoutPlanForDay(selectedWorkoutDow);
    document.getElementById('workoutPlanTitle').textContent = plan.title;
    document.getElementById('watchWorkoutTip').innerHTML = `<span>💡</span><div>${plan.watchTip}</div>`;

    const rec = getTodayRecord();
    let totalVol = 0;

    const listHtml = plan.exercises.map((ex) => {
      const savedSets = rec.sets[ex.id] || [];
      const fallback = state.lastWeights[ex.id] || { kg: 10, reps: 12 };
      let rowsHtml = '';

      for (let i = 0; i < ex.sets; i++) {
        const s = savedSets[i] || { kg: fallback.kg, reps: fallback.reps, done: false };
        if (s.done) {
          totalVol += (Number(s.kg) > 0 ? Number(s.kg) : 0) * (Number(s.reps) || 0);
        }
        rowsHtml += `
          <div class="set-row" data-ex="${ex.id}" data-idx="${i}">
            <div class="set-idx">第${i + 1}组</div>
            <div class="set-input-wrap">
              <input type="number" step="1" min="0" max="200" class="set-kg-input" value="${s.kg}" aria-label="重量公斤" />
              <span class="set-unit">kg</span>
            </div>
            <div class="set-input-wrap">
              <input type="number" step="1" min="1" max="300" class="set-reps-input" value="${s.reps}" aria-label="次数或秒数" />
              <span class="set-unit">次/秒</span>
            </div>
            <button type="button" class="set-done-btn ${s.done ? 'done' : ''}">${s.done ? '✓ 完成' : '打卡'}</button>
          </div>
        `;
      }

      return `
        <div class="exercise-card">
          <div class="ex-head">
            <div class="ex-name">${ex.name}</div>
            <div class="ex-target">${ex.target}</div>
          </div>
          <div class="ex-cue">${ex.cue}</div>
          ${rowsHtml}
        </div>
      `;
    }).join('');

    document.getElementById('exerciseLoggerList').innerHTML = listHtml;
    document.getElementById('workoutVolumeTag').textContent = `今日容量 ${totalVol} kg`;

    // Swim guide on Saturday when Gym Mode is active
    const swimCard = document.getElementById('swimGuideCard');
    if (selectedWorkoutDow === 6 && gymOn) {
      swimCard.style.display = 'block';
      document.getElementById('swimMilestoneList').innerHTML = SWIM_MILESTONES.map((m) => {
        const done = !!state.swimDone[m.id];
        return `
          <div class="task-item ${done ? 'done' : ''}" data-swim-id="${m.id}">
            <div class="task-check">${done ? '✓' : ''}</div>
            <div class="task-body">
              <div class="task-time">${m.week}</div>
              <div class="task-title">${m.title}</div>
              <div class="task-desc">${m.desc}</div>
            </div>
          </div>
        `;
      }).join('');
    } else {
      swimCard.style.display = 'none';
    }
  }

  // Rest Countdown Timer
  let restInterval = null;
  let restRemainSec = 0;

  function startRestTimer(seconds = 60) {
    restRemainSec = seconds;
    const bar = document.getElementById('restTimerBar');
    bar.classList.add('active');
    updateRestTimerText();
    clearInterval(restInterval);
    restInterval = setInterval(() => {
      restRemainSec--;
      if (restRemainSec <= 0) {
        clearInterval(restInterval);
        bar.classList.remove('active');
        playTone(680, 0.25, 'triangle');
        showToast('⚡ 组间休息结束，开始下一组！');
      } else {
        updateRestTimerText();
      }
    }, 1000);
  }

  function updateRestTimerText() {
    const m = String(Math.floor(restRemainSec / 60)).padStart(2, '0');
    const s = String(restRemainSec % 60).padStart(2, '0');
    document.getElementById('restTimerCount').textContent = `${m}:${s}`;
  }

  // ==================== KEGEL PACER & STRETCH TIMER ====================
  let kegelTimer = null;
  let kegelRunning = false;

  function renderKegelStatic() {
    document.getElementById('kegelTotalBadge').textContent = `累计 ${state.kegelTotal || 0} 次`;
    document.getElementById('kegelSoundBtn').textContent = state.settings.soundOn ? '🔔 提示音:开' : '🔕 提示音:关';
    if (!kegelRunning) {
      document.getElementById('pacerCueText').textContent = pText(
        '秘诀：正收缩提升锁血硬度，反向放松（配合吸气鼓肚子）延长持久控制力！',
        '秘诀：呼气轻提核心盆底，深吸气鼓肚子把盆底彻底舒张放平！'
      );
    }
  }

  function toggleKegelPacer() {
    const startBtn = document.getElementById('kegelStartBtn');
    const ring = document.getElementById('pacerRing');
    const secEl = document.getElementById('pacerSec');
    const nameEl = document.getElementById('pacerPhaseName');
    const cueEl = document.getElementById('pacerCueText');
    const roundEl = document.getElementById('pacerRoundInfo');

    if (kegelRunning) {
      clearInterval(kegelTimer);
      kegelRunning = false;
      ring.className = 'ring-circle';
      secEl.textContent = '已停';
      nameEl.textContent = '点击重新开始';
      startBtn.textContent = '▶️ 开始跟练';
      return;
    }

    const presetKey = document.getElementById('kegelPresetSelect').value;
    const preset = KEGEL_PRESETS[presetKey] || KEGEL_PRESETS.allround;

    kegelRunning = true;
    startBtn.textContent = '⏹️ 结束跟练';
    let round = 1;
    let phaseIdx = 0;
    let secLeft = preset.phases[0].sec;

    function applyPhaseUI() {
      const ph = preset.phases[phaseIdx];
      ring.className = `ring-circle phase-${ph.key}`;
      secEl.textContent = `${secLeft}s`;
      nameEl.textContent = ph.name;
      cueEl.textContent = state.settings.privacyMode
        ? ph.cue.replace(/持久|锁血硬度|会阴PC肌/g, '核心稳定')
        : ph.cue;
      roundEl.textContent = `第 ${round} / ${preset.rounds} 轮`;
    }

    playTone(preset.phases[0].freq, 0.18);
    applyPhaseUI();

    kegelTimer = setInterval(() => {
      secLeft--;
      if (secLeft <= 0) {
        phaseIdx++;
        if (phaseIdx >= preset.phases.length) {
          phaseIdx = 0;
          round++;
          if (round > preset.rounds) {
            clearInterval(kegelTimer);
            kegelRunning = false;
            ring.className = 'ring-circle';
            secEl.textContent = '完成!';
            nameEl.textContent = '今日已打卡';
            startBtn.textContent = '▶️ 再练一组';
            playTone(784, 0.32, 'triangle');
            state.kegelTotal = (state.kegelTotal || 0) + 1;
            const rec = getTodayRecord();
            rec.tasks.t_kegel = true;
            saveState();
            renderKegelStatic();
            renderDailyTasks();
            showToast('🎉 核心节拍跟练完成，已自动打勾！');
            return;
          }
        }
        const nextPh = preset.phases[phaseIdx];
        secLeft = nextPh.sec;
        playTone(nextPh.freq, 0.16);
      }
      applyPhaseUI();
    }, 1000);
  }

  // Piriformis 60s Stretch Timer
  let stretchTimer = null;
  function startStretchTimer() {
    clearInterval(stretchTimer);
    let sec = 60;
    const txt = document.getElementById('stretchTimerText');
    const btn = document.getElementById('stretchStartBtn');
    btn.textContent = '⏳ 拉伸进行中...';
    playTone(520, 0.15);

    const tick = () => {
      if (sec > 30) {
        txt.textContent = `右腿搭左膝：${sec - 30}s`;
      } else if (sec === 30) {
        playTone(660, 0.22);
        txt.textContent = `🔄 换左腿搭右膝：30s`;
      } else if (sec > 0) {
        txt.textContent = `左腿搭右膝：${sec}s`;
      } else {
        clearInterval(stretchTimer);
        txt.textContent = '✓ 左右各30秒已完成';
        btn.textContent = '⏱️ 再做一组';
        playTone(784, 0.25);
        const rec = getTodayRecord();
        if (!rec.tasks.t_stretch1) rec.tasks.t_stretch1 = true;
        else rec.tasks.t_caffeine = true;
        saveState();
        renderDailyTasks();
        showToast('🪑 梨状肌松解完成，屁股与坐骨轻松多了！');
      }
      sec--;
    };
    tick();
    stretchTimer = setInterval(tick, 1000);
  }

  // ==================== DIET & CANTEEN CALCULATOR ====================
  let highlightedDinnerId = null;

  function renderDietTab() {
    const priceInput = document.getElementById('canteenPricePer50g');
    if (document.activeElement !== priceInput) {
      priceInput.value = state.settings.canteenPricePer50g;
    }
    updateCanteenCalc();

    document.getElementById('dinnerRecipeList').innerHTML = DINNER_RECIPES.map((r) => `
      <div class="recipe-card ${highlightedDinnerId === r.id ? 'highlighted' : ''}" id="recipe-${r.id}">
        <div class="recipe-title">
          <span>${r.name}</span>
          <span style="color:var(--cyan); font-size:12px;">⏱️ ${r.time}</span>
        </div>
        <div class="recipe-meta">${r.meta}</div>
        <p class="recipe-steps">${r.steps}</p>
      </div>
    `).join('');
  }

  function updateCanteenCalc() {
    const price50 = Math.max(0.1, Number(document.getElementById('canteenPricePer50g').value) || 2.4);
    const riceG = Math.max(0, Number(document.getElementById('canteenRiceG').value) || 0);
    const vegG = Math.max(0, Number(document.getElementById('canteenVegG').value) || 0);
    const meatG = Math.max(0, Number(document.getElementById('canteenMeatG').value) || 0);
    const rinsed = document.getElementById('canteenRinseOil').checked;
    const soup = document.getElementById('canteenMeatSoup').checked;

    if (state.settings.canteenPricePer50g !== price50) {
      state.settings.canteenPricePer50g = price50;
      saveState();
    }

    // Dishes weighed together; rice usually cheap/free or ~1-2 RMB, estimate dish weight cost + 1.5 RMB rice
    const dishWeightCost = ((vegG + meatG) / 50) * price50 + (riceG > 0 ? 1.5 : 0);
    let kcal = riceG * 1.16 + vegG * 0.45 + meatG * 1.65 + 95; // +95 cafeteria cooking oil baseline
    if (rinsed && (vegG + meatG) > 0) kcal = Math.max(120, kcal - 90);
    if (soup) kcal += 110;

    const prot = riceG * 0.026 + vegG * 0.018 + meatG * 0.21;

    document.getElementById('calcCostVal').textContent = dishWeightCost.toFixed(1);
    document.getElementById('calcKcalVal').textContent = Math.round(kcal);
    document.getElementById('calcProtVal').textContent = Math.round(prot);

    const soupAlert = document.getElementById('canteenSoupAlert');
    const badge = document.getElementById('canteenPurineBadge');
    if (soup) {
      soupAlert.style.display = 'flex';
      badge.className = 'card-tag tag-rose';
      badge.textContent = '🔴 肉汤高嘌呤危险';
    } else if (meatG > 250) {
      soupAlert.style.display = 'none';
      badge.className = 'card-tag tag-amber';
      badge.textContent = '🟡 肉量偏多注意多喝水';
    } else {
      soupAlert.style.display = 'none';
      badge.className = 'card-tag tag-emerald';
      badge.textContent = '🟢 控酸减脂黄金配比';
    }
  }

  // ==================== SVG CHARTS & SETTINGS ====================
  function renderStatsAndCharts() {
    document.getElementById('settingPinInput').value = state.settings.pin || '';
    document.getElementById('settingGymEndInput').value = state.settings.gymEndDate || '';

    const entries = Object.keys(state.days)
      .sort()
      .map((d) => ({ date: d, ...state.days[d] }));

    const weightPts = entries.filter((e) => e.weight && !isNaN(e.weight));
    document.getElementById('chartCountTag').textContent = `${weightPts.length} 天记录`;

    renderWeightSvg(weightPts);
    renderVitalitySvg(entries.filter((e) => e.morningScore > 0 || e.energyScore > 0).slice(-14));
  }

  function renderWeightSvg(pts) {
    const svg = document.getElementById('weightChartSvg');
    const W = 360, H = 185;
    const padL = 36, padR = 16, padT = 18, padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allWeights = [80.5, 73.0, ...pts.map((p) => Number(p.weight))];
    const minW = Math.floor(Math.min(...allWeights) - 0.5);
    const maxW = Math.ceil(Math.max(...allWeights) + 0.5);

    const yOf = (w) => padT + ((maxW - w) / (maxW - minW || 1)) * plotH;

    let gridHtml = '';
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const val = minW + ((maxW - minW) / steps) * i;
      const y = yOf(val);
      gridHtml += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148,163,184,0.12)" stroke-width="1"/>`;
      gridHtml += `<text x="${padL - 5}" y="${y + 4}" fill="#64748b" font-size="10" text-anchor="end">${val.toFixed(0)}</text>`;
    }

    // Ideal reference line from 80.0 to 73.5
    const yStart = yOf(80.0);
    const yGoal = yOf(73.5);
    const goalLine = `
      <line x1="${padL}" y1="${yStart}" x2="${W - padR}" y2="${yGoal}" stroke="rgba(226,232,240,0.32)" stroke-width="1.5" stroke-dasharray="4 4"/>
      <text x="${W - padR}" y="${yGoal - 5}" fill="#94a3b8" font-size="9.5" text-anchor="end">春节目标 73.5kg</text>
    `;

    let dataHtml = '';
    if (pts.length === 0) {
      dataHtml = `<text x="${W / 2}" y="${H / 2}" fill="#94a3b8" font-size="12" text-anchor="middle">在「今日作战」录入第1次空腹体重后自动生成曲线</text>`;
    } else {
      const coords = pts.map((p, idx) => {
        const x = pts.length === 1 ? padL + plotW * 0.25 : padL + (idx / (pts.length - 1)) * plotW;
        const y = yOf(Number(p.weight));
        return { x, y, w: Number(p.weight), label: p.date.slice(5) };
      });

      if (coords.length > 1) {
        const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
        dataHtml += `<polyline fill="none" stroke="#10b981" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${poly}"/>`;
      }

      coords.forEach((c, idx) => {
        dataHtml += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="#10b981" stroke="#0b1120" stroke-width="1.5"/>`;
        if (idx === 0 || idx === coords.length - 1 || coords.length <= 6) {
          dataHtml += `<text x="${c.x.toFixed(1)}" y="${c.y - 7}" fill="#a7f3d0" font-size="10" font-weight="700" text-anchor="middle">${c.w.toFixed(1)}</text>`;
          dataHtml += `<text x="${c.x.toFixed(1)}" y="${H - 7}" fill="#64748b" font-size="9.5" text-anchor="middle">${c.label}</text>`;
        }
      });
    }

    svg.innerHTML = gridHtml + goalLine + dataHtml;
  }

  function renderVitalitySvg(pts) {
    const svg = document.getElementById('vitalityChartSvg');
    const W = 360, H = 165;
    const padL = 28, padR = 14, padT = 16, padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const yOf = (s) => padT + ((5 - s) / 4) * plotH;

    let html = '';
    for (let s = 1; s <= 5; s++) {
      const y = yOf(s);
      html += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148,163,184,0.12)" stroke-width="1"/>`;
      html += `<text x="${padL - 6}" y="${y + 3}" fill="#64748b" font-size="10" text-anchor="end">${s}</text>`;
    }

    if (pts.length === 0) {
      html += `<text x="${W / 2}" y="${H / 2}" fill="#94a3b8" font-size="12" text-anchor="middle">每日点选晨间充血与精力星级后显示变化趋势</text>`;
    } else {
      const mCoords = [];
      const eCoords = [];
      pts.forEach((p, i) => {
        const x = pts.length === 1 ? padL + plotW / 2 : padL + (i / (pts.length - 1)) * plotW;
        if (p.morningScore > 0) mCoords.push({ x, y: yOf(p.morningScore) });
        if (p.energyScore > 0) eCoords.push({ x, y: yOf(p.energyScore) });
        if (i === 0 || i === pts.length - 1 || pts.length <= 7) {
          html += `<text x="${x.toFixed(1)}" y="${H - 6}" fill="#64748b" font-size="9.5" text-anchor="middle">${p.date.slice(5)}</text>`;
        }
      });

      if (mCoords.length > 1) {
        html += `<polyline fill="none" stroke="#a78bfa" stroke-width="2.4" points="${mCoords.map((c) => `${c.x},${c.y}`).join(' ')}"/>`;
      }
      if (eCoords.length > 1) {
        html += `<polyline fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="3 3" points="${eCoords.map((c) => `${c.x},${c.y}`).join(' ')}"/>`;
      }
      mCoords.forEach((c) => {
        html += `<circle cx="${c.x}" cy="${c.y}" r="3.5" fill="#a78bfa"/>`;
      });
      eCoords.forEach((c) => {
        html += `<circle cx="${c.x}" cy="${c.y}" r="3" fill="#38bdf8"/>`;
      });
    }
    svg.innerHTML = html;
  }

  // ==================== EVENT LISTENERS ====================
  function bindEvents() {
    // Bottom Tab Navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(target).classList.add('active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // Privacy Shield Toggle
    document.getElementById('privacyToggleBtn').addEventListener('click', () => {
      if (!state.settings.privacyMode) {
        state.settings.privacyMode = true;
        saveState();
        renderAll();
        showToast('🔒 已开启隐私保护模式');
      } else {
        if (state.settings.pin && state.settings.pin.length > 0) {
          document.getElementById('pinVerifyInput').value = '';
          document.getElementById('pinModal').classList.add('open');
          setTimeout(() => document.getElementById('pinVerifyInput').focus(), 80);
        } else {
          state.settings.privacyMode = false;
          saveState();
          renderAll();
          showToast('🔓 已切回完整模式');
        }
      }
    });

    document.getElementById('pinCancelBtn').addEventListener('click', () => {
      document.getElementById('pinModal').classList.remove('open');
    });

    document.getElementById('pinConfirmBtn').addEventListener('click', () => {
      const val = document.getElementById('pinVerifyInput').value.trim();
      if (val === state.settings.pin) {
        state.settings.privacyMode = false;
        saveState();
        document.getElementById('pinModal').classList.remove('open');
        renderAll();
        showToast('🔓 解锁成功');
      } else {
        showToast('❌ 密码不正确');
      }
    });

    // Save Today Body & Watch Metrics
    document.getElementById('saveMetricsBtn').addEventListener('click', () => {
      const rec = getTodayRecord();
      const w = parseFloat(document.getElementById('inputWeight').value);
      const waist = parseFloat(document.getElementById('inputWaist').value);
      const kcal = parseInt(document.getElementById('inputWatchKcal').value, 10);
      const min = parseInt(document.getElementById('inputWatchMin').value, 10);

      if (!isNaN(w) && w > 35 && w < 200) rec.weight = Number(w.toFixed(1));
      if (!isNaN(waist) && waist > 40 && waist < 160) rec.waist = Number(waist.toFixed(1));
      if (!isNaN(kcal) && kcal >= 0) rec.watchKcal = kcal;
      if (!isNaN(min) && min >= 0) rec.watchMin = min;

      saveState();
      renderHeroAndMetrics();
      renderStatsAndCharts();
      showToast('💾 今日体征与手表消耗已保存！');
    });

    // Water Intake Buttons
    document.querySelectorAll('[data-water]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = parseInt(btn.getAttribute('data-water'), 10);
        const isMilk = btn.getAttribute('data-milk') === '1';
        const rec = getTodayRecord();
        rec.waterMl = Math.max(0, (rec.waterMl || 0) + delta);
        if (isMilk) rec.tasks.t_breakfast = true;
        saveState();
        renderWaterAndCaffeine();
        renderDailyTasks();
        showToast(delta > 0 ? `💧 已记录 +${delta}ml（累计 ${rec.waterMl}ml）` : '已撤回 250ml');
      });
    });

    // Daily Checklist Delegation
    document.getElementById('dailyTaskList').addEventListener('click', (e) => {
      const item = e.target.closest('.task-item');
      if (!item) return;
      const tid = item.getAttribute('data-task-id');
      const rec = getTodayRecord();
      rec.tasks[tid] = !rec.tasks[tid];
      if (rec.tasks[tid]) playTone(600, 0.1);
      saveState();
      renderDailyTasks();
    });

    // Vitality Scores & Joint Status
    document.getElementById('morningScorePills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mscore]');
      if (!btn) return;
      const rec = getTodayRecord();
      rec.morningScore = parseInt(btn.getAttribute('data-mscore'), 10);
      saveState();
      renderVitalityScores();
      renderStatsAndCharts();
      showToast('🌅 晨间状态已记录');
    });

    document.getElementById('energyScorePills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-escore]');
      if (!btn) return;
      const rec = getTodayRecord();
      rec.energyScore = parseInt(btn.getAttribute('data-escore'), 10);
      saveState();
      renderVitalityScores();
      renderStatsAndCharts();
      showToast('⚡ 日间精力已记录');
    });

    document.getElementById('jointStatusPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-joint]');
      if (!btn) return;
      const rec = getTodayRecord();
      rec.jointStatus = btn.getAttribute('data-joint');
      saveState();
      renderVitalityScores();
    });

    // Workout Day Tabs & Gym Mode Switch
    document.getElementById('toggleGymModeBtn').addEventListener('click', () => {
      state.settings.gymCardActive = !state.settings.gymCardActive;
      saveState();
      renderWorkoutTab();
      renderDailyTasks();
      showToast(state.settings.gymCardActive ? '🏛️ 已切换至健身房月卡模式' : '🏠 已切换至纯居家训练模式');
    });

    document.getElementById('workoutDayTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-dow]');
      if (!btn) return;
      selectedWorkoutDow = parseInt(btn.getAttribute('data-dow'), 10);
      renderWorkoutTab();
    });

    // Exercise Set Logger Delegation
    document.getElementById('exerciseLoggerList').addEventListener('click', (e) => {
      const btn = e.target.closest('.set-done-btn');
      if (!btn) return;
      const row = btn.closest('.set-row');
      const exId = row.getAttribute('data-ex');
      const idx = parseInt(row.getAttribute('data-idx'), 10);
      const kg = parseFloat(row.querySelector('.set-kg-input').value) || 0;
      const reps = parseInt(row.querySelector('.set-reps-input').value, 10) || 0;

      const rec = getTodayRecord();
      if (!rec.sets[exId]) rec.sets[exId] = [];
      const prevDone = rec.sets[exId][idx]?.done || false;
      const nextDone = !prevDone;

      rec.sets[exId][idx] = { kg, reps, done: nextDone };
      state.lastWeights[exId] = { kg, reps };

      // Auto check today's workout task if >= 3 sets completed today
      const totalDoneSets = Object.values(rec.sets).flat().filter((s) => s && s.done).length;
      if (totalDoneSets >= 3) rec.tasks.t_workout = true;

      saveState();
      renderWorkoutTab();
      renderDailyTasks();

      if (nextDone) {
        playTone(640, 0.14);
        startRestTimer(60);
      }
    });

    document.getElementById('exerciseLoggerList').addEventListener('change', (e) => {
      const row = e.target.closest('.set-row');
      if (!row) return;
      const exId = row.getAttribute('data-ex');
      const idx = parseInt(row.getAttribute('data-idx'), 10);
      const kg = parseFloat(row.querySelector('.set-kg-input').value) || 0;
      const reps = parseInt(row.querySelector('.set-reps-input').value, 10) || 0;
      const rec = getTodayRecord();
      if (!rec.sets[exId]) rec.sets[exId] = [];
      const wasDone = rec.sets[exId][idx]?.done || false;
      rec.sets[exId][idx] = { kg, reps, done: wasDone };
      state.lastWeights[exId] = { kg, reps };
      saveState();
      renderWorkoutTab();
    });

    // Swim Milestones
    document.getElementById('swimMilestoneList').addEventListener('click', (e) => {
      const item = e.target.closest('[data-swim-id]');
      if (!item) return;
      const sid = item.getAttribute('data-swim-id');
      state.swimDone[sid] = !state.swimDone[sid];
      saveState();
      renderWorkoutTab();
    });

    // Rest Timer Controls
    document.getElementById('restAdd15Btn').addEventListener('click', () => {
      restRemainSec += 15;
      updateRestTimerText();
    });
    document.getElementById('restSkipBtn').addEventListener('click', () => {
      clearInterval(restInterval);
      document.getElementById('restTimerBar').classList.remove('active');
    });

    // Kegel & Stretch Controls
    document.getElementById('kegelStartBtn').addEventListener('click', toggleKegelPacer);
    document.getElementById('kegelSoundBtn').addEventListener('click', () => {
      state.settings.soundOn = !state.settings.soundOn;
      saveState();
      renderKegelStatic();
    });
    document.getElementById('stretchStartBtn').addEventListener('click', startStretchTimer);

    // Canteen Calculator & Random Dinner
    ['canteenPricePer50g', 'canteenRiceG', 'canteenVegG', 'canteenMeatG', 'canteenRinseOil', 'canteenMeatSoup'].forEach((id) => {
      document.getElementById(id).addEventListener('input', updateCanteenCalc);
      document.getElementById(id).addEventListener('change', updateCanteenCalc);
    });

    document.getElementById('randomDinnerBtn').addEventListener('click', () => {
      const pick = DINNER_RECIPES[Math.floor(Math.random() * DINNER_RECIPES.length)];
      highlightedDinnerId = pick.id;
      renderDietTab();
      const cardEl = document.getElementById(`recipe-${pick.id}`);
      if (cardEl) cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast(`🎲 今晚推荐：${pick.name}`);
    });

    // Wife's Gentle Card Modal
    document.getElementById('openWifeCardBtn').addEventListener('click', () => {
      document.getElementById('wifeModal').classList.add('open');
    });
    document.getElementById('closeWifeModalBtn').addEventListener('click', () => {
      document.getElementById('wifeModal').classList.remove('open');
    });

    // Apple Watch Shortcut Sync Guide & Clipboard Paste
    document.getElementById('openWatchGuideBtn').addEventListener('click', () => {
      document.getElementById('watchGuideModal').classList.add('open');
    });
    document.getElementById('closeWatchGuideBtn').addEventListener('click', () => {
      document.getElementById('watchGuideModal').classList.remove('open');
    });
    document.getElementById('copyTemplateBtn').addEventListener('click', async () => {
      const tpl = 'FIT73|kcal=|min=|water=|w=';
      try {
        await navigator.clipboard.writeText(tpl);
        showToast('📋 模板已复制，去快捷指令粘贴即可');
      } catch (_) {
        showToast('请长按上方蓝色代码框复制');
      }
    });
    document.getElementById('watchSyncPasteBtn').addEventListener('click', async () => {
      let text = '';
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          text = await navigator.clipboard.readText();
        }
      } catch (_) {}
      if (!text || !text.includes('FIT73|')) {
        const manual = window.prompt('若浏览器未授权自动读剪贴板，请在此长按粘贴快捷指令生成的 FIT73|... 文本：', text || '');
        if (!manual) return;
        text = manual;
      }
      applyWatchSyncString(text);
    });

    // Settings, Export, Import, Demo Data
    document.getElementById('saveSettingsBtn').addEventListener('click', () => {
      const pinVal = document.getElementById('settingPinInput').value.trim();
      const gymEnd = document.getElementById('settingGymEndInput').value;
      state.settings.pin = pinVal;
      state.settings.gymEndDate = gymEnd;
      saveState();
      renderAll();
      showToast('⚙️ 隐私密码与月卡设置已保存');
    });

    document.getElementById('exportDataBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `蜕变73备份_${getLocalDateStr()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('📤 本地备份文件已导出');
    });

    document.getElementById('importDataBtn').addEventListener('click', () => {
      document.getElementById('importFileInput').click();
    });

    document.getElementById('importFileInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          if (!imported || typeof imported !== 'object') throw new Error('Invalid');
          state = {
            ...JSON.parse(JSON.stringify(DEFAULT_STATE)),
            ...imported,
            settings: { ...DEFAULT_STATE.settings, ...(imported.settings || {}) }
          };
          saveState();
          renderAll();
          showToast('📥 备份恢复成功！');
        } catch (_) {
          showToast('❌ 备份文件格式无效');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('seedDemoBtn').addEventListener('click', () => {
      const demoWeights = [80.0, 79.5, 79.2, 78.9, 78.7, 78.4, 78.1];
      const demoMorning = [3, 3, 4, 4, 4, 5, 5];
      const demoEnergy = [3, 4, 3, 4, 4, 5, 5];
      const now = new Date();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = getLocalDateStr(d);
        const idx = 6 - i;
        state.days[key] = {
          ...(state.days[key] || { waterMl: 2750, tasks: { t_breakfast: true, t_lunch: true, t_dinner: true }, jointStatus: 'good', sets: {} }),
          weight: demoWeights[idx],
          waist: Number((95.0 - idx * 0.3).toFixed(1)),
          watchKcal: 420 + idx * 15,
          watchMin: 48,
          morningScore: demoMorning[idx],
          energyScore: demoEnergy[idx]
        };
      }
      saveState();
      renderAll();
      showToast('✨ 已生成7天演示趋势（可随时点清空重置）');
    });

    document.getElementById('clearDataBtn').addEventListener('click', () => {
      if (!window.confirm('确定清空所有打卡与演示记录，从 80.0kg 重新开始吗？')) return;
      const keepSettings = { ...state.settings };
      state = JSON.parse(JSON.stringify(DEFAULT_STATE));
      state.settings = keepSettings;
      saveState();
      renderAll();
      showToast('🗑️ 数据已清空重置为起点 80.0kg');
    });
  }

  // Helper: sum numbers in a string (handles both summed numbers and raw multi-line Health sample lists)
  function extractSumNumber(raw) {
    if (!raw) return null;
    const matches = String(raw).replace(/,/g, '.').match(/-?\d+(\.\d+)?/g);
    if (!matches || !matches.length) return null;
    return matches.reduce((acc, n) => acc + parseFloat(n), 0);
  }

  function extractLastNumber(raw) {
    if (!raw) return null;
    const matches = String(raw).replace(/,/g, '.').match(/-?\d+(\.\d+)?/g);
    if (!matches || !matches.length) return null;
    return parseFloat(matches[matches.length - 1]);
  }

  function applyWatchSyncParams(paramsMap) {
    const rec = getTodayRecord();
    const parts = [];

    const kcal = extractSumNumber(paramsMap.kcal);
    if (kcal !== null && kcal >= 0 && kcal <= 6000) {
      rec.watchKcal = Math.round(kcal);
      parts.push(`消耗 ${rec.watchKcal}千卡`);
    }

    const min = extractSumNumber(paramsMap.min);
    if (min !== null && min >= 0 && min <= 600) {
      rec.watchMin = Math.round(min);
      if (rec.watchMin >= 30) rec.tasks.t_workout = true;
      parts.push(`运动 ${rec.watchMin}分`);
    }

    const water = extractSumNumber(paramsMap.water);
    if (water !== null && water > 0 && water <= 8000) {
      // Convert L to ml automatically if user's Health unit is Liters (e.g. 1.8 -> 1800ml)
      const ml = water < 15 ? Math.round(water * 1000) : Math.round(water);
      rec.waterMl = Math.max(rec.waterMl || 0, ml);
      parts.push(`饮水 ${rec.waterMl}ml`);
    }

    const w = extractLastNumber(paramsMap.w);
    if (w !== null && w > 35 && w < 200) {
      rec.weight = Number(w.toFixed(1));
      parts.push(`体重 ${rec.weight}kg`);
    }

    if (parts.length === 0) {
      showToast('⚠️ 未检测到有效手表数值，请检查快捷指令变量');
      return false;
    }

    saveState();
    renderAll();
    showToast(`⌚ 已同步：${parts.join(' · ')}`);
    return true;
  }

  function applyWatchSyncString(str) {
    const cleaned = String(str).trim();
    if (!cleaned.includes('FIT73|') && !cleaned.includes('kcal=') && !cleaned.includes('min=')) {
      showToast('⚠️ 剪贴板中未找到 FIT73| 同步数据');
      return;
    }
    const map = {};
    cleaned.replace(/^FIT73\|/i, '').split('|').forEach((seg) => {
      const eq = seg.indexOf('=');
      if (eq > 0) {
        const k = seg.slice(0, eq).trim().toLowerCase();
        const v = seg.slice(eq + 1).trim();
        map[k] = v;
      }
    });
    applyWatchSyncParams(map);
  }

  function checkUrlWatchSync() {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (!sp.has('sync') && !sp.has('kcal') && !sp.has('min') && !sp.has('w') && !sp.has('water')) return;
      const map = {
        kcal: sp.get('kcal'),
        min: sp.get('min'),
        water: sp.get('water'),
        w: sp.get('w')
      };
      if (applyWatchSyncParams(map) && window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch (_) {}
  }

  // Service Worker Registration for Offline PWA
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  bindEvents();
  renderAll();
  checkUrlWatchSync();
})();
