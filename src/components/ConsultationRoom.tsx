import React, { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  Phone,
  Video,
  PhoneOff,
  Mic,
  MicOff,
  VideoOff,
  Send,
  X,
  MessageSquare,
} from 'lucide-react';
import type { ChatMessage } from '../types.ts';

interface ConsultationRoomProps {
  appointmentId: number;
  counterpartName: string;
  counterpartMeta: string;
  token: string;
  currentRole: 'patient' | 'doctor';
  onClose: () => void;
}

export const ConsultationRoom: React.FC<ConsultationRoomProps> = ({
  appointmentId,
  counterpartName,
  counterpartMeta,
  token,
  currentRole,
  onClose,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [connected, setConnected] = useState(false);
  const [callState, setCallState] = useState<'idle' | 'calling' | 'incoming' | 'active'>('idle');
  const [callType, setCallType] = useState<'voice' | 'video'>('video');
  const [incomingFrom, setIncomingFrom] = useState('');
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pendingOfferRef = useRef<{ sdp: RTCSessionDescriptionInit; callType: 'voice' | 'video' } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch(`/api/appointments/${appointmentId}/messages`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      })
      .catch(() => {});

    const socket = io({
      auth: { token },
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('appointment:join', { appointmentId });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('chat:message', (msg: ChatMessage) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    });

    socket.on('call:incoming', (payload: { callType: 'voice' | 'video'; fromName: string }) => {
      setCallType(payload.callType);
      setIncomingFrom(payload.fromName);
      setCallState('incoming');
    });

    socket.on('call:offer', async (payload: { sdp: RTCSessionDescriptionInit; callType: 'voice' | 'video'; fromName: string }) => {
      pendingOfferRef.current = { sdp: payload.sdp, callType: payload.callType };
      setCallType(payload.callType);
      setIncomingFrom(payload.fromName);
      setCallState('incoming');
    });

    socket.on('call:answer', async (payload: { sdp: RTCSessionDescriptionInit }) => {
      if (pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        setCallState('active');
      }
    });

    socket.on('call:ice-candidate', async (payload: { candidate: RTCIceCandidateInit }) => {
      if (pcRef.current && payload.candidate) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch {
          // Ignore stale ICE candidates
        }
      }
    });

    socket.on('call:end', () => {
      cleanupMedia();
      setCallState('idle');
    });

    return () => {
      cleanupMedia();
      socket.disconnect();
    };
  }, [appointmentId, token]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function cleanupMedia() {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
  }

  async function initPeerConnection(mode: 'voice' | 'video'): Promise<RTCPeerConnection> {
    setMediaNotice(null);
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    pcRef.current = pc;

    pc.onicecandidate = (e) => {
      if (e.candidate && socketRef.current) {
        socketRef.current.emit('call:ice-candidate', {
          appointmentId,
          candidate: e.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (e) => {
      if (remoteVideoRef.current && e.streams[0]) {
        remoteVideoRef.current.srcObject = e.streams[0];
      }
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === 'video',
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    } catch {
      setMediaNotice(
        'Camera/microphone permission unavailable in this browser session — signaling channel remains active.'
      );
    }

    return pc;
  }

  async function startCall(mode: 'voice' | 'video') {
    setCallType(mode);
    setCallState('calling');
    const pc = await initPeerConnection(mode);
    socketRef.current?.emit('call:ring', { appointmentId, callType: mode });
    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: mode === 'video',
    });
    await pc.setLocalDescription(offer);
    socketRef.current?.emit('call:offer', {
      appointmentId,
      sdp: offer,
      callType: mode,
    });
  }

  async function acceptIncomingCall() {
    const mode = pendingOfferRef.current?.callType || callType;
    const pc = await initPeerConnection(mode);
    if (pendingOfferRef.current?.sdp) {
      await pc.setRemoteDescription(new RTCSessionDescription(pendingOfferRef.current.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socketRef.current?.emit('call:answer', { appointmentId, sdp: answer });
    }
    setCallState('active');
  }

  function endCall() {
    socketRef.current?.emit('call:end', { appointmentId });
    cleanupMedia();
    setCallState('idle');
  }

  function toggleMute() {
    const tracks = localStreamRef.current?.getAudioTracks() || [];
    tracks.forEach((t) => {
      t.enabled = micMuted;
    });
    setMicMuted(!micMuted);
  }

  function toggleCam() {
    const tracks = localStreamRef.current?.getVideoTracks() || [];
    tracks.forEach((t) => {
      t.enabled = camOff;
    });
    setCamOff(!camOff);
  }

  function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !socketRef.current) return;
    socketRef.current.emit('chat:send', {
      appointmentId,
      text: clean,
      clientMsgId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    });
    setText('');
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl h-[82vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono-tabular">Consultation #{appointmentId}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-600' : 'bg-amber-500'}`}
                />
                {connected ? 'Socket Connected' : 'Connecting...'}
              </span>
            </div>
            <h3 className="text-lg font-semibold text-slate-900 truncate">{counterpartName}</h3>
            <p className="text-xs text-slate-500 truncate">{counterpartMeta}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {callState === 'idle' && (
              <>
                <button
                  type="button"
                  onClick={() => startCall('voice')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Voice Call
                </button>
                <button
                  type="button"
                  onClick={() => startCall('video')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5" />
                  Video Call
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close consultation room"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* WebRTC Call Stage */}
        {callState !== 'idle' && (
          <div className="bg-slate-950 text-white px-6 py-4 border-b border-slate-800">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4 w-full">
                {callType === 'video' && (
                  <div className="flex items-center gap-3">
                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className="w-48 h-32 bg-slate-900 rounded-lg border border-slate-800 object-cover"
                    />
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-28 h-20 bg-slate-900 rounded-lg border border-slate-700 object-cover"
                    />
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium">
                    {callState === 'incoming'
                      ? `Incoming ${callType} call from ${incomingFrom}`
                      : callState === 'calling'
                        ? `Calling ${counterpartName} (${callType})...`
                        : `Active WebRTC ${callType} session with ${counterpartName}`}
                  </p>
                  {mediaNotice && <p className="text-xs text-amber-300 mt-1">{mediaNotice}</p>}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {callState === 'incoming' ? (
                  <button
                    type="button"
                    onClick={acceptIncomingCall}
                    className="px-4 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                  >
                    Accept Call
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700"
                      title={micMuted ? 'Unmute' : 'Mute'}
                    >
                      {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                    {callType === 'video' && (
                      <button
                        type="button"
                        onClick={toggleCam}
                        className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700"
                        title={camOff ? 'Turn camera on' : 'Turn camera off'}
                      >
                        {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={endCall}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  End
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#F8FAFC]">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 py-12">
              <MessageSquare className="w-8 h-8 text-slate-400 mb-3" />
              <p className="text-sm font-medium text-slate-700">No messages yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Start a real-time chat or initiate a WebRTC voice/video call for this confirmed appointment.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isSelf = m.sender_role === currentRole;
              return (
                <div key={m.id} className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}>
                  <div className="text-[11px] text-slate-500 mb-1 px-1">
                    {m.sender_name} · <span className="font-mono-tabular">{m.sent_at.slice(11, 16)}</span>
                  </div>
                  <div
                    className={`max-w-lg px-4 py-2.5 rounded-xl text-sm leading-relaxed ${
                      isSelf
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    {m.message_text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <form onSubmit={sendMessage} className="p-4 bg-white border-t border-slate-200 flex items-center gap-3">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a clinical note or message..."
            className="flex-1 px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
};
