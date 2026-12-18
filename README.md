# 마중벨 · CALS 농촌교통 시연

군청 배차관제와 정류장 단말에서 같은 차량의 모의 운행을 보여 주는 웹 앱입니다. 연습용 예약을 사용하며 실제 차량에 배차하거나 GPS를 수집하지 않습니다.

## 노트북과 휴대폰으로 시연하기

1. 노트북에서 [배차관제](https://magungbell.a01085519047.workers.dev/#dispatch)를 열고 호출번호를 선택합니다. 처음에는 기본 예약이 있는 날짜로 열립니다.
2. **휴대폰 연결**을 누르고, 휴대폰 기본 카메라로 QR을 스캔해 브라우저에서 엽니다. 앱 설치나 로그인 없이 인터넷으로 연결됩니다. 두 기기는 서로 다른 네트워크를 써도 됩니다.
3. 노트북에서 **휴대폰 1대 연결됨**을 확인하고 **시연 시작**을 누릅니다. 배차 확정 전에는 미리보기로 재생됩니다. 배속과 일시정지, 재생 위치를 양쪽에서 바꿀 수 있습니다.
4. 노트북의 배차관제 화면을 열어 둡니다. 정차, 승차, 하차 단계와 남은 거리 및 예정시각을 비교합니다. 종료 시 연결 표시를 눌러 **연결 종료**를 선택합니다.

[발표 튜토리얼](https://magungbell.a01085519047.workers.dev/#tutorial)에서 단계별 흐름도 연습할 수 있습니다. 휴대폰의 카메라가 QR을 인식하지 못하면 **연결 링크 복사**를 사용하세요. QR과 링크는 한 시간 후 만료되며, 받은 사람은 재생을 조작할 수 있습니다. 공개 자료에 붙이지 마세요.

## 구현

- React와 Vite로 관제 화면과 단말 화면을 빌드합니다. Cloudflare Workers가 정적 파일과 API를 제공합니다.
- D1에 시연용 운행일과 실습 데이터를 저장합니다. 브라우저별 난수로 연습 데이터를 구분합니다. 실사용 인증을 갖춘 서비스가 아니므로 실제 승객 정보는 입력하지 마세요.
- QR을 만들 때마다 Durable Object를 하나 생성합니다. 노트북용 키와 단말용 키는 서로 다릅니다. 단말 접속 정보는 URL의 # 뒤에 담깁니다. 세션당 최대 8대까지 연결됩니다.
- 관제 화면은 모의 운행 경로를 식별할 정류장과 운행시각, 기준 시각, 재생 위치와 배속을 WebSocket으로 보냅니다. 단말에서는 왕복 지연을 측정해 시계 차이를 보정하고 같은 도로 데이터를 따라 차량을 표시합니다. 연결이 끊겼다가 복구되면 최근 상태를 다시 받습니다.
- 이동 경로와 소요시간은 OpenStreetMap 기반 OSRM 경로를 미리 계산한 값입니다. 실시간 교통량은 반영하지 않습니다. 지도에 표시되는 자료의 저작권은 [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright)에게 있습니다.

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
