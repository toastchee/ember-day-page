import { useEffect, useState } from 'react';
import { photoViewUrl } from '../api';

// Renders a photo from its S3 key, fetching a fresh signed view URL on mount.
// Shows a warm placeholder while loading (or if the fetch fails).
export default function PhotoThumb({ photoKey, size = 34, radius = 8, onClick, style }) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let alive = true;
    setUrl('');
    if (photoKey) photoViewUrl(photoKey).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [photoKey]);

  return (
    <div
      onClick={onClick}
      style={{
        width: size, height: size, borderRadius: radius, flex: 'none',
        overflow: 'hidden', background: '#f0e7d6',
        cursor: onClick ? 'pointer' : 'default', ...style,
      }}
    >
      {url && <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
    </div>
  );
}
