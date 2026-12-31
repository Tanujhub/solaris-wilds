// Lightweight 2-Player Online Co-op over WebRTC via PeerJS (works on static GitHub Pages!).
const PEER_PREFIX = "solaris-wilds-coop-";

function genRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export class MultiplayerManager {
  constructor(callbacks = {}) {
    this.peer = null;
    this.conn = null;
    this.roomCode = "";
    this.isHost = false;
    this.connected = false;
    this.remoteState = null;
    this.sendTimer = 0;
    this.hostRetries = 0;
    this.callbacks = callbacks;
  }

  _notifyStatus(text, isError = false, isReady = false) {
    if (this.callbacks.onStatus) this.callbacks.onStatus(text, isError, isReady);
  }

  _wireConnection(conn) {
    this.conn = conn;
    conn.on("open", () => {
      this.connected = true;
      this._notifyStatus(`Connected! Playing live · ${this.roomCode}`, false, true);
      if (this.callbacks.onConnect) this.callbacks.onConnect(this.roomCode);
    });

    conn.on("data", (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "state") {
        this.remoteState = msg;
      } else if (this.callbacks.onEvent) {
        this.callbacks.onEvent(msg);
      }
    });

    conn.on("close", () => {
      this.connected = false;
      this.remoteState = null;
      this._notifyStatus("Partner disconnected (switched to AI).", true, false);
      if (this.callbacks.onDisconnect) this.callbacks.onDisconnect();
    });

    conn.on("error", () => {
      const wasConnected = this.connected;
      this.connected = false;
      this.remoteState = null;
      this.conn = null;
      this._notifyStatus("Connection error. Try again.", true, false);
      if (wasConnected && this.callbacks.onDisconnect) this.callbacks.onDisconnect();
    });
  }

  hostRoom() {
    if (!window.Peer) {
      this._notifyStatus("PeerJS still loading. Try again in a sec.", true);
      return null;
    }
    this.destroy();
    this.isHost = true;
    this.roomCode = genRoomCode();
    this._notifyStatus(`Creating room ${this.roomCode}...`);

    const peerOpts = {
      config: {
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
          { urls: "stun:global.stun.twilio.com:3478" },
        ],
      },
    };
    try {
      this.peer = new window.Peer(`${PEER_PREFIX}${this.roomCode}`, peerOpts);
    } catch {
      this._notifyStatus("Could not initialize WebRTC.", true);
      return null;
    }

    this.peer.on("open", () => {
      this._notifyStatus(`Room ready: ${this.roomCode} — share code!`, false, true);
      if (this.callbacks.onRoomCreated) this.callbacks.onRoomCreated(this.roomCode);
    });

    this.peer.on("connection", (conn) => {
      if (this.conn) {
        if (this.connected) { conn.close(); return; }
        try { this.conn.close(); } catch { /* ignore */ }
      }
      this._wireConnection(conn);
    });

    this.peer.on("error", (err) => {
      if (err && err.type === "unavailable-id") {
        if (this.hostRetries < 5) {
          this.hostRetries++;
          this.hostRoom();
        } else {
          this._notifyStatus("Could not find a free room code. Try again.", true);
        }
      } else {
        this._notifyStatus("Network error creating room.", true);
      }
    });

    return this.roomCode;
  }

  joinRoom(rawCode) {
    if (!window.Peer) {
      this._notifyStatus("PeerJS still loading. Try again in a sec.", true);
      return false;
    }
    const code = (rawCode || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length < 4) {
      this._notifyStatus("Enter a valid 5-letter room code.", true);
      return false;
    }
    this.destroy();
    this.isHost = false;
    this.roomCode = code;
    this._notifyStatus(`Joining room ${code}...`);

    const peerOpts = {
      config: {
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
          { urls: "stun:global.stun.twilio.com:3478" },
        ],
      },
    };
    try {
      this.peer = new window.Peer(peerOpts);
    } catch {
      this._notifyStatus("Could not initialize WebRTC.", true);
      return false;
    }

    this.peer.on("open", () => {
      const conn = this.peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
      this._wireConnection(conn);
    });

    this.peer.on("error", () => {
      this._notifyStatus(`Could not find room ${code}.`, true);
    });

    return true;
  }

  sendEvent(eventObj) {
    if (this.conn && this.connected) {
      try {
        this.conn.send(eventObj);
      } catch {
        // ignore transient send errors
      }
    }
  }

  tickSendState(dt, stateObj) {
    if (!this.conn || !this.connected) return;
    this.sendTimer -= dt;
    if (this.sendTimer > 0) return;
    this.sendTimer = 0.05; // ~20 updates/sec smooth WebRTC sync
    this.sendEvent({ type: "state", ...stateObj });
  }

  destroy() {
    this.connected = false;
    this.remoteState = null;
    if (this.conn) {
      try { this.conn.close(); } catch { /* noop */ }
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch { /* noop */ }
      this.peer = null;
    }
  }
}
