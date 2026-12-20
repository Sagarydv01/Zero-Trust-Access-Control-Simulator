const {
  app,
  BrowserWindow,
  dialog,
} = require("electron");

const path = require("path");
const fs = require("fs");
const http = require("http");
const { spawn } = require("child_process");

let server;
let backendProcess;

const PORT = 5174;
const HOST = "127.0.0.1";
const BACKEND_PORT = 5000;
const DIST_DIR = path.join(__dirname, "dist");

const MIME_TYPES = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      const pathname = decodeURIComponent(
        new URL(req.url, `http://${HOST}:${PORT}`).pathname
      );

      const filePath = path.resolve(
        DIST_DIR,
        "." + pathname
      );

      if (
        filePath !== DIST_DIR &&
        !filePath.startsWith(DIST_DIR + path.sep)
      ) {
        res.writeHead(403);
        return res.end("Forbidden");
      }

      let target = filePath;

      if (
        !fs.existsSync(target) ||
        fs.statSync(target).isDirectory()
      ) {
        target = path.join(DIST_DIR, "index.html");
      }

      fs.readFile(target, (error, content) => {
        if (error) {
          res.writeHead(404);
          return res.end("Not found");
        }

        res.writeHead(200, {
          "Content-Type":
            MIME_TYPES[path.extname(target)] ||
            "application/octet-stream",
        });

        res.end(content);
      });
    });

    server.once("error", reject);
    server.listen(PORT, HOST, resolve);
  });
}

function checkBackend() {
  return new Promise((resolve) => {
    const request = http.get(
      `http://127.0.0.1:${BACKEND_PORT}/`,
      (response) => {
        response.resume();
        resolve(response.statusCode === 200);
      }
    );

    request.setTimeout(1000, () => {
      request.destroy();
      resolve(false);
    });

    request.on("error", () => resolve(false));
  });
}

async function waitForBackend() {
  const startTime = Date.now();

  while (Date.now() - startTime < 30000) {
    if (backendProcess && backendProcess.exitCode !== null) {
      throw new Error(
        "The Flask backend exited unexpectedly."
      );
    }

    if (await checkBackend()) {
      return;
    }

    await new Promise((resolve) =>
      setTimeout(resolve, 500)
    );
  }

  throw new Error(
    "Flask backend did not start within 30 seconds."
  );
}

function startBackend() {
  const backendDir = path.join(
    process.resourcesPath,
    "backend"
  );

  const executable = path.join(
    backendDir,
    "ZeroTrustBackend.exe"
  );

  if (!fs.existsSync(executable)) {
    throw new Error(
      `Backend executable not found: ${executable}`
    );
  }

  const dataDir = path.join(
    app.getPath("appData"),
    "ZTACS"
  );

  fs.mkdirSync(dataDir, { recursive: true });

  backendProcess = spawn(executable, [], {
    cwd: backendDir,
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      ZTACS_DATA_DIR: dataDir,
      ENVIRONMENT: "development",
      FRONTEND_URLS: "http://127.0.0.1:5174",
    },
  });

  backendProcess.on("error", (error) => {
    console.error("Backend process error:", error);
  });

  backendProcess.on("exit", (code) => {
    console.log("Backend exited:", code);
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    title: "Zero Trust Access Control Simulator",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (app.isPackaged) {
    win.loadURL(`http://${HOST}:${PORT}`);
  } else {
    win.loadURL("http://localhost:5173");
  }
}

app.whenReady().then(async () => {
  try {
    if (app.isPackaged) {
      startBackend();
      await waitForBackend();
      await startStaticServer();
    }

    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  } catch (error) {
    dialog.showErrorBox(
      "ZTACS Startup Error",
      error.message
    );

    app.quit();
  }
});

app.on("before-quit", () => {
  if (backendProcess && !backendProcess.killed) {
    backendProcess.kill();
  }

  if (server) {
    server.close();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});