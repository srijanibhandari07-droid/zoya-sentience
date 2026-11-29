import dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { buildZoyaSystemInstruction, getPersonaModePrompt } from './src/gemini/prompts.ts';
import { ZOYA_TOOLS } from './src/gemini/tools.ts';
import { ZoyaPersonaMode } from './src/types/zoya.ts';

const PORT = 3000;
const app = express();
app.use(express.json());

// Telemetry & Gemini client initialization
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[Server] Warning: GEMINI_API_KEY is not set in environment.');
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// REST API endpoints
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    hasKey: Boolean(process.env.GEMINI_API_KEY),
    time: new Date().toISOString(),
  });
});

app.get('/api/config', (req: Request, res: Response) => {
  res.json({
    hasKey: Boolean(process.env.GEMINI_API_KEY),
    name: 'Zoya AI',
    defaultVoice: 'Aoede',
  });
});

// Setup HTTP server to support both Express and WebSockets
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/live' });

wss.on('connection', async (clientWs: WebSocket) => {
  console.log('[WebSocket] Client connected to Zoya Live session');

  const ai = getGeminiClient();
  if (!ai) {
    clientWs.send(
      JSON.stringify({
        error: 'GEMINI_API_KEY is missing. Please set your API key in the Secrets panel.',
      })
    );
    return;
  }

  let session: any = null;
  let activeVoice = 'Aoede';
  let currentTurnId = 1;
  let pendingMinTurnId = 1;
  let hasEmittedInCurrentTurn = false;

  // Function declarations formatted for Gemini Live
  const functionDeclarations = ZOYA_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: {
      type: 'OBJECT',
      properties: tool.parameters.properties,
      required: tool.parameters.required || [],
    },
  }));

  async function startGeminiLive(
    voice: string,
    memoriesSummary?: string,
    personaMode: ZoyaPersonaMode = 'adaptive'
  ) {
    try {
      // Use gemini-3.8-live for real-time voice conversations
      const modelName = 'gemini-3.8-live';
      const systemInstruction = buildZoyaSystemInstruction(memoriesSummary, undefined, personaMode);

      session = await ai!.live.connect({
        model: modelName,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice || 'Aoede' },
            },
          },
          systemInstruction,
          tools: [{ functionDeclarations: functionDeclarations as any }],
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;

            const serverContent = message.serverContent;

            // Handle audio/text output turn stamped with the active turnId
            const parts = serverContent?.modelTurn?.parts;
            if (parts && parts.length > 0) {
              hasEmittedInCurrentTurn = true;
              const turnId = currentTurnId;
              for (const part of parts) {
                if (part.inlineData?.data) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'audio',
                      audio: part.inlineData.data,
                      turnId,
                    })
                  );
                }
                if (part.text) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'text',
                      text: part.text,
                      turnId,
                    })
                  );
                }
              }
            }

            // Handle interruption signal from Gemini
            if (serverContent?.interrupted) {
              currentTurnId = Math.max(currentTurnId + 1, pendingMinTurnId);
              pendingMinTurnId = currentTurnId;
              hasEmittedInCurrentTurn = false;
              clientWs.send(
                JSON.stringify({
                  type: 'interrupted',
                  interrupted: true,
                  nextTurnId: currentTurnId,
                })
              );
            } else if (serverContent?.turnComplete && hasEmittedInCurrentTurn) {
              // Reply finished cleanly; advance turnId for the next reply
              currentTurnId = Math.max(currentTurnId + 1, pendingMinTurnId);
              pendingMinTurnId = currentTurnId;
              hasEmittedInCurrentTurn = false;
              clientWs.send(
                JSON.stringify({
                  type: 'turn_complete',
                  nextTurnId: currentTurnId,
                })
              );
            }

            // Handle tool calls
            const toolCall = message.toolCall;
            if (toolCall?.functionCalls && toolCall.functionCalls.length > 0) {
              const call = toolCall.functionCalls[0];
              clientWs.send(
                JSON.stringify({
                  type: 'tool_call',
                  toolCall: {
                    id: call.id,
                    name: call.name,
                    args: call.args || {},
                  },
                })
              );
            }
          },
          onerror: (err: any) => {
            console.error('[Gemini Live] Session error:', err);
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  error: err?.message || 'Gemini Live encountered an error',
                })
              );
            }
          },
          onclose: () => {
            console.log('[Gemini Live] Session closed');
          },
        },
      });

      console.log(`[Gemini Live] Session connected with voice: ${voice}`);
    } catch (err: any) {
      console.error('[Gemini Live] Failed to connect:', err);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            error: err?.message || 'Failed to establish Gemini Live connection.',
          })
        );
      }
    }
  }

  clientWs.on('message', async (rawMessage: any) => {
    try {
      const data = JSON.parse(rawMessage.toString());

      if (data.type === 'init') {
        activeVoice = data.voice || 'Aoede';
        const mode = (data.personaMode as ZoyaPersonaMode) || 'adaptive';
        await startGeminiLive(activeVoice, data.memoriesSummary, mode);
        return;
      }

      if (data.type === 'persona_update' && session) {
        const mode = (data.personaMode as ZoyaPersonaMode) || 'adaptive';
        const modeDirective = getPersonaModePrompt(mode);
        try {
          if (typeof session.sendClientContent === 'function') {
            session.sendClientContent({
              turns: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `[System update: ${modeDirective} Stay completely natural and human-like.]`,
                    },
                  ],
                },
              ],
              turnComplete: false,
            });
          }
        } catch (e) {
          console.error('[Server] Error updating persona mode:', e);
        }
        return;
      }

      if (data.type === 'audio' && session) {
        // Send PCM16 16kHz audio input to Gemini Live
        session.sendRealtimeInput({
          audio: {
            data: data.data,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
      } else if (data.type === 'interrupt' && session) {
        // Record client's bumped turn threshold; if not mid-emission, advance immediately
        const requestedMin =
          typeof data.minTurnId === 'number' && Number.isFinite(data.minTurnId)
            ? data.minTurnId
            : currentTurnId + 1;
        pendingMinTurnId = Math.max(pendingMinTurnId, requestedMin);
        if (!hasEmittedInCurrentTurn) {
          currentTurnId = Math.max(currentTurnId, pendingMinTurnId);
        }

        // Yield model turn on client interruption
        try {
          if (typeof session.sendClientContent === 'function') {
            session.sendClientContent({ turns: [], turnComplete: true });
          }
        } catch {
          // ignore
        }
      } else if (data.type === 'tool_response' && session) {
        // Return tool execution result back to Gemini Live
        try {
          session.sendToolResponse({
            functionResponses: [
              {
                id: data.id,
                name: data.name,
                response: data.response || { success: true },
              },
            ],
          });
        } catch (e) {
          console.error('[Server] Error sending tool response:', e);
        }
      }
    } catch (err) {
      console.error('[Server] Error processing client message:', err);
    }
  });

  clientWs.on('close', () => {
    console.log('[WebSocket] Client disconnected');
    if (session) {
      try {
        session.close();
      } catch {
        // ignore
      }
      session = null;
    }
  });

  clientWs.on('error', (err) => {
    console.error('[WebSocket] Socket error:', err);
  });
});

// Vite & Static file handling
async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '0.0.0.0', port: PORT },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Zoya AI server listening at http://0.0.0.0:${PORT}`);
  });
}

void start();
