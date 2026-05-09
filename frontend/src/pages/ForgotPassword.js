import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import AuthBackground from '../components/AuthBackground';
import BackgroundSettings from '../components/BackgroundSettings';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [bgOpen, setBgOpen] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!email.trim()) {
      setError('Informe um email.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      setMessage(res.data?.message || 'Se este email estiver cadastrado, enviaremos um link.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao solicitar recuperação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthBackground />
      <button
        type="button"
        className="bg-customize-btn"
        onClick={() => setBgOpen(true)}
        title="Personalizar fundo"
      >
        🎨 Fundo
      </button>
      <BackgroundSettings open={bgOpen} onClose={() => setBgOpen(false)} />
    <div className="login-container">
      <h2>Recuperar senha</h2>
      <p className="hint-text">
        Informe o email da sua conta. Enviaremos um link para você redefinir a senha.
      </p>
      <form onSubmit={handleSubmit} className="auth-form">
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        {error && <div className="form-error">{error}</div>}
        {message && <div className="form-success">{message}</div>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'Enviando...' : 'Enviar link'}
        </button>
      </form>
      <div className="form-footer">
        <Link to="/login" className="link-button">Voltar ao login</Link>
      </div>
    </div>
    </>
  );
};

export default ForgotPassword;
