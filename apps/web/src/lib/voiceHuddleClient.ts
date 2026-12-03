import type { CollaboratorPresence } from "@unamed/shared";
import { useCollabStore } from "@/stores/collabStore";
import type { CollabClient } from "./collabClient";

interface PeerSlot {
  peerId: string;
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  audioEl: HTMLAudioElement | null;
}

function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.cloudflare.com:3478" },
    { urls: "stun:stun.l.google.com:19302" },
  ];
  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  const turnUser = process.env.NEXT_PUBLIC_TURN_USERNAME;
  const turnCred = process.env.NEXT_PUBLIC_TURN_CREDENTIAL;
  if (turnUrl && turnUser && turnCred) {
    servers.push({
      urls: turnUrl,
      username: turnUser,
      credential: turnCred,
    });
  }
  return servers;
}

/**
 * Lightweight Audio-Only WebRTC P2P Mesh Huddle Engine.
 * - Signaled over existing Cloudflare Durable Object WebSocket (0 extra infra).
 * - Implements Perfect Negotiation (polite/impolite) to eliminate offer glare.
 * - Includes Web Audio AnalyserNode VAD for spatial avatar/cursor speaking rings.
 * - Graceful Listen-Only fallback when microphone hardware or permission is absent.
 */
export class VoiceHuddleClient {
  private peers = new Map<string, PeerSlot>();
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private vadInterval: ReturnType<typeof setInterval> | null = null;
  private lastSpeaking = false;
  private joined = false;
  private muted = false;
  private listenOnly = false;

  constructor(
    private readonly getCollab: () => CollabClient | null,
    private readonly onNotice?: (msg: string) => void,
  ) {}

  async join(options?: { listenOnly?: boolean }): Promise<boolean> {
    if (this.joined) return true;
    const collab = this.getCollab();
    if (!collab) {
      this.onNotice?.("Start a live room before joining with mic.");
      return false;
    }

    let listenOnly = Boolean(options?.listenOnly);
    if (!listenOnly) {
      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        try {
          this.localStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
        } catch {
          listenOnly = true;
          this.onNotice?.("Mic access unavailable — joined as listening only.");
        }
      } else {
        listenOnly = true;
        this.onNotice?.("No microphone found — joined as listening only.");
      }
    }

    this.joined = true;
    this.listenOnly = listenOnly;
    this.muted = listenOnly;
    this.lastSpeaking = false;

    if (this.localStream) {
      this.startVad(this.localStream);
    }

    useCollabStore.getState().setVoiceState({
      inVoice: true,
      muted: this.muted,
      speaking: false,
      listenOnly: this.listenOnly,
      autoplayBlocked: false,
    });

