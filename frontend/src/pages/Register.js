import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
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

const emailRules = {
  format: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  noSpaces: /^\S+$/,
  domain: /\.[A-Za-z]{2,}$/,
};

const validateEmail = (value) => {
  if (!emailRules.noSpaces.test(value)) {
    return 'Email não pode conter espaços.';
  }
  if (!emailRules.format.test(value)) {
    return 'Email deve estar no formato nome@dominio.com.';
  }
  if (!emailRules.domain.test(value)) {
    return 'Domínio do email inválido.';
  }
  return '';
};

const Register = () => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const [bgOpen, setBgOpen] = useState(false);
  const navigate = useNavigate();

  const validatePassword = (value) => {
    if (value.length < passwordRules.minLength || value.length > passwordRules.maxLength) {
      return `Senha deve ter entre ${passwordRules.minLength} e ${passwordRules.maxLength} caracteres.`;
    }
    if (!passwordRules.uppercase.test(value)) {
      return 'Senha deve conter pelo menos uma letra maiúscula.';
    }
    if (!passwordRules.lowercase.test(value)) {
      return 'Senha deve conter pelo menos uma letra minúscula.';
    }
    if (!passwordRules.number.test(value)) {
      return 'Senha deve conter pelo menos um número.';
    }
    if (!passwordRules.special.test(value)) {
      return 'Senha deve conter pelo menos um caractere especial.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const missingFields = [];
    if (!firstName.trim()) missingFields.push('Nome');
    if (!lastName.trim()) missingFields.push('Sobrenome');
    if (!email.trim()) missingFields.push('Email');
    if (!password) missingFields.push('Senha');
    if (!confirmPassword) missingFields.push('Confirmar senha');
    if (missingFields.length) {
      setError(`Preencha: ${missingFields.join(', ')}`);
      return;
    }

    const emailError = validateEmail(email.trim());
    if (emailError) {
      setError(emailError);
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
      await api.post('/auth/register', {
        email,
        password,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      });
      setShowSuccess(true);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro desconhecido ao registrar.');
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
      <h2>Registrar</h2>
      <form onSubmit={handleSubmit} className="auth-form">
        <div className="row-fields">
          <input
            type="text"
            placeholder="Nome"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Sobrenome"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            required
          />
        </div>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        {email && (
          <div className="password-hint">
            <strong>Email deve:</strong>
            <ul className="password-rules">
              <li className={emailRules.noSpaces.test(email) ? 'rule-ok' : 'rule-bad'}>
                Não conter espaços
              </li>
              <li className={emailRules.format.test(email) ? 'rule-ok' : 'rule-bad'}>
                Estar no formato nome@dominio.com
              </li>
              <li className={emailRules.domain.test(email) ? 'rule-ok' : 'rule-bad'}>
                Ter um domínio válido (ex: .com, .br)
              </li>
            </ul>
          </div>
        )}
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
        <div className="password-row">
          <input
            type={showConfirmPassword ? 'text' : 'password'}
            placeholder="Confirmar senha"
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

        {confirmPassword && (
          <div className={`match-feedback ${password === confirmPassword ? 'match-ok' : 'match-bad'}`}>
            {password === confirmPassword ? '✓ As senhas coincidem' : '✗ As senhas não coincidem'}
          </div>
        )}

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

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'Registrando...' : 'Registrar'}
        </button>
      </form>

      <div className="form-footer">
        <span>Já tem conta?</span>
        <Link to="/login" className="link-button">Faça login</Link>
      </div>

      {showSuccess && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 className="modal-title">Cadastro realizado!</h3>
            <p className="modal-text">Faça login para continuar.</p>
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

export default Register;
