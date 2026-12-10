/* ==========================================================================
   EndlessLiu · 友链页交互逻辑 + 蓝调海湾 1200×630 横版登船证 Canvas 生成器
   --------------------------------------------------------------------------
   - 10 泊位创始船长抢占联动（点击空泊位自动带入表单意向泊位号与船型）
   - YAML / JSON / Markdown 一键复制 + 抖音带泊位暗号申请模板 + 明文邮箱兜底
   - 纯前端 HTML5 Canvas 2D 绘制 1200×630 高清暗金横版登船证 PNG
     （自动处理外部头像 CORS 跨域限制，跨域受限时优雅降级为暗金首字母纹章，绝不报错）
   ========================================================================== */

(function () {
  'use strict';

  var BOAT_INFO = {
    ferry: { icon: '🚢', label: '双层暖光游轮 · FERRY', cn: '双层暖光游轮' },
    sailboat: { icon: '⛵', label: '蓝调轻风帆船 · SAILBOAT', cn: '蓝调轻风帆船' },
    waterbus: { icon: '🚤', label: '海湾港口快艇 · WATERBUS', cn: '海湾港口快艇' }
  };

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      resolve();
    });
  }

  function flashButton(btn, doneText) {
    if (!btn) return;
    var old = btn.dataset.origText || btn.textContent;
    btn.dataset.origText = old;
    btn.textContent = doneText || '✓ 已复制';
    btn.classList.add('is-done');
    clearTimeout(btn._t);
    btn._t = setTimeout(function () {
      btn.textContent = old;
      btn.classList.remove('is-done');
    }, 1500);
  }

  function todayStr() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  /* ========================================================================
     纯前端 1200×630 横版登船证 Canvas 2D 绘制引擎
     ======================================================================== */
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawTicketClip(ctx, x, y, w, h, r, notchX, notchR) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(notchX - notchR, y);
    ctx.arc(notchX, y, notchR, Math.PI, 0, true);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(notchX + notchR, y + h);
    ctx.arc(notchX, y + h, notchR, 0, Math.PI, true);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var chars = Array.from(String(text || ''));
    var lines = [];
    var cur = '';
    for (var i = 0; i < chars.length; i++) {
      var test = cur + chars[i];
      if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
        lines.push(cur);
        cur = chars[i];
        if (lines.length === maxLines - 1) {
          var rest = cur + chars.slice(i + 1).join('');
          while (rest.length > 1 && ctx.measureText(rest + '…').width > maxWidth) {
            rest = rest.slice(0, -1);
          }
          lines.push(ctx.measureText(rest).width > maxWidth ? rest + '…' : rest);
          return lines;
        }
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function fitText(ctx, text, maxWidth) {
    var str = String(text || '');
    if (ctx.measureText(str).width <= maxWidth) return str;
    while (str.length > 1 && ctx.measureText(str + '…').width > maxWidth) {
      str = str.slice(0, -1);
    }
    return str + '…';
  }

  function loadCorsImage(url, timeoutMs) {
    return new Promise(function (resolve) {
      if (!url || !/^https?:\/\/|^\//i.test(url)) {
        resolve(null);
        return;
      }
      var done = false;
      var img = new Image();
      img.crossOrigin = 'anonymous';
      var timer = window.setTimeout(function () {
        if (!done) { done = true; resolve(null); }
      }, timeoutMs || 2600);
      img.onload = function () {
        if (!done) {
          done = true;
          window.clearTimeout(timer);
          resolve(img);
        }
      };
      img.onerror = function () {
        if (!done) {
          done = true;
          window.clearTimeout(timer);
          resolve(null);
        }
      };
      img.src = url;
    });
  }

  function renderBoardingPassCanvas(canvas, info) {
    var W = 1200;
    var H = 630;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve();

    var seatNo = info.seatNo || 'NO.01';
    var boatObj = BOAT_INFO[info.boat] || BOAT_INFO.ferry;
    var name = info.name || '你的独立博客';
    var url = info.url || 'https://your-blog.example.com';
    var desc = info.desc || '在互联网的一角认真记录技术、生活与热爱的独立空间。';
    var lane = info.lane || '主航道 · 东侧深水泊位';
    var joined = info.joined || todayStr();
    var tags = Array.isArray(info.tags) ? info.tags.filter(Boolean).slice(0, 4) : [];
    var isPreview = !!info.isPreview;
    var isFounding = info.isFounding !== false;

    return loadCorsImage(info.avatar || '', 2400).then(function (avatarImg) {
      ctx.clearRect(0, 0, W, H);

      // 外底色（透明导出也可保留深蓝圆角票根）
      var pad = 16;
      var tw = W - pad * 2;
      var th = H - pad * 2;
      var stubX = 868;
      var notchR = 20;

      ctx.save();
      drawTicketClip(ctx, pad, pad, tw, th, 26, stubX, notchR);
      ctx.clip();

      // 1. 深夜画廊 × 蓝调海湾渐变背景
      var bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, '#070d1f');
      bgGrad.addColorStop(0.52, '#0d1a38');
      bgGrad.addColorStop(1, '#060c1c');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // 暖铜金与星海蓝氛围溢光
      var glowGold = ctx.createRadialGradient(180, 90, 10, 180, 90, 460);
      glowGold.addColorStop(0, 'rgba(253, 230, 138, 0.22)');
      glowGold.addColorStop(0.5, 'rgba(217, 164, 65, 0.06)');
      glowGold.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGold;
      ctx.fillRect(0, 0, W, H);

      var glowBlue = ctx.createRadialGradient(990, 520, 10, 990, 520, 420);
      glowBlue.addColorStop(0, 'rgba(96, 165, 250, 0.24)');
      glowBlue.addColorStop(0.55, 'rgba(56, 189, 248, 0.06)');
      glowBlue.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowBlue;
      ctx.fillRect(0, 0, W, H);

      // 右侧副券微暗分区
      ctx.fillStyle = 'rgba(4, 8, 22, 0.42)';
      ctx.fillRect(stubX, 0, W - stubX, H);

      // 细密航海星图装饰弧线与星点
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.08)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(1035, 315, 210, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(1035, 315, 145, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(120, 580, 290, -Math.PI * 0.55, 0.1);
      ctx.stroke();

      var seed = 42;
      for (var s = 0; s < 54; s++) {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        var sx = pad + (seed % tw);
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        var sy = pad + (seed % th);
        var sr = (s % 4 === 0) ? 1.8 : 1.0;
        ctx.fillStyle = (s % 5 === 0) ? 'rgba(253, 230, 138, 0.48)' : 'rgba(186, 230, 253, 0.26)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 底部海浪微纹（主券下方）
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.14)';
      ctx.lineWidth = 1.5;
      for (var wv = 0; wv < 2; wv++) {
        ctx.beginPath();
        for (var wx = 44; wx <= stubX - 32; wx += 14) {
          var wy = 568 + wv * 11 + Math.sin(wx * 0.025 + wv * 1.4) * 4.5;
          if (wx === 44) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      }
      ctx.restore();

      // 2. 顶部烫金条与主标题
      ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
      roundRectPath(ctx, 52, 48, 344, 34, 17);
      ctx.fill();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.font = '700 13px "JetBrains Mono", Consolas, monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText('ENDLESSLIU HARBOR · 蓝调海湾登船证', 72, 65);

      ctx.fillStyle = '#93c5fd';
      ctx.font = '700 13px "JetBrains Mono", Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(boatObj.label, stubX - 38, 65);
      ctx.textAlign = 'left';

      // 分割细线
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.beginPath();
      ctx.moveTo(52, 102);
      ctx.lineTo(stubX - 38, 102);
      ctx.stroke();

      // 3. 船长头像（CORS 安全加载，失败自动绘制暗金首字母纹章）
      var avX = 114;
      var avY = 232;
      var avR = 58;

      ctx.save();
      ctx.beginPath();
      ctx.arc(avX, avY, avR + 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(avX, avY, avR, 0, Math.PI * 2);
      ctx.clip();

      var drewImage = false;
      if (avatarImg) {
        try {
          var scale = Math.max((avR * 2) / avatarImg.naturalWidth, (avR * 2) / avatarImg.naturalHeight);
          var dw = avatarImg.naturalWidth * scale;
          var dh = avatarImg.naturalHeight * scale;
          ctx.drawImage(avatarImg, avX - dw / 2, avY - dh / 2, dw, dh);
          // 轻测试是否被 CORS 污染
          ctx.getImageData(avX, avY, 1, 1);
          drewImage = true;
        } catch (e) {
          drewImage = false;
        }
      }

      if (!drewImage) {
        var emblemGrad = ctx.createRadialGradient(avX - 14, avY - 16, 6, avX, avY, avR);
        emblemGrad.addColorStop(0, '#1e3a6e');
        emblemGrad.addColorStop(1, '#091227');
        ctx.fillStyle = emblemGrad;
        ctx.fillRect(avX - avR, avY - avR, avR * 2, avR * 2);

        var initial = String(name).trim().charAt(0).toUpperCase() || 'E';
        ctx.fillStyle = '#fde68a';
        ctx.font = '700 50px "Noto Serif SC", "Songti SC", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(initial, avX, avY + 3);
        ctx.textAlign = 'left';
      }
      ctx.restore();

      // 4. 船长站点名、域名、简介与标签
      var textX = 204;
      var maxTextW = stubX - textX - 42;

      ctx.fillStyle = 'rgba(147, 197, 253, 0.85)';
      ctx.font = '700 12px "JetBrains Mono", Consolas, monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(isFounding ? 'FOUNDING CAPTAIN · 创始船长' : 'HARBOR CAPTAIN · 友邻船长', textX, 146);

      var nameSize = name.length > 14 ? 34 : 42;
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 ' + nameSize + 'px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.fillText(fitText(ctx, name, maxTextW), textX, 170);

      ctx.fillStyle = '#fde68a';
      ctx.font = '600 16px "JetBrains Mono", Consolas, monospace';
      ctx.fillText(fitText(ctx, url, maxTextW), textX, 224);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '400 17px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      var descLines = wrapLines(ctx, desc, maxTextW, 2);
      descLines.forEach(function (line, li) {
        ctx.fillText(line, textX, 260 + li * 27);
      });

      // 标签胶囊
      var tagX = textX;
      var tagY = 326;
      ctx.font = '700 13px "PingFang SC", "Microsoft YaHei", sans-serif';
      tags.forEach(function (tg) {
        var label = '#' + tg;
        var twPill = ctx.measureText(label).width + 22;
        if (tagX + twPill > stubX - 38) return;
        ctx.fillStyle = 'rgba(253, 230, 138, 0.13)';
        roundRectPath(ctx, tagX, tagY, twPill, 28, 14);
        ctx.fill();
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.34)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, tagX + 11, tagY + 14);
        tagX += twPill + 8;
      });

      // 5. 底部三列航行档案卡
      var metaY = 418;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      roundRectPath(ctx, 52, metaY, stubX - 90, 108, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();

      var cols = [
        { k: 'BERTH · 专属航道', v: lane, x: 76, w: 280 },
        { k: 'ISSUED · 签发日期', v: joined, x: 382, w: 170 },
        { k: 'PORT · 停靠母港', v: 'endlessliu.github.io/harbor/', x: 562, w: 256 }
      ];
      cols.forEach(function (c, ci) {
        if (ci > 0) {
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.12)';
          ctx.beginPath();
          ctx.moveTo(c.x - 16, metaY + 22);
          ctx.lineTo(c.x - 16, metaY + 86);
          ctx.stroke();
        }
        ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(147, 197, 253, 0.78)';
        ctx.font = '700 11px "JetBrains Mono", Consolas, monospace';
        ctx.fillText(c.k, c.x, metaY + 24);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 15px "PingFang SC", "JetBrains Mono", sans-serif';
        ctx.fillText(fitText(ctx, c.v, c.w), c.x, metaY + 52);
      });

      // 6. 中间虚线撕票线
      ctx.save();
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(stubX, pad + notchR + 6);
      ctx.lineTo(stubX, H - pad - notchR - 6);
      ctx.stroke();
      ctx.restore();

      // 7. 右侧副券（NO.01 大字烫金 + 航标罗盘 + 签发章）
      var stubCx = stubX + (W - pad - stubX) / 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      ctx.fillStyle = 'rgba(147, 197, 253, 0.85)';
      ctx.font = '700 12px "JetBrains Mono", Consolas, monospace';
      ctx.fillText('BOARDING SEAT', stubCx, 62);

      var goldGrad = ctx.createLinearGradient(stubCx - 90, 96, stubCx + 90, 196);
      goldGrad.addColorStop(0, '#fff7d6');
      goldGrad.addColorStop(0.5, '#fde68a');
      goldGrad.addColorStop(1, '#d9962b');
      ctx.fillStyle = goldGrad;
      ctx.font = '800 72px "JetBrains Mono", Consolas, Georgia, serif';
      ctx.fillText(seatNo, stubCx, 96);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 14px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(isFounding ? '创始船长 · FOUNDING 10' : '蓝调海湾 · 友邻船长', stubCx, 186);

      // 矢量星海航标罗盘
      var cmpY = 304;
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(stubCx, cmpY, 54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(stubCx, cmpY, 42, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.28)';
      ctx.stroke();

      // 四芒星罗盘针
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(stubCx, cmpY - 38);
      ctx.lineTo(stubCx + 9, cmpY);
      ctx.lineTo(stubCx, cmpY + 38);
      ctx.lineTo(stubCx - 9, cmpY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#93c5fd';
      ctx.beginPath();
      ctx.moveTo(stubCx - 30, cmpY);
      ctx.lineTo(stubCx, cmpY - 7);
      ctx.lineTo(stubCx + 30, cmpY);
      ctx.lineTo(stubCx, cmpY + 7);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#070d1f';
      ctx.beginPath();
      ctx.arc(stubCx, cmpY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 船型小标签
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 13px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(boatObj.icon + ' ' + boatObj.cn, stubCx, 378);

      // 官方印章 / 预览水印
      ctx.save();
      ctx.translate(stubCx, 466);
      ctx.rotate(-0.14);
      ctx.strokeStyle = isPreview ? 'rgba(147, 197, 253, 0.72)' : 'rgba(253, 230, 138, 0.85)';
      ctx.lineWidth = 2;
      roundRectPath(ctx, -92, -24, 184, 48, 10);
      ctx.stroke();
      ctx.fillStyle = isPreview ? 'rgba(147, 197, 253, 0.14)' : 'rgba(253, 230, 138, 0.14)';
      ctx.fill();
      ctx.fillStyle = isPreview ? '#bae6fd' : '#fde68a';
      ctx.font = '800 14px "JetBrains Mono", "PingFang SC", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(isPreview ? '待站长核验 · PREVIEW' : 'ENDLESSLIU · 已登船 ✓', 0, 0);
      ctx.restore();

      // 副券底部落款
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.font = '600 12px "Noto Serif SC", Georgia, serif';
      ctx.fillText('阅己 · 越己 · 悦己', stubCx, 540);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.font = '600 10.5px "JetBrains Mono", Consolas, monospace';
      ctx.fillText('SIGNED BY ENDLESSLIU', stubCx, 562);

      ctx.restore();

      // 8. 票根外描边（含上下半圆撕票缺口）
      ctx.save();
      drawTicketClip(ctx, pad, pad, tw, th, 26, stubX, notchR);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    });
  }

  /* ========================================================================
     登船证弹窗管理（挂载于 document.body，PJAX 切页安全复用）
     ======================================================================== */
  var modalEl = null;
  var currentPassInfo = null;

  function ensurePassModal() {
    if (modalEl && document.body.contains(modalEl)) return modalEl;
    modalEl = document.createElement('div');
    modalEl.id = 'el-pass-modal';
    modalEl.className = 'el-pass-modal';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-label', '蓝调海湾横版登船证预览');
    modalEl.innerHTML =
      '<div class="el-pass-dialog">' +
        '<div class="el-pass-dialog__head">' +
          '<div class="el-pass-dialog__title">' +
            '<strong id="el-pass-modal-title">🎫 蓝调海湾 · 横版登船证 (1200×630)</strong>' +
            '<span id="el-pass-modal-sub">高清暗金船票 PNG，可直接保存发抖音评论区 / 私信</span>' +
          '</div>' +
          '<button type="button" class="el-pass-dialog__close" id="el-pass-close" aria-label="关闭弹窗">✕</button>' +
        '</div>' +
        '<div class="el-pass-stage">' +
          '<canvas class="el-pass-canvas" id="el-pass-canvas" width="1200" height="630"></canvas>' +
        '</div>' +
        '<div class="el-pass-dialog__foot">' +
          '<span class="el-pass-dialog__note" id="el-pass-note">纯前端 Canvas 实时生成 · 外部头像受跨域限制时自动切换暗金首字母纹章</span>' +
          '<div class="el-pass-dialog__btns">' +
            '<button type="button" class="el-fbtn is-primary" id="el-pass-download">⬇️ 下载高清横版 PNG (1200×630)</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modalEl);

    modalEl.addEventListener('click', function (e) {
      if (e.target === modalEl || (e.target.closest && e.target.closest('#el-pass-close'))) {
        modalEl.classList.remove('is-open');
      }
    });

    document.getElementById('el-pass-download').addEventListener('click', function () {
      var canvas = document.getElementById('el-pass-canvas');
      if (!canvas) return;
      try {
        var dataUrl = canvas.toDataURL('image/png');
        var a = document.createElement('a');
        var safeSeat = String((currentPassInfo && currentPassInfo.seatNo) || 'NO01').replace(/[^A-Za-z0-9_-]/g, '');
        var safeName = String((currentPassInfo && currentPassInfo.name) || 'captain').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 24);
        a.download = 'EndlessLiu-Harbor-' + safeSeat + '-' + safeName + '.png';
        a.href = dataUrl;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        flashButton(this, '✓ 已开始下载 PNG');
      } catch (err) {
        flashButton(this, '导出失败，请长按图片保存');
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modalEl && modalEl.classList.contains('is-open')) {
        modalEl.classList.remove('is-open');
      }
    });

    return modalEl;
  }

  function openBoardingPass(info) {
    currentPassInfo = info || {};
    var modal = ensurePassModal();
    var titleEl = document.getElementById('el-pass-modal-title');
    var subEl = document.getElementById('el-pass-modal-sub');
    var canvas = document.getElementById('el-pass-canvas');
    if (titleEl) {
      titleEl.textContent = '🎫 蓝调海湾 · ' + (info.seatNo || 'NO.01') + ' 横版登船证 (1200×630)';
    }
    if (subEl) {
      subEl.textContent = info.isPreview
        ? '试看预留模式 · 提交互链通过后将签发正式无水印版并上线 3D 海湾专属船只'
        : '正式创始船长登船证 · 可一键下载高清 PNG 回复抖音评论区或私信留念';
    }
    modal.classList.add('is-open');
    renderBoardingPassCanvas(canvas, info);
  }

  /* ========================================================================
     页面主初始化（兼容 Butterfly PJAX）
     ======================================================================== */
  function boot() {
    var wall = document.getElementById('el-friends');
    if (!wall || wall.dataset.ready === '1') return;
    wall.dataset.ready = '1';

    /* 1. 平滑滚动按钮 */
    wall.querySelectorAll('[data-scroll-to]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-scroll-to');
        var target = id && document.getElementById(id);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    /* 2. 左栏：YAML / JSON / Markdown 格式切换与一键复制 */
    var codeEl = document.getElementById('el-friends-code');
    var copyAllBtn = document.getElementById('el-friends-copy-all');
    var curFmt = 'yaml';

    function getCurrentSnippet() {
      if (!codeEl) return '';
      return codeEl.getAttribute('data-' + curFmt) || '';
    }

    wall.querySelectorAll('.el-fmt-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        curFmt = btn.getAttribute('data-fmt') || 'yaml';
        wall.querySelectorAll('.el-fmt-btn').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        if (codeEl) {
          var codeNode = codeEl.querySelector('code');
          if (codeNode) codeNode.textContent = getCurrentSnippet();
        }
      });
    });

    if (copyAllBtn) {
      copyAllBtn.addEventListener('click', function () {
        copyToClipboard(getCurrentSnippet()).then(function () {
          flashButton(copyAllBtn, '✓ 已复制 ' + curFmt.toUpperCase());
        });
      });
    }

    wall.querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        copyToClipboard(btn.getAttribute('data-copy') || '').then(function () {
          flashButton(btn, '✓ 已复制');
        });
      });
    });

    /* 3. 已入驻友链卡片点击「登船证 PNG」 */
    wall.querySelectorAll('[data-open-pass]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        try {
          var payload = JSON.parse(btn.getAttribute('data-open-pass') || '{}');
          openBoardingPass(payload);
        } catch (e) {}
      });
    });

    /* 4. 船型选择器 + 空泊位抢占联动 */
    var form = document.getElementById('el-friends-form');
    var seatPill = document.getElementById('el-friends-seat-pill');
    var seatInput = document.getElementById('el-friends-seat-input');
    var laneInput = document.getElementById('el-friends-lane-input');
    var boatInput = document.getElementById('el-friends-boat-input');
    var previewPassBtn = document.getElementById('el-friends-preview-pass');
    var submitBtn = document.getElementById('el-friends-submit-btn');
    var douyinBtn = document.getElementById('el-friends-douyin-btn');
    var yamlBtn = document.getElementById('el-friends-yaml-btn');
    var msgEl = document.getElementById('el-friends-msg');
    var isSubmitting = false;

    function setBoat(boatKey) {
      var key = BOAT_INFO[boatKey] ? boatKey : 'ferry';
      if (boatInput) boatInput.value = key;
      wall.querySelectorAll('.el-boat-opt').forEach(function (opt) {
        opt.classList.toggle('is-active', opt.getAttribute('data-boat') === key);
      });
    }

    wall.querySelectorAll('.el-boat-opt').forEach(function (opt) {
      opt.addEventListener('click', function () {
        setBoat(opt.getAttribute('data-boat') || 'ferry');
      });
    });

    wall.querySelectorAll('[data-claim-seat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var seat = btn.getAttribute('data-claim-seat') || 'NO.01';
        var lane = btn.getAttribute('data-claim-lane') || '主航道 · 东侧深水泊位';
        var boat = btn.getAttribute('data-claim-boat') || 'ferry';
        if (seatInput) seatInput.value = seat;
        if (laneInput) laneInput.value = lane;
        if (seatPill) seatPill.textContent = '意向泊位 · ' + seat;
        if (previewPassBtn) previewPassBtn.textContent = '🎫 预览我的 ' + seat + ' 登船证';
        setBoat(boat);
        var exchange = document.getElementById('el-friends-exchange');
        if (exchange) exchange.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var nameInput = form && form.querySelector('input[name="name"]');
        if (nameInput) window.setTimeout(function () { nameInput.focus(); }, 350);
      });
    });

    function readFormValues() {
      var fd = new FormData(form);
      var name = String(fd.get('name') || '').trim();
      var url = String(fd.get('url') || '').trim();
      var avatar = String(fd.get('avatar') || '').trim();
      var desc = String(fd.get('desc') || '').trim();
      var contact = String(fd.get('contact') || '').trim();
      var rawTags = String(fd.get('tags') || '').trim();
      var seat = String(fd.get('seat') || (form && form.getAttribute('data-seat')) || 'NO.01').trim();
      var lane = String(fd.get('lane') || (form && form.getAttribute('data-lane')) || '主航道 · 东侧深水泊位').trim();
      var boat = String(fd.get('boat') || 'ferry').trim();
      var tagList = rawTags
        ? rawTags.split(/[,，、\s]+/).map(function (s) { return s.trim(); }).filter(Boolean)
        : [];
      return {
        name: name, url: url, avatar: avatar, desc: desc, contact: contact,
        tagList: tagList, seat: seat, lane: lane, boat: boat
      };
    }

    function buildYamlApplication() {
      var v = readFormValues();
      var yamlRaw =
        '- name: ' + (v.name || '你的站点名') + '\n' +
        '  link: ' + (v.url || 'https://') + '\n' +
        '  avatar: ' + (v.avatar || 'https://') + '\n' +
        '  desc: ' + (v.desc || '一句话简介') + '\n' +
        '  boat: ' + v.boat + '\n' +
        '  joined: "' + todayStr() + '"\n' +
        (v.tagList.length ? '  tags: [' + v.tagList.join(', ') + ']\n' : '');
      var yamlText = '```yaml\n' + yamlRaw + '```';
      return { name: v.name, url: v.url, seat: v.seat, yamlRaw: yamlRaw, yamlText: yamlText };
    }

    function buildDouyinApplication() {
      var v = readFormValues();
      var bObj = BOAT_INFO[v.boat] || BOAT_INFO.ferry;
      var lines = [
        '【蓝调海湾 · 申请预定 ' + v.seat + ' 创始船长】',
        '已添加 EndlessLiu 博客！',
        '站点名称：' + (v.name || '你的站点名'),
        '网站地址：' + (v.url || 'https://'),
        '一句话简介：' + (v.desc || '一句话介绍你的博客'),
        '意向船型：' + bObj.icon + ' ' + bObj.cn
      ];
      if (v.avatar) lines.push('头像地址：' + v.avatar);
      if (v.tagList.length) lines.push('标签：' + v.tagList.join(' / '));
      if (v.contact) lines.push('联系方式：' + v.contact);
      return lines.join('\n');
    }

    if (previewPassBtn && form) {
      previewPassBtn.addEventListener('click', function () {
        var v = readFormValues();
        openBoardingPass({
          seatNo: v.seat,
          isFounding: true,
          isPreview: true,
          name: v.name || '你的独立博客',
          url: v.url || 'https://your-blog.example.com',
          avatar: v.avatar,
          desc: v.desc || '在互联网的一角认真记录技术、生活与热爱的独立空间。',
          tags: v.tagList.length ? v.tagList : ['独立博客', '创始船长'],
          boat: v.boat,
          lane: v.lane,
          joined: todayStr()
        });
      });
    }

    /* Web3Forms 免登录一键提交（直达站长邮箱，附带现成 friends.yml 片段） */
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (isSubmitting) return;
        if (!form.reportValidity()) return;

        var web3Key = String(form.getAttribute('data-web3') || '').trim();
        var v = readFormValues();
        var yData = buildYamlApplication();
        var bObj = BOAT_INFO[v.boat] || BOAT_INFO.ferry;

        if (!web3Key) {
          copyToClipboard(buildDouyinApplication()).then(function () {
            if (msgEl) {
              msgEl.textContent = '✓ 已复制申请信息！请发抖音私信/评论或邮件给站长。';
              msgEl.classList.add('is-ok');
            }
          });
          return;
        }

        isSubmitting = true;
        var origBtnText = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = '⏳ 正在提交登船申请…';
        }
        if (msgEl) {
          msgEl.classList.remove('is-ok', 'is-err');
          msgEl.textContent = '正在免登录发送申请到站长邮箱，请稍候…';
        }

        var payload = {
          access_key: web3Key,
          subject: '【蓝调海湾友链申请 · ' + v.seat + '】' + v.name,
          from_name: 'EndlessLiu 蓝调海湾友链大厅',
          '站点名称': v.name,
          '网站地址': v.url,
          '头像地址': v.avatar || '（未填写，自动使用暗金首字母纹章）',
          '一句话简介': v.desc,
          '标签': v.tagList.length ? v.tagList.join(', ') : '（未填写）',
          '意向泊位': v.seat + ' · ' + v.lane,
          '意向船型': bObj.icon + ' ' + bObj.cn + ' (' + v.boat + ')',
          '申请人联系方式': v.contact || '（未填写）',
          '可直接粘贴至 friends.yml': '\n' + yData.yamlRaw,
          botcheck: false
        };

        fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload)
        })
          .then(function (res) {
            return res.json().then(function (json) {
              return { ok: res.ok, json: json };
            });
          })
          .then(function (result) {
            if (result.ok && result.json && result.json.success) {
              if (msgEl) {
                msgEl.classList.remove('is-err');
                msgEl.classList.add('is-ok');
                msgEl.textContent = '✅ 申请已直达站长邮箱！审核通过后将为你点亮 ' + v.seat + ' 泊位、上线 3D 船只并签发正式横版登船证。你现在也可以点右侧「预览横版登船证」先睹为快！';
              }
              if (submitBtn) {
                submitBtn.textContent = '✓ 已提交成功';
                submitBtn.classList.add('is-done');
              }
              form.reset();
              setBoat(v.boat);
            } else {
              throw new Error((result.json && result.json.message) || '提交接口返回异常');
            }
          })
          .catch(function () {
            copyToClipboard(buildDouyinApplication()).then(function () {
              if (msgEl) {
                msgEl.classList.remove('is-ok');
                msgEl.classList.add('is-err');
                msgEl.textContent = '⚠️ 当前网络直交超时，已自动将你的申请信息复制到剪贴板！直接发抖音评论/私信或邮件给站长同样秒收。';
              }
            });
          })
          .finally(function () {
            isSubmitting = false;
            if (submitBtn) {
              submitBtn.disabled = false;
              window.setTimeout(function () {
                submitBtn.textContent = origBtnText || '🚀 免登录一键提交申请';
                submitBtn.classList.remove('is-done');
              }, 2600);
            }
          });
      });
    }

    if (douyinBtn && form) {
      douyinBtn.addEventListener('click', function () {
        if (!form.reportValidity()) return;
        var v = readFormValues();
        copyToClipboard(buildDouyinApplication()).then(function () {
          flashButton(douyinBtn, '✓ 已复制');
          if (msgEl) {
            msgEl.classList.remove('is-err');
            msgEl.classList.add('is-ok');
            msgEl.textContent = '✓ 已复制 ' + v.seat + ' 纯文本申请信息！直接切回抖音评论区或私信粘贴发送即可。';
          }
        });
      });
    }

    if (yamlBtn && form) {
      yamlBtn.addEventListener('click', function () {
        if (!form.reportValidity()) return;
        var data = buildYamlApplication();
        var payload = '👋 申请预定 ' + data.seat + ' 创始船长，已添加本站：\n\n' + data.yamlText;
        copyToClipboard(payload).then(function () {
          flashButton(yamlBtn, '✓ 已复制 YAML');
          if (msgEl) {
            msgEl.classList.remove('is-err');
            msgEl.classList.add('is-ok');
            msgEl.textContent = '✓ 已复制标准 YAML！如已登录 GitHub，可直接粘贴到下方 Giscus 评论区发布。';
          }
          var cmt = document.getElementById('post-comment');
          if (cmt) setTimeout(function () { cmt.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 280);
        });
      });
    }

    /* 5. 国内/抖音网络 Giscus 兜底提示 */
    var commentBox = document.getElementById('post-comment');
    if (commentBox && !commentBox.querySelector('.el-giscus-fallback')) {
      window.setTimeout(function () {
        if (!document.body.contains(commentBox)) return;
        var hasIframe = !!commentBox.querySelector('iframe.giscus-frame');
        if (!hasIframe && !commentBox.querySelector('.el-giscus-fallback')) {
          var tip = document.createElement('div');
          tip.className = 'el-giscus-fallback';
          tip.innerHTML =
            '<strong>💡 Giscus 评论区暂未加载</strong>' +
            '<span>当前网络访问 GitHub 评论较慢或受限？无需等待或登录，直接点击上方「复制抖音评论/私信登船暗号」或「复制邮箱」同样高效换链。</span>';
          commentBox.appendChild(tip);
        }
      }, 4500);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  document.addEventListener('pjax:complete', boot);
})();
