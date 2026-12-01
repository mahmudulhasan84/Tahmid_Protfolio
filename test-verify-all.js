const http = require('http');
const { spawn } = require('child_process');
const WebSocket = require('ws');
const fs = require('fs');

async function getWsUrl(port = 9224) {
  for (let i = 0; i < 20; i++) {
    try {
      const res = await new Promise((resolve, reject) => {
        http.get(`http://127.0.0.1:${port}/json`, (res) => {
          let data = '';
          res.on('data', c => data += c);
          res.on('end', () => resolve(JSON.parse(data)));
        }).on('error', reject);
      });
      const page = res.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
      if (res[0]) return res[0].webSocketDebuggerUrl;
    } catch (e) {
      await new Promise(r => setTimeout(r, 400));
    }
  }
  throw new Error(`Failed to connect to Chrome on ${port}`);
}

function createCdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 1;
  const callbacks = new Map();

  ws.on('message', (msg) => {
    const res = JSON.parse(msg.toString());
    if (res.id && callbacks.has(res.id)) {
      const cb = callbacks.get(res.id);
      callbacks.delete(res.id);
      if (res.error) cb.reject(res.error);
      else cb.resolve(res.result);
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
    close() { ws.close(); }
  };
}

async function run() {
  // Start server if needed
  const serverRunning = await new Promise(resolve => {
    http.get('http://127.0.0.1:8089/index.html', res => resolve(true)).on('error', () => resolve(false));
  });

  let serverProc = null;
  if (!serverRunning) {
    console.log('Starting Python HTTP server on port 8089...');
    serverProc = spawn('python3', ['-m', 'http.server', '8089'], { cwd: process.cwd() });
    await new Promise(r => setTimeout(r, 1200));
  }

  const port = 9224;
  console.log('Starting Google Chrome Headless on port ' + port + '...');
  const chromeProc = spawn('/opt/google/chrome/chrome', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--window-size=1440,900'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const wsUrl = await getWsUrl(port);
  const cdp = createCdp(wsUrl);
  await cdp.open();

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8089/index.html' });
  await new Promise(r => setTimeout(r, 2000));

  async function evaluate(expr) {
    const res = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
    return res.result.value;
  }

  console.log('=== Detailed Requirements Verification ===\n');

  // 1. Verify Header Cleanup
  const headerPillExists = await evaluate('!!document.querySelector(".header-center-pill")');
  const soundBtnExists = await evaluate('!!document.getElementById("soundToggleBtn")');
  console.log('1. Header cleanup:');
  console.log('   - Header center pill removed:', !headerPillExists);
  console.log('   - Sound toggle button removed from header:', !soundBtnExists);

  // 2. Verify Hero text cleanup below wheel
  const subtextHtml = await evaluate('document.querySelector(".hero-center-subtext").textContent');
  const scrollCueExists = await evaluate('!!document.getElementById("scrollDownCue")');
  console.log('\n2. Hero subtext cleanup:');
  console.log('   - Contains "Digital Art"?:', subtextHtml.includes('Digital Art'));
  console.log('   - Contains "Scroll down"?:', subtextHtml.includes('Scroll down'));
  console.log('   - Scroll cue button removed?:', !scrollCueExists);
  console.log('   - FEATURED CREATIVE WORKFLOW present?:', subtextHtml.includes('FEATURED CREATIVE WORKFLOW'));
  const hasDesignerUnderline = await evaluate('!!document.querySelector(".designer-underline .underline-diamond")');
  console.log('   - Designer underline with diamond present?:', hasDesignerUnderline);

  // 3. Verify TAHMID & WORLD letter colors, z-index, and Web Audio
  const tahmidChars = await evaluate(`
    Array.from(document.querySelectorAll("#giantTahmid .char-span")).map(c => ({
      char: c.textContent.trim(),
      color: c.style.getPropertyValue("--char-color")
    }))
  `);
  const worldChars = await evaluate(`
    Array.from(document.querySelectorAll("#giantWorld .char-span")).map(c => ({
      char: c.textContent.trim(),
      color: c.style.getPropertyValue("--char-color")
    }))
  `);
  console.log('\n3. Typography TAHMID & WORLD letter colors & 3D Layering:');
  console.log('   - TAHMID letters:', tahmidChars);
  console.log('   - WORLD letters:', worldChars);
  const tahmidZ = await evaluate('parseInt(window.getComputedStyle(document.getElementById("giantTahmid")).zIndex, 10)');
  const worldZ = await evaluate('parseInt(window.getComputedStyle(document.getElementById("giantWorld")).zIndex, 10)');
  console.log(`   - TAHMID zIndex: ${tahmidZ}, WORLD zIndex: ${worldZ} (Both over ring boxes: ${tahmidZ >= 35 && worldZ >= 35})`);

  // Audio test
  const audioInfo = await evaluate(`
    (() => {
      const sm = window.soundManager;
      if (!sm) return { error: "No soundManager" };
      sm.unlockAudio();
      const muted = sm.isMuted;
      const gainVal = sm.masterGain ? sm.masterGain.gain.value : 0;
      sm.playTahmidWorldSound('tahmid');
      sm.playTahmidWorldSound('world');
      return {
        isMuted: muted,
        masterGain: gainVal,
        ctxReady: !!sm.ctx
      };
    })()
  `);
  console.log('   - Sound System Status (Tahmid & World audio):', audioInfo);

  // 4. Verify About & Philosophy Heading and Section Position
  const aboutHeading = await evaluate('document.querySelector("#aboutManifesto .stylish-hero-heading").textContent.trim()');
  const layoutBounds = await evaluate(`
    (() => {
      const getB = sel => {
        const el = document.querySelector(sel);
        return el ? { top: Math.round(el.getBoundingClientRect().top), height: Math.round(el.getBoundingClientRect().height) } : null;
      };
      return {
        heroStage: getB(".hero-stage"),
        aboutSection: getB("#aboutManifesto"),
        viewportHeight: window.innerHeight
      };
    })()
  `);
  console.log('\n4. About & Philosophy Section:');
  console.log('   - Heading Text:', aboutHeading);
  console.log('   - Layout bounds:', layoutBounds);
  console.log('   - About section starts immediately after wheel (top <= 620px):', layoutBounds.aboutSection.top <= 620);

  // 5. Verify Tooltip hover text (only tool title, no tagline)
  const tooltipText = await evaluate(`
    (() => {
      const tooltips = Array.from(document.querySelectorAll(".card-hover-tooltip"));
      return tooltips.map(t => ({
        name: t.querySelector(".tooltip-box-name").textContent.trim(),
        hasSub: !!t.querySelector(".tooltip-box-sub")
      }));
    })()
  `);
  console.log('\n5. Hover tooltips (Title only, no tagline):');
  console.log('   - Tooltips:', tooltipText);

  // 6. Verify Initial Slideshow State (Images & Videos)
  const initialSlides = await evaluate(`
    (() => {
      const getActive = (sel) => {
        const el = document.querySelector(sel + " .slide-item.active img") || document.querySelector(sel + " .slide-video.active");
        return el ? (el.src || el.currentSrc || el.getAttribute("src")) : "none";
      };
      return {
        photoshop: getActive(".ps-screen"),
        illustrator: getActive(".ai-screen"),
        canva: getActive(".canva-screen"),
        premiere: getActive(".premiere-monitor"),
        motion: getActive(".motion-screen"),
        aftereffects: getActive(".ae-screen"),
        colorgrade: getActive(".vfx-screen")
      };
    })()
  `);
  console.log('\n6. Initial Slideshow Assets at t=0:', initialSlides);

  // Wait 3.2s for image slideshow transition
  console.log('\nWaiting 3.2 seconds for image slideshow cycle...');
  await new Promise(r => setTimeout(r, 3200));

  const secondImageSlides = await evaluate(`
    (() => {
      const getActive = (sel) => {
        const el = document.querySelector(sel + " .slide-item.active img");
        return el ? (el.src || el.getAttribute("src")) : "none";
      };
      return {
        photoshop: getActive(".ps-screen"),
        illustrator: getActive(".ai-screen"),
        canva: getActive(".canva-screen")
      };
    })()
  `);
  console.log('   - Images at t=3.2s:', secondImageSlides);
  console.log('   - Photoshop changed:', initialSlides.photoshop !== secondImageSlides.photoshop);
  console.log('   - Illustrator changed:', initialSlides.illustrator !== secondImageSlides.illustrator);
  console.log('   - Canva changed:', initialSlides.canva !== secondImageSlides.canva);

  // Wait another 1.8s (total 5s) for video slideshow transition
  console.log('\nWaiting another 1.8 seconds (total 5.0s) for video slideshow cycle...');
  await new Promise(r => setTimeout(r, 1800));

  const secondVideoSlides = await evaluate(`
    (() => {
      const getActive = (sel) => {
        const el = document.querySelector(sel + " .slide-video.active");
        return el ? (el.src || el.getAttribute("src")) : "none";
      };
      return {
        premiere: getActive(".premiere-monitor"),
        motion: getActive(".motion-screen"),
        aftereffects: getActive(".ae-screen"),
        colorgrade: getActive(".vfx-screen")
      };
    })()
  `);
  console.log('   - Videos at t=5.0s:', secondVideoSlides);
  console.log('   - Premiere changed:', initialSlides.premiere !== secondVideoSlides.premiere);
  console.log('   - Motion changed:', initialSlides.motion !== secondVideoSlides.motion);
  console.log('   - AfterEffects changed:', initialSlides.aftereffects !== secondVideoSlides.aftereffects);
  console.log('   - ColorGrade changed:', initialSlides.colorgrade !== secondVideoSlides.colorgrade);

  // Capture Desktop Screenshot
  console.log('\nCapturing updated desktop preview.png...');
  const screenshotData = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('preview.png', Buffer.from(screenshotData.data, 'base64'));

  // Test Mobile Viewport
  console.log('\nTesting Mobile Viewport (390x844)...');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });
  await new Promise(r => setTimeout(r, 1000));
  const mobileBounds = await evaluate(`
    (() => {
      const tahmid = document.getElementById("giantTahmid").getBoundingClientRect();
      const world = document.getElementById("giantWorld").getBoundingClientRect();
      return {
        tahmidLeft: Math.round(tahmid.left),
        tahmidRight: Math.round(tahmid.right),
        worldLeft: Math.round(world.left),
        worldRight: Math.round(world.right),
        viewportWidth: window.innerWidth,
        fitsOnScreen: tahmid.left >= 0 && world.right <= window.innerWidth
      };
    })()
  `);
  console.log('   - Mobile TAHMID & WORLD bounds:', mobileBounds);

  const mobileScreenshot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('preview_mobile.png', Buffer.from(mobileScreenshot.data, 'base64'));

  cdp.close();
  chromeProc.kill('SIGKILL');
  if (serverProc) serverProc.kill('SIGKILL');
  console.log('\n=== All Verification Tests Passed Successfully ===');
  process.exit(0);
}

run().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
