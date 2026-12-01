const WebSocket = require('ws');
const http = require('http');

async function getTargetWsUrl() {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9222/json', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const list = JSON.parse(data);
          const page = list.find(t => t.type === 'page');
          resolve(page ? page.webSocketDebuggerUrl : list[0].webSocketDebuggerUrl);
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function createCdpClient(wsUrl) {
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
    async open() {
      return new Promise((resolve) => ws.on('open', resolve));
    },
    async send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const reqId = id++;
        callbacks.set(reqId, { resolve, reject });
        ws.send(JSON.stringify({ id: reqId, method, params }));
      });
    },
    on(event, handler) {
      eventHandlers.set(event, handler);
    },
    close() {
      ws.close();
    }
  };
}

async function run() {
  const wsUrl = await getTargetWsUrl();
  const cdp = createCdpClient(wsUrl);
  await cdp.open();

  console.log('Connected to CDP');

  const consoleLogs = [];
  const errors = [];
  const failedRequests = [];

  cdp.on('Runtime.consoleAPICalled', (params) => {
    consoleLogs.push({ type: params.type, text: params.args.map(a => a.value || JSON.stringify(a)).join(' ') });
  });

  cdp.on('Runtime.exceptionThrown', (params) => {
    errors.push(params.exceptionDetails);
  });

  cdp.on('Network.responseReceived', (params) => {
    if (params.response.status >= 400) {
      failedRequests.push({ url: params.response.url, status: params.response.status });
    }
  });

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');

  // Set desktop viewport
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  });

  // Navigate to page
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8089/index.html' });
  await new Promise(r => setTimeout(r, 2000));

  console.log('Page loaded');

  // Evaluation helper
  async function evaluate(expr) {
    const res = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (res.exceptionDetails) {
      throw new Error(JSON.stringify(res.exceptionDetails));
    }
    return res.result.value;
  }

  // 1. Check basic DOM state
  const totalProjects = await evaluate('window.PORTFOLIO_PROJECTS ? window.PORTFOLIO_PROJECTS.length : 0');
  console.log('Total projects loaded:', totalProjects);

  const initialActiveNum = await evaluate('document.getElementById("activeNum").textContent');
  const initialTitle = await evaluate('document.getElementById("heroTitle").textContent');
  console.log('Initial active item:', initialActiveNum, initialTitle);

  // 2. Test Carousel next() and prev()
  await evaluate('document.getElementById("nextBtn").click()');
  await new Promise(r => setTimeout(r, 300));
  const nextNum = await evaluate('document.getElementById("activeNum").textContent');
  console.log('After Next click, active item:', nextNum);

  await evaluate('document.getElementById("prevBtn").click()');
  await new Promise(r => setTimeout(r, 300));
  const prevNum = await evaluate('document.getElementById("activeNum").textContent');
  console.log('After Prev click, active item:', prevNum);

  // 3. Test Drawer Open, Search, Filter, Select
  await evaluate('document.getElementById("openIndexBtn").click()');
  await new Promise(r => setTimeout(r, 200));
  const drawerOpen = await evaluate('document.getElementById("indexDrawer").classList.contains("is-open")');
  const renderedIndexCards = await evaluate('document.querySelectorAll(".index-card").length');
  console.log('Drawer opened:', drawerOpen, 'Rendered cards:', renderedIndexCards);

  // Search filter
  await evaluate(`
    const searchInput = document.getElementById("indexSearch");
    searchInput.value = "Cloudflare";
    searchInput.dispatchEvent(new Event("input"));
  `);
  await new Promise(r => setTimeout(r, 100));
  const searchResultsCount = await evaluate('document.querySelectorAll(".index-card").length');
  console.log('Search for "Cloudflare" count:', searchResultsCount);

  // Click card to navigate
  await evaluate('document.querySelector(".index-card").click()');
  await new Promise(r => setTimeout(r, 300));
  const drawerClosedAfterClick = await evaluate('!document.getElementById("indexDrawer").classList.contains("is-open")');
  const activeAfterDrawerClick = await evaluate('document.getElementById("activeNum").textContent');
  console.log('Drawer closed after card click:', drawerClosedAfterClick, 'Active item now:', activeAfterDrawerClick);

  // 4. Test Story Modal
  await evaluate('document.getElementById("viewStoryBtn").click()');
  await new Promise(r => setTimeout(r, 200));
  const modalOpen = await evaluate('document.getElementById("storyModal").classList.contains("is-open")');
  const modalTitle = await evaluate('document.getElementById("modalTitle").textContent');
  console.log('Modal opened:', modalOpen, 'Modal title:', modalTitle);

  // Modal Next / Prev
  await evaluate('document.getElementById("modalNextBtn").click()');
  await new Promise(r => setTimeout(r, 200));
  const modalNextTitle = await evaluate('document.getElementById("modalTitle").textContent');
  console.log('Modal after next:', modalNextTitle);

  // Modal Toast test
  await evaluate('document.getElementById("modalLiveLinkBtn").click()');
  await new Promise(r => setTimeout(r, 100));
  const toastVisible = await evaluate('document.getElementById("toastBox").classList.contains("is-visible")');
  const toastText = await evaluate('document.getElementById("toastBox").textContent');
  console.log('Toast visible after live project click:', toastVisible, 'Toast text:', toastText);

  // Modal Close
  await evaluate('document.getElementById("closeModalBtn").click()');
  await new Promise(r => setTimeout(r, 200));
  const modalClosed = await evaluate('!document.getElementById("storyModal").classList.contains("is-open")');
  console.log('Modal closed:', modalClosed);

  // 5. Test Center Portal click
  await evaluate('document.getElementById("centerPortal").click()');
  await new Promise(r => setTimeout(r, 200));
  const portalClickModalOpen = await evaluate('document.getElementById("storyModal").classList.contains("is-open")');
  console.log('Center portal click opened story modal?:', portalClickModalOpen);
  if (portalClickModalOpen) {
    await evaluate('document.getElementById("closeModalBtn").click()');
    await new Promise(r => setTimeout(r, 200));
  }

  // 6. Test Contact Modal
  await evaluate('document.getElementById("contactHeaderBtn").click()');
  await new Promise(r => setTimeout(r, 200));
  const contactModalOpen = await evaluate('document.getElementById("contactModal").classList.contains("is-open")');
  console.log('Contact modal opened:', contactModalOpen);
  await evaluate('document.getElementById("contactDoneBtn").click()');
  await new Promise(r => setTimeout(r, 200));
  const contactModalClosed = await evaluate('!document.getElementById("contactModal").classList.contains("is-open")');
  console.log('Contact modal closed:', contactModalClosed);

  // 7. Test Mobile Viewport Layout and Overflow (iPhone 375x812 and iPhone SE 375x667)
  for (const { name, w, h } of [{ name: 'iPhone 13', w: 375, h: 812 }, { name: 'iPhone SE', w: 375, h: 667 }]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: w,
      height: h,
      deviceScaleFactor: 2,
      mobile: true
    });
    await new Promise(r => setTimeout(r, 400));

    const metrics = await evaluate(`
      ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        headerHeight: document.querySelector('.site-header').offsetHeight,
        footerHeight: document.querySelector('.site-footer').offsetHeight,
        activeStoryBarBottom: document.querySelector('.active-story-bar').getBoundingClientRect().bottom,
        footerTop: document.querySelector('.site-footer').getBoundingClientRect().top
      })
    `);
    const fits = metrics.activeStoryBarBottom <= metrics.footerTop;
    console.log(name + ' (' + w + 'x' + h + ') layout: activeStoryBarBottom=' + metrics.activeStoryBarBottom + ', footerTop=' + metrics.footerTop + ', fits without overlap=' + fits);
  }

  console.log('Console Logs:', consoleLogs);
  console.log('Errors:', errors);
  console.log('Failed Requests:', failedRequests);

  cdp.close();
}

run().catch(console.error);
