const http = require('http');
const { spawn } = require('child_process');
const WebSocket = require('ws');
const fs = require('fs');

async function getTargetWsUrl() {
  for (let i = 0; i < 20; i++) {
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9222/json', (res) => {
          let data = '';
          res.on('data', c => data += c);
          res.on('end', () => resolve(JSON.parse(data)));
        }).on('error', reject);
      });
      const page = res.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
      if (res[0]) return res[0].webSocketDebuggerUrl;
    } catch (e) {
      await new Promise(r => setTimeout(r, 500));
    }
  }
  throw new Error('Failed to connect to Chrome remote debugger');
}

function createCdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 1;
  const callbacks = new Map();
  const eventHandlers = new Map();

  ws.on('message', (msg) => {
    const res = JSON.parse(msg.toString());
    if (res.id && callbacks.has(res.id)) {
      const cb = callbacks.get(res.id);
      callbacks.delete(res.id);
      if (res.error) cb.reject(res.error);
      else cb.resolve(res.result);
    } else if (res.method && eventHandlers.has(res.method)) {
      eventHandlers.get(res.method)(res.params);
    }
  });

  return {
    async open() { return new Promise(r => ws.on('open', r)); },
    async send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const reqId = id++;
        callbacks.set(reqId, { resolve, reject });
        ws.send(JSON.stringify({ id: reqId, method, params }));
      });
    },
    on(event, handler) { eventHandlers.set(event, handler); },
    close() { ws.close(); }
  };
}

