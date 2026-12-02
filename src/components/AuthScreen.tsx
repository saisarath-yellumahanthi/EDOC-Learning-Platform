import React, { useRef, useState } from 'react';
import {
  User,
  AtSign,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Wrench,
} from 'lucide-react';
import {
  UserProfile,
  isEduEmail,
  validateAuthInput,
} from '../utils/edocLogic';
import {
  supabase,
  isSupabaseConfigured,
  supabaseConfigStatus,
  updateLastLoginTimestamp,
} from '../lib/supabase';
import {
  formatSupabaseAuthError,
  withRateLimitRetry,
} from '../utils/supabaseAuthHelpers';
import { PUBLIC_LEGAL_ROUTES, navigateToPath } from '../utils/publicRoutes';
import { TurnstileCaptcha } from './TurnstileCaptcha';

const TURNSTILE_SITE_KEY = (
  import.meta.env.VITE_TURNSTILE_SITE_KEY || ''
).trim();

const RATE_LIMIT_RETRY_MESSAGE =
  'High traffic right now — signing you in automatically...';

const GoogleMarkIcon: React.FC = () => (
  <svg
    className="w-4 h-4 shrink-0"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"
    />
  </svg>
);

export type AuthenticatedUser = UserProfile;

interface AuthScreenProps {
  onSignedIn?: () => void;
  initialMode?: 'signin' | 'signup';
}

