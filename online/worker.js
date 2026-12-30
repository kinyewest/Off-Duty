// The meeting point (meet.js) on Cloudflare. See README.md in this folder.
import { DurableObject } from 'cloudflare:workers';
import { Meeting, LIMITS } from './meet.js';

// Only the game's own window, not some website
const OURS = /^http:\/\/127\.0\.0\.1:\d+$/;

export default {
  fetch(req, env) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Off Duty meets here. Nothing to see.');
    if (!OURS.test(req.headers.get('Origin') || '')) return new Response('no', { status: 403 });
    return env.LOBBY.get(env.LOBBY.idFromName('everybody')).fetch(req); // one room, so every code is in the same place
  },
};

// Cloudflare puts this to sleep when nobody says anything. The connections stay, and so does what we wrote on them.
export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.meeting = new Meeting({
        sockets: () => ctx.getWebSockets().filter((ws) => ws.readyState === 1).map((ws) => this.wrap(ws)),
        ice: JSON.parse(env.ICE || '[]'),
        wrong: (await ctx.storage.get('wrong')) || [],
        keep: (wrong) => ctx.storage.put('wrong', wrong.slice(-1500)),
      });
    });
  }

  wrap(ws) {
    const note = ws.deserializeAttachment() || { ip: '', data: {} };
    return {
      ip: note.ip,
      get data() { return note.data; },
      set data(data) { note.data = data; try { ws.serializeAttachment(note); } catch { /* gone already */ } },
      send: (m) => { try { ws.send(JSON.stringify(m)); } catch { /* gone already */ } },
      close: () => { try { ws.close(1000); } catch { /* gone already */ } },
    };
  }

  fetch(req) {
    if (this.ctx.getWebSockets().length > LIMITS.hosts * 2) return new Response('full', { status: 503 });
    const { 0: theirs, 1: ours } = new WebSocketPair();
    this.ctx.acceptWebSocket(ours);
    ours.serializeAttachment({ ip: req.headers.get('CF-Connecting-IP') || '', data: {} });
    return new Response(null, { status: 101, webSocket: theirs });
  }

  webSocketMessage(ws, text) { this.meeting.message(this.wrap(ws), text); }
  webSocketClose(ws) { this.meeting.closed(this.wrap(ws)); try { ws.close(1000); } catch { /* gone already */ } }
  webSocketError(ws) { this.meeting.closed(this.wrap(ws)); }
}
