import { useRef } from 'react';
import { assetUrl } from '../api.js';
import { useClubApi } from '../clubApi.js';
import { useApi, ErrorBox, useAction, useToast } from './ui.jsx';

const MAX_SIDE = 1400;

// Shrinks a photo in the browser before upload (max 1400px, JPEG) so phone photos don't cost the club bandwidth.
function toDataUrl(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file couldn’t be read as a photo.')); };
    img.src = url;
  });
}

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
      for (const f of files) await capi.post(`/products/${productId}/images`, { dataUrl: await toDataUrl(f) });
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
