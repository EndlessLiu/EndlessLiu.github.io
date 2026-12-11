/* ==========================================================================
   EndlessLiu · 独立跑步数据页交互引擎（年份/月份/类型筛选、搜索与排序、PJAX 兼容）
   ========================================================================== */

(function () {
  'use strict';

  var TYPE_META = {
    road: { label: '路跑', icon: '🏃', cls: 'is-road' },
    track: { label: '操场', icon: '🏟️', cls: 'is-track' },
    trail: { label: '越野', icon: '⛰️', cls: 'is-trail' },
    treadmill: { label: '跑步机', icon: '🏠', cls: 'is-treadmill' },
    race: { label: '比赛', icon: '🏅', cls: 'is-race' }
  };

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDuration(sec) {
    var s = Math.max(0, Math.round(Number(sec) || 0));
    if (!s) return '--:--';
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    var mm = (m < 10 ? '0' : '') + m;
    var rr = (r < 10 ? '0' : '') + r;
    return h > 0 ? (h + ':' + mm + ':' + rr) : (m + ':' + rr);
  }

  function formatTotalHours(sec) {
    var s = Math.max(0, Math.round(Number(sec) || 0));
    if (!s) return '0.0 h';
    return (s / 3600).toFixed(1) + ' h';
  }

  function formatPace(secPerKm) {
    if (!secPerKm || !isFinite(secPerKm) || secPerKm <= 0) return "--'--\"";
    var rounded = Math.round(secPerKm);
    var m = Math.floor(rounded / 60);
    var s = rounded % 60;
    return m + "'" + (s < 10 ? '0' : '') + s + '"';
  }

  function syncWideBodyClass() {
    var isWide = Boolean(document.querySelector('[data-sekai-wide="1"]'));
    document.body.classList.toggle('is-sekai-wide', isWide);
  }

  function readSeedData(root) {
    var el = root.querySelector('#sekai-running-seed');
    if (el && el.textContent) {
      try {
        return JSON.parse(el.textContent);
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function initRunningPage() {
    syncWideBodyClass();

    var root = document.getElementById('sekai-running-app');
    if (!root || root.dataset.bound === '1') return;
    root.dataset.bound = '1';

    var data = readSeedData(root);
    if (!data) {
      fetch('/running-data.json')
        .then(function (r) { return r.json(); })
        .then(function (json) { mount(root, json); })
        .catch(function () {});
      return;
    }
    mount(root, data);
  }

  function mount(root, data) {
    var state = {
      year: String((data.meta && data.meta.year) || 'all'),
      month: null,
      type: 'all',
      query: '',
      sort: 'date-desc',
      limit: 30
    };

    var yearSel = root.querySelector('#sk-run-year');
    var monthWrap = root.querySelector('#sk-run-mchart');
    var monthClear = root.querySelector('#sk-run-month-clear');
    var monthHint = root.querySelector('#sk-run-month-hint');
    var typesWrap = root.querySelector('#sk-run-types');
    var searchInput = root.querySelector('#sk-run-search');
    var sortSel = root.querySelector('#sk-run-sort');

    var heroDist = root.querySelector('#sk-run-hero-dist');
    var heroYearLbl = root.querySelector('#sk-run-hero-year-label');
    var heroPct = root.querySelector('#sk-run-hero-pct');
    var heroBarFill = root.querySelector('#sk-run-hero-bar-fill');

    var kpiRuns = root.querySelector('#sk-kpi-runs');
    var kpiDur = root.querySelector('#sk-kpi-dur');
    var kpiPace = root.querySelector('#sk-kpi-pace');
    var kpiHr = root.querySelector('#sk-kpi-hr');
    var kpiLongest = root.querySelector('#sk-kpi-longest');
    var kpiCal = root.querySelector('#sk-kpi-cal');

    var resultCount = root.querySelector('#sk-run-result-count');
    var tableWrap = root.querySelector('#sk-run-table-wrap');
    var tbody = root.querySelector('#sk-run-tbody');
    var mcards = root.querySelector('#sk-run-mcards');
    var emptyEl = root.querySelector('#sk-run-empty');
    var pagerEl = root.querySelector('#sk-run-pager');
    var moreBtn = root.querySelector('#sk-run-more');
    var allBtn = root.querySelector('#sk-run-all');

    var activities = Array.isArray(data.activities) ? data.activities : [];
    var targetKm = (data.meta && Number(data.meta.annual_target_km)) || 1000;

    function getYearActivities() {
      return activities.filter(function (a) {
        return state.year === 'all' || String(a.date || '').slice(0, 4) === state.year;
      });
    }

    function renderStatsAndBars(yearList) {
      var monthly = [];
      for (var m = 1; m <= 12; m++) {
        monthly.push({ month: m, label: m + '月', distance_km: 0, runs: 0 });
      }

      var totalDist = 0;
      var totalDur = 0;
      var totalCal = 0;
      var longest = 0;
      var hrW = 0;
      var hrD = 0;

      yearList.forEach(function (a) {
        var dist = Number(a.distance_km) || 0;
        var dur = Number(a.duration_sec) || 0;
        var cal = Number(a.calories) || 0;
        var hr = Number(a.avg_hr) || 0;
        totalDist += dist;
        totalDur += dur;
        totalCal += cal;
        if (dist > longest) longest = dist;
        if (hr > 0) {
          var w = dur > 0 ? dur : 1;
          hrW += hr * w;
          hrD += w;
        }
        var mo = parseInt(String(a.date || '').slice(5, 7), 10);
        if (mo >= 1 && mo <= 12) {
          monthly[mo - 1].distance_km = Number((monthly[mo - 1].distance_km + dist).toFixed(2));
          monthly[mo - 1].runs += 1;
        }
      });

      var cumOverride = data.summary && Number(data.summary.cumulative_distance_km);
      var displayDist = (state.year === 'all' && cumOverride > 0) ? cumOverride : totalDist;
      var pct = targetKm > 0 ? Math.min(100, Math.round((displayDist / targetKm) * 100)) : 0;
      if (heroDist) heroDist.textContent = displayDist.toFixed(1);
      if (heroYearLbl) {
        heroYearLbl.textContent = state.year === 'all'
          ? ('去年至今累计总跑量 · 目标参考 ' + targetKm + ' km/年')
          : (state.year + ' 年度目标 ' + targetKm + ' km');
      }
      if (heroPct) heroPct.textContent = pct + '%';
      if (heroBarFill) heroBarFill.style.width = pct + '%';

      if (kpiRuns) kpiRuns.innerHTML = yearList.length + ' <small>次</small>';
      if (kpiDur) kpiDur.textContent = '累计用时 ' + formatTotalHours(totalDur);
      if (kpiPace) {
        var p = totalDist > 0 && totalDur > 0 ? formatPace(totalDur / totalDist) : "--'--\"";
        kpiPace.innerHTML = esc(p) + ' <small>/km</small>';
      }
      if (kpiHr) kpiHr.innerHTML = (hrD > 0 ? Math.round(hrW / hrD) : '--') + ' <small>bpm</small>';
      if (kpiLongest) kpiLongest.textContent = longest.toFixed(1);
      if (kpiCal) kpiCal.innerHTML = Math.round(totalCal).toLocaleString('en-US') + ' <small>kcal</small>';

      if (monthWrap) {
        var maxDist = monthly.reduce(function (mx, it) { return it.distance_km > mx ? it.distance_km : mx; }, 0);
        monthWrap.innerHTML = monthly.map(function (it) {
          var ratio = maxDist > 0 ? Math.max(8, Math.round((it.distance_km / maxDist) * 100)) : 6;
          var isPeak = maxDist > 0 && it.distance_km === maxDist;
          var isEmpty = it.distance_km <= 0;
          var isSel = state.month === it.month;
          return (
            '<button type="button" class="sk-run-mbar' +
              (isPeak ? ' is-peak' : '') +
              (isEmpty ? ' is-empty' : '') +
              (isSel ? ' is-selected' : '') + '"' +
              ' data-run-month="' + it.month + '"' +
              ' aria-pressed="' + (isSel ? 'true' : 'false') + '"' +
              ' title="' + it.label + '：' + it.distance_km + ' km（' + it.runs + ' 次）">' +
              '<span class="sk-run-mbar__val">' + (it.distance_km > 0 ? it.distance_km.toFixed(0) : '0') + '</span>' +
              '<span class="sk-run-mbar__track"><span class="sk-run-mbar__fill" style="height:' + (isEmpty ? 6 : ratio) + '%;"></span></span>' +
              '<span class="sk-run-mbar__lbl">' + it.label + '</span>' +
            '</button>'
          );
        }).join('');
      }

      if (monthClear) monthClear.classList.toggle('is-hidden', state.month == null);
      if (monthHint) {
        monthHint.textContent = state.month != null
          ? ('已筛选 ' + state.month + ' 月记录，再次点击柱子或点右侧按钮清除')
          : '展示 1–12 月累计公里数，峰值月份自动高亮';
      }
    }

    function renderList(yearList) {
      var q = state.query.trim().toLowerCase();
      var filtered = yearList.filter(function (a) {
        if (state.month != null) {
          var mo = parseInt(String(a.date || '').slice(5, 7), 10);
          if (mo !== state.month) return false;
        }
        if (state.type !== 'all' && a.type !== state.type) return false;
        if (q) {
          var hay = ((a.name || '') + ' ' + (a.note || '') + ' ' + (a.date || '') + ' ' + (a.device || '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      filtered.sort(function (a, b) {
        if (state.sort === 'dist-desc') return (b.distance_km || 0) - (a.distance_km || 0);
        if (state.sort === 'pace-asc') {
          var pa = a.pace_sec || 999999;
          var pb = b.pace_sec || 999999;
          return pa - pb;
        }
        if (state.sort === 'hr-desc') return (b.avg_hr || 0) - (a.avg_hr || 0);
        var da = (a.date || '') + ' ' + (a.time || '');
        var db = (b.date || '') + ' ' + (b.time || '');
        return da < db ? 1 : (da > db ? -1 : 0);
      });

      if (resultCount) {
        resultCount.textContent = '共 ' + filtered.length + ' 条记录' + (filtered.length !== yearList.length ? ('（筛选自 ' + yearList.length + ' 条）') : '');
      }

      if (activities.length === 0) {
        if (emptyEl) emptyEl.classList.remove('is-hidden');
        if (tableWrap) tableWrap.classList.add('is-hidden');
        if (mcards) mcards.classList.add('is-hidden');
        return;
      }

      if (emptyEl) emptyEl.classList.add('is-hidden');

      if (filtered.length === 0) {
        if (tableWrap) tableWrap.classList.remove('is-hidden');
        if (mcards) mcards.classList.remove('is-hidden');
        if (pagerEl) pagerEl.classList.add('is-hidden');
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--sk-text-mute);">当前筛选条件下暂无跑步记录</td></tr>';
        }
        if (mcards) {
          mcards.innerHTML = '<div class="sk-run-mcard" style="text-align:center;color:var(--sk-text-mute);">当前筛选条件下暂无跑步记录</div>';
        }
        return;
      }

      if (tableWrap) tableWrap.classList.remove('is-hidden');
      if (mcards) mcards.classList.remove('is-hidden');

      var shown = filtered.slice(0, state.limit);
      var remain = Math.max(0, filtered.length - shown.length);
      if (pagerEl) pagerEl.classList.toggle('is-hidden', remain <= 0);
      if (moreBtn) moreBtn.textContent = '加载更多（剩余 ' + remain + ' 条）';

      if (tbody) {
        tbody.innerHTML = shown.map(function (a) {
          var tm = TYPE_META[a.type] || TYPE_META.road;
          return (
            '<tr>' +
              '<td class="is-num">' + esc(a.date) + (a.time ? '<span class="sk-run-subtime">' + esc(a.time) + '</span>' : '') + '</td>' +
              '<td><div class="sk-run-name-cell"><span class="sk-run-tag ' + tm.cls + '">' + tm.icon + ' ' + tm.label + '</span><span class="sk-run-title">' + esc(a.name) + '</span></div></td>' +
              '<td class="is-num is-strong">' + Number(a.distance_km).toFixed(2) + ' <small>km</small></td>' +
              '<td class="is-num is-pace">' + esc(a.pace) + '</td>' +
              '<td class="is-num">' + esc(formatDuration(a.duration_sec)) + '</td>' +
              '<td class="is-num">' + (a.avg_hr ? a.avg_hr + ' <small>bpm</small>' : '--') + '</td>' +
              '<td class="is-num">' + (a.calories ? Number(a.calories).toLocaleString('en-US') + ' <small>kcal</small>' : '--') + '</td>' +
            '</tr>'
          );
        }).join('');
      }

      if (mcards) {
        mcards.innerHTML = shown.map(function (a) {
          var tm = TYPE_META[a.type] || TYPE_META.road;
          return (
            '<article class="sk-run-mcard">' +
              '<div class="sk-run-mcard__top">' +
                '<span class="sk-run-tag ' + tm.cls + '">' + tm.icon + ' ' + tm.label + '</span>' +
                '<span class="sk-run-mcard__date">' + esc(a.date) + (a.time ? ' ' + esc(a.time) : '') + '</span>' +
              '</div>' +
              '<div class="sk-run-mcard__title">' + esc(a.name) + '</div>' +
              '<div class="sk-run-mcard__grid">' +
                '<div><span>距离</span><b>' + Number(a.distance_km).toFixed(2) + ' km</b></div>' +
                '<div><span>配速</span><b>' + esc(a.pace) + '</b></div>' +
                '<div><span>用时</span><b>' + esc(formatDuration(a.duration_sec)) + '</b></div>' +
                '<div><span>心率 / 消耗</span><b>' + (a.avg_hr ? a.avg_hr + ' bpm' : '--') + (a.calories ? ' · ' + a.calories + ' kcal' : '') + '</b></div>' +
              '</div>' +
            '</article>'
          );
        }).join('');
      }
    }

    function updateAll() {
      var yearList = getYearActivities();
      renderStatsAndBars(yearList);
      renderList(yearList);
    }

    if (yearSel) {
      yearSel.addEventListener('change', function () {
        state.year = yearSel.value;
        state.month = null;
        state.limit = 30;
        updateAll();
      });
    }

    if (monthWrap) {
      monthWrap.addEventListener('click', function (ev) {
        var btn = ev.target.closest('[data-run-month]');
        if (!btn) return;
        var mo = parseInt(btn.getAttribute('data-run-month'), 10);
        state.month = state.month === mo ? null : mo;
        state.limit = 30;
        updateAll();
      });
    }

    if (monthClear) {
      monthClear.addEventListener('click', function () {
        state.month = null;
        state.limit = 30;
        updateAll();
      });
    }

    if (typesWrap) {
      typesWrap.addEventListener('click', function (ev) {
        var btn = ev.target.closest('[data-rtype]');
        if (!btn) return;
        state.type = btn.getAttribute('data-rtype');
        state.limit = 30;
        typesWrap.querySelectorAll('[data-rtype]').forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        renderList(getYearActivities());
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.query = searchInput.value;
        state.limit = 30;
        renderList(getYearActivities());
      });
    }

    if (sortSel) {
      sortSel.addEventListener('change', function () {
        state.sort = sortSel.value;
        state.limit = 30;
        renderList(getYearActivities());
      });
    }

    if (moreBtn) {
      moreBtn.addEventListener('click', function () {
        state.limit += 30;
        renderList(getYearActivities());
      });
    }

    if (allBtn) {
      allBtn.addEventListener('click', function () {
        state.limit = activities.length || 9999;
        renderList(getYearActivities());
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initRunningPage);
  } else {
    initRunningPage();
  }
  document.addEventListener('pjax:complete', initRunningPage);
})();
