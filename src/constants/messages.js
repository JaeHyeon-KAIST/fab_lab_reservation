export const SUCCESS_MESSAGE_LINES = [
  '예약 되었습니다. 담당자가 확인 후 연락드리겠습니다.',
  '다음 날까지 연락이 없으면 카카오톡으로 메시지를 보내 주세요.',
  '담당자: 이재현 / 유소현',
];

export const UI_TEXT = {
  appTitle: '정인서 융합창의공작실 예약',
  availabilityLabel: '예약 가능 기간',
  scheduleSectionTitle: '예약 가능 시간',
  schedule: {
    timeHeader: '시간',
    loading: '불러오는 중...',
    empty: '예약 가능한 시간이 없습니다.',
    prevWeekAria: '이전 주 보기',
    nextWeekAria: '다음 주 보기',
    prevSymbol: '‹',
    nextSymbol: '›',
    noWeek: '예약 가능한 주가 없습니다.',
    slotStates: {
      closed: '운영 없음',
      past: '지난 시간대',
      open: '예약 가능',
      empty: '운영 없음',
    },
    mobileLabels: {
      closed: '불가',
      past: '지난',
      open: '가능',
      empty: '-',
    },
  },
  summary: {
    placeholder: '예약할 시간대를 선택해 주세요.',
    staffLabel: '담당자',
    toolLabel: '장비',
  },
  forms: {
    reservationSectionTitle: '예약 정보 입력',
    toolLabel: '장비 선택',
    toolPlaceholder: '장비를 선택해 주세요',
    toolEmptyOption: '선택할 장비가 없습니다',
    nameLabel: '예약자 이름',
    namePlaceholder: '예약자 이름을 입력하세요',
  },
  note: '운영 담당자가 지정된 시간만 예약할 수 있습니다. 이외 시간대는 문의 주세요.',
  buttons: {
    submit: '예약하기',
    submitting: '예약 중...',
  },
  contact: {
    title: '예약 안내',
    body: '예약 후 담당자 확인 절차가 진행됩니다. 다음 날까지 연락이 없으면 카카오톡으로 문의해 주세요.',
    staff: '담당자: 이재현 · 유소현',
  },
  modal: {
    title: '예약 완료',
    confirm: '확인',
  },
  aria: {
    closeErrorBanner: '오류 메시지 닫기',
  },
};

export const ERROR_MESSAGES = {
  missingUrl: 'Apps Script URL이 설정되지 않았습니다.',
  parseError: 'Apps Script 응답을 JSON으로 파싱하지 못했습니다.',
  requestFailed: (status) => `Apps Script 오류 (status: ${status})`,
  configMissing: 'Apps Script 배포 URL을 설정해 주세요.',
  fetchFailed: '예약 정보를 불러오지 못했습니다.',
  slotNotSelected: '예약할 시간대를 먼저 선택해 주세요.',
  toolNotSelected: '장비를 선택해 주세요.',
  nameRequired: '예약자 이름을 입력해 주세요.',
  saveFailed: '예약을 저장하지 못했습니다.',
};
