// CaptionsLayer.jsx — opt-in, on-device live captions + recap over the video stage.
import React, { useMemo, useState } from 'react';
import { ClosedCaptioning, DownloadSimple } from '../icons';
import { useLiveCaptions } from '../../hooks/useLiveCaptions';
import { buildRecap, toMarkdown } from '../../ai/recap';

export function CaptionsLayer({ stream }) {
  const [on, setOn] = useState(false);
  const [translate, setTranslate] = useState(false);
  const { status, progress, captions, error } = useLiveCaptions(stream, { enabled: on, translate });
  const last = captions[captions.length - 1];

  const download = () => {
    const md = toMarkdown(buildRecap(captions));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
    a.download = 'screenloop-recap.md';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const hasRecap = useMemo(() => captions.length > 0, [captions]);

  const note =
    status === 'unsupported' ? 'Captions need a newer browser (WebAssembly + Web Workers).'
    : status === 'loading' ? `Loading on-device caption model… ${progress}%`
    : status === 'error' ? `Captions stopped: ${error}`
    : status === 'ready' && !last ? 'Listening… (audio stays on your device)'
    : '';

  return (
    <>
      <div className="stage-tools">
        <button
          type="button"
          className="stage-chip"
          aria-pressed={on}
          aria-label="Toggle live captions"
          title="On-device live captions (nothing is uploaded)"
          onClick={() => setOn((v) => !v)}
        >
          <ClosedCaptioning size={18} weight={on ? 'fill' : 'regular'} /> CC
        </button>
        {on && (
          <label className="stage-chip">
            <input type="checkbox" checked={translate} onChange={(e) => setTranslate(e.target.checked)} />
            Translate to English
          </label>
        )}
        {hasRecap && (
          <button type="button" className="stage-chip" onClick={download} title="Download a recap made on this device">
            <DownloadSimple size={18} /> Recap
          </button>
        )}
      </div>

      {on && (last || note) && (
        <div
          role="status"
          data-testid="captions"
          aria-live="polite"
          className="captions"
        >
          {status === 'ready' && last ? last.text : note}
        </div>
      )}
    </>
  );
}
