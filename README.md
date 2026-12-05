# MacroPad Deck: Teclado de Macros con Arduino y Electron

Este es un proyecto personal para construir y configurar un Macro Pad de escritorio utilizando un teclado matricial de 4x4, una placa Arduino y una interfaz gráfica para Windows construida en Electron.

El proyecto consta de tres partes principales:
1. **Arduino (Firmware):** Lee las pulsaciones físicas de la matriz y las envía por USB Serial a la computadora.
2. **Python Daemon (`control.py`):** Escucha el puerto COM de fondo, procesa las pulsaciones e inyecta las macros de teclado, abre aplicaciones o webs.
3. **Electron GUI (`MacroPadConfig`):** Una interfaz gráfica en Windows para asignar y ordenar visualmente las acciones de cada botón sin editar código.

---

## Características

* **Mapeo de la Matriz:** Configura de forma sencilla las 16 teclas físicas de la matriz de 4x4.
* **Arrastrar y Soltar (Drag & Drop):** Permite configurar accesos directos arrastrando archivos `.exe` locales o URLs directamente desde la barra de direcciones de tu navegador.
* **Reordenar Botones (Swapping):** Puedes reordenar la distribución del pad arrastrando los botones en la interfaz para intercambiar sus posiciones. El sistema actualiza los nombres y sus prefijos de tecla automáticamente en el archivo `config.json`.
* **Identificación Visual:** Muestra el logotipo de la aplicación (extrayendo el icono nativo de los `.exe` en alta resolución) o de la web (usando la API de Clearbit y el favicon de Google como respaldo), junto con un pequeño texto identificativo debajo de cada icono.
* **Lógicas de Alternancia (Toggle):**
  * **Steam / WhatsApp:** Si la aplicación está cerrada o minimizada la abre/restaura en primer plano. Si está abierta y al frente, la envía a la bandeja del sistema/cierra de forma nativa (resolviendo la pantalla gris y el tamaño pequeño típico de las apps de la Store).
  * **Configurador:** Permite abrir y cerrar la interfaz de Electron directamente con una tecla física de la matriz.
  * **Discord:** Permite mutear el micrófono o ensordecer el audio globalmente usando PowerShell.

---

## Cómo Funciona

El flujo de comunicación es el siguiente:

```mermaid
graph TD
    A[Teclado Matricial 4x4] -- Tecla Pulsada --> B[Arduino]
    B -- Puerto Serial USB --> C[Python Daemon - control.py]
    D[Configurador GUI - Electron] -- Edita Configuración --> E[config.json]
    E -- Recarga en Caliente --> C
    C -- APIs Nativas / Win32 --> F[Windows OS]
```

1. **Hardware:** Al presionar un botón en el teclado 4x4, el Arduino envía el carácter correspondiente (ej. `"A"`, `"5"`, `"#"`).
2. **Python Daemon:** Recibe el carácter por puerto serial, lee la acción asociada desde `config.json` y la ejecuta en un hilo de fondo (`threading`) para no congelar la lectura del puerto.
3. **Configurador (GUI):** Guarda los cambios en `config.json`. El daemon de Python vigila este archivo y recarga la configuración automáticamente al detectar un cambio.

---

## Mostrar/ocultar una app

Haz clic en un botón, indica la ruta (`.exe`, acceso directo o protocolo como `whatsapp:`) y marca **Mostrar/ocultar app**. Escribe un texto que aparezca en el título de su ventana y elige si al ocultar se minimiza o se cierra (útil para apps que quedan en la bandeja).

```json
"B": { "nombre": "Tecla B: WhatsApp", "tipo": "toggle", "valor": "whatsapp:", "ventana": "WhatsApp", "ocultar": "cerrar" }
```

## Configurar Discord (mute y ensordecer)

El pad envía **F19** (mute) y **F20** (ensordecer). Discord debe saber qué hace cada una:

