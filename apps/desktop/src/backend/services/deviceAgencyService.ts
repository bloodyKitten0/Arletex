import { execFile, spawn } from 'node:child_process';
import util from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { rootLogger, ActionPermissionController, getArleChromeProfile } from '@arletex/core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const execFilePromise = util.promisify(execFile);
const logger = rootLogger.child('DeviceAgencyService');

function findReflexEngine(): string {
  if (process.env['REFLEX_ENGINE_PATH'] && fs.existsSync(process.env['REFLEX_ENGINE_PATH'])) {
    return process.env['REFLEX_ENGINE_PATH'];
  }
  const local = path.resolve(__dirname, 'native/reflex_engine');
  if (fs.existsSync(local)) return local;
  const devPath = path.resolve(__dirname, '../../src/backend/native/reflex_engine');
  if (fs.existsSync(devPath)) return devPath;
  const buildPath = path.resolve(__dirname, '../../../native/build/reflex_engine');
  if (fs.existsSync(buildPath)) return buildPath;
  return local;
}

export interface ScreenCaptureResult {
  imagePath: string;
  imageBase64: string;
  width: number;
  height: number;
}

export interface DeviceActionInput {
  action:
    'mouse_move' | 'mouse_click' | 'key_press' | 'type_text' | 'open_browser' | 'launch_steam';
  x?: number;
  y?: number;
  button?: number; // 1 = left, 2 = middle, 3 = right
  text?: number | string;
  key?: string;
  url?: string;
  steamAppId?: string;
}

export class DeviceAgencyService {
  private display = process.env.DISPLAY || ':0';
  private chromeProfile = getArleChromeProfile();
  private lastOpenedUrl: string | null = null;
  private lastOpenedTime = 0;
  private activeBrowserTabId: string | null = null;
  private activeWindowId: string | null = null;
  private openTabs: Array<{ tabId: string; url: string; windowId?: string }> = [];
  private permissionController: ActionPermissionController;

  public getActiveBrowserTabId(): string | null {
    return this.activeBrowserTabId;
  }

  public getActiveWindowId(): string | null {
    return this.activeWindowId;
  }

  public listOpenTabs(): Array<{ tabId: string; url: string; windowId?: string }> {
    return this.openTabs.map((t) => ({ ...t }));
  }

  constructor(
    permissionControllerOrDisplay?: ActionPermissionController | string,
    maybeDisplay?: string,
  ) {
    if (typeof permissionControllerOrDisplay === 'string') {
      this.permissionController = new ActionPermissionController();
      this.display =
        permissionControllerOrDisplay === ':0' && process.env.DISPLAY
          ? process.env.DISPLAY
          : permissionControllerOrDisplay || process.env.DISPLAY || ':0';
    } else {
      this.permissionController = permissionControllerOrDisplay ?? new ActionPermissionController();
      this.display =
        maybeDisplay === ':0' && process.env.DISPLAY
          ? process.env.DISPLAY
          : maybeDisplay || process.env.DISPLAY || ':0';
    }
  }

  public setPermissionController(controller: ActionPermissionController): void {
    this.permissionController = controller;
  }

