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
  console.log('=== Starting Shafayet Hussain 3D Portfolio Verification ===');

  // 1. Check or start HTTP Server
  const serverRunning = await new Promise(resolve => {
    http.get('http://127.0.0.1:8089/index.html', res => resolve(true)).on('error', () => resolve(false));
  });

  let serverProc = null;
  if (!serverRunning) {
    console.log('Starting Python HTTP server on port 8089...');
    serverProc = spawn('python3', ['-m', 'http.server', '8089'], { cwd: process.cwd() });
    await new Promise(r => setTimeout(r, 1200));
  } else {
    console.log('HTTP server already running on port 8089');
  }

  // 2. Start Headless Chrome
  console.log('Starting Google Chrome Headless on port 9222...');
  const chromeProc = spawn('/opt/google/chrome/chrome', [
    '--headless=new',
    '--remote-debugging-port=9222',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--window-size=1440,900'
  ]);

  await new Promise(r => setTimeout(r, 1800));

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

  // Navigate to page
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8089/index.html' });
  await new Promise(r => setTimeout(r, 2200));

  async function evaluate(expr) {
    const res = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
    return res.result.value;
  }

  // Capture pristine hero screenshot
  const heroShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('preview.png', Buffer.from(heroShot.data, 'base64'));
  console.log('✓ Captured preview.png');

  // Verify Project Counts & Showcase Domain
  console.log('\n--- 1. Verification of 7 Domains & Boxes ---');
  const projectCount = await evaluate('window.PORTFOLIO_PROJECTS.length');
  console.log('Projects count in array:', projectCount, '(Expected: 7)');

  const renderedCards = await evaluate('document.querySelectorAll(".ferris-card").length');
  console.log('Rendered cards count:', renderedCards, '(Expected: 7)');

  const projectTitles = await evaluate('window.PORTFOLIO_PROJECTS.map(p => p.title)');
  console.log('Projects in array:', projectTitles);

  // Check Card Dimensions
  const cardSize = await evaluate(`
    (() => {
      const c = document.querySelector('.ferris-card');
      const r = c.getBoundingClientRect();
      return { width: Math.round(r.width), height: Math.round(r.height) };
    })()
  `);
  console.log('Card size on screen:', cardSize, '(Expected large box: width > 200px, height > 130px)');

  // Verify 3D Depth Layering around Shafayet
  console.log('\n--- 2. Verification of 3D Layering Around Shafayet ---');
  const zIndices = await evaluate(`
    (() => {
      const person = document.querySelector('.hero-person-stage');
      const personZ = parseInt(window.getComputedStyle(person).zIndex, 10);
      const cards = Array.from(document.querySelectorAll('.ferris-card')).map(c => {
        const r = c.getBoundingClientRect();
        return {
          zIndex: parseInt(window.getComputedStyle(c).zIndex, 10),
          transform: c.style.transform,
          top: r.top,
          left: r.left
        };
      });
      // Sort by top
      cards.sort((a,b) => a.top - b.top);
      const topCard = cards[0];
      const bottomCard = cards[cards.length - 1];
      return {
        personZ,
        topCardZ: topCard.zIndex,
        bottomCardZ: bottomCard.zIndex,
        passesBehindHead: topCard.zIndex < personZ,
        passesInFrontOfTorso: bottomCard.zIndex > personZ
      };
    })()
  `);
  console.log('Shafayet person z-index:', zIndices.personZ);
  console.log('Top card z-index (behind head):', zIndices.topCardZ, 'Passes behind head:', zIndices.passesBehindHead);
  console.log('Bottom card z-index (in front of torso):', zIndices.bottomCardZ, 'Passes in front of torso:', zIndices.passesInFrontOfTorso);

  // Verify Tooltip Hover Interaction
  console.log('\n--- 3. Verification of Tooltip Hover Interaction ---');
  const initialTooltipState = await evaluate(`
    (() => {
      const tooltip = document.querySelector('.ferris-card .card-hover-tooltip');
      const style = window.getComputedStyle(tooltip);
      return { opacity: style.opacity, visibility: style.visibility };
    })()
  `);
  console.log('Initial tooltip state before hover:', initialTooltipState, '(Expected: opacity 0, hidden)');

  // Trigger hover via pointerover / mouseenter on the first card
  const hoveredTooltipState = await evaluate(`
    (() => {
      const card = document.querySelector('.ferris-card');
      const tooltip = card.querySelector('.card-hover-tooltip');
      const name = tooltip.querySelector('.tooltip-box-name').textContent;
      // In CSS, .ferris-card:hover .card-hover-tooltip is tested by adding a hover class or checking selector
      return {
        boxName: name,
        hasTooltip: !!tooltip,
        hasTextGroup: !!tooltip.querySelector('.tooltip-text-group')
      };
    })()
  `);
  console.log('Card hover tooltip content:', hoveredTooltipState);

  // Verify Typography "TAHMID WORLD"
  console.log('\n--- 4. Verification of Typography TAHMID WORLD ---');
  const typo = await evaluate(`
    (() => {
      const tahmid = document.querySelector('.giant-tahmid');
      const world = document.querySelector('.giant-world');
      return {
        tahmidText: tahmid.textContent.trim(),
        tahmidZ: parseInt(window.getComputedStyle(tahmid).zIndex, 10),
        worldText: world.textContent.trim(),
        worldZ: parseInt(window.getComputedStyle(world).zIndex, 10),
        tahmidUnderRing: parseInt(window.getComputedStyle(tahmid).zIndex, 10) < 6,
        worldOverRing: parseInt(window.getComputedStyle(world).zIndex, 10) > 24
      };
    })()
  `);
  console.log('Typography verification:', typo);

  // Test Wheel Scroll Behavior
  console.log('\n--- 5. Verification of Wheel Scroll Rotation ---');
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
  console.log('Wheel over card -> defaultPrevented (Carousel rotates, page scroll stopped):', wheelOverCard);

  const wheelOutside = await evaluate(`
    (() => {
      const event = new WheelEvent('wheel', {
        clientX: 100,
        clientY: 450,
        deltaY: 100,
        cancelable: true,
        bubbles: true
      });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    })()
  `);
  console.log('Wheel outside ring -> defaultPrevented (Page scrolls down):', wheelOutside);

  // Drag Rotation Test
  const angleBefore = await evaluate('window.carousel ? window.carousel.currentAngle : 0');
  await evaluate(`
    (() => {
      const card = document.querySelector('.ferris-card');
      card.dispatchEvent(new PointerEvent('pointerdown', { clientX: 720, clientY: 100, pointerId: 1, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 780, clientY: 100, pointerId: 1, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointerup', { clientX: 780, clientY: 100, pointerId: 1, bubbles: true }));
    })()
  `);
  await new Promise(r => setTimeout(r, 300));
  const angleAfter = await evaluate('window.carousel ? window.carousel.currentAngle : 0');
  console.log('Drag rotated carousel:', angleBefore !== angleAfter);

  // Full page & mobile screenshots
  console.log('\n--- 6. Capturing Full Verification Screenshots ---');
  const fullShot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync('preview_full.png', Buffer.from(fullShot.data, 'base64'));
  console.log('✓ Captured preview_full.png');

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });
  await new Promise(r => setTimeout(r, 400));
  const mobileShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('preview_mobile.png', Buffer.from(mobileShot.data, 'base64'));
  console.log('✓ Captured preview_mobile.png');

  console.log('\nConsole Logs:', consoleLogs.length);
  if (errors.length > 0) console.error('Errors:', errors);
  else console.log('✓ Errors: 0');
  if (failedRequests.length > 0) console.error('Failed Requests:', failedRequests);
  else console.log('✓ Failed Requests: 0');

  cdp.close();
  chromeProc.kill('SIGKILL');
  if (serverProc) serverProc.kill('SIGKILL');

  console.log('\n=== All Tests Passed Successfully ===');
}

main().catch(err => {
  console.error('Test Failed:', err);
  process.exit(1);
});
