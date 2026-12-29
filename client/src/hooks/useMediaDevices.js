import { useState, useRef, useCallback, useEffect } from 'react';

// Stand-ins for a missing camera or microphone. Every call then always carries one audio and one video track, so a
// person without devices still receives everyone else, and screen share / a later-granted camera is a plain track swap.
function placeholderTrack(kind) {
  let track;
  if (kind === 'video') {
    const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
    canvas.getContext('2d').fillRect(0, 0, 320, 180);
    [track] = canvas.captureStream(1).getVideoTracks();
  } else {
    [track] = new AudioContext().createMediaStreamDestination().stream.getAudioTracks();
  }
  track.enabled = false;
  track.placeholder = true;
  return track;
}

const constraint = (deviceId) => (deviceId ? { deviceId: { exact: deviceId } } : true);

/** Camera and mic together (one prompt); if that fails, each on its own, so one missing device doesn't cost the other. */
async function capture(cameraId, micId) {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return {};
  try {
    const s = await md.getUserMedia({ video: constraint(cameraId), audio: constraint(micId) });
    return { video: s.getVideoTracks()[0], audio: s.getAudioTracks()[0] };
  } catch (err) {
    console.warn('[useMediaDevices] camera+mic failed, trying each separately:', err.name);
    const one = (c, kind) => md.getUserMedia(c).then((s) => s.getTracks().find((t) => t.kind === kind)).catch(() => undefined);
    return { audio: await one({ audio: constraint(micId) }, 'audio'), video: await one({ video: constraint(cameraId) }, 'video') };
  }
}

export function useMediaDevices() {
  const [localStream, setLocalStream] = useState(null);
  const [devices, setDevices] = useState({ cameras: [], mics: [] });
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [selectedCamera, setSelectedCamera] = useState('');
  const [selectedMic, setSelectedMic] = useState('');
  const streamRef = useRef(null);
  // What the user wants, also before any device is open (muting in the lobby must hold after joining)
  const wantRef = useRef({ audio: true, video: true });

  const enumerateDevices = useCallback(async () => {
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      setDevices({
        cameras: devs.filter((d) => d.kind === 'videoinput' && d.deviceId),
        mics: devs.filter((d) => d.kind === 'audioinput' && d.deviceId),
      });
    } catch (err) {
      console.warn('[useMediaDevices] enumerate error:', err);
    }
  }, []);

  const publish = useCallback((video, audio) => {
    const stream = new MediaStream([video, audio]);
    streamRef.current = stream;
    setLocalStream(stream);
    setCameraOn(!video.placeholder && video.enabled);
    setMicOn(!audio.placeholder && audio.enabled);
  }, []);

  /** Open camera and mic. Always resolves; `real` says which devices were actually opened. */
  const startStream = useCallback(async (cameraId, micId) => {
    const got = await capture(cameraId, micId);
    for (const kind of ['audio', 'video']) if (got[kind]) got[kind].enabled = wantRef.current[kind];
    streamRef.current?.getTracks().forEach((t) => t.stop());
    publish(got.video || placeholderTrack('video'), got.audio || placeholderTrack('audio'));
    await enumerateDevices();
    return { camera: !!got.video, mic: !!got.audio };
  }, [enumerateDevices, publish]);

  /** Replace one device. Returns the new track, or null when it could not be opened (the old one stays). */
  const switchDevice = useCallback(async (kind, deviceId) => {
    const old = streamRef.current?.getTracks().find((t) => t.kind === kind);
    // Phones open one camera at a time: free the old one first.
    const oneAtATime = kind === 'video' && !old?.placeholder && matchMedia('(pointer: coarse)').matches;
    if (oneAtATime) old?.stop();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ [kind]: constraint(deviceId) });
      const track = s.getTracks()[0];
      track.enabled = wantRef.current[kind];
      const other = streamRef.current?.getTracks().find((t) => t.kind !== kind) || placeholderTrack(kind === 'video' ? 'audio' : 'video');
      old?.stop();
      if (kind === 'video') publish(track, other);
      else publish(other, track);
      await enumerateDevices();
      return track;
    } catch (err) {
      console.warn(`[useMediaDevices] could not open ${kind}:`, err.name);
      // The old camera is already closed: show it as off, so the camera button opens it again
      if (oneAtATime) publish(placeholderTrack('video'), streamRef.current?.getAudioTracks()[0] || placeholderTrack('audio'));
      return null;
    }
  }, [enumerateDevices, publish]);

  /** Flip mic/camera. Returns { on, track }: `track` is set when a device was opened just now and must be sent to peers. */
  const toggle = useCallback(async (kind) => {
    const set = kind === 'video' ? setCameraOn : setMicOn;
    const track = streamRef.current?.getTracks().find((t) => t.kind === kind);
    if (track?.placeholder) {
      wantRef.current[kind] = true;
      const opened = await switchDevice(kind);
      return { on: !!opened, track: opened };
    }
    const on = !(track ? track.enabled : wantRef.current[kind]);
    wantRef.current[kind] = on;
    if (track) track.enabled = on;
    set(on);
    return { on, track: null };
  }, [switchDevice]);

  const toggleMic = useCallback(() => toggle('audio'), [toggle]);
  const toggleCamera = useCallback(() => toggle('video'), [toggle]);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLocalStream(null);
  }, []);

  useEffect(() => {
    enumerateDevices();
    const md = navigator.mediaDevices;
    md?.addEventListener?.('devicechange', enumerateDevices);
    return () => md?.removeEventListener?.('devicechange', enumerateDevices);
  }, [enumerateDevices]);

  return {
    localStream, devices, micOn, cameraOn,
    selectedCamera, setSelectedCamera,
    selectedMic, setSelectedMic,
    startStream, switchDevice, toggleMic, toggleCamera, stopStream,
  };
}
