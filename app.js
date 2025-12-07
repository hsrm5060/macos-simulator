const { ipcRenderer } = require('electron');
const path = require('path');

// المتغيرات
let currentPath = '';
let windowZIndex = 100;
const openWindows = new Map();

// التاريخ والوقت
function updateDateTime() {
  const now = new Date();
  const days = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const d = days[now.getDay()];
  const date = now.getDate();
  const h = now.getHours() % 12 || 12;
  const m = now.getMinutes().toString().padStart(2, "0");
  const p = now.getHours() >= 12 ? "م" : "ص";
  document.getElementById("datetime").textContent = `${d} ${date} ${h}:${m} ${p}`;
}
setInterval(updateDateTime, 1000);
updateDateTime();

// إنشاء نافذة
function createWindow(id, title, content, width = 700, height = 450) {
  if (openWindows.has(id)) {
    const win = openWindows.get(id);
    win.style.zIndex = ++windowZIndex;
    return win;
  }

  const win = document.createElement("div");
  win.className = "window focused";
  win.id = id;
  win.style.cssText = `width:${width}px;height:${height}px;right:${50 + Math.random() * 100}px;top:${30 + Math.random() * 50}px;z-index:${++windowZIndex}`;
  win.innerHTML = `
        <div class="window-header" onmousedown="startDrag(event,'${id}')">
            <div class="window-buttons">
                <div class="window-btn btn-close" onclick="closeWindow('${id}')">×</div>
                <div class="window-btn btn-minimize" onclick="minimizeWindow('${id}')">−</div>
                <div class="window-btn btn-maximize" onclick="maximizeWindow('${id}')">+</div>
            </div>
            <div class="window-title">${title}</div>
        </div>
        <div class="window-content">${content}</div>
    `;
  document.getElementById("desktop").appendChild(win);
  openWindows.set(id, win);
  updateActiveApp(title);
  return win;
}

function closeWindow(id) {
  const win = openWindows.get(id);
  if (win) { win.remove(); openWindows.delete(id); }
}

function minimizeWindow(id) {
  const win = openWindows.get(id);
  if (win) win.style.display = "none";
}

function maximizeWindow(id) {
  const win = openWindows.get(id);
  if (!win) return;
  if (win.dataset.max === "1") {
    win.style.cssText = win.dataset.orig;
    win.dataset.max = "0";
  } else {
    win.dataset.orig = win.style.cssText;
    win.style.cssText = `width:100%;height:calc(100vh-94px);right:0;top:0;z-index:${windowZIndex}`;
    win.dataset.max = "1";
  }
}

let dragWin = null, dragX = 0, dragY = 0, dragR = 0, dragT = 0;
function startDrag(e, id) {
  if (e.target.classList.contains("window-btn")) return;
  dragWin = openWindows.get(id);
  dragX = e.clientX; dragY = e.clientY;
  dragR = parseInt(dragWin.style.right) || 0;
  dragT = parseInt(dragWin.style.top) || 0;
}
document.onmousemove = (e) => {
  if (!dragWin) return;
  dragWin.style.right = (dragR + dragX - e.clientX) + "px";
  dragWin.style.top = Math.max(0, dragT + e.clientY - dragY) + "px";
};
document.onmouseup = () => dragWin = null;

function updateActiveApp(name) {
  document.querySelector(".active-app").textContent = name;
}


// ==================== مستكشف الملفات ====================
let finderLoading = false;

async function openFinder() {
  if (!currentPath) currentPath = await ipcRenderer.invoke('get-home-path');
  renderFinder();
}

