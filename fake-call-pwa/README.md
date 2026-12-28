# 페이크 콜 — 단독 음성통화 · 갤럭시 다크 문자 PWA

미리 적어 둔 **초기 대사(첫 마디)** 와 **대화 주제·상황**, **말투** 그대로 이어지는 양방향 AI 음성 통화 + **갤럭시 다크 문자**를 합친 웹앱입니다.

**v11: 첫 마디 빠르게 + 관계 반영**
- 빠른 시작: 벨이 울릴 때 임시 키(`client_secrets`)를 미리 받아 두고(50초 이내 재사용), 전화 받으면 마이크와 동시에 진행. '여보세요' 대기 1.2초(말하기 시작했으면 최대 3.5초), 첫 턴 침묵 판단 300ms(첫 마디 뒤 원래 값).
- 관계: 설정에 '나와의 관계'(`fcp_relation`) 추가, 프리셋별 기본값. 실시간·기존 엔진 지침과 첫 마디 지침에 관계를 넣고 "그 관계의 사람이 실제로 할 법한 말만, 호칭·존댓말/반말·친밀도·내용 범위를 관계에 맞추고, 없는 사람·사건·약속은 지어내지 않기" 규칙 추가.
- 서비스 워커 캐시 `fake-call-pwa-v11`.

**v10: '여보세요' 듣고 첫 마디 + 목소리 10개 + 맥락 대화**
- 첫 마디가 있으면 세션을 `create_response: false`로 시작 → 사용자가 전화를 받아 말한 것(`input_audio_buffer.speech_stopped`/`committed`)을 듣고 `response.create`로 첫 마디. 연결 뒤 2.5초 동안 말이 없으면 먼저 첫 마디(말하기 시작했으면 최대 5초 대기). 첫 마디 재생이 끝나면 마이크 잠금 해제와 함께 `session.update`로 `create_response: true`.
- 목소리: Realtime 지원 10개 전체(cedar·ash·echo·ballad·verse 남 / marin·coral·sage·shimmer 여 / alloy 중성), 칩 아래에 고른 목소리의 특징 한 줄. 성별·특징은 들리는 느낌 기준.
- 맥락: 지침을 "상대가 방금 한 말에 먼저 직접 반응, 못 알아들으면 되묻기, 주제는 바탕으로만"으로 변경. `noise_reduction: near_field`, 내 말 자막(`gpt-4o-mini-transcribe`, ko → `conversation.item.input_audio_transcription.completed`).
- 마무리 기준 5번 응답 또는 90초. 서비스 워커 캐시 `fake-call-pwa-v10`.

**v9: 첫 마디 중복 수정 + 자연스러운 시작 + 짧은 통화**
- 첫 마디 중복: 마이크 잠금을 `response.done`(말 만들기 끝)이 아니라 `output_audio_buffer.stopped`(실제 재생 끝)에서 풀도록 변경(안전 타이머 9초). 재생 중 소리가 마이크로 되들어가 첫 마디를 다시 말하던 문제. 세션 지침도 "첫 마디는 이미 했다, 다시 말하지 마라"로 변경.
- 자연스러운 시작: 첫 마디를 글자 그대로 낭독하지 않고 뜻을 살려 톤에 맞게 1~2문장으로.
- 짧은 통화: 지침에 "서너 번 주고받으면 끝인사". 상대 응답 4번 또는 70초가 지나면 `session.update`로 마무리 지침 → 끝인사 재생이 끝나면 1.2초 뒤 상대가 끊음(`endCall`, 최대 12초 안전 타이머). 기존(3단계) 엔진 지침에도 같은 규칙.
- 서비스 워커 캐시 `fake-call-pwa-v9`.

