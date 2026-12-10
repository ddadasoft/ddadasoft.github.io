// 견적 계산기. 선택 내용은 이 브라우저 안에서만 계산하고 어디에도 보내거나 저장하지 않는다.
// 앞부분은 계산만 하는 함수(Node로 검사 가능), 뒷부분은 화면.
(function (root) {
  'use strict';

  function find(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // 처음 구성: 필수 + 기본 포함 항목.
  function initial(type) {
    var sel = {};
    type.items.forEach(function (it) {
      if (it.group === 'need') sel[it.id] = 1;
      else if (it.group === 'drop') sel[it.id] = it.def || 1;
    });
    if (type.platforms) sel._platform = type.platforms[0].id;
    return sel;
  }

  // 예시 구성: 필수 + 예시에 적은 항목.
  function presetSel(type, preset) {
    var sel = {};
    type.items.forEach(function (it) {
      if (it.group === 'need') sel[it.id] = 1;
      else if (preset.set[it.id]) sel[it.id] = preset.set[it.id];
    });
    if (type.platforms) sel._platform = preset.platform || type.platforms[0].id;
    return sel;
  }

  function samePreset(type, sel, preset) {
    var want = presetSel(type, preset);
    return sel._platform === want._platform &&
      type.items.every(function (it) { return (sel[it.id] || 0) === (want[it.id] || 0); });
  }

  function platformName(type, sel) {
    var p = type.platforms && find(type.platforms, sel._platform);
    return p ? p.name : '';
  }

  function typeLabel(type, sel) {
    var p = platformName(type, sel);
    return type.name + (p ? ' (' + (p === '둘 다' ? '아이폰·안드로이드' : p) + ')' : '');
  }

  // 항목 수량을 바꾼다. 넣으면 선행 항목을 함께 넣고, 빼면 그것이 필요한 항목을 함께 뺀다.
  function setQty(type, sel, id, qty) {
    var next = {}, added = [], removed = [];
    Object.keys(sel).forEach(function (k) { next[k] = sel[k]; });
    var item = find(type.items, id);
    if (!item || item.group === 'need') return { sel: next, added: added, removed: removed };
    qty = Math.max(0, Math.min(item.max || 1, Math.floor(qty) || 0));
    if (qty) {
      next[id] = qty;
      (function pull(it) {
        (it.need || []).forEach(function (n) {
          if (next[n]) return;
          var dep = find(type.items, n);
          next[n] = 1;
          added.push(dep);
          pull(dep);
        });
      })(item);
    } else {
      delete next[id];
      (function drop(pid) {
        type.items.forEach(function (o) {
          if (!next[o.id] || (o.need || []).indexOf(pid) === -1) return;
          delete next[o.id];
          removed.push(o);
          drop(o.id);
        });
      })(id);
    }
    return { sel: next, added: added, removed: removed };
  }

  var BOTH_CAT = '휴대폰 두 종류';
  var RANK = { need: 0, drop: 1, add: 2 };

  // 분류별 항목. 분류 안에서는 필수, 기본 구성, 추가 순서.
  function categories(type) {
    return type.cats.map(function (c) {
      var items = c.items.map(function (id) { return find(type.items, id); });
      items.sort(function (a, b) { return RANK[a.group] - RANK[b.group]; });
      return { name: c.name, items: items };
    });
  }

  // 계산한 줄을 분류별로 묶고 소계를 낸다.
  function groupLines(lines) {
    var out = [];
    lines.forEach(function (l) {
      var g = out[out.length - 1];
      if (!g || g.name !== l.cat) out.push(g = { name: l.cat, lines: [], sum: 0 });
      g.lines.push(l);
      g.sum += l.price;
    });
    return out;
  }

  function compute(type, sel, vatRate) {
    var lines = [], supply = 0, days = type.baseDays, appSum = 0;
    categories(type).forEach(function (c) {
      c.items.forEach(function (it) {
        var q = sel[it.id];
        if (!q) return;
        var price = it.price * q, d = (it.days || 0) * q;
        supply += price;
        days += d;
        if (it.app) appSum += price;
        lines.push({ id: it.id, name: it.name, desc: it.desc, qty: q, unit: it.unit || '', price: price, days: d, group: it.group, cat: c.name });
      });
    });
    if (type.both && sel._platform === 'both') {
      var extra = Math.round(appSum * type.both.rate / 5) * 5, extraDays = Math.ceil(days * type.both.dayRate);
      supply += extra;
      days += extraDays;
      lines.push({ id: '_both', name: type.both.name, desc: type.both.desc, qty: 1, unit: '', price: extra, days: extraDays, group: 'add', cat: BOTH_CAT });
    }
    var supplyWon = supply * 10000;
    var vatWon = Math.round(supplyWon * vatRate);
    return { lines: lines, supply: supply, supplyWon: supplyWon, vatWon: vatWon, totalWon: supplyWon + vatWon, days: days };
  }

  function requiredSum(type) {
    return type.items.reduce(function (s, it) { return s + (it.group === 'need' ? it.price : 0); }, 0);
  }

  // 원 → "250만원", "291만 5,000원"
  function money(won) {
    var man = Math.floor(won / 10000), rest = won % 10000;
    var num = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
    return rest ? num(man) + '만 ' + num(rest) + '원' : num(man) + '만원';
  }

  function lineName(l) { return l.name + (l.unit ? ' ' + l.qty + l.unit : ''); }

  function consultList(type, picked) {
    return type.consult.filter(function (c) { return picked && picked[c.id]; });
  }

  function mailSubject(type, r) { return '[견적 요청] ' + type.name + ' · 예상 견적 ' + money(r.supplyWon); }

  function summaryText(data, type, sel, picked) {
    var r = compute(type, sel, data.vat);
    var out = [
      '[종류] ' + typeLabel(type, sel),
      '[예상 견적] ' + money(r.supplyWon) + ' (부가세 별도) / ' + money(r.totalWon) + ' (부가세 포함)',
      '[예상 작업일] 약 ' + r.days + '일',
      '',
      '[선택한 항목] 단위: 만원, 부가세 별도'
    ];
    r.lines.forEach(function (l) { out.push('- ' + lineName(l) + ': ' + l.price); });
    var c = consultList(type, picked);
    if (c.length) {
      out.push('', '[상담 후 견적]');
      c.forEach(function (x) { out.push('- ' + x.name); });
    }
    return out.join('\n');
  }

  function mailBody(data, type, sel, picked) {
    return '안녕하세요. 견적 계산기에서 고른 구성으로 문의합니다.\n\n' +
      summaryText(data, type, sel, picked) +
      '\n\n[만들고 싶은 서비스] \n\n[원하는 일정] \n\n[참고 사이트·자료] \n';
  }

  // 긴 메일 링크를 못 여는 환경용: 처음 구성에서 달라진 것만 적는다.
  function compactBody(data, type, sel, picked) {
    var r = compute(type, sel, data.vat), base = initial(type), added = [], removed = [];
    type.items.forEach(function (it) {
      var q = sel[it.id] || 0, b = base[it.id] || 0;
      if (q === b) return;
      var name = it.name + (it.max && q ? ' ' + q + it.unit : '');
      (q ? added : removed).push(name);
    });
    var out = ['견적 계산기 구성으로 문의합니다.', '',
      typeLabel(type, sel) + ' / ' + money(r.supplyWon) + ' (부가세 별도) / ' + r.days + '일',
      '처음 구성' + (added.length || removed.length ? '에서' : ' 그대로')];
    if (added.length) out.push('추가·변경: ' + added.join(', '));
    if (removed.length) out.push('뺌: ' + removed.join(', '));
    var c = consultList(type, picked);
    if (c.length) out.push('상담: ' + c.map(function (x) { return x.name; }).join(', '));
    return out.join('\n') + '\n\n';
  }

  function mailto(email, subject, body) {
    return 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  var core = {
    initial: initial, setQty: setQty, compute: compute, requiredSum: requiredSum, money: money,
    presetSel: presetSel, samePreset: samePreset, typeLabel: typeLabel, categories: categories, groupLines: groupLines,
    summaryText: summaryText, mailBody: mailBody, compactBody: compactBody, mailSubject: mailSubject, mailto: mailto
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }

  /* ───── 화면 ───── */
  var data = root.ESTIMATE_DATA;
  var app = document.getElementById('calc');
  if (!data || !app) return;

  var $ = function (id) { return document.getElementById(id); };
  var BADGE = { need: '필수', drop: '기본 구성' };
  var states = {};
  var openGroups = {};
  data.types.forEach(function (t) { states[t.id] = { sel: initial(t), consult: {} }; });
  var current = find(data.types, location.hash.slice(1)) || data.types[0];

  // 합계 상자의 분류 한 줄. 누르면 항목이 펼쳐지고, 다시 그려도 펼친 상태가 남는다.
  function sumGroup(name, count, total, rows, cls) {
    var li = el('li', cls);
    var box = el('details');
    box.setAttribute('name', 'sum-group'); // 한 번에 한 분류만 펼친다.
    box.open = !!openGroups[name];
    box.addEventListener('toggle', function () {
      openGroups[name] = box.open;
      var list = li.parentNode;
      if (!list) return;
      // 펼친 항목이 목록 아래로 숨으면 보이는 곳까지 목록만 넘긴다(페이지는 그대로).
      var hidden = li.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
      var room = li.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (box.open && hidden > 0 && getComputedStyle(list).overflowY === 'auto') list.scrollTop += Math.min(hidden, room);
      list.dispatchEvent(new Event('scroll'));
    });
    var head = el('summary');
    head.appendChild(el('span', null, name));
    head.appendChild(el('small', null, count));
    head.appendChild(el('b', null, total));
    box.appendChild(head);
    var items = el('ul');
    rows.forEach(function (row) {
      var item = el('li');
      item.appendChild(el('span', null, row[0]));
      item.appendChild(el('b', null, row[1]));
      items.appendChild(item);
    });
    box.appendChild(items);
    li.appendChild(box);
    return li;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderTypes() {
    var box = $('types');
    data.types.forEach(function (t) {
      var label = el('label', 'type');
      var input = el('input');
      input.type = 'radio';
      input.name = 'type';
      input.value = t.id;
      input.checked = t === current;
      input.addEventListener('change', function () {
        current = t;
        try { history.replaceState(null, '', '#' + t.id); } catch (e) {}
        $('notice').textContent = '';
        renderFeatures();
        update();
      });
      var body = el('span', 'type-body');
      body.appendChild(el('span', 'type-name', t.name));
      body.appendChild(el('span', 'type-desc', t.short));
      body.appendChild(el('span', 'type-from', money(requiredSum(t) * 10000) + '부터'));
      label.appendChild(input);
      label.appendChild(body);
      box.appendChild(label);
    });
  }

  function change(id, qty) {
    var st = states[current.id];
    var res = setQty(current, st.sel, id, qty);
    st.sel = res.sel;
    var names = function (a) { return a.map(function (x) { return '‘' + x.name + '’'; }).join(', '); };
    var msg = '';
    if (res.added.length) msg = '먼저 필요한 ' + names(res.added) + '도 함께 넣었습니다.';
    if (res.removed.length) msg = '이 기능이 있어야 하는 ' + names(res.removed) + '도 함께 뺐습니다.';
    notify(msg);
    update(id);
  }

  var noticeTimer;
  function notify(msg) {
    var n = $('notice');
    clearTimeout(noticeTimer);
    n.textContent = msg;
    if (msg) noticeTimer = setTimeout(function () { n.textContent = ''; }, 4500);
  }

  function row(item) {
    var li = el('li', 'feat' + (item.group === 'need' ? ' is-need' : ''));
    li.dataset.id = item.id;
    var id = 'f-' + current.id + '-' + item.id;
    var input = el('input');
    input.type = 'checkbox';
    input.id = id;
    input.disabled = item.group === 'need';
    input.addEventListener('change', function () { change(item.id, input.checked ? (item.def || 1) : 0); });
    var main = el('div', 'feat-main');
    var label = el('label', 'feat-name', item.name);
    label.htmlFor = id;
    main.appendChild(label);
    if (BADGE[item.group]) main.appendChild(el('span', 'feat-tag feat-tag-' + item.group, BADGE[item.group]));
    var desc = el('p', 'feat-desc', item.desc);
    desc.id = id + '-d';
    input.setAttribute('aria-describedby', desc.id);
    main.appendChild(desc);
    var needs = (item.need || []).map(function (n) { return find(current.items, n); })
      .filter(function (d) { return d.group !== 'need'; });
    if (needs.length) main.appendChild(el('p', 'feat-need', '함께 필요: ' + needs.map(function (d) { return d.name; }).join(', ')));
    if (item.max) {
      var step = el('div', 'qty');
      step.setAttribute('role', 'group');
      step.setAttribute('aria-label', item.name + ' 개수');
      var minus = el('button', null, '−'), out = el('output'), plus = el('button', null, '+');
      minus.type = plus.type = 'button';
      minus.className = 'minus';
      plus.className = 'plus';
      minus.setAttribute('aria-label', item.name + ' 하나 줄이기');
      plus.setAttribute('aria-label', item.name + ' 하나 늘리기');
      minus.addEventListener('click', function () { change(item.id, (states[current.id].sel[item.id] || 0) - 1); });
      plus.addEventListener('click', function () { change(item.id, (states[current.id].sel[item.id] || 0) + 1); });
      step.appendChild(minus);
      step.appendChild(out);
      step.appendChild(plus);
      main.appendChild(step);
    }
    var cost = el('div', 'feat-cost');
    var sign = item.group === 'need' ? '' : '+';
    cost.appendChild(el('span', 'feat-price', sign + money(item.price * 10000) + (item.max ? ' / ' + item.unit : '')));
    if (item.days) cost.appendChild(el('span', 'feat-days', '+' + item.days + '일' + (item.max ? ' / ' + item.unit : '')));
    li.appendChild(input);
    li.appendChild(main);
    li.appendChild(cost);
    // 줄 어디를 눌러도 고를 수 있게
    li.addEventListener('click', function (e) {
      if (e.target.closest('input,label,button,.qty') || input.disabled) return;
      input.click();
    });
    return li;
  }

  function platformPicker() {
    var set = el('fieldset', 'platforms');
    set.appendChild(el('legend', null, '어느 휴대폰용인가요?'));
    var row = el('div', 'platform-row');
    current.platforms.forEach(function (p) {
      var label = el('label', 'platform');
      var input = el('input');
      input.type = 'radio';
      input.name = 'platform';
      input.value = p.id;
      input.addEventListener('change', function () {
        states[current.id].sel._platform = p.id;
        notify('');
        update();
      });
      label.appendChild(input);
      label.appendChild(el('span', null, p.name));
      row.appendChild(label);
    });
    set.appendChild(row);
    set.appendChild(el('p', 'small', '둘 다 만들면 앱 화면·기능 금액의 ' + Math.round(current.both.rate * 100) + '%가 더해집니다.'));
    return set;
  }

  function presetPicker() {
    var sec = el('section', 'presets');
    sec.appendChild(el('h3', null, '예시 구성에서 시작하기'));
    var grid = el('div', 'preset-grid');
    current.presets.forEach(function (p) {
      var r = compute(current, presetSel(current, p), data.vat);
      var b = el('button', 'preset');
      b.type = 'button';
      b.dataset.preset = p.id;
      b.appendChild(el('span', 'preset-name', p.name));
      b.appendChild(el('span', 'preset-desc', p.desc));
      b.appendChild(el('span', 'preset-price', money(r.supplyWon) + ' · 약 ' + r.days + '일'));
      b.addEventListener('click', function () {
        states[current.id].sel = presetSel(current, p);
        update();
        notify('‘' + p.name + '’ 구성을 담았습니다. 아래에서 더 넣고 뺄 수 있습니다.');
      });
      grid.appendChild(b);
    });
    sec.appendChild(grid);
    return sec;
  }

  // 분류 한 칸과 바로 가기 버튼
  function category(nav, key, title, short) {
    var sec = el('section', 'fgroup');
    sec.dataset.cat = key;
    var head = el('div', 'cat-head');
    var h = el('h3', null, title);
    h.id = 'cat-' + current.id + '-' + key;
    h.tabIndex = -1;
    sec.setAttribute('aria-labelledby', h.id);
    head.appendChild(h);
    head.appendChild(el('span', 'cat-sum'));
    sec.appendChild(head);
    var list = el('ul');
    sec.appendChild(list);
    var chip = el('button', 'cat-chip', short);
    chip.type = 'button';
    chip.dataset.cat = key;
    chip.appendChild(el('b'));
    chip.addEventListener('click', function () {
      sec.scrollIntoView({ block: 'start' });
      h.focus({ preventScroll: true });
    });
    nav.appendChild(chip);
    return { sec: sec, list: list };
  }

  // 분류별 선택 수와 금액
  function updateCategories(r) {
    var box = $('features');
    var groups = categories(current);
    var set = function (key, count, text) {
      var sec = box.querySelector('.fgroup[data-cat="' + key + '"]');
      var chip = box.querySelector('.cat-chip[data-cat="' + key + '"]');
      sec.querySelector('.cat-sum').textContent = text;
      chip.querySelector('b').textContent = String(count);
      chip.classList.toggle('empty', !count);
    };
    groups.forEach(function (c, i) {
      var lines = r.lines.filter(function (l) { return l.cat === c.name; });
      var sum = lines.reduce(function (n, l) { return n + l.price; }, 0);
      set(i, lines.length, lines.length ? lines.length + '개 선택 · ' + money(sum * 10000) : '선택 없음');
    });
    var picked = consultList(current, states[current.id].consult).length;
    set('ask', picked, picked ? picked + '개 선택' : '선택 없음');
  }

  function renderFeatures() {
    var box = $('features');
    box.textContent = '';
    if (current.platforms) box.appendChild(platformPicker());
    box.appendChild(presetPicker());
    var nav = el('nav', 'cat-nav');
    nav.setAttribute('aria-label', '기능 분류 바로 가기');
    box.appendChild(nav);
    categories(current).forEach(function (c, i) {
      var cat = category(nav, i, c.name, c.name);
      c.items.forEach(function (it) { cat.list.appendChild(row(it)); });
      box.appendChild(cat.sec);
    });
    var ask = category(nav, 'ask', '상담 후 견적', '상담 후');
    ask.sec.classList.add('fgroup-consult');
    ask.sec.querySelector('.cat-head').appendChild(el('p', 'cat-hint', '범위에 따라 달라 금액을 넣지 않았습니다'));
    var ul = ask.list;
    current.consult.forEach(function (c) {
      var li = el('li', 'feat');
      var id = 'c-' + current.id + '-' + c.id;
      var input = el('input');
      input.type = 'checkbox';
      input.id = id;
      input.checked = !!states[current.id].consult[c.id];
      input.addEventListener('change', function () {
        states[current.id].consult[c.id] = input.checked;
        update();
      });
      var main = el('div', 'feat-main');
      var label = el('label', 'feat-name', c.name);
      label.htmlFor = id;
      main.appendChild(label);
      main.appendChild(el('p', 'feat-desc', c.desc));
      var cost = el('div', 'feat-cost');
      cost.appendChild(el('span', 'feat-ask', '상담 후'));
      li.appendChild(input);
      li.appendChild(main);
      li.appendChild(cost);
      li.addEventListener('click', function (e) {
        if (!e.target.closest('input,label')) input.click();
      });
      ul.appendChild(li);
    });
    box.appendChild(ask.sec);
  }

  function isWindows() { return /Windows/.test(navigator.userAgent); }

  // changed: 방금 넣거나 뺀 항목 id(예시 그림 표시용)
  function update(changed) {
    var st = states[current.id];
    var r = compute(current, st.sel, data.vat);

    current.items.forEach(function (it) {
      var li = $('features').querySelector('.feat[data-id="' + it.id + '"]');
      var q = st.sel[it.id] || 0;
      li.classList.toggle('on', q > 0);
      li.querySelector('input').checked = q > 0;
      if (it.max) {
        li.querySelector('output').textContent = q + it.unit;
        li.querySelector('.minus').disabled = q <= 0;
        li.querySelector('.plus').disabled = q >= it.max;
      }
    });
    $('features').querySelectorAll('.fgroup-consult .feat').forEach(function (li) {
      li.classList.toggle('on', li.querySelector('input').checked);
    });

    $('features').querySelectorAll('input[name="platform"]').forEach(function (i) {
      i.checked = i.value === st.sel._platform;
    });
    $('features').querySelectorAll('.preset').forEach(function (b) {
      b.setAttribute('aria-pressed', String(samePreset(current, st.sel, find(current.presets, b.dataset.preset))));
    });

    var consult = consultList(current, st.consult);
    updateCategories(r);
    $('sum-type').textContent = typeLabel(current, st.sel);
    $('sum-total').textContent = money(r.supplyWon);
    $('sum-vat').textContent = money(r.totalWon);
    $('sum-days').textContent = '약 ' + r.days + '일';
    $('sum-extra').hidden = !consult.length;
    $('sum-extra').textContent = '+ 상담 후 견적 ' + consult.length + '건은 금액에 없습니다';
    $('sum-count').textContent = String(r.lines.length);

    var list = $('sum-list');
    list.textContent = '';
    groupLines(r.lines).forEach(function (g) {
      list.appendChild(sumGroup(g.name, g.lines.length + '개', money(g.sum * 10000), g.lines.map(function (l) {
        return [lineName(l), money(l.price * 10000)];
      })));
    });
    if (consult.length) {
      list.appendChild(sumGroup('상담 후 견적', consult.length + '건', '상담 후', consult.map(function (c) {
        return [c.name, '상담 후'];
      }), 'ask'));
    }

    $('bar-total').textContent = money(r.supplyWon);
    $('bar-days').textContent = '약 ' + r.days + '일';

    var subject = mailSubject(current, r);
    var href = mailto(data.email, subject, mailBody(data, current, st.sel, st.consult));
    var mail = $('mail');
    // 윈도우는 긴 메일 링크를 열지 못할 수 있다. 길면 달라진 것만 적고,
    // 그래도 길면 내역을 복사해 붙여 넣게 한다. (뒤에 붙는 유입 표시 여유 포함 1900자)
    var paste = false;
    if (isWindows() && href.length > 1900) {
      href = mailto(data.email, subject, compactBody(data, current, st.sel, st.consult));
      if (href.length > 1900) {
        paste = true;
        href = mailto(data.email, subject,
          '견적 계산기 구성으로 문의합니다.\n\n여기에 선택 내역을 붙여 넣어 주세요 (Ctrl+V).\n\n');
      }
    }
    // 상단 버튼도 같은 메일을 연다.
    [mail, $('mail-top')].forEach(function (a) {
      a.href = href;
      a.dataset.copyFirst = paste ? '1' : '';
    });
    renderPrint(r, consult);
    if (root.EstimatePreview) root.EstimatePreview.update(current, st.sel, money(r.supplyWon), changed);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var t = el('textarea', 'sr');
      t.value = text;
      document.body.appendChild(t);
      t.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      t.remove();
      ok ? resolve() : reject(new Error('copy failed'));
    });
  }

  function status(msg) { $('act-status').textContent = msg; }

  // 복사가 막힌 브라우저에서는 직접 골라 복사할 수 있게 내역을 펼친다.
  function showManual(text) {
    var t = $('manual');
    t.hidden = false;
    t.value = text;
    t.focus();
    t.select();
    status('자동 복사가 되지 않았습니다. 아래 내용을 직접 복사해 주세요.');
  }

  function currentText() {
    var st = states[current.id];
    return '따다소프트 예상 견적 (확정 금액 아님)\n\n' + summaryText(data, current, st.sel, st.consult);
  }

  function td(tr, text, cls) { tr.appendChild(el('td', cls, text)); }

  function renderPrint(r, consult) {
    $('p-type').textContent = typeLabel(current, states[current.id].sel);
    $('p-days').textContent = '약 ' + r.days + '일';
    $('p-total').textContent = money(r.supplyWon) + ' (부가세 별도)';
    var body = $('p-lines');
    body.textContent = '';
    groupLines(r.lines).forEach(function (g) {
      var head = el('tr', 'p-group');
      var th = el('th', null, g.name);
      th.colSpan = 2;
      head.appendChild(th);
      head.appendChild(el('th', 'num', money(g.sum * 10000)));
      body.appendChild(head);
      g.lines.forEach(function (l) {
        var tr = el('tr');
        td(tr, lineName(l));
        td(tr, l.desc, 'p-desc');
        td(tr, money(l.price * 10000), 'num');
        body.appendChild(tr);
      });
    });
    $('p-supply').textContent = money(r.supplyWon);
    $('p-vat').textContent = money(r.vatWon);
    $('p-sum').textContent = money(r.totalWon);
    $('p-consult').hidden = !consult.length;
    $('p-consult-list').textContent = consult.map(function (c) { return c.name; }).join(' / ');
  }

  function today() {
    var d = new Date();
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  renderTypes();
  renderFeatures();
  app.hidden = false;
  $('bar').hidden = false;
  update();
  $('p-date').textContent = today();

  $('reset').addEventListener('click', function () {
    states[current.id] = { sel: initial(current), consult: {} };
    renderFeatures();
    update();
    notify('처음 구성으로 되돌렸습니다.');
  });
  function copyBeforeMail(e) {
    var top = e.currentTarget.id === 'mail-top';
    if (!e.currentTarget.dataset.copyFirst) return;
    var text = currentText();
    var done = '선택 내역을 복사했습니다. 메일 본문에 붙여 넣어 주세요 (Ctrl+V).';
    copyText(text).then(function () {
      status(done);
      if (top) notify(done); // 상단에서는 합계 상자의 안내가 화면 밖일 수 있다.
    }, function () { showManual(text); });
  }
  $('mail').addEventListener('click', copyBeforeMail);
  $('mail-top').addEventListener('click', copyBeforeMail);
  $('copy').addEventListener('click', function () {
    var text = currentText();
    $('manual').hidden = true;
    copyText(text).then(function () { status('선택 내역을 복사했습니다.'); }, function () { showManual(text); });
  });
  $('print').addEventListener('click', function () { window.print(); });

  var title = document.title;
  window.addEventListener('beforeprint', function () {
    $('p-date').textContent = today();
    document.title = '따다소프트 예상 견적 ' + today();
  });
  window.addEventListener('afterprint', function () { document.title = title; });

  // 목록 아래에 더 볼 것이 있을 때만 흐림 표시를 붙인다.
  var sumList = $('sum-list');
  function markMore() {
    sumList.classList.toggle('more', sumList.scrollHeight - sumList.scrollTop - sumList.clientHeight > 4 && getComputedStyle(sumList).overflowY === 'auto');
  }
  sumList.addEventListener('scroll', markMore);
  window.addEventListener('resize', markMore);
  if ('ResizeObserver' in window) new ResizeObserver(markMore).observe(sumList);

  // 휴대폰: 합계 상자가 화면에 보이면 아래 합계 줄을 숨긴다.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      $('bar').classList.toggle('off', entries[0].isIntersecting);
    }, { threshold: 0.15 }).observe($('summary'));
  }
})(this);
