(() => {
  const LOAD_TIMEOUT = 30000;
  const SEND_TIMEOUT = 12000;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== 'SEND_WHATSAPP_MESSAGE') return false;
    sendMessage(message.payload).then(sendResponse);
    return true;
  });

  async function sendMessage({ phone, message }) {
    try {
      if (!phone || !message) return { ok: false, detail: 'Phone and message are required.' };
      const digits = phone.replace(/\D/g, '');
      location.href = `https://web.whatsapp.com/send?phone=${encodeURIComponent(digits)}&text=${encodeURIComponent(message)}`;
      await waitForChatOrError();
      const box = await waitForMessageBox();
      await fillMessageBox(box, message);
      const button = findSendButton();
      if (!button) return { ok: false, detail: 'Send button not found. The chat may not be ready.' };
      button.click();
      await sleep(1200);
      return { ok: true, detail: 'Message submitted through WhatsApp Web.' };
    } catch (error) {
      return { ok: false, detail: error.message || 'Unable to send message.' };
    }
  }

  function waitForChatOrError() {
    return waitUntil(() => {
      const body = document.body.innerText.toLowerCase();
      if (body.includes('phone number shared via url is invalid') || body.includes('invalid phone number')) {
        throw new Error('WhatsApp reported this phone number as invalid.');
      }
      return findMessageBox() || findSendButton();
    }, LOAD_TIMEOUT, 'Timed out waiting for WhatsApp chat to load. Confirm QR login and number validity.');
  }

  function waitForMessageBox() {
    return waitUntil(findMessageBox, SEND_TIMEOUT, 'Message box not found. WhatsApp Web layout may have changed.');
  }

  function findMessageBox() {
    const boxes = [...document.querySelectorAll('div[contenteditable="true"][role="textbox"], div[contenteditable="true"][data-tab]')];
    return boxes.filter((el) => isVisible(el)).at(-1) || null;
  }

  function findSendButton() {
    const selectors = [
      'button[aria-label="Send"]',
      'span[data-icon="send"]',
      'button span[data-icon="send"]'
    ];
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      const button = el?.closest('button') || el;
      if (button && isVisible(button)) return button;
    }
    return null;
  }

  async function fillMessageBox(box, text) {
    box.focus();
    document.execCommand('selectAll', false, null);
    document.execCommand('insertText', false, text);
    box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    await sleep(300);
  }

  function waitUntil(predicate, timeout, timeoutMessage) {
    const started = Date.now();
    return new Promise((resolve, reject) => {
      const tick = () => {
        try {
          const value = predicate();
          if (value) return resolve(value);
          if (Date.now() - started > timeout) return reject(new Error(timeoutMessage));
          setTimeout(tick, 350);
        } catch (error) {
          reject(error);
        }
      };
      tick();
    });
  }

  function isVisible(el) {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
})();