    collab.sendVoiceJoin(this.muted, this.listenOnly);
    this.syncPeers(useCollabStore.getState().collaborators);
    return true;
  }

  setMuted(nextMuted: boolean) {
    if (!this.joined) return;
    if (this.listenOnly && !nextMuted) {
      this.onNotice?.("Listening only — allow microphone access in browser settings to speak.");
      return;
    }
    this.muted = nextMuted;
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !nextMuted;
      }
    }
    if (nextMuted) {
      this.lastSpeaking = false;
    }
    useCollabStore.getState().setVoiceState({
      muted: this.muted,
      speaking: this.muted ? false : this.lastSpeaking,
    });
    this.getCollab()?.sendVoiceState(this.muted, this.muted ? false : this.lastSpeaking, this.listenOnly);
  }

  applyHostForceMute() {
    if (!this.joined) return;
    this.setMuted(true);
  }

  unlockAutoplay() {
    let anyBlocked = false;
    for (const slot of this.peers.values()) {
      if (slot.audioEl) {
        slot.audioEl.play().catch(() => {
          anyBlocked = true;
        });
      }
    }
    useCollabStore.getState().setVoiceState({ autoplayBlocked: anyBlocked });
  }

  syncPeers(collaborators: CollaboratorPresence[]) {
    if (!this.joined) return;
    const localClientId = useCollabStore.getState().clientId;
    if (!localClientId) return;

    const activeVoicePeerIds = new Set<string>();
    for (const c of collaborators) {
      if (c.clientId !== localClientId && c.inVoice) {
        activeVoicePeerIds.add(c.clientId);
      }
    }

    // Tear down peers that left voice or disconnected
    for (const peerId of Array.from(this.peers.keys())) {
      if (!activeVoicePeerIds.has(peerId)) {
        this.destroyPeer(peerId);
      }
    }

    // Establish connections with active voice peers
    for (const peerId of activeVoicePeerIds) {
      if (!this.peers.has(peerId)) {
        this.createPeer(peerId, localClientId > peerId);
      }
    }
  }

  private createPeer(peerId: string, polite: boolean): PeerSlot {
    const pc = new RTCPeerConnection({ iceServers: buildIceServers() });
    const slot: PeerSlot = {
      peerId,
      pc,
      polite,
      makingOffer: false,
      ignoreOffer: false,
      audioEl: null,
    };
    this.peers.set(peerId, slot);

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    } else {
      // Listen-only peer still negotiates incoming audio cleanly
      try {
        pc.addTransceiver("audio", { direction: "recvonly" });
      } catch {
        // Ignore on unsupported environments
      }
    }

    pc.onnegotiationneeded = async () => {
      try {
        slot.makingOffer = true;
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (pc.localDescription) {
          this.getCollab()?.sendVoiceSignal(peerId, "offer", pc.localDescription.toJSON());
        }
      } catch {
        // Ignore negotiation race
      } finally {
        slot.makingOffer = false;
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.getCollab()?.sendVoiceSignal(peerId, "ice", event.candidate.toJSON());
      }
    };

    pc.ontrack = (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      this.attachRemoteAudio(slot, stream);
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        this.destroyPeer(peerId);
      }
    };

    return slot;
  }

  private attachRemoteAudio(slot: PeerSlot, stream: MediaStream) {
    if (typeof document === "undefined") return;
    if (!slot.audioEl) {
      const el = document.createElement("audio");
      el.autoplay = true;
      el.setAttribute("playsinline", "true");
      el.dataset.arcdrawPeer = slot.peerId;
      el.style.display = "none";
      document.body.appendChild(el);
      slot.audioEl = el;
    }
    slot.audioEl.srcObject = stream;
    slot.audioEl.play().catch(() => {
      useCollabStore.getState().setVoiceState({ autoplayBlocked: true });
    });
  }

  async handleSignal(
    fromClientId: string,
    signalType: "offer" | "answer" | "ice",
    payload: unknown,
  ) {
    if (!this.joined) return;
    const localClientId = useCollabStore.getState().clientId;
    if (!localClientId || fromClientId === localClientId) return;

    const slot =
      this.peers.get(fromClientId) ?? this.createPeer(fromClientId, localClientId > fromClientId);
    const { pc } = slot;

    try {
      if (signalType === "offer" || signalType === "answer") {
        const desc = payload as RTCSessionDescriptionInit;
        const offerCollision =
          desc.type === "offer" && (slot.makingOffer || pc.signalingState !== "stable");

        slot.ignoreOffer = !slot.polite && offerCollision;
        if (slot.ignoreOffer) return;

        if (offerCollision) {
          await pc.setLocalDescription({ type: "rollback" });
        }

        await pc.setRemoteDescription(new RTCSessionDescription(desc));
        if (desc.type === "offer") {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (pc.localDescription) {
            this.getCollab()?.sendVoiceSignal(fromClientId, "answer", pc.localDescription.toJSON());
          }
        }
      } else if (signalType === "ice" && payload) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(payload as RTCIceCandidateInit));
        } catch {
          if (!slot.ignoreOffer) {
            // Safe ignore for late candidates
          }
        }
      }
    } catch {
      // Avoid crashing UI on transient signaling error
    }
  }

  private startVad(stream: MediaStream) {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      this.audioCtx = ctx;

      this.vadInterval = setInterval(() => {
        if (!this.joined || this.muted || ctx.state === "closed") {
          if (this.lastSpeaking) {
            this.lastSpeaking = false;
            useCollabStore.getState().setVoiceState({ speaking: false });
            this.getCollab()?.sendVoiceState(this.muted, false, this.listenOnly);
          }
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          sum += data[i] ?? 0;
        }
        const avg = sum / data.length;
        const speaking = avg > 18;
        if (speaking !== this.lastSpeaking) {
          this.lastSpeaking = speaking;
          useCollabStore.getState().setVoiceState({ speaking });
          this.getCollab()?.sendVoiceState(this.muted, speaking, this.listenOnly);
        }
      }, 120);
    } catch {
      // VAD optional
    }
  }

  private destroyPeer(peerId: string) {
    const slot = this.peers.get(peerId);
    if (!slot) return;
    this.peers.delete(peerId);

    if (slot.audioEl) {
      slot.audioEl.pause();
      slot.audioEl.srcObject = null;
      slot.audioEl.remove();
      slot.audioEl = null;
    }
    try {
      slot.pc.getReceivers().forEach((r) => {
        try {
          r.track?.stop();
        } catch {
          // Ignore
        }
      });
      slot.pc.close();
    } catch {
      // Ignore
    }
  }

  leave(notifyServer = true) {
    const wasJoined = this.joined;
    this.joined = false;
    this.muted = true;
    this.listenOnly = false;
    this.lastSpeaking = false;

    if (this.vadInterval) {
      clearInterval(this.vadInterval);
      this.vadInterval = null;
    }
    if (this.audioCtx) {
      if (this.audioCtx.state !== "closed") {
        void this.audioCtx.close().catch(() => undefined);
      }
      this.audioCtx = null;
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    for (const peerId of Array.from(this.peers.keys())) {
      this.destroyPeer(peerId);
    }

    useCollabStore.getState().setVoiceState({
      inVoice: false,
      muted: true,
      speaking: false,
      listenOnly: false,
      autoplayBlocked: false,
    });

    if (wasJoined && notifyServer) {
      this.getCollab()?.sendVoiceLeave();
    }
  }
}
