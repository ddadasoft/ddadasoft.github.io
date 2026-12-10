// 견적 계산기의 예시 화면 그림. 고른 기능이 사이트·앱의 어디에 생기는지 보여 준다.
// 앞부분은 SVG 문자열을 만드는 함수(Node로 검사 가능), 뒷부분은 화면.
(function (root) {
  'use strict';

  var VIEWS = {
    site: ['방문자 화면', '관리 화면'],
    broker: ['방문자 화면', '관리 화면'],
    shop: ['방문자 화면', '관리 화면'],
    admin: ['목록 화면', '입력·처리 화면'],
    app: ['앱 화면', '관리자 웹'],
    auto: ['작업 흐름', '보는 화면']
  };

  // 화면에 보이지 않는 작업. 그림 대신 아래 표시로 보여 준다.
  var HIDDEN = {
    site: ['open', 'seo', 'stats'],
    broker: ['open', 'seo', 'stats'],
    shop: ['open', 'seo', 'stats', 'move'],
    admin: ['design', 'open', 'move'],
    app: ['design', 'store', 'server'],
    auto: ['design', 'open']
  };

  var W = 360, X = 12, CW = 336, GAP = 10;

  function find(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ───── 그림 조각 ───── */
  function R(x, y, w, h, cls, rx) {
    return '<rect class="' + (cls || 'k-box') + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx == null ? 6 : rx) + '"/>';
  }
  function T(x, y, s, cls, anchor) {
    return '<text class="' + (cls || 'k-t') + '" x="' + x + '" y="' + y + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + esc(s) + '</text>';
  }
  function C(cx, cy, r, cls) { return '<circle class="' + cls + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>'; }
  function L(d, cls) { return '<path class="' + (cls || 'k-stroke') + '" d="' + d + '"/>'; }
  // 글자 자리 표시 줄
  function bar(x, y, w) { return R(x, y, w, 6, 'k-bar', 3); }
  function button(x, y, w, h, label, kind) {
    kind = kind || 'red';
    return R(x, y, w, h, 'k-btn-' + kind, 6) + T(x + w / 2, y + h / 2 + 4, label, 'k-s k-on-' + kind, 'middle');
  }
  function field(x, y, w, label) { return R(x, y, w, 22, 'k-field', 5) + T(x + 8, y + 15, label, 'k-s k-dim'); }
  function photo(x, y, w, h) {
    var m = Math.min(w, h);
    return R(x, y, w, h, 'k-photo', 5) +
      C(x + w * 0.3, y + h * 0.34, Math.max(2.5, m * 0.09), 'k-photo-mark') +
      L('M' + (x + w * 0.18) + ' ' + (y + h * 0.8) + 'L' + (x + w * 0.45) + ' ' + (y + h * 0.5) + 'L' + (x + w * 0.6) + ' ' + (y + h * 0.66) +
        'L' + (x + w * 0.72) + ' ' + (y + h * 0.55) + 'L' + (x + w * 0.86) + ' ' + (y + h * 0.8) + 'Z', 'k-photo-mark');
  }
  function chip(x, y, label, on) {
    var w = textW(label) + 14;
    return { w: w, s: R(x, y, w, 20, on ? 'k-chip-on' : 'k-chip', 10) + T(x + w / 2, y + 14, label, on ? 'k-s k-on-ink' : 'k-s', 'middle') };
  }
  function chips(x, y, labels) {
    var s = '';
    labels.forEach(function (l, i) { var c = chip(x, y, l, i === 0); s += c.s; x += c.w + 5; });
    return s;
  }
  // 11px 글자의 대략 너비
  function textW(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) n += s.charCodeAt(i) > 0x2000 ? 10.4 : 6.2;
    return Math.ceil(n);
  }
  // 표: 머리글 한 줄과 자리 표시 줄
  function table(x, y, w, heads, rows, last) {
    var s = R(x, y, w, 18 + rows * 18, 'k-box', 5) + R(x, y, w, 18, 'k-soft', 5);
    var cw = (w - (last ? 54 : 0)) / heads.length;
    heads.forEach(function (h, i) { s += T(x + 8 + cw * i, y + 13, h, 'k-xs k-dim'); });
    for (var r = 0; r < rows; r++) {
      var ry = y + 18 + r * 18;
      s += L('M' + x + ' ' + ry + 'h' + w);
      heads.forEach(function (h, i) { s += bar(x + 8 + cw * i, ry + 6, Math.min(cw - 18, 30 + ((r + i) % 3) * 9)); });
      if (last) s += R(x + w - 50, ry + 3, 44, 12, 'k-chip', 6) + T(x + w - 28, ry + 12, last, 'k-xs', 'middle');
    }
    return s;
  }

  /* ───── 그리기 도구 ───── */
  function painter(type, sel, focus) {
    var ghost = {}, drawn = [];
    // 아직 안 넣은 항목을 가리키면, 함께 필요한 항목까지 점선으로 보여 준다.
    (function reach(id) {
      var it = id && find(type.items, id);
      if (!it || sel[id]) return;
      ghost[id] = true;
      (it.need || []).forEach(reach);
    })(focus);

    var p = {
      y: 0, out: '',
      on: function (id) { return !!(sel[id] || ghost[id]); },
      qty: function (id) { return sel[id] || (ghost[id] ? 1 : 0); },
      // 기능 한 조각. box: [x, y, w, h]
      part: function (id, box, inner) {
        if (!p.on(id)) return '';
        if (drawn.indexOf(id) === -1) drawn.push(id);
        var cls = 'pv-part' + (ghost[id] ? ' is-ghost' : '') + (id === focus ? ' is-hl' : '');
        var s = '<g class="' + cls + '" data-feat="' + id + '">' + inner +
          R(box[0] - 3, box[1] - 3, box[2] + 6, box[3] + 6, 'pv-mark', 8);
        if (ghost[id] && id === focus) {
          var tx = Math.min(box[0] + box[2] + 3, W - 4);
          s += R(tx - 62, box[1] - 10, 62, 16, 'pv-tag', 8) + T(tx - 31, box[1] + 1.5, '넣으면 여기', 'k-xs k-on-red', 'middle');
        }
        return s + '</g>';
      },
      // 위에서 아래로 쌓는 칸
      block: function (id, h, draw) {
        if (!p.on(id)) return;
        p.out += p.part(id, [X, p.y, CW, h], draw(p.y));
        p.y += h + GAP;
      },
      titled: function (id, h, title, draw) {
        p.block(id, h, function (y) { return T(X, y + 12, title, 'k-b') + draw(y + 20); });
      },
      drawn: drawn
    };
    return p;
  }

  // 브라우저 창 틀
  function browser(p, address) {
    var chrome = R(0.5, 0.5, W - 1, p.y + 1, 'k-frame', 10) +
      R(1, 1, W - 2, 25, 'k-soft', 9) + L('M1 26h' + (W - 2)) +
      C(13, 13, 3.5, 'k-dot') + C(24, 13, 3.5, 'k-dot') + C(35, 13, 3.5, 'k-dot') +
      R(50, 5, 180, 16, 'k-paper', 8) + T(60, 17, address, 'k-xs k-dim');
    return { body: chrome + p.out, height: Math.ceil(p.y + 3) };
  }

  function emptyScreen(p, title, hint) {
    p.out += R(X, p.y, CW, 130, 'k-empty', 10) +
      T(W / 2, p.y + 60, title, 'k-b', 'middle') +
      T(W / 2, p.y + 82, hint, 'k-s k-dim', 'middle');
    p.y += 140;
  }

  function adminHead(p, title) {
    var y = p.y;
    p.out += p.part('login', [X, y, CW, 28],
      R(X, y, CW, 28, 'k-ink', 6) + T(X + 10, y + 18, title, 'k-s k-on-ink') +
      R(X + CW - 70, y + 6, 62, 16, 'k-chip', 8) + T(X + CW - 39, y + 18, '로그인됨', 'k-xs', 'middle'));
    p.y += 38;
  }

  /* ───── 소개·랜딩 ───── */
  function siteVisitor(p) {
    p.y = 34;
    var y = p.y, i;
    p.out += p.part('main', [X, y, 76, 20], R(X, y, 20, 20, 'k-red', 5) + T(X + 26, y + 14, '가게 이름', 'k-b'));
    var n = p.qty('pages');
    if (n) {
      var s = '', labels = ['소개', '서비스', '안내'].slice(0, Math.min(3, n));
      var nx = 100;
      labels.forEach(function (l) { s += T(nx, y + 14, l, 'k-s'); nx += textW(l) + 10; });
      if (n > 3) { s += T(nx, y + 14, '+' + (n - 3), 'k-s k-dim'); nx += 22; }
      p.out += p.part('pages', [100, y, nx - 106, 20], s);
    }
    p.out += p.part('lang', [300, y, 48, 20], R(300, y, 48, 20, 'k-chip', 10) + T(324, y + 14, '한 | EN', 'k-xs', 'middle'));
    p.y += 30;

    p.block('main', 150, function (y) {
      var s = R(X, y, CW, 86, 'k-soft', 8) +
        T(X + 14, y + 32, '무엇을 하는 곳인지', 'k-h') + T(X + 14, y + 52, '한 줄로 소개', 'k-h') +
        button(X + 14, y + 61, 76, 18, '자세히', 'ink') + photo(X + 214, y + 12, 108, 62) +
        T(X, y + 104, '서비스 안내', 'k-b');
      for (i = 0; i < 3; i++) {
        var cx = X + i * 114;
        s += R(cx, y + 112, 108, 38, 'k-box') + bar(cx + 10, y + 122, 60) + bar(cx + 10, y + 135, 82);
      }
      return s;
    });
    if (p.qty('pages')) {
      var count = p.qty('pages');
      p.titled('pages', 66, '따로 여는 화면 ' + count + '장', function (y) {
        var s = '', shown = Math.min(count, 5);
        for (var k = 0; k < shown; k++) {
          var cx = X + k * 54;
          s += R(cx, y, 46, 44, 'k-box', 4) + R(cx + 5, y + 5, 36, 14, 'k-soft', 3) + bar(cx + 5, y + 25, 34) + bar(cx + 5, y + 34, 24);
        }
        if (count > shown) s += T(X + shown * 54 + 6, y + 27, '+' + (count - shown) + '장', 'k-b k-dim');
        return s;
      });
    }
    p.titled('board', 68, '공지·소식', function (y) {
      var s = R(X, y, CW, 48, 'k-box');
      for (var k = 0; k < 2; k++) s += T(X + 10, y + 18 + k * 22, '소식 제목', 'k-s') + bar(X + CW - 60, y + 11 + k * 22, 46);
      return s + L('M' + X + ' ' + (y + 24) + 'h' + CW);
    });
    p.titled('gallery', 92, '작업 사례', function (y) {
      var s = '';
      for (var k = 0; k < 3; k++) s += photo(X + k * 114, y, 108, 54) + T(X + k * 114 + 2, y + 68, '사례 이름', 'k-xs k-dim');
      return s;
    });
    p.titled('booking', 90, '온라인 예약', function (y) {
      var s = '', days = ['월', '화', '수', '목', '금'];
      days.forEach(function (d, k) {
        var cx = X + k * 38;
        s += R(cx, y, 32, 30, k === 2 ? 'k-chip-on' : 'k-box', 6) + T(cx + 16, y + 19, d, k === 2 ? 'k-s k-on-ink' : 'k-s', 'middle');
      });
      s += chips(X, y + 40, ['10:00', '13:00', '15:00']) + button(X + CW - 90, y + 36, 90, 28, '예약하기');
      return s;
    });
    p.titled('map', 84, '지도·오시는 길', function (y) { return mapBox(X, y, CW, 64) ; });
    p.titled('inquiry', 130, '문의하기', function (y) {
      return field(X, y, 164, '이름') + field(X + 172, y, 164, '연락처') + R(X, y + 28, CW, 34, 'k-field', 5) +
        T(X + 8, y + 44, '문의 내용', 'k-s k-dim') + button(X, y + 68, 110, 24, '문의 보내기') +
        T(X + 122, y + 84, '→ 내 이메일로 알림', 'k-s k-dim') + L('M' + X + ' ' + (y + 106) + 'h' + CW, 'k-none');
    });
    p.block('call', 30, function (y) {
      return button(X, y, 164, 30, '전화 바로 걸기', 'ink') + button(X + 172, y, 164, 30, '카카오톡 상담', 'yellow');
    });
    p.block('main', 22, function (y) {
      return L('M' + X + ' ' + y + 'h' + CW) + T(X, y + 17, '개인정보 처리방침', 'k-xs k-dim');
    });
  }

  function mapBox(x, y, w, h) {
    var s = R(x, y, w, h, 'k-map', 6) +
      L('M' + x + ' ' + (y + h * 0.62) + 'L' + (x + w) + ' ' + (y + h * 0.38), 'k-road') +
      L('M' + (x + w * 0.3) + ' ' + y + 'L' + (x + w * 0.38) + ' ' + (y + h), 'k-road') +
      L('M' + (x + w * 0.72) + ' ' + y + 'L' + (x + w * 0.68) + ' ' + (y + h), 'k-road');
    var cx = x + w * 0.52, cy = y + h * 0.45;
    return s + L('M' + cx + ' ' + (cy + 12) + 'C' + (cx - 12) + ' ' + (cy - 3) + ' ' + (cx - 8) + ' ' + (cy - 13) + ' ' + cx + ' ' + (cy - 13) +
      'S' + (cx + 12) + ' ' + (cy - 3) + ' ' + cx + ' ' + (cy + 12) + 'Z', 'k-pin') + C(cx, cy - 4, 3, 'k-paper');
  }

  function siteAdmin(p) {
    p.y = 34;
    if (!p.on('login')) return emptyScreen(p, '관리 화면이 없는 구성입니다', '‘관리자 로그인’을 넣으면 생깁니다');
    adminHead(p, '관리 화면 · 운영자만');
    p.titled('edit', 84, '글·사진 바꾸기', function (y) {
      return field(X, y, 240, '첫 화면 문구') + photo(X, y + 28, 74, 36) + button(X + 82, y + 36, 74, 22, '사진 교체', 'line') +
        button(X + 262, y, 74, 22, '저장', 'ink');
    });
    p.titled('board', 80, '공지·소식 올리기', function (y) {
      return table(X, y, CW, ['제목', '날짜'], 2, '수정') + button(X + CW - 64, y - 20, 64, 16, '+ 글쓰기', 'ink');
    });
    p.titled('gallery', 66, '작업 사례 올리기·숨기기', function (y) {
      var s = '';
      for (var k = 0; k < 3; k++) s += photo(X + k * 60, y, 52, 40);
      return s + R(X + 180, y, 52, 40, 'k-empty', 5) + T(X + 206, y + 25, '+', 'k-h k-dim', 'middle') +
        button(X + 262, y + 9, 74, 22, '숨기기', 'line');
    });
    p.titled('booking', 80, '예약 확인', function (y) { return table(X, y, CW, ['날짜', '시간', '이름'], 2, '확인'); });
  }

  /* ───── 업체 중개·시공 사례 ───── */
  function brokerVisitor(p) {
    p.y = 34;
    var y = p.y;
    p.out += p.part('main', [X, y, 90, 20], R(X, y, 20, 20, 'k-red', 5) + T(X + 26, y + 14, '서비스 이름', 'k-b'));
    p.out += p.part('member', [250, y, 98, 20], R(250, y, 98, 20, 'k-chip', 10) + T(299, y + 14, '로그인·회원가입', 'k-xs', 'middle'));
    p.y += 30;
    p.block('main', 56, function (y) {
      return R(X, y, CW, 56, 'k-soft', 8) + T(X + 14, y + 25, '어떤 서비스인지 소개', 'k-h') + bar(X + 14, y + 37, 170) + photo(X + 252, y + 8, 72, 40);
    });
    p.titled('list', 124, '시공 사례 찾기', function (y) {
      var s = chips(X, y, ['주거', '상업', '평수', '업체']) + field(X + 208, y - 1, 128, '검색');
      for (var k = 0; k < 3; k++) s += photo(X + k * 114, y + 28, 108, 52) + T(X + k * 114 + 2, y + 94, '사례 이름', 'k-xs') + bar(X + k * 114 + 2, y + 98, 50);
      return s;
    });
    p.titled('detail', 108, '사례 상세', function (y) {
      return photo(X, y, 196, 88) + T(X + 6, y + 50, '‹', 'k-h') + T(X + 184, y + 50, '›', 'k-h') +
        T(X + 208, y + 12, '업체 이름', 'k-b') + bar(X + 208, y + 20, 100) + bar(X + 208, y + 32, 76) +
        button(X + 208, y + 44, 128, 20, '업체에 전화', 'ink') + button(X + 208, y + 68, 128, 20, '문자 보내기', 'line');
    });
    p.titled('calc', 70, '간단 견적 계산', function (y) {
      return R(X, y, CW, 50, 'k-box') + field(X + 10, y + 14, 110, '평수 입력') + T(X + 132, y + 30, '→', 'k-b k-dim') +
        T(X + 156, y + 30, '예상 금액 000만원', 'k-b');
    });
    p.titled('map', 84, '업체 위치', function (y) { return mapBox(X, y, CW, 64); });
    p.titled('review', 74, '후기', function (y) {
      var s = '';
      for (var k = 0; k < 2; k++) {
        var cx = X + k * 172;
        s += R(cx, y, 164, 54, 'k-box') + C(cx + 17, y + 17, 8, 'k-photo') + T(cx + 32, y + 21, '고객', 'k-xs') + bar(cx + 10, y + 33, 140) + bar(cx + 10, y + 43, 96);
      }
      return s;
    });
    p.block('review-write', 46, function (y) {
      return field(X, y, 232, '후기 쓰기') + button(X + 240, y, 96, 22, '등록', 'ink') + T(X, y + 40, '관리자가 승인하면 공개됩니다', 'k-xs k-dim');
    });
    p.titled('inquiry', 78, '상담 신청', function (y) {
      return field(X, y, 108, '이름') + field(X + 114, y, 108, '연락처') + field(X + 228, y, 108, '평수') +
        R(X, y + 28, 232, 24, 'k-field', 5) + T(X + 8, y + 44, '원하는 내용', 'k-s k-dim') + button(X + 240, y + 28, 96, 24, '신청하기');
    });
    p.block('apply', 38, function (y) {
      return R(X, y, CW, 38, 'k-soft') + T(X + 12, y + 24, '업체이신가요?', 'k-s') + button(X + CW - 108, y + 8, 98, 22, '입점 신청', 'ink');
    });
    p.block('main', 22, function (y) {
      return L('M' + X + ' ' + y + 'h' + CW) + T(X, y + 17, '개인정보 처리방침', 'k-xs k-dim');
    });
  }

  function brokerAdmin(p) {
    p.y = 34;
    adminHead(p, '관리 화면 · 운영자만');
    p.titled('company', 100, '업체·분류 관리', function (y) {
      return chips(X, y, ['전체', '주거', '상업', '+ 분류']) + table(X, y + 26, CW, ['업체', '분류'], 2, '수정');
    });
    p.titled('case', 66, '사례·사진 관리', function (y) {
      var s = '';
      for (var k = 0; k < 3; k++) s += photo(X + k * 60, y, 52, 40);
      return s + R(X + 180, y, 52, 40, 'k-empty', 5) + T(X + 206, y + 25, '+', 'k-h k-dim', 'middle') +
        button(X + 262, y + 9, 74, 22, '숨기기', 'line');
    });
    p.titled('inquiry', 80, '상담 접수 목록', function (y) { return table(X, y, CW, ['이름', '연락처', '날짜'], 2); });
    p.titled('review', 50, '받은 후기 등록', function (y) {
      return field(X, y, 232, '후기 내용') + button(X + 240, y, 96, 22, '후기 등록', 'ink');
    });
    p.titled('review-write', 56, '소비자 후기 승인', function (y) {
      return R(X, y, CW, 36, 'k-box') + bar(X + 10, y + 15, 150) + button(X + CW - 112, y + 8, 50, 20, '승인', 'ink') + button(X + CW - 56, y + 8, 48, 20, '반려', 'line');
    });
    p.titled('apply', 62, '입점 신청 확인', function (y) { return table(X, y, CW, ['업체', '연락처'], 1, '보기'); });
    p.titled('vendor', 76, '업체 화면 · 업체가 직접 올리기', function (y) {
      return R(X, y, CW, 56, 'k-soft') + photo(X + 10, y + 9, 50, 38) + button(X + 70, y + 17, 84, 22, '내 사례 등록', 'ink') +
        T(X + 164, y + 32, '→', 'k-b k-dim') + T(X + 184, y + 32, '관리자 승인 후 공개', 'k-s');
    });
  }

  /* ───── 쇼핑몰 ───── */
  function shopVisitor(p) {
    p.y = 34;
    var y = p.y;
    p.out += p.part('main', [X, y, 76, 20], R(X, y, 20, 20, 'k-red', 5) + T(X + 26, y + 14, '가게 이름', 'k-b'));
    p.out += p.part('member', [206, y, 80, 20], R(206, y, 80, 20, 'k-chip', 10) + T(246, y + 14, '내 계정', 'k-xs', 'middle'));
    p.out += p.part('cart', [294, y, 54, 20], R(294, y, 54, 20, 'k-chip-on', 10) + T(321, y + 14, '담기 2', 'k-xs k-on-ink', 'middle'));
    p.y += 30;
    p.block('main', 56, function (y) {
      return R(X, y, CW, 56, 'k-soft', 8) + T(X + 14, y + 25, '가게 안내 한 줄', 'k-h') + bar(X + 14, y + 37, 150) + photo(X + 252, y + 8, 72, 40);
    });
    p.titled('list', 124, '상품 목록', function (y) {
      var s = chips(X, y, ['전체', '분류 1', '분류 2']) + field(X + 208, y - 1, 128, '상품 검색');
      for (var k = 0; k < 4; k++) s += photo(X + k * 85.5, y + 28, 79.5, 48) + T(X + k * 85.5 + 2, y + 90, '상품 이름', 'k-xs') + T(X + k * 85.5 + 2, y + 103, '00,000원', 'k-xs k-dim');
      return s;
    });
    p.titled('detail', 108, '상품 상세', function (y) {
      return photo(X, y, 140, 88) + T(X + 152, y + 13, '상품 이름', 'k-b') + T(X + 152, y + 31, '00,000원', 'k-h') +
        field(X + 152, y + 38, 184, '옵션 선택  ▾') + button(X + 152, y + 66, 184, 22, '장바구니 담기', 'ink');
    });
    var extra = (p.on('ship') ? 1 : 0) + (p.on('coupon') ? 1 : 0);
    var cartH = 58 + extra * 20;
    var top = p.y;
    p.titled('cart', 20 + cartH, '장바구니', function (y) {
      return R(X, y, CW, cartH, 'k-box') + photo(X + 8, y + 7, 24, 22) + T(X + 40, y + 22, '상품 이름', 'k-s') +
        T(X + 210, y + 22, '−  1  +', 'k-s') + T(X + CW - 10, y + 22, '00,000원', 'k-s', 'end') +
        L('M' + X + ' ' + (y + cartH - 22) + 'h' + CW) + T(X + 10, y + cartH - 7, '합계', 'k-b') + T(X + CW - 10, y + cartH - 7, '00,000원', 'k-b', 'end');
    });
    var ly = top + 20 + 34;
    if (p.on('ship')) {
      p.out += p.part('ship', [X + 8, ly, CW - 16, 17], T(X + 10, ly + 13, '배송비 · 묶음 할인 자동 계산', 'k-s') + T(X + CW - 10, ly + 13, '자동', 'k-s k-dim', 'end'));
      ly += 20;
    }
    p.out += p.part('coupon', [X + 8, ly, CW - 16, 17], T(X + 10, ly + 13, '쿠폰·적립금 사용', 'k-s') + T(X + CW - 10, ly + 13, '적용 ▾', 'k-s k-dim', 'end'));
    p.block('npay', 30, function (y) { return button(X, y, CW, 30, '네이버페이로 구매하기', 'green'); });
    p.block('pg', 52, function (y) {
      return chips(X, y, ['신용카드', '간편결제']) + button(X, y + 24, CW, 28, '결제하기');
    });
    p.titled('member', p.on('social') ? 82 : 52, '로그인·회원가입', function (y) {
      return field(X, y, 120, '이메일') + field(X + 126, y, 120, '비밀번호') + button(X + 252, y, 84, 22, '로그인', 'ink');
    });
    if (p.on('social') && p.on('member')) {
      var sy = p.y - GAP - 30;
      p.out += p.part('social', [X, sy, CW, 26], button(X, sy, 164, 26, '카카오로 로그인', 'yellow') + button(X + 172, sy, 164, 26, '네이버로 로그인', 'green'));
    }
    p.titled('history', 80, '내 주문 내역', function (y) { return table(X, y, CW, ['주문일', '상품'], 2, '배송중'); });
    p.titled('review', 66, '상품 후기', function (y) {
      return R(X, y, CW, 20, 'k-box') + T(X + 10, y + 14, '고객', 'k-xs') + bar(X + 44, y + 7, 150) + field(X, y + 24, 232, '후기 쓰기') + button(X + 240, y + 24, 96, 22, '등록', 'ink');
    });
    p.titled('qna', 66, '상품 문의', function (y) {
      return R(X, y, CW, 44, 'k-box') + T(X + 10, y + 17, 'Q. 상품 질문', 'k-s') + T(X + 10, y + 36, 'A. 관리자 답변', 'k-s k-dim') + button(X + CW - 66, y + 6, 58, 20, '문의하기', 'line');
    });
    p.block('main', 22, function (y) {
      return L('M' + X + ' ' + y + 'h' + CW) + T(X, y + 17, '이용약관 · 개인정보 처리방침', 'k-xs k-dim');
    });
  }

  function shopAdmin(p) {
    p.y = 34;
    adminHead(p, '관리 화면 · 운영자만');
    p.titled('goods', 104, '상품·분류 관리', function (y) {
      return chips(X, y, ['전체', '분류 1', '분류 2']) + button(X + CW - 84, y, 84, 20, '+ 상품 등록', 'ink') +
        table(X, y + 30, CW, ['상품', '가격'], 2, '숨기기');
    });
    p.titled('order', 98, '주문 관리', function (y) { return table(X, y, CW, ['주문일', '주문자', '금액'], 3, '처리중'); });
    p.titled('review', 56, '후기 승인', function (y) {
      return R(X, y, CW, 36, 'k-box') + bar(X + 10, y + 15, 150) + button(X + CW - 112, y + 8, 50, 20, '승인', 'ink') + button(X + CW - 56, y + 8, 48, 20, '반려', 'line');
    });
    p.titled('qna', 50, '상품 문의 답변', function (y) {
      return field(X, y, 232, '답변 쓰기') + button(X + 240, y, 96, 22, '답변 등록', 'ink');
    });
  }

  /* ───── 관리자·업무 시스템 ───── */
  function bizList(p) {
    p.y = 34;
    adminHead(p, '업무 화면 · 등록된 사람만');
    var y = p.y, nx = X;
    var c = chip(nx, y, '대상 1', true);
    p.out += p.part('crud', [nx, y, c.w, 20], c.s);
    nx += c.w + 6;
    var n = p.qty('more');
    if (n) {
      var s = '', start = nx, shown = Math.min(n, 3);
      for (var k = 0; k < shown; k++) { var m = chip(nx, y, '대상 ' + (k + 2), false); s += m.s; nx += m.w + 5; }
      if (n > shown) { s += T(nx, y + 14, '+' + (n - shown), 'k-s k-dim'); nx += 22; }
      p.out += p.part('more', [start, y, nx - start - 5, 20], s);
    }
    p.y += 30;
    p.block('role', 28, function (y) {
      return R(X, y, CW, 28, 'k-soft') + C(X + 16, y + 14, 7, 'k-photo') + T(X + 30, y + 18, '담당자 · 보기만 가능', 'k-s') + T(X + CW - 10, y + 18, '직원마다 범위 다름', 'k-xs k-dim', 'end');
    });
    p.titled('dash', 100, '현황판', function (y) {
      var s = R(X, y, 108, 36, 'k-box') + T(X + 10, y + 15, '이번 달', 'k-xs k-dim') + T(X + 10, y + 30, '000건', 'k-b') +
        R(X, y + 44, 108, 36, 'k-box') + T(X + 10, y + 59, '합계', 'k-xs k-dim') + T(X + 10, y + 74, '000만원', 'k-b') +
        R(X + 116, y, CW - 116, 80, 'k-box');
      [30, 44, 36, 56, 48, 64].forEach(function (h, k) { s += R(X + 130 + k * 34, y + 72 - h, 18, h, k === 5 ? 'k-red' : 'k-photo', 3); });
      return s;
    });
    p.titled('crud', 128, '목록·검색', function (y) {
      return field(X, y, 190, '검색') + button(X + CW - 60, y, 60, 22, '+ 등록', 'ink') + table(X, y + 30, CW, ['이름', '날짜', '상태'], 3);
    });
    var by = p.y, bx = X;
    if (p.on('import')) { p.out += p.part('import', [bx, by, 150, 26], button(bx, by, 150, 26, '엑셀로 한 번에 등록', 'line')); bx += 160; }
    p.out += p.part('export', [bx, by, 120, 26], button(bx, by, 120, 26, '엑셀 내려받기', 'line'));
    if (p.on('import') || p.on('export')) p.y += 36;
    p.block('import', 20, function (y) { return R(X, y, CW, 20, 'k-warn', 5) + T(X + 8, y + 14, '올린 파일의 3번째 줄을 확인해 주세요', 'k-xs k-warn-t'); });
    p.y += 2;
  }

  function bizDetail(p) {
    p.y = 34;
    adminHead(p, '업무 화면 · 등록된 사람만');
    p.titled('crud', 76, '등록·수정', function (y) {
      return field(X, y, 164, '이름') + field(X + 172, y, 164, '상태  ▾') + button(X, y + 30, 80, 24, '저장', 'ink') + button(X + 88, y + 30, 64, 24, '삭제', 'line');
    });
    p.titled('file', 52, '파일·사진 첨부', function (y) {
      return R(X, y, CW, 32, 'k-empty', 6) + T(X + 12, y + 21, '문서.pdf  ·  사진.jpg', 'k-s') + button(X + CW - 82, y + 6, 74, 20, '+ 올리기', 'line');
    });
    p.titled('approve', 58, '승인 절차', function (y) {
      return chips(X, y + 8, ['요청']) + T(X + 52, y + 22, '→', 'k-s k-dim') + T(X + 70, y + 22, '담당자 확인', 'k-s') + T(X + 144, y + 22, '→', 'k-s k-dim') +
        button(X + 170, y + 6, 76, 24, '승인', 'ink') + button(X + 254, y + 6, 82, 24, '반려', 'line');
    });
    p.titled('history', 76, '변경 기록', function (y) { return table(X, y, CW, ['누가', '언제', '무엇을'], 2); });
    p.titled('doc', 102, '문서 PDF 출력', function (y) {
      return R(X, y, 70, 82, 'k-box', 3) + T(X + 35, y + 16, '견적서', 'k-xs', 'middle') + bar(X + 10, y + 28, 50) + bar(X + 10, y + 40, 50) + bar(X + 10, y + 52, 36) + bar(X + 32, y + 68, 28) +
        button(X + 84, y + 28, 100, 24, 'PDF로 저장', 'line');
    });
    p.titled('mail', 50, '이메일 알림', function (y) {
      return R(X, y, CW, 30, 'k-box') + envelope(X + 10, y + 8) + T(X + 36, y + 20, '새 등록이 있습니다', 'k-s');
    });
    p.titled('sms', 50, '문자·알림톡', function (y) {
      return R(X, y, 220, 30, 'k-soft', 14) + T(X + 14, y + 20, '[안내] 상태가 바뀌었습니다', 'k-s');
    });
    p.titled('api', 56, '외부 서비스 연동', function (y) {
      return button(X, y, 120, 34, '내 업무 화면', 'ink') + T(W / 2, y + 22, '⇄', 'k-h', 'middle') +
        R(X + CW - 120, y, 120, 34, 'k-box') + T(X + CW - 60, y + 22, '외부 서비스', 'k-s', 'middle');
    });
  }

  function envelope(x, y) { return R(x, y, 18, 13, 'k-paper', 2) + L('M' + x + ' ' + y + 'l9 7l9 -7') ; }

  /* ───── 앱 ───── */
  function phoneFrame(x, y, h, android) {
    return R(x, y, 164, h, 'k-phone', 22) +
      (android ? C(x + 82, y + 13, 4, 'k-ink') : R(x + 58, y + 8, 48, 11, 'k-ink', 6));
  }

  function appScreens(p, sel) {
    var platform = sel._platform;
    var a = chip(X, 0, '아이폰', platform === 'ios' || platform === 'both');
    var b = chip(X + a.w + 6, 0, '안드로이드', platform === 'android' || platform === 'both');
    p.out += a.s + b.s;
    if (platform === 'both') p.out += T(X + a.w + b.w + 18, 14, '두 기기 모두', 'k-s k-dim');
    var top = 30, h = 318, x1 = 8, x2 = 188;
    p.out += phoneFrame(x1, top, h, platform === 'android') + phoneFrame(x2, top, h, platform === 'android');

    // 첫 번째 휴대폰: 첫 화면
    var x = x1 + 12, w = 140, y = top + 28;
    p.out += p.part('base', [x, y, 76, 18], T(x, y + 14, '앱 이름', 'k-b'));
    p.out += p.part('lang', [x + 96, y, 44, 18], R(x + 96, y, 44, 18, 'k-chip', 9) + T(x + 118, y + 13, '한|EN', 'k-xs', 'middle'));
    y += 26;
    [['alarm', '정한 시간 알림'], ['push', '새 소식 푸시 알림']].forEach(function (n) {
      if (!p.on(n[0])) return;
      p.out += p.part(n[0], [x, y, w, 28], R(x, y, w, 28, 'k-ink', 8) + C(x + 13, y + 14, 5, 'k-red') + T(x + 24, y + 18, n[1], 'k-xs k-on-ink'));
      y += 34;
    });
    if (p.on('map')) { p.out += p.part('map', [x, y, w, 60], mapBox(x, y, w, 60)); y += 66; }
    // 남은 자리만큼 목록 줄을 그린다.
    var bottom = top + h - 44 - (p.on('iap') ? 32 : 0);
    var rows = Math.min(4, Math.floor((bottom - y) / 34));
    if (rows > 0) {
      var s = '';
      for (var i = 0; i < rows; i++) s += R(x, y + i * 34, w, 28, 'k-box', 7) + R(x + 5, y + 5 + i * 34, 18, 18, 'k-photo', 4) + T(x + 30, y + 13 + i * 34, '항목 이름', 'k-xs') + bar(x + 30, y + 18 + i * 34, 70);
      p.out += p.part('base', [x, y, w, rows * 34 - 6], s);
    }
    if (p.on('iap')) p.out += p.part('iap', [x, top + h - 70, w, 26], button(x, top + h - 70, w, 26, '구독하기 · 결제'));
    var ty = top + h - 36;
    p.out += p.part('base', [x, ty, w, 24], L('M' + x + ' ' + ty + 'h' + w) + T(x + 18, ty + 18, '홈', 'k-xs', 'middle') + T(x + 70, ty + 18, '목록', 'k-xs k-dim', 'middle') + T(x + 122, ty + 18, '설정', 'k-xs k-dim', 'middle'));

    // 두 번째 휴대폰: 로그인 화면 또는 상세 화면
    x = x2 + 12;
    y = top + 28;
    if (p.on('member')) {
      p.out += p.part('member', [x, y, w, 112], T(x, y + 14, '로그인', 'k-b') + field(x, y + 26, w, '이메일') + field(x, y + 54, w, '비밀번호') + button(x, y + 84, w, 26, '로그인', 'ink'));
      p.out += p.part('social', [x, y + 124, w, 88], button(x, y + 124, w, 26, 'Apple로 계속', 'ink') + button(x, y + 155, w, 26, 'Google로 계속', 'line') + button(x, y + 186, w, 26, '카카오로 계속', 'yellow'));
    } else {
      p.out += p.part('base', [x, y, w, 270], T(x, y + 14, '‹ 상세 화면', 'k-b') + photo(x, y + 26, w, 110) + T(x, y + 156, '항목 이름', 'k-b') + bar(x, y + 168, 130) + bar(x, y + 182, 112) + bar(x, y + 196, 124) + button(x, y + 240, w, 28, '저장하기', 'ink'));
    }
    p.y = top + h + 14;

    var extra = p.qty('screen');
    if (extra) {
      p.titled('screen', 76, '화면 ' + extra + '개 추가', function (y) {
        var s = '', shown = Math.min(extra, 7);
        for (var k = 0; k < shown; k++) {
          var cx = X + k * 38;
          s += R(cx, y, 30, 52, 'k-phone-s', 6) + bar(cx + 5, y + 10, 20) + R(cx + 5, y + 21, 20, 16, 'k-soft', 3) + bar(cx + 5, y + 42, 14);
        }
        if (extra > shown) s += T(X + shown * 38 + 4, y + 31, '+' + (extra - shown), 'k-b k-dim');
        return s;
      });
    }
    p.titled('widget', 86, '홈 화면 위젯', function (y) {
      var s = R(X, y, CW, 66, 'k-soft', 10) + R(X + 10, y + 9, 140, 48, 'k-paper', 10) + T(X + 20, y + 29, '앱 이름', 'k-xs k-dim') + T(X + 20, y + 47, '오늘의 정보', 'k-b');
      for (var k = 0; k < 4; k++) s += R(X + 170 + k * 40, y + 19, 28, 28, 'k-photo', 8);
      return s;
    });
    p.titled('cloud', 72, '기기 간 동기화', function (y) {
      return R(X + 20, y, 28, 50, 'k-phone-s', 6) + T(X + 34, y + 29, '자료', 'k-xs', 'middle') + T(X + 90, y + 33, '⇄', 'k-h', 'middle') +
        R(X + 130, y + 2, 66, 46, 'k-phone-s', 6) + T(X + 163, y + 29, '자료', 'k-xs', 'middle') + T(X + 210, y + 30, '같은 내용 보기', 'k-s k-dim');
    });
  }

  function appAdmin(p) {
    p.y = 34;
    if (!p.on('webadmin')) return emptyScreen(p, '관리자 웹이 없는 구성입니다', '‘관리자 웹’을 넣으면 생깁니다');
    p.block('webadmin', 214, function (y) {
      return R(X, y, CW, 28, 'k-ink', 6) + T(X + 10, y + 18, '관리자 웹 · 컴퓨터에서', 'k-s k-on-ink') +
        T(X, y + 48, '사용자 관리', 'k-b') + table(X, y + 56, CW, ['이름', '가입일'], 3, '보기') +
        T(X, y + 148, '자료 관리', 'k-b') + table(X, y + 156, CW, ['제목', '날짜'], 2, '수정');
    });
  }

  /* ───── AI·업무 자동화 ───── */
  function autoFlow(p) {
    p.y = 4;
    var arrow = function (id) {
      var y = p.y - GAP;
      p.out += '<g' + (id ? ' data-for="' + id + '"' : '') + '>' + L('M180 ' + y + 'v20m-5 -6l5 6l5 -6', 'k-arrow') + '</g>';
      p.y += 16;
    };
    if (p.on('schedule')) {
      p.block('schedule', 38, function (y) {
        return R(66, y, 228, 38, 'k-box', 19) + C(90, y + 19, 10, 'k-paper') + L('M90 ' + (y + 12) + 'v7h6') + T(110, y + 23, '매일 정한 시간에 시작', 'k-s');
      });
      arrow();
    }
    p.block('job', 36, function (y) { return R(100, y, 160, 36, 'k-soft', 8) + T(180, y + 23, '자료 가져오기', 'k-s', 'middle'); });
    arrow();
    var boxY = p.y;
    p.block('job', 46, function (y) { return R(80, y, 200, 46, 'k-ink', 10) + T(180, y + 20, '자동화 작업 1', 'k-b k-on-ink', 'middle') + T(180, y + 37, '정리 · 분류 · 요약', 'k-xs k-on-ink', 'middle'); });
    var n = p.qty('jobs');
    if (n) {
      arrow();
      p.block('jobs', 34, function (y) {
        var shown = Math.min(n, 3), s = '', bw = 86, start = 180 - (shown * (bw + 8) - 8) / 2;
        for (var k = 0; k < shown; k++) s += R(start + k * (bw + 8), y, bw, 34, 'k-box', 8) + T(start + k * (bw + 8) + bw / 2, y + 22, '작업 ' + (k + 2), 'k-s', 'middle');
        if (n > shown) s += T(W - 14, y + 22, '+' + (n - shown), 'k-b k-dim', 'end');
        return s;
      });
    }
    if (p.on('api')) {
      p.out += p.part('api', [294, boxY, 54, 46], R(294, boxY, 54, 46, 'k-box', 8) + T(321, boxY + 20, '외부', 'k-xs', 'middle') + T(321, boxY + 34, '서비스', 'k-xs', 'middle') + T(287, boxY + 28, '⇄', 'k-b', 'middle'));
    }
    if (p.on('alert')) {
      p.out += p.part('alert', [12, boxY, 56, 46], R(12, boxY, 56, 46, 'k-warn', 8) + T(40, boxY + 20, '멈추면', 'k-xs k-warn-t', 'middle') + T(40, boxY + 34, '알림', 'k-xs k-warn-t', 'middle') + L('M80 ' + (boxY + 23) + 'h-10', 'k-arrow'));
    }
    arrow();
    p.block('job', 36, function (y) { return R(100, y, 160, 36, 'k-soft', 8) + T(180, y + 23, '결과 내보내기', 'k-s', 'middle'); });
    if (p.on('sheet')) {
      arrow('sheet');
      p.block('sheet', 76, function (y) { return table(66, y, 228, ['항목', '값', '날짜'], 2) + T(180, y + 70, '엑셀·시트에 저장', 'k-s', 'middle'); });
    }
    p.y += 2;
  }

  function autoScreen(p) {
    p.y = 34;
    if (!p.on('screen') && !p.on('chatbot') && !p.on('bot')) {
      return emptyScreen(p, '화면 없이 자동으로 도는 구성입니다', '결과 확인 화면이나 챗봇을 넣으면 생깁니다');
    }
    p.block('login', 28, function (y) {
      return R(X, y, CW, 28, 'k-ink', 6) + T(X + 10, y + 18, '정해진 사람만 접속', 'k-s k-on-ink') + R(X + CW - 70, y + 6, 62, 16, 'k-chip', 8) + T(X + CW - 39, y + 18, '로그인됨', 'k-xs', 'middle');
    });
    p.titled('screen', 106, '실행 결과 보기', function (y) {
      return table(X, y, CW, ['실행 시각', '건수'], 3, '완료') + button(X + CW - 74, y - 20, 74, 16, '내려받기', 'ink');
    });
    var docs = p.on('docs');
    var chatH = docs ? 160 : 118;
    var top = p.y;
    p.titled('chatbot', chatH + 20, 'AI 챗봇', function (y) {
      return R(X, y, CW, chatH, 'k-box', 10) + R(X + 190, y + 10, 136, 26, 'k-ink', 12) + T(X + 258, y + 27, '질문 입력 예시', 'k-xs k-on-ink', 'middle') +
        R(X + 10, y + 44, 220, 36, 'k-soft', 12) + bar(X + 22, y + 54, 190) + bar(X + 22, y + 66, 140) +
        field(X + 10, y + chatH - 30, 250, '무엇이든 물어보세요') + button(X + 268, y + chatH - 30, 58, 22, '보내기');
    });
    if (docs && p.on('chatbot')) {
      var dy = top + 20 + 86;
      p.out += p.part('docs', [X + 10, dy, 220, 34], R(X + 10, dy, 220, 34, 'k-paper', 8) + T(X + 20, dy + 15, '근거: 우리 문서 이름.pdf', 'k-xs') + T(X + 20, dy + 28, '해당 부분 함께 표시', 'k-xs k-dim'));
    }
    p.titled('bot', 98, '메신저 봇', function (y) {
      return R(X, y, CW, 78, 'k-soft', 10) + R(X + 10, y + 10, 200, 26, 'k-paper', 12) + T(X + 22, y + 27, '봇: 작업이 끝났습니다', 'k-s') +
        R(X + 206, y + 42, 120, 26, 'k-ink', 12) + T(X + 266, y + 59, '결과 보여 줘', 'k-xs k-on-ink', 'middle');
    });
  }

  var DRAW = {
    site: [siteVisitor, siteAdmin],
    broker: [brokerVisitor, brokerAdmin],
    shop: [shopVisitor, shopAdmin],
    admin: [bizList, bizDetail],
    app: [appScreens, appAdmin],
    auto: [autoFlow, autoScreen]
  };

  // view: 0 또는 1, focus: 가리키는 항목 id(없으면 null)
  function render(type, view, sel, focus) {
    var p = painter(type, sel, focus);
    DRAW[type.id][view](p, sel);
    var framed = type.id === 'app' ? view === 1 : !(type.id === 'auto' && view === 0);
    var out = framed ? browser(p, type.id === 'admin' || type.id === 'app' ? '내주소.com/admin' : '내주소.com') : { body: p.out, height: Math.ceil(p.y) };
    var names = p.drawn.filter(function (id) { return sel[id]; }).map(function (id) { return find(type.items, id).name; });
    var title = type.name + ' ' + VIEWS[type.id][view] + ' 예시 그림' + (names.length ? '. 표시한 기능: ' + names.join(', ') : '');
    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 ' + W + ' ' + (out.height + 12) + '" role="img" aria-label="' + esc(title) + '"><title>' + esc(title) + '</title>' + out.body + '</svg>',
      parts: p.drawn
    };
  }

  // 이 항목이 그려지는 화면 번호들
  function viewsOf(type, sel, id) {
    return [0, 1].filter(function (v) { return render(type, v, sel, id).parts.indexOf(id) !== -1; });
  }

  var core = { render: render, viewsOf: viewsOf, VIEWS: VIEWS, HIDDEN: HIDDEN };
  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }

  /* ───── 화면 ───── */
  var panel = document.getElementById('preview');
  var list = document.getElementById('features');
  if (!panel || !list) return;

  var type = null, sel = null, view = 0, focus = null, ignore = null, opener = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  var head = el('div', 'pv-head');
  var h = el('h2', null, '예시 화면');
  h.id = 'pv-h';
  h.tabIndex = -1;
  var total = el('span', 'pv-total');
  var close = el('button', 'pv-close', '닫기');
  close.type = 'button';
  head.appendChild(h);
  head.appendChild(total);
  head.appendChild(close);
  var tabs = el('div', 'pv-tabs');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', '볼 화면 고르기');
  var tabButtons = [0, 1].map(function (v) {
    var b = el('button');
    b.type = 'button';
    b.addEventListener('click', function () { view = v; draw(); body.scrollTop = 0; });
    tabs.appendChild(b);
    return b;
  });
  var cap = el('p', 'pv-cap');
  var body = el('div', 'pv-body');
  var badges = el('div', 'pv-badges');
  var note = el('p', 'pv-note', '예시 그림이며 실제 디자인은 달라집니다.');
  [head, tabs, cap, body, badges, note].forEach(function (n) { panel.appendChild(n); });

  var toggles = Array.prototype.slice.call(document.querySelectorAll('[data-preview-toggle]'));

  function setOpen(open, from) {
    document.body.classList.toggle('pv-open', open);
    toggles.forEach(function (b) { b.setAttribute('aria-expanded', String(open)); });
    if (open) {
      // 휴대폰에서는 아래 합계 줄 바로 위에 띄운다.
      var sumBar = document.getElementById('bar');
      document.body.style.setProperty('--bar-h', sumBar.offsetHeight ? sumBar.offsetHeight + 'px' : '0px');
      opener = from || null;
      draw();
      h.focus({ preventScroll: true });
    } else if (opener) {
      // 아래 합계 줄의 버튼은 숨겨졌을 수 있다.
      if (opener.offsetParent !== null) opener.focus({ preventScroll: true });
      opener = null;
    }
  }
  toggles.forEach(function (b) {
    b.addEventListener('click', function () { setOpen(!document.body.classList.contains('pv-open'), b); });
  });
  close.addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('pv-open')) setOpen(false);
  });

  function caption() {
    if (!focus) return '기능에 마우스를 올리거나 누르면 어디에 생기는지 표시합니다.';
    var name = '‘' + find(type.items, focus).name + '’ · ';
    if (HIDDEN[type.id].indexOf(focus) !== -1) return name + '화면에 보이지 않는 작업입니다.';
    var views = viewsOf(type, sel, focus);
    var other = views.length > 1 ? ' ' + VIEWS[type.id][view ? 0 : 1] + '에도 있습니다.' : '';
    return name + (sel[focus] ? '빨간 테두리 자리입니다.' : '넣으면 점선 자리에 생깁니다.') + other;
  }

  function draw() {
    if (!type) return;
    VIEWS[type.id].forEach(function (name, v) {
      tabButtons[v].textContent = name;
      tabButtons[v].setAttribute('aria-pressed', String(v === view));
    });
    cap.textContent = caption();
    var keep = body.scrollTop;
    body.innerHTML = render(type, view, sel, focus).svg;
    body.scrollTop = keep;
    badges.textContent = '';
    var shown = HIDDEN[type.id].filter(function (id) { return sel[id] || id === focus; });
    if (shown.length) {
      badges.appendChild(el('span', 'pv-badges-h', '화면 밖 작업'));
      shown.forEach(function (id) {
        var b = el('span', 'pv-badge' + (sel[id] ? '' : ' is-ghost') + (id === focus ? ' is-hl' : ''), find(type.items, id).name);
        b.dataset.feat = id;
        badges.appendChild(b);
      });
    }
    reveal();
  }

  // 가리킨 부분이 그림 칸 밖에 있으면 안으로 끌어온다.
  function reveal() {
    var mark = focus && body.querySelector('.pv-part.is-hl');
    if (!mark) return;
    var a = mark.getBoundingClientRect(), b = body.getBoundingClientRect();
    if (a.top >= b.top + 4 && a.bottom <= b.bottom - 4) return;
    body.scrollTop += a.height > b.height ? a.top - b.top - 12 : (a.top + a.height / 2) - (b.top + b.height / 2);
  }

  function point(id) {
    if (id === focus) return;
    focus = id;
    if (id && HIDDEN[type.id].indexOf(id) === -1) {
      var views = viewsOf(type, sel, id);
      if (views.length && views.indexOf(view) === -1) view = views[0];
    }
    draw();
  }

  function rowId(target) {
    var li = target && target.closest ? target.closest('.feat[data-id]') : null;
    return li ? li.dataset.id : null;
  }

  list.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return;
    var id = rowId(e.target);
    if (id !== ignore) { ignore = null; point(id); }
  });
  list.addEventListener('pointerleave', function (e) {
    if (e.pointerType === 'touch') return;
    ignore = null;
    point(null);
  });
  list.addEventListener('focusin', function (e) {
    var id = rowId(e.target);
    if (id !== ignore) point(id);
  });
  list.addEventListener('focusout', function (e) {
    var to = e.relatedTarget;
    // 휴대폰에서 줄을 누른 뒤 '예시 화면'을 열 때는 표시를 남겨 둔다.
    if (to && !list.contains(to) && !to.closest('#preview,[data-preview-toggle]')) point(null);
  });
  // 터치: 누른 줄을 표시한다. 뺀 경우에는 그림에서 바로 사라지게 둔다.
  // 체크박스를 직접 누르면 click이 선택 반영(change)보다 먼저 오므로 한 박자 뒤에 확인한다.
  list.addEventListener('click', function (e) {
    var id = rowId(e.target);
    if (!id) return;
    setTimeout(function () {
      if (sel[id]) { ignore = null; point(id); } else { ignore = id; point(null); }
    }, 0);
  });

  root.EstimatePreview = {
    update: function (nextType, nextSel, totalText) {
      if (type !== nextType) {
        view = 0;
        focus = null;
        ignore = null;
        body.scrollTop = 0;
      }
      type = nextType;
      sel = nextSel;
      total.textContent = totalText;
      // 뺄 수 없는 항목도 키보드로 가리킬 수 있게 한다.
      list.querySelectorAll('.feat.is-need').forEach(function (li) { li.tabIndex = 0; });
      draw();
    }
  };
})(this);
