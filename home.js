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
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function render() {
    var sel = states[current.id], r = compute(current, sel, data.vat);
    var tabs = data.types.map(function (t) {
      return '<button type="button" role="tab" class="ct" aria-selected="' + (t.id === current.id) + '" data-t="' + t.id + '"><b>' + esc(t.name) + '</b><span>' + esc(t.short) + '</span></button>';
    }).join('');
    var pre = current.presets.map(function (p) {
      return '<button type="button" class="cpc" aria-pressed="' + samePreset(current, sel, p) + '" data-p="' + p.id + '"><b>' + esc(p.name) + '</b><span>' + esc(p.desc) + '</span></button>';
    }).join('');
    var plat = current.platforms ? '<div class="plat" role="group" aria-label="기기">' + current.platforms.map(function (p) {
      return '<button type="button" class="cpc s" aria-pressed="' + (sel._platform === p.id) + '" data-pl="' + p.id + '">' + esc(p.name) + '</button>';
    }).join('') + '</div>' : '';
    var cats = categories(current).map(function (c) {
      return '<div class="cg"><h4>' + esc(c.name) + '</h4>' + c.items.map(function (it) {
        var q = sel[it.id] || 0, locked = it.group === 'need';
        var ctl = it.max
          ? '<span class="qty"><button type="button" aria-label="줄이기" data-m="' + it.id + '">−</button><output>' + q + it.unit + '</output><button type="button" aria-label="늘리기" data-a="' + it.id + '">+</button></span>'
          : '<input type="checkbox" ' + (q ? 'checked ' : '') + (locked ? 'disabled ' : '') + 'data-c="' + it.id + '" aria-label="' + esc(it.name) + '">';
        return '<label class="it' + (q ? ' on' : '') + '"><span class="tx"><b>' + esc(it.name) + (locked ? ' <i>필수</i>' : '') + '</b><small>' + esc(it.desc) + '</small></span><span class="pr">' + (it.price * (it.max ? 1 : 1)) + '만' + (it.max ? '/' + it.unit : '') + '</span>' + ctl + '</label>';
      }).join('') + '</div>';
    }).join('');
    var lines = r.lines.map(function (l) { return '<li><span>' + esc(lineName(l)) + '</span><span>' + l.price + '만</span></li>'; }).join('');
    host.innerHTML =
      '<div class="ctabs" role="tablist" aria-label="만들 것">' + tabs + '</div>' +
      '<div class="cbody"><div class="cl"><p class="cs">1. 가까운 구성을 고르세요</p><div class="presets">' + pre + '</div>' + plat +
      '<p class="cs">2. 기능을 넣고 빼 보세요</p>' + cats + '</div>' +
      '<aside class="cr"><div class="box"><p class="lab">예상 견적 · ' + esc(current.name) + '</p><p class="tot"><b id="tot">' + r.supply + '</b><span>만원</span></p><p class="vat">부가세 별도 · 포함 ' + won(r.totalWon) + '</p>' +
      '<p class="dys">예상 작업일 약 <b>' + r.days + '일</b></p><ul class="ln">' + lines + '</ul>' +
      '<a class="send" id="send" href="' + mailto(data.email, mailSubject(current, r), mailBody(data, current, sel, {})) + '">이 견적을 메일로 보내기</a>' +
      '<div class="cact"><button type="button" id="cp">복사</button><button type="button" onclick="print()">인쇄·PDF</button></div>' +
      '<p class="fine">메일 앱이 열리면 보내기만 누르세요. 선택 내용은 이 화면 안에서만 계산되고 어디에도 저장되지 않습니다. 확정 금액이 아닌 예상 견적입니다.</p></div></aside></div>';
  }
  var tot0 = null;
  host.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var sel = states[current.id];
    if (b.dataset.t) { current = data.types.filter(function (t) { return t.id === b.dataset.t; })[0]; }
    else if (b.dataset.p) { states[current.id] = presetSel(current, current.presets.filter(function (p) { return p.id === b.dataset.p; })[0]); }
    else if (b.dataset.pl) { sel._platform = b.dataset.pl; }
    else if (b.dataset.a || b.dataset.m) {
      var id = b.dataset.a || b.dataset.m, it = current.items.filter(function (x) { return x.id === id; })[0];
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
    var c = e.target; if (!c.dataset.c) return;
    states[current.id] = setQty(current, states[current.id], c.dataset.c, c.checked ? 1 : 0).sel; render();
    var t = $('#tot'); if (t) t.classList.add('pop');
  });
  render();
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
