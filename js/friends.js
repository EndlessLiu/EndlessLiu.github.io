/* ==========================================================================
   EndlessLiu · 友链页交互逻辑（格式切换 / 一键复制 / 申请生成直达 Giscus 评论区）
   ========================================================================== */

(function () {
  'use strict';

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

  function boot() {
    var wall = document.getElementById('el-friends');
    if (!wall || wall.dataset.ready === '1') return;
    wall.dataset.ready = '1';

    /* 1. 空态邀请卡平滑滚动 */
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

    /* 3. 右栏：自助申请表单（抖音评论/私信免登模板 + Giscus YAML + 邮件直达） */
    var form = document.getElementById('el-friends-form');
    var douyinBtn = document.getElementById('el-friends-douyin-btn');
    var mailBtn = document.getElementById('el-friends-mail-btn');
    var msgEl = document.getElementById('el-friends-msg');

    function readFormValues() {
      var fd = new FormData(form);
      var name = String(fd.get('name') || '').trim();
      var url = String(fd.get('url') || '').trim();
      var avatar = String(fd.get('avatar') || '').trim();
      var desc = String(fd.get('desc') || '').trim();
      var rawTags = String(fd.get('tags') || '').trim();
      var tagList = rawTags
        ? rawTags.split(/[,，、\s]+/).map(function (s) { return s.trim(); }).filter(Boolean)
        : [];
      return { name: name, url: url, avatar: avatar, desc: desc, tagList: tagList };
    }

    function buildYamlApplication() {
      var v = readFormValues();
      var yamlText =
        '```yaml\n' +
        '- name: ' + (v.name || '你的站点名') + '\n' +
        '  link: ' + (v.url || 'https://') + '\n' +
        '  avatar: ' + (v.avatar || 'https://') + '\n' +
        '  desc: ' + (v.desc || '一句话简介') + '\n' +
        (v.tagList.length ? '  tags: [' + v.tagList.join(', ') + ']\n' : '') +
        '```';
      return { name: v.name, url: v.url, yamlText: yamlText };
    }

    function buildDouyinApplication() {
      var v = readFormValues();
      var lines = [
        '【申请交换友链】已添加 EndlessLiu 博客：',
        '站点名称：' + (v.name || '你的站点名'),
        '网站地址：' + (v.url || 'https://'),
        '一句话简介：' + (v.desc || '一句话介绍你的博客')
      ];
      if (v.avatar) lines.push('头像地址：' + v.avatar);
      if (v.tagList.length) lines.push('标签：' + v.tagList.join(' / '));
      return lines.join('\n');
    }

    if (douyinBtn && form) {
      douyinBtn.addEventListener('click', function () {
        if (!form.reportValidity()) return;
        var text = buildDouyinApplication();
        copyToClipboard(text).then(function () {
          flashButton(douyinBtn, '✓ 已复制抖音申请文案');
          if (msgEl) {
            msgEl.textContent = '✓ 已复制免登申请文案！直接回到抖音评论区或私信粘贴发送，站长看到后第一时间回访并为你挂上门牌。';
            msgEl.classList.add('is-ok');
          }
        });
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var data = buildYamlApplication();
        var payload = '👋 申请交换友链，已添加本站：\n\n' + data.yamlText;
        copyToClipboard(payload).then(function () {
          if (msgEl) {
            msgEl.textContent = '✓ 已复制标准 YAML 申请模板！如当前网络支持 GitHub，请粘贴到下方 Giscus 评论区；若评论区未加载，可直接粘贴发抖音私信或邮件。';
            msgEl.classList.add('is-ok');
          }
          var cmt = document.getElementById('post-comment');
          if (cmt) setTimeout(function () { cmt.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 280);
        });
      });
    }

    if (mailBtn && form) {
      mailBtn.addEventListener('click', function () {
        if (!form.reportValidity()) return;
        var mail = form.getAttribute('data-mail') || '';
        var data = buildYamlApplication();
        var subject = '友链申请：' + data.name;
        var body = '你好 EndlessLiu，申请与你的博客交换友链：\n\n' + data.yamlText.replace(/```yaml\n|```/g, '');
        window.location.href =
          'mailto:' + mail +
          '?subject=' + encodeURIComponent(subject) +
          '&body=' + encodeURIComponent(body);
      });
    }

    /* 4. 国内/抖音网络 Giscus 兜底提示（不破坏原有评论功能，仅在未加载出 iframe 时给予友好指引） */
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
            '<span>当前网络访问 GitHub 评论较慢或受限？无需等待或登录，直接点击上方「复制抖音评论/私信申请文案」或「复制邮箱」同样高效换链。</span>';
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