async function renderFinder() {
  if (finderLoading) return;
  finderLoading = true;

  try {
    const result = await ipcRenderer.invoke('read-directory', currentPath);
    if (result.error) { alert('خطأ: ' + result.error); return; }

    const items = result
      .filter(item => !item.name.startsWith('.'))
      .sort((a, b) => (b.isDirectory - a.isDirectory) || a.name.localeCompare(b.name));

    const getIcon = (item) => {
      if (item.isDirectory) return '�';
      const ext = (item.name.split('.').pop() || '').toLowerCase();
      return { txt: '📄', js: '📜', html: '🌐', jpg: '🖼️', png: '🖼️', mp3: '🎵', mp4: '🎬', pdf: '📕', zip: '📦' }[ext] || '📄';
    };

    const itemsHtml = items.length ? items.map(item => `
            <div class="finder-item" ondblclick="openItem('${item.path.replace(/\\/g, '/')}', ${item.isDirectory})">
                <div class="icon">${getIcon(item)}</div>
                <span>${item.name.length > 20 ? item.name.substring(0, 17) + '...' : item.name}</span>
            </div>
        `).join('') : '<div style="text-align:center;padding:50px;color:rgba(255,255,255,0.5)">فارغ</div>';

    const content = `
            <div style="display:flex;height:100%">
                <div style="width:150px;background:rgba(0,0,0,0.2);padding:10px">
                    <div style="padding:8px;color:white;cursor:pointer;border-radius:5px" onclick="goHome()">🏠 المنزل</div>
                    <div style="padding:8px;color:white;cursor:pointer;border-radius:5px" onclick="goDesktop()">🖥️ سطح المكتب</div>
                    <div style="padding:8px;color:white;cursor:pointer;border-radius:5px" onclick="goDownloads()">⬇️ التنزيلات</div>
                </div>
                <div style="flex:1;display:flex;flex-direction:column">
                    <div style="padding:8px;background:rgba(0,0,0,0.3);display:flex;gap:8px;align-items:center">
                        <button onclick="goBack()" style="background:rgba(255,255,255,0.1);border:none;color:white;padding:5px 12px;border-radius:4px;cursor:pointer">◀</button>
                        <span style="flex:1;color:rgba(255,255,255,0.6);font-size:11px;overflow:hidden">${currentPath}</span>
                        <button onclick="openExternal()" style="background:#007aff;border:none;color:white;padding:5px 12px;border-radius:4px;cursor:pointer">📂</button>
                    </div>
                    <div class="finder-main">${itemsHtml}</div>
                </div>
            </div>
        `;

    if (openWindows.has("finder")) {
      document.querySelector("#finder .window-content").innerHTML = content;
    } else {
      createWindow("finder", "الملفات", content, 800, 500);
    }
  } finally {
    finderLoading = false;
  }
}

async function openItem(itemPath, isDir) {
  if (isDir) {
    currentPath = itemPath;
    renderFinder();
  } else {
    ipcRenderer.invoke('open-file', itemPath);
  }
}

async function goBack() {
  const parent = path.dirname(currentPath);
  if (parent !== currentPath) { currentPath = parent; renderFinder(); }
}

async function goHome() { currentPath = await ipcRenderer.invoke('get-home-path'); renderFinder(); }
async function goDesktop() { currentPath = path.join(await ipcRenderer.invoke('get-home-path'), 'Desktop'); renderFinder(); }
async function goDownloads() { currentPath = path.join(await ipcRenderer.invoke('get-home-path'), 'Downloads'); renderFinder(); }
function openExternal() { ipcRenderer.invoke('show-in-folder', currentPath); }


// ==================== الطرفية ====================
let termHistory = [], histIdx = -1;

function openTerminal() {
  const content = `
        <div style="height:100%;background:#000;padding:10px;font-family:Consolas,monospace;display:flex;flex-direction:column">
            <div id="termOut" style="flex:1;overflow-y:auto;color:#0f0;white-space:pre-wrap;line-height:1.5">الطرفية جاهزة - اكتب أي أمر\n\n</div>
            <div style="display:flex;color:#0f0">
                <span>$ </span>
                <input id="termIn" style="flex:1;background:transparent;border:none;color:#0f0;outline:none;font-family:inherit" onkeydown="termKey(event)">
            </div>
        </div>
    `;
  createWindow("terminal", "الطرفية", content, 700, 400);
  setTimeout(() => document.getElementById("termIn")?.focus(), 50);
}

