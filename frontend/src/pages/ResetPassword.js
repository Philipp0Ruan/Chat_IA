import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import AuthBackground from '../components/AuthBackground';
import BackgroundSettings from '../components/BackgroundSettings';

const passwordRules = {
  minLength: 8,
  maxLength: 24,
  uppercase: /[A-Z]/,
  lowercase: /[a-z]/,
  number: /[0-9]/,
  special: /[^A-Za-z0-9]/,
};

const validatePassword = (value) => {
  if (value.length < passwordRules.minLength || value.length > passwordRules.maxLength) {
    return `Senha deve ter entre ${passwordRules.minLength} e ${passwordRules.maxLength} caracteres.`;
  }
  if (!passwordRules.uppercase.test(value)) return 'Senha deve conter pelo menos uma letra maiúscula.';
  if (!passwordRules.lowercase.test(value)) return 'Senha deve conter pelo menos uma letra minúscula.';
  if (!passwordRules.number.test(value)) return 'Senha deve conter pelo menos um número.';
  if (!passwordRules.special.test(value)) return 'Senha deve conter pelo menos um caractere especial.';
  return '';
};

const ResetPassword = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const [bgOpen, setBgOpen] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!token) {
      setError('Link inválido. Solicite uma nova recuperação.');
      return;
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmPassword) {
      setError('A senha e a confirmação não coincidem.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, new_password: password });
      setShowSuccess(true);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao redefinir a senha.');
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
      <h2>Redefinir senha</h2>
      <form onSubmit={handleSubmit} className="auth-form">
        <div className="password-row">
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Nova senha"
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
        <div className="password-row">
          <input
            type={showConfirmPassword ? 'text' : 'password'}
            placeholder="Confirmar nova senha"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          <button
            type="button"
            className="secondary-button"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
          >
            {showConfirmPassword ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>

        {password && (
          <div className="password-hint">
            <strong>Senha deve ter:</strong>
            <ul className="password-rules">
              <li className={password.length >= passwordRules.minLength && password.length <= passwordRules.maxLength ? 'rule-ok' : 'rule-bad'}>
                8-24 caracteres
              </li>
              <li className={passwordRules.uppercase.test(password) ? 'rule-ok' : 'rule-bad'}>
                1 Letra maiúscula
              </li>
              <li className={passwordRules.lowercase.test(password) ? 'rule-ok' : 'rule-bad'}>
                1 Letra minúscula
              </li>
              <li className={passwordRules.number.test(password) ? 'rule-ok' : 'rule-bad'}>
                1 número
              </li>
              <li className={passwordRules.special.test(password) ? 'rule-ok' : 'rule-bad'}>
                1 caractere especial
              </li>
            </ul>
          </div>
        )}

        {confirmPassword && (
          <div className={`match-feedback ${password === confirmPassword ? 'match-ok' : 'match-bad'}`}>
            {password === confirmPassword ? '✓ As senhas coincidem' : '✗ As senhas não coincidem'}
          </div>
        )}

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'Salvando...' : 'Redefinir senha'}
        </button>
      </form>

      <div className="form-footer">
        <Link to="/login" className="link-button">Voltar ao login</Link>
      </div>

      {showSuccess && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 className="modal-title">Senha redefinida!</h3>
            <p className="modal-text">Use sua nova senha para entrar.</p>
            <button
              type="button"
              className="modal-button"
              onClick={() => {
                setShowSuccess(false);
                navigate('/login');
              }}
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
    </>
  );
};

export default ResetPassword;
