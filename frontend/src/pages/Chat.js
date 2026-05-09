import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import BackgroundSettings from '../components/BackgroundSettings';
import FeedbackModal from '../components/FeedbackModal';

const formatErr = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return fallback;
};

const DEFAULT_MODEL_OPTION = {
  id: 'default',
  label: 'Padrão (definido no .env)',
  provider: 'Padrão',
};

const sideOf = (m) => (m.acao === 'P' ? 'user' : 'assistant');

const Chat = () => {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedModel, setSelectedModel] = useState(
    () => localStorage.getItem('selectedModel') || 'default',
  );
  const [models, setModels] = useState([DEFAULT_MODEL_OPTION]);
  const [bgOpen, setBgOpen] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('selectedModel', selectedModel);
  }, [selectedModel]);

  const loadModels = useCallback(async () => {
    try {
      const res = await api.get('/chat/models');
      const fromBackend = (res.data?.models || []).map((m) => ({
        id: m.id,
        label: m.label,
        provider: m.provider,
      }));
      setModels([DEFAULT_MODEL_OPTION, ...fromBackend]);
    } catch (err) {
      if (err?.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
      }
    }
  }, [navigate]);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      navigate('/login');
    }
  }, [navigate]);

  const loadConversations = useCallback(async () => {
    try {
      const res = await api.get('/chat/conversations');
      setConversations(res.data || []);
    } catch (err) {
      if (err?.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
      }
    }
  }, [navigate]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const openConversation = async (id) => {
    setError('');
    try {
      const res = await api.get(`/chat/conversations/${id}`);
      setActiveId(res.data.id);
      setMessages(res.data.messages || []);
    } catch (err) {
      setError(formatErr(err, 'Não foi possível abrir a conversa.'));
    }
  };

  const newConversation = () => {
    setActiveId(null);
    setMessages([]);
    setQuestion('');
    setError('');
  };

  const deleteConversation = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Excluir esta conversa?')) return;
    try {
      await api.delete(`/chat/conversations/${id}`);
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(formatErr(err, 'Erro ao excluir conversa.'));
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const text = question.trim();
    if (!text || loading) return;

    const optimisticUser = {
      id: `tmp-${Date.now()}`,
      acao: 'P',
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setQuestion('');
    setLoading(true);

    try {
      const url = activeId ? `/chat/ask?conversation_id=${activeId}` : '/chat/ask';
      const payload = { question: text };
      if (selectedModel && selectedModel !== 'default') payload.model = selectedModel;
      const res = await api.post(url, payload);
      const { conversation_id, title, user_message, assistant_message } = res.data;

      setActiveId(conversation_id);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        user_message,
        assistant_message,
      ]);
      setConversations((prev) => {
        const without = prev.filter((c) => c.id !== conversation_id);
        return [{ id: conversation_id, title, updated_at: new Date().toISOString() }, ...without];
      });
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setError(formatErr(err, 'Erro ao enviar a pergunta.'));
    } finally {
      setLoading(false);
    }
  };

  const sendFeedback = async (messageId, body) => {
    try {
      const res = await api.post(`/chat/messages/${messageId}/feedback`, body);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                feedback: res.data.feedback,
                feedback_reasons: res.data.reasons || [],
                feedback_comment: res.data.comment || null,
              }
            : m,
        ),
      );
    } catch (err) {
      setError(formatErr(err, 'Erro ao enviar feedback.'));
    }
  };

  const handleLike = (msg) => {
    if (msg.feedback === 1) {
      sendFeedback(msg.id, { feedback: 0, reasons: [], comment: '' });
    } else {
      sendFeedback(msg.id, { feedback: 1, reasons: [], comment: '' });
    }
  };

  const handleDislike = (msg) => {
    if (msg.feedback === -1) {
      sendFeedback(msg.id, { feedback: 0, reasons: [], comment: '' });
    } else {
      setFeedbackTarget(msg);
    }
  };

  const submitDislike = async ({ reasons, comment }) => {
    if (!feedbackTarget) return;
    await sendFeedback(feedbackTarget.id, { feedback: -1, reasons, comment });
    setFeedbackTarget(null);
  };

  return (
    <div className="chat-layout">
      <aside className="chat-sidebar">
        <button type="button" className="new-chat-button" onClick={newConversation}>
          + Novo chat
        </button>

        <div className="model-selector">
          <label htmlFor="model-select">Modelo</label>
          <select
            id="model-select"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
          >
            {Array.from(new Set(models.map((m) => m.provider))).map((group) => {
              const items = models.filter((m) => m.provider === group);
              if (!items.length) return null;
              return (
                <optgroup key={group} label={group}>
                  {items.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </div>

        <div className="conversations-list">
          {conversations.length === 0 && (
            <div className="empty-conversations">Sem conversas ainda.</div>
          )}
          {conversations.map((c) => (
            <div
              key={c.id}
              className={`conversation-item${c.id === activeId ? ' active' : ''}`}
              onClick={() => openConversation(c.id)}
            >
              <span className="conversation-title">{c.title || 'Conversa'}</span>
              <button
                type="button"
                className="conversation-delete"
                title="Excluir"
                onClick={(e) => deleteConversation(c.id, e)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="logout-button" onClick={() => setBgOpen(true)}>
          🎨 Personalizar fundo
        </button>
        <button type="button" className="logout-button" onClick={handleLogout}>
          Sair
        </button>
      </aside>
      <BackgroundSettings open={bgOpen} onClose={() => setBgOpen(false)} syncToServer />
      <FeedbackModal
        open={!!feedbackTarget}
        onClose={() => setFeedbackTarget(null)}
        onSubmit={submitDislike}
        initialReasons={feedbackTarget?.feedback_reasons || []}
        initialComment={feedbackTarget?.feedback_comment || ''}
      />

      <main className="chat-main">
        <header className="chat-header">
          <h2>{activeId ? conversations.find((c) => c.id === activeId)?.title || 'Conversa' : 'Novo chat'}</h2>
          <span className="chat-model-badge">
            {models.find((m) => m.id === selectedModel)?.label || selectedModel}
          </span>
        </header>

        <div className="chat-messages">
          {messages.length === 0 && !loading && (
            <div className="chat-placeholder">
              <h3>Como posso ajudar?</h3>
              <p>Digite sua pergunta abaixo para começar.</p>
            </div>
          )}
          {messages.map((m) => {
            const side = sideOf(m);
            const isAi = side === 'assistant';
            const persisted = typeof m.id === 'number';
            return (
              <div key={m.id} className={`message-row ${side}`}>
                <div className="message-stack">
                  <div className={`message-bubble ${side}`}>{m.content}</div>
                  {isAi && persisted && (
                    <div className="feedback-row">
                      <button
                        type="button"
                        className={`feedback-btn${m.feedback === 1 ? ' active up' : ''}`}
                        title="Gostei"
                        onClick={() => handleLike(m)}
                      >
                        👍
                      </button>
                      <button
                        type="button"
                        className={`feedback-btn${m.feedback === -1 ? ' active down' : ''}`}
                        title="Não gostei"
                        onClick={() => handleDislike(m)}
                      >
                        👎
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {loading && (
            <div className="message-row assistant">
              <div className="message-bubble assistant typing">
                <span></span><span></span><span></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {error && <div className="form-error chat-error">{error}</div>}

        <form className="chat-input-row" onSubmit={handleSubmit}>
          <textarea
            className="chat-input"
            placeholder="Digite sua pergunta..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            rows={1}
          />
          <button type="submit" className="primary-button send-button" disabled={loading || !question.trim()}>
            {loading ? '...' : 'Enviar'}
          </button>
        </form>
      </main>
    </div>
  );
};

export default Chat;
