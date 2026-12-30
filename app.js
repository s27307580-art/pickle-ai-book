/* 『처음 만나는 피클 AI』 독자 자료실 — 렌더링·검색·복사 */
(function () {
  'use strict';

  var DATA = (window.BOOK_RESOURCES && typeof window.BOOK_RESOURCES === 'object')
    ? window.BOOK_RESOURCES
    : { meta: {}, items: [] };
  var META = DATA.meta || {};
  var ITEMS = Array.isArray(DATA.items) ? DATA.items : [];

  var listEl = document.getElementById('resource-list');
  var emptyEl = document.getElementById('resource-empty');
  var emptyTitleEl = document.getElementById('empty-title');
  var emptyDescEl = document.getElementById('empty-desc');
  var metaEl = document.getElementById('result-meta');
  var searchEl = document.getElementById('resource-search');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var toastEl = document.getElementById('toast');
  var countPromptsEl = document.getElementById('count-prompts');
  var countRefsEl = document.getElementById('count-references');
  var noticeTextEl = document.getElementById('notice-text');
  var noticeSubEl = document.getElementById('notice-sub');
  var noticeUpdatedEl = document.getElementById('notice-updated');

  if (!listEl) return;

  var state = { filter: 'all', query: '' };
  var toastTimer = null;

  /* ---------- helpers ---------- */
  function svgIcon(path, size) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', size || 17);
    svg.setAttribute('height', size || 17);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = path;
    return svg;
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2400);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function matches(item, query) {
    if (!query) return true;
    var hay = [
      item.title || '',
      item.desc || '',
      item.text || '',
      item.category || '',
      item.source || '',
      (item.tags || []).join(' ')
    ].join(' ').toLowerCase();
    return query.split(/\s+/).every(function (word) {
      return !word || hay.indexOf(word) !== -1;
    });
  }

  /* ---------- status notice ---------- */
  function updateNotice() {
    var previews = ITEMS.filter(function (it) { return it.preview; }).length;
    var total = ITEMS.length;
    var pTotal = Number(META.promptsTotal) || 41;
    var rTotal = Number(META.referencesTotal) || 160;

    if (total > 0 && previews === 0) {
      // 정식 자료가 모두 들어온 상태
      if (noticeTextEl) {
        noticeTextEl.innerHTML = '독자 자료실이 열렸습니다 — <strong>요청문 ' + pTotal +
          '개(원클릭 복사)</strong>와 <strong>참고자료 ' + rTotal + '건 링크</strong>를 이곳에서 바로 쓸 수 있습니다.';
      }
      if (noticeSubEl) noticeSubEl.hidden = true;
    } else if (previews > 0) {
      // 미리보기 샘플만 있는 상태 (기본 안내문은 HTML에 있음)
      var sub = noticeSubEl;
      if (sub) {
        sub.innerHTML = '지금은 복사 기능을 미리 체험해 볼 수 있도록 <strong>미리보기 샘플 ' +
          previews + '개</strong>가 공개되어 있습니다.';
        if (noticeUpdatedEl) noticeUpdatedEl.textContent = '';
        if (META.updated) {
          var span = document.createElement('span');
          span.textContent = ' · 최근 업데이트 ' + META.updated;
          sub.appendChild(span);
        }
      }
    }

    if (countPromptsEl) countPromptsEl.textContent = String(pTotal);
    if (countRefsEl) countRefsEl.textContent = String(rTotal);
  }

  /* ---------- rendering ---------- */
  function buildCard(item) {
    var isRef = item.type === 'reference';
    var card = document.createElement('article');
    card.className = 'res-card';
    card.setAttribute('data-type', item.type || 'prompt');

    var top = document.createElement('div');
    top.className = 'res-card-top';

    var typePill = document.createElement('span');
    typePill.className = 'pill ' + (isRef ? 'pill-ref' : 'pill-prompt');
    typePill.textContent = isRef ? '참고자료' : '요청문';
    top.appendChild(typePill);

    if (item.preview) {
      var prev = document.createElement('span');
      prev.className = 'pill pill-preview';
      prev.textContent = '미리보기 샘플';
      top.appendChild(prev);
    }
    card.appendChild(top);

    var h3 = document.createElement('h3');
    h3.textContent = item.title || '(제목 없음)';
    card.appendChild(h3);

    if (item.desc) {
      var desc = document.createElement('p');
      desc.className = 'res-desc';
      desc.textContent = item.desc;
      card.appendChild(desc);
    }

    if (item.category || item.source) {
      var cat = document.createElement('span');
      cat.className = 'res-cat';
      cat.textContent = [item.category, item.source].filter(Boolean).join(' · ');
      card.appendChild(cat);
    }

    if (!isRef && item.text) {
      var pre = document.createElement('pre');
      pre.className = 'prompt-box';
      pre.textContent = item.text;
      card.appendChild(pre);
    }

    var actions = document.createElement('div');
    actions.className = 'res-card-actions';

    if (isRef && item.url) {
      var link = document.createElement('a');
      link.className = 'ref-link';
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.appendChild(document.createTextNode('자료 보기'));
      link.appendChild(svgIcon('<path d="M7 17L17 7M9 7h8v8"/>', 15));
      actions.appendChild(link);
    } else if (!isRef && item.text) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.setAttribute('aria-label', (item.title || '요청문') + ' 복사하기');
      btn.appendChild(svgIcon('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>', 16));
      var label = document.createElement('span');
      label.textContent = '요청문 복사하기';
      btn.appendChild(label);
      btn.addEventListener('click', function () {
        copyText(item.text).then(function (ok) {
          if (ok) {
            btn.classList.add('copied');
            label.textContent = '복사했습니다!';
            showToast('요청문을 복사했습니다. 피클 대화창에 붙여넣어 보세요.');
            setTimeout(function () {
              btn.classList.remove('copied');
              label.textContent = '요청문 복사하기';
            }, 2000);
          } else {
            showToast('복사가 되지 않았습니다. 요청문을 길게 눌러 직접 복사해 주세요.');
          }
        });
      });
      actions.appendChild(btn);
    }

    if (actions.children.length) card.appendChild(actions);
    return card;
  }

  function updateEmpty(filteredCount, available) {
    if (filteredCount > 0) {
      emptyEl.hidden = true;
      return;
    }
    emptyEl.hidden = false;

    var isRefTab = state.filter === 'reference';
    var stoleRefs = ITEMS.filter(function (i) { return i.type === 'reference'; }).length === 0;

    if (state.query && available > 0) {
      emptyTitleEl.textContent = '검색 결과가 없습니다';
      emptyDescEl.textContent = '다른 검색어로 찾아보거나, 검색어를 지우고 전체 목록을 확인해 보세요.';
    } else if (isRefTab && stoleRefs) {
      emptyTitleEl.textContent = '참고자료 ' + (Number(META.referencesTotal) || 160) + '건을 준비하고 있습니다';
      emptyDescEl.textContent = '종이책(크라운판) 최종 출간에 맞춰 링크가 순차적으로 이곳에 업데이트됩니다.';
    } else if (state.query) {
      emptyTitleEl.textContent = '검색 결과가 없습니다';
      emptyDescEl.textContent = '다른 검색어로 찾아보세요.';
    } else {
      emptyTitleEl.textContent = '자료가 아직 없습니다';
      emptyDescEl.textContent = '곧 업데이트됩니다.';
    }
  }

  function render() {
    var q = state.query.trim().toLowerCase();
    var filtered = ITEMS.filter(function (item) {
      if (state.filter !== 'all' && item.type !== state.filter) return false;
      return matches(item, q);
    });

    listEl.innerHTML = '';
    var frag = document.createDocumentFragment();
    filtered.forEach(function (item) { frag.appendChild(buildCard(item)); });
    listEl.appendChild(frag);

    var previews = filtered.filter(function (it) { return it.preview; }).length;
    var pTotal = Number(META.promptsTotal) || 41;
    var rTotal = Number(META.referencesTotal) || 160;

    var left = '표시 중 <strong>' + filtered.length + '개</strong>';
    if (previews > 0) left += ' (미리보기 샘플 ' + previews + '개)';
    var right = '정식 업데이트: 요청문 <strong>' + pTotal + '개</strong> · 참고자료 <strong>' + rTotal + '건</strong>';
    metaEl.innerHTML = '<span>' + left + '</span><span>' + right + '</span>';

    updateEmpty(filtered.length, ITEMS.length);
  }

  /* ---------- events ---------- */
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      state.filter = tab.getAttribute('data-filter') || 'all';
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      render();
    });
  });

  var searchTimer = null;
  if (searchEl) {
    searchEl.addEventListener('input', function () {
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.query = searchEl.value || '';
        render();
      }, 120);
    });
  }

  /* ---------- init ---------- */
  updateNotice();
  render();
})();
