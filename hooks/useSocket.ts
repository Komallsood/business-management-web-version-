import { useEffect, useRef } from 'react';
import { getSocket, disconnectSocket } from '@/lib/socket';
import { useAuth } from '@/contexts/AuthContext';

export function useSocket(event: string, callback: (data: any) => void) {
  const { user } = useAuth();
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!user) return;

    const socket = getSocket(user.id, user.role);
    if (!socket) return;

    const handler = (data: any) => {
      callbackRef.current(data);
    };

    socket.on(event, handler);

    return () => {
      socket.off(event, handler);
    };
  }, [user, event]);

  useEffect(() => {
    return () => {
      if (!user) {
        disconnectSocket();
      }
    };
  }, [user]);
}
