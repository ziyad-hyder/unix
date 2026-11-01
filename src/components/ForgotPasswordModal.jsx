import React, { useState, useEffect, useRef, useId, useCallback } from 'react';
import api from '../api/api';
import useModalA11y from '../hooks/useModalA11y';
import { getFriendlyErrorMessage } from '../utils/errors';
import { trackEvent } from '../utils/analytics';
import {
  X,
  User,
  KeyRound,
  Lock,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

/**
 * Password recovery modal for UniX.
 *
 * Flow:
 *   1. Roll number  -> POST /api/auth/forgot-password  (generic response, no enumeration)
 *   2. Code + new password -> POST /api/auth/reset-password
 *   3. Confirmation
 *
 * Security notes:
 * - The campus email is derived locally (roll + fixed domain) and only sent to the API.
 * - The 6-digit code and passwords are never logged, never stored, and never sent to analytics.
 * - Error messages are always resolved through `getFriendlyErrorMessage`, which sanitizes
 *   internal backend strings and emits the allowlisted `error_shown` event itself.
 * - Only zero-parameter analytics events are emitted from this component.
 */

const CAMPUS_DOMAIN = '@kitsw.ac.in';
const CAMPUS_EMAIL_PATTERN = /^[a-z0-9._%+-]+@kitsw\.ac\.in$/;
// Mirrors the backend DTO pattern: any non-empty local part with campus-safe characters.
const LOCAL_PART_PATTERN = /^[a-z0-9._%+-]+$/;
const RESET_CODE_COOLDOWN_SECONDS = 60;
const RESET_CODE_LENGTH = 6;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 100;
const GENERIC_RESET_REQUEST_MESSAGE =
  'If an account exists for this email, a password reset code has been sent.';
const GENERIC_RESET_SUCCESS_MESSAGE =
  'Password reset successfully. You can now sign in with your new password.';

/**
 * Resolves a roll number or full campus email into a backend-safe campus email.
 * Returns a reason code so the caller can show a specific (non-PII) hint.
 *
 * @param {string} value
 * @returns {{ email: string|null, reason: 'empty'|'domain'|'invalid'|null }}
 */
function resolveCampusEmail(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return { email: null, reason: 'empty' };

  if (raw.includes('@')) {
    return CAMPUS_EMAIL_PATTERN.test(raw)
      ? { email: raw, reason: null }
      : { email: null, reason: 'domain' };
  }

  if (!LOCAL_PART_PATTERN.test(raw)) {
    return { email: null, reason: 'invalid' };
  }

  return { email: `${raw}${CAMPUS_DOMAIN}`, reason: null };
}

/**
 * Masks the local part of a campus email so it stays readable for its owner
 * without exposing the full address on screen.
 *
 * @param {string} email
 * @returns {string}
 */
function maskEmail(email) {
  const [localPart, domain] = String(email || '').split('@');
  if (!localPart || !domain) return '';

  if (localPart.length <= 3) {
    return `${localPart.slice(0, 1)}***@${domain}`;
  }

  const head = localPart.slice(0, 2);
  const tail = localPart.length >= 7 ? localPart.slice(-2) : '';
  const maskedLength = Math.max(2, localPart.length - head.length - tail.length);
  return `${head}${'*'.repeat(maskedLength)}${tail}@${domain}`;
}

export default function ForgotPasswordModal({
  isOpen,
  onClose,
  onSuccess,
  initialRollNumber = '',
}) {
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const rollInputId = `${id}-roll`;
  const rollHelpId = `${id}-roll-help`;
  const codeInputId = `${id}-code`;
  const codeHelpId = `${id}-code-help`;
  const passwordInputId = `${id}-password`;
  const confirmInputId = `${id}-confirm`;
  const passwordHelpId = `${id}-password-help`;

  const rollInputRef = useRef(null);
  const codeInputRef = useRef(null);

  // 1 = Request code, 2 = Set new password, 3 = Done
  const [step, setStep] = useState(1);
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const prevIsOpenRef = useRef(false);

  // Reset the whole flow only on a false -> true transition, so background
  // re-renders never wipe what the student is typing.
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      setStep(1);
      setRollNumber(String(initialRollNumber || '').replace(/@.*$/, ''));
      setEmail('');
      setCode('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setLoading(false);
      setErrorMessage('');
      setSuccessMessage('');
      setCooldown(0);
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, initialRollNumber]);

  // Tick the resend cooldown down once per second.
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Never keep secrets in memory once the modal is dismissed.
  const clearSensitiveState = useCallback(() => {
    setCode('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  }, []);

  const handleRequestClose = useCallback(() => {
    if (loading) return;
    clearSensitiveState();
    setErrorMessage('');
    setSuccessMessage('');
    if (onClose) onClose();
  }, [loading, clearSensitiveState, onClose]);

  const modalRef = useModalA11y(isOpen, handleRequestClose, {
    closeOnEscape: !loading,
    initialFocusRef: rollInputRef,
  });

  if (!isOpen) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && !loading) {
      handleRequestClose();
    }
  };

  const sendResetCode = async (resolvedEmail, { advance }) => {
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);

    try {
      const res = await api.post('/api/auth/forgot-password', { email: resolvedEmail });

      setEmail(resolvedEmail);
      // A new code invalidates any previous one on the server.
      setCode('');

      if (advance) {
        setNewPassword('');
        setConfirmPassword('');
        setShowPassword(false);
        setShowConfirmPassword(false);
        setStep(2);
      }

      setCooldown(RESET_CODE_COOLDOWN_SECONDS);
      setSuccessMessage(res?.data?.message || GENERIC_RESET_REQUEST_MESSAGE);

      // Zero-parameter event: no email, roll number or code leaves the browser.
      trackEvent('password_reset_request');

      if (!advance) {
        codeInputRef.current?.focus();
      }
    } catch (err) {
      setErrorMessage(
        getFriendlyErrorMessage(err, 'Could not send a reset code. Please try again.')
      );

      if (err?.status === 429) {
        const matched = String(err.message || '').match(/(\d+)\s*second/i);
        const seconds = matched ? parseInt(matched[1], 10) : NaN;
        setCooldown(
          Number.isFinite(seconds) && seconds > 0 ? seconds : RESET_CODE_COOLDOWN_SECONDS
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestCode = (e) => {
    e.preventDefault();
    if (loading || cooldown > 0) return;

    const { email: resolvedEmail, reason } = resolveCampusEmail(rollNumber);

    if (!resolvedEmail) {
      if (reason === 'domain') {
        setErrorMessage('Only KITSW campus email addresses (@kitsw.ac.in) can reset a password.');
      } else if (reason === 'invalid') {
        setErrorMessage('Enter a valid student roll number (e.g. b24cs052).');
      } else {
        setErrorMessage('Please enter your student roll number.');
      }
      return;
    }

    sendResetCode(resolvedEmail, { advance: true });
  };

  const handleResendCode = () => {
    if (loading || cooldown > 0 || !email) return;
    sendResetCode(email, { advance: false });
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (loading) return;

    setErrorMessage('');
    setSuccessMessage('');

    if (!email) {
      setStep(1);
      setErrorMessage('Please request a new reset code.');
      return;
    }

    const cleanCode = code.trim();

    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMessage('Please enter the 6-digit reset code from your campus email.');
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }

    if (newPassword.length > MAX_PASSWORD_LENGTH) {
      setErrorMessage(`Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter.');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post('/api/auth/reset-password', {
        email,
        code: cleanCode,
        newPassword,
      });

      setStep(3);
      setSuccessMessage(res?.data?.message || GENERIC_RESET_SUCCESS_MESSAGE);
      clearSensitiveState();

      // Zero-parameter event: the new password and code are never transmitted.
      trackEvent('password_reset_complete');
    } catch (err) {
      setErrorMessage(
        getFriendlyErrorMessage(err, 'Could not reset your password. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBackToEmail = () => {
    if (loading) return;
    clearSensitiveState();
    setErrorMessage('');
    setSuccessMessage('');
    setEmail('');
    setCooldown(0);
    setStep(1);
  };

  const handleDone = () => {
    clearSensitiveState();
    if (typeof onSuccess === 'function') {
      onSuccess();
    } else if (onClose) {
      onClose();
    }
  };

  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const canSubmitReset =
    !loading &&
    code.length === RESET_CODE_LENGTH &&
    newPassword.length >= MIN_PASSWORD_LENGTH &&
    newPassword.length <= MAX_PASSWORD_LENGTH &&
    confirmPassword.length > 0;

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 overflow-y-auto bg-brand-primary/40 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="bg-white w-full max-w-md rounded-container shadow-lg border border-brand-secondary/25 overflow-hidden relative"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-brand-secondary/15 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-control bg-brand-primary/10 text-brand-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 id={titleId} className="text-base font-bold text-ink-primary">
                Reset your password
              </h2>
              <p id={descriptionId} className="text-[11px] text-ink-secondary mt-0.5">
                Secure recovery through your campus email.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            disabled={loading}
            className="w-10 h-10 -mt-1 -mr-1 rounded-control text-ink-secondary hover:text-ink-primary hover:bg-brand-primary/5 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            aria-label="Close reset password dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="sr-only" aria-live="polite">
            Step {step} of 3
          </p>

          {/* Step indicator */}
          <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                step >= 1 ? 'bg-brand-primary text-white' : 'bg-brand-primary/10 text-ink-secondary'
              }`}
            >
              1
            </div>
            <div className={`h-0.5 w-4 ${step >= 2 ? 'bg-brand-primary' : 'bg-brand-secondary/20'}`} />
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                step >= 2 ? 'bg-brand-primary text-white' : 'bg-brand-primary/10 text-ink-secondary'
              }`}
            >
              2
            </div>
            <div className={`h-0.5 w-4 ${step >= 3 ? 'bg-brand-primary' : 'bg-brand-secondary/20'}`} />
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                step >= 3 ? 'bg-brand-primary text-white' : 'bg-brand-primary/10 text-ink-secondary'
              }`}
            >
              3
            </div>
          </div>

          {/* Feedback */}
          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-control bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {step < 3 && successMessage && (
            <div className="p-3 rounded-control bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* STEP 1: Request the reset code */}
          {step === 1 && (
            <form onSubmit={handleRequestCode} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor={rollInputId}
                  className="block text-xs font-semibold text-ink-primary mb-1"
                >
                  Roll Number / Student ID
                </label>
                <div className="flex rounded-control border border-brand-secondary/25 overflow-hidden bg-brand-bg/60 focus-within:ring-2 focus-within:ring-brand-primary focus-within:border-brand-primary transition-colors">
                  <div className="pl-3 flex items-center pointer-events-none text-ink-secondary">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    ref={rollInputRef}
                    id={rollInputId}
                    type="text"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    aria-describedby={rollHelpId}
                    value={rollNumber}
                    onChange={(e) => {
                      setRollNumber(e.target.value.replace(/@.*$/, ''));
                      // The backend cooldown is per-email; a different roll number may
                      // request immediately, and the server re-asserts the limit anyway.
                      if (cooldown > 0) setCooldown(0);
                      if (errorMessage) setErrorMessage('');
                    }}
                    placeholder="e.g. b24cs052"
                    className="block w-full pl-2.5 pr-2 py-2 text-base sm:text-xs bg-transparent text-ink-primary placeholder:text-ink-secondary/50 focus:outline-none font-mono"
                  />
                  <div className="inline-flex items-center px-2.5 bg-brand-primary/5 border-l border-brand-secondary/20 text-xs font-mono font-semibold text-ink-secondary select-none">
                    {CAMPUS_DOMAIN}
                  </div>
                </div>
                <p id={rollHelpId} className="mt-1 text-[10px] text-ink-secondary">
                  We will email a 6-digit reset code to this campus address.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || cooldown > 0 || !rollNumber.trim()}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-control text-xs font-semibold text-white bg-brand-primary hover:bg-brand-secondary active:bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {loading ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <span>{cooldown > 0 ? `Wait ${cooldown}s` : 'Send Reset Code'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              <div className="p-3 rounded-control bg-brand-primary/5 border border-brand-secondary/15 flex items-start gap-2 text-[11px] text-ink-secondary leading-relaxed">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-brand-secondary mt-0.5" />
                <span>
                  For your privacy, this request returns the same confirmation whether or not an
                  account exists. Reset codes expire quickly and can only be used once.
                </span>
              </div>
            </form>
          )}

          {/* STEP 2: Code + new password */}
          {step === 2 && (
            <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
              <div className="text-center pb-1">
                <p className="text-xs text-ink-secondary">Reset code sent to</p>
                <p className="text-xs font-mono font-semibold text-ink-primary mt-0.5 break-all">
                  {maskEmail(email)}
                </p>
              </div>

              <div>
                <label
                  htmlFor={codeInputId}
                  className="block text-xs font-semibold text-ink-primary mb-1"
                >
                  6-Digit Reset Code
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-secondary">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    ref={codeInputRef}
                    id={codeInputId}
                    type="text"
                    required
                    autoFocus
                    maxLength={RESET_CODE_LENGTH}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    spellCheck={false}
                    aria-describedby={codeHelpId}
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value.replace(/\D/g, '').slice(0, RESET_CODE_LENGTH));
                      if (errorMessage) setErrorMessage('');
                    }}
                    placeholder="123456"
                    className="block w-full pl-9 pr-3 py-2 text-center tracking-[0.4em] text-base sm:text-sm font-mono font-bold border border-brand-secondary/25 rounded-control bg-brand-bg/60 text-ink-primary placeholder:text-ink-secondary/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:border-brand-primary"
                  />
                </div>
                <p id={codeHelpId} className="mt-1 text-[10px] text-ink-secondary">
                  Enter the code exactly as it appears in your campus inbox.
                </p>
              </div>

              <div>
                <label
                  htmlFor={passwordInputId}
                  className="block text-xs font-semibold text-ink-primary mb-1"
                >
                  New Password (min. {MIN_PASSWORD_LENGTH} characters)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-secondary">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id={passwordInputId}
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    maxLength={MAX_PASSWORD_LENGTH}
                    autoComplete="new-password"
                    aria-describedby={passwordHelpId}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    placeholder="Create a new password"
                    className="block w-full pl-9 pr-10 py-2 text-base sm:text-xs border border-brand-secondary/25 rounded-control bg-brand-bg/60 text-ink-primary placeholder:text-ink-secondary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:border-brand-primary font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-ink-secondary hover:text-ink-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
                    aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor={confirmInputId}
                  className="block text-xs font-semibold text-ink-primary mb-1"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-secondary">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id={confirmInputId}
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    maxLength={MAX_PASSWORD_LENGTH}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    placeholder="Re-type your new password"
                    className="block w-full pl-9 pr-10 py-2 text-base sm:text-xs border border-brand-secondary/25 rounded-control bg-brand-bg/60 text-ink-primary placeholder:text-ink-secondary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:border-brand-primary font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-ink-secondary hover:text-ink-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
                    aria-label={showConfirmPassword ? 'Hide password confirmation' : 'Show password confirmation'}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <ul id={passwordHelpId} className="mt-1.5 space-y-0.5 text-[10px]">
                  <li
                    className={
                      newPassword.length >= MIN_PASSWORD_LENGTH
                        ? 'text-emerald-700 font-medium'
                        : 'text-ink-secondary'
                    }
                  >
                    At least {MIN_PASSWORD_LENGTH} characters
                  </li>
                  <li
                    className={
                      passwordsMatch ? 'text-emerald-700 font-medium' : 'text-ink-secondary'
                    }
                  >
                    Both passwords match
                  </li>
                </ul>
              </div>

              <button
                type="submit"
                disabled={!canSubmitReset}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-control text-xs font-semibold text-white bg-brand-primary hover:bg-brand-secondary active:bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {loading ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <span>Reset Password</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-brand-secondary/15">
                <button
                  type="button"
                  onClick={handleBackToEmail}
                  disabled={loading}
                  className="text-ink-secondary hover:text-ink-primary font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
                >
                  Change Email
                </button>

                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={loading || cooldown > 0}
                  className="text-brand-secondary hover:text-brand-primary font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Confirmation */}
          {step === 3 && (
            <div className="text-center space-y-3 py-1">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-ink-primary">Password updated</h3>
                <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                  {successMessage || GENERIC_RESET_SUCCESS_MESSAGE}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDone}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-control text-xs font-semibold text-white bg-brand-primary hover:bg-brand-secondary active:bg-brand-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <span>Back to Sign In</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
