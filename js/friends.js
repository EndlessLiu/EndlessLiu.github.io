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

    /* 3. 右栏：自助申请表单 → 生成标准 friends.yml 片段并直达下方 Giscus 评论区（或邮件发送） */
    var form = document.getElementById('el-friends-form');
    var mailBtn = document.getElementById('el-friends-mail-btn');
    var msgEl = document.getElementById('el-friends-msg');

    function buildYamlApplication() {
      var fd = new FormData(form);
      var name = String(fd.get('name') || '').trim();
      var url = String(fd.get('url') || '').trim();
      var avatar = String(fd.get('avatar') || '').trim();
      var desc = String(fd.get('desc') || '').trim();
      var rawTags = String(fd.get('tags') || '').trim();
      var tagList = rawTags
        ? rawTags.split(/[,，、\s]+/).map(function (s) { return s.trim(); }).filter(Boolean)
        : [];
      var yamlText =
        '```yaml\n' +
        '- name: ' + (name || '你的站点名') + '\n' +
        '  link: ' + (url || 'https://') + '\n' +
        '  avatar: ' + (avatar || 'https://') + '\n' +
        '  desc: ' + (desc || '一句话简介') + '\n' +
        (tagList.length ? '  tags: [' + tagList.join(', ') + ']\n' : '') +
        '```';
      return { name: name, url: url, yamlText: yamlText };
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var data = buildYamlApplication();
        var payload = '👋 申请交换友链，已添加本站：\n\n' + data.yamlText;
        copyToClipboard(payload).then(function () {
          if (msgEl) {
            msgEl.textContent = '✓ 已复制标准申请模板！请在下方 Giscus 评论区粘贴发布，站长会在收到 GitHub 通知后审核回复并上线。';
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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  document.addEventListener('pjax:complete', boot);
})();
