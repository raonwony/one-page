import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { scheduleSync, startAutoSync } from './drive'
import { backfillArchive, initStore, onLocalChange } from './store'
import { refreshBridgeStatus } from './aiBridge'
import { watchForUpdates } from './update'
import './index.css'

onLocalChange(() => {
  scheduleSync()
  void refreshBridgeStatus()
})
watchForUpdates()
initStore().then(async () => {
  await backfillArchive().catch(() => {}) // '자리 찾은 메모' 노트에 이미 노트로 옮겨진 메모지를 한 번 모은다
  startAutoSync()
  void refreshBridgeStatus()
})
// 폴더 권한·receipt.json 도착 여부는 앱으로 돌아올 때마다 다시 확인한다.
window.addEventListener('focus', () => void refreshBridgeStatus())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