**v8: 이상한 멘트·이름 반복 수정 + 첫 마디 재생 중 에코 차단**
- **시스템·상담원 멘트 금지**: Realtime 지침(`buildRealtimeInstructions()`)에 `접속 확인했습니다`·`연결됐습니다`·`확인했습니다`·`무엇을 도와드릴까요`·`네 말씀하세요`·`AI`·`어시스턴트` 같은 기계적 멘트 금지, 상대 이름·호칭(`여보세요`·`팀장님` 등) 반복 호출 금지(꼭 필요할 때 한 번만), 테스트·연결 상태 언급 금지, 같은 문장·질문 반복 금지를 명시했습니다.
- **첫 마디 지침 단호하게 정리**: 초기 `response.create` 지침을 "방금 상대가 전화를 받았다. 인사 추가, 연결 확인, 이름 반복, 군더더기 없이 오직 아래 첫 마디 한 번만 …" 형식으로 짧게 바꿨습니다.
- **첫 마디 에코 차단(`initGuard`)**: 데이터 채널이 열려 초기 대사를 말하기 직전에 로컬 마이크 트랙을 일시 음소거(`enabled=false`)하고, `response.done`/`output_audio_buffer.stopped`(안전망 최대 4.5초 타이머)에 해제합니다. 해제 시 수동 음소거 상태가 아니면 마이크를 복원하고 `input_audio_buffer.clear` 를 1회 보내 잡음·에코 버퍼를 비웁니다. 잠금 중 받은 `input_audio_buffer.speech_started` 는 무시합니다.
- **VAD 문턱 상향**: `server_vad.threshold` 를 `0.5 → 0.62`로 올려 스피커 에코·주변 잡음이 다음 응답을 헛발질로 촉발하는 현상을 줄였습니다.
- 서비스 워커 캐시 `fake-call-pwa-v8`.

**v7: 벨소리·상대 목소리 무음 수정 + `벨 울림 지연` 메인 화면 노출**
- **벨소리**: 검증된 실제 MP3(`ringtone.mp3`, 2.9초 루프)를 1순위로 재생하고, 실패할 때만 예전 Web Audio 합성음으로 폴백합니다. `전화 걸려오게 하기` 클릭(사용자 제스처) 때 무음으로 한 번 재생해 자동재생 잠금만 풀어 둡니다.
- **마이크 선점 제거**: 수신 전(`prewarmRealtime`)에는 `getUserMedia`를 부르지 않고, **`전화 받기`(acceptCall) 클릭 시점에만** 마이크를 엽니다(안드로이드에서 오디오 세션이 통화 모드로 바뀌어 벨소리가 죽는 문제 예방).
- **상대 목소리**: 통화 수락 시 `rtRemoteAudio`의 `muted=false · volume=1`을 명시하고 `pc.ontrack`에서 `srcObject` 연결 + `play()`를 명시 호출합니다. 재생이 거부되면 통화 화면에 **`소리 켜기`** 버튼과 안내 자막을 띄웁니다.
- **시간 설정**: **`벨 울림 지연`**(`즉시 / 5초 뒤 / 10초 뒤 / 30초 뒤 / 1분 뒤`)을 `전화` 탭 메인 화면 **`목소리` 바로 아래**로, **`문자 수신 지연`**을 `문자` 탭 메인 화면으로 꺼내 항상 보이게 했습니다(세부 설정에 중복 없음).

**v6: 전화 통화 엔진을 OpenAI Realtime API (`gpt-realtime-2.1-mini`, GA · WebRTC)로 전면 교체**하고, **목소리 선택 칩을 메인 화면**으로 꺼냈습니다.
상단 세그 탭에서 **전화** / **문자**를 골라 씁니다(OpenAI API 키는 두 탭이 같이 씁니다).

> 전화를 받으면 브라우저가 OpenAI Realtime API 와 **WebRTC**로 직접 연결되어,
> 내 말 → AI 대답 → 상대 목소리가 **한 연결 안에서 실시간으로** 오갑니다(말 끝나고 기다리는 시간이 거의 없음).
> 연결이 안 되면 통화 화면에 원인을 보여 주고, **`기존 방식으로 통화`** 버튼 한 번으로 예전 3단계 엔진(Whisper → GPT → TTS)으로 이어서 통화할 수 있습니다.

외부 CDN·라이브러리 의존성은 0개이며, 아래 파일만 있으면 됩니다.

| 파일 | 역할 |
|---|---|
| `index.html` | 앱 전체 (전화·문자·통화 중·대화방 화면 + 로직, 단일 완결형 HTML/CSS/JS) |
| `manifest.json` | PWA 매니페스트 (`name: 페이크 콜`, `display: standalone`, `theme_color/background_color: #0E0E0E`) |
| `sw.js` | 오프라인 기본 캐시 서비스 워커 (OpenAI API 호출은 절대 캐시하지 않음, `CACHE_NAME = fake-call-pwa-v8`, `ringtone.mp3` 프리캐시) |
| `ringtone.mp3` | 벨소리용 실제 MP3 루프 (2.9초 · `mini-apps/fake-call-sms/audio/ringtone.mp3`와 동일 파일) |
| `icon-192.png`, `icon-512.png` | 다크 + 초록 전화 아이콘 |
| `make_icons.py` | 아이콘 생성 스크립트 (Playwright + PIL) |
| `test_pwa.py` | Playwright 테스트 + 스크린샷 (`shots/`) — 390×844, 오버플로 매트릭스(360/390/412 × 100/130/150%), Realtime WebRTC 모킹 · MP3 벨소리/상대 목소리 재생 검증 |

