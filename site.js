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
