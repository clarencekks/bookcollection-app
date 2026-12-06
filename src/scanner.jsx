import React, { useEffect, useRef, useState } from 'react';
import { normalizeIsbn } from './isbn.js';

export function Scanner({ onScan, onCancel }) {
  const video = useRef(null);
  const callback = useRef(onScan);
  callback.current = onScan;
  const [message, setMessage] = useState('正在開啟相機…');

  useEffect(() => {
    const preview = video.current;
    let stream;
    let controls;
    let closed = false;

    function release() {
      controls?.stop();
      stream?.getTracks().forEach(track => track.stop());
    }

    async function open() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera unavailable');
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (closed) return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (closed) return release();
        const reader = new BrowserMultiFormatReader();
        controls = await reader.decodeFromStream(stream, preview, (result, _error, scanControls) => {
          if (closed || !result) return;
          const isbn = normalizeIsbn(result.getText());
          if (!isbn) {
            setMessage('請對準書本封底的 ISBN 條碼。');
            return;
          }
          closed = true;
          controls = scanControls;
          release();
          callback.current(isbn);
        });
        if (closed) release();
        else setMessage('請對準書本封底的 ISBN 條碼。');
      } catch {
        release();
        if (!closed) setMessage('相機無法使用。請允許相機權限，或改用手動輸入。');
      }
    }

    void open();
    return () => {
      closed = true;
      release();
    };
  }, []);

  return <section className="scanner" aria-label="ISBN 條碼掃描">
    <video ref={video} muted playsInline />
    <p role="status">{message}</p>
    <button type="button" onClick={onCancel}>關閉相機</button>
  </section>;
}
