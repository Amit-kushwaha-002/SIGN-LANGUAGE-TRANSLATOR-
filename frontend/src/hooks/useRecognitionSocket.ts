import { useCallback, useEffect, useRef, useState } from 'react';
import { getWebSocketUrl } from '../services/api';
import type { HandPayload, ModelsStatusResponse, PredictionResult } from '../types';

export type SocketState = 'disconnected' | 'connecting' | 'connected';

export function useRecognitionSocket(onPrediction?: (pred: PredictionResult) => void) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const onPredictionRef = useRef(onPrediction);
  onPredictionRef.current = onPrediction;

  const [socketState, setSocketState] = useState<SocketState>('disconnected');
  const [modelsStatus, setModelsStatus] = useState<ModelsStatusResponse | null>(null);
  const [lastPrediction, setLastPrediction] = useState<PredictionResult | null>(null);

  const connect = useCallback(() => {
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    setSocketState('connecting');
    const ws = new WebSocket(getWebSocketUrl('/ws/recognition'));
    wsRef.current = ws;

    ws.onopen = () => {
      setSocketState('connected');
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'status' && msg.models) {
          setModelsStatus(msg.models as ModelsStatusResponse);
        } else if (msg.type === 'prediction') {
          const pred = msg as PredictionResult;
          setLastPrediction(pred);
          onPredictionRef.current?.(pred);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onclose = () => {
      setSocketState('disconnected');
      wsRef.current = null;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, 3000);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect]);

  const sendStaticLandmarks = useCallback(
    (hands: HandPayload[], confidenceThreshold: number, cooldownMs: number) => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) return;
      wsRef.current.send(
        JSON.stringify({
          type: 'static',
          hands,
          confidence_threshold: confidenceThreshold,
          cooldown_ms: cooldownMs,
          use_smoothing: true,
        }),
      );
    },
    [],
  );

  const sendDynamicSequence = useCallback(
    (frames: HandPayload[][], confidenceThreshold: number) => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) return;
      wsRef.current.send(
        JSON.stringify({
          type: 'dynamic',
          frames,
          confidence_threshold: confidenceThreshold,
        }),
      );
    },
    [],
  );

  const resetSmoother = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'reset' }));
    }
  }, []);

  return {
    socketState,
    modelsStatus,
    lastPrediction,
    sendStaticLandmarks,
    sendDynamicSequence,
    resetSmoother,
  };
}
