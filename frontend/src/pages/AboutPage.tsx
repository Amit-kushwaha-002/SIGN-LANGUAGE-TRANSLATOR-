import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../services/api';
import type { ModelsStatusResponse } from '../types';

export function AboutPage() {
  const [models, setModels] = useState<ModelsStatusResponse | null>(null);

  useEffect(() => {
    void api.getModelsStatus().then(setModels).catch(() => setModels(null));
  }, []);

  return (
    <div className="max-w-4xl space-y-5">
      <section className="border border-border rounded-lg bg-surface p-6 space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">
          SignBridge AI — Real-Time Indian Sign Language Translator
        </h2>
        <p className="text-sm text-text-secondary leading-relaxed">
          SignBridge AI is a full-stack accessibility engineering platform built to support two-way
          communication between Indian Sign Language (ISL) users and non-signers through real-time
          landmark tracking, modular static and temporal ML pipelines, speech synthesis, voice
          recognition, and verified ISL educational resources.
        </p>
      </section>

      <section className="border border-border rounded-lg bg-surface p-6 space-y-4">
        <h3 className="text-sm font-semibold text-text-primary">
          Live AI Model &amp; Dataset Inspection
        </h3>
        <div className="grid md:grid-cols-2 gap-4 text-xs">
          <div className="border border-border rounded-md p-4 bg-canvas space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-text-primary">Static ISL Classifier</span>
              <StatusBadge tone={models?.static.available ? 'success' : 'warning'}>
                {models?.static.available ? 'Loaded' : 'Not Trained'}
              </StatusBadge>
            </div>
            <p className="text-text-secondary">
              Feature vector: 128-dim handedness-aware normalized coordinates (2 hands × 21
              landmarks × 3 + presence flags).
            </p>
            {models?.static.available && models.static.metrics ? (
              <div className="space-y-1 font-mono text-[11px]">
                <div>Architecture: {models.static.architecture}</div>
                <div>Classes: {models.static.labels.length}</div>
                <div>
                  Held-out Accuracy: {Math.round(models.static.metrics.accuracy * 100)}% (F1:{' '}
                  {Math.round(models.static.metrics.f1_weighted * 100)}%)
                </div>
              </div>
            ) : (
              <p className="text-text-secondary">{models?.static.message}</p>
            )}
          </div>

          <div className="border border-border rounded-md p-4 bg-canvas space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-text-primary">Dynamic ISL Classifier</span>
              <StatusBadge tone={models?.dynamic.available ? 'success' : 'warning'}>
                {models?.dynamic.available ? 'Loaded' : 'Not Trained'}
              </StatusBadge>
            </div>
            <p className="text-text-secondary">
              Temporal sequence model (LSTM/GRU) processing 30–60 frame hand landmark sequences for
              isolated ISL words.
            </p>
            {models?.dynamic.available && models.dynamic.metrics ? (
              <div className="space-y-1 font-mono text-[11px]">
                <div>Architecture: {models.dynamic.architecture}</div>
                <div>Classes: {models.dynamic.labels.length}</div>
                <div>
                  Held-out Accuracy: {Math.round(models.dynamic.metrics.accuracy * 100)}% (F1:{' '}
                  {Math.round(models.dynamic.metrics.f1_weighted * 100)}%)
                </div>
              </div>
            ) : (
              <p className="text-text-secondary">{models?.dynamic.message}</p>
            )}
          </div>
        </div>
      </section>

      <section className="border border-border rounded-lg bg-surface p-6 space-y-2 text-xs text-text-secondary leading-relaxed">
        <h3 className="text-sm font-semibold text-text-primary">
          Engineering Integrity &amp; ISL Principles
        </h3>
        <ul className="list-disc list-inside space-y-1.5">
          <li>
            ISL alphabets frequently use two-handed gestures; American Sign Language (ASL) datasets
            are never substituted for ISL.
          </li>
          <li>
            No fake predictions, synthetic accuracy numbers, or mock history records are generated.
          </li>
          <li>
            Word-by-word Text/Voice-to-Sign playback is explicitly distinguished from full natural
            ISL syntactic translation.
          </li>
        </ul>
      </section>
    </div>
  );
}
