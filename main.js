const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// config.json vive en la carpeta del proyecto, junto a control.py.
// Compilada, la app está en <proyecto>/MacroPadConfig-win32-x64/MacroPadConfig.exe
const CARPETA_PROYECTO = app.isPackaged
    ? path.resolve(path.dirname(process.execPath), '..')
    : __dirname;
const RUTA_JSON = path.join(CARPETA_PROYECTO, 'config.json');

const RUTA_AJUSTES = path.join(path.dirname(RUTA_JSON), 'ajustes.json');

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 1100,
        height: 800,
        autoHideMenuBar: true,
        show: false, // Iniciar oculto para evitar destellos blancos y asegurar foco
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    mainWindow.loadFile('index.html');

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
        mainWindow.focus();
        // Truco definitivo en Windows para forzar la ventana al primer plano
        mainWindow.setAlwaysOnTop(true);
        mainWindow.setAlwaysOnTop(false);
    });
}

app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

// === COMUNICACIÓN CON EL FRONTEND ===
ipcMain.handle('leer-config', async () => {
    try {
        if (fs.existsSync(RUTA_JSON)) {
            return JSON.parse(fs.readFileSync(RUTA_JSON, 'utf-8'));
        }
        return {};
    } catch (error) {
        return {};
    }
});

ipcMain.on('guardar-config', (event, nuevaConfiguracion) => {
    try {
        fs.writeFileSync(RUTA_JSON, JSON.stringify(nuevaConfiguracion, null, 4), 'utf-8');
    } catch (error) {}
});

ipcMain.handle('leer-ajustes', async () => {
    try {
        return JSON.parse(fs.readFileSync(RUTA_AJUSTES, 'utf-8'));
    } catch (error) {
        return {};
    }
});

ipcMain.on('guardar-ajustes', (event, ajustes) => {
    try {
        fs.writeFileSync(RUTA_AJUSTES, JSON.stringify(ajustes, null, 4), 'utf-8');
    } catch (error) {
        console.error("No se pudo guardar ajustes.json:", error);
    }
});

ipcMain.handle('listar-puertos', () => new Promise((resolve) => {
    const { execFile } = require('child_process');
    const comando = "Get-CimInstance Win32_PnPEntity | Where-Object { $_.Name -match '\\(COM\\d+\\)' } | ForEach-Object { $_.Name }";
    execFile('powershell', ['-NoProfile', '-Command', comando], { windowsHide: true }, (error, salida) => {
        if (error) return resolve([]);
        resolve(salida.split(/\r?\n/).filter(Boolean).map(nombre => ({
            puerto: nombre.match(/\((COM\d+)\)/)[1],
            nombre: nombre.trim()
        })));
    });
}));

// NUEVO: Abrir el explorador de archivos nativo de Windows
ipcMain.handle('abrir-explorador', async () => {
    const result = await dialog.showOpenDialog({
        title: 'Selecciona un ejecutable',
        properties: ['openFile'],
        filters: [
            { name: 'Aplicaciones', extensions: ['exe', 'bat', 'cmd'] },
            { name: 'Todos los archivos', extensions: ['*'] }
        ]
    });

    if (result.canceled) return null;
    return result.filePaths[0]; 
});


// Los accesos .url (Steam, Epic) guardan su icono en la línea IconFile=.
// Windows solo devuelve el icono genérico para ellos, así que lo leemos a mano.
function iconoDeAccesoUrl(ruta) {
    if (!ruta.toLowerCase().endsWith('.url')) return null;
    const linea = fs.readFileSync(ruta, 'utf-8').match(/^IconFile=(.+)$/mi);
    const archivo = linea && linea[1].trim();
    if (!archivo || !fs.existsSync(archivo)) return null;
    // El lanzador de GTA V no trae logo; el ejecutable del juego, al lado, sí.
    if (path.basename(archivo).toLowerCase() === 'playgtav.exe') {
        const juego = path.join(path.dirname(archivo), 'GTA5_Enhanced.exe');
        if (fs.existsSync(juego)) return juego;
    }
    return archivo;
}

