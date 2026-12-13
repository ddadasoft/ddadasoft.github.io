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
  root.ESTCORE = core;
  var data = root.ESTIMATE_DATA, host = document.getElementById('mcalc');
  if (!data || !host) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var states = {}, current = data.types[0];
  data.types.forEach(function (t) { states[t.id] = initial(t); });
  var won = function (n) { return n.toLocaleString('ko-KR') + '원'; };
  // 개별 서비스(분야별 항목): 아래 '크몽 서비스' 목록(#services)에서 읽어 와 한 곳만 고치면 되게 한다.
  var kGroups = [].map.call(document.querySelectorAll('#services .svc-group'), function (g) {
    var h = g.querySelector('h3'), cnt = h && h.querySelector('.cnt'), d = g.querySelector('header p');
    return {
      name: h ? h.textContent.replace(cnt ? cnt.textContent : '', '').trim() : '', desc: d ? d.textContent.trim() : '',
      items: [].map.call(g.querySelectorAll('a.svc'), function (a) {
        var q = function (x) { var e = a.querySelector(x); return e ? e.textContent.trim() : ''; };
        return { id: a.dataset.gig, name: q('.svc-name'), desc: q('.svc-desc'), price: +a.dataset.price || 0, href: a.href, start: q('.start'), build: q('.build') };
      })
    };
  }).filter(function (g) { return g.items.length; });
  var kAll = []; kGroups.forEach(function (g) { kAll = kAll.concat(g.items); });
  // 루트 카테고리: 목적 기준 6개. 각 루트에 '새로 만들기'(유형 계산)와 '필요한 일만 맡기기'(개별 서비스)가 함께 들어간다.
  // n1~n8은 계산기에서 먼저 받는 개별 서비스(크몽 공개 시세를 보고 정한 시작가).
  var kExtra = {
    n1: ['상품 엑셀 일괄 등록·수정', '엑셀 한 장으로 상품·옵션·가격을 한 번에 올리고 고치는 도구를 만듭니다.', 39000],
    n2: ['주문·배송 알림 자동 발송', '주문과 배송 상태가 바뀌면 고객에게 문자·알림톡이 자동으로 나가게 합니다.', 59000],
    n3: ['회원가입·로그인 추가', '이메일·소셜 로그인과 회원 정보 화면을 기존 사이트에 붙입니다.', 150000],
    n4: ['외부 서비스 연동 1건', '결제·지도·문자 같은 외부 서비스 한 가지를 사이트에 연결합니다.', 190000],
    n5: ['앱스토어 심사·출시 대행', '앱 등록 정보, 심사 제출, 반려 사유 대응까지 출시를 대신 진행합니다.', 89000],
    n6: ['구글 시트 자동화', '구글 시트의 반복 입력·정리·알림을 자동으로 돌게 만듭니다.', 29000],
    n7: ['슬랙·카카오 알림 봇', '정한 일이 생기면 슬랙·카카오톡으로 알려 주는 봇을 만듭니다.', 49000],
    n8: ['백업·오류 알림 설정', '서버 자동 백업과 오류가 나면 바로 알려 주는 알림을 설정합니다.', 99000]
  };
  Object.keys(kExtra).forEach(function (k) { var e = kExtra[k]; kAll.push({ id: k, name: e[0], desc: e[1], price: e[2] }); });
  var kById = {}; kAll.forEach(function (x) { kById[x.id] = x; });
  kGroups = [
    { name: '홈페이지·랜딩', short: '소개·랜딩, 업체 중개 사이트', types: ['site', 'broker'], ids: ['857114', '857021', '857008', '860226', '857177'] },
    { name: '쇼핑몰·결제', short: '쇼핑몰 제작·이관, 결제 연동', types: ['shop'], ids: ['856327', '860209', '878318', '860215', '860218', 'n1', 'n2'] },
    { name: '웹 서비스·관리자', short: '관리자, 업무 시스템, 서비스 출시', types: ['admin'], ids: ['857057', '860088', '856347', 'n3', 'n4'] },
    { name: '모바일·데스크톱 앱', short: '아이폰 앱, 웹사이트 앱 출시', types: ['app'], ids: ['856342', '856992', '857090', 'n5'] },
    { name: '자동화·AI·데이터', short: '반복 업무, 챗봇, 데이터 수집', types: ['auto'], ids: ['856338', '857101', '860219', '857135', '857190', '860224', '857076', 'n6', 'n7'] },
    { name: '서버·검색·분석', short: '배포, 보안 연결, 검색·통계 설정', types: [], ids: ['857152', '889355', '860223', '860225', 'n8'] }
  ].map(function (g) { g.items = g.ids.map(function (i) { return kById[i]; }).filter(Boolean); return g; });
  function rootOf(tid) { for (var i = 0; i < kGroups.length; i++) if (kGroups[i].types.indexOf(tid) > -1) return i; return 0; }
  var kMode = false, kSel = {}, kCat = 0;
  var rtab = 'pv', pview = 0, focusId = null, openGroups = {}, pvCore = root.EstimatePreviewCore || null, pvLoading = false;
  function kPicked() { return kAll.filter(function (x) { return kSel[x.id]; }); }
  function kSum() { return kPicked().reduce(function (a, x) { return a + x.price; }, 0); }
  function kText() {
    var p = kPicked();
    return ['[선택한 서비스] ' + p.length + '개 · 시작가 합계 ' + won(kSum()) + ' (가장 작은 범위 기준)', ''].concat(p.map(function (x) {
      return '- ' + x.name + ': ' + won(x.price) + '~';
    })).join('\n');
  }
  function renderK() {
    var p = kPicked(), n = p.length;
    var cats = [kGroups[kCat]].map(function (g) {
      return '<div class="cg"><h3>' + esc(g.name) + '</h3>' + g.items.map(function (x) {
        var on = !!kSel[x.id];
        return '<div class="it kit' + (on ? ' on' : '') + '"><label class="tx"><b>' + esc(x.name) + '</b><small>' + esc(x.desc) + '</small></label>' +
          '<span class="pr">' + x.price.toLocaleString('ko-KR') + '원~</span>' +
          '<input type="checkbox" ' + (on ? 'checked ' : '') + 'data-k="' + x.id + '" aria-label="' + esc(x.name) + '"></div>';
      }).join('') + '</div>';
    }).join('');
    var lines = p.map(function (x) { return '<li><span>' + esc(x.name) + '</span><span>' + x.price.toLocaleString('ko-KR') + '원~</span></li>'; }).join('');
    var href = n ? mailto(data.email, '[견적 요청] 개별 서비스 ' + n + '개 · 시작가 합계 ' + won(kSum()),
      '안녕하세요. 견적 계산기에서 고른 서비스로 문의합니다.\n\n' + kText() + '\n\n[원하는 일정] \n\n[참고 사이트·자료] \n') : '';
    host.innerHTML = '<div class="ctabs" role="tablist" aria-label="목적">' + tabsHtml() + '</div>' + subHtml() +
      '<div class="cbody"><div class="cl"><p class="cs">' + esc(kGroups[kCat].name) + '에서 필요한 일을 고르세요</p><p class="kn">필요한 일만 하나씩 골라 보세요. 가격은 가장 작은 범위의 시작가이고, 실제 금액은 범위를 정한 뒤 글로 확정합니다.</p>' +
      cats + (kGroups.length > 1 ? '<p class="kn kmore">다른 분야의 항목도 위 탭에서 함께 고를 수 있습니다. 고른 항목은 오른쪽에 모입니다.</p>' : '') + '</div>' +
      '<aside class="cr"><div class="box"><p class="lab">개별 서비스 · ' + n + '개 선택</p><p class="tot"><b id="tot">' + (kSum() / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '</b><span>만원~</span></p>' +
      '<p class="vat">시작가 합계 · 범위에 따라 달라집니다</p><ul class="ln">' + (lines || '<li><span>왼쪽에서 서비스를 고르면 여기에 쌓입니다</span></li>') + '</ul>' +
      (n ? '<a class="send" id="send" href="' + href + '">선택한 서비스를 메일로 보내기</a>' : '<span class="send off" id="send">서비스를 먼저 고르세요</span>') +
      '<div class="cact"><button type="button" id="kcp">복사</button><button type="button" id="kclr">모두 해제</button></div>' +
      '<p class="fine">선택 내용을 메일로 보내 상담받을 수 있습니다. 선택 내용은 이 화면 안에서만 계산되고 어디에도 저장되지 않습니다.</p></div></aside></div>';
  }
  function tabsHtml() {
    return kGroups.map(function (g, i) {
      var c = g.items.filter(function (x) { return kSel[x.id]; }).length;
      return '<button type="button" role="tab" class="ct" aria-selected="' + (kCat === i) + '" data-root="' + i + '"><b>' + esc(g.name) + (c ? ' <i class="kc">' + c + '</i>' : '') + '</b><span>' + esc(g.short) + '</span></button>';
    }).join('');
  }
  function subHtml() {
    var g = kGroups[kCat], c = g.items.filter(function (x) { return kSel[x.id]; }).length;
    var h = g.types.map(function (id) {
      var t = data.types.filter(function (x) { return x.id === id; })[0];
      return '<button type="button" class="cpc s" aria-pressed="' + (!kMode && current.id === id) + '" data-t="' + id + '">새로 만들기 · ' + esc(t.name) + '</button>';
    }).join('');
    h += '<button type="button" class="cpc s" aria-pressed="' + (kMode || !g.types.length) + '" data-t="kmong" data-kc="' + kCat + '">필요한 일만 맡기기 · ' + g.items.length + '개' + (c ? ' (' + c + ' 선택)' : '') + '</button>';
    return '<div class="plat subnav" role="group" aria-label="진행 방식">' + h + '</div>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function render() {
    if (kMode) { renderK.i = 0; return renderK(); }
    var sel = states[current.id], r = compute(current, sel, data.vat);
    var tabs = tabsHtml();
    var pre = current.presets.map(function (p) {
      return '<button type="button" class="cpc" aria-pressed="' + samePreset(current, sel, p) + '" data-p="' + p.id + '"><b>' + esc(p.name) + '</b><span>' + esc(p.desc) + '</span></button>';
    }).join('');
    var plat = current.platforms ? '<div class="plat" role="group" aria-label="기기">' + current.platforms.map(function (p) {
      return '<button type="button" class="cpc s" aria-pressed="' + (sel._platform === p.id) + '" data-pl="' + p.id + '">' + esc(p.name) + '</button>';
    }).join('') + '</div>' : '';
    var cats = categories(current).map(function (c) {
      return '<div class="cg"><h3>' + esc(c.name) + '</h3>' + c.items.map(function (it) {
        var q = sel[it.id] || 0, locked = it.group === 'need';
        var ctl = it.max
          ? '<span class="qty"><button type="button" aria-label="줄이기" data-m="' + it.id + '">−</button><output>' + q + it.unit + '</output><button type="button" aria-label="늘리기" data-a="' + it.id + '">+</button></span>'
          : '<input type="checkbox" ' + (q ? 'checked ' : '') + (locked ? 'disabled ' : '') + 'data-c="' + it.id + '" aria-label="' + esc(it.name) + '">';
        return '<label class="it' + (q ? ' on' : '') + '"><span class="tx"><b>' + esc(it.name) + (locked ? ' <i>필수</i>' : '') + '</b><small>' + esc(it.desc) + '</small></span><span class="pr">' + (it.price * (it.max ? 1 : 1)) + '만' + (it.max ? '/' + it.unit : '') + '</span>' + ctl + '</label>';
      }).join('') + '</div>';
    }).join('');
    var send = '<a class="send" id="send" href="' + mailto(data.email, mailSubject(current, r), mailBody(data, current, sel, {})) + '">이 견적을 메일로 보내기</a>' +
      '<div class="cact"><button type="button" id="cp">복사</button><button type="button" onclick="print()">인쇄·PDF</button></div>';
    var panel = (pvCore ? pvPanel(sel) : '') + '<p class="lab2">추가한 항목</p>' + sumPanel(r);
    var head = pvCore
      ? '<p class="lab">예상 견적 · ' + esc(current.name) + '</p><p class="tot s"><b id="tot">' + r.supply + '</b><span>만원</span><em>약 ' + r.days + '일 · 부가세 별도</em></p>'
      : '<p class="lab">예상 견적 · ' + esc(current.name) + '</p><p class="tot"><b id="tot">' + r.supply + '</b><span>만원</span></p><p class="vat">부가세 별도 · 포함 ' + won(r.totalWon) + '</p><p class="dys">예상 작업일 약 <b>' + r.days + '일</b></p>';
    var rt = '<div class="rt" role="group" aria-label="오른쪽 보기"><button type="button" data-rt="sum" aria-pressed="' + (rtab === 'sum') + '">고른 항목</button><button type="button" data-rt="pv" aria-pressed="' + (rtab === 'pv') + '">예시 화면</button></div>';
    host.innerHTML =
      '<div class="ctabs" role="tablist" aria-label="목적">' + tabs + '</div>' + subHtml() +
      '<div class="cbody"><div class="cl"><p class="cs">1. 가까운 구성을 고르세요</p><div class="presets">' + pre + '</div>' + plat +
      '<p class="cs">2. 기능을 넣고 빼 보세요</p>' + cats + '</div>' +
      '<aside class="cr"><div class="box">' + head + send + panel +
      '<p class="fine">메일 앱이 열리면 보내기만 누르세요. 선택 내용은 이 화면 안에서만 계산되고 어디에도 저장되지 않습니다. 확정 금액이 아닌 예상 견적입니다.</p></div></aside></div>';
    fitSticky(); decorate();
  }
  // 오른쪽 상자가 화면보다 길면 따라다니지 않고 흐름대로 둔다(상자 안에서 따로 스크롤하지 않기 위해).
  function fitSticky() {
    var cr = host.querySelector('.cr'), bx = cr && cr.querySelector('.box'); if (!bx) return;
    cr.classList.toggle('tall', bx.offsetHeight > innerHeight - 100);
  }
  addEventListener('resize', fitSticky);
  // 고른 항목: 분야별로 접어서 보여 준다. 목록 안에서 따로 스크롤하지 않는다.
  function sumPanel(r) {
    if (!r.lines.length) return '<p class="empty">왼쪽에서 기능을 고르면 여기에 쌓입니다.</p>';
    return '<div class="grp">' + groupLines(r.lines).map(function (g) {
      var key = current.id + ':' + g.name, open = openGroups[key] !== false;
      return '<details' + (open ? ' open' : '') + ' data-g="' + esc(key) + '"><summary><span>' + esc(g.name) + ' <i>' + g.lines.length + '</i></span><b>' + g.sum + '만</b></summary><ul>' +
        g.lines.map(function (l) { return '<li><span>' + esc(lineName(l)) + '</span><span>' + l.price + '만</span></li>'; }).join('') + '</ul></details>';
    }).join('') + '</div>';
  }
  function pvPanel(sel) {
    var V = pvCore.VIEWS[current.id], hidden = pvCore.HIDDEN[current.id].filter(function (id) { return sel[id]; });
    var res = pvCore.render(current, pview, sel, focusId);
    return '<div class="pvhd"><p class="lab2">예시 화면</p><div class="pvt" role="group" aria-label="볼 화면">' + V.map(function (n, i) { return '<button type="button" data-pv="' + i + '" aria-pressed="' + (i === pview) + '">' + esc(n) + '</button>'; }).join('') + '</div></div>' +
      '<p class="pvc" id="pvc" aria-live="polite">' + capHtml(focusId, sel, res.parts) + '</p><div class="pvb" id="pvs">' + res.svg + '<div class="pvtip" id="pvtip" hidden></div></div>' +
      (hidden.length ? '<p class="pvh">화면 밖 작업: ' + hidden.map(function (id) { return esc(current.items.filter(function (x) { return x.id === id; })[0].name); }).join(', ') + '</p>' : '') +
      '<p class="pvn">그림의 조각에 올리거나 누르면 어떤 항목인지 알려 드립니다. 예시 그림이며 실제 디자인은 달라집니다. <button type="button" data-zoom="1" class="pvz-open">크게 보기</button></p>';
  }
  function itemOf(id) { return current.items.filter(function (x) { return x.id === id; })[0]; }
  function priceOf(it) { return it.price + '만원' + (it.max ? '/' + it.unit : ''); }
  // 안내 문장: 조각에 올렸을 때(hover)와 눌러 골랐을 때(act)
  function capHtml(id, sel, parts, hover) {
    if (!id) return '기능을 넣거나 빼면 그림에 바로 반영됩니다. 그림의 조각을 눌러 보세요.';
    var it = itemOf(id); if (!it) return '';
    var on = !!sel[id], where = on && parts && parts.indexOf(id) === -1 ? ' 화면 밖 작업입니다.' : '';
    var head = '<b>' + esc(it.name) + '</b> · ' + priceOf(it) + (on ? '' : ' · 지금은 뺐습니다');
    if (hover) return head + ' — ' + esc(it.desc) + ' (눌러서 선택)';
    var act = !on ? '' : it.group === 'need' ? ' <em>필수 항목이라 뺄 수 없습니다.</em>' : ' <button type="button" class="pvx" data-pvx="' + id + '">이 항목 빼기</button>';
    return head + ' — ' + esc(it.desc) + where + act;
  }
  function flashItem(id) {
    var f = host.querySelector('[data-c="' + id + '"],[data-a="' + id + '"]'), row = f && f.closest('.it'); if (!row) return;
    row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash');
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function decorate() {
    [].forEach.call(host.querySelectorAll('.pv-part'), function (g) {
      var it = itemOf(g.getAttribute('data-feat')); if (!it) return;
      g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
      g.setAttribute('aria-label', it.name + ', ' + priceOf(it) + '. 눌러서 선택');
    });
  }
  function loadPv() {
    if (pvCore || pvLoading) return; pvLoading = true;
    var sc = document.createElement('script'); sc.src = 'estimate-preview.js?v=20261213-3';
    sc.onload = function () { pvCore = root.EstimatePreviewCore; if (pvCore && !kMode) render(); };
    document.head.appendChild(sc);
  }
  var tot0 = null;
  function pickPart(g, kb) {
    focusId = g.getAttribute('data-feat'); var id = focusId; render(); flashItem(id);
    if (kb) { var n = host.querySelector('.pv-part[data-feat="' + id + '"]'); n && n.focus(); }
  }
  host.addEventListener('click', function (e) {
    var g = e.target.closest('.pv-part'); if (g) { pickPart(g); return; }
    var b = e.target.closest('button'); if (!b) return;
    var sel = states[current.id];
    if (b.dataset.pvx) { focusId = b.dataset.pvx; states[current.id] = setQty(current, sel, b.dataset.pvx, 0).sel; render(); var t0 = $('#tot'); if (t0) t0.classList.add('pop'); return; }
    if (b.dataset.rt) { rtab = b.dataset.rt; if (rtab === 'pv') loadPv(); render(); return; }
    if (b.dataset.pv) { pview = +b.dataset.pv; render(); return; }
    if (b.dataset.zoom) { zoomPv(); return; }
    if (b.id === 'kcp') { navigator.clipboard && navigator.clipboard.writeText(kText()).then(function () { b.textContent = '복사됨'; }); return; }
    if (b.id === 'kclr') { kSel = {}; render(); return; }
    if (b.dataset.root) {
      kCat = +b.dataset.root || 0; var gt = kGroups[kCat].types;
      if (!gt.length) kMode = true; else { kMode = false; pview = 0; focusId = null; if (gt.indexOf(current.id) < 0) current = data.types.filter(function (t) { return t.id === gt[0]; })[0]; }
    }
    else if (b.dataset.t === 'kmong') { kMode = true; kCat = +b.dataset.kc || 0; }
    else if (b.dataset.t) { kMode = false; pview = 0; focusId = null; current = data.types.filter(function (t) { return t.id === b.dataset.t; })[0]; kCat = rootOf(current.id); }
    else if (b.dataset.p) { states[current.id] = presetSel(current, current.presets.filter(function (p) { return p.id === b.dataset.p; })[0]); }
    else if (b.dataset.pl) { sel._platform = b.dataset.pl; }
    else if (b.dataset.a || b.dataset.m) {
      var id = b.dataset.a || b.dataset.m; focusId = id; var it = current.items.filter(function (x) { return x.id === id; })[0];
      var q = (sel[id] || 0) + (b.dataset.a ? 1 : -1); states[current.id] = setQty(current, sel, id, Math.max(0, Math.min(it.max, q))).sel;
    } else if (b.id === 'cp') {
      var r = compute(current, sel, data.vat);
      navigator.clipboard && navigator.clipboard.writeText(summaryText(data, current, sel, {})).then(function () { b.textContent = '복사됨'; });
      return;
    } else return;
    render();
    var t = $('#tot'); if (t) { t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); }
  });
  host.addEventListener('change', function (e) {
    var c = e.target;
    if (c.dataset.k) { kSel[c.dataset.k] = c.checked; render(); var f = host.querySelector('[data-k="' + c.dataset.k + '"]'); f && f.focus(); return; }
    if (!c.dataset.c) return;
    focusId = c.dataset.c; states[current.id] = setQty(current, states[current.id], c.dataset.c, c.checked ? 1 : 0).sel; render();
    var t = $('#tot'); if (t) t.classList.add('pop');
  });
  host.addEventListener('keydown', function (e) {
    var g = e.target.closest && e.target.closest('.pv-part');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickPart(g, true); }
  });
  function hov(g, on, ev) {
    var sel = states[current.id], c = $('#pvc'), tip = $('#pvtip'), box = $('#pvs'); if (!c) return;
    g.classList.toggle('is-hov', on);
    if (on) {
      var id = g.getAttribute('data-feat'), it = itemOf(id);
      c.innerHTML = capHtml(id, sel, null, true);
      if (tip && it) { tip.textContent = it.name + ' · ' + priceOf(it); tip.hidden = false; moveTip(ev); }
    } else { c.innerHTML = capHtml(focusId, sel, null); if (tip) tip.hidden = true; }
  }
  function moveTip(ev) {
    var tip = $('#pvtip'), box = $('#pvs'); if (!tip || tip.hidden || !box || !ev) return;
    var r = box.getBoundingClientRect(), x = ev.clientX ? ev.clientX - r.left : r.width / 2, y = ev.clientY ? ev.clientY - r.top : 20;
    tip.style.left = Math.max(4, Math.min(r.width - tip.offsetWidth - 4, x + 12)) + 'px'; tip.style.top = Math.max(2, y - 34) + 'px';
  }
  host.addEventListener('mouseover', function (e) { var g = e.target.closest('.pv-part'); if (g && !g.contains(e.relatedTarget)) hov(g, true, e); });
  host.addEventListener('mouseout', function (e) { var g = e.target.closest('.pv-part'); if (g && !g.contains(e.relatedTarget)) hov(g, false); });
  host.addEventListener('mousemove', function (e) { if (e.target.closest('.pv-part')) moveTip(e); });
  host.addEventListener('focusin', function (e) { var g = e.target.closest && e.target.closest('.pv-part'); if (g) hov(g, true); });
  host.addEventListener('focusout', function (e) { var g = e.target.closest && e.target.closest('.pv-part'); if (g) hov(g, false); });
  host.addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.g) openGroups[d.dataset.g] = d.open; }, true);
  function zoomPv() {
    var dlg = document.getElementById('pvz');
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'pvz'; dlg.setAttribute('aria-label', '예시 그림');
      dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
      document.body.appendChild(dlg);
    }
    var res = pvCore.render(current, pview, states[current.id], focusId);
    dlg.innerHTML = '<div class="pvz-in pvb"><button type="button" data-close="1" class="pvz-x">닫기</button>' + res.svg + '<p class="pvn">예시 그림이며 실제 디자인은 달라집니다.</p></div>';
    dlg.showModal();
  }
  render();
  if ('IntersectionObserver' in window) {
    var pio = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { loadPv(); pio.disconnect(); } }, { rootMargin: '600px 0px' });
    pio.observe(host);
  }
})(this);

