// 따다소프트 사이트 보조 스크립트. 없어도 모든 내용이 보이고 링크가 동작한다.
(function () {
  var root = document.documentElement;
  root.classList.add('js');

  // 서비스: 분야마다 처음 3개만 보이고 '더 보기'로 펼친다.
  document.querySelectorAll('.svc-more').forEach(function (btn) {
    var list = document.getElementById(btn.getAttribute('aria-controls'));
    if (!list) return;
    var label = btn.textContent;
    btn.hidden = false;
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      list.classList.toggle('open', open);
      btn.textContent = open ? '접기' : label;
      if (open) {
        var first = list.querySelector('li.more a');
        if (first) first.focus({ preventScroll: true });
      }
    });
  });

  // 분야 바로가기로 이동하면 그 분야를 펼친다.
  function openGroupFromHash() {
    var id = location.hash.slice(1);
    if (!/^svc-/.test(id)) return;
    var btn = document.querySelector('.svc-more[aria-controls="' + id + '-list"]');
    if (btn && btn.getAttribute('aria-expanded') !== 'true') btn.click();
  }
  window.addEventListener('hashchange', openGroupFromHash);
  openGroupFromHash();

  // 모바일 메뉴: 항목을 누르면 닫는다. 바깥을 누르거나 Esc를 눌러도 닫는다.
  var menu = document.querySelector('details.menu');
  if (menu) {
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { menu.open = false; });
    });
    document.addEventListener('click', function (e) {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
    });
  }

  // 유입 표시: 광고·링크 주소의 utm 값을 이 탭에 기억했다가, 견적 메일 초안 끝에 한 줄로 넣는다.
  // 메일을 보내기 전에 지울 수 있고, 이 값은 서버로 보내지 않는다.
  (function () {
    var KEY = 'dd_src';
    try {
      var q = new URLSearchParams(location.search), parts = [];
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term'].forEach(function (k) {
        var v = (q.get(k) || '').replace(/[^\w.\-가-힣 ]/g, '').slice(0, 60);
        if (v) parts.push(k.slice(4) + '=' + v);
      });
      if (parts.length) sessionStorage.setItem(KEY, parts.join(' '));
      else if (!sessionStorage.getItem(KEY) && document.referrer) {
        var h = new URL(document.referrer).hostname;
        if (h && h !== location.hostname) sessionStorage.setItem(KEY, 'referrer=' + h);
      }
    } catch (e) {}
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="mailto:"]');
      if (!a) return;
      try {
        var src = sessionStorage.getItem(KEY) || 'direct';
        var u = new URL(a.href);
        var body = u.searchParams.get('body') || '';
        if (body.indexOf('유입:') === -1) {
          body += (body ? '\n' : '') + '\n(유입: ' + src + ' / ' + location.pathname + ')';
          u.searchParams.set('body', body);
          a.href = u.toString().replace(/\+/g, '%20');
        }
      } catch (e) {}
    });
  })();

  // 메일 주소 복사: 메일 앱이 없는 컴퓨터를 위한 버튼.
  document.querySelectorAll('.copy-mail').forEach(function (btn) {
    if (!navigator.clipboard) return;
    btn.hidden = false;
    var label = btn.textContent;
    btn.addEventListener('click', function () {
      navigator.clipboard.writeText(btn.dataset.copy).then(function () {
        btn.textContent = '복사했습니다';
        setTimeout(function () { btn.textContent = label; }, 2000);
      });
    });
  });
})();