const AuthBrandBadge: React.FC<{ size?: 'nav' | 'card' }> = ({
  size = 'nav',
}) => {
  const isCard = size === 'card';
  return (
    <div
      className={`inline-flex flex-col items-center justify-center rounded-lg bg-[#12121e] border border-white/[0.08] select-none shrink-0 shadow-[0_4px_16px_rgba(0,0,0,0.45)] ${
        isCard ? 'px-3.5 py-1.5' : 'px-3 py-1.5'
      }`}
    >
      <span
        className={`font-display font-extrabold leading-none tracking-[0.05em] bg-gradient-to-r from-[#a78bfa] via-[#93c5fd] to-[#5eead4] bg-clip-text text-transparent whitespace-nowrap ${
          isCard ? 'text-[17px]' : 'text-[15px]'
        }`}
      >
        EDOC
      </span>
      <span
        className={`font-sans font-medium tracking-[0.2em] text-zinc-400 leading-none whitespace-nowrap ${
          isCard ? 'text-[8.5px] mt-1' : 'text-[7.5px] mt-0.5'
        }`}
      >
        Learning
      </span>
    </div>
  );
};

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onSignedIn,
  initialMode = 'signin',
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authAction, setAuthAction] = useState<
    'idle' | 'google' | 'signin' | 'signup'
  >('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [retryStatusMsg, setRetryStatusMsg] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);

  const isSubmitting = authAction !== 'idle';

  const fullNameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const eduVerified = isEduEmail(email);

  const resetCaptchaWidget = () => {
    if (!TURNSTILE_SITE_KEY) return;
    setCaptchaToken(null);
    setTurnstileResetSignal((prev) => prev + 1);
  };

  const switchMode = (nextMode: 'signin' | 'signup', shouldFocus = false) => {
    if (isSubmitting) return;
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
    setRetryStatusMsg(null);
    resetCaptchaWidget();
    if (shouldFocus) {
      window.requestAnimationFrame(() => {
        if (nextMode === 'signup') {
          fullNameInputRef.current?.focus();
        } else {
          emailInputRef.current?.focus();
        }
      });
    }
  };

  const handleGoogleSignIn = async () => {
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setRetryStatusMsg(null);

    if (!isSupabaseConfigured || !supabase) {
      setErrorMsg(
        supabaseConfigStatus.reason ||
          'Supabase authentication is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
      );
      return;
    }

    const client = supabase;
    setAuthAction('google');
    try {
      const { error } = await withRateLimitRetry(
        () =>
          client.auth.signInWithOAuth({
            provider: 'google',
            options: {
              redirectTo: window.location.origin,
            },
          }),
        () => {
          setRetryStatusMsg(RATE_LIMIT_RETRY_MESSAGE);
        }
      );

      if (error) {
        setRetryStatusMsg(null);
        setErrorMsg(formatSupabaseAuthError(error.message, mode));
        setAuthAction('idle');
        return;
      }

      // Browser navigates away for OAuth; unlock safely if redirect was cancelled or blocked
      window.setTimeout(() => {
        setAuthAction((current) => (current === 'google' ? 'idle' : current));
        setRetryStatusMsg(null);
      }, 8000);
    } catch (err: unknown) {
      setRetryStatusMsg(null);
      const detail = err instanceof Error ? err.message : String(err ?? '');
      setErrorMsg(formatSupabaseAuthError(detail, mode));
      setAuthAction('idle');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setRetryStatusMsg(null);

    if (!isSupabaseConfigured || !supabase) {
      setErrorMsg(
        supabaseConfigStatus.reason ||
          'Supabase authentication is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
      );
      return;
    }

    const validation = validateAuthInput(mode, fullName, email, password);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Please check your credentials.');
      return;
    }

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setErrorMsg('Please complete the security check before continuing.');
      return;
    }

    const client = supabase;
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();
    const activeCaptchaToken = TURNSTILE_SITE_KEY ? captchaToken : null;

    setAuthAction(mode);
    try {
      if (mode === 'signup') {
        const { data, error } = await withRateLimitRetry(
          () =>
            client.auth.signUp({
              email: normalizedEmail,
              password,
              options: {
                data: {
                  full_name: trimmedName,
                },
                ...(activeCaptchaToken
                  ? { captchaToken: activeCaptchaToken }
                  : {}),
              },
            }),
          () => {
            setRetryStatusMsg(RATE_LIMIT_RETRY_MESSAGE);
          }
        );

        setRetryStatusMsg(null);

        if (error) {
          setErrorMsg(formatSupabaseAuthError(error.message, 'signup'));
          resetCaptchaWidget();
          return;
        }

        // Supabase returns an empty identities array when email confirmation is enabled
        // and the email already belongs to a registered user.
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          setErrorMsg(
            'An account with this email address already exists. Please sign in instead.'
          );
          resetCaptchaWidget();
          return;
        }

        if (data.session && data.user) {
          await updateLastLoginTimestamp(data.user.id);
          onSignedIn?.();
          return;
        }

        setSuccessMsg(
          'Account created! Please check your email inbox to confirm your address, then sign in.'
        );
        setMode('signin');
        setPassword('');
        resetCaptchaWidget();
        return;
      }

      // Sign-In mode via Supabase Auth
      const { data, error } = await withRateLimitRetry(
        () =>
          client.auth.signInWithPassword({
            email: normalizedEmail,
            password,
            ...(activeCaptchaToken
              ? { options: { captchaToken: activeCaptchaToken } }
              : {}),
          }),
        () => {
          setRetryStatusMsg(RATE_LIMIT_RETRY_MESSAGE);
        }
      );

      setRetryStatusMsg(null);

      if (error) {
        setErrorMsg(formatSupabaseAuthError(error.message, 'signin'));
        resetCaptchaWidget();
        return;
      }

      if (data.user) {
        await updateLastLoginTimestamp(data.user.id);
        onSignedIn?.();
      }
    } catch (err: unknown) {
      setRetryStatusMsg(null);
      const detail = err instanceof Error ? err.message : String(err ?? '');
      setErrorMsg(formatSupabaseAuthError(detail, mode));
      resetCaptchaWidget();
    } finally {
      setAuthAction('idle');
    }
  };

  const inputWrapperClass =
    'group relative flex items-center rounded-[10px] bg-[#10141c] border border-white/[0.08] hover:border-white/[0.14] focus-within:border-[#a6eb2e]/65 focus-within:ring-2 focus-within:ring-[#a6eb2e]/15 transition-all duration-150';

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#050807] text-zinc-100 relative flex flex-col selection:bg-[#a6eb2e]/25 selection:text-[#e4ff9c]">
      {/* Scoped Architectural Olive/Lime Fluted Light Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {/* Warm olive-lime atmospheric glow positioned behind the right auth column */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_58%_74%_at_73%_48%,rgba(126,194,40,0.22)_0%,rgba(58,98,20,0.16)_38%,rgba(18,32,10,0.08)_65%,transparent_88%)]" />
        {/* Vertical fluted glass light beams sweeping behind the right side */}
        <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.02)_0px,rgba(166,235,46,0.075)_18px,rgba(130,190,45,0.03)_34px,rgba(4,7,5,0.72)_48px,rgba(4,7,5,0.82)_60px,rgba(166,235,46,0.045)_78px,rgba(5,8,7,0.58)_96px)] [mask-image:linear-gradient(90deg,transparent_0%,transparent_26%,rgba(0,0,0,0.45)_46%,black_70%,rgba(0,0,0,0.88)_100%)]" />
        {/* Secondary finer ribbed vertical shimmer for depth */}
        <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0px,transparent_22px,rgba(202,245,108,0.035)_26px,transparent_32px)] [mask-image:radial-gradient(ellipse_52%_68%_at_72%_46%,black_0%,transparent_80%)]" />
        {/* Soft vertical top & bottom edge vignette */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,8,7,0.76)_0%,transparent_20%,transparent_80%,rgba(5,8,7,0.88)_100%)]" />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 w-full border-b border-white/[0.06] bg-[#070a09]/85 backdrop-blur-md">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center shrink-0">
            <AuthBrandBadge size="nav" />
          </div>

          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            <button
              type="button"
              onClick={() => switchMode('signin', true)}
              className={`px-3 py-2 text-xs sm:text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a6eb2e]/60 ${
                mode === 'signin'
                  ? 'text-white'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup', true)}
              className="px-4 sm:px-5 py-2 rounded-full bg-[#a6eb2e] hover:bg-[#b5f245] active:bg-[#94d622] text-[#090d04] font-display font-bold text-xs sm:text-[13px] shadow-[0_0_24px_rgba(166,235,46,0.28)] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a6eb2e] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070a09]"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Hero + Authentication Card Canvas */}
      <main className="relative z-10 flex-1 w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-10 lg:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12 xl:gap-16">
          {/* Left Editorial Hero Column */}
          <div className="lg:col-span-6 xl:col-span-7 flex flex-col items-start text-left max-w-[560px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#a6eb2e]/25 bg-[#151f0d]/85 px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-[#b5f245] mb-5 sm:mb-6">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#a6eb2e] shrink-0"
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">
                Next-Gen Cloud Learning Console
              </span>
            </div>

            <h1 className="font-display font-bold text-[2.35rem] sm:text-[3.1rem] lg:text-[3.5rem] xl:text-[4rem] leading-[1.06] tracking-[-0.03em] text-white text-balance">
              Interactive tech
              <br />
              learning that
              <br />
              scales{' '}
              <span className="text-[#a6eb2e]">effortlessly.</span>
            </h1>
          </div>

          {/* Right Authentication Card Column */}
          <div className="lg:col-span-6 xl:col-span-5 flex flex-col items-center lg:items-end w-full">
            <section
              aria-label="EDOC Student Authentication"
              className="relative w-full max-w-[432px] rounded-[22px] bg-[#101412]/92 backdrop-blur-xl border border-white/[0.09] shadow-[0_32px_90px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden p-6 sm:p-7"
            >
              {/* Subtle internal card corner glow matching Stitch lighting */}
              <div
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_84%_6%,rgba(166,235,46,0.13)_0%,rgba(166,235,46,0.03)_34%,transparent_58%)]"
                aria-hidden="true"
              />

              <div className="relative z-10">
                {/* Centered Card Header */}
                <div className="flex flex-col items-center text-center mb-5">
                  <AuthBrandBadge size="card" />
                  <h2 className="mt-3.5 font-display font-bold text-xl sm:text-[22px] text-white tracking-[-0.02em]">
                    {mode === 'signup'
                      ? 'Create your Account'
                      : 'Sign in to Console'}
                  </h2>
                  <p className="mt-1 text-xs sm:text-[13px] text-zinc-400">
                    {mode === 'signup'
                      ? 'Spin up your isolated developer environment'
                      : 'Access your isolated developer environment'}
                  </p>
                </div>

                {/* Segmented Mode Switcher: Sign In / Create Account */}
                <div
                  role="tablist"
                  aria-label="Authentication Mode"
                  className="grid grid-cols-2 gap-1 p-1 rounded-[11px] bg-[#080b0a]/95 border border-white/[0.06] mb-5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signin'}
                    disabled={isSubmitting}
                    onClick={() => switchMode('signin')}
                    className={`py-2.5 px-3 text-xs font-semibold rounded-[8px] transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a6eb2e]/60 ${
                      mode === 'signin'
                        ? 'bg-[#232926] text-white border border-white/[0.08] shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    disabled={isSubmitting}
                    onClick={() => switchMode('signup')}
                    className={`py-2.5 px-3 text-xs font-semibold rounded-[8px] transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a6eb2e]/60 ${
                      mode === 'signup'
                        ? 'bg-[#232926] text-white border border-white/[0.08] shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                {/* Clear Setup Banner if Supabase Environment Variables Are Missing */}
                {!isSupabaseConfigured && (
                  <div
                    role="status"
                    aria-label="Supabase Configuration Setup Banner"
                    className="mb-4 rounded-xl bg-amber-950/50 border border-amber-500/35 px-3.5 py-3 text-xs text-amber-100 space-y-1.5"
                  >
                    <div className="flex items-center gap-2 font-mono font-semibold text-amber-300">
                      <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Supabase Setup Required</span>
                    </div>
                    <p className="text-amber-100/90 leading-relaxed">
                      {supabaseConfigStatus.reason} Add{' '}
                      <code className="px-1 py-0.5 rounded bg-black/50 text-[#c9f96d] font-mono text-[11px]">
                        VITE_SUPABASE_URL
                      </code>{' '}
                      and{' '}
                      <code className="px-1 py-0.5 rounded bg-black/50 text-[#c9f96d] font-mono text-[11px]">
                        VITE_SUPABASE_PUBLISHABLE_KEY
                      </code>{' '}
                      in your environment secrets (see{' '}
                      <code className="font-mono text-[#c9f96d]">
                        .env.example
                      </code>
                      ) and reload to enable Sign Up &amp; Sign In.
                    </p>
                  </div>
                )}

                {successMsg && (
                  <div
                    role="status"
                    className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#13220d] border border-[#a6eb2e]/35 px-3.5 py-2.5 text-xs text-[#dcf9a6]"
                  >
                    <CheckCircle2
                      className="w-4 h-4 text-[#a6eb2e] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{successMsg}</span>
                  </div>
                )}

                {retryStatusMsg && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#162010] border border-[#a6eb2e]/35 px-3.5 py-2.5 text-xs text-[#dcf9a6]"
                  >
                    <Loader2
                      className="w-4 h-4 text-[#a6eb2e] shrink-0 mt-0.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>{retryStatusMsg}</span>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2.5 rounded-xl bg-rose-950/60 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-200"
                  >
                    <AlertCircle
                      className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Google OAuth Button at Top of Form */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isSubmitting || !isSupabaseConfigured}
                  className="w-full py-2.5 px-4 rounded-[10px] bg-[#181d1b] hover:bg-[#202724] active:bg-[#141816] disabled:opacity-55 disabled:cursor-not-allowed border border-white/[0.09] hover:border-white/[0.16] text-zinc-100 font-medium text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a6eb2e]/60"
                >
                  {authAction === 'google' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <GoogleMarkIcon />
                      <span>Continue with Google</span>
                    </>
                  )}
                </button>

                {/* Subtle Email / Password Divider */}
                <div
                  className="my-4 flex items-center gap-3 text-[11px] text-zinc-500"
                  aria-hidden="true"
                >
                  <div className="h-px flex-1 bg-white/[0.07]" />
                  <span>or continue with email</span>
                  <div className="h-px flex-1 bg-white/[0.07]" />
                </div>

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  {mode === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-fullname"
                        className="block text-xs font-medium text-zinc-300 mb-1.5"
                      >
                        Full Name
                      </label>
                      <div className={inputWrapperClass}>
                        <User
                          className="w-4 h-4 text-zinc-500 group-focus-within:text-[#a6eb2e] absolute left-3.5 pointer-events-none transition-colors"
                          aria-hidden="true"
                        />
                        <input
                          ref={fullNameInputRef}
                          id="auth-fullname"
                          name="fullName"
                          type="text"
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Ada Lovelace"
                          className="w-full rounded-[10px] bg-transparent pl-10 pr-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="auth-email"
                        className="text-xs font-medium text-zinc-300"
                      >
                        Email Address
                      </label>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                          eduVerified ? 'text-[#a6eb2e]' : 'text-zinc-500'
                        }`}
                      >
                        <CheckCircle2
                          className="w-3 h-3 shrink-0"
                          aria-hidden="true"
                        />
                        {eduVerified ? 'Edu Verified' : 'Standard Account'}
                      </span>
                    </div>
                    <div className={inputWrapperClass}>
                      <AtSign
                        className="w-4 h-4 text-zinc-500 group-focus-within:text-[#a6eb2e] absolute left-3.5 pointer-events-none transition-colors"
                        aria-hidden="true"
                      />
                      <input
                        ref={emailInputRef}
                        id="auth-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="dev@company.com"
                        className="w-full rounded-[10px] bg-transparent pl-10 pr-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-zinc-300 mb-1.5"
                    >
                      Password
                    </label>
                    <div className={inputWrapperClass}>
                      <Lock
                        className="w-4 h-4 text-zinc-500 group-focus-within:text-[#a6eb2e] absolute left-3.5 pointer-events-none transition-colors"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          mode === 'signup'
                            ? 'new-password'
                            : 'current-password'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full rounded-[10px] bg-transparent pl-10 pr-11 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                        className="absolute right-2 p-2 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a6eb2e]/60"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {mode === 'signup' && (
                    <p className="text-[11px] leading-relaxed text-zinc-400 pt-0.5">
                      By registering, you agree to EDOC&apos;s{' '}
                      <a
                        href="/terms"
                        onClick={(e) => {
                          if (
                            e.metaKey ||
                            e.ctrlKey ||
                            e.shiftKey ||
                            e.altKey ||
                            e.button !== 0
                          ) {
                            return;
                          }
                          e.preventDefault();
                          navigateToPath('/terms');
                        }}
                        className="text-zinc-200 hover:text-white underline decoration-zinc-500/70 underline-offset-2 transition-colors"
                      >
                        Terms of Service
                      </a>{' '}
                      and{' '}
                      <a
                        href="/privacy-policy"
                        onClick={(e) => {
                          if (
                            e.metaKey ||
                            e.ctrlKey ||
                            e.shiftKey ||
                            e.altKey ||
                            e.button !== 0
                          ) {
                            return;
                          }
                          e.preventDefault();
                          navigateToPath('/privacy-policy');
                        }}
                        className="text-zinc-200 hover:text-white underline decoration-zinc-500/70 underline-offset-2 transition-colors"
                      >
                        Privacy Policy
                      </a>
                      .
                    </p>
                  )}

                  {TURNSTILE_SITE_KEY && (
                    <TurnstileCaptcha
                      siteKey={TURNSTILE_SITE_KEY}
                      resetSignal={turnstileResetSignal}
                      onTokenChange={setCaptchaToken}
                      onLoadError={(msg) => setErrorMsg(msg)}
                    />
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting || !isSupabaseConfigured}
                    className="w-full mt-1 py-3 px-5 rounded-[10px] bg-[#a6eb2e] hover:bg-[#b5f245] active:bg-[#94d622] disabled:opacity-55 disabled:cursor-not-allowed text-[#090d04] font-display font-bold text-sm flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(166,235,46,0.28)] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a6eb2e] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101412]"
                  >
                    {authAction === 'signin' || authAction === 'signup' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {authAction === 'signup'
                            ? 'Creating Account...'
                            : 'Signing in...'}
                        </span>
                      </>
                    ) : (
                      <span>
                        {mode === 'signup' ? 'Create Account' : 'Sign In'}
                      </span>
                    )}
                  </button>
                </form>

                {/* Divider and Footer Mode Switch */}
                <div className="mt-5 pt-4 border-t border-white/[0.07] text-center text-xs text-zinc-400">
                  {mode === 'signup' ? (
                    <>
                      Already have credentials?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('signin', true)}
                        className="text-[#a6eb2e] hover:text-[#c4f766] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
                      >
                        Sign in to console
                      </button>
                    </>
                  ) : (
                    <>
                      New to EDOC?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('signup', true)}
                        className="text-[#a6eb2e] hover:text-[#c4f766] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
                      >
                        Create an account
                      </button>
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* Subtle Public Legal & Compliance Links Below Card */}
            <nav
              aria-label="Legal and Support Links"
              className="w-full max-w-[432px] mt-4 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-zinc-500"
            >
              {PUBLIC_LEGAL_ROUTES.map((route, idx) => (
                <React.Fragment key={route.path}>
                  {idx > 0 && (
                    <span className="text-zinc-700" aria-hidden="true">
                      ·
                    </span>
                  )}
                  <a
                    href={route.path}
                    onClick={(e) => {
                      if (
                        e.metaKey ||
                        e.ctrlKey ||
                        e.shiftKey ||
                        e.altKey ||
                        e.button !== 0
                      ) {
                        return;
                      }
                      e.preventDefault();
                      navigateToPath(route.path);
                    }}
                    className="hover:text-zinc-300 transition-colors whitespace-nowrap"
                  >
                    {route.shortLabel}
                  </a>
                </React.Fragment>
              ))}
            </nav>
          </div>
        </div>
      </main>
    </div>
  );
};