async function termKey(e) {
  if (e.key === "Enter") {
    const input = document.getElementById("termIn");
    const output = document.getElementById("termOut");
    const cmd = input.value.trim();
    if (!cmd) return;

    termHistory.push(cmd);
    histIdx = -1;
    output.textContent += `$ ${cmd}\n`;
    input.value = "";

    const result = await ipcRenderer.invoke('execute-command', cmd);
    if (result.stdout) output.textContent += result.stdout;
    if (result.stderr) output.textContent += result.stderr;
    if (result.error) output.textContent += `خطأ: ${result.error}\n`;
    output.textContent += "\n";
    output.scrollTop = output.scrollHeight;
  } else if (e.key === "ArrowUp" && histIdx < termHistory.length - 1) {
    histIdx++;
    document.getElementById("termIn").value = termHistory[termHistory.length - 1 - histIdx];
  } else if (e.key === "ArrowDown" && histIdx > 0) {
    histIdx--;
    document.getElementById("termIn").value = termHistory[termHistory.length - 1 - histIdx];
  }
}

// ==================== سفاري (بسيط بدون webview) ====================
function openSafari() {
  const content = `
        <div style="height:100%;display:flex;flex-direction:column">
            <div style="padding:10px;background:rgba(40,40,40,0.95);display:flex;gap:8px">
                <input id="urlInput" value="https://google.com" style="flex:1;background:rgba(0,0,0,0.3);border:none;border-radius:6px;padding:8px 12px;color:white" onkeypress="if(event.key==='Enter')openUrl()">
                <button onclick="openUrl()" style="background:#007aff;border:none;color:white;padding:8px 15px;border-radius:6px;cursor:pointer">فتح</button>
            </div>
            <div style="flex:1;display:flex;align-items:center;justify-content:center;background:#fff">
                <div style="text-align:center">
                    <div style="font-size:60px;margin-bottom:15px">🌐</div>
                    <p style="color:#333;margin-bottom:20px">أدخل رابط واضغط "فتح" لفتحه في متصفحك</p>
                    <div style="display:flex;gap:15px;justify-content:center">
                        <div onclick="quickOpen('https://google.com')" style="cursor:pointer;text-align:center"><div style="font-size:30px">🔍</div><small style="color:#333">جوجل</small></div>
                        <div onclick="quickOpen('https://youtube.com')" style="cursor:pointer;text-align:center"><div style="font-size:30px">📺</div><small style="color:#333">يوتيوب</small></div>
                        <div onclick="quickOpen('https://github.com')" style="cursor:pointer;text-align:center"><div style="font-size:30px">🐙</div><small style="color:#333">GitHub</small></div>
                        <div onclick="quickOpen('https://twitter.com')" style="cursor:pointer;text-align:center"><div style="font-size:30px">🐦</div><small style="color:#333">تويتر</small></div>
                    </div>
                </div>
            </div>
        </div>
    `;
  createWindow("safari", "سفاري", content, 800, 500);
}

function openUrl() {
  let url = document.getElementById("urlInput").value;
  if (!url.startsWith("http")) url = "https://" + url;
  ipcRenderer.invoke('open-url', url);
}

function quickOpen(url) {
  document.getElementById("urlInput").value = url;
  ipcRenderer.invoke('open-url', url);
}

// ==================== الآلة الحاسبة ====================
let calcD = "0", calcO = null, calcP = null, calcN = true;

function openCalculator() {
  const content = `
        <div style="height:100%;background:#1c1c1c;display:flex;flex-direction:column">
            <div id="calcD" style="color:white;font-size:48px;text-align:left;padding:20px;min-height:80px">0</div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:1px;flex:1">
                <button onclick="cC()" style="background:#a5a5a5;border:none;color:#000;font-size:24px">AC</button>
                <button onclick="cT()" style="background:#a5a5a5;border:none;color:#000;font-size:24px">±</button>
                <button onclick="cPc()" style="background:#a5a5a5;border:none;color:#000;font-size:24px">%</button>
                <button onclick="cOp('/')" style="background:#ff9500;border:none;color:#fff;font-size:24px">÷</button>
                <button onclick="cN('7')" style="background:#333;border:none;color:#fff;font-size:24px">7</button>
                <button onclick="cN('8')" style="background:#333;border:none;color:#fff;font-size:24px">8</button>
                <button onclick="cN('9')" style="background:#333;border:none;color:#fff;font-size:24px">9</button>
                <button onclick="cOp('*')" style="background:#ff9500;border:none;color:#fff;font-size:24px">×</button>
                <button onclick="cN('4')" style="background:#333;border:none;color:#fff;font-size:24px">4</button>
                <button onclick="cN('5')" style="background:#333;border:none;color:#fff;font-size:24px">5</button>
                <button onclick="cN('6')" style="background:#333;border:none;color:#fff;font-size:24px">6</button>
                <button onclick="cOp('-')" style="background:#ff9500;border:none;color:#fff;font-size:24px">−</button>
                <button onclick="cN('1')" style="background:#333;border:none;color:#fff;font-size:24px">1</button>
                <button onclick="cN('2')" style="background:#333;border:none;color:#fff;font-size:24px">2</button>
                <button onclick="cN('3')" style="background:#333;border:none;color:#fff;font-size:24px">3</button>
                <button onclick="cOp('+')" style="background:#ff9500;border:none;color:#fff;font-size:24px">+</button>
                <button onclick="cN('0')" style="background:#333;border:none;color:#fff;font-size:24px;grid-column:span 2">0</button>
                <button onclick="cN('.')" style="background:#333;border:none;color:#fff;font-size:24px">.</button>
                <button onclick="cE()" style="background:#ff9500;border:none;color:#fff;font-size:24px">=</button>
            </div>
        </div>
    `;
  calcD = "0"; calcO = null; calcP = null; calcN = true;
  createWindow("calc", "الحاسبة", content, 260, 380);
}

