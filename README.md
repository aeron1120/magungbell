# 마중벨 · CALS 농촌교통 시연

군청 배차관제와 정류장 단말에서 같은 차량의 모의 운행을 보여 주는 웹 앱입니다. 연습용 예약을 사용하며 실제 차량에 배차하거나 GPS를 수집하지 않습니다.

## 호출부터 탑승까지

1. 노트북의 [배차관제](https://magungbell.a01085519047.workers.dev/#dispatch)에서 **휴대폰 연결**을 누릅니다. 처음 시연할 때는 상단 **?** 또는 [단계별 안내](https://magungbell.a01085519047.workers.dev/#tutorial)를 이용하세요.
2. 휴대폰 기본 카메라로 QR을 읽습니다. 한 기기로 연습할 때는 **단말 새 창**을 누릅니다.
3. 단말에서 출발 정류장, 목적지, 인원을 선택해 **호출벨 누르기**를 누릅니다. 관제에는 접수 내역과 추천 차량이 표시됩니다. 한 세션은 한 정류장 단말의 호출 한 건을 공유합니다.
4. 노트북에서 차량과 배속을 선택하고 **배차 확정**을 누릅니다. 이제 양쪽에 Google 지도와 도착 예정시각이 표시됩니다. 60배속에서 1초는 모의 운행 1분에 해당합니다.
5. 정류장 도착 시 자동으로 멈춥니다. 단말에서 차량을 확인하고 **탑승 완료**를 누르면 관제에 확인 시각이 기록되고 승객 탑승 구간이 시작됩니다. 발표 시간이 짧으면 노트북에서 **승차지 도착으로 이동**을 누를 수 있습니다.
6. 하차 후 **다시 시연**을 누르면 QR을 유지한 채 새 호출을 받습니다. 마치면 **연결 종료**를 누릅니다.

QR은 1시간 동안 유효합니다. 받은 사람은 호출, 탑승 확인 및 재생 제어를 할 수 있습니다. 링크를 외부에 공개하지 마세요. [기존 예약·배차·통계 안내](https://magungbell.a01085519047.workers.dev/#tour)는 별도로 사용할 수 있습니다. 기존 운행을 공유할 때는 미리보기 또는 확정 후 지도 상단의 **운행 공유**를 선택합니다.

## 구현

- React와 Vite로 관제 화면과 단말 화면을 빌드합니다. Cloudflare Workers가 정적 파일과 API를 제공합니다.
- D1에 시연용 운행일과 실습 데이터를 저장합니다. 브라우저별 난수로 연습 데이터를 구분합니다. 실사용 인증을 갖춘 서비스가 아니므로 실제 승객 정보는 입력하지 마세요.
- 호출벨 체험은 평소의 예약 데이터와 분리됩니다. 세션별 Durable Object의 SQLite 테이블에 호출 차수별로 접수, 배차, 탑승 시각과 재생 상태를 기록합니다. 연결 종료나 만료 시 기록을 정리합니다. 같은 차수의 중복 호출은 같은 접수로 처리합니다.
- QR을 만들 때마다 Durable Object를 하나 생성합니다. 노트북용 키와 단말용 키는 서로 다릅니다. 단말 접속 정보는 URL의 # 뒤에 담깁니다. 세션당 최대 8대까지 연결됩니다.
- 관제 화면은 모의 운행 경로를 식별할 정류장과 운행시각, 기준 시각, 재생 위치와 배속을 WebSocket으로 보냅니다. 단말에서는 왕복 지연을 측정해 시계 차이를 보정하고 같은 도로 데이터를 따라 차량을 표시합니다. 연결이 끊겼다가 복구되면 최근 상태를 다시 받습니다.
- 이동 경로와 소요시간은 OpenStreetMap 기반 OSRM 경로를 미리 계산한 값입니다. 실시간 교통량은 반영하지 않습니다. 호출 체험은 두 차종이 모두 읍내에서 출발한다고 가정합니다. 1~2명은 밴택시를 우선 제안하고, 최대 6명은 승합차로 배차합니다. 지도에 표시되는 자료의 저작권은 [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright)에게 있습니다.

## 로컬 실행과 검증

Node.js 24와 npm을 사용합니다.

```sh
npm ci
npm run db:local
npm run dev
```

개발 서버는 빌드 결과물을 제공합니다. 코드를 바꾼 뒤에는 다시 빌드합니다. 휴대폰에서 접속할 때에는 localhost 대신 배포된 HTTPS 주소를 사용하세요.

```sh
npm run build
npm test
```

배포된 서버까지 확인하려면 환경 변수 `DEMO_ORIGIN`을 경로와 마지막 슬래시를 제외한 사이트 주소로 설정한 뒤 `npm test`를 실행합니다. 이 검사는 별도 시연 세션을 열어 관제와 단말 두 대의 연결, 권한, 배속 변경과 종료를 확인합니다.

## Cloudflare 자동 배포

[GitHub Actions](https://github.com/aeron1120/magungbell/actions/workflows/deploy.yml)는 `main`에 푸시하거나 PR을 병합하면 의존성 설치, 경로 검사, 타입 검사와 빌드를 거쳐 `magungbell` Worker에 배포합니다. 빌드가 실패하면 기존 배포가 유지됩니다. 배포 후에는 공개 사이트의 Google 지도 설정과 관제·단말의 실시간 연결을 별도로 검사합니다. 같은 워크플로의 **Run workflow**에서 main을 지정해 다시 실행할 수도 있습니다.

- 이 저장소의 Actions 변수 `CLOUDFLARE_ACCOUNT_ID`와 비밀값 `CLOUDFLARE_API_TOKEN`을 사용합니다. 토큰은 마중벨 Worker 하나의 배포 권한으로 제한합니다. 사이트가 사용하는 다른 비밀값은 Cloudflare에서 관리합니다.
- 자동 배포는 기존 D1과 Durable Object 연결을 유지합니다. D1 테이블 구조를 바꾸는 작업은 별도입니다. 새 스키마가 필요한 변경은 기존 버전과 호환되는 마이그레이션을 먼저 검토하고, D1 권한이 있는 계정에서 `npm run db:remote`로 적용하세요.
- 다른 계정에서 처음 실행할 때에는 `npx wrangler login` 후 `npx wrangler d1 create magungbell-demo`로 DB를 만들고 `wrangler.jsonc`의 database_id를 교체합니다. `npm run deploy`는 원격 마이그레이션과 수동 배포를 함께 실행합니다.

## Google 지도

공개 시연의 배차관제와 QR 단말은 Google Maps JavaScript API로 같은 경로를 표시합니다. [Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key)는 시연용으로 사용량 제한이 있습니다. SDK를 불러오지 못하면 주행 중 OpenStreetMap으로 전환합니다. 이동 경로와 시간은 저장된 OSRM 데이터를 사용합니다.

브라우저 키는 Cloudflare의 Production 런타임 비밀값 `GOOGLE_MAPS_BROWSER_KEY`로 설정합니다. 키를 교체하려면 Worker 설정의 Runtime variables and secrets 또는 `npx wrangler secret put GOOGLE_MAPS_BROWSER_KEY`를 사용합니다. 이 값은 지도 실행 시 사용자 브라우저로 전달되므로 서버용 비밀 키를 넣지 마세요. 상용으로 전환할 때에는 공개 사이트 도메인과 Maps JavaScript API로 제한한 브라우저 키를 사용하세요.
