/** A direct connection between two phones, with WebRTC. The main phone always starts it. */
import type { RtcPart } from '@mex-caller/protocol';

export interface DirectEvents {
  /** Passes a part of the handshake to the other phone. */
  onpart: (part: RtcPart) => void;
  onmessage: (value: unknown) => void;
  /** It opened, or stopped working for now. */
  onchange: () => void;
  /** It won't come back. */
  onfail: () => void;
  onstream?: (stream: MediaStream) => void;
}

export interface Direct {
  readonly isOpen: boolean;
  send(value: unknown): void;
  handle(part: RtcPart): void;
  /** Sends this picture, or nothing. */
  show(stream: MediaStream | null): void;
  close(): void;
}

export const canConnectDirectly = () => typeof RTCPeerConnection !== 'undefined';

/** Enough to aim the camera, and light for the phone that also reads the dice. */
const VIDEO: RTCRtpEncodingParameters = {
  maxBitrate: 800_000,
  maxFramerate: 15,
  scaleResolutionDownBy: 1.5,
};

export class DirectLink implements Direct {
  private readonly connection: RTCPeerConnection;
  private readonly channel: RTCDataChannel;
  private readonly events: DirectEvents;
  private handling = Promise.resolve();
  private sender: RTCRtpSender | null = null;
  private isClosed = false;

  constructor(role: 'main' | 'remote', stun: readonly string[], events: DirectEvents) {
    this.events = events;
    // Never a relay (`turn:`): the camera picture must not pass through a server.
    const urls = stun.filter((url) => url.startsWith('stun:'));
    const connection = new RTCPeerConnection({ iceServers: urls.length ? [{ urls }] : [] });
    this.connection = connection;
    this.channel = connection.createDataChannel('table', { negotiated: true, id: 0 });
    this.channel.onopen = () => this.changed();
    this.channel.onclose = () => this.fail();
    this.channel.onmessage = ({ data }) => {
      try {
        events.onmessage(JSON.parse(String(data)));
      } catch {
        // not from this app
      }
    };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'failed') this.fail();
      else this.changed();
    };
    connection.onicecandidate = ({ candidate }) => {
      if (!candidate) return;
      const { sdpMid, sdpMLineIndex, usernameFragment } = candidate;
      const part = { candidate: candidate.candidate, sdpMid, sdpMLineIndex, usernameFragment };
      events.onpart({ candidate: part });
    };
    connection.ontrack = ({ track }) => events.onstream?.(new MediaStream([track]));
    if (role === 'main') connection.onnegotiationneeded = () => void this.describe();
  }

  get isOpen(): boolean {
    return this.channel.readyState === 'open' && this.connection.connectionState === 'connected';
  }

  private changed() {
    if (!this.isClosed) this.events.onchange();
  }

  private fail() {
    if (this.isClosed) return;
    this.close();
    this.events.onfail();
  }

  /** Makes an offer, or an answer to the offer that came in. */
  private async describe() {
    try {
      await this.connection.setLocalDescription();
      const { type, sdp } = this.connection.localDescription ?? {};
      if (this.isClosed || !sdp || (type !== 'offer' && type !== 'answer')) return;
      this.events.onpart({ description: { type, sdp } });
    } catch {
      this.fail();
    }
  }

  handle({ description, candidate }: RtcPart): void {
    this.handling = this.handling.then(async () => {
      if (this.isClosed) return;
      try {
        if (description) {
          await this.connection.setRemoteDescription(description);
          if (description.type === 'offer') await this.describe();
        }
      } catch {
        this.fail();
        return;
      }
      // One address that doesn't work is no problem: there are more.
      if (candidate) await this.connection.addIceCandidate(candidate).catch(() => {});
    });
  }

  send(value: unknown): void {
    this.channel.send(JSON.stringify(value));
  }

  show(stream: MediaStream | null): void {
    if (this.isClosed) return;
    const track = stream?.getVideoTracks()[0] ?? null;
    if (this.sender) void this.sender.replaceTrack(track).catch(() => {});
    else if (track) {
      const options: RTCRtpTransceiverInit = { direction: 'sendonly', sendEncodings: [VIDEO] };
      this.sender = this.connection.addTransceiver(track, options).sender;
    }
  }

  close(): void {
    this.isClosed = true;
    this.connection.close();
  }
}