function cN(n) {
  if (calcN) { calcD = n === "." ? "0." : n; calcN = false; }
  else if (!(n === "." && calcD.includes("."))) calcD += n;
  document.getElementById("calcD").textContent = calcD;
}
function cOp(o) { calcP = parseFloat(calcD); calcO = o; calcN = true; }
function cE() {
  if (!calcO) return;
  const c = parseFloat(calcD);
  const r = calcO === "+" ? calcP + c : calcO === "-" ? calcP - c : calcO === "*" ? calcP * c : calcP / c;
  calcD = String(Math.round(r * 1e10) / 1e10);
  document.getElementById("calcD").textContent = calcD;
  calcO = null; calcN = true;
}
function cC() { calcD = "0"; calcO = null; calcP = null; calcN = true; document.getElementById("calcD").textContent = "0"; }
function cT() { calcD = String(-parseFloat(calcD)); document.getElementById("calcD").textContent = calcD; }
function cPc() { calcD = String(parseFloat(calcD) / 100); document.getElementById("calcD").textContent = calcD; }


// ==================== حول الجهاز ====================
async function openAboutMac() {
  const info = await ipcRenderer.invoke('get-system-info');
  const mem = (info.totalmem / (1024 * 1024 * 1024)).toFixed(1);
  const free = (info.freemem / (1024 * 1024 * 1024)).toFixed(1);

  const content = `
        <div style="padding:25px;text-align:center">
            <div style="font-size:70px;margin-bottom:10px">💻</div>
            <h2 style="color:white;margin-bottom:5px">${info.hostname}</h2>
            <p style="color:rgba(255,255,255,0.5);margin-bottom:20px">${info.platform} ${info.arch}</p>
            <div style="background:rgba(60,60,60,0.5);border-radius:10px;padding:15px;text-align:right">
                <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.1)"><span style="color:rgba(255,255,255,0.6)">المستخدم</span><span style="color:white">${info.username}</span></div>
                <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.1)"><span style="color:rgba(255,255,255,0.6)">المعالج</span><span style="color:white;font-size:11px">${info.cpus[0]?.model?.substring(0, 30) || 'غير معروف'}</span></div>
                <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.1)"><span style="color:rgba(255,255,255,0.6)">الأنوية</span><span style="color:white">${info.cpus.length}</span></div>
                <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.1)"><span style="color:rgba(255,255,255,0.6)">الذاكرة</span><span style="color:white">${mem} GB</span></div>
                <div style="display:flex;justify-content:space-between;padding:8px 0"><span style="color:rgba(255,255,255,0.6)">المتاح</span><span style="color:white">${free} GB</span></div>
            </div>
        </div>
    `;
  createWindow("about", "حول الجهاز", content, 380, 450);
}

