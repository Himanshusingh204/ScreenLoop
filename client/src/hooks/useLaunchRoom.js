// useLaunchRoom.js — create a watch room with a fresh encryption key and go there as its host
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateRoomId, generateRoomKey } from '../utils';

export function useLaunchRoom() {
  const navigate = useNavigate();
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState('');

  const launch = useCallback(async (pin = '') => {
    setLaunching(true);
    setError('');
    try {
      const roomId = generateRoomId();
      const key = await generateRoomKey();
      if (pin) sessionStorage.setItem(`room-pin-${roomId}`, pin);
      navigate(`/room/${roomId}?host=true${key ? `#${key}` : ''}`);
    } catch (err) {
      console.error('[launch]', err);
      setError(window.isSecureContext
        ? 'The room could not be created. Reload the page and try again.'
        : 'Rooms need a secure connection. Open this site with https:// and try again.');
      setLaunching(false);
    }
  }, [navigate]);

  return { launch, launching, error };
}