async function main() {
  console.log('--- Starting Kind 50 Verification ---');

  // 1. Check/Start HTTP Server
  const serverRunning = await new Promise(resolve => {
    http.get('http://127.0.0.1:8089/index.html', res => resolve(true)).on('error', () => resolve(false));
  });

  let serverProc = null;
  if (!serverRunning) {
    console.log('Starting Python HTTP server on port 8089...');
    serverProc = spawn('python3', ['-m', 'http.server', '8089'], { cwd: process.cwd() });
    await new Promise(r => setTimeout(r, 1000));
  } else {
    console.log('HTTP server already running on port 8089');
  }

  // 2. Start Headless Chrome
  console.log('Starting Google Chrome Headless...');
  const chromeProc = spawn('/opt/google/chrome/chrome', [
    '--headless=new',
    '--remote-debugging-port=9222',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--window-size=1440,900'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  const wsUrl = await getTargetWsUrl();
  console.log('Connected to CDP at:', wsUrl);
  const cdp = createCdp(wsUrl);
  await cdp.open();

  const consoleLogs = [];
  const errors = [];
  const failedRequests = [];

  cdp.on('Runtime.consoleAPICalled', params => {
    consoleLogs.push({ type: params.type, text: params.args.map(a => a.value || JSON.stringify(a)).join(' ') });
  });

  cdp.on('Runtime.exceptionThrown', params => {
    errors.push(params.exceptionDetails);
  });

  cdp.on('Network.responseReceived', params => {
    if (params.response.status >= 400) {
      failedRequests.push({ url: params.response.url, status: params.response.status });
    }
  });

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  });

  // Navigate
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8089/index.html' });
  await new Promise(r => setTimeout(r, 2000));

  async function evaluate(expr) {
    const res = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
    return res.result.value;
  }

  // Capture initial pristine hero screenshot
  const heroShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('preview.png', Buffer.from(heroShot.data, 'base64'));
  console.log('Saved pristine initial preview.png');

  console.log('--- Verifying Hero Section & Kind 50 Experience ---');

  // 1. Projects count
  const count = await evaluate('window.PORTFOLIO_PROJECTS.length');
  
  console.log('Projects loaded in array:', count);
  const boxes = await evaluate(`
    JSON.stringify({
      the: document.querySelector('.giant-left').getBoundingClientRect(),
      kind: document.querySelector('.giant-center').getBoundingClientRect(),
      num50: document.querySelector('.giant-right').getBoundingClientRect(),
      cards: Array.from(document.querySelectorAll('.ferris-card')).map(c => ({
        x: c.getBoundingClientRect().left,
        y: c.getBoundingClientRect().top,
        w: c.getBoundingClientRect().width,
        h: c.getBoundingClientRect().height
      }))
    })
  `);
  console.log('Layout Geometry:', JSON.parse(boxes));


  // 2. Slots rendered on Ferris Wheel
  const renderedCards = await evaluate('document.querySelectorAll(".ferris-card").length');
  console.log('Ferris wheel visible card slots:', renderedCards);

  // 3. Check card images
  const cardImages = await evaluate(`
    Array.from(document.querySelectorAll('.ferris-card .card-img')).map(img => ({
      src: img.src,
      complete: img.complete,
      naturalWidth: img.naturalWidth
    }))
  `);
  console.log('Ferris card images loaded successfully:', cardImages.every(i => i.complete && i.naturalWidth > 0));

  // 4. Test Wheel Scroll Behavior
  console.log('--- Testing Wheel Scroll Behavior ---');
  const wheelOverCard = await evaluate(`
    (() => {
      const card = document.querySelector('.ferris-card');
      const rect = card.getBoundingClientRect();
      const event = new WheelEvent('wheel', {
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        deltaY: 100,
        cancelable: true,
        bubbles: true
      });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    })()
  `);
  console.log('Wheel over card -> defaultPrevented (Wheel rotates, page scroll stopped):', wheelOverCard);

  const wheelOutsideRing = await evaluate(`
    (() => {
      // Over 'THE' on the left side of the screen
      const event = new WheelEvent('wheel', {
        clientX: 120,
        clientY: 450,
        deltaY: 100,
        cancelable: true,
        bubbles: true
      });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    })()
  `);
  console.log('Wheel outside ring (over THE) -> defaultPrevented (Page scrolls down freely):', wheelOutsideRing);

  const wheelCenterHole = await evaluate(`
    (() => {
      // Inside center hole over text
      const event = new WheelEvent('wheel', {
        clientX: 720,
        clientY: 520,
        deltaY: 100,
        cancelable: true,
        bubbles: true
      });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    })()
  `);
  console.log('Wheel inside center hole -> defaultPrevented (Page scrolls down freely):', wheelCenterHole);

  // 5. Test Drag / Rotate
  const angleBefore = await evaluate('window.carousel ? window.carousel.currentAngle : 0');
  await evaluate(`
    (() => {
      const card = document.querySelector('.ferris-card');
      card.dispatchEvent(new PointerEvent('pointerdown', { clientX: 720, clientY: 100, pointerId: 1, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 750, clientY: 100, pointerId: 1, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointerup', { clientX: 750, clientY: 100, pointerId: 1, bubbles: true }));
    })()
  `);
  await new Promise(r => setTimeout(r, 300));
  const angleAfter = await evaluate('window.carousel ? window.carousel.currentAngle : 0');
  console.log('Drag rotated carousel:', angleBefore !== angleAfter);

  // 6. Test Story Modal click from Card
  await new Promise(r => setTimeout(r, 800));
  await evaluate(`
    document.querySelector('.ferris-card').click();
  `);
  await new Promise(r => setTimeout(r, 200));
  const modalOpen = await evaluate('document.getElementById("storyModal").classList.contains("is-open")');
  console.log('Card click opened Story Modal:', modalOpen);
  if (modalOpen) {
    await evaluate('document.getElementById("closeModalBtn").click()');
    await new Promise(r => setTimeout(r, 200));
  }

  // 7. Test Scroll Down to next sections
  console.log('--- Testing Page Sections & Scrollability ---');
  await evaluate('window.scrollTo(0, 1000)');
  await new Promise(r => setTimeout(r, 200));
  const scrollY = await evaluate('window.scrollY');
  console.log('Page scroll down position window.scrollY:', scrollY);

  // Capture Full Screenshots
  console.log('--- Capturing Screenshots ---');
  // Back to top for hero screenshot
  await evaluate('window.scrollTo(0, 0)');
  await new Promise(r => setTimeout(r, 300));

  const endHeroShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('preview.png', Buffer.from(heroShot.data, 'base64'));
  console.log('Saved preview.png (Hero section)');

  // Full page screenshot
  const fullShot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync('preview_full.png', Buffer.from(fullShot.data, 'base64'));
  console.log('Saved preview_full.png');

  // Mobile viewport screenshot
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });
  await new Promise(r => setTimeout(r, 400));
  const mobileShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('preview_mobile.png', Buffer.from(mobileShot.data, 'base64'));
  console.log('Saved preview_mobile.png (Mobile)');

  console.log('Console Logs count:', consoleLogs.length);
  console.log('Errors:', errors);
  console.log('Failed Requests:', failedRequests);

  cdp.close();
  chromeProc.kill('SIGKILL');
  if (serverProc) serverProc.kill('SIGKILL');

  console.log('--- Verification Complete ---');
}

main().catch(err => {
  console.error('Test Failed:', err);
  process.exit(1);
});
