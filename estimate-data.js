// 견적 계산기 단가 데이터. 금액·작업일·설명은 이 파일에서만 고친다.
// price: 만원(부가세 별도). days: 더해지는 작업일. need: 먼저 넣어야 하는 항목 id.
// group: 'need' 필수, 'drop' 기본 포함(뺄 수 있음), 'add' 추가 가능.
// cats: 화면에 묶어 보여 주는 분류와 순서. 모든 항목이 한 분류에 한 번씩 들어가야 한다.
// max/def: 개수를 고르는 항목(price·days는 1개당).
// presets: 예시 구성(set은 필수 외에 넣을 항목과 개수).
// app: 아이폰·안드로이드를 둘 다 만들 때 both.rate만큼 더해지는 항목.
(function (root) {
  var DATA = {
    updated: '2026-12-10',
    email: 'dy@ddadasoft.com',
    vat: 0.1,
    types: [
      {
        id: 'site', name: '소개·랜딩 홈페이지', short: '회사·가게 소개, 이벤트 한 장', baseDays: 5,
        cats: [
          { name: '화면·페이지', items: ['main', 'pages', 'lang'] },
          { name: '직접 관리', items: ['login', 'edit', 'board', 'gallery'] },
          { name: '문의·예약', items: ['inquiry', 'booking', 'call', 'map'] },
          { name: '오픈·검색·통계', items: ['open', 'seo', 'stats'] }
        ],
        presets: [
          { id: 'one', name: '한 장 홍보 페이지', desc: '소개 한 장과 문의 받기', set: { inquiry: 1 } },
          { id: 'company', name: '회사 홈페이지', desc: '5쪽 안팎, 글·사진 직접 수정', set: { pages: 4, inquiry: 1, login: 1, edit: 1, seo: 1 } },
          { id: 'booking', name: '사례·예약 홈페이지', desc: '작업 사례 올리기와 온라인 예약', set: { pages: 5, inquiry: 1, login: 1, edit: 1, gallery: 1, booking: 1 } }
        ],
        items: [
          { id: 'main', group: 'need', name: '첫 화면·소개 한 장', desc: '휴대폰·컴퓨터에 맞는 첫 화면과 서비스 안내, 개인정보 처리방침', price: 30 },
          { id: 'open', group: 'need', name: '설치·오픈', desc: '서버·도메인 설정, 보안 연결(https), 오픈', price: 20 },
          { id: 'pages', group: 'drop', name: '페이지 추가', desc: '회사 소개, 서비스 안내처럼 따로 여는 화면', price: 10, days: 1, max: 15, def: 3, unit: '장' },
          { id: 'inquiry', group: 'drop', name: '문의 폼·이메일 알림', desc: '방문자가 남긴 문의를 이메일로 받기', price: 15, days: 2 },
          { id: 'login', group: 'add', name: '관리자 로그인', desc: '운영자만 들어가는 관리 화면', price: 15, days: 1 },
          { id: 'edit', group: 'add', name: '글·사진 직접 바꾸기', desc: '문구와 이미지를 관리 화면에서 수정', price: 30, days: 3, need: ['login'] },
          { id: 'board', group: 'add', name: '공지·소식 게시판', desc: '관리자가 글을 올리면 사이트에 표시', price: 25, days: 2, need: ['login'] },
          { id: 'gallery', group: 'add', name: '작업 사례 갤러리', desc: '사례와 사진을 관리 화면에서 올리고 숨기기', price: 40, days: 4, need: ['login'] },
          { id: 'booking', group: 'add', name: '온라인 예약', desc: '방문자가 날짜·시간을 고르고, 관리자가 확인', price: 60, days: 6, need: ['login'] },
          { id: 'map', group: 'add', name: '지도·오시는 길', desc: '지도에 위치 표시, 길찾기 연결', price: 5, days: 1 },
          { id: 'call', group: 'add', name: '전화·카카오톡 바로 연결', desc: '버튼 한 번으로 전화나 채팅 열기', price: 5, days: 0 },
          { id: 'lang', group: 'add', name: '언어 1개 추가', desc: '영어 등 다른 언어 화면 (번역문은 고객 준비)', price: 30, days: 3 },
          { id: 'seo', group: 'add', name: '검색 등록·기본 검색 노출 설정', desc: '네이버·구글에 사이트 등록, 검색용 제목과 설명', price: 10, days: 1 },
          { id: 'stats', group: 'add', name: '방문 통계 설치', desc: '방문 수와 문의 버튼 클릭 확인', price: 10, days: 1 }
        ],
        consult: [
          { id: 'brand', name: '로고·브랜드 디자인, 사진·영상 제작', desc: '결과물 종류와 수량에 따라 다릅니다' },
          { id: 'move', name: '기존 사이트의 글 대량 이전', desc: '옮길 자료의 양과 형식을 먼저 확인합니다' }
        ]
      },
      {
        id: 'broker', name: '업체 중개·시공 사례', short: '업체와 사례를 보여 주고 연락 연결', baseDays: 20,
        cats: [
          { name: '소비자 화면', items: ['main', 'list', 'detail', 'calc', 'map'] },
          { name: '상담·후기', items: ['inquiry', 'review', 'review-write'] },
          { name: '회원·업체 참여', items: ['member', 'apply', 'vendor'] },
          { name: '관리자 화면', items: ['login', 'company', 'case'] },
          { name: '오픈·검색·통계', items: ['open', 'seo', 'stats'] }
        ],
        presets: [
          { id: 'min', name: '기본 중개 사이트', desc: '사례 찾기, 업체 연락, 관리자', set: {  } },
          { id: 'lead', name: '상담·후기까지', desc: '문의 접수와 후기 표시 추가', set: { inquiry: 1, review: 1 } },
          { id: 'join', name: '업체가 직접 참여', desc: '회원, 후기 작성, 업체가 사례 등록', set: { inquiry: 1, review: 1, 'review-write': 1, apply: 1, member: 1, vendor: 1 } }
        ],
        items: [
          { id: 'main', group: 'need', name: '메인·서비스 소개', desc: '모바일·PC 첫 화면, 서비스 안내, 개인정보 처리방침', price: 30 },
          { id: 'list', group: 'need', name: '시공 사례 목록·검색', desc: '주거/상업, 평수, 업체 분류를 골라 사례 찾기', price: 45 },
          { id: 'detail', group: 'need', name: '사례 상세·업체 연락', desc: '사진 넘겨보기, 업체에 전화·문자 바로 연결', price: 30 },
          { id: 'login', group: 'need', name: '관리자 로그인', desc: '운영자만 들어가는 관리 화면', price: 15 },
          { id: 'company', group: 'need', name: '업체·분류 관리', desc: '업체 등록·수정·삭제, 업체 분류 추가·변경', price: 30 },
          { id: 'case', group: 'need', name: '사례·사진 관리', desc: '사례 올리기·수정·숨기기, 사진 용량 자동 줄이기', price: 40 },
          { id: 'open', group: 'need', name: '설치·오픈', desc: '서버·도메인 설정, 보안 연결(https), 오픈', price: 20 },
          { id: 'inquiry', group: 'drop', name: '상담 신청 접수', desc: '신청 폼, 이메일 알림, 접수 목록', price: 20, days: 0 },
          { id: 'review', group: 'drop', name: '후기 등록·표시', desc: '받은 후기를 관리자가 등록해 표시', price: 20, days: 0 },
          { id: 'review-write', group: 'add', name: '소비자 후기 직접 작성', desc: '소비자가 쓰고 관리자가 승인하면 공개, 도배 방지', price: 50, days: 5, need: ['review'] },
          { id: 'apply', group: 'add', name: '업체 입점 신청 접수', desc: '업체가 신청서를 내면 관리 화면에서 확인', price: 15, days: 2 },
          { id: 'calc', group: 'add', name: '간단 견적 계산', desc: '평수 등을 넣으면 예상 금액 표시 (단가 자료 필요)', price: 35, days: 4 },
          { id: 'member', group: 'add', name: '회원가입·로그인', desc: '소비자 계정, 비밀번호 다시 설정', price: 60, days: 6 },
          { id: 'vendor', group: 'add', name: '업체가 직접 사례 등록', desc: '업체 계정으로 올리고 관리자가 승인', price: 110, days: 11 },
          { id: 'map', group: 'add', name: '지도에서 업체 위치 보기', desc: '지도에 업체 위치 표시', price: 15, days: 2 },
          { id: 'seo', group: 'add', name: '검색 등록·기본 검색 노출 설정', desc: '네이버·구글에 사이트 등록, 검색용 제목과 설명', price: 10, days: 1 },
          { id: 'stats', group: 'add', name: '방문 통계 설치', desc: '방문 수와 연락 버튼 클릭 확인', price: 10, days: 1 }
        ],
        consult: [
          { id: 'pay', name: '온라인 결제·정산', desc: '돈이 오가는 방식에 따라 범위가 크게 다릅니다' },
          { id: 'ads', name: '업체 광고 상품 판매', desc: '노출 규칙과 요금 방식을 먼저 정합니다' },
          { id: 'qna', name: '질문·답변 게시판', desc: '답변 담당과 공개 범위를 먼저 정합니다' },
          { id: 'sms', name: '문자·알림톡 발송, 업체 시스템 연동', desc: '발송 업체와 연동 대상을 확인합니다' }
        ]
      },
      {
        id: 'shop', name: '쇼핑몰', short: '상품 소개부터 주문까지', baseDays: 22,
        cats: [
          { name: '상품 화면·후기', items: ['main', 'list', 'detail', 'review', 'qna'] },
          { name: '장바구니·주문·결제', items: ['cart', 'npay', 'order', 'pg', 'ship', 'coupon'] },
          { name: '회원', items: ['member', 'social', 'history'] },
          { name: '상품 관리', items: ['login', 'goods', 'move'] },
          { name: '오픈·검색·통계', items: ['open', 'seo', 'stats'] }
        ],
        presets: [
          { id: 'catalog', name: '결제 없는 상품몰', desc: '상품 보기와 장바구니', set: {  } },
          { id: 'npay', name: '네이버페이 쇼핑몰', desc: '네이버페이 주문서로 결제', set: { npay: 1 } },
          { id: 'member', name: '회원·카드결제 쇼핑몰', desc: '회원, 결제, 주문 내역, 배송비', set: { order: 1, pg: 1, member: 1, social: 1, history: 1, ship: 1 } }
        ],
        items: [
          { id: 'main', group: 'need', name: '메인·소개', desc: '첫 화면, 가게 안내, 약관·개인정보 처리방침 화면', price: 30 },
          { id: 'list', group: 'need', name: '상품 목록·분류·검색', desc: '분류를 고르고 이름으로 상품 찾기', price: 45 },
          { id: 'detail', group: 'need', name: '상품 상세·옵션', desc: '사진, 규격·옵션 선택, 가격 표시', price: 35 },
          { id: 'cart', group: 'need', name: '장바구니', desc: '여러 상품 담기, 수량 바꾸기, 합계 보기', price: 25 },
          { id: 'login', group: 'need', name: '관리자 로그인', desc: '운영자만 들어가는 관리 화면', price: 15 },
          { id: 'goods', group: 'need', name: '상품·분류 관리', desc: '상품 등록·수정·숨기기, 분류 바꾸기', price: 40 },
          { id: 'open', group: 'need', name: '설치·오픈', desc: '서버·도메인 설정, 보안 연결(https), 오픈', price: 20 },
          { id: 'npay', group: 'drop', name: '네이버페이 주문 연동', desc: '네이버페이 주문서로 넘겨 결제 (가맹 신청은 고객)', price: 60, days: 5 },
          { id: 'order', group: 'add', name: '주문 관리', desc: '들어온 주문 목록 보기, 처리 상태 바꾸기', price: 40, days: 4 },
          { id: 'pg', group: 'add', name: '카드·간편결제', desc: '사이트에서 결제창 열기 (결제 대행사 가입은 고객)', price: 80, days: 8, need: ['order'] },
          { id: 'member', group: 'add', name: '회원가입·로그인', desc: '고객 계정, 비밀번호 다시 설정', price: 45, days: 5 },
          { id: 'social', group: 'add', name: '간편 로그인', desc: '카카오·네이버 계정으로 로그인', price: 15, days: 2, need: ['member'] },
          { id: 'history', group: 'add', name: '고객 주문 내역', desc: '고객이 자기 주문과 상태 확인', price: 30, days: 3, need: ['member', 'order'] },
          { id: 'ship', group: 'add', name: '배송비·묶음 할인 규칙', desc: '금액·수량에 따라 배송비와 할인 자동 계산', price: 30, days: 3 },
          { id: 'coupon', group: 'add', name: '쿠폰·적립금', desc: '발급, 사용, 잔액 확인', price: 55, days: 5, need: ['member', 'pg'] },
          { id: 'review', group: 'add', name: '상품 후기 작성', desc: '고객이 쓰고 관리자가 승인하면 공개', price: 50, days: 5, need: ['member'] },
          { id: 'qna', group: 'add', name: '상품 문의 게시판', desc: '고객 질문에 관리자가 답변', price: 25, days: 2 },
          { id: 'move', group: 'add', name: '기존 상품 옮기기', desc: '쓰던 쇼핑몰의 상품 300개 이내를 새 사이트로 이전', price: 50, days: 5 },
          { id: 'seo', group: 'add', name: '검색 등록·기본 검색 노출 설정', desc: '네이버·구글에 사이트 등록, 검색용 제목과 설명', price: 10, days: 1 },
          { id: 'stats', group: 'add', name: '방문 통계 설치', desc: '방문 수와 구매 버튼 클릭 확인', price: 10, days: 1 }
        ],
        consult: [
          { id: 'claim', name: '취소·반품·교환 자동 처리', desc: '결제사와 환불 규칙에 따라 범위가 다릅니다' },
          { id: 'erp', name: '재고·택배·회계 프로그램 연동', desc: '연동할 프로그램의 제공 방식을 확인합니다' },
          { id: 'market', name: '여러 판매자 입점·정산', desc: '정산 규칙을 먼저 정합니다' },
          { id: 'sub', name: '정기 결제·구독', desc: '결제 주기와 해지 규칙을 먼저 정합니다' }
        ]
      },
      {
        id: 'admin', name: '관리자·업무 시스템', short: '엑셀로 하던 일을 화면으로', baseDays: 10,
        cats: [
          { name: '기본 업무 화면', items: ['design', 'crud', 'more', 'open'] },
          { name: '로그인·권한·승인', items: ['login', 'role', 'approve', 'history'] },
          { name: '자료 올리기·내려받기', items: ['import', 'export', 'file', 'doc', 'move'] },
          { name: '현황·알림·연동', items: ['dash', 'mail', 'sms', 'api'] }
        ],
        presets: [
          { id: 'one', name: '목록 하나 관리', desc: '한 가지 자료를 등록하고 찾기', set: {  } },
          { id: 'two', name: '목록 두 개와 엑셀', desc: '예: 고객과 주문, 엑셀 저장', set: { more: 1, export: 1 } },
          { id: 'flow', name: '권한·승인·현황판', desc: '여러 직원이 쓰는 업무 화면', set: { more: 1, export: 1, role: 1, approve: 1, dash: 1 } }
        ],
        items: [
          { id: 'design', group: 'need', name: '업무 흐름·화면 정리', desc: '누가 무엇을 입력하고 확인하는지 정리', price: 30 },
          { id: 'login', group: 'need', name: '관리자 로그인', desc: '등록된 사람만 접속', price: 15 },
          { id: 'crud', group: 'need', name: '관리 대상 1종', desc: '예: 고객, 주문, 재고. 목록·검색·등록·수정·삭제', price: 40 },
          { id: 'open', group: 'need', name: '설치·오픈', desc: '서버·도메인 설정, 보안 연결(https), 오픈', price: 20 },
          { id: 'more', group: 'drop', name: '관리 대상 추가', desc: '관리할 목록이 하나 더 늘 때마다', price: 30, days: 3, max: 10, def: 1, unit: '종' },
          { id: 'export', group: 'drop', name: '엑셀 내려받기', desc: '목록을 엑셀 파일로 저장', price: 15, days: 1 },
          { id: 'role', group: 'add', name: '직원별 권한', desc: '사람마다 볼 수 있고 고칠 수 있는 범위 나누기', price: 30, days: 3 },
          { id: 'import', group: 'add', name: '엑셀로 한 번에 등록', desc: '파일을 올려 여러 건 등록, 잘못된 줄 표시', price: 25, days: 3 },
          { id: 'dash', group: 'add', name: '통계·현황판', desc: '기간별 합계와 그래프', price: 40, days: 4 },
          { id: 'history', group: 'add', name: '변경 기록', desc: '누가 언제 무엇을 바꿨는지 남기기', price: 20, days: 2 },
          { id: 'approve', group: 'add', name: '승인 절차', desc: '요청하면 담당자가 확인하고 승인·반려', price: 40, days: 4, need: ['role'] },
          { id: 'file', group: 'add', name: '파일·사진 첨부', desc: '항목에 문서나 사진 올리기', price: 15, days: 2 },
          { id: 'doc', group: 'add', name: '문서 PDF 출력', desc: '견적서, 거래명세서 같은 양식 1종', price: 30, days: 3 },
          { id: 'mail', group: 'add', name: '이메일 알림', desc: '새 등록이나 상태 변경을 메일로 알림', price: 15, days: 1 },
          { id: 'sms', group: 'add', name: '문자·알림톡 발송', desc: '발송 업체 1곳 연결 (발송료는 별도)', price: 30, days: 3 },
          { id: 'api', group: 'add', name: '외부 서비스 연동 1종', desc: '공개된 연결 방식(API)이 있는 서비스와 자료 주고받기', price: 40, days: 4 },
          { id: 'move', group: 'add', name: '기존 자료 옮기기', desc: '쓰던 엑셀 자료를 정리해 넣기', price: 25, days: 3 }
        ],
        consult: [
          { id: 'erp', name: 'ERP·회계 프로그램 연동', desc: '연동할 프로그램의 제공 방식을 확인합니다' },
          { id: 'chat', name: '실시간 채팅·실시간 현황', desc: '동시 사용자 수와 화면 범위를 확인합니다' },
          { id: 'sec', name: '보안 심사·인증 대응', desc: '필요한 기준과 제출 서류를 확인합니다' }
        ]
      },
      {
        id: 'app', name: '모바일 앱', short: '아이폰·안드로이드, 스토어 등록까지', baseDays: 21,
        platforms: [{ id: 'ios', name: '아이폰' }, { id: 'android', name: '안드로이드' }, { id: 'both', name: '둘 다' }],
        both: { rate: 0.5, dayRate: 0.3, name: '아이폰·안드로이드 함께', desc: '두 번째 휴대폰용 제작·확인·출시' },
        cats: [
          { name: '앱 화면·출시', items: ['design', 'base', 'screen', 'lang', 'store'] },
          { name: '휴대폰 기능', items: ['alarm', 'widget', 'map', 'cloud'] },
          { name: '서버·회원', items: ['server', 'member', 'social', 'push', 'webadmin'] },
          { name: '앱 안 결제', items: ['iap'] }
        ],
        presets: [
          { id: 'simple', name: '간단한 앱', desc: '휴대폰 1종, 화면 4개 이내', set: {  }, platform: 'ios' },
          { id: 'both', name: '아이폰·안드로이드 함께', desc: '간단한 앱을 두 기기에', set: {  }, platform: 'both' },
          { id: 'service', name: '회원이 있는 서비스 앱', desc: '두 기기, 서버, 알림, 관리자 웹', set: { screen: 4, server: 1, member: 1, social: 1, push: 1, webadmin: 1 }, platform: 'both' }
        ],
        items: [
          { id: 'design', group: 'need', name: '화면·흐름 정리', desc: '필요한 화면과 이동 순서 정리', price: 30 },
          { id: 'base', group: 'need', name: '앱 기본 화면 4개 이내', desc: '자료는 휴대폰 안에 저장', price: 90, app: true },
          { id: 'store', group: 'need', name: '스토어 제출·출시', desc: '앱스토어·플레이스토어 설명과 이미지 준비, 심사 대응 (개발자 계정은 고객)', price: 20, app: true },
          { id: 'screen', group: 'add', name: '화면 추가', desc: '기본 4개를 넘는 화면', price: 15, app: true, days: 2, max: 20, def: 0, unit: '개' },
          { id: 'cloud', group: 'add', name: '기기 간 동기화', desc: '같은 계정의 휴대폰·태블릿에서 같은 자료 보기', price: 40, app: true, days: 4 },
          { id: 'widget', group: 'add', name: '홈 화면 위젯', desc: '앱을 열지 않고 정보 확인', price: 35, app: true, days: 4 },
          { id: 'alarm', group: 'add', name: '기기 알림', desc: '정한 시간에 알림 보내기', price: 15, app: true, days: 1 },
          { id: 'server', group: 'add', name: '서버·자료 저장', desc: '여러 사용자의 자료를 서버에 저장', price: 60, days: 6 },
          { id: 'member', group: 'add', name: '회원가입·로그인', desc: '사용자 계정, 탈퇴 처리', price: 45, app: true, days: 5, need: ['server'] },
          { id: 'social', group: 'add', name: '간편 로그인', desc: 'Apple·Google·카카오 등 계정으로 로그인', price: 15, app: true, days: 2, need: ['member'] },
          { id: 'push', group: 'add', name: '푸시 알림', desc: '서버에서 사용자에게 알림 보내기', price: 35, app: true, days: 3, need: ['server'] },
          { id: 'webadmin', group: 'add', name: '관리자 웹', desc: '컴퓨터에서 사용자와 자료 관리', price: 55, days: 5, need: ['server'] },
          { id: 'map', group: 'add', name: '지도·위치', desc: '지도 표시, 내 위치 기준 보기', price: 35, app: true, days: 3 },
          { id: 'iap', group: 'add', name: '앱 안 결제·구독', desc: '앱스토어·플레이스토어 결제 1종 (수수료는 스토어 정책)', price: 80, app: true, days: 8 },
          { id: 'lang', group: 'add', name: '언어 1개 추가', desc: '영어 등 다른 언어 화면 (번역문은 고객 준비)', price: 25, app: true, days: 2 }
        ],
        consult: [
          { id: 'chat', name: '실시간 채팅', desc: '대화 방식과 신고·차단 범위를 확인합니다' },
          { id: 'media', name: '카메라·영상 가공 기능', desc: '필요한 처리 내용을 먼저 확인합니다' }
        ]
      },
      {
        id: 'auto', name: 'AI·업무 자동화', short: '반복 작업, 챗봇, 외부 연동', baseDays: 7,
        cats: [
          { name: '자동화 작업', items: ['design', 'job', 'jobs', 'schedule', 'open'] },
          { name: '결과 확인·알림', items: ['screen', 'login', 'alert', 'sheet'] },
          { name: 'AI 챗봇·연동', items: ['chatbot', 'docs', 'bot', 'api'] }
        ],
        presets: [
          { id: 'job', name: '반복 작업 하나', desc: '손으로 하던 일 하나를 자동으로', set: {  } },
          { id: 'daily', name: '매일 모아 표로 받기', desc: '정해진 시간 실행, 표 저장, 실패 알림', set: { schedule: 1, sheet: 1, alert: 1 } },
          { id: 'chat', name: 'AI 챗봇', desc: '질문하면 답하는 화면까지', set: { screen: 1, chatbot: 1 } }
        ],
        items: [
          { id: 'design', group: 'need', name: '업무 확인·흐름 정리', desc: '지금 손으로 하는 순서와 예외 확인', price: 20 },
          { id: 'job', group: 'need', name: '자동화 작업 1개', desc: '예: 자료 모으기, 정리하기, 보내기, AI로 분류·요약', price: 40 },
          { id: 'open', group: 'need', name: '설치·사용 안내', desc: '실행 환경 설정, 사용 방법 문서', price: 10 },
          { id: 'screen', group: 'drop', name: '결과 확인 화면', desc: '실행 결과를 웹 화면에서 보고 내려받기', price: 30, days: 3 },
          { id: 'alert', group: 'drop', name: '실패 알림', desc: '작업이 멈추면 메일이나 메신저로 알림', price: 10, days: 1 },
          { id: 'jobs', group: 'add', name: '자동화 작업 추가', desc: '작업이 하나 더 늘 때마다', price: 35, days: 3, max: 10, def: 0, unit: '개' },
          { id: 'schedule', group: 'add', name: '정해진 시간 자동 실행', desc: '매일·매주 같은 시간에 실행', price: 15, days: 1 },
          { id: 'sheet', group: 'add', name: '엑셀·시트로 정리', desc: '결과를 정한 양식의 표로 저장', price: 15, days: 1 },
          { id: 'chatbot', group: 'add', name: 'AI 챗봇 화면', desc: '질문을 넣으면 AI가 답하는 화면 (AI 사용료는 별도)', price: 60, days: 6 },
          { id: 'docs', group: 'add', name: '우리 문서로 답하기', desc: '문서 100개 이내를 찾아 근거와 함께 답변', price: 100, days: 10, need: ['chatbot'] },
          { id: 'bot', group: 'add', name: '메신저 봇', desc: '텔레그램·디스코드·슬랙 중 1곳 연결', price: 25, days: 3 },
          { id: 'api', group: 'add', name: '외부 서비스 연동 1종', desc: '공개된 연결 방식(API)이 있는 서비스와 자료 주고받기', price: 40, days: 4 },
          { id: 'login', group: 'add', name: '로그인', desc: '정해진 사람만 화면에 접속', price: 15, days: 1, need: ['screen'] }
        ],
        consult: [
          { id: 'erp', name: '사내 시스템·ERP 연동', desc: '접속 방식과 보안 조건을 확인합니다' },
          { id: 'train', name: 'AI 모델 직접 학습', desc: '학습 자료와 목표를 먼저 확인합니다' },
          { id: 'bulk', name: '대량 문서·음성·이미지 처리', desc: '양과 필요한 정확도를 먼저 확인합니다' }
        ]
      }
    ]
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  else root.ESTIMATE_DATA = DATA;
})(this);