/* 스크롤 효과. 없어도 모든 내용이 보인다. */
(function(){
var d=document,de=d.documentElement,rm=matchMedia('(prefers-reduced-motion:reduce)').matches;
if(!('IntersectionObserver' in window))return;
de.classList.add('hx');
var sel='.sec-head,.story li,.case-grid>*,.nums,.admin-strip,.pcards li,.faq details,.route';
[].forEach.call(d.querySelectorAll(sel),function(el,i){if(el.closest('.rv'))return;el.classList.add('rv');el.style.setProperty('--d',((i%4)*0.08)+'s')});
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.12,rootMargin:'0px 0px -6% 0px'});
[].forEach.call(d.querySelectorAll('.rv'),function(el){io.observe(el)});
if(/[?&]all/.test(location.search)){[].forEach.call(d.querySelectorAll('.rv'),function(e){e.classList.add('in')});de.classList.add('all')}
function count(dd){var t=dd.firstChild;if(!t||t.nodeType!==3||rm)return;var n=parseInt(t.nodeValue,10);if(!n)return;var t0=performance.now();(function f(t1){var p=Math.min(1,(t1-t0)/1200),e=1-Math.pow(1-p,3);t.nodeValue=Math.round(n*e);if(p<1)requestAnimationFrame(f)})(t0)}
var nums=d.querySelector('.nums');if(nums){var oc=new IntersectionObserver(function(es){if(es[0].isIntersecting){[].forEach.call(nums.querySelectorAll('dd'),count);oc.disconnect()}},{threshold:.6});oc.observe(nums)}
var shot=d.querySelector('.case-grid .shot');if(shot)shot.classList.add('zoom');
var prog=d.querySelector('.prog'),top=d.querySelector('.top'),fig=d.querySelector('.hero .hv-browser'),zoom=shot,
ss=d.querySelector('.ss-track'),items=[].slice.call(d.querySelectorAll('.ss-list li')),imgs=[].slice.call(d.querySelectorAll('.ss-frame img')),last=-1,tick=false;
function upd(){tick=false;var y=scrollY,h=de.scrollHeight-innerHeight;
 if(prog)prog.style.setProperty('--sp',h>0?y/h:0);if(top)top.classList.toggle('sc',y>8);
 if(!rm){
  if(fig)fig.style.setProperty('--hp',Math.min(1,y/500));
  if(zoom){var r=zoom.getBoundingClientRect(),p=1-Math.max(0,Math.min(1,(r.top-innerHeight*.25)/(innerHeight*.6)));zoom.style.setProperty('--zp',p)}
 }
 if(ss&&innerWidth>900){var r2=ss.getBoundingClientRect(),p2=Math.max(0,Math.min(.999,-r2.top/(r2.height-innerHeight))),i=Math.min(2,Math.floor(p2*3));
  if(i!==last){last=i;items.forEach(function(el,k){el.classList.toggle('on',k===i)});imgs.forEach(function(el,k){el.classList.toggle('on',k===i)})}}
}
function req(){if(!tick){tick=true;requestAnimationFrame(upd)}}
addEventListener('scroll',req,{passive:true});addEventListener('resize',req);upd();
})();
