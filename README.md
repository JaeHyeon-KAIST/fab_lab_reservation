# Fab Lab Reservation

Fab Lab 예약 페이지와 Google Apps Script 백엔드 구성에 대한 문서입니다. 예약 가능한 시간표를 Google 스프레드시트와 연동하여 관리하며, 예외 시간/운영자 메일 알림 등을 지원합니다.

## 구조 개요

- `src/` – React 프런트엔드 소스
  - `App.js` – 예약 UI 및 Apps Script API 연동
  - `constants/messages.js` – 화면에 표시되는 모든 문구/에러 메시지 관리
- `apps-script/Code.gs` – Google Apps Script 백엔드 (시트 읽기/쓰기, 알림 메일)
- Google 스프레드시트 시트 구성
  - `오픈시간` – 요일/시간별 기본 운영 담당자 정보
  - `예외시간` – 특정 날짜·시간에 대한 운영 여부 우선 적용 (운영/비운영)
  - `예약현황` – 프런트엔드에서 저장되는 예약 정보 (예약자, 날짜, 시간, 장비, 확인여부)
  - `운영자` – 예약 발생 시 알림 메일을 받을 운영자 이메일 목록

## 동작 흐름

1. 프런트엔드에서 초기 로딩 시 Apps Script Web App으로 GET 요청 → 주차별 운영 가능 시간표와 장비 목록 수신
2. 사용자가 시간/장비/예약자 이름을 입력하면 POST 요청으로 예약 기록을 추가
3. Apps Script는 예약을 `예약현황` 시트에 추가하고, `운영자` 시트의 이메일 주소 전체에 알림 메일 발송
4. 예외 시간(`예외시간` 시트)에 등록된 운영 여부가 있다면 기본 운영 정보보다 우선 적용

## 프런트엔드 설정

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm start

# 프로덕션 빌드
npm run build
```

환경 변수(`.env`)에 Apps Script 배포 URL을 설정해야 합니다.

```bash
REACT_APP_APPS_SCRIPT_URL=https://script.google.com/macros/s/DEPLOYMENT_ID/exec
```

문구 변경 시 `src/constants/messages.js`만 수정하면 됩니다. UI 텍스트, 에러 문구, 성공 메시지를 한 곳에서 관리하도록 정리되어 있습니다.

## Apps Script 배포 방법

1. `apps-script/Code.gs` 내용을 Apps Script 프로젝트에 복사
2. 시트 ID (`SHEET_ID`)와 장비 목록 (`TOOL_LIST`) 등 상수 확인 및 수정
3. `Deploy ▶ New deployment` 또는 기존 배포 수정으로 Web App 재배포
   - Execute as: 본인 계정
   - Who has access: Anyone (익명 액세스)
4. 새로 발급된 Web App URL을 `.env`의 `REACT_APP_APPS_SCRIPT_URL`에 갱신

## 스프레드시트 시트 형식

### 오픈시간

| A열 | B열 이후 |
| --- | -------- |
| 시간 (예: `오전 9:00:00` 또는 `09:00`) | 월~일 담당자 이름 (공백이면 운영 불가) |

### 예외시간

| A열 (날짜) | B열 (시간) | C열 (운영 여부) |
| --------- | ---------- | ---------------- |
| 예: `2025. 10. 24` | 예: `오전 12:30:00` | `운영` 또는 `비운영` (대소문자 무관) |

> 예외 시트에 값이 있는 경우 기본 시트보다 우선 적용됩니다.

### 예약현황

| A열 | B열 | C열 | D열 | E열 |
| --- | ---- | ---- | ---- | ---- |
| 예약자 | 날짜 (`yyyy-MM-dd`) | 시간 (`HH:mm`) | 장비 이름 | 확인여부 (`x` 기본) |

### 운영자

| A열 |
| --- |
| 이메일 주소 (행마다 1개) |

## 메일 알림

Apps Script는 예약이 등록될 때 `운영자` 시트의 모든 이메일 주소로 다음 내용의 메일을 보냅니다.

```
Subject: [Fab Lab] 새로운 예약 요청 - YYYY-MM-DD HH:mm

새로운 예약이 접수되었습니다.

예약자: …
예약 날짜: …
예약 시간: …
장비: …

확인 후 예약현황 시트에서 처리해 주세요.
```

## 커스터마이징 포인트

- 장비 목록 변경: `apps-script/Code.gs`의 `TOOL_LIST`
- 성공 안내 문구 수정: `src/constants/messages.js`의 `SUCCESS_MESSAGE_LINES`
- UI/에러 문구 수정: `src/constants/messages.js`의 `UI_TEXT`, `ERROR_MESSAGES`
- 예약 가능 기간 로직: `apps-script/Code.gs`의 `getBookingWindow()` (현재 주 시작 ~ 3주차 일요일까지)

## 배포 메모

- Apps Script 저장 후 반드시 **Deploy ▶ Manage deployments**에서 재배포해야 변경 사항이 반영됩니다.
- `.env` 변경 후 React 개발 서버를 재시작하거나 Production 빌드는 다시 실행해야 합니다.

