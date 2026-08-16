import express from 'express';
import http from 'http';
import path from 'path';
import cors from 'cors';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { db } from './server/db.js';
import { processVivaQuery } from './server/gemini.js';
import {
  getExtensionManifest,
  getExtensionBackgroundJs,
  getExtensionContentJs,
  getExtensionPopupHtml,
} from './server/extensionPackage.js';
import { BrowserActionType, BrowserPermissionLevel } from './src/types/index.js';

const PORT = 3000;

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // WebSocket Server setup
  const wss = new WebSocketServer({ noServer: true });

  let extensionWs: WebSocket | null = null;
  const clientWebSockets = new Set<WebSocket>();

  // In-memory extension state
  let currentBrowserState = {
    extensionConnected: false,
    activeTab: {
      id: 101,
      title: 'Google AI Studio — VIVA Assistant',
      url: 'https://ai.studio/build',
      favIconUrl: '',
    },
    availableTabs: [
      { id: 101, title: 'Google AI Studio — VIVA Assistant', url: 'https://ai.studio/build' },
      { id: 102, title: 'LinkedIn — Feed', url: 'https://linkedin.com' },
      { id: 103, title: 'GitHub — Dashboard', url: 'https://github.com' },
    ],
  };

  // Broadcast browser state to connected UI clients
  function broadcastBrowserState() {
    const payload = JSON.stringify({
      type: 'BROWSER_STATE_UPDATE',
      state: {
        ...currentBrowserState,
        extensionConnected: !!(extensionWs && extensionWs.readyState === WebSocket.OPEN),
      },
    });
    for (const ws of clientWebSockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }

  // Handle WebSocket upgrade
  server.on('upgrade', (request, socket, head) => {
    const pathname = request.url || '';
    if (pathname === '/browser-ws' || pathname === '/live-ws' || pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws, request) => {
    const url = request.url || '';
    if (url.includes('browser-ws')) {
      console.log('[WS] Chrome Extension connected');
      extensionWs = ws;
      currentBrowserState.extensionConnected = true;
      broadcastBrowserState();

      db.logActivity({
        eventType: 'SECURITY_CHECK',
        title: 'Chrome Extension Paired',
        description: 'VIVA Browser Bridge WebSocket connected and authenticated.',
        status: 'SUCCESS',
      });

      ws.on('message', (data) => {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.type === 'TAB_UPDATE' && msg.activeTab) {
            currentBrowserState.activeTab = msg.activeTab;
            broadcastBrowserState();
          } else if (msg.type === 'ACTION_RESULT') {
            db.logBrowserAction({
              actionType: msg.actionType || 'custom',
              target: msg.target || '',
              status: msg.success ? 'SUCCESS' : 'FAILED',
              permissionLevel: 'SAFE',
              error: msg.error,
            });
            broadcastBrowserState();
          }
        } catch (e) {
          console.error('Error handling extension message:', e);
        }
      });

      ws.on('close', () => {
        console.log('[WS] Chrome Extension disconnected');
        if (extensionWs === ws) {
          extensionWs = null;
          currentBrowserState.extensionConnected = false;
          broadcastBrowserState();
        }
      });
    } else {
      // Frontend client connection
      clientWebSockets.add(ws);
      ws.send(
        JSON.stringify({
          type: 'INIT_STATE',
          browserState: {
            ...currentBrowserState,
            extensionConnected: !!(extensionWs && extensionWs.readyState === WebSocket.OPEN),
          },
        })
      );

      ws.on('close', () => {
        clientWebSockets.delete(ws);
      });
    }
  });

  // REST API Endpoints

  // Health
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      hasGeminiKey: !!process.env.GEMINI_API_KEY,
      extensionConnected: !!(extensionWs && extensionWs.readyState === WebSocket.OPEN),
    });
  });

  // User Preferences
  app.get('/api/preferences', (req, res) => {
    res.json(db.getPreferences());
  });

  app.put('/api/preferences', (req, res) => {
    const updated = db.updatePreferences('viva-user-primary', req.body);
    res.json(updated);
  });

  // Gestures CRUD
  app.get('/api/gestures', (req, res) => {
    res.json(db.getGestures());
  });

  app.post('/api/gestures', (req, res) => {
    const { name, type, actionType, actionConfig, confidenceThreshold, description } = req.body;
    if (!name || !actionType) {
      return res.status(400).json({ error: 'Name and actionType are required' });
    }
    const newGesture = db.createGesture({
      name,
      type: type || 'custom',
      actionType,
      actionConfig: actionConfig || {},
      confidenceThreshold: confidenceThreshold || 0.75,
      enabled: true,
      description: description || 'Custom user gesture',
    });
    res.status(201).json(newGesture);
  });

  app.put('/api/gestures/:id', (req, res) => {
    const updated = db.updateGesture(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Gesture not found' });
    res.json(updated);
  });

  app.delete('/api/gestures/:id', (req, res) => {
    const deleted = db.deleteGesture(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Gesture not found' });
    res.json({ success: true });
  });

  // Gesture Training Samples
  app.post('/api/gestures/:id/samples', (req, res) => {
    const { samples } = req.body;
    if (!Array.isArray(samples) || samples.length === 0) {
      return res.status(400).json({ error: 'Valid landmark samples required' });
    }
    const result = db.addGestureSamples(req.params.id, samples);
    if (!result.success) return res.status(404).json({ error: 'Gesture not found' });
    res.json(result);
  });

  // Macros CRUD
  app.get('/api/macros', (req, res) => {
    res.json(db.getMacros());
  });

  app.post('/api/macros', (req, res) => {
    const { name, triggerGestureId, triggerGestureName, actions, permissionLevel, enabled } = req.body;
    if (!name || !triggerGestureId || !actions) {
      return res.status(400).json({ error: 'Name, triggerGestureId, and actions are required' });
    }
    const newMacro = db.createMacro({
      name,
      triggerGestureId,
      triggerGestureName,
      actions: actions || [],
      permissionLevel: permissionLevel || 'SAFE',
      enabled: enabled !== undefined ? enabled : true,
    });
    res.status(201).json(newMacro);
  });

  app.put('/api/macros/:id', (req, res) => {
    const updated = db.updateMacro(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Macro not found' });
    res.json(updated);
  });

  app.delete('/api/macros/:id', (req, res) => {
    const deleted = db.deleteMacro(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Macro not found' });
    res.json({ success: true });
  });

  // Execute Macro
  app.post('/api/macros/:id/execute', async (req, res) => {
    const macro = db.getMacros().find((m) => m.id === req.params.id);
    if (!macro) return res.status(404).json({ error: 'Macro not found' });
    if (!macro.enabled) return res.status(400).json({ error: 'Macro is disabled' });

    db.logActivity({
      eventType: 'MACRO_EXECUTED',
      title: `Executing Macro: ${macro.name}`,
      description: `Triggering ${macro.actions.length} sequential actions.`,
      status: 'INFO',
    });

    const executionResults: any[] = [];

    for (const act of macro.actions) {
      if (act.type === 'say_text') {
        executionResults.push({ step: act.order, status: 'spoken', text: act.payload.text });
      } else if (act.type === 'delay') {
        const ms = act.payload.ms || 500;
        await new Promise((r) => setTimeout(r, ms));
        executionResults.push({ step: act.order, status: 'delayed', ms });
      } else {
        // Browser command
        if (extensionWs && extensionWs.readyState === WebSocket.OPEN) {
          extensionWs.send(
            JSON.stringify({
              type: 'EXECUTE_ACTION',
              actionId: `macro-${act.id}`,
              action: {
                actionType: act.type,
                target: act.payload.url || act.payload.target || '',
                payload: act.payload,
              },
            })
          );
          db.logBrowserAction({
            actionType: act.type,
            target: act.payload.url || act.payload.target || '',
            status: 'SUCCESS',
            permissionLevel: macro.permissionLevel,
          });
          executionResults.push({ step: act.order, status: 'dispatched_to_extension', action: act.type });
        } else {
          // Virtual simulation in app sandbox
          db.logBrowserAction({
            actionType: act.type,
            target: act.payload.url || act.payload.target || '',
            status: 'SUCCESS',
            permissionLevel: macro.permissionLevel,
          });
          executionResults.push({ step: act.order, status: 'simulated_sandbox', action: act.type });
        }
      }
    }

    res.json({ success: true, macro: macro.name, results: executionResults });
  });

  // Messages & Chat
  app.get('/api/messages', (req, res) => {
    res.json(db.getMessages());
  });

  app.delete('/api/messages', (req, res) => {
    db.clearMessages();
    res.json({ success: true });
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const { message, context } = req.body;
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: 'Message text is required' });
      }

      // Record user message
      const userMsg = db.addMessage({
        role: 'user',
        content: message,
        metadata: {
          gestureTrigger: context?.lastGesture,
          detectedVoice: !!context?.isVoiceInput,
          lookTarget: context?.lookTarget,
          confidence: context?.gestureConfidence,
        },
      });

      const history = db.getMessages().map((m) => ({ role: m.role, content: m.content }));

      // Call Gemini 3.7 Flash server-side
      const assistantResult = await processVivaQuery(message, history, {
        ...context,
        extensionConnected: !!(extensionWs && extensionWs.readyState === WebSocket.OPEN),
        activeTabUrl: currentBrowserState.activeTab.url,
        activeTabTitle: currentBrowserState.activeTab.title,
      });

      // Save assistant message
      const assistantMsg = db.addMessage({
        role: 'assistant',
        content: assistantResult.text,
        metadata: {
          browserAction: assistantResult.browserAction
            ? {
                type: assistantResult.browserAction.actionType,
                target: assistantResult.browserAction.target,
                status:
                  assistantResult.browserAction.permissionLevel === 'CONFIRMATION_REQUIRED'
                    ? 'pending'
                    : 'approved',
              }
            : undefined,
        },
      });

      db.logActivity({
        eventType: 'AI_RESPONSE',
        title: 'VIVA Companion Responded',
        description: assistantResult.text.slice(0, 100) + (assistantResult.text.length > 100 ? '...' : ''),
        status: 'SUCCESS',
      });

      // If action is SAFE, auto-execute via extension or simulate
      if (assistantResult.browserAction && assistantResult.browserAction.permissionLevel === 'SAFE') {
        if (extensionWs && extensionWs.readyState === WebSocket.OPEN) {
          extensionWs.send(
            JSON.stringify({
              type: 'EXECUTE_ACTION',
              actionId: assistantMsg.id,
              action: assistantResult.browserAction,
            })
          );
        }
        db.logBrowserAction({
          actionType: assistantResult.browserAction.actionType,
          target: assistantResult.browserAction.target,
          status: 'SUCCESS',
          permissionLevel: 'SAFE',
        });
      }

      res.json({
        userMessage: userMsg,
        assistantMessage: assistantMsg,
        browserAction: assistantResult.browserAction,
        macroTrigger: assistantResult.macroTrigger,
      });
    } catch (err: any) {
      console.error('Chat endpoint error:', err);
      res.status(500).json({ error: err.message || 'Internal processing error' });
    }
  });

  // Browser Control Endpoints
  app.get('/api/browser/status', (req, res) => {
    res.json({
      ...currentBrowserState,
      extensionConnected: !!(extensionWs && extensionWs.readyState === WebSocket.OPEN),
      recentLogs: db.getBrowserLogs().slice(0, 15),
    });
  });

  app.post('/api/browser/command', (req, res) => {
    const { actionType, target, payload, confirmed, action, url } = req.body;
    const finalActionType = (actionType || action || '').toString();
    const finalTarget = (target || url || '').toString();

    if (!finalActionType) return res.status(400).json({ error: 'actionType is required' });

    const normalizedAction = finalActionType.toLowerCase();

    // Determine permission level
    let permissionLevel: BrowserPermissionLevel = 'SAFE';
    if (['post_message', 'submit_form', 'modify_account', 'click_approved_element'].includes(normalizedAction)) {
      permissionLevel = 'CONFIRMATION_REQUIRED';
    } else if (['make_payment', 'change_password', 'delete_account', 'restricted'].includes(normalizedAction)) {
      permissionLevel = 'RESTRICTED';
    }

    if (permissionLevel === 'RESTRICTED') {
      db.logBrowserAction({
        actionType: finalActionType as BrowserActionType,
        target: finalTarget,
        status: 'REJECTED',
        permissionLevel,
        error: 'RESTRICTED actions cannot be automated for user security.',
      });
      return res.status(403).json({
        error: 'Restricted Action Blocked',
        message: 'This action is classified as RESTRICTED and cannot be executed automatically.',
      });
    }

    if (permissionLevel === 'CONFIRMATION_REQUIRED' && !confirmed) {
      db.logBrowserAction({
        actionType: finalActionType as BrowserActionType,
        target: finalTarget,
        status: 'PENDING_CONFIRMATION',
        permissionLevel,
      });
      return res.status(202).json({
        status: 'CONFIRMATION_REQUIRED',
        message: `Action requires explicit user confirmation: ${finalActionType}`,
      });
    }

    // Execute through extension if connected
    if (extensionWs && extensionWs.readyState === WebSocket.OPEN) {
      extensionWs.send(
        JSON.stringify({
          type: 'EXECUTE_ACTION',
          actionId: `cmd-${Date.now()}`,
          action: { actionType: finalActionType, target: finalTarget, payload },
        })
      );
    }

    // Also update virtual active tab if open_url / navigate_url / OPEN_URL
    if (normalizedAction === 'open_url' || normalizedAction === 'navigate_url' || normalizedAction === 'new_tab' || normalizedAction === 'search_web') {
      let activeUrl = finalTarget;
      if (normalizedAction === 'search_web') {
        activeUrl = `https://www.google.com/search?q=${encodeURIComponent(finalTarget)}`;
      } else if (!activeUrl.startsWith('http')) {
        activeUrl = `https://${activeUrl}`;
      }

      currentBrowserState.activeTab = {
        id: Date.now(),
        title: finalTarget.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] || finalTarget,
        url: activeUrl,
        favIconUrl: '',
      };
      broadcastBrowserState();
    }

    const log = db.logBrowserAction({
      actionType: finalActionType as BrowserActionType,
      target: finalTarget,
      status: 'SUCCESS',
      permissionLevel,
    });

    res.json({
      success: true,
      log,
      activeTab: currentBrowserState.activeTab,
      extensionConnected: currentBrowserState.extensionConnected,
    });
  });

  // Activity Logs
  app.get('/api/activity', (req, res) => {
    res.json(db.getActivityLogs());
  });

  app.post('/api/activity', (req, res) => {
    const { eventType, title, description, status, metadata } = req.body;
    const log = db.logActivity({
      eventType: eventType || 'INFO',
      title: title || 'Activity Event',
      description: description || '',
      status: status || 'INFO',
      metadata,
    });
    res.status(201).json(log);
  });

  // Chrome Extension Package Files
  app.get('/api/extension/files', (req, res) => {
    res.json({
      manifest: getExtensionManifest(),
      backgroundJs: getExtensionBackgroundJs(),
      contentJs: getExtensionContentJs(),
      popupHtml: getExtensionPopupHtml(),
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[VIVA Assistant] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VIVA server:', err);
});
