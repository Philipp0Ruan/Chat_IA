import React, { useEffect, useState } from 'react';

export const PRESETS = [
  { id: 'default', label: 'Padrão', css: '#f5f7fb' },
  { id: 'gradient-purple', label: 'Roxo', css: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
  { id: 'gradient-blue', label: 'Azul', css: 'linear-gradient(135deg, #4f8bff 0%, #1f3bd6 100%)' },
  { id: 'gradient-sunset', label: 'Pôr do sol', css: 'linear-gradient(135deg, #ff9966 0%, #ff5e62 100%)' },
  { id: 'gradient-mint', label: 'Menta', css: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' },
  { id: 'gradient-night', label: 'Noite', css: 'linear-gradient(135deg, #0f2027 0%, #2c5364 100%)' },
];

export const STORAGE_KEY = 'authBackground';

export const readStoredBackground = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { type: 'preset', value: 'default' };
    const parsed = JSON.parse(raw);
    if (!parsed?.type) return { type: 'preset', value: 'default' };
    return parsed;
  } catch {
    return { type: 'preset', value: 'default' };
  }
};

export const writeStoredBackground = (bg) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bg));
    window.dispatchEvent(new Event('authBackground:change'));
  } catch {}
};

const isVideoSrc = (src) => /\.(mp4|webm|ogg|mov)(\?|$)/i.test(src || '');

const SAFE_URL_RE = /^(https?:|data:image\/[a-z0-9.+-]+;base64,|data:video\/[a-z0-9.+-]+;base64,)/i;

const isSafeUrl = (src) => typeof src === 'string' && SAFE_URL_RE.test(src.trim());

const cssEscapeUrl = (src) =>
  String(src).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '');

const AuthBackground = () => {
  const [bg, setBg] = useState(readStoredBackground);

  useEffect(() => {
    const onChange = () => setBg(readStoredBackground());
    window.addEventListener('authBackground:change', onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener('authBackground:change', onChange);
      window.removeEventListener('storage', onChange);
    };
  }, []);

  if (bg.type === 'preset') {
    const preset = PRESETS.find((p) => p.id === bg.value) || PRESETS[0];
    return <div className="auth-bg" style={{ background: preset.css }} />;
  }

  if (bg.type === 'image' && isSafeUrl(bg.value)) {
    return (
      <div
        className="auth-bg auth-bg-image"
        style={{ backgroundImage: `url("${cssEscapeUrl(bg.value)}")` }}
      />
    );
  }

  if (bg.type === 'video' && isSafeUrl(bg.value)) {
    return (
      <div className="auth-bg">
        <video className="auth-bg-video" src={bg.value} autoPlay loop muted playsInline />
      </div>
    );
  }

  if (bg.type === 'url' && isSafeUrl(bg.value)) {
    if (isVideoSrc(bg.value)) {
      return (
        <div className="auth-bg">
          <video className="auth-bg-video" src={bg.value} autoPlay loop muted playsInline />
        </div>
      );
    }
    return (
      <div
        className="auth-bg auth-bg-image"
        style={{ backgroundImage: `url("${cssEscapeUrl(bg.value)}")` }}
      />
    );
  }

  return <div className="auth-bg" style={{ background: PRESETS[0].css }} />;
};

export default AuthBackground;
