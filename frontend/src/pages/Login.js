import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import AuthBackground, { writeStoredBackground } from '../components/AuthBackground';
import BackgroundSettings from '../components/BackgroundSettings';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [bgOpen, setBgOpen] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await api.post('/auth/login', {
        email,
        password,
      });

      localStorage.setItem('token', response.data.access_token);

      try {
        const me = await api.get('/auth/me');
        if (me.data?.bg_type) {
          writeStoredBackground({ type: me.data.bg_type, value: me.data.bg_value || '' });
        }
      } catch {}

      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro desconhecido');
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
      <h2>Login</h2>
      <form onSubmit={handleSubmit} className="auth-form">
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <div className="password-row">
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            className="secondary-button"
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
      <div className="form-footer">
        <Link to="/forgot-password" className="link-button">Esqueci minha senha</Link>
      </div>
      <div className="form-footer">
        <span>Não tem conta?</span>
        <Link to="/register" className="link-button">Registrar-se</Link>
      </div>
    </div>
    </>
  );
};

export default Login;