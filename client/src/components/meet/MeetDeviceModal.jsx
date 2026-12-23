import React, { useEffect } from 'react';

export default function MeetDeviceModal({ devices, currentCamera, currentMic, onSwitch, error, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const field = (label, kind, list, value) => (
    <div className="meet-device-modal-field">
      <label htmlFor={`device-${kind}`}>{label}</label>
      <select id={`device-${kind}`} value={value || ''} onChange={(e) => onSwitch(kind, e.target.value)} disabled={!list.length}>
        {!value && <option value="">{list.length ? 'Choose…' : 'None found'}</option>}
        {list.map((d, i) => (
          <option key={d.deviceId} value={d.deviceId}>{d.label || `${label} ${i + 1}`}</option>
        ))}
      </select>
    </div>
  );

  return (
    <>
      <div className="meet-drawer-overlay" onClick={onClose} />
      <div className="meet-device-modal" role="dialog" aria-modal="true" aria-labelledby="device-title">
        <div className="meet-device-modal-header">
          <h2 id="device-title">Settings</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close settings" autoFocus>✕</button>
        </div>
        {field('Camera', 'video', devices.cameras, currentCamera)}
        {field('Microphone', 'audio', devices.mics, currentMic)}
        {error && <p className="meet-inline-error" role="alert">{error}</p>}
        <button className="btn btn-secondary btn-md meet-device-modal-close" onClick={onClose}>
          Done
        </button>
      </div>
    </>
  );
}