// ==================== الإعدادات ====================
async function openSettings() {
  const info = await ipcRenderer.invoke('get-system-info');
  const content = `
        <div style="display:flex;height:100%">
            <div style="width:180px;background:rgba(0,0,0,0.2);padding:10px">
                <div style="padding:10px;color:white;background:rgba(0,122,255,0.4);border-radius:6px;margin-bottom:5px">💻 النظام</div>
                <div style="padding:10px;color:rgba(255,255,255,0.7);cursor:pointer" onclick="openAboutMac()">ℹ️ حول</div>
            </div>
            <div style="flex:1;padding:20px">
                <h2 style="color:white;margin-bottom:20px">معلومات النظام</h2>
                <div style="background:rgba(60,60,60,0.5);border-radius:10px;padding:15px">
                    <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.1)"><span style="color:rgba(255,255,255,0.7)">الجهاز</span><span style="color:white">${info.hostname}</span></div>
                    <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.1)"><span style="color:rgba(255,255,255,0.7)">النظام</span><span style="color:white">${info.platform}</span></div>
                    <div style="display:flex;justify-content:space-between;padding:10px 0"><span style="color:rgba(255,255,255,0.7)">المسار</span><span style="color:white;font-size:10px">${info.homedir}</span></div>
                </div>
                <div style="margin-top:20px;display:flex;gap:10px">
                    <button onclick="openFinder()" style="background:#007aff;border:none;color:white;padding:10px 20px;border-radius:6px;cursor:pointer">📂 الملفات</button>
                    <button onclick="openTerminal()" style="background:#333;border:none;color:white;padding:10px 20px;border-radius:6px;cursor:pointer">⬛ الطرفية</button>
                </div>
            </div>
        </div>
    `;
  createWindow("settings", "الإعدادات", content, 700, 450);
}

// ==================== الملاحظات ====================
let notes = [{ id: 1, title: "مرحباً", content: "ملاحظة تجريبية" }];
let noteId = 1;

function openNotes() {
  const list = notes.map(n => `<div style="padding:10px;background:${n.id === noteId ? 'rgba(255,204,0,0.3)' : ''};border-radius:5px;margin-bottom:5px;cursor:pointer" onclick="selectNote(${n.id})"><b style="color:white">${n.title || 'بدون عنوان'}</b><p style="color:rgba(255,255,255,0.5);font-size:11px;margin-top:3px">${(n.content || '').substring(0, 30)}...</p></div>`).join('');
  const note = notes.find(n => n.id === noteId) || notes[0];

  const content = `
        <div style="display:flex;height:100%">
            <div style="width:200px;background:rgba(0,0,0,0.2);padding:10px;overflow-y:auto">
                <button onclick="addNote()" style="width:100%;background:#ffcc00;border:none;color:#000;padding:8px;border-radius:5px;margin-bottom:10px;cursor:pointer">+ جديدة</button>
                <div id="notesList">${list}</div>
            </div>
            <div style="flex:1;display:flex;flex-direction:column;padding:15px">
                <input id="noteTitle" value="${note?.title || ''}" placeholder="العنوان" style="background:transparent;border:none;color:white;font-size:22px;font-weight:bold;margin-bottom:10px;outline:none" oninput="updateNote()">
                <textarea id="noteContent" placeholder="اكتب هنا..." style="flex:1;background:transparent;border:none;color:rgba(255,255,255,0.9);font-size:14px;resize:none;outline:none;line-height:1.7" oninput="updateNote()">${note?.content || ''}</textarea>
            </div>
        </div>
    `;
  createWindow("notes", "الملاحظات", content, 750, 500);
}

function addNote() {
  const id = Math.max(...notes.map(n => n.id)) + 1;
  notes.unshift({ id, title: "", content: "" });
  noteId = id;
  openNotes();
}

function selectNote(id) {
  noteId = id;
  const note = notes.find(n => n.id === id);
  document.getElementById("noteTitle").value = note?.title || "";
  document.getElementById("noteContent").value = note?.content || "";
  document.querySelectorAll("#notesList > div").forEach((el, i) => {
    el.style.background = notes[i].id === id ? "rgba(255,204,0,0.3)" : "";
  });
}

function updateNote() {
  const note = notes.find(n => n.id === noteId);
  if (note) {
    note.title = document.getElementById("noteTitle").value;
    note.content = document.getElementById("noteContent").value;
  }
}

