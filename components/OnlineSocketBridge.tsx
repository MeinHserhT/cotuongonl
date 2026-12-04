'use client';

import React, { useEffect, useMemo } from 'react';
import {
  useXiangqiSocket,
  type RemoteMoveHandler,
  type UseXiangqiSocketReturn
} from '@/hooks/useXiangqiSocket';

export interface OnlineSocketBridgeProps {
  enabled: boolean;
  onRemoteMove: RemoteMoveHandler;
  getAuthToken?: () => Promise<string | null>;
  authUid: string | null;
  onEloPersisted: () => void;
  onSync: (live: UseXiangqiSocketReturn) => void;
}

/**
 * Lazily loaded host component for useXiangqiSocket so multiplayer WebSocket/HTTP
 * transport code is split out of the initial "/" bundle until online features are used.
 */
export const OnlineSocketBridge: React.FC<OnlineSocketBridgeProps> = React.memo(
  ({ enabled, onRemoteMove, getAuthToken, authUid, onEloPersisted, onSync }) => {
    const options = useMemo(
      () => ({
        getAuthToken,
        authUid,
        onEloPersisted
      }),
      [getAuthToken, authUid, onEloPersisted]
    );

    const socket = useXiangqiSocket(onRemoteMove, enabled, options);

    useEffect(() => {
      onSync(socket);
    }, [onSync, socket]);

    return null;
  }
);

OnlineSocketBridge.displayName = 'OnlineSocketBridge';