1. Deja `control.py` ejecutándose y las teclas del pad asignadas a *Mute Discord* y *Ensordecer*.
2. En Discord: Ajustes de usuario > Atajos de teclado > Añadir atajo.
3. Elige la acción **Alternar silencio**, pulsa *Grabar atajo* y presiona la tecla de mute en el pad.
4. Repite con **Alternar ensordecimiento**.

Para usar otras teclas, cambia `TECLA_MUTE` y `TECLA_ENSORDECER` en `control.py`.

## Atajos de teclado

En el panel derecho del configurador, pulsa **+ Atajo**, ponle nombre, elige una tecla F13-F24 (con Ctrl, Shift o Alt si quieres) u otra combinación y, opcionalmente, una imagen. Luego arrástralo sobre un botón del pad.

## Distribución del Teclado (Matriz 4x4)

La correspondencia de las teclas físicas de la matriz mapeadas en el código es:

| Columna 1 | Columna 2 | Columna 3 | Columna 4 |
| :---: | :---: | :---: | :---: |
| **`1`** | **`2`** | **`3`** | **`4`** |
| **`5`** | **`6`** | **`7`** | **`8`** |
| **`9`** | **`0`** | **`*`** | **`#`** |
| **`A`** | **`B`** | **`C`** | **`D`** |

> [!NOTE]
> **Acciones y Scripts especiales:**
> Algunos botones se han mapeado a funciones internas de Python en lugar de aplicaciones externas:
> * **Steam:** Abre/oculta Steam.
> * **WhatsApp:** Abre/oculta WhatsApp.
> * **Configurador (Tecla D):** Abre o cierra la interfaz gráfica de Electron.
> * **Mute Discord:** Activa/desactiva el micrófono en Discord.
> * **Ensordecer Discord:** Activa/desactiva el audio de Discord.

---

## Detalles Técnicos y Estabilidad

Se implementaron algunas soluciones para que el uso diario sea cómodo y estable:
* **Bypass de Privilegios para Drag & Drop (Explorer.exe):** Dado que `control.py` requiere privilegios de Administrador para registrar hotkeys globales, cualquier programa hijo heredaría esta elevación. Windows UAC (UIPI) impide arrastrar archivos desde Explorer normal a un programa Admin. Para solucionarlo, el daemon abre la GUI a través de `explorer.exe`, lo que deseleva el proceso de Electron a usuario estándar y permite arrastrar ejecutables y URLs sin problemas.
* **Reconexión COM automática:** Si el puerto serial se congela o se desconecta el USB, el script de Python intenta deshabilitar y volver a habilitar el puerto COM mediante `pnputil` de Windows de manera transparente.
* **Foco y Pantalla Gris de WhatsApp:** La restauración de WhatsApp (UWP) se realiza mediante su protocolo nativo (`whatsapp:`) y el cierre mediante `WM_CLOSE`, lo que evita que la app inicie en segundo plano o muestre pantallas grises congeladas.

---

## Conexiones del Teclado Matricial

Para conectar el teclado matricial de 4x4 a la placa Arduino, utiliza la siguiente correspondencia de pines digitales:

* **Filas (Rows 0 a 3):** Pines digitales **8, 9, 10 y 11** del Arduino.
* **Columnas (Columns 0 a 3):** Pines digitales **5, 4, 3 y 2** del Arduino.

![Diagrama de Conexiones del Circuito]<img width="1546" height="798" alt="image" src="https://github.com/user-attachments/assets/211dbb75-4785-42bb-8094-c47925bee497" />

)

---

## Visualización de la Interfaz Gráfica (UI)

La aplicación de Electron te permite reordenar, mapear y gestionar de forma visual y en caliente todos tus accesos directos:


![Vista previa de la Interfaz Gráfica]<img width="1090" height="797" alt="image" src="https://github.com/user-attachments/assets/cdc06ec5-c051-4f43-80c9-6028d49a9609" />


---

## Instalación y Uso

### 1. Cargar el Firmware
Elige una opción:

