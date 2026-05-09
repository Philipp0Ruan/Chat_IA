import React, { useState } from 'react';

export const REASONS = [
  { id: 'incorreto', label: 'Incorreto' },
  { id: 'lento', label: 'Lento' },
  { id: 'com_vies', label: 'Com viés' },
  { id: 'nao_foi_pedido', label: 'Não foi o que pedi' },
  { id: 'alucinou', label: 'Alucinou' },
  { id: 'incompleto', label: 'Incompleto' },
];

const FeedbackModal = ({ open, onClose, onSubmit, initialReasons = [], initialComment = '' }) => {
  const [reasons, setReasons] = useState(initialReasons);
  const [comment, setComment] = useState(initialComment);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const toggle = (id) => {
    setReasons((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({ reasons, comment: comment.trim() });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card feedback-card">
        <h3 className="modal-title">O que houve com a resposta?</h3>
        <p className="modal-text">Selecione um ou mais motivos:</p>

        <form onSubmit={handleSubmit}>
          <div className="feedback-reasons">
            {REASONS.map((r) => (
              <label key={r.id} className={`feedback-reason${reasons.includes(r.id) ? ' active' : ''}`}>
                <input
                  type="checkbox"
                  checked={reasons.includes(r.id)}
                  onChange={() => toggle(r.id)}
                />
                <span>{r.label}</span>
              </label>
            ))}
          </div>

          <textarea
            className="feedback-comment"
            placeholder="Comentário adicional (opcional)..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
          />

          <div className="bg-actions">
            <button type="button" className="secondary-button" onClick={onClose} disabled={submitting}>
              Cancelar
            </button>
            <button type="submit" className="modal-button" disabled={submitting}>
              {submitting ? 'Enviando...' : 'Enviar feedback'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FeedbackModal;
