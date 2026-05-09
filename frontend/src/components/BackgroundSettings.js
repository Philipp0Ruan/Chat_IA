import React, { useState } from 'react';
import api from '../services/api';
import { PRESETS, readStoredBackground, writeStoredBackground } from './AuthBackground';

const BackgroundSettings = ({ open, onClose, syncToServer = false }) => {
  const [current, setCurrent] = useState(readStoredBackground);
  const [url, setUrl] = useState(() => {
    const stored = readStoredBackground();
    return stored.type === 'url' ? stored.value : '';
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const apply = async (next, { localOnly = false } = {}) => {
    setError('');
    writeStoredBackground(next);
    setCurrent(next);
    if (syncToServer && !localOnly) {
      setSaving(true);
      try {
        await api.patch('/auth/me/background', {
          bg_type: next.type,
          bg_value: next.value,
        });
      } catch (err) {
        setError('Salvo neste navegador, mas não consegui sincronizar com o servidor.');
      } finally {
        setSaving(false);
      }
    }
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('Arquivo muito grande (máx. 4 MB).');
      return;
    }
    if (!/^image\//.test(file.type)) {
      setError('Apenas imagens/GIFs no upload. Para vídeo, use o campo URL.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      apply({ type: 'image', value: reader.result }, { localOnly: true });
    };
    reader.readAsDataURL(file);
  };

  const handleUrl = (e) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError('Informe uma URL.');
      return;
    }
    if (!/^https?:\/\//i.test(trimmed)) {
      setError('Use uma URL http(s) válida.');
      return;
    }
    apply({ type: 'url', value: trimmed });
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card bg-settings-card">
        <h3 className="modal-title">Personalizar fundo</h3>

        <section className="bg-section">
          <h4>Galeria</h4>
          <div className="bg-presets">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`bg-preset${current.type === 'preset' && current.value === p.id ? ' active' : ''}`}
                style={{ background: p.css }}
                onClick={() => apply({ type: 'preset', value: p.id })}
                title={p.label}
              >
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="bg-section">
          <h4>URL (imagem, GIF ou vídeo)</h4>
          <form className="bg-url-row" onSubmit={handleUrl}>
            <input
              type="text"
              placeholder="https://exemplo.com/imagem.jpg"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <button type="submit" className="primary-button bg-apply-btn">Aplicar</button>
          </form>
          <p className="bg-hint">Sincroniza entre dispositivos quando você está logado.</p>
        </section>

        <section className="bg-section">
          <h4>Upload do computador</h4>
          <label className="bg-upload">
            <input type="file" accept="image/*" onChange={handleFile} />
            <span className="secondary-button bg-upload-btn">Escolher arquivo...</span>
          </label>
          <p className="bg-hint">Apenas imagens/GIFs. Salvo só neste navegador (não sincroniza).</p>
        </section>

        {error && <div className="form-error">{error}</div>}
        {saving && <div className="bg-hint">Sincronizando com o servidor...</div>}

        <div className="bg-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => apply({ type: 'preset', value: 'default' })}
          >
            Restaurar padrão
          </button>
          <button type="button" className="modal-button" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

export default BackgroundSettings;
