var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
import { c as clamp, d as drawButton, P as PALETTE, f as fillRoundedRect, a as drawWrappedText, b as drawCuteBodySilhouette, e as drawCuteOrgan, g as drawPaperBackground } from "../chunks/drawUtils-B2CTNgPu.js";
const BUILD_PLATFORM = "douyin";
function getDyGlobal() {
  const w = window;
  return w.dy ?? null;
}
class PlatformAdapter {
  constructor() {
    __publicField(this, "id", BUILD_PLATFORM);
    __publicField(this, "memoryStore", /* @__PURE__ */ new Map());
    __publicField(this, "storageReady", false);
    __publicField(this, "dyArchiveLoaded", false);
    __publicField(this, "dyArchiveTimer", null);
    __publicField(this, "dyLastVibrateAt", 0);
    __publicField(this, "preparedPosterPath", null);
    __publicField(this, "preparedPosterSource", null);
    __publicField(this, "safeTopPx", 0);
    __publicField(this, "safeBottomPx", 0);
  }
  get isXhs() {
    return BUILD_PLATFORM === "xhs";
  }
  get isDouyin() {
    return BUILD_PLATFORM === "douyin";
  }
  get isWeb() {
    return BUILD_PLATFORM === "web";
  }
  get supportsAiChat() {
    return BUILD_PLATFORM === "xhs";
  }
  get supportsLeaderboard() {
    return BUILD_PLATFORM === "xhs";
  }
  get supportsPostNote() {
    return BUILD_PLATFORM === "xhs";
  }
  get supportsReward() {
    return BUILD_PLATFORM === "xhs";
  }
  getSafeTopPx() {
    return this.safeTopPx;
  }
  getSafeBottomPx() {
    return this.safeBottomPx;
  }
  getPlatformLabel() {
    return "抖音小站";
  }
  /** 启动时预热存储与窗口安全区（Web / 小红书 / 抖音） */
  async init(keys) {
    if (this.storageReady) return;
    this.storageReady = true;
    {
      const dyApi = getDyGlobal();
      if (!dyApi || typeof dyApi.loadArchive !== "function") return;
      try {
        const res = await dyApi.loadArchive();
        if (res && res.ok) {
          this.dyArchiveLoaded = true;
          if (res.exist && typeof res.archive === "string") {
            const parsed = JSON.parse(res.archive);
            if (parsed && typeof parsed === "object") {
              for (const k of Object.keys(parsed)) {
                const v = parsed[k];
                if (typeof v === "string") this.memoryStore.set(k, v);
              }
            }
          }
        }
      } catch {
      }
      return;
    }
  }
  storageGet(key) {
    if (this.memoryStore.has(key)) return this.memoryStore.get(key) ?? null;
    return null;
  }
  storageSet(key, value) {
    this.memoryStore.set(key, value);
    {
      if (!this.dyArchiveLoaded || this.dyArchiveTimer !== null) return;
      this.dyArchiveTimer = window.setTimeout(() => {
        this.dyArchiveTimer = null;
        const dyApi = getDyGlobal();
        if (!dyApi || typeof dyApi.saveArchive !== "function") return;
        const snap = {};
        this.memoryStore.forEach((v, k) => {
          snap[k] = v;
        });
        dyApi.saveArchive(JSON.stringify(snap)).catch(() => {
        });
      }, 3200);
    }
  }
  vibrate(type = "light") {
    {
      const now = performance.now();
      if (now - this.dyLastVibrateAt < 75) return;
      this.dyLastVibrateAt = now;
      const dyApi = getDyGlobal();
      if (dyApi && typeof dyApi.vibrateShort === "function") {
        try {
          dyApi.vibrateShort({ type });
        } catch {
        }
      }
      return;
    }
  }
  /**
   * 预写海报临时文件（遵守小红书 JS-MEDIA-001：严禁在 click 里先 await writeTempFile 再 saveImage）
   */
  preparePosterTempFile(dataUrl) {
    this.preparedPosterPath = null;
    this.preparedPosterSource = dataUrl;
    return;
  }
  /**
   * 绑定体检单保存按钮：小红书在 click 顶层同步直调 saveImageToPhotosAlbum
   */
  bindSavePosterButton(button, getDataUrl, filename, onStatus) {
    button.addEventListener("click", () => {
      onStatus("可直接截屏分享到评论区");
    });
  }
  /** 小红书一键带图发笔记晒体检单 */
  async postNoteWithPoster(title, content, fallbackDataUrl) {
    return "仅小红书小工具支持一键发笔记";
  }
  /** 小红书提交排行榜成绩（apiCloudStore） */
  async submitScore(score) {
    return;
  }
  /** 小红书读取排行榜 */
  async fetchLeaderboard(myBestScore) {
    return {
      entries: [
        { rank: 1, nickname: "你（当前档案）", score: myBestScore, isMe: true }
      ],
      myRankText: myBestScore > 0 ? `本机最高养护分：${myBestScore} 分` : "快去点亮器官和急诊拿高分吧！",
      isLive: false
    };
  }
  /** 小红书官方免费大模型：和 Q 版器官聊两句 */
  async askOrganAi(systemPrompt, userQuestion) {
    return null;
  }
  /** 小红书赞赏作者 */
  async rewardAuthor() {
    return "";
  }
  enableCloseRetention(enabled) {
    return;
  }
  /** Web/XHS 挑战链接分享 */
  async shareChallenge(caseId) {
    return "截图发给朋友一起挑战吧！";
  }
  getLaunchCaseFromUrl() {
    return null;
  }
}
const platform = new PlatformAdapter();
const SFX_PATHS = {
  click: "assets/audio/click.mp3",
  snap: "assets/audio/snap.mp3",
  beat: "assets/audio/beat.mp3",
  good: "assets/audio/good.mp3",
  miss: "assets/audio/miss.mp3",
  win: "assets/audio/win.mp3"
};
function getDy() {
  const w = window;
  return w.dy ?? null;
}
function createSlot(src, loop, volume) {
  const dyApi = getDy();
  if (dyApi && typeof dyApi.createInnerAudioContext === "function") {
    try {
      const ctx = dyApi.createInnerAudioContext();
      ctx.src = src;
      ctx.loop = loop;
      ctx.volume = volume;
      return {
        play(restart = true) {
          try {
            if (restart && typeof ctx.seek === "function") ctx.seek(0);
            ctx.play();
          } catch {
          }
        },
        pause() {
          try {
            ctx.pause();
          } catch {
          }
        }
      };
    } catch {
    }
  }
  if (typeof Audio === "function") {
    try {
      const el = new Audio(src);
      el.loop = loop;
      el.volume = volume;
      el.preload = "auto";
      return {
        play(restart = true) {
          try {
            if (restart) el.pause();
            const p = el.play();
            if (p && typeof p.catch === "function") p.catch(() => {
            });
          } catch {
          }
        },
        pause() {
          try {
            el.pause();
          } catch {
          }
        }
      };
    } catch {
    }
  }
  return { play() {
  }, pause() {
  } };
}
class SoundEngine {
  constructor() {
    __publicField(this, "enabled", true);
    __publicField(this, "paused", false);
    __publicField(this, "initialized", false);
    __publicField(this, "pools", {});
    __publicField(this, "poolIdx", {});
    this.syncFromStorage();
  }
  syncFromStorage() {
    const saved = platform.storageGet("body_manual_sound");
    if (saved === "0") this.enabled = false;
    else if (saved === "1") this.enabled = true;
  }
  isEnabled() {
    return this.enabled;
  }
  toggle() {
    this.enabled = !this.enabled;
    platform.storageSet("body_manual_sound", this.enabled ? "1" : "0");
    if (this.enabled) {
      this.unlock();
      this.playClick();
    }
    return this.enabled;
  }
  setPaused(paused) {
    this.paused = paused;
  }
  ensureInit() {
    if (this.initialized) return;
    this.initialized = true;
    for (const key of Object.keys(SFX_PATHS)) {
      const vol = key === "click" ? 0.55 : 0.78;
      this.pools[key] = [
        createSlot(SFX_PATHS[key], false, vol),
        createSlot(SFX_PATHS[key], false, vol)
      ];
      this.poolIdx[key] = 0;
    }
    const dyApi = getDy();
    if (dyApi?.onAudioInterruptionBegin) {
      dyApi.onAudioInterruptionBegin(() => {
        this.paused = true;
      });
    }
    if (dyApi?.onAudioInterruptionEnd) {
      dyApi.onAudioInterruptionEnd(() => {
        this.paused = false;
      });
    }
  }
  playPool(key) {
    if (!this.enabled || this.paused) return;
    this.ensureInit();
    const list = this.pools[key];
    if (!list || list.length === 0) return;
    const idx = this.poolIdx[key] % list.length;
    this.poolIdx[key] = idx + 1;
    list[idx].play(true);
  }
  unlock() {
    this.ensureInit();
  }
  vibrate(type = "light") {
    if (!this.enabled) return;
    platform.vibrate(type);
  }
  playClick() {
    this.playPool("click");
  }
  playSnap() {
    this.playPool("snap");
    this.vibrate("medium");
  }
  playHeartbeat() {
    this.playPool("beat");
    this.vibrate("light");
  }
  playSpark() {
    this.playPool("click");
  }
  playGood() {
    this.playPool("good");
  }
  playMiss() {
    this.playPool("miss");
    this.vibrate("light");
  }
  playBreathe(_inhale) {
    this.playPool("click");
  }
  playWin() {
    this.playPool("win");
    this.vibrate("medium");
  }
}
const SAVE_KEY = "body_manual_progress_v1";
function createDefaultProgress() {
  return {
    litOrgans: {
      heart: false,
      lung: false,
      liver: false,
      stomach: false,
      kidney: false,
      eye: false
    },
    organBestScores: {},
    erBestScores: {},
    totalErScore: 0,
    bestTotalScore: 0,
    soundEnabled: true
  };
}
class ProgressStore {
  constructor() {
    __publicField(this, "data", createDefaultProgress());
    __publicField(this, "listeners", /* @__PURE__ */ new Set());
  }
  async load() {
    await platform.init([SAVE_KEY, "body_manual_sound"]);
    const raw = platform.storageGet(SAVE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        this.merge(parsed);
      } catch {
      }
    }
    this.notify();
  }
  merge(parsed) {
    const def = createDefaultProgress();
    if (parsed.litOrgans && typeof parsed.litOrgans === "object") {
      Object.keys(def.litOrgans).forEach((k) => {
        if (parsed.litOrgans?.[k]) this.data.litOrgans[k] = true;
      });
    }
    if (parsed.organBestScores && typeof parsed.organBestScores === "object") {
      for (const [k, v] of Object.entries(parsed.organBestScores)) {
        if (typeof v === "number") {
          const id = k;
          this.data.organBestScores[id] = Math.max(this.data.organBestScores[id] ?? 0, v);
        }
      }
    }
    if (parsed.erBestScores && typeof parsed.erBestScores === "object") {
      for (const [k, v] of Object.entries(parsed.erBestScores)) {
        if (typeof v === "number") {
          const id = k;
          this.data.erBestScores[id] = Math.max(this.data.erBestScores[id] ?? 0, v);
        }
      }
    }
    this.recomputeTotals();
  }
  recomputeTotals() {
    let erSum = 0;
    for (const v of Object.values(this.data.erBestScores)) {
      if (typeof v === "number") erSum += v;
    }
    let organSum = 0;
    for (const v of Object.values(this.data.organBestScores)) {
      if (typeof v === "number") organSum += v;
    }
    this.data.totalErScore = erSum;
    this.data.bestTotalScore = Math.max(this.data.bestTotalScore, erSum + organSum);
  }
  persist() {
    this.recomputeTotals();
    platform.storageSet(SAVE_KEY, JSON.stringify(this.data));
    if (this.data.bestTotalScore > 0) {
      void platform.submitScore(this.data.bestTotalScore);
    }
    if (this.getLitCount() >= 6) {
      platform.enableCloseRetention(true);
    }
    this.notify();
  }
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  notify() {
    this.listeners.forEach((fn) => fn());
  }
  getSnapshot() {
    return this.data;
  }
  isOrganLit(id) {
    return Boolean(this.data.litOrgans[id]);
  }
  getLitCount() {
    return Object.values(this.data.litOrgans).filter(Boolean).length;
  }
  getErCompletedCount() {
    return Object.values(this.data.erBestScores).filter((v) => typeof v === "number" && v > 0).length;
  }
  getOrganScore(id) {
    return this.data.organBestScores[id] ?? 0;
  }
  getErScore(id) {
    return this.data.erBestScores[id] ?? 0;
  }
  getTotalScore() {
    return this.data.bestTotalScore;
  }
  getTotalErScore() {
    return this.data.totalErScore;
  }
  recordOrganComplete(id, score) {
    this.data.litOrgans[id] = true;
    const clamped = Math.max(10, Math.min(100, Math.round(score)));
    this.data.organBestScores[id] = Math.max(this.data.organBestScores[id] ?? 0, clamped);
    this.persist();
  }
  recordErComplete(id, score) {
    const clamped = Math.max(10, Math.min(100, Math.round(score)));
    this.data.erBestScores[id] = Math.max(this.data.erBestScores[id] ?? 0, clamped);
    this.persist();
  }
}
const ORGANS = [
  {
    id: "heart",
    name: "心脏",
    nickname: "自带发电机的泵房",
    system: "循环系统",
    color: "#EE6C6C",
    accent: "#FFD166",
    bodyX: 0.54,
    bodyY: 0.37,
    radius: 42,
    locationHint: "胸腔中央略偏左，靠在左肺让出的“心切迹”里",
    neighborTag: "邻居：左右肺叶（左肺特意少长 1 叶给我腾座！）",
    gameTitle: "节拍泵房",
    gameRule: "看电流从「窦房结」流向「房室结」，等光环缩进泵血圈时轻点泵血！",
    quote: "别再夸我靠毅力跳一辈子啦，我自带小发电机和延时开关！",
    headlineFact: "心跳指令不是大脑发的，而是右心房的「窦房结」自主发电！",
    keyPoints: [
      "窦房结像米粒大小的发电机，每秒自带节奏发出电信号。",
      "房室结会故意“慢 0.1 秒”延迟传导，让心房先把血挤进心室再泵向全身。",
      "静息心率约 60~100 次/分，熬夜、过量咖啡都会逼这套电路加班。"
    ],
    careTip: "规律作息、适度有氧运动，别长期熬夜逼窦房结跑夜班。",
    presetQAs: [
      {
        question: "我睡着了，心脏怎么还能自己跳？",
        answer: "因为开关长在我自己身上！右心房的窦房结会定时自主发电，大脑只负责遥控快慢，不负责帮我开机～"
      },
      {
        question: "为什么心房和心室不能一起收缩？",
        answer: "同时挤的话血就撞车啦！所以我安排了“房室结”当延时继电器，等 0.1 秒心房排完血，心室再大力泵出。"
      },
      {
        question: "熬夜后心慌慌是怎么回事？",
        answer: "熬夜和焦虑会让交感神经拉高我的节奏，偶尔心悸先停下来深呼吸休息；若反复伴胸痛晕厥要及时看医生。"
      }
    ],
    aiSystemPrompt: "你是人体 Q 版器官「心脏」，人设是自带发电机的靠谱泵房电工，核心知识点包括窦房结自主发电、房室结约0.1秒延迟传导、冠状动脉供血、静息心率约60-100次/分。"
  },
  {
    id: "lung",
    name: "肺",
    nickname: "左右不对称的气球公寓",
    system: "呼吸系统",
    color: "#F4A6A6",
    accent: "#7BD3EA",
    bodyX: 0.5,
    bodyY: 0.35,
    radius: 56,
    locationHint: "胸腔左右两侧，右肺 3 叶、左肺 2 叶（给心脏让位置）",
    neighborTag: "邻居：下方踩着「膈肌」，中间夹着心脏",
    gameTitle: "网球场换气",
    gameRule: "按住屏幕深吸气、松开呼气，吸进清甜「氧气泡」、躲开灰蒙蒙「烟雾团」！",
    quote: "左边比右边少一片肺叶，是我特意给好邻居心脏腾的座哦～",
    headlineFact: "3 亿多个肺泡铺开足有一个网球场大，且左肺 2 叶、右肺 3 叶！",
    keyPoints: [
      "右肺三叶、左肺两叶，少的一叶是为了给偏左的心脏腾出空间。",
      "双肺藏着 3 亿+ 肺泡，氧气穿过薄膜进入血液只需千分之一秒。",
      "安静时每分钟换气 5~8 升，剧烈运动可飙升到约 100 升。"
    ],
    careTip: "远离一手烟与二手烟（研究显示轻度吸烟同样伤肺），多去空气清新处深呼吸。",
    presetQAs: [
      {
        question: "左肺和右肺长得一样大吗？",
        answer: "不一样哦！右肺有 3 片肺叶，左肺只有 2 片，专门把位置让给偏左的心脏邻居，是不是很贴心？"
      },
      {
        question: "每天只抽几根烟，伤害会小很多吗？",
        answer: "别抱侥幸心理呀！烟草微粒会持续损伤我的细小气道和肺泡弹性，哪怕抽得少也远高于不吸烟的风险。"
      },
      {
        question: "听说肺还能偷偷兼职造血？",
        answer: "哈哈被你发现了！《自然》报道过动物实验发现肺也参与造血小板，不过在人类中的具体占比仍在研究中。"
      }
    ],
    aiSystemPrompt: "你是人体 Q 版器官「肺」，人设是温柔懂礼让的气球公寓管理员，核心知识点包括左肺2叶右肺3叶、约3亿肺泡铺开有网球场大、静息5-8L/分与运动100L/分通气量、吸烟损伤。"
  },
  {
    id: "liver",
    name: "肝脏",
    nickname: "腹腔右上方的全能中枢",
    system: "代谢与消化",
    color: "#C96A5B",
    accent: "#F6BD60",
    bodyX: 0.41,
    bodyY: 0.49,
    radius: 44,
    locationHint: "腹腔右上部、藏在右侧肋弓下方，左叶可越过中线一点点",
    neighborTag: "邻居：上方挨着膈肌与右肺底，下方邻近胃和右肾",
    gameTitle: "血糖大管家",
    gameRule: "左右点击分拣来料：把「葡萄糖」存进糖原仓，挡掉捣乱的「酒精杯」！",
    quote: "别总叫我解毒器啦！我还管着血糖小金库、胆汁厂和免疫哨岗！",
    headlineFact: "肝脏不只是“解毒器”，更是调节血糖、制造胆汁和凝血因子的总控中心！",
    keyPoints: [
      "血糖高时把葡萄糖转成糖原存起来，饿了再分解释放稳住血糖。",
      "制造胆汁经胆道送往小肠，帮胆盐把食物油脂乳化成细小颗粒。",
      "合成白蛋白与多种凝血因子，还有库普弗细胞吞噬消化道来的异物。"
    ],
    careTip: "控制饮酒、避免过量高糖高油饮食；注意右上腹不适不一定是肝，别自行瞎猜。",
    presetQAs: [
      {
        question: "为什么说肝脏不只是解毒器？",
        answer: "我一天身兼五职呢！控血糖存糖原、造胆汁帮消化脂肪、合成凝血因子、做免疫安检，化学转化只是其中一项～"
      },
      {
        question: "右上腹隐隐作痛，是不是肝坏了？",
        answer: "先别吓自己！我周围还挤着胆囊、胃肠道、右肺底和肋间神经，位置相近感受也像，持续不适请让医生判断。"
      },
      {
        question: "网上各种“护肝排毒偏方”靠谱吗？",
        answer: "我最怕瞎吃偏方和保健品反而给我加代谢负担！少喝酒、规律作息、控制体重，就是给我最好的年终奖。"
      }
    ],
    aiSystemPrompt: "你是人体 Q 版器官「肝脏」，人设是低调靠谱的综合处理中心大管家，核心知识点包括位于腹腔右上部肋弓下、糖原储存与分解稳血糖、造胆汁助脂肪消化、合成白蛋白与凝血因子、库普弗细胞免疫、控制饮酒。"
  },
  {
    id: "stomach",
    name: "胃与十二指肠",
    nickname: "酸碱平衡的消化接力站",
    system: "消化系统",
    color: "#F2B872",
    accent: "#90BE6D",
    bodyX: 0.57,
    bodyY: 0.52,
    radius: 42,
    locationHint: "胃偏左上腹、连接食道，出口紧接 C 形的「十二指肠」中转站",
    neighborTag: "邻居：右侧挨着肝脏和胆囊，把食糜稳稳送进小肠",
    gameTitle: "消化接力站",
    gameRule: "看清落下的食物类型：点「胃酸」分解蛋白肉块，点「胆汁」乳化油腻炸鸡！",
    quote: "胃酸和黏膜保护盾要刚好平衡，空腹乱吃止痛药我真的会哭！",
    headlineFact: "食物离开胃后先到「十二指肠」汇合胆汁，这里最怕胃酸与黏膜保护失衡！",
    keyPoints: [
      "胃靠黏液保护层抵挡强胃酸，把食物揉成食糜后送进 C 形十二指肠。",
      "十二指肠承接胆汁与胰液，是消化和营养吸收的关键交汇站。",
      "幽门螺杆菌和长期自行服用部分止痛药（NSAIDs）容易削弱黏膜防御。"
    ],
    careTip: "规律三餐、细嚼慢咽；不要长期自行滥用布洛芬/阿司匹林等止痛药。",
    presetQAs: [
      {
        question: "胃酸那么强，为什么不会把胃自己消化掉？",
        answer: "因为我内壁涂着一层厚厚的黏液保护盾！只要保护盾和胃酸保持平衡，我就稳稳的不会受伤。"
      },
      {
        question: "十二指肠到底长在哪，为啥叫这名字？",
        answer: "我就紧接在胃的出口后面，弯成 C 形，长度大约等于十二根手指并排的宽度，是食物进小肠的第一站！"
      },
      {
        question: "空腹或半夜上腹痛，吃点东西就缓解咋回事？",
        answer: "这有时见于十二指肠黏膜受损，但不能单凭感觉确诊；如果反复发作或有黑便等危险信号，一定要及时就医检查。"
      }
    ],
    aiSystemPrompt: "你是人体 Q 版器官「胃与十二指肠」，人设是认真的消化接力站长，核心知识点包括胃黏液防御与胃酸平衡、十二指肠连接胃与小肠并承接胆汁、幽门螺杆菌与NSAIDs止痛药对黏膜的影响、规律进餐。"
  },
  {
    id: "kidney",
    name: "肾脏",
    nickname: "每天洗 9 桶半水的质检员",
    system: "泌尿与代谢",
    color: "#B86B86",
    accent: "#76C7C0",
    bodyX: 0.5,
    bodyY: 0.63,
    radius: 46,
    locationHint: "后腰腹膜后左右各一颗蚕豆，右肾因为顶着肝脏比左肾略低一点",
    neighborTag: "邻居：右肾头顶肝脏，下方经输尿管连着膀胱",
    gameTitle: "质检小筛网",
    gameRule: "血浆流过肾小球！轻点拦截「红细胞/蛋白质」留体内，放行黄色「代谢废物」！",
    quote: "别把我只当排水管！我每天过滤 180 升血浆，99% 都帮你认真省回来！",
    headlineFact: "一对拳头大的肾脏每天过滤约 180 升血浆（≈9.5 桶大桶水），99% 会重吸收！",
    keyPoints: [
      "两颗肾脏藏着 100 万+ 肾单位，肾小球像超精密筛网把有用物质留在血液里。",
      "每天滤过约 180 升原尿，经肾小管重吸收后，真正排出只有约 1.5~2 升。",
      "右肾因为上方被肝脏占了一点位置，天然比左肾稍微低一点。"
    ],
    careTip: "足量分次喝白水、少高盐重口、别乱吃来源不明的药物，体检留意肌酐与尿常规。",
    presetQAs: [
      {
        question: "一天过滤 180 升，那我怎么没尿那么多？",
        answer: "全靠我的肾小管超节俭！把 99% 的水分和有用营养又回收进血液了，只把浓缩的 1.5~2 升废物排出去～"
      },
      {
        question: "为什么右边的肾比左边稍微低一点？",
        answer: "因为右肾头顶住着块头很大的肝脏大哥呀，稍微低半个身位大家住着才不挤！"
      },
      {
        question: "平时怎么保护一对默默打工的肾？",
        answer: "日常喝够水、饮食清淡少盐、控制血压血糖、不乱吃伤肾药，我们就能稳稳当你的终身质检员。"
      }
    ],
    aiSystemPrompt: "你是人体 Q 版器官「肾脏」，人设是一丝不苟的双胞胎血液质检员，核心知识点包括位于后腰且右肾略低于左肾、100万+肾单位与肾小球滤过、每天过滤约180升血浆而尿液约1.5-2升（99%重吸收）、足量饮水少高盐。"
  },
  {
    id: "eye",
    name: "眼睛",
    nickname: "会自动调焦的光学镜头",
    system: "感觉与神经",
    color: "#5FA8D3",
    accent: "#F9C74F",
    bodyX: 0.565,
    bodyY: 0.142,
    radius: 26,
    locationHint: "住在头面部坚固的「骨性眼眶」里，后面用视神经直连大脑",
    neighborTag: "光路顺序：角膜 → 瞳孔 → 晶状体 → 视网膜 → 大脑",
    gameTitle: "睫状肌对焦",
    gameRule: "上下拖动滑块把晶状体调清晰，干涩值涨满时立刻点「眨眼」铺泪膜！",
    quote: "盯手机 20 分钟了！快看看 6 米外 20 秒，让我的睫状肌松口气吧～",
    headlineFact: "看近时睫状肌会一直“绷紧”让晶状体变凸，专注盯屏还会让你忘记眨眼！",
    keyPoints: [
      "虹膜中间的开口是瞳孔，负责控光；晶状体负责变凸变扁来对焦。",
      "视网膜里的视杆细胞管明暗、视锥细胞管颜色，把光转成电信号给大脑。",
      "专注看屏幕时眨眼变少导致泪膜变干，记住 20-20-20 护眼休息法。"
    ],
    careTip: "每近距离用眼 20 分钟，向约 6 米外远眺至少 20 秒，并有意识完整眨眼。",
    presetQAs: [
      {
        question: "看近处为什么比看远处更容易累？",
        answer: "看近时我的睫状肌得一直收缩用力，把晶状体拉得更凸；看远处它才能放松休息，就像一直举着哑铃会酸一样！"
      },
      {
        question: "为什么刷手机一会儿眼睛就干涩发酸？",
        answer: "因为你太专注啦，眨眼次数偷偷减半！眨眼就像小雨刷，能把泪膜均匀铺在我表面保湿。"
      },
      {
        question: "眼睛真的能“自己认出”杯子吗？",
        answer: "其实是我和大脑搭档的！我负责把光聚在视网膜上转成电信号，真正“认出”杯子的是后方的大脑视觉中枢。"
      }
    ],
    aiSystemPrompt: "你是人体 Q 版器官「眼睛」，人设是爱护镜头的精明摄影师，核心知识点包括骨性眼眶与巩膜、角膜-瞳孔-晶状体-视网膜光路、视杆与视锥细胞、看近时睫状肌收缩晶状体变凸、眨眼铺泪膜与20-20-20护眼法。"
  }
];
const ORGAN_MAP = ORGANS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {}
);
const ER_CASES = [
  {
    id: "earstone",
    title: "翻身天旋地转",
    symptom: "“早上在床上翻个身，屋子突然转起来了，十几秒又停了！”",
    tag: "内耳前庭",
    organHint: "半规管里的耳石迷路啦",
    color: "#9B89D9",
    mechanic: "earstone_maze",
    instruction: "点左右按钮倾斜头部迷宫，把掉进半规管的 Q 版小耳石滚回椭圆囊！",
    truthTitle: "耳石症（BPPV）：复位是把颗粒送回家",
    truthSummary: "耳石本来是椭圆囊上的碳酸钙小结晶，滑进半规管会干扰液体信号让大脑误判旋转；专业手法复位靠头位变化引导它回家，药物并不能把耳石“消掉”。",
    careNote: "反复眩晕或不典型症状请由耳鼻喉科/神经科医生评估，勿盲目自行剧烈甩头。"
  },
  {
    id: "right_abdomen",
    title: "右腹隐痛就是肝吗？",
    symptom: "“熬完夜右边肋骨下隐隐发闷，完了，是不是肝脏出大事了？”",
    tag: "位置辨析",
    organHint: "右上腹不止住着一位房客",
    color: "#C96A5B",
    mechanic: "abdomen_scan",
    instruction: "拖动透视放大镜扫查右上腹，点亮全部 4 个邻近器官，破除定位误区！",
    truthTitle: "位置相近，不代表原因相同",
    truthSummary: "腹腔右上部不仅有肝脏，周围还紧挨着胆囊、胃肠道、右肺底与肋间神经；同一片区域的不适可能来自不同结构，不能单靠位置自行对号入座。",
    careNote: "持续或加重的腹痛应由医生结合检查判断，不要自行吃偏方“排毒”。"
  },
  {
    id: "reflux",
    title: "吃撑躺平反酸烧心",
    symptom: "“刚炫完夜宵往床上一躺，胸口瞬间涌上一股酸辣烧心感！”",
    tag: "食道与胃",
    organHint: "守住食道下端小阀门",
    color: "#F2B872",
    mechanic: "reflux_valve",
    instruction: "点击阀门挡住上涌的胃酸泡泡，并选出饭后最护胃的姿势！",
    truthTitle: "别让食道下括约肌“被顶开”",
    truthSummary: "食道与胃之间有一道单向小阀门（下食管括约肌）；吃太饱立刻平躺会让胃内压力升高，胃酸更容易反流刺激没有厚黏膜保护的食道。",
    careNote: "睡前 2~3 小时尽量少吃大餐，饭后慢走或保持上身直立更友好。"
  },
  {
    id: "nervous_pee",
    title: "一紧张就想上厕所",
    symptom: "“马上要上台演讲/考试了，明明刚去过洗手间，怎么又急了？”",
    tag: "神经联动",
    organHint: "大脑和膀胱肠道在发急电",
    color: "#6BB8A8",
    mechanic: "nerve_breathe",
    instruction: "跟着呼吸光环慢吸慢呼 3 轮，把飙红的紧张神经信号安抚下来！",
    truthTitle: "情绪会直接拨动自主神经开关",
    truthSummary: "紧张时大脑激活交感与自主神经通路，容易让膀胱壁肌肉敏感、肠道蠕动加快，让你产生强烈的“信号提示”——这其实是正常的生理联动反应。",
    careNote: "考前或上台前做几轮 4 秒吸气 + 6 秒呼气的慢呼吸，能温和帮神经降温。"
  },
  {
    id: "dry_eye",
    title: "盯屏太久又干又糊",
    symptom: "“连刷两小时手机，抬头看远处的字全糊成一团，眼睛干得发涩！”",
    tag: "视觉疲劳",
    organHint: "睫状肌抽筋 + 泪膜变干",
    color: "#5FA8D3",
    mechanic: "eye_rescue",
    instruction: "连续轻点「眨眼雨刷」补满泪膜，再把远眺滑块拉到 6 米外放松睫状肌！",
    truthTitle: "20-20-20 法则 + 完整眨眼",
    truthSummary: "近距离盯屏会让睫状肌持续紧绷、眨眼频次明显减少导致泪膜破裂；每 20 分钟远眺约 6 米外至少 20 秒并完整眨眼，能迅速缓解视疲劳。",
    careNote: "夜间看屏记得开背景柔和照明，避免摸黑盯着高亮度屏幕。"
  },
  {
    id: "kidney_stone",
    title: "少喝水的小石头警报",
    symptom: "“平时总忘喝水、爱喝甜饮料，后腰突然像被小石子硌了一下！”",
    tag: "泌尿通路",
    organHint: "尿液浓缩容易析出小结晶",
    color: "#B86B86",
    mechanic: "stone_flush",
    instruction: "连续点击「喝口温水」注水稀释，把卡在通道里的小结晶冲散送走！",
    truthTitle: "足量饮水是最朴素的“稀释盾牌”",
    truthSummary: "喝水太少时，尿液里的矿物质和盐分浓度升高，更容易抱团析出结晶甚至长成结石；分次喝够白水能有效稀释尿液，降低结晶聚集风险。",
    careNote: "若突发剧烈腰腹绞痛或血尿，需及时就医检查结石大小与位置，切勿硬扛。"
  }
];
const ER_CASE_MAP = ER_CASES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {}
);
const DISCLAIMER_TEXT = "内容基于公开医学资料整理，仅作健康知识科普，不构成个体诊断或治疗建议。";
function getMasteryTitle(litCount, totalErScore) {
  if (litCount >= 6 && totalErScore >= 420) return "活体说明书·首席解剖官";
  if (litCount >= 6) return "全身图鉴·治愈守护师";
  if (litCount >= 4) return "窦房结资深电工";
  if (litCount >= 2) return "人体实习探险家";
  return "身体好奇新同学";
}
class ErCaseGame {
  constructor(caseId, sound) {
    __publicField(this, "caseId");
    __publicField(this, "sound");
    __publicField(this, "time", 0);
    __publicField(this, "score", 80);
    __publicField(this, "finished", false);
    __publicField(this, "finishDelay", 0);
    __publicField(this, "arena", { x: 0, y: 0, w: 0, h: 0 });
    __publicField(this, "backBtn", { x: 0, y: 0, w: 108, h: 52 });
    __publicField(this, "leftBtn", { x: 0, y: 0, w: 0, h: 0 });
    __publicField(this, "rightBtn", { x: 0, y: 0, w: 0, h: 0 });
    // 1. earstone_maze: 半规管圆弧角 0..PI*1.35，目标是滚到 angle >= 4.05（椭圆囊）
    __publicField(this, "stoneAngle", 0.45);
    __publicField(this, "stoneVel", 0);
    __publicField(this, "canalTilt", 0);
    // -1..1
    __publicField(this, "tiltDir", 0);
    // 2. abdomen_scan: 透视放大镜扫 4 个邻居
    __publicField(this, "lensX", 0);
    __publicField(this, "lensY", 0);
    __publicField(this, "lensDragging", false);
    __publicField(this, "lensInit", false);
    __publicField(this, "abdomenNodes", [
      { id: "liver", label: "肝脏", note: "藏在右侧肋弓下", rx: 0.36, ry: 0.44, color: "#C96A5B", found: false },
      { id: "gall", label: "胆囊", note: "紧贴肝脏下方，胆绞痛常在这里", rx: 0.44, ry: 0.6, color: "#6BB8A8", found: false },
      { id: "stomach", label: "胃/十二指肠", note: "挨在中线偏左，也会牵涉痛", rx: 0.68, ry: 0.52, color: "#F2B872", found: false },
      { id: "lung", label: "右肺底/肋间神经", note: "上方胸膜与神经痛也像肝区闷", rx: 0.48, ry: 0.25, color: "#F4A6A6", found: false }
    ]);
    // 3. reflux_valve
    __publicField(this, "acidBubbles", []);
    __publicField(this, "acidBlocked", 0);
    __publicField(this, "acidSpawnCd", 0.4);
    __publicField(this, "valveShieldTimer", 0);
    __publicField(this, "refluxQuizStage", false);
    // 4. nerve_breathe
    __publicField(this, "holdingBreath", false);
    __publicField(this, "breathPhase", 0);
    // 0..1 吸满到 1 再松手回到 0 算 1 轮
    __publicField(this, "breathCycles", 0);
    __publicField(this, "peakedBreath", false);
    // 5. eye_rescue
    __publicField(this, "tearPct", 20);
    __publicField(this, "farDistance", 0.1);
    // 拉到 >= 0.85 代表远眺 6 米
    __publicField(this, "eyeSliderDragging", false);
    __publicField(this, "eyeSlider", { x: 0, y: 0, w: 0, h: 0 });
    // 6. stone_flush
    __publicField(this, "waterLevel", 0);
    // 0..100
    __publicField(this, "flushDrops", []);
    this.caseId = caseId;
    this.sound = sound;
  }
  layout(box) {
    const w = box.right - box.left;
    const h = box.bottom - box.top;
    this.backBtn = { x: box.left + 12, y: box.top + 12, w: 108, h: 52 };
    this.arena = {
      x: box.left + 16,
      y: box.top + 188,
      w: w - 32,
      h: Math.max(360, h - 206)
    };
    const btnY = this.arena.y + this.arena.h - 100;
    const gap = 16;
    const bw = (this.arena.w - gap) / 2;
    this.leftBtn = { x: this.arena.x, y: btnY, w: bw, h: 84 };
    this.rightBtn = { x: this.arena.x + bw + gap, y: btnY, w: bw, h: 84 };
    this.eyeSlider = {
      x: this.arena.x + 28,
      y: this.arena.y + this.arena.h - 190,
      w: this.arena.w - 56,
      h: 52
    };
    if (!this.lensInit) {
      this.lensX = this.arena.x + this.arena.w * 0.5;
      this.lensY = this.arena.y + this.arena.h * 0.5;
      this.lensInit = true;
    }
  }
  complete(finalScore) {
    if (this.finished) return;
    this.finished = true;
    this.score = clamp(Math.round(finalScore), 60, 100);
    this.finishDelay = 0.7;
    this.sound.playWin();
  }
  update(dt) {
    this.time += dt;
    if (this.finished) {
      this.finishDelay -= dt;
      if (this.finishDelay <= 0) {
        return { caseId: this.caseId, score: this.score };
      }
      return null;
    }
    const spec = ER_CASE_MAP[this.caseId];
    switch (spec.mechanic) {
      case "earstone_maze": {
        this.canalTilt += (this.tiltDir - this.canalTilt) * Math.min(1, dt * 6);
        const force = this.canalTilt * 3.1 + Math.sin(this.stoneAngle * 1.4) * 0.45;
        this.stoneVel = (this.stoneVel + force * dt) * Math.pow(0.28, dt);
        this.stoneAngle = clamp(this.stoneAngle + this.stoneVel * dt, 0.2, 4.25);
        if (this.stoneAngle >= 4.08) {
          this.complete(96);
        }
        break;
      }
      case "abdomen_scan": {
        let foundCount = 0;
        for (const n of this.abdomenNodes) {
          const nx = this.arena.x + n.rx * this.arena.w;
          const ny = this.arena.y + 40 + n.ry * (this.arena.h - 120);
          if (!n.found && Math.hypot(this.lensX - nx, this.lensY - ny) <= 68) {
            n.found = true;
            this.sound.playSnap();
          }
          if (n.found) foundCount++;
        }
        if (foundCount >= this.abdomenNodes.length) {
          this.complete(95);
        }
        break;
      }
      case "reflux_valve": {
        if (this.valveShieldTimer > 0) this.valveShieldTimer = Math.max(0, this.valveShieldTimer - dt);
        if (!this.refluxQuizStage) {
          this.acidSpawnCd -= dt;
          if (this.acidSpawnCd <= 0 && this.acidBubbles.length < 3) {
            this.acidSpawnCd = 0.85;
            this.acidBubbles.push({
              x: this.arena.x + this.arena.w / 2 + (Math.random() - 0.5) * 90,
              y: this.arena.y + this.arena.h - 140,
              vy: 120 + Math.random() * 45,
              r: 26
            });
          }
          const valveY = this.arena.y + this.arena.h * 0.44;
          for (let i = this.acidBubbles.length - 1; i >= 0; i--) {
            const b = this.acidBubbles[i];
            b.y -= b.vy * dt;
            if (b.y <= valveY + 26 && b.y >= valveY - 26 && this.valveShieldTimer > 0) {
              this.acidBubbles.splice(i, 1);
              this.acidBlocked++;
              this.sound.playGood();
              if (this.acidBlocked >= 6) {
                this.refluxQuizStage = true;
                this.acidBubbles = [];
              }
              continue;
            }
            if (b.y < this.arena.y + 40) {
              this.acidBubbles.splice(i, 1);
              this.score = Math.max(60, this.score - 5);
              this.sound.playMiss();
            }
          }
        }
        break;
      }
      case "nerve_breathe": {
        if (this.holdingBreath) {
          this.breathPhase = Math.min(1, this.breathPhase + dt * 0.52);
          if (this.breathPhase >= 0.94 && !this.peakedBreath) {
            this.peakedBreath = true;
            this.sound.playGood();
          }
        } else {
          this.breathPhase = Math.max(0, this.breathPhase - dt * 0.52);
          if (this.peakedBreath && this.breathPhase <= 0.12) {
            this.peakedBreath = false;
            this.breathCycles++;
            this.sound.playSnap();
            if (this.breathCycles >= 3) {
              this.complete(98);
            }
          }
        }
        break;
      }
      case "eye_rescue": {
        if (this.tearPct >= 100 && this.farDistance >= 0.85) {
          this.complete(96);
        }
        break;
      }
      case "stone_flush": {
        for (let i = this.flushDrops.length - 1; i >= 0; i--) {
          this.flushDrops[i].y += this.flushDrops[i].vy * dt;
          if (this.flushDrops[i].y > this.arena.y + this.arena.h - 110) {
            this.flushDrops.splice(i, 1);
          }
        }
        if (this.waterLevel >= 100) {
          this.complete(95);
        }
        break;
      }
    }
    return null;
  }
  onPointer(type, x, y) {
    if (type === "down") {
      if (x >= this.backBtn.x && x <= this.backBtn.x + this.backBtn.w && y >= this.backBtn.y && y <= this.backBtn.y + this.backBtn.h) {
        this.sound.playClick();
        return "back";
      }
      if (this.finished) return null;
      const mech = ER_CASE_MAP[this.caseId].mechanic;
      if (mech === "earstone_maze") {
        if (x >= this.leftBtn.x && x <= this.leftBtn.x + this.leftBtn.w && y >= this.leftBtn.y && y <= this.leftBtn.y + this.leftBtn.h) {
          this.tiltDir = -1;
          this.sound.playClick();
        } else if (x >= this.rightBtn.x && x <= this.rightBtn.x + this.rightBtn.w && y >= this.rightBtn.y && y <= this.rightBtn.y + this.rightBtn.h) {
          this.tiltDir = 1;
          this.sound.playClick();
        }
      } else if (mech === "abdomen_scan") {
        if (y >= this.arena.y && y <= this.arena.y + this.arena.h) {
          this.lensDragging = true;
          this.lensX = x;
          this.lensY = y;
        }
      } else if (mech === "reflux_valve") {
        if (!this.refluxQuizStage) {
          this.valveShieldTimer = 0.42;
          this.sound.playClick();
        } else {
          if (x >= this.leftBtn.x && x <= this.leftBtn.x + this.leftBtn.w && y >= this.leftBtn.y && y <= this.leftBtn.y + this.leftBtn.h) {
            this.complete(this.score + 18);
          } else if (x >= this.rightBtn.x && x <= this.rightBtn.x + this.rightBtn.w && y >= this.rightBtn.y && y <= this.rightBtn.y + this.rightBtn.h) {
            this.score = Math.max(60, this.score - 8);
            this.sound.playMiss();
          }
        }
      } else if (mech === "nerve_breathe") {
        if (y >= this.arena.y) {
          this.holdingBreath = true;
          this.sound.playBreathe(true);
        }
      } else if (mech === "eye_rescue") {
        if (y >= this.eyeSlider.y - 24 && y <= this.eyeSlider.y + this.eyeSlider.h + 24) {
          this.eyeSliderDragging = true;
          this.farDistance = clamp((x - this.eyeSlider.x) / this.eyeSlider.w, 0, 1);
        } else if (y >= this.leftBtn.y - 10) {
          this.tearPct = Math.min(100, this.tearPct + 20);
          this.sound.playSnap();
        }
      } else if (mech === "stone_flush") {
        if (y >= this.arena.y) {
          this.waterLevel = Math.min(100, this.waterLevel + 15);
          this.sound.playGood();
          for (let i = 0; i < 4; i++) {
            this.flushDrops.push({
              x: this.arena.x + this.arena.w / 2 + (Math.random() - 0.5) * 60,
              y: this.arena.y + 44,
              vy: 240 + Math.random() * 80
            });
          }
        }
      }
      return null;
    }
    if (type === "move") {
      if (this.lensDragging) {
        this.lensX = clamp(x, this.arena.x + 40, this.arena.x + this.arena.w - 40);
        this.lensY = clamp(y, this.arena.y + 40, this.arena.y + this.arena.h - 40);
      }
      if (this.eyeSliderDragging) {
        this.farDistance = clamp((x - this.eyeSlider.x) / this.eyeSlider.w, 0, 1);
      }
      return null;
    }
    if (type === "up") {
      this.tiltDir = 0;
      this.lensDragging = false;
      this.eyeSliderDragging = false;
      if (this.holdingBreath) {
        this.holdingBreath = false;
        this.sound.playBreathe(false);
      }
    }
    return null;
  }
  render(ctx, box, font) {
    const spec = ER_CASE_MAP[this.caseId];
    const w = box.right - box.left;
    const cx = box.left + w / 2;
    drawButton(ctx, this.backBtn.x, this.backBtn.y, this.backBtn.w, this.backBtn.h, "← 急诊列表", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 20,
      fontFamily: font,
      radius: 16,
      shadow: false
    });
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 30px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`急诊 · ${spec.title}`, cx + 36, this.backBtn.y + 26);
    const cardX = box.left + 16;
    const cardY = box.top + 74;
    const cardW = w - 32;
    fillRoundedRect(ctx, cardX, cardY, cardW, 102, 20, "#FFF8EC", spec.color, 2.5);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `700 20px ${font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    drawWrappedText(ctx, spec.symptom, cardX + 18, cardY + 12, cardW - 36, 26, 2);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 18px ${font}`;
    drawWrappedText(ctx, `操作：${spec.instruction}`, cardX + 18, cardY + 68, cardW - 36, 22, 1);
    fillRoundedRect(
      ctx,
      this.arena.x,
      this.arena.y,
      this.arena.w,
      this.arena.h,
      28,
      PALETTE.card,
      PALETTE.cardBorder,
      3
    );
    const acx = this.arena.x + this.arena.w / 2;
    const acy = this.arena.y + this.arena.h * 0.42;
    switch (spec.mechanic) {
      case "earstone_maze": {
        ctx.save();
        ctx.translate(acx, acy);
        ctx.rotate(this.canalTilt * 0.35);
        const r = Math.min(this.arena.w * 0.34, 150);
        ctx.strokeStyle = "#E5DCF6";
        ctx.lineWidth = 42;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, r, 0.15, 4.25);
        ctx.stroke();
        ctx.strokeStyle = "#9B89D9";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r + 21, 0.15, 4.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r - 21, 0.15, 4.25);
        ctx.stroke();
        const goalX = Math.cos(4.2) * r;
        const goalY = Math.sin(4.2) * r;
        ctx.fillStyle = "#6BB8A8";
        ctx.beginPath();
        ctx.arc(goalX, goalY, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 16px ${font}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("椭圆囊", goalX, goalY);
        const sx = Math.cos(this.stoneAngle) * r;
        const sy = Math.sin(this.stoneAngle) * r;
        ctx.fillStyle = "#FFFDF7";
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#F2B857";
        ctx.beginPath();
        ctx.arc(sx - 4, sy - 4, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        const pct = Math.round((this.stoneAngle - 0.2) / 3.88 * 100);
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = "center";
        ctx.fillText(`耳石复位进度：${clamp(pct, 0, 100)}%`, acx, this.leftBtn.y - 28);
        drawButton(ctx, this.leftBtn.x, this.leftBtn.y, this.leftBtn.w, this.leftBtn.h, "↺ 往左轻转", {
          bg: "#EDE5FA",
          fg: PALETTE.ink,
          border: PALETTE.ink,
          fontSize: 25,
          fontFamily: font,
          pressed: this.tiltDir < 0
        });
        drawButton(ctx, this.rightBtn.x, this.rightBtn.y, this.rightBtn.w, this.rightBtn.h, "↻ 顺势送回椭圆囊", {
          bg: "#9B89D9",
          fg: "#FFFFFF",
          border: PALETTE.ink,
          fontSize: 24,
          fontFamily: font,
          pressed: this.tiltDir > 0
        });
        break;
      }
      case "abdomen_scan": {
        fillRoundedRect(
          ctx,
          this.arena.x + 24,
          this.arena.y + 30,
          this.arena.w - 48,
          this.arena.h - 108,
          24,
          "#FDF1E4",
          "#DEC8B1",
          2.5
        );
        let foundCount = 0;
        for (const n of this.abdomenNodes) {
          const nx = this.arena.x + n.rx * this.arena.w;
          const ny = this.arena.y + 40 + n.ry * (this.arena.h - 120);
          if (n.found) foundCount++;
          ctx.beginPath();
          ctx.arc(nx, ny, 44, 0, Math.PI * 2);
          ctx.fillStyle = n.found ? n.color : "rgba(180, 160, 145, 0.26)";
          ctx.fill();
          ctx.strokeStyle = n.found ? PALETTE.ink : "#C5B3A0";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = n.found ? "#FFFFFF" : PALETTE.inkMute;
          ctx.font = `800 18px ${font}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(n.found ? n.label : "?", nx, ny);
          if (n.found) {
            ctx.fillStyle = PALETTE.inkSoft;
            ctx.font = `600 16px ${font}`;
            ctx.fillText(n.note, nx, ny + 58);
          }
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.lensX, this.lensY, 64, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(95, 168, 211, 0.22)";
        ctx.fill();
        ctx.strokeStyle = "#5FA8D3";
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(this.lensX + 46, this.lensY + 46);
        ctx.lineTo(this.lensX + 80, this.lensY + 80);
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = "center";
        ctx.fillText(`👆 拖动透视镜，已辨认右上腹邻居：${foundCount} / 4`, acx, this.arena.y + this.arena.h - 36);
        break;
      }
      case "reflux_valve": {
        const valveY = this.arena.y + this.arena.h * 0.44;
        fillRoundedRect(ctx, acx - 58, this.arena.y + 34, 116, valveY - this.arena.y - 34, 24, "#FCE4D6", "#D8A38E", 2.5);
        fillRoundedRect(ctx, acx - 130, valveY + 12, 260, 170, 60, "#F7D29C", "#D8A38E", 2.5);
        const closed = this.valveShieldTimer > 0;
        fillRoundedRect(
          ctx,
          acx - 74,
          valveY - 14,
          148,
          28,
          14,
          closed ? "#6BB8A8" : "#E8C5B0",
          PALETTE.ink,
          3
        );
        ctx.fillStyle = closed ? "#FFFFFF" : PALETTE.ink;
        ctx.font = `800 18px ${font}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(closed ? "阀门已锁紧！" : "食道括约肌阀门", acx, valveY);
        for (const b of this.acidBubbles) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fillStyle = "#F2B857";
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = PALETTE.ink;
          ctx.font = `800 16px ${font}`;
          ctx.fillText("胃酸", b.x, b.y);
        }
        if (!this.refluxQuizStage) {
          ctx.fillStyle = PALETTE.inkSoft;
          ctx.font = `700 22px ${font}`;
          ctx.fillText(`已挡住胃酸反流：${this.acidBlocked} / 6`, acx, this.leftBtn.y - 26);
          drawButton(
            ctx,
            this.arena.x + 24,
            this.leftBtn.y,
            this.arena.w - 48,
            84,
            "🛡️ 点击锁紧阀门，挡住上涌胃酸！",
            {
              bg: "#F2B872",
              fg: PALETTE.ink,
              border: PALETTE.ink,
              fontSize: 25,
              fontFamily: font,
              pressed: closed
            }
          );
        } else {
          ctx.fillStyle = PALETTE.ink;
          ctx.font = `800 24px ${font}`;
          ctx.fillText("最后一步：吃太饱后哪个动作更护食道？", acx, this.leftBtn.y - 30);
          drawButton(ctx, this.leftBtn.x, this.leftBtn.y, this.leftBtn.w, this.leftBtn.h, "🚶 保持直立慢走", {
            bg: "#6BB8A8",
            fg: "#FFFFFF",
            border: PALETTE.ink,
            fontSize: 23,
            fontFamily: font
          });
          drawButton(ctx, this.rightBtn.x, this.rightBtn.y, this.rightBtn.w, this.rightBtn.h, "🛌 立刻平躺刷剧", {
            bg: "#E8A598",
            fg: PALETTE.ink,
            border: PALETTE.ink,
            fontSize: 23,
            fontFamily: font
          });
        }
        break;
      }
      case "nerve_breathe": {
        const calmRatio = clamp((this.breathCycles + this.breathPhase * 0.5) / 3, 0, 1);
        const r = 74 + this.breathPhase * 78;
        ctx.beginPath();
        ctx.arc(acx, acy, r, 0, Math.PI * 2);
        ctx.fillStyle = calmRatio > 0.6 ? "rgba(107, 184, 168, 0.32)" : "rgba(238, 108, 108, 0.24)";
        ctx.fill();
        ctx.strokeStyle = calmRatio > 0.6 ? "#6BB8A8" : "#EE6C6C";
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `800 28px ${font}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          this.peakedBreath ? "松手，慢慢呼气～" : this.holdingBreath ? "稳稳深吸气…" : "按住光环开始深呼吸",
          acx,
          acy
        );
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.fillText(`自主神经安抚轮次：${this.breathCycles} / 3`, acx, acy + 135);
        drawButton(
          ctx,
          this.arena.x + 24,
          this.leftBtn.y,
          this.arena.w - 48,
          84,
          this.holdingBreath ? "吸气中…满格后松手呼气" : "🌬️ 长按屏幕缓慢吸气",
          {
            bg: "#6BB8A8",
            fg: "#FFFFFF",
            border: PALETTE.ink,
            fontSize: 25,
            fontFamily: font,
            pressed: this.holdingBreath
          }
        );
        break;
      }
      case "eye_rescue": {
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `800 24px ${font}`;
        ctx.textAlign = "center";
        ctx.fillText(`1. 眼表泪膜湿润度：${Math.round(this.tearPct)}%`, acx, this.arena.y + 48);
        fillRoundedRect(ctx, this.arena.x + 36, this.arena.y + 78, this.arena.w - 72, 32, 16, "#EFE7D8");
        fillRoundedRect(
          ctx,
          this.arena.x + 36,
          this.arena.y + 78,
          (this.arena.w - 72) * this.tearPct / 100,
          32,
          16,
          "#5FA8D3"
        );
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `800 24px ${font}`;
        ctx.fillText(
          `2. 远眺放松睫状肌：${(this.farDistance * 6).toFixed(1)} 米 / 6.0 米`,
          acx,
          this.eyeSlider.y - 36
        );
        fillRoundedRect(ctx, this.eyeSlider.x, this.eyeSlider.y + 14, this.eyeSlider.w, 24, 12, "#E4D8C5");
        fillRoundedRect(
          ctx,
          this.eyeSlider.x,
          this.eyeSlider.y + 14,
          this.eyeSlider.w * this.farDistance,
          24,
          12,
          "#6BB8A8"
        );
        const kx = this.eyeSlider.x + this.eyeSlider.w * this.farDistance;
        ctx.beginPath();
        ctx.arc(kx, this.eyeSlider.y + 26, 26, 0, Math.PI * 2);
        ctx.fillStyle = "#6BB8A8";
        ctx.fill();
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 3;
        ctx.stroke();
        drawButton(
          ctx,
          this.arena.x + 24,
          this.leftBtn.y,
          this.arena.w - 48,
          84,
          this.tearPct >= 100 ? "💧 泪膜已满！快把上方滑块拉到 6 米外" : "👁️ 连点眨眼雨刷，铺满泪膜！",
          {
            bg: "#5FA8D3",
            fg: "#FFFFFF",
            border: PALETTE.ink,
            fontSize: 23,
            fontFamily: font
          }
        );
        break;
      }
      case "stone_flush": {
        fillRoundedRect(ctx, acx - 56, this.arena.y + 34, 112, this.leftBtn.y - this.arena.y - 68, 36, "#F7ECEC", "#D8B4C0", 3);
        for (const d of this.flushDrops) {
          ctx.beginPath();
          ctx.arc(d.x, d.y, 12, 0, Math.PI * 2);
          ctx.fillStyle = "#6DC6F0";
          ctx.fill();
        }
        const stoneY = this.arena.y + 110 + this.waterLevel / 100 * (this.leftBtn.y - this.arena.y - 220);
        const stoneScale = Math.max(0.45, 1 - this.waterLevel / 140);
        ctx.save();
        ctx.translate(acx, stoneY);
        ctx.scale(stoneScale, stoneScale);
        ctx.fillStyle = "#D9B06A";
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-22, -8);
        ctx.lineTo(-6, -24);
        ctx.lineTo(18, -14);
        ctx.lineTo(24, 10);
        ctx.lineTo(4, 22);
        ctx.lineTo(-18, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = "center";
        ctx.fillText(`尿液稀释冲刷进度：${this.waterLevel}%`, acx, this.leftBtn.y - 24);
        drawButton(
          ctx,
          this.arena.x + 24,
          this.leftBtn.y,
          this.arena.w - 48,
          84,
          "💧 点击喝口温水，稀释并冲走结晶！",
          {
            bg: "#5FA8D3",
            fg: "#FFFFFF",
            border: PALETTE.ink,
            fontSize: 25,
            fontFamily: font
          }
        );
        break;
      }
    }
  }
}
class OrganAssemblyStage {
  constructor(organId, sound) {
    __publicField(this, "organId");
    __publicField(this, "sound");
    __publicField(this, "time", 0);
    __publicField(this, "dragX", 0);
    __publicField(this, "dragY", 0);
    __publicField(this, "homeX", 0);
    __publicField(this, "homeY", 0);
    __publicField(this, "targetX", 0);
    __publicField(this, "targetY", 0);
    __publicField(this, "dragging", false);
    __publicField(this, "snapped", false);
    __publicField(this, "snapBounce", 0);
    __publicField(this, "wrongShake", 0);
    __publicField(this, "feedbackText", "");
    __publicField(this, "particles", []);
    __publicField(this, "bodyRect", { x: 0, y: 0, w: 0, h: 0 });
    __publicField(this, "nextBtn", { x: 0, y: 0, w: 0, h: 0 });
    __publicField(this, "backBtn", { x: 0, y: 0, w: 0, h: 0 });
    __publicField(this, "initializedPos", false);
    this.organId = organId;
    this.sound = sound;
    this.feedbackText = ORGAN_MAP[organId].locationHint;
  }
  layout(box) {
    const w = box.right - box.left;
    const h = box.bottom - box.top;
    const cx = box.left + w / 2;
    this.backBtn = { x: box.left + 12, y: box.top + 12, w: 108, h: 52 };
    const bodyH = Math.min(h * 0.56, 660);
    const bodyW = Math.min(w * 0.84, bodyH * 0.7);
    this.bodyRect = {
      x: cx - bodyW / 2,
      y: box.top + 168,
      w: bodyW,
      h: bodyH
    };
    const spec = ORGAN_MAP[this.organId];
    this.targetX = this.bodyRect.x + spec.bodyX * this.bodyRect.w;
    this.targetY = this.bodyRect.y + spec.bodyY * this.bodyRect.h;
    this.homeX = cx;
    this.homeY = this.bodyRect.y + this.bodyRect.h + Math.max(82, (box.bottom - (this.bodyRect.y + this.bodyRect.h)) * 0.44);
    this.nextBtn = {
      x: cx - Math.min(220, w * 0.42),
      y: box.bottom - 96,
      w: Math.min(440, w * 0.84),
      h: 76
    };
    if (!this.initializedPos) {
      this.dragX = this.homeX;
      this.dragY = this.homeY;
      this.initializedPos = true;
    } else if (this.snapped) {
      this.dragX = this.targetX;
      this.dragY = this.targetY;
    } else if (!this.dragging) {
      this.dragX = this.homeX;
      this.dragY = this.homeY;
    }
  }
  update(dt) {
    this.time += dt;
    if (this.snapBounce > 0) this.snapBounce = Math.max(0, this.snapBounce - dt * 3.2);
    if (this.wrongShake > 0) this.wrongShake = Math.max(0, this.wrongShake - dt * 4);
    if (!this.dragging && !this.snapped) {
      this.dragX += (this.homeX - this.dragX) * Math.min(1, dt * 10);
      this.dragY += (this.homeY - this.dragY) * Math.min(1, dt * 10);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }
  spawnCelebration(x, y, color) {
    const colors = [color, "#FFD166", "#7BD3EA", "#90BE6D", "#FFFFFF"];
    for (let i = 0; i < 18; i++) {
      const ang = Math.PI * 2 * i / 18 + Math.random() * 0.25;
      const spd = 110 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        color: colors[i % colors.length],
        size: 6 + Math.random() * 6,
        life: 0.75 + Math.random() * 0.35
      });
    }
  }
  onPointer(type, x, y) {
    if (type === "down") {
      if (x >= this.backBtn.x && x <= this.backBtn.x + this.backBtn.w && y >= this.backBtn.y && y <= this.backBtn.y + this.backBtn.h) {
        this.sound.playClick();
        return "back";
      }
      if (this.snapped && x >= this.nextBtn.x && x <= this.nextBtn.x + this.nextBtn.w && y >= this.nextBtn.y && y <= this.nextBtn.y + this.nextBtn.h) {
        this.sound.playClick();
        return "next";
      }
      if (!this.snapped && Math.hypot(x - this.dragX, y - this.dragY) <= 78) {
        this.dragging = true;
        this.dragX = x;
        this.dragY = y;
        this.sound.playClick();
      }
      return null;
    }
    if (type === "move" && this.dragging) {
      this.dragX = x;
      this.dragY = y;
      return null;
    }
    if (type === "up" && this.dragging) {
      this.dragging = false;
      const dist = Math.hypot(this.dragX - this.targetX, this.dragY - this.targetY);
      if (dist <= 92) {
        this.snapped = true;
        this.dragX = this.targetX;
        this.dragY = this.targetY;
        this.snapBounce = 1;
        this.sound.playSnap();
        this.spawnCelebration(this.targetX, this.targetY, ORGAN_MAP[this.organId].color);
        this.feedbackText = `咔哒归位！「${ORGAN_MAP[this.organId].quote}」`;
      } else {
        this.wrongShake = 1;
        this.sound.playMiss();
        this.feedbackText = `再找找哦～提示：${ORGAN_MAP[this.organId].locationHint}`;
      }
    }
    return null;
  }
  render(ctx, box, font) {
    const spec = ORGAN_MAP[this.organId];
    const w = box.right - box.left;
    const cx = box.left + w / 2;
    drawButton(ctx, this.backBtn.x, this.backBtn.y, this.backBtn.w, this.backBtn.h, "← 返回", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 22,
      fontFamily: font,
      radius: 16,
      shadow: false
    });
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 32px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`Step 1 · 把「${spec.name}」送回家`, cx + 28, this.backBtn.y + 26);
    const tipX = box.left + 16;
    const tipY = box.top + 76;
    const tipW = w - 32;
    fillRoundedRect(
      ctx,
      tipX,
      tipY,
      tipW,
      82,
      18,
      this.snapped ? "#EEF8F2" : PALETTE.card,
      this.snapped ? PALETTE.mint : PALETTE.cardBorder,
      2.5
    );
    ctx.fillStyle = this.snapped ? "#2D6A4F" : PALETTE.inkSoft;
    ctx.font = `600 22px ${font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    drawWrappedText(ctx, this.feedbackText, tipX + 18, tipY + 14, tipW - 36, 28, 2);
    drawCuteBodySilhouette(
      ctx,
      this.bodyRect.x,
      this.bodyRect.y,
      this.bodyRect.w,
      this.bodyRect.h,
      this.time
    );
    if (!this.snapped) {
      const dist = Math.hypot(this.dragX - this.targetX, this.dragY - this.targetY);
      const near = this.dragging && dist <= 96;
      const pulse = 1 + Math.sin(this.time * 4) * 0.08;
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.targetX, this.targetY, (spec.radius + 10) * pulse, 0, Math.PI * 2);
      ctx.fillStyle = near ? "rgba(107, 184, 168, 0.28)" : "rgba(242, 184, 87, 0.16)";
      ctx.fill();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = near ? PALETTE.mint : spec.color;
      ctx.lineWidth = near ? 4 : 2.5;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      drawCuteOrgan(ctx, this.organId, this.targetX, this.targetY, spec.radius * 0.96, {
        ghost: true,
        time: this.time
      });
      fillRoundedRect(
        ctx,
        cx - 170,
        this.homeY - 62,
        340,
        122,
        26,
        PALETTE.card,
        PALETTE.cardBorder,
        2.5
      );
      ctx.fillStyle = PALETTE.inkMute;
      ctx.font = `600 20px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.dragging ? "松手即可放入！" : "👆 按住拖到人体正确位置", cx, this.homeY + 46);
    }
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 20px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(spec.neighborTag, cx, this.bodyRect.y + this.bodyRect.h + 14);
    const shakeX = this.wrongShake > 0 ? Math.sin(this.wrongShake * 24) * 10 : 0;
    const bounceScale = this.snapBounce > 0 ? 1 + Math.sin(this.snapBounce * Math.PI) * 0.24 : 1;
    const dragSx = this.dragging ? 1.12 : bounceScale;
    const dragSy = this.dragging ? 1.06 : 2 - bounceScale * 0.99 + (bounceScale - 1);
    if (this.dragging) {
      ctx.fillStyle = "rgba(61, 46, 42, 0.14)";
      ctx.beginPath();
      ctx.ellipse(this.dragX, this.dragY + spec.radius + 14, spec.radius * 0.72, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawCuteOrgan(ctx, this.organId, this.dragX + shakeX, this.dragY - (this.dragging ? 8 : 0), spec.radius * 1.12, {
      lit: true,
      time: this.time,
      mood: this.snapped ? "wink" : this.wrongShake > 0 ? "tired" : "happy",
      scaleX: dragSx,
      scaleY: dragSy
    });
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (this.snapped) {
      drawButton(
        ctx,
        this.nextBtn.x,
        this.nextBtn.y,
        this.nextBtn.w,
        this.nextBtn.h,
        `Step 2 · 帮${spec.name}开工（${spec.gameTitle}）→`,
        {
          bg: spec.color,
          fg: "#FFFFFF",
          border: PALETTE.ink,
          fontSize: 25,
          fontFamily: font,
          radius: 24
        }
      );
    }
  }
}
class OrganWorkGame {
  constructor(organId, sound) {
    __publicField(this, "organId");
    __publicField(this, "sound");
    __publicField(this, "time", 0);
    __publicField(this, "score", 60);
    __publicField(this, "progress", 0);
    __publicField(this, "targetGoal", 8);
    __publicField(this, "finished", false);
    __publicField(this, "finishDelay", 0);
    __publicField(this, "arena", { x: 0, y: 0, w: 0, h: 0 });
    __publicField(this, "backBtn", { x: 0, y: 0, w: 108, h: 52 });
    __publicField(this, "floats", []);
    __publicField(this, "nextId", 1);
    // --- Heart state ---
    __publicField(this, "beatPhase", 0);
    // 0..1 周期，0.72..0.92 为完美泵血区
    __publicField(this, "heartPulse", 0);
    __publicField(this, "beatLocked", false);
    // --- Lung state ---
    __publicField(this, "inhaling", false);
    __publicField(this, "lungExpand", 0);
    __publicField(this, "lungItems", []);
    __publicField(this, "lungSpawnCd", 0.4);
    // --- Liver / Stomach / Kidney items ---
    __publicField(this, "conveyorItems", []);
    __publicField(this, "spawnCd", 0.5);
    __publicField(this, "leftBtn", { x: 0, y: 0, w: 0, h: 0 });
    __publicField(this, "rightBtn", { x: 0, y: 0, w: 0, h: 0 });
    __publicField(this, "mucusShield", 100);
    // --- Eye state ---
    __publicField(this, "eyeTargetFocus", 0.78);
    // 0.2 远景扁晶状体 .. 0.85 近景凸晶状体
    __publicField(this, "eyeUserFocus", 0.35);
    __publicField(this, "eyeHoldTime", 0);
    __publicField(this, "eyeDryness", 0);
    // 0..100
    __publicField(this, "eyeBlinkAnim", 0);
    __publicField(this, "eyeSliderRect", { x: 0, y: 0, w: 0, h: 0 });
    __publicField(this, "eyeDragging", false);
    __publicField(this, "eyeTargetIsNear", true);
    this.organId = organId;
    this.sound = sound;
    switch (organId) {
      case "heart":
        this.targetGoal = 7;
        break;
      case "lung":
        this.targetGoal = 8;
        break;
      case "liver":
        this.targetGoal = 9;
        break;
      case "stomach":
        this.targetGoal = 8;
        break;
      case "kidney":
        this.targetGoal = 9;
        break;
      case "eye":
        this.targetGoal = 5;
        this.eyeTargetIsNear = true;
        this.eyeTargetFocus = 0.8;
        this.eyeUserFocus = 0.25;
        break;
    }
  }
  layout(box) {
    const w = box.right - box.left;
    const h = box.bottom - box.top;
    this.backBtn = { x: box.left + 12, y: box.top + 12, w: 108, h: 52 };
    this.arena = {
      x: box.left + 16,
      y: box.top + 158,
      w: w - 32,
      h: Math.max(380, h - 176)
    };
    const btnY = this.arena.y + this.arena.h - 102;
    const gap = 18;
    const bw = (this.arena.w - gap) / 2;
    this.leftBtn = { x: this.arena.x, y: btnY, w: bw, h: 86 };
    this.rightBtn = { x: this.arena.x + bw + gap, y: btnY, w: bw, h: 86 };
    this.eyeSliderRect = {
      x: this.arena.x + 22,
      y: this.arena.y + this.arena.h - 190,
      w: this.arena.w - 44,
      h: 58
    };
  }
  addFloat(x, y, text, color) {
    this.floats.push({ x, y, text, color, life: 0.95 });
    if (this.floats.length > 16) this.floats.shift();
  }
  bumpProgress(deltaScore, msg, x, y) {
    this.progress = Math.min(this.targetGoal, this.progress + 1);
    this.score = clamp(this.score + deltaScore, 10, 100);
    this.addFloat(x, y, msg, "#2D8A68");
    if (this.progress >= this.targetGoal && !this.finished) {
      this.finished = true;
      this.finishDelay = 0.75;
      this.sound.playWin();
    }
  }
  penMiss(msg, x, y) {
    this.score = clamp(this.score - 6, 20, 100);
    this.sound.playMiss();
    this.addFloat(x, y, msg, "#D9534F");
  }
  update(dt) {
    this.time += dt;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].y -= dt * 62;
      this.floats[i].life -= dt;
      if (this.floats[i].life <= 0) this.floats.splice(i, 1);
    }
    if (this.finished) {
      this.finishDelay -= dt;
      if (this.finishDelay <= 0) {
        return {
          score: Math.round(this.score),
          summary: ORGAN_MAP[this.organId].headlineFact
        };
      }
      return null;
    }
    const cx = this.arena.x + this.arena.w / 2;
    const cy = this.arena.y + this.arena.h * 0.42;
    switch (this.organId) {
      case "heart": {
        this.beatPhase += dt * 0.78;
        if (this.heartPulse > 0) this.heartPulse = Math.max(0, this.heartPulse - dt * 3.5);
        if (this.beatPhase >= 1) {
          this.beatPhase -= 1;
          this.beatLocked = false;
          this.sound.playSpark();
        }
        break;
      }
      case "lung": {
        const targetExp = this.inhaling ? 1 : 0;
        this.lungExpand += (targetExp - this.lungExpand) * Math.min(1, dt * 8);
        this.lungSpawnCd -= dt;
        if (this.lungSpawnCd <= 0) {
          this.lungSpawnCd = 0.95;
          const isSmoke = Math.random() < 0.34;
          this.lungItems.push({
            id: this.nextId++,
            x: cx + (Math.random() - 0.5) * (this.arena.w * 0.55),
            y: this.arena.y + 34,
            vy: 135 + Math.random() * 45,
            kind: isSmoke ? "b" : "a",
            label: isSmoke ? "烟雾" : "O₂",
            color: isSmoke ? "#8B8589" : "#56B9E8",
            r: isSmoke ? 32 : 30
          });
        }
        const lungY = cy + 28;
        for (let i = this.lungItems.length - 1; i >= 0; i--) {
          const it = this.lungItems[i];
          if (this.inhaling && it.y < lungY + 30) {
            it.x += (cx - it.x) * Math.min(1, dt * 4.2);
            it.y += (it.vy + 140) * dt;
          } else {
            it.y += it.vy * dt;
          }
          if (Math.hypot(it.x - cx, it.y - lungY) < 76 + this.lungExpand * 18) {
            if (this.inhaling) {
              if (it.kind === "a") {
                this.sound.playGood();
                this.bumpProgress(6, "+氧气进肺泡！", it.x, it.y - 20);
              } else {
                this.penMiss("咳咳！别吸烟雾～", it.x, it.y - 20);
              }
              this.lungItems.splice(i, 1);
              continue;
            }
          }
          if (it.y > this.arena.y + this.arena.h - 110) {
            this.lungItems.splice(i, 1);
          }
        }
        break;
      }
      case "liver":
      case "stomach": {
        this.spawnCd -= dt;
        if (this.spawnCd <= 0 && this.conveyorItems.length < 3) {
          this.spawnCd = 1.25;
          const isB = Math.random() < 0.45;
          if (this.organId === "liver") {
            this.conveyorItems.push({
              id: this.nextId++,
              x: cx + (Math.random() - 0.5) * 90,
              y: this.arena.y + 42,
              vy: 112,
              kind: isB ? "b" : "a",
              label: isB ? "酒精" : "葡萄糖",
              color: isB ? "#D96B6B" : "#F2B857",
              r: 36
            });
          } else {
            this.conveyorItems.push({
              id: this.nextId++,
              x: cx + (Math.random() - 0.5) * 80,
              y: this.arena.y + 42,
              vy: 105,
              kind: isB ? "b" : "a",
              label: isB ? "油脂" : "肉蛋白",
              color: isB ? "#E8A838" : "#E07A5F",
              r: 36
            });
          }
        }
        for (let i = this.conveyorItems.length - 1; i >= 0; i--) {
          const it = this.conveyorItems[i];
          it.y += it.vy * dt;
          if (it.y > this.leftBtn.y - 24) {
            this.conveyorItems.splice(i, 1);
            this.mucusShield = Math.max(40, this.mucusShield - 8);
            this.penMiss("漏掉一个！", it.x, this.leftBtn.y - 44);
          }
        }
        break;
      }
      case "kidney": {
        this.spawnCd -= dt;
        if (this.spawnCd <= 0 && this.conveyorItems.length < 5) {
          this.spawnCd = 0.85;
          const isWaste = Math.random() < 0.42;
          this.conveyorItems.push({
            id: this.nextId++,
            x: this.arena.x + 68 + Math.random() * (this.arena.w - 136),
            y: this.arena.y + 40,
            vy: 122 + Math.random() * 32,
            kind: isWaste ? "b" : "a",
            label: isWaste ? "废物" : "红细胞",
            color: isWaste ? "#E8C547" : "#E65F6B",
            r: 34
          });
        }
        const filterY = this.arena.y + this.arena.h - 115;
        for (let i = this.conveyorItems.length - 1; i >= 0; i--) {
          const it = this.conveyorItems[i];
          it.y += it.vy * dt;
          if (it.y >= filterY) {
            if (it.kind === "b") {
              this.sound.playGood();
              this.bumpProgress(5, "废物排出 ✓", it.x, filterY - 24);
            } else {
              this.penMiss("红细胞溜走啦！", it.x, filterY - 24);
            }
            this.conveyorItems.splice(i, 1);
          }
        }
        break;
      }
      case "eye": {
        if (this.eyeBlinkAnim > 0) this.eyeBlinkAnim = Math.max(0, this.eyeBlinkAnim - dt * 3.5);
        this.eyeDryness = Math.min(100, this.eyeDryness + dt * 11.5);
        const diff = Math.abs(this.eyeUserFocus - this.eyeTargetFocus);
        if (diff <= 0.1 && this.eyeDryness < 85) {
          this.eyeHoldTime += dt;
          if (this.eyeHoldTime >= 0.55) {
            this.eyeHoldTime = 0;
            this.sound.playGood();
            this.bumpProgress(8, this.eyeTargetIsNear ? "看清近处 ✓" : "远眺成功 ✓", cx, cy - 40);
            this.eyeTargetIsNear = !this.eyeTargetIsNear;
            this.eyeTargetFocus = this.eyeTargetIsNear ? 0.78 + Math.random() * 0.1 : 0.16 + Math.random() * 0.12;
          }
        } else {
          this.eyeHoldTime = Math.max(0, this.eyeHoldTime - dt * 1.5);
        }
        break;
      }
    }
    return null;
  }
  handleSortChoice(choice) {
    if (this.conveyorItems.length === 0) return;
    let lowestIdx = 0;
    for (let i = 1; i < this.conveyorItems.length; i++) {
      if (this.conveyorItems[i].y > this.conveyorItems[lowestIdx].y) lowestIdx = i;
    }
    const it = this.conveyorItems[lowestIdx];
    this.conveyorItems.splice(lowestIdx, 1);
    if (it.kind === choice) {
      this.sound.playGood();
      const msg = this.organId === "liver" ? choice === "a" ? "存入糖原仓！" : "拦截酒精成功！" : choice === "a" ? "胃酸分解 ✓" : "胆汁乳化 ✓";
      this.bumpProgress(5, msg, it.x, it.y);
    } else {
      const tip = this.organId === "liver" ? it.kind === "b" ? "酒精要拦截哦！" : "葡萄糖请存糖原仓！" : it.kind === "b" ? "油脂需要胆汁乳化！" : "肉蛋白需要胃酸！";
      this.penMiss(tip, it.x, it.y);
    }
  }
  onPointer(type, x, y) {
    if (type === "down") {
      if (x >= this.backBtn.x && x <= this.backBtn.x + this.backBtn.w && y >= this.backBtn.y && y <= this.backBtn.y + this.backBtn.h) {
        this.sound.playClick();
        return "back";
      }
      if (this.finished) return null;
      switch (this.organId) {
        case "heart": {
          if (y > this.arena.y && !this.beatLocked) {
            this.beatLocked = true;
            this.heartPulse = 1;
            const cx = this.arena.x + this.arena.w / 2;
            const cy = this.arena.y + this.arena.h * 0.45;
            if (this.beatPhase >= 0.62 && this.beatPhase <= 0.96) {
              this.sound.playHeartbeat();
              this.bumpProgress(6, "噗通！精准泵血", cx, cy - 72);
            } else {
              this.penMiss("等电流过房室结再点～", cx, cy - 72);
            }
          }
          break;
        }
        case "lung": {
          if (y > this.arena.y) {
            this.inhaling = true;
            this.sound.playBreathe(true);
          }
          break;
        }
        case "liver":
        case "stomach": {
          if (x >= this.leftBtn.x && x <= this.leftBtn.x + this.leftBtn.w && y >= this.leftBtn.y && y <= this.leftBtn.y + this.leftBtn.h) {
            this.handleSortChoice("a");
          } else if (x >= this.rightBtn.x && x <= this.rightBtn.x + this.rightBtn.w && y >= this.rightBtn.y && y <= this.rightBtn.y + this.rightBtn.h) {
            this.handleSortChoice("b");
          }
          break;
        }
        case "kidney": {
          for (let i = this.conveyorItems.length - 1; i >= 0; i--) {
            const it = this.conveyorItems[i];
            if (Math.hypot(x - it.x, y - it.y) <= it.r + 22) {
              if (it.kind === "a") {
                this.sound.playGood();
                this.bumpProgress(5, "重吸收保留 ✓", it.x, it.y);
              } else {
                this.penMiss("黄色的废物让它流走！", it.x, it.y);
              }
              this.conveyorItems.splice(i, 1);
              break;
            }
          }
          break;
        }
        case "eye": {
          if (x >= this.rightBtn.x - 40 && x <= this.rightBtn.x + this.rightBtn.w && y >= this.rightBtn.y && y <= this.rightBtn.y + this.rightBtn.h) {
            this.eyeDryness = Math.max(0, this.eyeDryness - 65);
            this.eyeBlinkAnim = 1;
            this.sound.playSnap();
            this.addFloat(this.rightBtn.x + 60, this.rightBtn.y - 16, "眨眼铺泪膜 💧", "#5FA8D3");
          } else if (y >= this.eyeSliderRect.y - 24 && y <= this.eyeSliderRect.y + this.eyeSliderRect.h + 24) {
            this.eyeDragging = true;
            this.eyeUserFocus = clamp((x - this.eyeSliderRect.x) / this.eyeSliderRect.w, 0.05, 0.95);
          }
          break;
        }
      }
      return null;
    }
    if (type === "move") {
      if (this.organId === "eye" && this.eyeDragging) {
        this.eyeUserFocus = clamp((x - this.eyeSliderRect.x) / this.eyeSliderRect.w, 0.05, 0.95);
      }
      return null;
    }
    if (type === "up") {
      if (this.organId === "lung" && this.inhaling) {
        this.inhaling = false;
        this.sound.playBreathe(false);
      }
      this.eyeDragging = false;
    }
    return null;
  }
  render(ctx, box, font) {
    const spec = ORGAN_MAP[this.organId];
    const w = box.right - box.left;
    const cx = box.left + w / 2;
    drawButton(ctx, this.backBtn.x, this.backBtn.y, this.backBtn.w, this.backBtn.h, "← 返回", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 22,
      fontFamily: font,
      radius: 16,
      shadow: false
    });
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 30px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`Step 2 · ${spec.gameTitle}`, cx + 28, this.backBtn.y + 26);
    const barX = box.left + 16;
    const barY = box.top + 74;
    const barW = w - 32;
    fillRoundedRect(ctx, barX, barY, barW, 74, 18, PALETTE.card, PALETTE.cardBorder, 2.5);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 20px ${font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    drawWrappedText(ctx, spec.gameRule, barX + 16, barY + 10, barW - 140, 24, 2);
    fillRoundedRect(ctx, barX + barW - 118, barY + 16, 104, 42, 16, spec.color);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 22px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${this.progress} / ${this.targetGoal}`, barX + barW - 66, barY + 38);
    fillRoundedRect(
      ctx,
      this.arena.x,
      this.arena.y,
      this.arena.w,
      this.arena.h,
      28,
      PALETTE.card,
      PALETTE.cardBorder,
      3
    );
    const acx = this.arena.x + this.arena.w / 2;
    const acy = this.arena.y + this.arena.h * 0.43;
    switch (this.organId) {
      case "heart": {
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = "center";
        ctx.fillText("⚡ 窦房结发电 → 房室结延时 0.1s → 心室泵血", acx, this.arena.y + 38);
        const ringR = 138;
        ctx.strokeStyle = "rgba(107, 184, 168, 0.35)";
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(acx, acy, ringR, 0, Math.PI * 2);
        ctx.stroke();
        const waveR = ringR + (0.8 - this.beatPhase) * 140;
        const inZone = this.beatPhase >= 0.62 && this.beatPhase <= 0.96;
        ctx.strokeStyle = inZone ? "#FFD166" : "#EE6C6C";
        ctx.lineWidth = inZone ? 10 : 6;
        ctx.beginPath();
        ctx.arc(acx, acy, Math.max(40, waveR), 0, Math.PI * 2);
        ctx.stroke();
        const pScale = 1 + this.heartPulse * 0.22;
        drawCuteOrgan(ctx, "heart", acx, acy, 92, {
          lit: true,
          time: this.time,
          scaleX: pScale,
          scaleY: pScale,
          mood: inZone ? "wink" : "happy"
        });
        drawButton(
          ctx,
          acx - 180,
          this.arena.y + this.arena.h - 110,
          360,
          84,
          inZone ? "⚡ 就是现在！点我泵血！" : "等待电流到达泵血圈…",
          {
            bg: inZone ? "#EE6C6C" : "#E7D8C5",
            fg: inZone ? "#FFFFFF" : PALETTE.inkSoft,
            border: PALETTE.ink,
            fontSize: 26,
            fontFamily: font
          }
        );
        break;
      }
      case "lung": {
        const lungY = acy + 28;
        ctx.strokeStyle = "#C96A5B";
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(this.arena.x + 56, lungY + 128 + this.lungExpand * 26);
        ctx.quadraticCurveTo(acx, lungY + 95 + this.lungExpand * 46, this.arena.x + this.arena.w - 56, lungY + 128 + this.lungExpand * 26);
        ctx.stroke();
        const lScale = 1 + this.lungExpand * 0.22;
        drawCuteOrgan(ctx, "lung", acx, lungY, 108, {
          lit: true,
          time: this.time,
          scaleX: lScale,
          scaleY: lScale,
          mood: this.inhaling ? "wink" : "happy"
        });
        for (const it of this.lungItems) {
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
          ctx.fillStyle = it.color;
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `800 20px ${font}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(it.label, it.x, it.y);
        }
        drawButton(
          ctx,
          acx - 190,
          this.arena.y + this.arena.h - 102,
          380,
          82,
          this.inhaling ? "吸气中…松手呼气躲烟雾！" : "👆 按住屏幕深吸一口氧气",
          {
            bg: this.inhaling ? "#56B9E8" : "#F4A6A6",
            fg: "#FFFFFF",
            border: PALETTE.ink,
            fontSize: 25,
            fontFamily: font,
            pressed: this.inhaling
          }
        );
        break;
      }
      case "liver":
      case "stomach": {
        fillRoundedRect(
          ctx,
          acx - 120,
          this.arena.y + 18,
          240,
          this.leftBtn.y - this.arena.y - 34,
          28,
          "#F7F0E4",
          "#E2D3BC",
          2
        );
        drawCuteOrgan(ctx, this.organId, acx, this.leftBtn.y - 96, 78, {
          lit: true,
          time: this.time
        });
        for (const it of this.conveyorItems) {
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
          ctx.fillStyle = it.color;
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `800 20px ${font}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(it.label, it.x, it.y);
        }
        drawButton(
          ctx,
          this.leftBtn.x,
          this.leftBtn.y,
          this.leftBtn.w,
          this.leftBtn.h,
          this.organId === "liver" ? "🍬 存进糖原仓" : "🧪 滴入胃酸",
          {
            bg: this.organId === "liver" ? "#F2B857" : "#E07A5F",
            fg: "#FFFFFF",
            border: PALETTE.ink,
            fontSize: 24,
            fontFamily: font
          }
        );
        drawButton(
          ctx,
          this.rightBtn.x,
          this.rightBtn.y,
          this.rightBtn.w,
          this.rightBtn.h,
          this.organId === "liver" ? "🛡️ 拦截酒精" : "💚 派胆汁乳化",
          {
            bg: this.organId === "liver" ? "#C96A5B" : "#7BC49D",
            fg: "#FFFFFF",
            border: PALETTE.ink,
            fontSize: 24,
            fontFamily: font
          }
        );
        break;
      }
      case "kidney": {
        const filterY = this.arena.y + this.arena.h - 115;
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = "center";
        ctx.fillText(`已质检血浆：${this.progress * 20} / 180 升（99% 重吸收！）`, acx, this.arena.y + 32);
        ctx.save();
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = "#B86B86";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(this.arena.x + 24, filterY);
        ctx.lineTo(this.arena.x + this.arena.w - 24, filterY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        ctx.fillStyle = PALETTE.inkMute;
        ctx.font = `700 21px ${font}`;
        ctx.fillText("▲ 点红细胞留体内   ｜   ▼ 黄废物自然流走排尿", acx, filterY + 46);
        for (const it of this.conveyorItems) {
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
          ctx.fillStyle = it.color;
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = it.kind === "b" ? PALETTE.ink : "#FFFFFF";
          ctx.font = `800 19px ${font}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(it.label, it.x, it.y);
        }
        break;
      }
      case "eye": {
        const diff = Math.abs(this.eyeUserFocus - this.eyeTargetFocus);
        const clear = diff <= 0.1 && this.eyeDryness < 85;
        const targetLabel = this.eyeTargetIsNear ? "📖 正在看近处书本（晶状体调凸→）" : "🌲 正在看远处大树（←晶状体调扁）";
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `800 24px ${font}`;
        ctx.textAlign = "center";
        ctx.fillText(targetLabel, acx, this.arena.y + 42);
        const viewBoxY = this.arena.y + 74;
        fillRoundedRect(ctx, this.arena.x + 30, viewBoxY, this.arena.w - 60, 150, 22, "#EAF4FA", "#B8D8EA", 2.5);
        const lensThick = 14 + this.eyeUserFocus * 24;
        ctx.fillStyle = "rgba(95, 168, 211, 0.35)";
        ctx.strokeStyle = "#3B7EA8";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(acx - 70, viewBoxY + 75, lensThick, 50, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const focusShift = (this.eyeUserFocus - this.eyeTargetFocus) * 140;
        const retinaX = acx + 120;
        ctx.strokeStyle = clear ? "#2D8A68" : "#F2B857";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(this.arena.x + 56, viewBoxY + 42);
        ctx.lineTo(acx - 70, viewBoxY + 42);
        ctx.lineTo(retinaX - focusShift, viewBoxY + 75);
        ctx.moveTo(this.arena.x + 56, viewBoxY + 108);
        ctx.lineTo(acx - 70, viewBoxY + 108);
        ctx.lineTo(retinaX - focusShift, viewBoxY + 75);
        ctx.stroke();
        ctx.strokeStyle = "#EE6C6C";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(retinaX - 36, viewBoxY + 75, 52, -0.75, 0.75);
        ctx.stroke();
        ctx.fillStyle = clear ? "#2D8A68" : PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.fillText(
          this.eyeDryness >= 85 ? "眼睛太干糊掉啦！快点眨眼！" : clear ? "✨ 焦距对准视网膜！保持一下…" : "拖动下方滑块调晶状体凸度",
          acx,
          viewBoxY + 178
        );
        const dryY = viewBoxY + 210;
        fillRoundedRect(ctx, this.arena.x + 30, dryY, this.arena.w - 60, 26, 13, "#EFE7D8");
        fillRoundedRect(
          ctx,
          this.arena.x + 30,
          dryY,
          Math.max(20, (this.arena.w - 60) * this.eyeDryness / 100),
          26,
          13,
          this.eyeDryness > 70 ? "#EE6C6C" : "#5FA8D3"
        );
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `700 18px ${font}`;
        ctx.fillText(`眼表干涩度 ${Math.round(this.eyeDryness)}%`, acx, dryY + 13);
        const sr = this.eyeSliderRect;
        fillRoundedRect(ctx, sr.x, sr.y + 16, sr.w, 24, 12, "#E4D8C5");
        const targetPx = sr.x + this.eyeTargetFocus * sr.w;
        fillRoundedRect(ctx, targetPx - 28, sr.y + 14, 56, 28, 12, "rgba(107, 184, 168, 0.45)");
        const knobX = sr.x + this.eyeUserFocus * sr.w;
        ctx.beginPath();
        ctx.arc(knobX, sr.y + 28, 26, 0, Math.PI * 2);
        ctx.fillStyle = "#5FA8D3";
        ctx.fill();
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 3;
        ctx.stroke();
        drawButton(
          ctx,
          this.rightBtn.x - 40,
          this.rightBtn.y,
          this.rightBtn.w + 40,
          this.rightBtn.h,
          this.eyeBlinkAnim > 0.2 ? "💧 泪膜已铺满！" : "👁️ 点我眨眼补泪膜",
          {
            bg: this.eyeDryness > 65 ? "#EE6C6C" : "#5FA8D3",
            fg: "#FFFFFF",
            border: PALETTE.ink,
            fontSize: 23,
            fontFamily: font
          }
        );
        break;
      }
    }
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.font = `800 26px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}
function renderPosterToCanvas(ctx, w, h, progress, font = "sans-serif") {
  drawPaperBackground(ctx, w, h);
  fillRoundedRect(ctx, 44, 42, w - 88, 134, 28, "#FFFDF8", PALETTE.ink, 3.5);
  fillRoundedRect(ctx, 68, 66, 176, 36, 18, PALETTE.coral);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 20px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("健康说明书 · 认证", 156, 84);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 44px ${font}`;
  ctx.textAlign = "left";
  ctx.fillText("我的身体了解度体检单", 68, 138);
  const litCount = progress.getLitCount();
  const erCount = progress.getErCompletedCount();
  const totalScore = progress.getTotalScore();
  const title = getMasteryTitle(litCount, progress.getTotalErScore());
  fillRoundedRect(ctx, 44, 198, w - 88, 224, 28, "#FFF6E6", "#E5C697", 3);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `700 22px ${font}`;
  ctx.textAlign = "center";
  ctx.fillText("本次解剖科普称号", w / 2, 238);
  ctx.fillStyle = "#C94E4E";
  ctx.font = `900 46px ${font}`;
  ctx.fillText(title, w / 2, 296);
  const stats = [
    { label: "点亮器官", val: `${litCount} / 6`, color: PALETTE.coral },
    { label: "急诊排雷", val: `${erCount} / 6`, color: PALETTE.lavender },
    { label: "养护总分", val: `${totalScore}`, color: PALETTE.mint }
  ];
  const sw = (w - 136) / 3;
  stats.forEach((st, idx) => {
    const sx = 68 + idx * (sw + 24);
    fillRoundedRect(ctx, sx, 336, sw, 68, 18, "#FFFFFF", "#E5D8C3", 2);
    ctx.fillStyle = st.color;
    ctx.font = `900 28px ${font}`;
    ctx.fillText(st.val, sx + sw / 2, 359);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 18px ${font}`;
    ctx.fillText(st.label, sx + sw / 2, 386);
  });
  fillRoundedRect(ctx, 44, 446, w - 88, 444, 28, "#FFFDF8", PALETTE.cardBorder, 3);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 28px ${font}`;
  ctx.textAlign = "left";
  ctx.fillText("活体器官图鉴点亮记录", 74, 488);
  const cols = 3;
  const cellW = (w - 148) / cols;
  const cellH = 176;
  ORGANS.forEach((org, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = 74 + col * cellW + cellW / 2;
    const cy = 524 + row * cellH;
    const lit = progress.isOrganLit(org.id);
    fillRoundedRect(
      ctx,
      cx - cellW / 2 + 10,
      cy,
      cellW - 20,
      cellH - 16,
      22,
      lit ? "#FFF9F0" : "#F4EFE7",
      lit ? org.color : "#DFD4C4",
      2.5
    );
    drawCuteOrgan(ctx, org.id, cx, cy + 70, 40, { lit, time: 0.4, mood: lit ? "happy" : "calm" });
    ctx.fillStyle = lit ? PALETTE.ink : PALETTE.inkMute;
    ctx.font = `800 22px ${font}`;
    ctx.textAlign = "center";
    ctx.fillText(org.name, cx, cy + 132);
    ctx.fillStyle = lit ? "#2D8A68" : PALETTE.inkMute;
    ctx.font = `700 16px ${font}`;
    ctx.fillText(lit ? `已点亮 · ${progress.getOrganScore(org.id)}分` : "待解锁", cx, cy + 154);
  });
  const featured = ORGANS.find((o) => progress.isOrganLit(o.id)) || ORGANS[0];
  fillRoundedRect(ctx, 44, 912, w - 88, 174, 26, "#EEF8F2", PALETTE.mint, 2.5);
  ctx.fillStyle = "#2D6A4F";
  ctx.font = `800 22px ${font}`;
  ctx.textAlign = "left";
  ctx.fillText(`💡 今日最反常识冷知识 · ${featured.name}`, 72, 948);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `700 25px ${font}`;
  drawWrappedText(ctx, featured.headlineFact, 72, 982, w - 144, 34, 2);
  ctx.fillStyle = PALETTE.inkMute;
  ctx.font = `600 17px ${font}`;
  ctx.textAlign = "center";
  ctx.fillText("《活体身体说明书》· Q 版人体解剖科普游乐场", w / 2, h - 68);
  ctx.fillText(DISCLAIMER_TEXT, w / 2, h - 38);
}
class BodyManualGame {
  constructor(hooks = {}) {
    __publicField(this, "progress", new ProgressStore());
    __publicField(this, "sound", new SoundEngine());
    __publicField(this, "mode", "home");
    __publicField(this, "activeOrgan", "heart");
    __publicField(this, "activeEr", "earstone");
    __publicField(this, "lastScore", 0);
    __publicField(this, "time", 0);
    __publicField(this, "font", '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif');
    __publicField(this, "assemblyStage", null);
    __publicField(this, "workGame", null);
    __publicField(this, "erGame", null);
    __publicField(this, "chatMessages", []);
    __publicField(this, "chatLoading", false);
    __publicField(this, "rankEntries", []);
    __publicField(this, "myRankText", "加载中…");
    __publicField(this, "rankIsLive", false);
    __publicField(this, "hits", []);
    __publicField(this, "box", { left: 0, top: 0, right: 720, bottom: 1280 });
    __publicField(this, "hooks");
    __publicField(this, "toastMsg", "");
    __publicField(this, "toastTimer", 0);
    this.hooks = hooks;
  }
  setFont(fontFamily) {
    this.font = fontFamily;
  }
  getMode() {
    return this.mode;
  }
  getActiveOrgan() {
    return this.activeOrgan;
  }
  async boot() {
    await this.progress.load();
    this.sound.syncFromStorage();
    const launchCase = platform.getLaunchCaseFromUrl();
    if (launchCase && launchCase in ER_CASE_MAP) {
      this.startErCase(launchCase);
    }
  }
  showCanvasToast(msg) {
    this.toastMsg = msg;
    this.toastTimer = 2.6;
    this.hooks.onStatusToast?.(msg);
  }
  setLayout(box) {
    this.box = box;
    this.assemblyStage?.layout(box);
    this.workGame?.layout(box);
    this.erGame?.layout(box);
  }
  setMode(next) {
    this.mode = next;
    this.hits = [];
    this.hooks.onScreenChange?.(next, this.activeOrgan);
  }
  startOrganAssembly(id) {
    this.activeOrgan = id;
    this.assemblyStage = new OrganAssemblyStage(id, this.sound);
    this.assemblyStage.layout(this.box);
    this.setMode("organ_assembly");
  }
  startOrganWork(id) {
    this.activeOrgan = id;
    this.workGame = new OrganWorkGame(id, this.sound);
    this.workGame.layout(this.box);
    this.setMode("organ_work");
  }
  openOrganCard(id) {
    this.activeOrgan = id;
    this.lastScore = this.progress.getOrganScore(id) || 90;
    this.setMode("organ_card");
  }
  openOrganChat(id) {
    this.activeOrgan = id;
    const spec = ORGAN_MAP[id];
    this.chatMessages = [
      { from: "organ", text: `嗨！我是你的${spec.name}～${spec.quote}` }
    ];
    this.chatLoading = false;
    this.setMode("organ_chat");
  }
  async sendChatQuestion(question, presetAnswer) {
    if (this.chatLoading) return;
    const cleanQ = question.trim();
    if (!cleanQ) return;
    this.sound.playClick();
    this.chatMessages.push({ from: "user", text: cleanQ });
    if (this.chatMessages.length > 6) this.chatMessages.splice(0, this.chatMessages.length - 6);
    if (presetAnswer && !platform.supportsAiChat) {
      this.chatMessages.push({ from: "organ", text: presetAnswer });
      this.sound.playGood();
      return;
    }
    if (platform.supportsAiChat) {
      this.chatLoading = true;
      const spec2 = ORGAN_MAP[this.activeOrgan];
      const aiReply = await platform.askOrganAi(spec2.aiSystemPrompt, cleanQ);
      this.chatLoading = false;
      const finalReply = aiReply || presetAnswer || spec2.presetQAs[0].answer;
      this.chatMessages.push({ from: "organ", text: finalReply });
      this.sound.playGood();
      return;
    }
    const spec = ORGAN_MAP[this.activeOrgan];
    this.chatMessages.push({ from: "organ", text: presetAnswer || spec.presetQAs[0].answer });
    this.sound.playGood();
  }
  openErHub() {
    this.setMode("er_hub");
  }
  startErCase(id) {
    this.activeEr = id;
    this.erGame = new ErCaseGame(id, this.sound);
    this.erGame.layout(this.box);
    this.setMode("er_play");
  }
  openPoster() {
    this.setMode("poster");
  }
  async openLeaderboard() {
    this.setMode("leaderboard");
    this.myRankText = "正在读取排行榜…";
    const res = await platform.fetchLeaderboard(this.progress.getTotalScore());
    this.rankEntries = res.entries;
    this.myRankText = res.myRankText;
    this.rankIsLive = res.isLive;
  }
  goHome() {
    this.assemblyStage = null;
    this.workGame = null;
    this.erGame = null;
    this.setMode("home");
  }
  update(dt) {
    this.time += dt;
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.mode === "organ_assembly" && this.assemblyStage) {
      this.assemblyStage.update(dt);
    } else if (this.mode === "organ_work" && this.workGame) {
      const res = this.workGame.update(dt);
      if (res) {
        this.lastScore = res.score;
        this.progress.recordOrganComplete(this.activeOrgan, res.score);
        this.workGame = null;
        this.setMode("organ_card");
      }
    } else if (this.mode === "er_play" && this.erGame) {
      const res = this.erGame.update(dt);
      if (res) {
        this.lastScore = res.score;
        this.progress.recordErComplete(res.caseId, res.score);
        this.erGame = null;
        this.setMode("er_result");
      }
    }
  }
  onPointer(type, x, y) {
    this.sound.unlock();
    if (this.mode === "organ_assembly" && this.assemblyStage) {
      const act = this.assemblyStage.onPointer(type, x, y);
      if (act === "back") this.goHome();
      else if (act === "next") this.startOrganWork(this.activeOrgan);
      return;
    }
    if (this.mode === "organ_work" && this.workGame) {
      const act = this.workGame.onPointer(type, x, y);
      if (act === "back") this.goHome();
      return;
    }
    if (this.mode === "er_play" && this.erGame) {
      const act = this.erGame.onPointer(type, x, y);
      if (act === "back") this.openErHub();
      return;
    }
    if (type !== "down") return;
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        this.handleHit(h.id);
        return;
      }
    }
  }
  handleHit(id) {
    if (id === "toggle_sound") {
      const on = this.sound.toggle();
      this.showCanvasToast(on ? "音效已开启" : "已静音");
      return;
    }
    if (id === "go_home") {
      this.sound.playClick();
      this.goHome();
      return;
    }
    if (id === "open_er") {
      this.sound.playClick();
      this.openErHub();
      return;
    }
    if (id === "open_poster") {
      this.sound.playClick();
      this.openPoster();
      return;
    }
    if (id === "open_rank") {
      this.sound.playClick();
      void this.openLeaderboard();
      return;
    }
    if (id.startsWith("organ:")) {
      this.sound.playClick();
      const orgId = id.slice(6);
      if (this.progress.isOrganLit(orgId)) {
        this.openOrganCard(orgId);
      } else {
        this.startOrganAssembly(orgId);
      }
      return;
    }
    if (id === "replay_organ") {
      this.sound.playClick();
      this.startOrganAssembly(this.activeOrgan);
      return;
    }
    if (id === "open_chat") {
      this.sound.playClick();
      this.openOrganChat(this.activeOrgan);
      return;
    }
    if (id === "back_organ_card") {
      this.sound.playClick();
      this.setMode("organ_card");
      return;
    }
    if (id.startsWith("qa:")) {
      const idx = Number(id.slice(3));
      const spec = ORGAN_MAP[this.activeOrgan];
      const qa = spec.presetQAs[idx];
      if (qa) {
        void this.sendChatQuestion(qa.question, qa.answer);
      }
      return;
    }
    if (id.startsWith("er:")) {
      this.sound.playClick();
      const cid = id.slice(3);
      this.startErCase(cid);
      return;
    }
    if (id === "next_er") {
      this.sound.playClick();
      const curIdx = ER_CASES.findIndex((c) => c.id === this.activeEr);
      const next = ER_CASES[(curIdx + 1) % ER_CASES.length];
      this.startErCase(next.id);
      return;
    }
    if (id === "douyin_screenshot_tip") {
      this.sound.playGood();
      this.showCanvasToast("已就绪！直接系统截屏即可发评论区晒证～");
    }
  }
  addHit(id, x, y, w, h) {
    this.hits.push({ id, x, y, w, h });
  }
  render(ctx, fullW, fullH) {
    drawPaperBackground(ctx, fullW, fullH);
    this.hits = [];
    if (this.mode === "organ_assembly" && this.assemblyStage) {
      this.assemblyStage.render(ctx, this.box, this.font);
    } else if (this.mode === "organ_work" && this.workGame) {
      this.workGame.render(ctx, this.box, this.font);
    } else if (this.mode === "er_play" && this.erGame) {
      this.erGame.render(ctx, this.box, this.font);
    } else if (this.mode === "home") {
      this.renderHome(ctx);
    } else if (this.mode === "organ_card") {
      this.renderOrganCard(ctx);
    } else if (this.mode === "organ_chat") {
      this.renderOrganChat(ctx);
    } else if (this.mode === "er_hub") {
      this.renderErHub(ctx);
    } else if (this.mode === "er_result") {
      this.renderErResult(ctx);
    } else if (this.mode === "poster") {
      this.renderPosterScreen(ctx);
    } else if (this.mode === "leaderboard") {
      this.renderLeaderboard(ctx);
    }
    if (this.toastTimer > 0 && this.toastMsg) {
      const w = this.box.right - this.box.left;
      const cx = this.box.left + w / 2;
      const tw = Math.min(w - 40, Math.max(260, this.toastMsg.length * 24 + 48));
      const ty = this.box.top + 86;
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.toastTimer * 1.5);
      fillRoundedRect(ctx, cx - tw / 2, ty, tw, 52, 26, "rgba(61, 46, 42, 0.9)");
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 21px ${this.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.toastMsg, cx, ty + 26);
      ctx.restore();
    }
  }
  renderHome(ctx) {
    const b = this.box;
    const w = b.right - b.left;
    b.bottom - b.top;
    const cx = b.left + w / 2;
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 36px ${this.font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("活体身体说明书", b.left + 18, b.top + 36);
    const litCount = this.progress.getLitCount();
    const badgeText = `已点亮 ${litCount}/6 · ${this.progress.getTotalScore()}分`;
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 20px ${this.font}`;
    ctx.fillText(badgeText, b.left + 18, b.top + 70);
    const sndX = b.right - 114;
    const sndY = b.top + 14;
    drawButton(ctx, sndX, sndY, 100, 50, this.sound.isEnabled() ? "音效 开" : "已静音", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 20,
      fontFamily: this.font,
      radius: 16,
      shadow: false
    });
    this.addHit("toggle_sound", sndX, sndY, 100, 50);
    const tipY = b.top + 96;
    fillRoundedRect(ctx, b.left + 16, tipY, w - 32, 54, 16, "#FFF7E8", "#E9CFA3", 2);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 20px ${this.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      litCount >= 6 ? "6 大器官全部点亮啦！去生成体检单或挑战身体急诊吧" : "点击人体或下方任意器官：拼装归位 + 玩专属开工小游戏",
      cx,
      tipY + 27
    );
    const bottomPad = platform.isDouyin ? 42 : 12;
    const footerH = 198 + bottomPad;
    const bodyTop = tipY + 62;
    const bodyAvailH = Math.max(300, b.bottom - footerH - bodyTop);
    const bodyH = Math.min(bodyAvailH, 580);
    const bodyW = Math.min(w * 0.86, bodyH * 0.72);
    const bodyX = cx - bodyW / 2;
    const bodyY = bodyTop + (bodyAvailH - bodyH) * 0.35;
    drawCuteBodySilhouette(ctx, bodyX, bodyY, bodyW, bodyH, this.time);
    const renderOrder = ["lung", "liver", "stomach", "kidney", "heart", "eye"];
    for (const id of renderOrder) {
      const org = ORGAN_MAP[id];
      const ox = bodyX + org.bodyX * bodyW;
      const oy = bodyY + org.bodyY * bodyH;
      const lit = this.progress.isOrganLit(id);
      const r = org.radius * (bodyW / 440);
      if (!lit) {
        const pulse = 1 + Math.sin(this.time * 3.4 + org.name.length) * 0.08;
        ctx.save();
        ctx.beginPath();
        ctx.arc(ox, oy, (r + 6) * pulse, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(242, 184, 87, 0.16)";
        ctx.fill();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = org.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      drawCuteOrgan(ctx, id, ox, oy, r * 1.05, { lit, time: this.time });
      this.addHit(`organ:${id}`, ox - Math.max(36, r), oy - Math.max(36, r), Math.max(72, r * 2), Math.max(72, r * 2));
    }
    const chipRowY = b.bottom - 188 - bottomPad;
    const chipGap = 8;
    const chipW = (w - 32 - chipGap * 5) / 6;
    ORGANS.forEach((org, idx) => {
      const x = b.left + 16 + idx * (chipW + chipGap);
      const lit = this.progress.isOrganLit(org.id);
      fillRoundedRect(
        ctx,
        x,
        chipRowY,
        chipW,
        74,
        16,
        lit ? "#FFF9EE" : PALETTE.card,
        lit ? org.color : PALETTE.cardBorder,
        lit ? 3 : 2
      );
      drawCuteOrgan(ctx, org.id, x + chipW / 2, chipRowY + 28, 19, { lit, time: this.time });
      ctx.fillStyle = lit ? PALETTE.ink : PALETTE.inkMute;
      ctx.font = `800 17px ${this.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const shortName = org.id === "stomach" ? "胃肠" : org.name;
      ctx.fillText(lit ? `${shortName}✓` : shortName, x + chipW / 2, chipRowY + 58);
      this.addHit(`organ:${org.id}`, x, chipRowY, chipW, 74);
    });
    const navY = b.bottom - 98 - bottomPad;
    const navPadX = platform.isDouyin ? 28 : 16;
    const navGap = 12;
    const showRank = !platform.isDouyin;
    const btnCount = showRank ? 3 : 2;
    const navW = (w - navPadX * 2 - navGap * (btnCount - 1)) / btnCount;
    const erDone = this.progress.getErCompletedCount();
    drawButton(ctx, b.left + navPadX, navY, navW, 80, `身体急诊室 ${erDone}/6`, {
      bg: PALETTE.lavender,
      fg: "#FFFFFF",
      border: PALETTE.ink,
      fontSize: showRank ? 21 : 24,
      fontFamily: this.font,
      radius: 20
    });
    this.addHit("open_er", b.left + navPadX, navY, navW, 80);
    const posterX = b.left + navPadX + navW + navGap;
    drawButton(ctx, posterX, navY, navW, 80, "生成体检单", {
      bg: PALETTE.coral,
      fg: "#FFFFFF",
      border: PALETTE.ink,
      fontSize: showRank ? 21 : 24,
      fontFamily: this.font,
      radius: 20
    });
    this.addHit("open_poster", posterX, navY, navW, 80);
    if (showRank) {
      const rankX = posterX + navW + navGap;
      drawButton(ctx, rankX, navY, navW, 80, platform.isXhs ? "小红书排行" : "我的记录", {
        bg: PALETTE.gold,
        fg: PALETTE.ink,
        border: PALETTE.ink,
        fontSize: 21,
        fontFamily: this.font,
        radius: 20
      });
      this.addHit("open_rank", rankX, navY, navW, 80);
    }
    ctx.fillStyle = PALETTE.inkMute;
    ctx.font = `600 14px ${this.font}`;
    ctx.textAlign = "center";
    ctx.fillText("健康说明书 · 仅供知识科普，不作个体医疗诊断建议", cx, b.bottom - 10);
  }
  renderOrganCard(ctx) {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;
    const spec = ORGAN_MAP[this.activeOrgan];
    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, "← 主舞台", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false
    });
    this.addHit("go_home", b.left + 14, b.top + 12, 112, 52);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 30px ${this.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`✨ ${spec.name} · 说明书已点亮`, cx + 36, b.top + 38);
    const cardX = b.left + 18;
    const cardW = w - 36;
    const cardY = b.top + 78;
    fillRoundedRect(ctx, cardX, cardY, cardW, 210, 26, "#FFFDF8", spec.color, 3.5);
    drawCuteOrgan(ctx, spec.id, cardX + 90, cardY + 105, 62, { lit: true, time: this.time, mood: "wink" });
    ctx.fillStyle = spec.color;
    ctx.font = `800 20px ${this.font}`;
    ctx.textAlign = "left";
    ctx.fillText(`${spec.system} · 得分 ${this.progress.getOrganScore(spec.id) || this.lastScore}`, cardX + 172, cardY + 42);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 32px ${this.font}`;
    ctx.fillText(spec.nickname, cardX + 172, cardY + 84);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 20px ${this.font}`;
    drawWrappedText(ctx, `“${spec.quote}”`, cardX + 172, cardY + 114, cardW - 190, 28, 3);
    const kpY = cardY + 228;
    fillRoundedRect(ctx, cardX, kpY, cardW, 332, 24, PALETTE.card, PALETTE.cardBorder, 2.5);
    ctx.fillStyle = "#C94E4E";
    ctx.font = `800 22px ${this.font}`;
    ctx.textAlign = "left";
    ctx.fillText("📖 核心解剖与运转真相", cardX + 22, kpY + 32);
    spec.keyPoints.forEach((pt, idx) => {
      const py = kpY + 66 + idx * 66;
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.arc(cardX + 32, py + 12, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `600 20px ${this.font}`;
      drawWrappedText(ctx, pt, cardX + 52, py, cardW - 74, 26, 2);
    });
    const careY = kpY + 266;
    fillRoundedRect(ctx, cardX + 16, careY, cardW - 32, 54, 14, "#EEF8F2");
    ctx.fillStyle = "#2D6A4F";
    ctx.font = `700 18px ${this.font}`;
    drawWrappedText(ctx, `💚 养护建议：${spec.careTip}`, cardX + 28, careY + 10, cardW - 56, 22, 2);
    const btnY = b.bottom - 104;
    const gap = 14;
    const bw = (cardW - gap) / 2;
    drawButton(
      ctx,
      cardX,
      btnY,
      bw,
      82,
      platform.supportsAiChat ? "💬 和它 AI 聊两句" : "💬 问它冷知识",
      {
        bg: PALETTE.sky,
        fg: "#FFFFFF",
        border: PALETTE.ink,
        fontSize: 23,
        fontFamily: this.font
      }
    );
    this.addHit("open_chat", cardX, btnY, bw, 82);
    drawButton(ctx, cardX + bw + gap, btnY, bw, 82, "🔄 再玩一次", {
      bg: spec.color,
      fg: "#FFFFFF",
      border: PALETTE.ink,
      fontSize: 23,
      fontFamily: this.font
    });
    this.addHit("replay_organ", cardX + bw + gap, btnY, bw, 82);
  }
  renderOrganChat(ctx) {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;
    const spec = ORGAN_MAP[this.activeOrgan];
    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, "← 返回", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false
    });
    this.addHit("back_organ_card", b.left + 14, b.top + 12, 112, 52);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 28px ${this.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      platform.supportsAiChat ? `✨ 和 Q 版${spec.name} AI 对话` : `💬 问问 Q 版${spec.name}`,
      cx + 30,
      b.top + 38
    );
    const chatX = b.left + 16;
    const chatW = w - 32;
    const chatY = b.top + 76;
    const presetReserve = platform.supportsAiChat ? 290 : 250;
    const chatH = Math.max(240, b.bottom - chatY - presetReserve);
    fillRoundedRect(ctx, chatX, chatY, chatW, chatH, 24, PALETTE.card, PALETTE.cardBorder, 2.5);
    let cursorY = chatY + 20;
    for (const msg of this.chatMessages) {
      const isUser = msg.from === "user";
      const maxBubbleW = chatW - 96;
      const linesEst = Math.max(1, Math.min(4, Math.ceil(msg.text.length * 21 / (maxBubbleW - 32))));
      const bh = linesEst * 28 + 24;
      if (cursorY + bh > chatY + chatH - 16) break;
      const bx = isUser ? chatX + chatW - maxBubbleW - 18 : chatX + 18;
      fillRoundedRect(
        ctx,
        bx,
        cursorY,
        maxBubbleW,
        bh,
        18,
        isUser ? "#E8F3FA" : "#FFF4E2",
        isUser ? "#A7CEE8" : "#E8CFA6",
        2
      );
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `600 20px ${this.font}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      drawWrappedText(ctx, msg.text, bx + 16, cursorY + 12, maxBubbleW - 32, 28, 4);
      cursorY += bh + 12;
    }
    if (this.chatLoading) {
      ctx.fillStyle = PALETTE.inkMute;
      ctx.font = `700 20px ${this.font}`;
      ctx.textAlign = "center";
      ctx.fillText(`${spec.name}正在认真思考回答中…`, cx, chatY + chatH - 28);
    }
    const qaStartY = chatY + chatH + 14;
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 19px ${this.font}`;
    ctx.textAlign = "left";
    ctx.fillText("点一个大家最好奇的问题：", chatX + 4, qaStartY);
    spec.presetQAs.forEach((qa, idx) => {
      const qy = qaStartY + 28 + idx * 66;
      drawButton(ctx, chatX, qy, chatW, 56, `Q：${qa.question}`, {
        bg: "#FFFDF8",
        fg: PALETTE.ink,
        border: spec.color,
        fontSize: 20,
        fontFamily: this.font,
        radius: 16,
        shadow: false
      });
      this.addHit(`qa:${idx}`, chatX, qy, chatW, 56);
    });
  }
  renderErHub(ctx) {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;
    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, "← 主舞台", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false
    });
    this.addHit("go_home", b.left + 14, b.top + 12, 112, 52);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 32px ${this.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🚑 身体急诊室", cx + 28, b.top + 38);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 20px ${this.font}`;
    ctx.fillText(
      `已排雷 ${this.progress.getErCompletedCount()}/6 · 急诊总分 ${this.progress.getTotalErScore()}`,
      cx,
      b.top + 82
    );
    const listX = b.left + 16;
    const listW = w - 32;
    const startY = b.top + 108;
    const availH = b.bottom - startY - 24;
    const rowH = Math.min(134, Math.floor((availH - 5 * 12) / 6));
    ER_CASES.forEach((c, idx) => {
      const y = startY + idx * (rowH + 12);
      const best = this.progress.getErScore(c.id);
      fillRoundedRect(
        ctx,
        listX,
        y,
        listW,
        rowH,
        22,
        best > 0 ? "#F4FBF7" : PALETTE.card,
        best > 0 ? PALETTE.mint : PALETTE.cardBorder,
        2.5
      );
      fillRoundedRect(ctx, listX + 16, y + 18, 96, 32, 12, c.color);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 16px ${this.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.tag, listX + 64, y + 34);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `800 25px ${this.font}`;
      ctx.textAlign = "left";
      ctx.fillText(c.title, listX + 124, y + 34);
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.font = `600 18px ${this.font}`;
      ctx.textBaseline = "top";
      drawWrappedText(ctx, c.symptom, listX + 18, y + 60, listW - 140, 24, 2);
      const badgeX = listX + listW - 114;
      fillRoundedRect(
        ctx,
        badgeX,
        y + rowH / 2 - 24,
        98,
        48,
        16,
        best > 0 ? "#6BB8A8" : c.color
      );
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 19px ${this.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(best > 0 ? `${best}分` : "接诊 →", badgeX + 49, y + rowH / 2);
      this.addHit(`er:${c.id}`, listX, y, listW, rowH);
    });
  }
  renderErResult(ctx) {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;
    const spec = ER_CASE_MAP[this.activeEr];
    const cardX = b.left + 18;
    const cardW = w - 36;
    const cardY = b.top + 48;
    fillRoundedRect(ctx, cardX, cardY, cardW, 560, 28, PALETTE.card, spec.color, 3.5);
    fillRoundedRect(ctx, cx - 96, cardY + 28, 192, 42, 20, "#EEF8F2", PALETTE.mint, 2);
    ctx.fillStyle = "#2D6A4F";
    ctx.font = `800 22px ${this.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`✅ 急诊处置 +${this.lastScore} 分`, cx, cardY + 49);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 32px ${this.font}`;
    ctx.fillText(spec.truthTitle, cx, cardY + 112);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 22px ${this.font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    drawWrappedText(ctx, spec.truthSummary, cardX + 28, cardY + 152, cardW - 56, 34, 6);
    fillRoundedRect(ctx, cardX + 24, cardY + 372, cardW - 48, 108, 18, "#FFF7E8", "#E9CFA3", 2);
    ctx.fillStyle = "#9E6126";
    ctx.font = `700 20px ${this.font}`;
    drawWrappedText(ctx, `🩺 实用提醒：${spec.careNote}`, cardX + 40, cardY + 388, cardW - 80, 28, 3);
    ctx.fillStyle = PALETTE.inkMute;
    ctx.font = `600 16px ${this.font}`;
    ctx.textAlign = "center";
    ctx.fillText(DISCLAIMER_TEXT, cx, cardY + 518);
    const btnY = b.bottom - 104;
    const gap = 14;
    const bw = (cardW - gap) / 2;
    drawButton(ctx, cardX, btnY, bw, 82, "← 急诊列表", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.ink,
      fontSize: 23,
      fontFamily: this.font
    });
    this.addHit("open_er", cardX, btnY, bw, 82);
    drawButton(ctx, cardX + bw + gap, btnY, bw, 82, "下一位患者 →", {
      bg: spec.color,
      fg: "#FFFFFF",
      border: PALETTE.ink,
      fontSize: 23,
      fontFamily: this.font
    });
    this.addHit("next_er", cardX + bw + gap, btnY, bw, 82);
  }
  renderPosterScreen(ctx) {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;
    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, "← 主舞台", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false
    });
    this.addHit("go_home", b.left + 14, b.top + 12, 112, 52);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 28px ${this.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("📋 我的身体了解度体检单", cx + 34, b.top + 38);
    const bottomReserve = platform.isDouyin ? 104 : 158;
    const availH = Math.max(360, b.bottom - (b.top + 78) - bottomReserve);
    const availW = w - 36;
    const scale = Math.min(availW / 900, availH / 1200);
    const pw = 900 * scale;
    const ph = 1200 * scale;
    const px = cx - pw / 2;
    const py = b.top + 78 + (availH - ph) / 2;
    ctx.save();
    fillRoundedRect(ctx, px - 4, py - 4, pw + 8, ph + 8, 22, "#FFFFFF", PALETTE.ink, 3);
    ctx.translate(px, py);
    ctx.scale(scale, scale);
    renderPosterToCanvas(ctx, 900, 1200, this.progress, this.font);
    ctx.restore();
    if (platform.isDouyin) {
      drawButton(ctx, b.left + 24, b.bottom - 94, w - 48, 76, "📸 截屏晒到抖音评论区吧！", {
        bg: PALETTE.coral,
        fg: "#FFFFFF",
        border: PALETTE.ink,
        fontSize: 24,
        fontFamily: this.font
      });
      this.addHit("douyin_screenshot_tip", b.left + 24, b.bottom - 94, w - 48, 76);
    }
  }
  renderLeaderboard(ctx) {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;
    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, "← 主舞台", {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false
    });
    this.addHit("go_home", b.left + 14, b.top + 12, 112, 52);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 30px ${this.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(platform.isXhs ? "🏆 小红书养护排行榜" : "🏆 我的身体探索记录", cx + 30, b.top + 38);
    const cardX = b.left + 18;
    const cardW = w - 36;
    fillRoundedRect(ctx, cardX, b.top + 82, cardW, 116, 22, "#FFF7E8", "#E5C697", 2.5);
    ctx.fillStyle = "#C94E4E";
    ctx.font = `900 28px ${this.font}`;
    ctx.fillText(getMasteryTitle(this.progress.getLitCount(), this.progress.getTotalErScore()), cx, b.top + 122);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 21px ${this.font}`;
    ctx.fillText(this.myRankText, cx, b.top + 166);
    const listY = b.top + 216;
    const listH = Math.max(300, b.bottom - listY - 116);
    fillRoundedRect(ctx, cardX, listY, cardW, listH, 24, PALETTE.card, PALETTE.cardBorder, 2.5);
    this.rankEntries.slice(0, 8).forEach((entry, idx) => {
      const ry = listY + 24 + idx * 58;
      fillRoundedRect(
        ctx,
        cardX + 16,
        ry,
        cardW - 32,
        48,
        14,
        entry.isMe ? "#EEF8F2" : "#FAF6EE",
        entry.isMe ? PALETTE.mint : void 0,
        2
      );
      ctx.fillStyle = entry.rank <= 3 ? "#C94E4E" : PALETTE.inkSoft;
      ctx.font = `900 22px ${this.font}`;
      ctx.textAlign = "left";
      ctx.fillText(`#${entry.rank}`, cardX + 34, ry + 24);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `700 21px ${this.font}`;
      ctx.fillText(entry.nickname, cardX + 94, ry + 24);
      ctx.fillStyle = "#2D6A4F";
      ctx.font = `800 22px ${this.font}`;
      ctx.textAlign = "right";
      ctx.fillText(`${entry.score} 分`, cardX + cardW - 32, ry + 24);
    });
    if (!this.rankIsLive && platform.isXhs) {
      ctx.fillStyle = PALETTE.inkMute;
      ctx.font = `600 18px ${this.font}`;
      ctx.textAlign = "center";
      ctx.fillText("在小红书 App 内打开并开启排行榜能力即可查看全站排名", cx, listY + listH - 28);
    }
    drawButton(ctx, cardX, b.bottom - 94, cardW, 76, "🚑 去急诊室冲更高分 →", {
      bg: PALETTE.lavender,
      fg: "#FFFFFF",
      border: PALETTE.ink,
      fontSize: 24,
      fontFamily: this.font
    });
    this.addHit("open_er", cardX, b.bottom - 94, cardW, 76);
  }
}
function createScene() {
  let app = null;
  let game = null;
  let activePointerId = null;
  function syncLayout() {
    if (!app || !app.box || !game) return;
    game.setFont(app.font);
    game.setLayout(app.box);
  }
  return {
    mount(hostApp) {
      app = hostApp;
      activePointerId = null;
      game = new BodyManualGame();
      syncLayout();
      void game.boot().then(() => {
        syncLayout();
        app?.invalidate();
      });
    },
    unmount() {
      activePointerId = null;
      game?.sound.setPaused(true);
      game = null;
      app = null;
    },
    cancelPress() {
      activePointerId = null;
    },
    onLayout() {
      activePointerId = null;
      syncLayout();
    },
    update(dt) {
      if (!game || !app) return false;
      game.setFont(app.font);
      game.update(dt);
      const total = game.progress.getTotalScore();
      if (total > app.store.best) {
        app.store.recordBest(total);
      }
      return true;
    },
    onPointer(type, p, e) {
      if (!game || !app || !app.box) return;
      if (type === "pointerdown") {
        activePointerId = e.pointerId;
        game.onPointer("down", p.x, p.y);
        app.invalidate();
        return;
      }
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      if (type === "pointermove") {
        game.onPointer("move", p.x, p.y);
        app.invalidate();
      } else {
        activePointerId = null;
        game.onPointer("up", p.x, p.y);
        app.invalidate();
      }
    },
    render(ctx) {
      if (!app || !game) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#FAF6EE";
      ctx.fillRect(0, 0, app.canvas.width, app.canvas.height);
      if (!app.box) return;
      app.applyDesignTransform(ctx);
      game.render(ctx, app.W, app.H);
    }
  };
}
export {
  createScene
};