// ==================== تطبيقات سريعة ====================
function openMessages() { ipcRenderer.invoke('open-url', 'https://web.whatsapp.com'); }
function openMail() { ipcRenderer.invoke('open-url', 'https://mail.google.com'); }
function openCalendar() { ipcRenderer.invoke('open-url', 'https://calendar.google.com'); }
function openPhotos() { openFinder(); }
function openMusic() { ipcRenderer.invoke('open-url', 'https://music.youtube.com'); }
function openReminders() { openNotes(); }
function openTrash() { openFinder(); }


// ==================== Launchpad ====================
function openLaunchpad() {
  let lp = document.querySelector(".launchpad");
  if (!lp) {
    lp = document.createElement("div");
    lp.className = "launchpad";
    lp.innerHTML = `
            <div class="launchpad-grid">
                <div class="launchpad-item" onclick="closeLp();openFinder()"><div class="icon">📁</div><span>الملفات</span></div>
                <div class="launchpad-item" onclick="closeLp();openSafari()"><div class="icon">🌐</div><span>سفاري</span></div>
                <div class="launchpad-item" onclick="closeLp();openTerminal()"><div class="icon">⬛</div><span>الطرفية</span></div>
                <div class="launchpad-item" onclick="closeLp();openNotes()"><div class="icon">📝</div><span>الملاحظات</span></div>
                <div class="launchpad-item" onclick="closeLp();openCalculator()"><div class="icon">🧮</div><span>الحاسبة</span></div>
                <div class="launchpad-item" onclick="closeLp();openSettings()"><div class="icon">⚙️</div><span>الإعدادات</span></div>
                <div class="launchpad-item" onclick="closeLp();openAboutMac()"><div class="icon">💻</div><span>حول</span></div>
                <div class="launchpad-item" onclick="closeLp();openMail()"><div class="icon">📧</div><span>البريد</span></div>
                <div class="launchpad-item" onclick="closeLp();openMusic()"><div class="icon">🎵</div><span>موسيقى</span></div>
                <div class="launchpad-item" onclick="closeLp();quickOpen('https://youtube.com')"><div class="icon">📺</div><span>يوتيوب</span></div>
            </div>
        `;
    document.body.appendChild(lp);
    lp.onclick = (e) => { if (e.target === lp) closeLp(); };
  }
  lp.classList.add("active");
}

function closeLp() { document.querySelector(".launchpad")?.classList.remove("active"); }

function openSpotlight() {
  let sp = document.getElementById("spotlight");
  if (!sp) {
    sp = document.createElement("div");
    sp.id = "spotlight";
    sp.innerHTML = `<div style="padding:15px;display:flex;align-items:center"><span style="font-size:20px;margin-left:10px">🔍</span><input placeholder="بحث..." style="flex:1;background:transparent;border:none;color:white;font-size:18px;outline:none"></div>`;
    document.body.appendChild(sp);
  }
  sp.style.display = sp.style.display === "block" ? "none" : "block";
}

function openControlCenter() {
  let cc = document.getElementById("controlCenter");
  if (!cc) {
    cc = document.createElement("div");
    cc.id = "controlCenter";
    cc.innerHTML = `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <div style="background:rgba(60,60,60,0.8);padding:12px;border-radius:10px"><span>📶</span> <span style="color:white;font-size:12px">واي فاي</span></div>
                <div style="background:rgba(60,60,60,0.8);padding:12px;border-radius:10px"><span>🔵</span> <span style="color:white;font-size:12px">بلوتوث</span></div>
            </div>
            <div style="background:rgba(60,60,60,0.8);padding:12px;border-radius:10px;margin-top:8px">
                <span style="color:white;font-size:12px">🔆 السطوع</span>
                <input type="range" style="width:100%;margin-top:8px">
            </div>
        `;
    document.body.appendChild(cc);
  }
  cc.style.display = cc.style.display === "block" ? "none" : "block";
}

// اختصارات
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeLp(); document.getElementById("spotlight") && (document.getElementById("spotlight").style.display = "none"); }
  if ((e.ctrlKey || e.metaKey) && e.code === "Space") { e.preventDefault(); openSpotlight(); }
});

document.getElementById("desktop")?.addEventListener("click", (e) => {
  if (e.target.id === "desktop") updateActiveApp("الملفات");
});

// تهيئة
(async () => {
  currentPath = await ipcRenderer.invoke('get-home-path');
  console.log("🍎 جاهز!");
})();
