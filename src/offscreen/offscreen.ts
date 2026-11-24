import { playDirectChime } from '../common/chimeAudio';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.target === 'offscreen' && message.type === 'PLAY_CHIME') {
    playDirectChime().then((success) => {
      sendResponse({ success });
    });
    return true;
  }
});
