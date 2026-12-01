/* ==========================================================================
   EndlessLiu · 原创二次元看板娘引擎「星野·璃音 (Rion Hoshino)」
   --------------------------------------------------------------------------
   技术方案说明：
     - 默认 mode: 'svg-rig' —— 加载原创分层矢量骨骼 /img/mascot/rion-rig.svg，
       使用单一 rAF 物理循环驱动：
         · 真实眼球追踪（#rion-iris-l / #rion-iris-r 在眼眶裁切内平滑跟随光标）
         · 自然随机眨眼与偶发连眨（非机械定周期）
         · 有机呼吸起伏、头部微倾、后发与双侧发缕次级延迟摆动
         · 5 种面部表情切换（idle / happy / shy / surprised / wink）与待机小动作
     - 同时内置 mode: 'sprite' 接口：若后续准备了多表情透明 PNG/WebP 立绘，
       只需在下方 CONFIG 切换 mode 并填写路径，无需重写交互逻辑。
     - 全局单例挂载在 document.body，兼容 Butterfly PJAX 切页零重复实例化、零泄漏。
   ========================================================================== */

(function () {
  'use strict';

  /* =========================================================================
     可调配置区（调整大小、位置或更换角色只需改这里）
     ========================================================================= */
  var CONFIG = {
    name: '星野·璃音',
    enName: 'RION',
    // 渲染模式：'svg-rig'（原创分层矢量骨骼，默认） | 'sprite'（多表情透明 PNG/WebP 序列）
    mode: 'svg-rig',
    svgUrl: '/img/mascot/rion-rig.svg',
    // 若改用 sprite 模式，将透明背景图片放进 source/img/mascot/ 即可
    sprites: {
      idle: '/img/mascot/idle.webp',
      blink: '/img/mascot/blink.webp',
      happy: '/img/mascot/happy.webp',
      shy: '/img/mascot/shy.webp',
      surprised: '/img/mascot/surprised.webp'
    },
    // 尺寸与位置覆写（留空则走 source/css/mascot.css 里的响应式变量）
    width: '',
    right: '',
    bottom: '',
    // 定时问候：首次停留 38s 后轻声问候，之后 85~120s 才再触发，绝不刷屏打扰阅读
    idleFirstMs: 38000,
    idleMinMs: 85000,
    idleMaxMs: 120000
  };

  var STORE_HIDDEN = 'el-mascot-hidden';
  var CAPS = window.EL_CAPS || {};
  var reduceMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobileQuery = window.matchMedia && window.matchMedia('(max-width: 768px)');

  /* =========================================================================
     对话语料库（使用洗牌袋机制，降低重复率）
     ========================================================================= */
  var DIALOGUES = {
    talk: [
      '欢迎来到 EndlessLiu 的个人空间！今天也一起探索点新东西吧。',
      '代码写累了的话，抬头看看窗外，顺便喝一口温水哦。',
      '发现了一篇有趣的文章吗？按 Ctrl + K 可以随时全站瞬移~',
      '408 知识点虽然密，但每天啃懂一小块，连起来就是完整的版图。',
      '夜跑吹过的风和调试通过的那一刻，都是生活里的隐藏彩蛋。',
      '右上角的 Dream Palette 可以给整片星夜换色相，试试看？',
      '慢一点也没关系，重要的是你在按自己的节奏一直向前走。',
      '如果屏幕太亮，点一下导航栏的星月按钮，可以柔和地切换昼夜哦。',
      '底部的 Endless Radio 藏着几首很适合写代码时循环的歌~',
      '每一篇记录下来的笔记，都会在未来的某天悄悄帮到你。'
    ],
    hover: [
      '诶、靠得有点近啦…有什么需要帮忙的吗？',
      '嗯哼？是被我的星芒发饰吸引过来了吗~',
      '盯——你刚刚是不是又在偷偷摸鱼呀？',
      '随时待命中！点我一下可以换心情哦。'
    ],
    click: [
      '嘿嘿，被戳到啦！今天的学习计划推进得怎么样？',
      '呀！突然点我我会害羞的啦…不过陪你聊聊天倒是可以。',
      '星轨校准完毕 ✨ 祝你今天的 Bug 一次 AC！',
      '跑完步记得认真拉伸，身体也是写好代码的基础哦。',
      '要不要去「照片墙」或者「关于」里的灵感书架逛逛？',
      '悄悄告诉你，EndlessLiu 很认真地在打磨这个数字小世界呢。'
    ],
    idle: [
      '专注阅读的样子很棒，不过每隔 40 分钟记得眨眨眼休息一下哦。',
      '还在思考刚才那段内容吗？需要的话我可以安静陪着你。',
      '屏幕前的你辛苦啦，累了就点开下面的音乐稍微放松一会儿吧。',
      '时间悄悄过去一阵子啦，别忘了活动一下肩膀和手腕~'
    ],
    pages: {
      home: [
        '欢迎回到 EndlessLiu 的星雾观测站！',
        '今天想看技术笔记、跑步记录，还是随笔碎片呢？'
      ],
      post: [
        '进入专注阅读模式啦，我会安静待在角落不打扰你。',
        '这篇笔记里藏着不少干货，慢慢读完吧~'
      ],
      archives: [
        '这里是时间轴归档，记录着一路走来的每一个坐标。',
        '顺着时间往回翻，能看见自己一点一点成长的痕迹呢。'
      ],
      categories: [
        '按领域整理好的知识抽屉，想先打开哪一格？'
      ],
      tags: [
        '好多闪闪发光的关键词标签，点一个就能串联起相关文章。'
      ],
      photos: [
        '欢迎来到照片墙画廊！旅行、马拉松和二次元碎片都在这里~'
      ],
      friends: [
        '海内存知己，天涯若比邻，去串串门认识更多有趣的灵魂吧。'
      ],
      guestbook: [
        '来到留言板啦，不妨留下一句足迹或问候吧！'
      ],
      about: [
        '这里是关于 EndlessLiu 的个人档案，还有私藏的番剧灵感书架哦。'
      ]
    }
  };

  var bags = {};
  function pickFromBag(key, list) {
    if (!list || !list.length) return '';
    if (!bags[key] || !bags[key].length) {
      bags[key] = list.slice();
      for (var i = bags[key].length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = bags[key][i];
        bags[key][i] = bags[key][j];
        bags[key][j] = tmp;
      }
    }
    return bags[key].pop();
  }

  function timeGreeting() {
    var h = new Date().getHours();
    if (h >= 5 && h < 9) return '早安！清晨的空气最清澈，今天也要元气满满地出发呀。';
    if (h >= 9 && h < 12) return '上午好~ 欢迎来到 EndlessLiu 的个人空间，适合啃一点硬核技术！';
    if (h >= 12 && h < 14) return '中午好！吃过午饭了吗？小憩一会儿下午效率会更高哦。';
    if (h >= 14 && h < 18) return '下午好呀！阳光正好，来读一篇技术笔记或生活随笔吧。';
    if (h >= 18 && h < 20) return '傍晚好~ 暮色降临了，很适合出门夜跑或者整理今天的收获。';
    if (h >= 20 && h < 24) return '晚上好，今天也辛苦啦！星夜模式下的观测站正为你亮着灯。';
    return '夜深了呢…还在写代码或复习吗？记得早点休息，熬夜很伤精力哦。';
  }

  function detectPageType() {
    var p = (location.pathname || '/').replace(/\/+$/, '') || '/';
    if (p === '/' || p.indexOf('/page/') === 0) return 'home';
    if (p.indexOf('/archives') === 0) return 'archives';
    if (p.indexOf('/categories') === 0) return 'categories';
    if (p.indexOf('/tags') === 0) return 'tags';
    if (p.indexOf('/photos') === 0) return 'photos';
    if (p.indexOf('/friends') === 0) return 'friends';
    if (p.indexOf('/guestbook') === 0) return 'guestbook';
    if (p.indexOf('/about') === 0) return 'about';
    if (document.getElementById('post')) return 'post';
    return 'home';
  }

  /* =========================================================================
     持久化偏好
     ========================================================================= */
  function readHiddenPref() {
    try {
      var v = localStorage.getItem(STORE_HIDDEN);
      if (v === '1') return true;
      if (v === '0') return false;
    } catch (e) { /* 忽略 */ }
    // 移动端首次访问默认收纳为星光球，桌面端默认展示
    return !!(isMobileQuery && isMobileQuery.matches);
  }

  function writeHiddenPref(hidden) {
    try {
      localStorage.setItem(STORE_HIDDEN, hidden ? '1' : '0');
    } catch (e) { /* 忽略 */ }
  }

  /* =========================================================================
     核心状态与节点引用
     ========================================================================= */
  var mounted = false;
  var hidden = false;
  var rootEl = null;
  var stageEl = null;
  var rigEl = null;
  var bubbleEl = null;
  var bubbleTextEl = null;
  var orbEl = null;
  var svgEl = null;
  var parts = {};
  var spriteEls = {};

  var expr = 'idle';
  var exprTimer = null;
  var bubbleTimer = null;
  var blinkTimer = null;
  var idleTimer = null;
  var microActTimer = null;
  var lastHoverAt = 0;
  var lastInteractAt = Date.now();
  var clickCount = 0;
  var rafId = null;
  var isBlinking = false;

  // 物理插值状态（鼠标眼球追踪、头部微倾、次级发丝摆动）
  var pointerX = window.innerWidth * 0.5;
  var pointerY = window.innerHeight * 0.5;
  var hasPointer = false;
  var eyeCurX = 0, eyeCurY = 0;
  var headCurRot = 0, headCurX = 0, headCurY = 0;
  var hairLag = 0;
  var nodPulse = 0;
  var startTime = performance.now();

  /* =========================================================================
     气泡与表情控制
     ========================================================================= */
  function say(text, duration) {
    if (!bubbleEl || !bubbleTextEl || !text || hidden) return;
    bubbleTextEl.textContent = text;
    bubbleEl.classList.add('is-visible');
    if (bubbleTimer) clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () {
      bubbleEl.classList.remove('is-visible');
    }, duration || 4600);
  }

  function spawnFx(symbol) {
    if (!stageEl || reduceMotion) return;
    var el = document.createElement('span');
    el.className = 'el-mascot__fx';
    el.setAttribute('aria-hidden', 'true');
    el.textContent = symbol || '✦';
    stageEl.appendChild(el);
    el.addEventListener('animationend', function () { el.remove(); }, { once: true });
  }

  function applyVisualState() {
    if (CONFIG.mode === 'sprite') {
      var key = isBlinking && expr === 'idle' ? 'blink' : (spriteEls[expr] ? expr : 'idle');
      Object.keys(spriteEls).forEach(function (k) {
        spriteEls[k].classList.toggle('is-active', k === key);
      });
      return;
    }

    if (!svgEl) return;

    var showHappyEyes = expr === 'happy';
    var showBlinkEyes = !showHappyEyes && isBlinking;
    var showWinkRight = !showHappyEyes && !showBlinkEyes && expr === 'wink';

    if (parts.eyesOpen) parts.eyesOpen.style.opacity = showHappyEyes || showBlinkEyes ? '0' : '1';
    if (parts.eyesBlink) parts.eyesBlink.style.opacity = showBlinkEyes ? '1' : '0';
    if (parts.eyesHappy) parts.eyesHappy.style.opacity = showHappyEyes ? '1' : '0';
    if (parts.eyeWinkR) parts.eyeWinkR.style.opacity = showWinkRight ? '1' : '0';

    // 腮红强度
    if (parts.blush) {
      parts.blush.style.opacity = expr === 'shy' ? '0.92' : expr === 'happy' || expr === 'wink' ? '0.68' : '0.34';
    }
    if (parts.blushLines) {
      parts.blushLines.style.opacity = expr === 'shy' ? '0.72' : '0';
    }

    // 嘴型切换
    var mouthKey =
      expr === 'happy' || expr === 'wink' ? 'happy'
        : expr === 'shy' ? 'shy'
          : expr === 'surprised' ? 'surprised'
            : 'idle';
    if (parts.mouths) {
      for (var i = 0; i < parts.mouths.length; i++) {
        var m = parts.mouths[i];
        m.style.opacity = m.getAttribute('data-m') === mouthKey ? '1' : '0';
      }
    }

    // 眉毛微调
    if (parts.browL && parts.browR) {
      if (expr === 'surprised') {
        parts.browL.style.transform = 'translateY(-3.5px)';
        parts.browR.style.transform = 'translateY(-3.5px)';
      } else if (expr === 'shy') {
        parts.browL.style.transform = 'translateY(-1px) rotate(-5deg)';
        parts.browR.style.transform = 'translateY(-1px) rotate(5deg)';
      } else if (expr === 'happy' || expr === 'wink') {
        parts.browL.style.transform = 'translateY(-2px)';
        parts.browR.style.transform = 'translateY(-2px)';
      } else {
        parts.browL.style.transform = '';
        parts.browR.style.transform = '';
      }
    }
  }

  function setExpression(name, holdMs) {
    expr = name || 'idle';
    applyVisualState();
    if (exprTimer) clearTimeout(exprTimer);
    if (expr !== 'idle' && holdMs) {
      exprTimer = setTimeout(function () {
        expr = 'idle';
        applyVisualState();
      }, holdMs);
    }
  }

  function triggerBounce() {
    if (!rigEl || reduceMotion) return;
    rigEl.classList.remove('is-bounce');
    void rigEl.offsetWidth;
    rigEl.classList.add('is-bounce');
  }

  /* =========================================================================
     自然眨眼与待机小动作调度
     ========================================================================= */
  function scheduleBlink() {
    if (blinkTimer) clearTimeout(blinkTimer);
    if (reduceMotion) return;

    var wait = 2800 + Math.random() * 3400;
    blinkTimer = setTimeout(function () {
      if (!hidden && !document.hidden && expr !== 'happy') {
        isBlinking = true;
        applyVisualState();
        var closeMs = 120 + Math.random() * 45;
        setTimeout(function () {
          isBlinking = false;
          applyVisualState();
          // 22% 概率自然连眨第二次
          if (Math.random() < 0.22 && !hidden && !document.hidden) {
            setTimeout(function () {
              isBlinking = true;
              applyVisualState();
              setTimeout(function () {
                isBlinking = false;
                applyVisualState();
                scheduleBlink();
              }, 115);
            }, 110);
          } else {
            scheduleBlink();
          }
        }, closeMs);
      } else {
        scheduleBlink();
      }
    }, wait);
  }

  function scheduleMicroAction() {
    if (microActTimer) clearTimeout(microActTimer);
    if (reduceMotion) return;

    var wait = 15000 + Math.random() * 8000;
    microActTimer = setTimeout(function () {
      if (!hidden && !document.hidden && expr === 'idle') {
        var r = Math.random();
        if (r < 0.45) {
          nodPulse = 1;
        } else if (r < 0.78) {
          setExpression('wink', 1300);
        } else {
          setExpression('happy', 1800);
        }
      }
      scheduleMicroAction();
    }, wait);
  }

  function scheduleIdleGreeting(delayMs) {
    if (idleTimer) clearTimeout(idleTimer);
    var wait =
      typeof delayMs === 'number'
        ? delayMs
        : CONFIG.idleMinMs + Math.random() * (CONFIG.idleMaxMs - CONFIG.idleMinMs);
    idleTimer = setTimeout(function () {
      if (!hidden && !document.hidden && Date.now() - lastInteractAt > 28000) {
        setExpression('happy', 2600);
        say(pickFromBag('idle', DIALOGUES.idle), 4800);
        lastInteractAt = Date.now();
      }
      scheduleIdleGreeting();
    }, wait);
  }

  /* =========================================================================
     2.5D 主动画循环（呼吸 + 真实眼球追踪 + 头部微倾 + 发丝次级摆动）
     ========================================================================= */
  function tick(now) {
    rafId = null;
    if (hidden || document.hidden || reduceMotion) return;

    var t = (now - startTime) * 0.001;

    // 1. 有机呼吸起伏（主频 + 轻次谐波，避免机械感）
    var breath = Math.sin(t * 1.75) * 0.7 + Math.sin(t * 0.87 + 1.1) * 0.3;
    var bodyScaleY = 1 + breath * 0.011;
    var bodyShiftY = -breath * 1.4;

    // 2. 计算光标相对眼部的归一化视线向量
    var targetEyeX = 0;
    var targetEyeY = 0;
    var targetHeadRot = Math.sin(t * 0.62) * 1.35;
    var targetHeadX = 0;
    var targetHeadY = Math.sin(t * 1.75 - 0.5) * 1.2;

    if (hasPointer && stageEl) {
      var rect = stageEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        var eyeCenterX = rect.left + rect.width * 0.5;
        var eyeCenterY = rect.top + rect.height * 0.34;
        var dx = pointerX - eyeCenterX;
        var dy = pointerY - eyeCenterY;
        var nx = Math.max(-1, Math.min(1, dx / 420));
        var ny = Math.max(-1, Math.min(1, dy / 340));
        targetEyeX = nx * 4.2;
        targetEyeY = ny * 3.0;
        targetHeadRot += nx * 3.6;
        targetHeadX = nx * 2.6;
        targetHeadY += ny * 2.0;
      }
    }

    // 待机轻点头脉冲衰减
    if (nodPulse > 0.005) {
      targetHeadY += Math.sin(nodPulse * Math.PI) * 4.5;
      targetHeadRot += Math.sin(nodPulse * Math.PI) * 1.8;
      nodPulse *= 0.93;
    } else {
      nodPulse = 0;
    }

    // 弹性平滑插值
    eyeCurX += (targetEyeX - eyeCurX) * 0.16;
    eyeCurY += (targetEyeY - eyeCurY) * 0.16;
    headCurRot += (targetHeadRot - headCurRot) * 0.09;
    headCurX += (targetHeadX - headCurX) * 0.09;
    headCurY += (targetHeadY - headCurY) * 0.09;
    hairLag += (headCurRot - hairLag) * 0.055;

    if (CONFIG.mode === 'svg-rig' && svgEl) {
      if (parts.body) {
        parts.body.style.transform =
          'translate3d(0,' + bodyShiftY.toFixed(2) + 'px,0) scaleY(' + bodyScaleY.toFixed(4) + ')';
      }
      if (parts.head) {
        parts.head.style.transform =
          'translate3d(' + headCurX.toFixed(2) + 'px,' + headCurY.toFixed(2) + 'px,0) rotate(' + headCurRot.toFixed(2) + 'deg)';
      }
      if (parts.irisL && parts.irisR) {
        var eyeTf = 'translate3d(' + eyeCurX.toFixed(2) + 'px,' + eyeCurY.toFixed(2) + 'px,0)';
        parts.irisL.style.transform = eyeTf;
        parts.irisR.style.transform = eyeTf;
      }
      var swayA = Math.sin(t * 1.18) * 1.8 - hairLag * 0.55;
      var swayB = Math.sin(t * 1.32 + 0.8) * 2.2 - hairLag * 0.72;
      if (parts.hairBack) {
        parts.hairBack.style.transform = 'rotate(' + (swayA * 0.65).toFixed(2) + 'deg)';
      }
      if (parts.sideL) {
        parts.sideL.style.transform = 'rotate(' + swayB.toFixed(2) + 'deg)';
      }
      if (parts.sideR) {
        parts.sideR.style.transform = 'rotate(' + (-swayB * 0.9).toFixed(2) + 'deg)';
      }
      if (parts.ahoge) {
        parts.ahoge.style.transform = 'rotate(' + (Math.sin(t * 2.1) * 4 - hairLag * 1.1).toFixed(2) + 'deg)';
      }
      if (parts.armL) {
        parts.armL.style.transform = 'rotate(' + (Math.sin(t * 1.15) * 1.1).toFixed(2) + 'deg)';
      }
      if (parts.armR) {
        parts.armR.style.transform = 'rotate(' + (-Math.sin(t * 1.15 + 0.6) * 0.9).toFixed(2) + 'deg)';
      }
    } else if (rigEl) {
      // Sprite 模式下的 2.5D 呼吸与视线微倾
      rigEl.style.transform =
        'translate3d(' + (headCurX * 0.5).toFixed(2) + 'px,' + bodyShiftY.toFixed(2) + 'px,0) ' +
        'scaleY(' + bodyScaleY.toFixed(4) + ') rotate(' + (headCurRot * 0.45).toFixed(2) + 'deg)';
    }

    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (rafId || hidden || document.hidden || reduceMotion) return;
    rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  /* =========================================================================
     显示 / 隐藏与召唤球切换
     ========================================================================= */
  function setHidden(nextHidden, silent) {
    hidden = !!nextHidden;
    writeHiddenPref(hidden);
    if (rootEl) rootEl.classList.toggle('is-hidden', hidden);
    if (orbEl) orbEl.classList.toggle('is-visible', hidden);

    if (hidden) {
      stopLoop();
      if (bubbleEl) bubbleEl.classList.remove('is-visible');
    } else {
      startLoop();
      if (!silent) {
        setExpression('happy', 2600);
        triggerBounce();
        spawnFx('✦');
        say('我回来啦！接下来想一起看点什么呢？', 4000);
        lastInteractAt = Date.now();
      }
    }
  }

  /* =========================================================================
     加载角色资源（SVG 骨骼 或 Sprite 图像）
     ========================================================================= */
  function bindSvgParts() {
    if (!svgEl) return;
    parts = {
      body: svgEl.querySelector('#rion-body'),
      head: svgEl.querySelector('#rion-head'),
      hairBack: svgEl.querySelector('#rion-hair-back'),
      sideL: svgEl.querySelector('#rion-sidelock-l'),
      sideR: svgEl.querySelector('#rion-sidelock-r'),
      ahoge: svgEl.querySelector('#rion-ahoge'),
      armL: svgEl.querySelector('#rion-arm-l'),
      armR: svgEl.querySelector('#rion-arm-r'),
      irisL: svgEl.querySelector('#rion-iris-l'),
      irisR: svgEl.querySelector('#rion-iris-r'),
      eyesOpen: svgEl.querySelector('#rion-eyes-open'),
      eyesBlink: svgEl.querySelector('#rion-eyes-blink'),
      eyesHappy: svgEl.querySelector('#rion-eyes-happy'),
      eyeWinkR: svgEl.querySelector('#rion-eye-wink-r'),
      blush: svgEl.querySelector('#rion-blush'),
      blushLines: svgEl.querySelector('.rion-blush-lines'),
      browL: svgEl.querySelector('#rion-brow-l'),
      browR: svgEl.querySelector('#rion-brow-r'),
      mouths: svgEl.querySelectorAll('.rion-mouth-state')
    };
    applyVisualState();
  }

  function loadVisual() {
    if (CONFIG.mode === 'sprite') {
      Object.keys(CONFIG.sprites).forEach(function (k) {
        var img = document.createElement('img');
        img.className = 'el-mascot__sprite' + (k === 'idle' ? ' is-active' : '');
        img.src = CONFIG.sprites[k];
        img.alt = CONFIG.name;
        img.decoding = 'async';
        rigEl.appendChild(img);
        spriteEls[k] = img;
      });
      onVisualReady();
      return;
    }

    fetch(CONFIG.svgUrl)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then(function (markup) {
        rigEl.innerHTML = markup;
        svgEl = rigEl.querySelector('svg');
        bindSvgParts();
        onVisualReady();
      })
      .catch(function () {
        /* 加载失败时静默退场，不影响主站任何功能 */
        if (rootEl) rootEl.remove();
        if (orbEl) orbEl.remove();
      });
  }

  function onVisualReady() {
    rootEl.classList.add('is-ready');
    if (hidden) {
      rootEl.classList.add('is-hidden');
      orbEl.classList.add('is-visible');
    } else {
      startLoop();
      // 首次入场温柔问候（带时间感知）
      window.setTimeout(function () {
        if (!hidden) {
          setExpression('happy', 2800);
          say(timeGreeting(), 5200);
        }
      }, 650);
    }
    scheduleBlink();
    scheduleMicroAction();
    scheduleIdleGreeting(CONFIG.idleFirstMs);
  }

  /* =========================================================================
     DOM 挂载与事件绑定（全局只执行一次）
     ========================================================================= */
  function mount() {
    if (mounted || document.getElementById('el-mascot')) return;
    mounted = true;
    hidden = readHiddenPref();

    rootEl = document.createElement('aside');
    rootEl.id = 'el-mascot';
    rootEl.className = 'el-mascot';
    rootEl.setAttribute('aria-label', CONFIG.name + ' 看板娘');
    if (CONFIG.width) rootEl.style.setProperty('--el-mascot-w', CONFIG.width);
    if (CONFIG.right) rootEl.style.setProperty('--el-mascot-right', CONFIG.right);
    if (CONFIG.bottom) rootEl.style.setProperty('--el-mascot-bottom', CONFIG.bottom);

    rootEl.innerHTML =
      '<div class="el-mascot__bubble" role="status" aria-live="polite">' +
        '<div class="el-mascot__name">' + CONFIG.name + ' · ' + CONFIG.enName + '</div>' +
        '<div class="el-mascot__text"></div>' +
      '</div>' +
      '<div class="el-mascot__tools" aria-label="看板娘控制">' +
        '<button type="button" class="el-mascot__tool" data-mascot-act="talk" title="打个招呼" aria-label="和看板娘对话">' +
          '<i class="fas fa-comment-dots" aria-hidden="true"></i>' +
        '</button>' +
        '<button type="button" class="el-mascot__tool" data-mascot-act="expr" title="切换表情" aria-label="切换看板娘表情">' +
          '<i class="fas fa-sparkles fa-wand-magic-sparkles" aria-hidden="true"></i>' +
        '</button>' +
        '<button type="button" class="el-mascot__tool" data-mascot-act="hide" title="暂时收起" aria-label="隐藏看板娘">' +
          '<i class="fas fa-eye-slash" aria-hidden="true"></i>' +
        '</button>' +
      '</div>' +
      '<div class="el-mascot__stage" role="button" tabindex="0" aria-label="点击与星野·璃音互动">' +
        '<div class="el-mascot__rig"></div>' +
      '</div>';

    orbEl = document.createElement('button');
    orbEl.id = 'el-mascot-orb';
    orbEl.type = 'button';
    orbEl.className = 'el-mascot-orb';
    orbEl.setAttribute('aria-label', '召唤 ' + CONFIG.name);
    orbEl.innerHTML =
      '<svg class="el-mascot-orb__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
        '<path d="M12 2.5L14.4 9.6L21.5 12L14.4 14.4L12 21.5L9.6 14.4L2.5 12L9.6 9.6L12 2.5Z" fill="currentColor" opacity="0.9"/>' +
        '<circle cx="18.5" cy="5.5" r="1.4" fill="currentColor" opacity="0.7"/>' +
      '</svg>' +
      '<span class="el-mascot-orb__tip">召唤 ' + CONFIG.name + '</span>';

    document.body.appendChild(rootEl);
    document.body.appendChild(orbEl);

    stageEl = rootEl.querySelector('.el-mascot__stage');
    rigEl = rootEl.querySelector('.el-mascot__rig');
    bubbleEl = rootEl.querySelector('.el-mascot__bubble');
    bubbleTextEl = rootEl.querySelector('.el-mascot__text');

    // 复用站点全局指针总线（绝不重复注册 pointermove）
    var onPointer = function (e) {
      pointerX = e.clientX;
      pointerY = e.clientY;
      hasPointer = true;
    };
    if (window.EL_POINTER && window.EL_POINTER.on) {
      window.EL_POINTER.on(onPointer);
    } else {
      document.addEventListener('pointermove', onPointer, { passive: true });
    }

    // 悬停互动（10s 冷却防刷屏）
    stageEl.addEventListener('mouseenter', function () {
      if (hidden) return;
      var reaction = Math.random() < 0.55 ? 'shy' : 'happy';
      setExpression(reaction, 2200);
      var now = Date.now();
      if (now - lastHoverAt > 10000) {
        lastHoverAt = now;
        lastInteractAt = now;
        say(pickFromBag('hover', DIALOGUES.hover), 3800);
      }
    });

    // 点击人物互动
    var handleStageInteract = function () {
      if (hidden) return;
      lastInteractAt = Date.now();
      var seq = ['happy', 'shy', 'wink', 'surprised'];
      var nextExpr = seq[clickCount % seq.length];
      var fxList = ['✦', '♪', '✧', '♡'];
      var fx = fxList[clickCount % fxList.length];
      clickCount++;
      setExpression(nextExpr, 2600);
      triggerBounce();
      spawnFx(fx);
      say(pickFromBag('click', DIALOGUES.click), 4400);
    };

    stageEl.addEventListener('click', handleStageInteract);
    stageEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleStageInteract();
      }
    });

    // 工具栏按钮事件委托
    rootEl.querySelector('.el-mascot__tools').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-mascot-act]') : null;
      if (!btn) return;
      e.stopPropagation();
      var act = btn.getAttribute('data-mascot-act');
      lastInteractAt = Date.now();

      if (act === 'talk') {
        setExpression('happy', 2400);
        nodPulse = 0.9;
        say(pickFromBag('talk', DIALOGUES.talk), 4800);
      } else if (act === 'expr') {
        var cycle = ['happy', 'shy', 'wink', 'surprised'];
        var picked = cycle[clickCount % cycle.length];
        clickCount++;
        setExpression(picked, 2800);
        triggerBounce();
        spawnFx('✧');
      } else if (act === 'hide') {
        say('那我先回星光球里休息一下，想我了随时点右下角召唤我哦~', 2200);
        setTimeout(function () {
          setHidden(true, true);
        }, 700);
      }
    });

    // 召唤球点击恢复
    orbEl.addEventListener('click', function () {
      setHidden(false, false);
    });

    // 标签页切换省电控制
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop();
      else if (!hidden) startLoop();
    });

    // PJAX 切页欢迎语（不重建实例）
    document.addEventListener('pjax:complete', function () {
      if (hidden) return;
      var type = detectPageType();
      var pool = DIALOGUES.pages[type] || DIALOGUES.pages.home;
      var msg = pickFromBag('page_' + type, pool);
      if (type === 'post') {
        var h1 = document.querySelector('#post-info .post-title');
        var t = h1 ? h1.textContent.trim() : '';
        if (t && t.length <= 28) {
          msg = '正在阅读《' + t + '》，慢慢探索吧~';
        }
      }
      setExpression('happy', 2200);
      nodPulse = 0.85;
      say(msg, 4200);
      lastInteractAt = Date.now();
    });

    loadVisual();
  }

  /* 延迟至空闲或首绘后启动，绝不阻塞主页面首屏渲染 */
  function scheduleBoot() {
    if (CAPS.saveData) return;
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(mount, { timeout: 1200 });
    } else {
      window.setTimeout(mount, 420);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleBoot, { once: true });
  } else {
    scheduleBoot();
  }

  window.EL_MASCOT = {
    say: say,
    setExpression: setExpression,
    show: function () { setHidden(false, false); },
    hide: function () { setHidden(true, true); }
  };
})();
