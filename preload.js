const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    leerAjustes: () => ipcRenderer.invoke('leer-ajustes'),
    guardarAjustes: (datos) => ipcRenderer.send('guardar-ajustes', datos),
    listarPuertos: () => ipcRenderer.invoke('listar-puertos'),
    leerConfig: () => ipcRenderer.invoke('leer-config'),
    guardarConfig: (datos) => ipcRenderer.send('guardar-config', datos),
    
    // Las dos nuevas herramientas
    abrirExplorador: () => ipcRenderer.invoke('abrir-explorador'),
    obtenerIcono: (ruta) => ipcRenderer.invoke('obtener-icono', ruta),
    
    // Nueva herramienta para ejecutar la acción del botón desde el frontend
    ejecutarAccion: (tipo, valor) => ipcRenderer.send('ejecutar-accion', { tipo, valor })
});