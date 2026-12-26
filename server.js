// سيرفر وسيط بسيط للعبة (Relay): بيوصّل المضيف بالضيف وبيمرّر الرسائل بينهم من غير ما يفهمها.
const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('card game relay ok');
});
const wss = new WebSocketServer({ server });

// code -> { lobby, name, lock, pending: Map(id -> ws), nextId }
const rooms = new Map();

function send(ws, obj) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
}

function closeQuiet(ws) {
  try { ws.close(); } catch (e) { /* ignore */ }
}

wss.on('connection', (ws) => {
  ws.peer = null;
  ws.role = null;
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });

  ws.on('message', (data) => {
    const text = data.toString();
    // بعد التوصيل: تمرير مباشر للطرف التاني
    if (ws.peer) {
      if (ws.peer.readyState === 1) ws.peer.send(text);
      return;
    }
    let o;
    try { o = JSON.parse(text); } catch (e) { return; }

    if (o.t === 'update' && ws.role === 'host') {
      const r = rooms.get(ws.room);
      if (r) r.lock = !!o.lock;
      return;
    }
    if (o.t !== 'relay') return;

    if (o.role === 'list') {
      const list = [];
      for (const [code, r] of rooms) list.push({ code, name: r.name, lock: r.lock });
      send(ws, { t: 'rooms', rooms: list });
      return;
    }

    if (o.role === 'host') {
      const code = String(o.room || '').toUpperCase();
      if (!code || rooms.has(code)) {
        send(ws, { t: 'relay_err', msg: 'الكود مستخدم، جرّب تاني' });
        return;
      }
      rooms.set(code, { lobby: ws, name: String(o.name || ''), lock: !!o.lock, pending: new Map(), nextId: 1 });
      ws.role = 'host';
      ws.room = code;
      send(ws, { t: 'relay_ok' });
      return;
    }

    if (o.role === 'guest') {
      const code = String(o.room || '').toUpperCase();
      const r = rooms.get(code);
      if (!r) {
        send(ws, { t: 'relay_err', msg: 'الروم مش موجودة' });
        return;
      }
      const id = r.nextId++;
      r.pending.set(id, ws);
      ws.role = 'guest';
      ws.room = code;
      ws.pid = id;
      send(r.lobby, { t: 'incoming', id });
      ws.timer = setTimeout(() => {
        if (!ws.peer) {
          send(ws, { t: 'relay_err', msg: 'المضيف مش بيرد' });
          closeQuiet(ws);
        }
      }, 15000);
      return;
    }

    if (o.role === 'accept') {
      const code = String(o.room || '').toUpperCase();
      const r = rooms.get(code);
      const guest = r && r.pending.get(o.id);
      if (!guest || guest.readyState !== 1) {
        send(ws, { t: 'relay_err', msg: 'اللاعب مشي' });
        return;
      }
      r.pending.delete(o.id);
      clearTimeout(guest.timer);
      ws.role = 'accept';
      ws.peer = guest;
      guest.peer = ws;
      send(ws, { t: 'relay_ok' });
      send(guest, { t: 'relay_ok' });
      return;
    }
  });

  ws.on('close', () => {
    clearTimeout(ws.timer);
    if (ws.peer) {
      closeQuiet(ws.peer);
      ws.peer = null;
    }
    if (ws.role === 'host') {
      const r = rooms.get(ws.room);
      if (r && r.lobby === ws) {
        for (const g of r.pending.values()) {
          send(g, { t: 'relay_err', msg: 'المضيف قفل الروم' });
          closeQuiet(g);
        }
        rooms.delete(ws.room);
      }
    } else if (ws.role === 'guest') {
      const r = rooms.get(ws.room);
      if (r) r.pending.delete(ws.pid);
    }
  });

  ws.on('error', () => { /* ignore */ });
});

// ping كل 30 ثانية عشان الاتصالات الخاملة ما تتقفلش وتتنضف الميتة
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    try { ws.ping(); } catch (e) { /* ignore */ }
  }
}, 30000);

server.listen(PORT, () => console.log('relay listening on ' + PORT));
