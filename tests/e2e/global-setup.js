const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');

const host = '127.0.0.1';
const port = 8001;
const projectRoot = path.resolve(__dirname, '../..');
const serverScript = path.join(__dirname, 'static-server.js');
const startupTimeoutMs = 10000;
const shutdownTimeoutMs = 5000;

function checkPortInUse() {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`Timed out checking whether port ${port} is available.`));
    }, 1000);

    socket.once('connect', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });
    socket.once('error', (error) => {
      clearTimeout(timer);
      if (error.code === 'ECONNREFUSED') {
        resolve(false);
      } else {
        reject(error);
      }
    });
  });
}

function checkHealth(url) {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve(response.statusCode === 204);
    });
    request.setTimeout(1000, () => request.destroy());
    request.once('error', () => resolve(false));
  });
}

function waitForClose(lifecycle, timeoutMs) {
  if (lifecycle.closeEvent) {
    return Promise.resolve(true);
  }

  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  return Promise.race([lifecycle.closed.then(() => true), timeout]).then((closed) => {
    clearTimeout(timer);
    return closed;
  });
}

async function stopOwnedProcess(lifecycle) {
  const { child } = lifecycle;
  if (lifecycle.closeEvent) {
    return;
  }

  if (child.pid && child.exitCode === null && child.signalCode === null) {
    child.kill('SIGTERM');
  }
  if (await waitForClose(lifecycle, shutdownTimeoutMs)) {
    return;
  }

  if (child.pid && child.exitCode === null && child.signalCode === null) {
    child.kill('SIGKILL');
  }
  if (!(await waitForClose(lifecycle, shutdownTimeoutMs))) {
    throw new Error(`Test server process ${child.pid || '(no PID)'} did not close after termination.`);
  }
}

function trackProcess(child) {
  const lifecycle = {
    child,
    error: null,
    exitEvent: null,
    closeEvent: null,
    closed: null
  };
  lifecycle.closed = new Promise((resolve) => {
    child.on('error', (error) => {
      lifecycle.error = error;
    });
    child.on('exit', (code, signal) => {
      lifecycle.exitEvent = { code, signal };
    });
    child.on('close', (code, signal) => {
      lifecycle.closeEvent = { code, signal };
      resolve(lifecycle.closeEvent);
    });
  });
  return lifecycle;
}

module.exports = async () => {
  if (await checkPortInUse()) {
    throw new Error(`Port ${port} is already in use; refusing to reuse an existing server.`);
  }

  const healthToken = randomUUID();
  const healthUrl = `http://${host}:${port}/__playwright_health/${healthToken}`;
  const child = spawn(process.execPath, [serverScript, healthToken], {
    cwd: projectRoot,
    stdio: 'ignore',
    windowsHide: true
  });
  const lifecycle = trackProcess(child);

  try {
    const deadline = Date.now() + startupTimeoutMs;
    while (Date.now() < deadline) {
      if (lifecycle.error) {
        throw lifecycle.error;
      }
      if (lifecycle.exitEvent) {
        throw new Error(
          `Test server exited during startup (code ${lifecycle.exitEvent.code}, signal ${lifecycle.exitEvent.signal}).`
        );
      }
      if (await checkHealth(healthUrl)) {
        if (lifecycle.error || lifecycle.exitEvent) {
          throw lifecycle.error || new Error('Test server exited before startup completed.');
        }
        console.log(`Playwright test server started (PID ${child.pid}).`);
        return async () => {
          await stopOwnedProcess(lifecycle);
          console.log(`Playwright test server closed (PID ${child.pid}).`);
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Test server did not become ready at ${healthUrl} within 10 seconds.`);
  } catch (startupError) {
    try {
      await stopOwnedProcess(lifecycle);
    } catch (cleanupError) {
      startupError.cleanupError = cleanupError;
    }
    throw startupError;
  }
};
