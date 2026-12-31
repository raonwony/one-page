// 기존 Flutter 앱에서 쓰던 "웹 애플리케이션" 타입 OAuth 클라이언트 ID.
// 같은 구글 클라우드 프로젝트이므로 Drive 숨김 저장 공간(appDataFolder)의 기존 백업을 그대로 읽을 수 있다.
// 다른 클라이언트 ID를 쓰려면 빌드 시 VITE_GOOGLE_CLIENT_ID 환경변수로 덮어쓴다.
export const GOOGLE_CLIENT_ID: string =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ??
  '352345649881-575nkkmg0jtouieem3ugtb4lrndtcf8h.apps.googleusercontent.com'

export const BACKUP_FILE_NAME = 'note_app_backup.json'

// 사람이 보는 앱 버전. 기능을 새로 배포할 때마다 하나씩 올린다. (v1 = 날짜 표시만 있던 때, v2 = 글 선택·'자리 찾은 메모' 노트 추가, v3 = 체크 칸으로만 선택·메모를 누르면 전문 펼침, v4 = 새 색상·받은함 검색·태그 추천·정리 타임·노트 연결·끌어서 순서 바꾸기, v5 = 손그림 아이콘·오렌지 포인트, v6 = 노트 그림 키움·쓰기 버튼 선으로만·정리 타임 완료 그림, v7 = AI 정리 브릿지 & 외부로 보낸 기록, v8 = 브릿지 이미지 동반 내보내기·유지 메모 중복 제외·단순 삭제)
export const APP_VERSION = 'v8'
