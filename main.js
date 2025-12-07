const { app, BrowserWindow, ipcMain, shell, dialog, clipboard, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { exec, spawn } = require('child_process');

let mainWindow;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1920,
        height: 1080,
        frame: false,
        fullscreen: true,
        backgroundColor: '#1a1a2e',
        show: false,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            enableRemoteModule: true
        }
    });

    mainWindow.loadFile('index.html');
    mainWindow.once('ready-to-show', () => mainWindow.show());

    // كود الخروج
    let exitCode = '';
    mainWindow.webContents.on('before-input-event', (_, input) => {
        if (input.type === 'keyDown' && input.key >= '0' && input.key <= '9') {
            exitCode += input.key;
            if (exitCode.length > 10) exitCode = exitCode.slice(-10);
            if (exitCode === '2123012763') app.quit();
        }
    });
}

// ==================== وظائف النظام الحقيقية ====================

// قراءة المجلدات الحقيقية - محسّن
ipcMain.handle('read-directory', async (event, dirPath) => {
    try {
        const fullPath = dirPath || os.homedir();
        const items = fs.readdirSync(fullPath, { withFileTypes: true });
        
        // نرجع البيانات الأساسية فقط بدون stat لكل ملف (أسرع بكثير)
        return items.slice(0, 100).map(item => ({
            name: item.name,
            isDirectory: item.isDirectory(),
            path: path.join(fullPath, item.name)
        }));
    } catch (err) {
        return { error: err.message };
    }
});

// قراءة ملف حقيقي
ipcMain.handle('read-file', async (event, filePath) => {
    try {
        return fs.readFileSync(filePath, 'utf8');
    } catch (err) {
        return { error: err.message };
    }
});

// كتابة ملف حقيقي
ipcMain.handle('write-file', async (event, filePath, content) => {
    try {
        fs.writeFileSync(filePath, content, 'utf8');
        return { success: true };
    } catch (err) {
        return { error: err.message };
    }
});

// إنشاء مجلد حقيقي
ipcMain.handle('create-directory', async (event, dirPath) => {
    try {
        fs.mkdirSync(dirPath, { recursive: true });
        return { success: true };
    } catch (err) {
        return { error: err.message };
    }
});

// حذف ملف أو مجلد
ipcMain.handle('delete-item', async (event, itemPath) => {
    try {
        const stat = fs.statSync(itemPath);
        if (stat.isDirectory()) {
            fs.rmdirSync(itemPath, { recursive: true });
        } else {
            fs.unlinkSync(itemPath);
        }
        return { success: true };
    } catch (err) {
        return { error: err.message };
    }
});

// إعادة تسمية
ipcMain.handle('rename-item', async (event, oldPath, newPath) => {
    try {
        fs.renameSync(oldPath, newPath);
        return { success: true };
    } catch (err) {
        return { error: err.message };
    }
});

// فتح ملف بالبرنامج الافتراضي
ipcMain.handle('open-file', async (event, filePath) => {
    try {
        await shell.openPath(filePath);
        return { success: true };
    } catch (err) {
        return { error: err.message };
    }
});

// فتح رابط في المتصفح الحقيقي
ipcMain.handle('open-url', async (event, url) => {
    try {
        await shell.openExternal(url);
        return { success: true };
    } catch (err) {
        return { error: err.message };
    }
});

// تنفيذ أمر في الطرفية
ipcMain.handle('execute-command', async (event, command) => {
    return new Promise((resolve) => {
        exec(command, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
            resolve({
                stdout: stdout || '',
                stderr: stderr || '',
                error: error ? error.message : null
            });
        });
    });
});

// معلومات النظام الحقيقية
ipcMain.handle('get-system-info', async () => {
    return {
        platform: os.platform(),
        hostname: os.hostname(),
        username: os.userInfo().username,
        homedir: os.homedir(),
        tmpdir: os.tmpdir(),
        cpus: os.cpus(),
        totalmem: os.totalmem(),
        freemem: os.freemem(),
        uptime: os.uptime(),
        arch: os.arch(),
        release: os.release()
    };
});

// الحافظة
ipcMain.handle('clipboard-read', async () => clipboard.readText());
ipcMain.handle('clipboard-write', async (event, text) => clipboard.writeText(text));

// نافذة اختيار ملف
ipcMain.handle('show-open-dialog', async (event, options) => {
    return dialog.showOpenDialog(mainWindow, options);
});

// نافذة حفظ ملف
ipcMain.handle('show-save-dialog', async (event, options) => {
    return dialog.showSaveDialog(mainWindow, options);
});

// الحصول على المسار الرئيسي
ipcMain.handle('get-home-path', async () => os.homedir());

// فتح مجلد في مستكشف الملفات
ipcMain.handle('show-in-folder', async (event, filePath) => {
    shell.showItemInFolder(filePath);
    return { success: true };
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
