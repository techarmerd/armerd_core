import { useRef } from 'react';
import { assetUrl } from '../api.js';
import { imageFileToDataUrl } from '../imageUpload.js';
import { useClubApi } from '../clubApi.js';
import { useApi, ErrorBox, useAction, useToast } from './ui.jsx';

// The product's real photos. The first one is what players see in the shop; without any, the shop shows an illustration.
export default function ProductPhotos({ clubId, productId }) {
  const capi = useClubApi();
  const { data, reload } = useApi(`/clubs/${clubId}/products/${productId}`);
  const act = useAction();
  const [toast, showToast] = useToast();
  const input = useRef(null);
  const images = data?.images || [];

  const upload = (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    act.run(async () => {
      for (const f of files) await capi.post(`/products/${productId}/images`, { dataUrl: await imageFileToDataUrl(f) });
      showToast(files.length === 1 ? 'Photo added' : `${files.length} photos added`);
      await reload();
    });
  };

  return (
    <section className="card pad stack">
      <div className="spread"><h2>Photos</h2><button className="btn small" disabled={act.busy || images.length >= 8} onClick={() => input.current?.click()}>{act.busy ? 'Uploading…' : 'Add photos'}</button></div>
      <span className="muted small">The first photo shows in the shop and on the product page. Up to 8 photos; JPEG, PNG or WebP.</span>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={upload} aria-label="Choose photos" />
      <ErrorBox error={act.error} />
      {images.length === 0 && <span className="muted">No photos yet. Players see an illustration until you add one.</span>}
      <div className="photo-grid">
        {images.map((im, i) => (
          <div key={im.id} className="photo">
            <img src={assetUrl(im.url)} alt={`Product photo ${i + 1}`} loading="lazy" />
            {i === 0 ? <span className="photo-tag">Main</span> : <button type="button" className="photo-btn" disabled={act.busy} onClick={() => act.run(async () => { await capi.post(`/products/${productId}/images/${im.id}/primary`, {}); await reload(); })}>Make main</button>}
            <button type="button" className="photo-x" aria-label="Remove photo" disabled={act.busy} onClick={() => act.run(async () => { await capi.del(`/products/${productId}/images/${im.id}`); await reload(); })}>✕</button>
          </div>
        ))}
      </div>
      {toast}
    </section>
  );
}