// Windows devuelve un icono genérico para los .lnk, así que seguimos el acceso
// hasta su destino. Si la app trae un .ico propio en resources, usamos ese.
function resolverAccesoLnk(ruta) {
    if (!ruta.toLowerCase().endsWith('.lnk')) return ruta;
    try {
        const destino = shell.readShortcutLink(ruta).target;
        return destino && fs.existsSync(destino) ? destino : ruta;
    } catch (error) {
        return ruta;
    }
}

function icoDeRecursos(ruta) {
    if (!ruta.toLowerCase().endsWith('.exe')) return null;
    const ico = path.join(path.dirname(ruta), 'resources', path.basename(ruta, path.extname(ruta)) + '.ico');
    return fs.existsSync(ico) ? ico : null;
}

ipcMain.handle('obtener-icono', async (event, rutaAbsoluta) => {
    try {
        // En Windows, 'large' obtiene una versión de mayor calidad (48x48 o más si está disponible)
        const destino = resolverAccesoLnk(rutaAbsoluta);
        const archivoIcono = iconoDeAccesoUrl(destino) || icoDeRecursos(destino);
        if (archivoIcono && archivoIcono.toLowerCase().endsWith('.ico')) {
            return 'data:image/x-icon;base64,' + fs.readFileSync(archivoIcono).toString('base64');
        }
        const icon = await app.getFileIcon(archivoIcono || destino, { size: 'large' });
        return icon.toDataURL(); 
    } catch (error) {
        console.error("No se pudo extraer el icono:", error);
        return null;
    }
});

// NUEVO: Ejecutar acción de botón desde la interfaz
ipcMain.on('ejecutar-accion', (event, { tipo, valor }) => {
    try {
        if (tipo === 'web' || tipo === 'web_edge') {
            let url = valor.trim();
            if (!url.startsWith('http://') && !url.startsWith('https://')) {
                url = 'https://' + url;
            }
            if (tipo === 'web_edge') {
                const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
                if (fs.existsSync(EDGE)) {
                    const { exec } = require('child_process');
                    exec(`"${EDGE}" --profile-directory=Default "${url}"`);
                } else {
                    shell.openExternal(url);
                }
            } else {
                shell.openExternal(url);
            }
        } else if (tipo === 'app') {
            let rutaLimpia = valor.replace(/"/g, '').trim();
            shell.openPath(rutaLimpia).then(errorMessage => {
                if (errorMessage) {
                    console.error("Error al abrir con openPath, intentando exec:", errorMessage);
                    const { exec } = require('child_process');
                    exec(`explorer.exe "${rutaLimpia}"`);
                }
            });
        } else if (tipo === 'script') {
            const { exec } = require('child_process');
            if (valor === 'toggle_whatsapp') {
                shell.openExternal('whatsapp:');
            } else if (valor === 'toggle_steam') {
                shell.openExternal('steam://open/main');
            } else if (valor === 'mutear_discord') {
                exec(`powershell -Command "(New-Object -ComObject Wscript.Shell).SendKeys('{F7}')"`);
            } else if (valor === 'ensordecer_discord') {
                exec(`powershell -Command "(New-Object -ComObject Wscript.Shell).SendKeys('{F8}')"`);
            } else if (valor === 'abrir_discord') {
                const localAppData = process.env.LOCALAPPDATA;
                if (localAppData) {
                    const rutaDiscord = path.join(localAppData, 'Discord', 'Update.exe');
                    if (fs.existsSync(rutaDiscord)) {
                        exec(`"${rutaDiscord}" --processStart Discord.exe`);
                    } else {
                        shell.openExternal('discord://');
                    }
                } else {
                    shell.openExternal('discord://');
                }
            } else if (valor === 'toggle_editMacroPad') {
                const wins = BrowserWindow.getAllWindows();
                if (wins.length > 0) {
                    if (wins[0].isMinimized()) wins[0].restore();
                    wins[0].focus();
                }
            }
        }
    } catch (e) {
        console.error("Error ejecutando acción:", e);
    }
});