---

## 1. 폰에서 여는 방법

> 마이크(`getUserMedia`)와 서비스 워커는 **HTTPS**(또는 `localhost`/`127.0.0.1`)에서만 동작합니다.
> GitHub Pages, Cloudflare Pages, Netlify 같은 무료 HTTPS 호스팅에 이 폴더 그대로 올리면 됩니다.

1. `index.html`, `manifest.json`, `sw.js`, `ringtone.mp3`, `icon-192.png`, `icon-512.png` 를 **같은 폴더**에 올려 HTTPS 주소를 만듭니다.
2. 폰의 **크롬** 또는 **삼성 인터넷** 주소창에 그 주소를 엽니다.
3. **홈 화면에 추가** 합니다.
   - **크롬**: 오른쪽 위 ⋮ 메뉴 → **홈 화면에 추가** (또는 **앱 설치**)
   - **삼성 인터넷**: 오른쪽 아래 ☰ 메뉴 → **현재 페이지 추가** → **홈 화면**
4. 홈 화면의 **페이크 콜** 아이콘으로 열면 주소창 없는 앱 화면(`standalone`)으로 열립니다.
5. 처음 통화를 받을 때 **마이크 권한**을 **허용**해 주세요. (한 번만)

### 사용 순서 (전화)

1. **사전 설정 화면** *(v4 미니멀 다크 UI)* — 상단 `전화` / `문자` 세그먼트 탭 중 `전화`에서 슬림 프리셋 칩(`팀장님` / `가족` / `병원` / `거래처` / `직접`)을 고르거나 내용을 직접 적습니다.
   - **이름 · 전화번호**: 한 카드 안의 행으로 정리
   - **초기 대사**: 전화 받자마자 상대가 **딱 한 번** 말하는 첫 마디
   - **대화 주제·상황**: 통화 전체가 이 내용대로 흘러가도록 AI에게 그대로 전달됩니다.
   - **말투·분위기**: 드롭다운에서 5가지 중 선택하거나 `직접 입력` 선택 후 텍스트로 입력 (감정·호흡 연기 지침과 말 속도에 반영)
   - **목소리** *(v6 · 메인 화면 노출)*: `cedar · 남`, `marin · 여`, `ash`, `coral`, `sage`, `shimmer` **핵심 6개** 중 하나를 바로 누릅니다. (`gpt-realtime-2.1-mini` 가 지원하지 않는 예전 저장값 `onyx`→`cedar`, `nova`→`marin`, `fable`→`ash` 는 자동으로 바꿔 줍니다.)
   - **벨 울림 지연** *(v7 · 메인 화면 노출 · 목소리 바로 아래)*: `즉시` / `5초 뒤` / `10초 뒤` / `30초 뒤` / `1분 뒤` — 항상 메인 화면에 보이며, 세부 설정에는 중복으로 넣지 않았습니다.
   - **세부 설정** *(접이식, 기본 닫힘)*: **말 끝 감지**(`빠름(0.35s)` / `보통(0.50s)` / `여유(0.80s)` — Realtime `server_vad` 의 `silence_duration_ms`) · **목소리 톤 자동 조절**(기본 ON — 현재 적용되는 말투·분위기·속도를 바로 보여 줌) · **통화 엔진**(`실시간 (Realtime)` 기본 / `기존 (3단계)`) · **대화 모델**(Realtime 모드 `gpt-realtime-2.1-mini` 또는 `gpt-realtime-2.1`, 기존 모드 `gpt-4o-mini`) · **OpenAI API 키** — 아래 보안 주의사항 참고
   - API 키가 없으면 화면에 `OpenAI API 키를 먼저 넣어 주세요` 배지가 보이고, 누르면 세부 설정이 열리며 키 칸으로 이동합니다.