  /**
   * Captures the current active screen/monitor using spectacle (Wayland) or ffmpeg (X11).
   * Validated through mandatory ActionPermissionController.
   */
  public async captureScreen(): Promise<ScreenCaptureResult> {
    const auth = this.permissionController.authorize({
      id: crypto.randomUUID(),
      taskId: crypto.randomUUID(),
      stepIndex: 0,
      type: 'desktop_take_screenshot',
      rationale: 'Capture screen monitor frame for vision appraisal',
      expectedOutcome: 'Valid screen image captured',
      requiresExplicitApproval: false,
      riskLevel: 'low',
      payload: {},
      createdAt: new Date().toISOString(),
    });

    if (!auth.allowed) {
      logger.warn(`Screen capture rejected by permission controller: ${auth.denialReason}`);
      throw new Error(`Screen capture disallowed: ${auth.denialReason || 'Unauthorized'}`);
    }

    const timestamp = Date.now();
    const tempDir = '/tmp/arletex_vision';
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    const outputPath = path.join(tempDir, `screen_${timestamp}.png`);

    try {
      let captured = false;

      // 1. In KDE Wayland environments (Bazzite / Plasma), spectacle provides instant non-blocking capture of the true desktop
      try {
        await execFilePromise('spectacle', ['-b', '-n', '-f', '-o', outputPath]);
        if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
          captured = true;
        }
      } catch {
        // Fall back to ffmpeg if spectacle is absent
      }

      // 2. Fallback to ffmpeg x11grab
      if (!captured) {
        await execFilePromise(
          'ffmpeg',
          ['-y', '-f', 'x11grab', '-i', `${this.display}.0`, '-vframes', '1', outputPath],
          {
            env: { ...process.env, DISPLAY: this.display },
          },
        );
      }

      // Convert and downscale to efficient 960x540 JPEG for rapid, token-efficient vision appraisal
      const jpgPath = path.join(tempDir, `screen_${timestamp}_small.jpg`);
      try {
        await execFilePromise('ffmpeg', [
          '-y',
          '-i',
          outputPath,
          '-vf',
          'scale=960:-1',
          '-q:v',
          '3',
          jpgPath,
        ]);
      } catch {}

      const finalPath = fs.existsSync(jpgPath) ? jpgPath : outputPath;
      const buffer = fs.readFileSync(finalPath);
      const mime = finalPath.endsWith('.jpg') ? 'image/jpeg' : 'image/png';
      const imageBase64 = `data:${mime};base64,${buffer.toString('base64')}`;

      // Clean up raw heavy png if downscaled jpg exists
      if (fs.existsSync(jpgPath) && fs.existsSync(outputPath)) {
        try {
          fs.unlinkSync(outputPath);
        } catch {}
      }

      // Get dimensions via ffprobe
      let width = 1920;
      let height = 1080;
      try {
        const { stdout } = await execFilePromise('ffprobe', [
          '-v',
          'error',
          '-select_streams',
          'v:0',
          '-show_entries',
          'stream=width,height',
          '-of',
          'csv=s=x:p=0',
          finalPath,
        ]);
        const parts = stdout.trim().split('x');
        if (parts.length === 2) {
          width = parseInt(parts[0]!, 10);
          height = parseInt(parts[1]!, 10);
        }
      } catch {}

      return {
        imagePath: finalPath,
        imageBase64,
        width,
        height,
      };
    } catch (err: any) {
      logger.error('Failed to capture screen', err);
      throw new Error(`Screen capture failed: ${err.message}`);
    }
  }

  /**
   * Executes keyboard and mouse automation via reflex_engine or xdotool.
   * Every action must pass through ActionPermissionController.
   */
  public async executeDeviceAction(
    input: DeviceActionInput,
  ): Promise<{ success: boolean; message: string; pid?: number; exitCode?: number }> {
    const auth = this.permissionController.authorize({
      id: crypto.randomUUID(),
      taskId: crypto.randomUUID(),
      stepIndex: 0,
      type: `desktop_${input.action}` as any,
      rationale: `Execute ${input.action} action`,
      expectedOutcome: `Successfully performed ${input.action}`,
      requiresExplicitApproval: false,
      riskLevel: 'medium',
      payload: { ...input },
      createdAt: new Date().toISOString(),
    });

    if (!auth.allowed) {
      logger.warn(
        `Device action '${input.action}' rejected by permission controller: ${auth.denialReason}`,
      );
      return {
        success: false,
        message: `Permission Denied: ${auth.denialReason || 'Unauthorized action'}`,
      };
    }

    try {
      const reflexBin = findReflexEngine();
      const hasReflex = fs.existsSync(reflexBin);
      const ydotoolSocket = (() => {
        if (!process.env['WAYLAND_DISPLAY']) return null;
        const uid = typeof process.getuid === 'function' ? process.getuid() : 1000;
        const candidates = [
          process.env['YDOTOOL_SOCKET'],
          `/run/user/${uid}/.ydotool_socket`,
          '/tmp/.ydotool_socket',
        ].filter((p): p is string => Boolean(p));
        return candidates.find((p) => fs.existsSync(p)) ?? null;
      })();
      const hasYdotool = Boolean(ydotoolSocket && fs.existsSync('/usr/bin/ydotool'));
      const ydotoolEnv = ydotoolSocket
        ? { ...process.env, YDOTOOL_SOCKET: ydotoolSocket }
        : process.env;

      switch (input.action) {
        case 'mouse_move': {
          if (input.x === undefined || input.y === undefined) {
            throw new Error('x and y coordinates required for mouse_move');
          }
          if (hasYdotool) {
            try {
              await execFilePromise(
                '/usr/bin/ydotool',
                ['mousemove', '--absolute', '-x', String(input.x), '-y', String(input.y)],
                { env: ydotoolEnv },
              );
              return {
                success: true,
                exitCode: 0,
                message: `Moved mouse to (${input.x}, ${input.y}) [Wayland ydotool]`,
              };
            } catch {}
          }
          if (hasReflex) {
            await execFilePromise(reflexBin, ['mouse_move', String(input.x), String(input.y)], {
              env: { ...process.env, DISPLAY: this.display },
            });
            return {
              success: true,
              exitCode: 0,
              message: `Moved mouse to (${input.x}, ${input.y}) [C++ Reflex]`,
            };
          }
          await execFilePromise('xdotool', ['mousemove', String(input.x), String(input.y)], {
            env: { ...process.env, DISPLAY: this.display },
          });
          return { success: true, exitCode: 0, message: `Moved mouse to (${input.x}, ${input.y})` };
        }

        case 'mouse_click': {
          const btn = input.button || 1;
          const x = input.x ?? -1;
          const y = input.y ?? -1;
          if (hasYdotool) {
            try {
              if (x >= 0 && y >= 0) {
                await execFilePromise(
                  '/usr/bin/ydotool',
                  ['mousemove', '--absolute', '-x', String(x), '-y', String(y)],
                  { env: ydotoolEnv },
                );
              }
              const yBtn = btn === 3 ? '0xC1' : btn === 2 ? '0xC2' : '0xC0';
              await execFilePromise('/usr/bin/ydotool', ['click', yBtn], { env: ydotoolEnv });
              return {
                success: true,
                exitCode: 0,
                message: `Clicked mouse button ${btn} [Wayland ydotool]`,
              };
            } catch {}
          }
          if (hasReflex) {
            await execFilePromise(reflexBin, ['mouse_click', String(x), String(y), String(btn)], {
              env: { ...process.env, DISPLAY: this.display },
            });
            return {
              success: true,
              exitCode: 0,
              message: `Clicked mouse button ${btn} [C++ Reflex]`,
            };
          }
          if (x >= 0 && y >= 0) {
            await execFilePromise(
              'xdotool',
              ['mousemove', String(x), String(y), 'click', String(btn)],
              {
                env: { ...process.env, DISPLAY: this.display },
              },
            );
          } else {
            await execFilePromise('xdotool', ['click', String(btn)], {
              env: { ...process.env, DISPLAY: this.display },
            });
          }
          return { success: true, exitCode: 0, message: `Clicked mouse button ${btn}` };
        }

        case 'type_text': {
          if (!input.text) throw new Error('text required for type_text');
          const textVal = String(input.text);
          if (hasYdotool) {
            try {
              await execFilePromise('/usr/bin/ydotool', ['type', '--key-delay', '12', textVal], {
                env: ydotoolEnv,
              });
              return {
                success: true,
                exitCode: 0,
                message: `Typed text: "${textVal}" [Wayland ydotool]`,
              };
            } catch {}
          }
          if (hasReflex) {
            await execFilePromise(reflexBin, ['type_text', textVal], {
              env: { ...process.env, DISPLAY: this.display },
            });
            return {
              success: true,
              exitCode: 0,
              message: `Typed text: "${textVal}" [C++ Reflex]`,
            };
          }
          await execFilePromise('xdotool', ['type', '--delay', '20', textVal], {
            env: { ...process.env, DISPLAY: this.display },
          });
          return { success: true, exitCode: 0, message: `Typed text: "${textVal}"` };
        }

        case 'key_press': {
          if (!input.key) throw new Error('key required for key_press');
          if (hasYdotool) {
            const keyCodeMap: Record<string, string> = {
              return: '28',
              enter: '28',
              escape: '1',
              esc: '1',
              tab: '15',
              space: '57',
              backspace: '14',
              up: '103',
              down: '108',
              left: '105',
              right: '106',
            };
            const code = keyCodeMap[String(input.key).toLowerCase()];
            if (code) {
              try {
                await execFilePromise(
                  '/usr/bin/ydotool',
                  ['key', `${code}:1`, `${code}:0`],
                  { env: ydotoolEnv },
                );
                return {
                  success: true,
                  exitCode: 0,
                  message: `Pressed key: ${input.key} [Wayland ydotool]`,
                };
              } catch {}
            }
          }
          if (hasReflex) {
            await execFilePromise(reflexBin, ['key_press', input.key], {
              env: { ...process.env, DISPLAY: this.display },
            });
            return {
              success: true,
              exitCode: 0,
              message: `Pressed key: ${input.key} [C++ Reflex]`,
            };
          }
          await execFilePromise('xdotool', ['key', '--clearmodifiers', input.key], {
            env: { ...process.env, DISPLAY: this.display },
          });
          return { success: true, exitCode: 0, message: `Pressed key: ${input.key}` };
        }

        case 'open_browser': {
          return this.openChromeBrowser(input.url);
        }

        case 'launch_steam': {
          return this.launchSteam(input.steamAppId);
        }

        default:
          throw new Error(`Unsupported device action: ${(input as any).action}`);
      }
    } catch (err: any) {
      logger.error('Device action execution error', err);
      return { success: false, message: err.message };
    }
  }

  /**
   * Opens Google Chrome under Arle's dedicated profile.
   * Gated through ActionPermissionController.
   */
  public async openChromeBrowser(
    targetUrl = 'https://google.com',
    options?: { newTab?: boolean },
  ): Promise<{
    success: boolean;
    message: string;
    pid?: number;
    exitCode?: number;
    alreadyOpen?: boolean;
    reusedActiveTab?: boolean;
    activeTabId?: string;
    activeWindowId?: string;
  }> {
    const url = targetUrl || 'https://google.com';
    const wantNewTab = Boolean(options?.newTab);
    const auth = this.permissionController.authorize({
      id: crypto.randomUUID(),
      taskId: crypto.randomUUID(),
      stepIndex: 0,
      type: 'web_navigate',
      rationale: `Navigate to URL: ${url}`,
      expectedOutcome: 'Open browser tab to destination URL',
      requiresExplicitApproval: false,
      riskLevel: 'low',
      payload: { url },
      createdAt: new Date().toISOString(),
    });

    if (!auth.allowed) {
      logger.warn(`Browser navigation to ${url} rejected: ${auth.denialReason}`);
      return {
        success: false,
        message: `Permission Denied: ${auth.denialReason || 'Unauthorized navigation'}`,
      };
    }

    try {
      const now = Date.now();

      // Tab de-duplication: avoid re-opening duplicate tabs or spamming browser instances
      const isSpotify = url.includes('spotify.com');
      const existingTab = this.openTabs.find(
        (t) => t.url === url || (isSpotify && t.url.includes('spotify.com')),
      );
      const isDuplicate =
        !wantNewTab &&
        (Boolean(existingTab) ||
          this.lastOpenedUrl === url ||
          (isSpotify &&
            (this.lastOpenedUrl?.includes('spotify.com') && now - this.lastOpenedTime < 300000)) ||
          (url.includes('youtube.com/watch') && this.lastOpenedUrl?.includes('youtube.com/watch')));

      if (isDuplicate) {
        logger.info(
          `Browser target already open or active recently (${url}). Activating existing window without spawning duplicate tab.`,
        );
        // Try focusing the existing window via KWin
        try {
          const kwScript = `
            var target = "${isSpotify ? 'spotify' : 'chrome'}";
            for (var i = 0; i < workspace.stackingOrder.length; i++) {
              var w = workspace.stackingOrder[i];
              if (w.caption && (w.caption.toLowerCase().indexOf(target) !== -1 || (target === 'spotify' && w.caption.indexOf(' • ') !== -1))) {
                workspace.activeWindow = w;
                break;
              }
            }
          `;
          const sPath = `/tmp/kwin_focus_dev_${Date.now()}.js`;
          fs.writeFileSync(sPath, kwScript, 'utf8');
          const sName = `kwin_focus_dev_${Date.now()}`;
          const { stdout: sId } = await execFilePromise('qdbus-qt6', [
            'org.kde.KWin',
            '/Scripting',
            'org.kde.kwin.Scripting.loadScript',
            sPath,
            sName,
          ]);
          if (sId.trim()) {
            await execFilePromise('qdbus-qt6', [
              'org.kde.KWin',
              `/Scripting/Script${sId.trim()}`,
              'org.kde.kwin.Script.run',
            ]);
            await execFilePromise('qdbus-qt6', [
              'org.kde.KWin',
              '/Scripting',
              'org.kde.kwin.Scripting.unloadScript',
              sName,
            ]);
          }
          try {
            fs.unlinkSync(sPath);
          } catch {}
        } catch {}

        const tabId = existingTab?.tabId || this.activeBrowserTabId || 'tab_1';
        this.activeBrowserTabId = tabId;
        return {
          success: true,
          alreadyOpen: true,
          activeTabId: tabId,
          activeWindowId: this.activeWindowId || undefined,
          message: `already_open: ${url}`,
        };
      }

      const reusedActiveTab = Boolean(this.activeBrowserTabId && !wantNewTab);
      const nextTabId = reusedActiveTab
        ? this.activeBrowserTabId!
        : `tab_${this.openTabs.length + 1}`;
      this.activeBrowserTabId = nextTabId;
      if (reusedActiveTab) {
        const idx = this.openTabs.findIndex((t) => t.tabId === nextTabId);
        if (idx >= 0) {
          this.openTabs[idx] = { ...this.openTabs[idx]!, url };
        }
      } else {
        this.openTabs.push({ tabId: nextTabId, url, windowId: this.activeWindowId || undefined });
      }
      this.lastOpenedUrl = url;
      this.lastOpenedTime = now;
      logger.info(`Opening Chrome to: ${url}`);

      const envVars = {
        ...process.env,
        DISPLAY: this.display,
        WAYLAND_DISPLAY: process.env['WAYLAND_DISPLAY'] || 'wayland-1',
        XDG_RUNTIME_DIR: process.env['XDG_RUNTIME_DIR'] || '/run/user/1000',
        XDG_SESSION_TYPE: 'wayland',
      };

      // Check if Chrome is already active on host (no hardcoded username!)
      let isChromeRunning = false;
      try {
        const checkRes = await execFilePromise('pgrep', ['-f', 'chrome']);
        isChromeRunning = checkRes.stdout.trim().length > 0;
      } catch {}

      // Launch Spotify as dedicated app window to prevent creating extra tabs
      const chromeArgs = isSpotify
        ? ['run', 'com.google.Chrome', `--app=${url}`]
        : isChromeRunning
          ? ['run', 'com.google.Chrome', url]
          : ['run', 'com.google.Chrome', `--profile-directory=${this.chromeProfile}`, url];

      // Spawn flatpak Google Chrome asynchronously with argument arrays and verify immediate launch outcome
      const child = spawn('flatpak', chromeArgs, {
        detached: true,
        stdio: 'ignore',
        env: envVars,
      });

      const launchOutcome = await new Promise<{
        ok: boolean;
        pid?: number;
        exitCode?: number;
        reason?: string;
      }>((resolve) => {
        let settled = false;
        let timer: ReturnType<typeof setTimeout>;
        const finish = (ok: boolean, reason?: string, exitCode?: number) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve({ ok, pid: child.pid, exitCode, reason });
        };

        child.once('error', (spawnErr: any) => {
          finish(false, spawnErr?.message || 'spawn error');
        });
        child.once('exit', (code) => {
          if (code !== null && code !== 0) {
            finish(false, `chrome launcher exited immediately with code ${code}`, code);
          } else {
            finish(true, undefined, code ?? 0);
          }
        });
        timer = setTimeout(() => finish(Boolean(child.pid)), 750);
      });

      if (!launchOutcome.ok) {
        logger.warn(`Chrome launch verification failed: ${launchOutcome.reason}`);
        return {
          success: false,
          ...(launchOutcome.exitCode !== undefined ? { exitCode: launchOutcome.exitCode } : {}),
          message: `Failed to open Chrome: ${launchOutcome.reason}`,
        };
      }

      try {
        child.unref();
      } catch {}

      return {
        success: true,
        pid: launchOutcome.pid,
        ...(launchOutcome.exitCode !== undefined ? { exitCode: launchOutcome.exitCode } : {}),
        message: `Chrome opened with profile ${this.chromeProfile} at ${url}`,
      };
    } catch (err: any) {
      logger.error('Failed to launch Chrome with Arle profile', err);
      return { success: false, message: `Failed to open Chrome: ${err.message}` };
    }
  }

  /**
   * Launches Steam or runs a specific game via Steam URL protocol.
   * Gated through ActionPermissionController.
   */
  public async launchSteam(
    appId?: string,
  ): Promise<{ success: boolean; message: string; pid?: number; exitCode?: number }> {
    const auth = this.permissionController.authorize({
      id: crypto.randomUUID(),
      taskId: crypto.randomUUID(),
      stepIndex: 0,
      type: 'app_launch',
      rationale: 'Launch Steam client or game',
      expectedOutcome: 'Steam process running',
      requiresExplicitApproval: false,
      riskLevel: 'low',
      payload: { appName: 'steam', args: appId ? [`steam://run/${appId}`] : [] },
      createdAt: new Date().toISOString(),
    });

    if (!auth.allowed) {
      logger.warn(`Steam launch rejected: ${auth.denialReason}`);
      return {
        success: false,
        message: `Permission Denied: ${auth.denialReason || 'Unauthorized launch'}`,
      };
    }

    try {
      if (!appId) {
        try {
          const check = await execFilePromise('pgrep', ['-x', 'steam']);
          if (check.stdout.trim().length > 0) {
            logger.info('Steam client is already running on host.');
            return { success: true, message: 'Steam client is already running' };
          }
        } catch {}
      }

      const args = appId ? [`steam://run/${appId}`] : [];
      logger.info(`Launching Steam ${appId ? `for game ID ${appId}` : 'client'}...`);

      const envVars = {
        ...process.env,
        DISPLAY: this.display,
        WAYLAND_DISPLAY: process.env['WAYLAND_DISPLAY'] || 'wayland-1',
        XDG_RUNTIME_DIR: process.env['XDG_RUNTIME_DIR'] || '/run/user/1000',
        XDG_SESSION_TYPE: 'wayland',
      };

      const launchResult = await new Promise<{
        success: boolean;
        pid?: number;
        exitCode?: number;
        error?: string;
      }>((resolve) => {
        try {
          const child = spawn('steam', args, {
            detached: true,
            stdio: 'ignore',
            env: envVars,
          });
          let settled = false;
          const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            try {
              child.unref();
            } catch {}
            resolve({
              success: Boolean(child.pid),
              pid: child.pid,
              error: child.pid ? undefined : 'No PID',
            });
          }, 750);
          child.once('error', (err) => {
            clearTimeout(timer);
            if (settled) return;
            settled = true;
            resolve({ success: false, error: err.message });
          });
          child.once('exit', (code, signal) => {
            clearTimeout(timer);
            if (settled) return;
            settled = true;
            if (code !== null && code !== 0) {
              resolve({ success: false, exitCode: code, error: `Steam exited with code ${code}` });
            } else if (signal) {
              resolve({ success: false, error: `Steam killed by signal ${signal}` });
            } else {
              resolve({ success: true, pid: child.pid, exitCode: 0 });
            }
          });
        } catch (err: any) {
          resolve({ success: false, error: err.message });
        }
      });

      if (!launchResult.success) {
        return {
          success: false,
          ...(launchResult.exitCode !== undefined ? { exitCode: launchResult.exitCode } : {}),
          message: `Failed to launch Steam: ${launchResult.error || 'Unknown error'}`,
        };
      }

      return {
        success: true,
        pid: launchResult.pid,
        ...(launchResult.exitCode !== undefined ? { exitCode: launchResult.exitCode } : {}),
        message: appId ? `Steam launched game ID ${appId}` : 'Steam client launched',
      };
    } catch (err: any) {
      logger.error('Failed to launch Steam', err);
      return { success: false, message: `Failed to launch Steam: ${err.message}` };
    }
  }
}

export const defaultDeviceAgency = new DeviceAgencyService();