* **Arduino IDE:** instala la librería `Keypad` y sube `arduino/arduino.ino`.
* **PlatformIO:** usa *Open Project* sobre la carpeta `firmware` y pulsa *Upload*. La librería se instala sola. Está configurado para Arduino Uno; si usas otra placa, cambia `board` en `platformio.ini`.

### 2. Configurar el Daemon de Python
Instala las dependencias necesarias en una terminal con permisos de Administrador:
```bash
pip install pyserial keyboard watchdog
```
El puerto se detecta solo (o se elige en el configurador, en *Puerto del Arduino*). Ejecuta el script:
```bash
python control.py
```

### 3. Ejecutar y Compilar la GUI (.exe)
1. Instala las dependencias de Node:
   ```bash
   npm install
   ```
2. Inicia en desarrollo:
   ```bash
   npm start
   ```
3. Compila el ejecutable portable para Windows:
   ```bash
   npm run package
   ```
   Esto generará la carpeta `MacroPadConfig-win32-x64` que contiene **`MacroPadConfig.exe`**.

> [!TIP]
> **Uso Recomendado con el Pad Físico:**
> Al compilar tu `MacroPadConfig.exe`, puedes mapear su ruta a una de tus teclas físicas (ej. la Tecla **D**). Gracias a las redirecciones de `control.py`, presionar este botón abrirá la interfaz en primer plano enfocada y lista para arrastrar elementos, y presionarlo de nuevo la cerrará limpiamente.

---

## Automatización y Ejecución Silenciosa

Para dejar el programa corriendo en segundo plano sin que se muestre una ventana de comandos en tu pantalla y configurarlo al arrancar Windows:

### 1. Archivos de Arranque Oculto
Crea estos dos archivos en la carpeta de tu proyecto para ejecutar el script sin mostrar la consola:

*   **`arranque.bat`:**
    ```batch
    @echo off
    cd /d "tu/ruta/al/proyecto"
    python control.py
    ```
*   **`lanzador_silencioso.vbs`:**
    ```vbs
    Set WshShell = CreateObject("WScript.Shell")
    WshShell.Run chr(34) & "tu/ruta/al/proyecto/arranque.bat" & Chr(34), 0
    Set WshShell = Nothing
    ```

### 2. Iniciar con Windows (`taskschd.msc`)
Para arrancar el programa de forma automática y con los permisos necesarios para realizar los reinicios de puerto COM:
1.  Abre el Programador de Tareas (`taskschd.msc`).
2.  Crea una tarea programada para ejecutarse **"Al iniciar sesión"** de tu usuario.
3.  Establece la acción para iniciar el programa apuntando a tu archivo `lanzador_silencioso.vbs`.
4.  En los ajustes de la tarea:
    *   Marca la opción **"Ejecutar con los privilegios más altos"** (Administrador).
    *   Activa la casilla **"Oculta"**.
    *   En la pestaña de *Condiciones*, desmarca *"Iniciar la tarea solo si el equipo está conectado a la corriente"* (para laptops).

### 3. Botón de Pánico: Reinicio directo a la BIOS
Si quieres asignar un botón de tu control para reiniciar directamente en la BIOS/UEFI de tu placa, puedes configurar una macro que llame al siguiente archivo ejecutable:

*   **`reinicio_bios.bat`:**
    ```batch
    @echo off
    shutdown /r /fw /t 0
    ```

---

## Estructura del Archivo `config.json`

La configuración de las teclas se almacena en el archivo `config.json` con la siguiente estructura:

```json
{
    "1": {
        "nombre": "Tecla 1: Mute Discord",
        "tipo": "script",
        "valor": "mutear_discord"
    },
    "3": {
        "nombre": "Tecla 3: Code.exe",
        "tipo": "app",
        "valor": "C:\\Users\\Usuario\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe"
    },
    "7": {
        "nombre": "Tecla 7: YouTube",
        "tipo": "web",
        "valor": "https://www.youtube.com"
    }
}
```