2. **전화 걸려오게 하기** — 누르면 사용자 제스처 안에서 `ringAudio`(MP3 벨소리)와 원격 오디오 요소의 자동재생 잠금만 조용히 풀어 둡니다. **마이크(`getUserMedia`)는 이 시점에 열지 않습니다**(v7). 지연 시간 뒤 **수신 화면**이 울립니다. (대기 화면에서 `취소` 가능)
3. **수신 화면** — 중앙 흰 원을 오른쪽으로 밀면 통화, 왼쪽으로 밀면 거절. 좌우의 `통화` / `거절` 버튼을 눌러도 됩니다. 중앙 원을 톡 누르면 벨소리만 음소거(`ringAudio.muted`).
   - **벨소리는 `ringtone.mp3`(실제 MP3 루프)** 로 울립니다. MP3 재생·디코딩이 실패할 때만 예전 Web Audio 합성음으로 자동 폴백합니다.
   - **마이크 권한·트랙은 `전화 받기`(acceptCall)를 누른 이 순간에만** 요청합니다. 받으면 곧바로 벨소리를 정지·해제하고 `rtRemoteAudio`를 `muted=false · volume=1`로 초기화합니다.
4. **통화 중 (v6 실시간 엔진)** — 통화를 수락하면 곧바로
   - `POST /v1/realtime/client_secrets` 로 **임시 키(ephemeral secret)** 를 받고(세션 `type: realtime`, 모델 `gpt-realtime-2.1-mini`, 시스템 지침, `server_vad` 말 끝 감지, `voice`·`speed`),
   - `RTCPeerConnection` 으로 **WebRTC** 연결을 만들어 `POST /v1/realtime/calls` 로 SDP 를 교환합니다(`oai-events` 데이터 채널 · 원격 소리는 `<audio id="rtRemoteAudio" autoplay playsinline>`).
   - `pc.ontrack` 에서 `rtRemoteAudio.srcObject = stream; muted = false; volume = 1; play()` 를 **명시적으로 호출**합니다. 브라우저가 `play()`를 거부하면 통화 화면에 **`소리 켜기`** 버튼(누르면 `play()` 즉시 재시도)과 자막 안내 `소리 재생을 허용하려면 화면을 탭하세요.`가 나타납니다.
   - 연결이 2.5초 넘게 지연되면 자막에 `오디오 연결 대기 중…`, 데이터 채널 `error` 이벤트는 `OpenAI 오류: …`, 끊김은 `오디오 연결이 잠시 끊겼어요. 다시 연결 중…`, 실패는 기존 안내 + `기존 방식으로 통화` 버튼으로 보여 줍니다.
   - 데이터 채널이 열리면 **초기 대사**를 지정된 감정·톤 그대로 먼저 말하도록 `response.create` 를 보내고, 이후 상대 말에 바로 이어서 1~2문장으로 답합니다.
   - 상태 표시: `연결 중…` → `상대방 말하는 중…` → `듣는 중…` (말을 시작하면 끼어들기 허용) — 가운데 파형을 누르면 상대 말을 끊고(`response.cancel`) 바로 듣습니다.
   - `자막 보기` 로 상대 말의 실시간 자막(`response.output_audio_transcript.delta/done`)을 볼 수 있고, `키보드` 로 글로 답하면 `conversation.item.create` + `response.create` 로 전달됩니다.
   - 하단: `음소거` · `스피커` · `키패드` · `대기` · 빨간 `통화 종료` — 종료하면 데이터 채널·PeerConnection·마이크 트랙·원격 오디오를 모두 정리합니다.
   - **연결 실패 시**: 화면에 짧은 한국어 원인(키 오류 · 권한 · 한도 · 서버 · 네트워크 · WebRTC 미지원 등)을 보여 주고 **`기존 방식으로 통화`** 버튼이 나타납니다. 한 번 누르면 같은 통화 화면에서 기존(3단계) 엔진으로 이어서 통화합니다. (`세부 설정`의 `통화 엔진` 에서 처음부터 `기존 (3단계)` 를 고를 수도 있습니다.)
5. **통화 중 (기존 3단계 엔진)** — `세부 설정 → 통화 엔진 → 기존 (3단계)` 일 때는
   내 말 녹음 → Whisper(STT) → GPT 대화 → 상대 목소리(TTS `gpt-4o-mini-tts`) 재생 → 다시 듣기 가 반복됩니다. 말투에 맞춰 **감정·톤 지시**(`instructions`)와 **속도**(`speed`)를 자동 조절하고, `gpt-4o-mini-tts` 가 400/404 로 거절되면 `tts-1` 로 1회 자동 폴백합니다.

