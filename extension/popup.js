const statusEl   = document.getElementById('status')
const saveBtn    = document.getElementById('save-btn')
const toggleBtn  = document.getElementById('toggle-settings')
const settingsEl = document.getElementById('settings-panel')
const appUrlIn   = document.getElementById('app-url')
const secretIn   = document.getElementById('secret')
const tokenIn    = document.getElementById('user-token')
const saveSetBtn = document.getElementById('save-settings')

function setStatus(msg, type = '') {
  statusEl.textContent = msg
  statusEl.className   = `status ${type}`
}

// Load saved settings
chrome.storage.local.get(['appUrl', 'secret', 'userToken'], (data) => {
  if (data.appUrl)    appUrlIn.value = data.appUrl
  if (data.secret)    secretIn.value = data.secret
  if (data.userToken) tokenIn.value  = data.userToken
})

toggleBtn.addEventListener('click', () => {
  settingsEl.classList.toggle('visible')
})

saveSetBtn.addEventListener('click', () => {
  chrome.storage.local.set({
    appUrl:    appUrlIn.value.trim().replace(/\/$/, ''),
    secret:    secretIn.value.trim(),
    userToken: tokenIn.value.trim(),
  }, () => setStatus('Settings saved!', 'success'))
})

saveBtn.addEventListener('click', async () => {
  const { appUrl, secret, userToken } = await chrome.storage.local.get(['appUrl', 'secret', 'userToken'])

  if (!appUrl || !secret || !userToken) {
    setStatus('Open Settings and fill in App URL, Secret, and Token.', 'error')
    settingsEl.classList.add('visible')
    return
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.url) { setStatus('Cannot read current tab.', 'error'); return }

  setStatus('Saving…', 'saving')
  saveBtn.disabled = true

  try {
    const res = await fetch(`${appUrl}/api/extension/save`, {
      method:  'POST',
      headers: {
        'Content-Type':      'application/json',
        'Authorization':     `Bearer ${userToken}`,
        'x-extension-secret': secret,
      },
      body: JSON.stringify({ url: tab.url }),
    })
    const data = await res.json()
    if (res.ok) setStatus('Saved!', 'success')
    else        setStatus(`Error: ${data.error}`, 'error')
  } catch (err) {
    setStatus(`Network error: ${err.message}`, 'error')
  } finally {
    saveBtn.disabled = false
  }
})
