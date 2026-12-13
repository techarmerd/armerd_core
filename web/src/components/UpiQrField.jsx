import { useRef, useState } from 'react';
import { assetUrl } from '../api.js';
import { imageFileToDataUrl } from '../imageUpload.js';
import { ErrorBox } from './ui.jsx';

export default function UpiQrField({ url, canEdit = true, busy = false, error, onUpload, onRemove }) {
  const input = useRef(null);
  const [pickError, setPickError] = useState(null);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPickError(null);
    try {
      const dataUrl = await imageFileToDataUrl(file, { maxSide: 1000, type: 'image/png', quality: 1 });
      await onUpload?.(dataUrl);
    } catch (err) {
      setPickError(err.message);
    }
  };

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="spread">
        <div className="stack" style={{ gap: 2 }}>
          <span style={{ fontWeight: 600 }}>UPI payment scanner (QR)</span>
          <span className="small muted">Displayed above the payment options in POS whenever staff select UPI. PNG, JPEG or WebP.</span>
        </div>
        {canEdit && (
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn small" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? 'Saving…' : url ? 'Replace scanner' : 'Upload scanner'}
            </button>
            {url && onRemove && (
              <button type="button" className="btn small danger" disabled={busy} onClick={onRemove}>
                Remove
              </button>
            )}
          </div>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} aria-label="Choose UPI QR scanner image" />
      <ErrorBox error={pickError || error} />
      {url ? (
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          <img
            src={assetUrl(url)}
            alt="Venue UPI QR scanner"
            style={{ width: 120, height: 120, objectFit: 'contain', background: '#fff', padding: 6, borderRadius: 10, border: '1px solid var(--line)' }}
          />
          <span className="small muted">Active scanner shown to front-desk staff on POS when UPI is selected.</span>
        </div>
      ) : (
        <span className="small muted">No UPI scanner uploaded yet.</span>
      )}
    </div>
  );
}