### 사용 순서 (갤럭시 다크 문자)

1. 상단 세그 탭에서 **문자**를 고릅니다. (OpenAI 키는 전화 탭과 같은 `fcp_api_key` 를 그대로 씀 — 문자 답장은 기존 `api/chat` 방식 그대로입니다)
   - **보내는 사람**(이름·번호) 프리셋: `팀장님` / `가족` / `병원` / `거래처` / `직접`
   - **초기 문자(첫 메시지)**: 먼저 도착할 문자
   - **대화 주제·상황 메모**: AI 답장이 이어 갈 상황
   - **말투·분위기**: 드롭다운 선택(또는 `직접 입력`)
   - **문자 수신 지연** *(v7 · 메인 화면 노출)*: `즉시`/`5초 뒤`/`10초 뒤`/`30초 뒤`/`1분 뒤`
   - **세부 설정**(접이식): OpenAI 키 안내
2. **문자 오게 하기** — 지연 시간 뒤 화면 상단에 갤럭시 알림처럼 **문자 배너**가 내려오고 알림음·진동이 울립니다. (7초 뒤 안 누르면 상단 미니 알약으로 접힘)
3. **배너(또는 알약) 탭 → 대화방** — 다크 차콜(`#171717`) 배경에 수신 말풍선 `#2C285B`, 발신 말풍선 `#315CAB`.
   입력칸에 답장을 쓰고 보내면 `입력 중…` 점 3개 뒤 **1~2.5초 안에 OpenAI Chat 답장**이 도착합니다.
   (`내 말풍선 옆 '1'`은 상대가 답장하면 사라집니다 · 헤더 이름 탭 = 대화 정보, 우상단 ⋮ = 번호 보기/대화 초기화)

### 삼성 인터넷 대응

- 통화·문자 오버레이와 대화방은 `color-scheme: only dark; forced-color-adjust: none;` 으로 삼성 인터넷 강제 다크모드에서도 색이 뒤집히지 않습니다.
- 수신 화면의 가운데 흰 원은 `#FFFFFF !important`로 고정되어 회색으로 바뀌지 않습니다.
- 오버레이 높이는 `100dvh`(미지원 브라우저는 `inset:0`) + `clamp()` 여백·간격이라, 삼성 인터넷 주소창·하단 툴바로 실제 높이가 660~700px만 남아도 `수신차단 | 메시지로 거절`, `통화 종료` 버튼까지 잘리지 않습니다.

---

## 2. OpenAI API 키 보안 주의사항 (꼭 읽어 주세요)

- **키는 오직 그 휴대폰 브라우저의 `localStorage`(`fcp_api_key`)에만 저장됩니다.**
  이 폴더의 어떤 파일에도 키가 하드코딩되어 있지 않고, 별도 서버로 보내지도 않습니다.
