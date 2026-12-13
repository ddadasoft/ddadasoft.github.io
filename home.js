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
    n8: ['백업·오류 알림 설정', '서버 자동 백업과 오류가 나면 바로 알려 주는 알림을 설정합니다.', 99000],
    n9: ['웹 미니게임 제작', '브라우저에서 바로 하는 가벼운 게임을 기획 범위에 맞춰 만듭니다.', 99000],
    n10: ['Unity·Godot 게임 프로토타입', '핵심 재미를 확인할 수 있는 첫 플레이 버전을 만듭니다.', 79000],
    n11: ['게임 데이터·밸런스 도구', '수치표와 전투·성장 계산을 돌려 보는 시뮬레이터와 편집 도구를 만듭니다.', 39000],
    n12: ['실시간 채팅·알림 기능', '접속한 사람에게 바로 메시지와 알림이 가는 기능을 붙입니다.', 149000],
    n13: ['멀티플레이·소켓 서버', '여러 사람이 동시에 접속해 상태를 나누는 서버를 만듭니다.', 99000],
    n14: ['부하 테스트·병목 진단', '접속이 몰릴 때 어디서 느려지는지 재 보고 원인과 고칠 곳을 글로 정리합니다.', 49000],
    n15: ['크롬 확장 프로그램 제작', '브라우저에서 반복하는 일을 버튼 하나로 줄이는 확장을 만듭니다.', 79000],
    n16: ['공개 API 조회 웹 도구', '공개된 데이터를 불러와 검색·비교해 보여 주는 웹 화면을 만듭니다.', 79000],
    n17: ['MCP·AI 도구 서버', 'AI가 업무 도구와 데이터를 쓸 수 있게 연결하는 서버를 만듭니다.', 99000],
    n18: ['문자·메일 내역 자동 정리', '카드 문자나 메일 내역을 읽어 분류하고 장부에 자동으로 옮깁니다.', 39000],
    n19: ['가계부·회계 웹앱', '입력, 분류, 월별 집계를 한 화면에서 보는 장부 서비스를 만듭니다.', 149000],
    n20: ['전략 검증(백테스트) 도구', '과거 데이터로 규칙을 돌려 결과를 숫자와 그래프로 확인하는 도구입니다. 투자 판단은 고객이 합니다.', 119000],
    n21: ['가격·재고 모니터링 알림 봇', '정한 사이트의 가격과 재고를 주기적으로 확인해 바뀌면 알려 줍니다.', 39000],
    n22: ['자동매매 프로그램(실거래 연동)', '정한 규칙대로 거래소에 주문을 내는 프로그램을 만듭니다. 수익을 보장하지 않으며 거래 책임은 고객에게 있습니다.', 99000],
    n23: ['이미지 일괄 처리 프로그램', '수백 장의 이미지를 크기·형식·이름 규칙대로 한 번에 바꿉니다.', 19000],
    n24: ['AI 이미지 생성 자동화', '정해 둔 기준으로 이미지를 만들고 고르고 저장하는 과정을 자동으로 돌립니다.', 59000]
  };
  Object.keys(kExtra).forEach(function (k) { var e = kExtra[k]; kAll.push({ id: k, name: e[0], desc: e[1], price: e[2] }); });
  var kById = {}; kAll.forEach(function (x) { kById[x.id] = x; });
  kGroups = [
    { name: '홈페이지·랜딩', short: '소개·랜딩, 업체 중개 사이트', types: ['site', 'broker'], ids: ['857114', '857021', '857008', '860226', '857177'] },
    { name: '쇼핑몰·결제', short: '쇼핑몰 제작·이관, 결제 연동', types: ['shop'], ids: ['856327', '860209', '878318', '860215', '860218', 'n1', 'n2'] },
    { name: '웹 서비스·관리자', short: '관리자, 업무 시스템, 서비스 출시', types: ['admin'], ids: ['857057', '860088', '856347', 'n3', 'n4'] },
    { name: '모바일·데스크톱 앱', short: '아이폰 앱, 웹사이트 앱 출시', types: ['app'], ids: ['856342', '856992', '857090', 'n5'] },
    { name: '자동화·AI·데이터', short: '반복 업무, 챗봇, 데이터 수집', types: ['auto'], ids: ['856338', '857101', '860219', '857135', '857190', '860224', '857076', 'n6', 'n7'] },
    { name: '서버·검색·분석', short: '배포, 보안 연결, 검색·통계 설정', types: [], ids: ['857152', '889355', '860223', '860225', 'n8'] },
    { name: '게임·인터랙티브', short: '웹 게임, 프로토타입, 수치 도구', types: [], ids: ['n9', 'n10', 'n11'] },
    { name: '실시간·대규모 서버', short: '채팅·알림, 동시 접속, 성능', types: [], ids: ['n12', 'n13', 'n14'] },
    { name: '확장 프로그램·개발 도구', short: '크롬 확장, 조회 도구, AI 연결', types: [], ids: ['n15', 'n16', 'n17'] },
    { name: '금융·회계 데이터', short: '내역 정리, 가계부, 장부', types: [], ids: ['n18', 'n19'] },
    { name: '분석·자동매매 도구', short: '백테스트, 모니터링, 자동 거래', types: [], ids: ['n20', 'n21', 'n22'] },
    { name: 'AI·이미지 콘텐츠 도구', short: '이미지 일괄 처리, AI 생성', types: [], ids: ['n23', 'n24'] }
  ].map(function (g) { g.items = g.ids.map(function (i) { return kById[i]; }).filter(Boolean); return g; });
  var ICON = [
    '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 9h18M8 21h8"/>',
    '<path d="M3 4h2l2 11h11l2-8H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 13h8M8 16h5"/>',
    '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    '<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/>',
    '<rect x="2.5" y="8" width="19" height="9" rx="4.5"/><path d="M8 10.5v4M6 12.5h4M16 11.5h.01M18 13.5h.01"/>',
    '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    '<path d="M9 3h6v4a2 2 0 0 0 2 2h4v6h-4a2 2 0 0 0-2 2v4H9v-4a2 2 0 0 0-2-2H3V9h4a2 2 0 0 0 2-2z"/>',
    '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
    '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>'
  ];
  function icon(i) { return '<svg class="ci" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICON[i] || ICON[0]) + '</svg>'; }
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
  var kFocus = null, svPv = root.ServicePreview || null, svLoading = false;
  function loadSv() {
    if (svPv || svLoading) return; svLoading = true;
    var sc = document.createElement('script'); sc.src = 'service-preview.js?v=2a1628e1';
    sc.onload = function () { svPv = root.ServicePreview; if (svPv && kMode) render(); };
    document.head.appendChild(sc);
  }
  function kFocusId() {
    var g = kGroups[kCat], ids = g.items.map(function (x) { return x.id; });
    if (kFocus && kById[kFocus] && ids.indexOf(kFocus) > -1) return kFocus;
    var sel = ids.filter(function (i) { return kSel[i]; })[0];
    return sel || ids[0];
  }
  function kPvHtml(id) {
    var x = kById[id], res = svPv && x ? svPv.render(id, '') : null;
    if (!x) return '';
    return '<p class="lab2">예시 화면</p><p class="pvc" id="svc">' + (res ? '<b>' + esc(x.name) + '</b> · ' + esc(res.scene) : esc(x.name)) + '</p><div class="pvb svp" id="svs">' + (res ? res.svg : '') + '</div><p class="pvn">예시 그림이며 실제 디자인은 달라집니다. 항목에 올리거나 누르면 그림이 바뀝니다.</p>';
  }
  function renderK() {
    loadSv();
    var p = kPicked(), n = p.length;
    var cats = [kGroups[kCat]].map(function (g) {
      return '<div class="cg"><h3>' + esc(g.name) + '</h3>' + g.items.map(function (x) {
        var on = !!kSel[x.id];
        return '<div class="it kit' + (on ? ' on' : '') + (kFocusId() === x.id ? ' fx' : '') + '" data-kid="' + x.id + '"><label class="tx"><b>' + esc(x.name) + '</b><small>' + esc(x.desc) + '</small></label>' +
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
      '<aside class="cr"><div class="box svbox" id="svbox">' + kPvHtml(kFocusId()) + '</div><div class="box"><p class="lab">개별 서비스 · ' + n + '개 선택</p><p class="tot"><b id="tot">' + (kSum() / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '</b><span>만원~</span></p>' +
      '<p class="vat">시작가 합계 · 범위에 따라 달라집니다</p><ul class="ln">' + (lines || '<li><span>왼쪽에서 서비스를 고르면 여기에 쌓입니다</span></li>') + '</ul>' +
      (n ? '<a class="send" id="send" href="' + href + '">선택한 서비스를 메일로 보내기</a>' : '<span class="send off" id="send">서비스를 먼저 고르세요</span>') +
      '<div class="cact"><button type="button" id="kcp">복사</button><button type="button" id="kclr">모두 해제</button></div>' +
      '<p class="fine">선택 내용을 메일로 보내 상담받을 수 있습니다. 선택 내용은 이 화면 안에서만 계산되고 어디에도 저장되지 않습니다.</p></div></aside></div>';
  }
  function tabsHtml() {
    return kGroups.map(function (g, i) {
      var c = g.items.filter(function (x) { return kSel[x.id]; }).length;
      return '<button type="button" role="tab" class="ct" aria-selected="' + (kCat === i) + '" data-root="' + i + '">' + icon(i) + '<b>' + esc(g.name) + (c ? ' <i class="kc">' + c + '</i>' : '') + '</b><span>' + esc(g.short) + '</span></button>';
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
    var sc = document.createElement('script'); sc.src = 'estimate-preview.js?v=e6a88178';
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
    if (c.dataset.k) { kSel[c.dataset.k] = c.checked; kFocus = c.dataset.k; render(); var f = host.querySelector('[data-k="' + c.dataset.k + '"]'); f && f.focus(); return; }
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
  function kShow(id, sticky) {
    var b = $('#svbox'); if (!b || !id) return;
    if (sticky) kFocus = id;
    b.innerHTML = kPvHtml(id);
    [].forEach.call(host.querySelectorAll('.kit'), function (r) { r.classList.toggle('fx', r.dataset.kid === id); });
  }
  host.addEventListener('mouseover', function (e) { var r = kMode && e.target.closest && e.target.closest('.kit'); if (r && r.dataset.kid && !r.contains(e.relatedTarget)) kShow(r.dataset.kid, false); });
  host.addEventListener('mouseout', function (e) { var r = kMode && e.target.closest && e.target.closest('.kit'); if (r && !r.contains(e.relatedTarget)) kShow(kFocusId(), false); });
  host.addEventListener('click', function (e) { var r = kMode && e.target.closest && e.target.closest('.kit'); if (r && r.dataset.kid && !e.target.closest('input')) kShow(r.dataset.kid, true); });
  host.addEventListener('focusin', function (e) { var r = kMode && e.target.closest && e.target.closest('.kit'); if (r && r.dataset.kid) kShow(r.dataset.kid, true); });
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
