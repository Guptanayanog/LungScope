import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { ImageOff } from 'lucide-react';

export default function AuthImage({ src, alt, className = '', style = {} }) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let url = null;
    setError(false);

    async function fetchProtectedImage() {
      try {
        const res = await api.get(src, { responseType: 'blob' });
        if (!active) return;
        url = URL.createObjectURL(res.data);
        setObjectUrl(url);
      } catch (_err) {
        if (active) setError(true);
      }
    }

    if (src) fetchProtectedImage();

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);

  if (error) {
    return (
      <div className={`flex flex-col items-center justify-center bg-slate-900 text-slate-400 ${className}`}>
        <ImageOff className="w-8 h-8 mb-2" />
        <span className="text-xs">Preview unavailable (e.g. DICOM raw source)</span>
      </div>
    );
  }

  if (!objectUrl) {
    return <div className={`animate-pulse bg-slate-800 ${className}`} />;
  }

  return <img src={objectUrl} alt={alt} className={className} style={style} />;
}