- 브라우저가 `api.openai.com` 으로 **직접** 호출합니다. (키는 `Authorization: Bearer …` 헤더로만 전송 — 임시 키 발급 1회, 이후 SDP 교환은 그 임시 키 `ek_...` 를 씀)
- 같은 폰·같은 브라우저를 쓰는 사람은 저장된 키를 꺼낼 수 있으니 **화면 잠금**을 유지하고, **공용/타인 기기에서는 쓰지 마세요.**
- 키가 노출되었다고 생각되면 [platform.openai.com/api-keys](https://platform.openai.com/api-keys) 에서 즉시 폐기(Revoke)하고 새로 발급하세요.
- 사전 설정 화면의 키 칸은 `password`(마스킹)로 표시되고, 눈 아이콘으로 잠깐 확인하거나 `삭제` 버튼으로 지울 수 있습니다. 저장되면 `저장됨 · sk-••••1234` 처럼 끝 4자리만 보입니다.
- HTTPS 주소(GitHub Pages 등)에 파일을 올려도 **이 폴더에는 키가 들어 있지 않으므로** 저장소에 키가 올라가지 않습니다. 키는 각자 폰에서 입력하세요.
- 비용: `gpt-realtime-2.1-mini` 실시간 통화는 오디오 토큰 과금이라 짧은 통화에도 몇 십 원~수백 원 수준이 나올 수 있고, 기존 3단계 엔진(`gpt-4o-mini-tts` / `whisper-1` / `gpt-4o-mini`)은 짧은 통화 1회에 **몇 원~수십 원** 수준입니다. OpenAI **Billing**에서 Auto recharge를 꺼 두고 $5 정도 선불 충전으로 쓰는 걸 권합니다.
- 브라우저에서 직접 호출하므로, OpenAI 콘솔에서 키 사용 제한이 있다면 일반 키로 발급하면 됩니다.

### 오프라인 캐시

- `sw.js` 는 **같은 출처의 GET 정적 파일만** 캐시합니다. `api.openai.com` 요청(POST)은 서비스 워커가 건드리지 않으며 캐시에 남지 않습니다.
- 앱 화면은 오프라인에서도 열리지만, **통화(실시간 WebRTC 또는 음성 인식·답변·TTS)는 인터넷 연결이 필요합니다.**
- 파일을 고쳐 다시 올릴 때는 `sw.js` 의 `CACHE_NAME` 버전(현재 `fake-call-pwa-v8`)을 올려 주세요. 그래야 폰이 새 화면을 받습니다.
- `ringtone.mp3` 도 `sw.js` 프리캐시 목록에 들어 있어 오프라인에서도 벨소리가 울립니다.

### 말 끝 감지(VAD) 조정 팁

세부 설정의 **말 끝 감지** 칩(기본 `보통(0.50s)`)이 **실시간 엔진의 `server_vad.silence_duration_ms`** 와 기존 엔진의 로컬 무음 감지에 함께 쓰입니다.

- `빠름(0.35s)` — 말이 짧게 끊겨도 반응이 느리면
- `보통(0.50s)` — 기본
- `여유(0.80s)` — 말이 자주 끊기면
- 기존 엔진에서 말을 인식하지 못하면 가운데 파형/상태를 톡 누르면 바로 전송, 상대가 말하는 중에 누르면 건너뛰기, `키보드` 로 글로 답할 수도 있습니다.

---

## 3. 저장되는 값 (localStorage)

| 키 | 내용 |
|---|---|
| `fcp_preset` | 선택한 프리셋 id (`team`/`home`/`hospital`/`client`/`custom`) |
| `fcp_name`, `fcp_number` | 발신자 이름·번호 |
| `fcp_first` | 초기 대사 |
| `fcp_topic` | 대화 주제·상황 |
| `fcp_tone` | 말투·분위기 |
| `fcp_voice` | 목소리 (`cedar`/`marin`/`ash`/`coral`/`sage`/`shimmer` — 예전 `onyx`/`nova`/`fable` 은 자동 매핑) |
| `fcp_engine` | 통화 엔진 (`realtime` 기본 / `legacy`) |
| `fcp_rt_model` | Realtime 대화 모델 (기본 `gpt-realtime-2.1-mini`) |
| `fcp_model` | 기존(3단계) 엔진 대화 모델 (기본 `gpt-4o-mini`) |
| `fcp_delay` | 벨 울림 지연(초) |
| `fcp_vad` | 말 끝 감지 무음 시간(ms: 350 / 500 / 800) |
| `fcp_tone_auto` | 목소리 톤 자동 조절 (`1` 켬 / `0` 끔) |
| `fcp_sms_preset` | 문자 프리셋 id (`team`/`home`/`hospital`/`client`/`custom`) |
| `fcp_sms_name`, `fcp_sms_number` | 문자 보낸 사람 이름·번호 |
| `fcp_sms_first` | 초기 문자(첫 메시지) |
| `fcp_sms_topic` | 문자 대화 주제·상황 메모 |
| `fcp_sms_tone` | 문자 말투·분위기 |
| `fcp_sms_delay` | 문자 수신 지연(초) |
| `fcp_api_key` | OpenAI API 키 (이 기기 브라우저에만 · 전화·문자 공용) |

---

## 4. 테스트 (개발용)

```bash
LD_LIBRARY_PATH=/workspace/scratch/syslibs/usr/lib/x86_64-linux-gnu \
PLAYWRIGHT_BROWSERS_PATH=/workspace/scratch/pw-browsers \
python3 test_pwa.py
```

- 390×844 모바일 뷰포트 + **짧은 브라우저 뷰포트(390×660 · 360×640)** + **문자 흐름(배너 → 대화방 → AI 답장)** 을 로컬 HTTP 서버로 페이지를 띄우고 Playwright(Chromium)로 검증합니다.
- `getUserMedia` / `MediaRecorder` / Web Audio analyser / **`RTCPeerConnection`(데이터 채널·SDP)·OpenAI API(`speech`, `transcriptions`, `chat/completions`, `realtime/client_secrets`, `realtime/calls`)** 는 테스트 안에서만 모킹합니다.
- v8 검증: `client_secrets` 지침·초기 `response.create` 지침에 `접속 확인`·`반복` 금지 규칙 포함, `RT_VAD_THRESHOLD === 0.62` 전송, 초기 대사 발화 시 마이크 트랙 `enabled === false`(initGuard) → `response.done` 후 `enabled === true` + `input_audio_buffer.clear` 1회 전송, 잠금 중 `speech_started` 무시, 수동 음소거 시 복원하지 않음, 4.5초 안전 타이머로 영구 음소거 없음
- v7 검증: **`벨 울림 지연` 칩 5개가 세부 설정 닫힘 상태의 메인 화면(목소리 바로 아래)**에 보이고 클릭·저장·새로고침 유지, **문자 수신 지연**도 문자 탭 메인 화면에 노출(세부 설정에 중복 없음), `ringtone.mp3` 200 OK·프리캐시 포함, `전화 걸려오게 하기` 직후 `ringAudio.play()` 프라임 호출·**대기/수신 화면에서 `getUserMedia` 0회 · `acceptCall()` 시점에만 1회**, `pc.ontrack` 시 `rtRemoteAudio.play()` 명시 호출(muted=false·volume=1), `play()` 거부 시 **`소리 켜기`** 버튼·안내 자막 → 탭하면 재시도·성공 시 숨김, 연결 지연(`오디오 연결 대기 중…`)·`OpenAI 오류:`·`disconnected`·`dc.onerror` 진단 문구
- v6 검증: 목소리 칩 6개 메인 노출·클릭·저장·새로고침, 예전 음성 매핑(`onyx`→`cedar`, `nova`→`marin`, `fable`→`ash`), `client_secrets` 본문·헤더(베타 헤더 없음 · `server_vad` · `voice` · `speed` · 긴박한 감정 지시), SDP 교환·데이터 채널 `response.create`·자막 델타·종료 시 정리(누수 0), 연결 실패 3종(401·SDP 500·네트워크)과 `기존 방식으로 통화` 전환, `360/390/412 × 100/130/150%` 가로 오버플로 0건, 콘솔/페이지 에러 0건
- 스크린샷: `shots/v7_phone_main.png`(메인 화면 목소리 + 벨 울림 지연), `shots/v7_incoming_ring.png`, `shots/v7_sound_on.png`(소리 켜기 버튼), `shots/v7_realtime_diag.png`, `shots/v6_phone_main.png`, `shots/v6_details.png`, `shots/v6_call_realtime.png`, `shots/v6_realtime_error.png` 외 기존 화면들
- 이 저장소의 테스트 환경에는 Node가 없어 JS 문법 검사는 `quickjs`의 `new Function(...)` 파싱으로 합니다.

### 아직 확인하지 못한 것

- **실제 안드로이드 크롬 / 삼성 인터넷 기기**에서의 실제 마이크 권한·에코·발열·WebRTC 연결 지연 시간은 검증하지 못했습니다(모의 스트림·모의 RTCPeerConnection 으로만 흐름 검증).
- v7 의 MP3 벨소리·상대 목소리 재생은 테스트에서 `ringAudio`/`rtRemoteAudio` 요소와 `play()` 호출·상태(`muted`·`volume`·`paused`)까지만 확인했습니다. 실기기에서 **미디어 볼륨이 0이 아닌지**, 브라우저 자동재생 정책 때문에 `소리 켜기`가 뜨는지, 통화 중 블루투스·스피커 출력까지 확인해 주세요.
- 테스트 환경에서는 실제 OpenAI API(Realtime 세션 포함)를 호출하지 않았습니다(모킹 응답 사용 — 실제 `gpt-realtime-2.1-mini` 음성 목록·과금·한국어 억양 품질은 실기기에서 확인 필요).
- 홈 화면 설치(`beforeinstallprompt`), 실기기 진동(`navigator.vibrate`), Wake Lock, 모바일 브라우저 자동 재생 정책은 기기에서 한 번 확인이 필요합니다.
