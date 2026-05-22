import React, { useState } from 'react'
import { useStore } from '../store/useStore'
import { KeyRound, Mail, LogIn, ShieldCheck, Lock, AlertCircle, RefreshCw, User, UserPlus, ArrowLeft, CheckCircle2, LockKeyhole } from 'lucide-react'

export const Login: React.FC = () => {
  const { login, signup, loginWithOAuth, forgotPassword, resetPassword, authLoading, authError } = useStore()
  
  // View state machine
  const [view, setView] = useState<'login' | 'signup' | 'forgot_password' | 'reset_password'>('login')
  
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'employee' | 'hr_admin'>('employee')
  const [name, setName] = useState('')
  
  // Password Recovery specific state
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  
  // Info & local validation messaging
  const [localError, setLocalError] = useState<string | null>(null)
  const [successInfo, setSuccessInfo] = useState<string | null>(null)
  
  // Simulated OAuth Overlay State
  const [oauthProvider, setOauthProvider] = useState<'google' | 'microsoft' | null>(null)
  const [oauthStep, setOauthStep] = useState<'choose' | 'loading'>('choose')
  const [oauthLoadingText, setOauthLoadingText] = useState('')

  const handleValidationReset = () => {
    setLocalError(null)
    setSuccessInfo(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    handleValidationReset()

    if (view === 'login') {
      if (!email || !password) return
      await login(email, password)
    } 
    
    else if (view === 'signup') {
      if (!email || !password) return
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters long')
        return
      }
      await signup(email, password, role, name || undefined)
    } 
    
    else if (view === 'forgot_password') {
      if (!email) return
      const res = await forgotPassword(email)
      if (res.success) {
        setSuccessInfo(res.message)
        // For development/sandbox ease, automatically pre-fill the generated token
        if (res.resetToken) {
          setResetToken(res.resetToken)
        }
        // Transition to reset screen after a slight delay
        setTimeout(() => {
          setView('reset_password')
        }, 1500)
      }
    } 
    
    else if (view === 'reset_password') {
      if (!resetToken || !newPassword || !confirmPassword) {
        setLocalError('All fields are required')
        return
      }
      if (newPassword !== confirmPassword) {
        setLocalError('Passwords do not match')
        return
      }
      if (newPassword.length < 8) {
        setLocalError('New password must be at least 8 characters long')
        return
      }
      const res = await resetPassword(resetToken, newPassword)
      if (res.success) {
        setSuccessInfo('Password reset successfully! Redirecting to login...')
        setTimeout(() => {
          setView('login')
          setPassword('')
          setNewPassword('')
          setConfirmPassword('')
          setResetToken('')
          handleValidationReset()
        }, 2000)
      }
    }
  }

  const handleOAuthClick = (provider: 'google' | 'microsoft') => {
    setOauthProvider(provider)
    setOauthStep('choose')
  }

  const handleSelectOAuthAccount = async (selectedEmail: string, selectedName: string) => {
    setOauthStep('loading')
    
    const steps = [
      'Connecting to authentication server...',
      'Validating provider security certificate...',
      'Exchanging secure token...',
      'Creating local JWT session...'
    ]
    
    for (let i = 0; i < steps.length; i++) {
      setOauthLoadingText(steps[i])
      await new Promise(resolve => setTimeout(resolve, 600))
    }
    
    const success = await loginWithOAuth(oauthProvider!, selectedEmail, selectedName)
    if (success) {
      setOauthProvider(null)
    } else {
      setOauthStep('choose')
    }
  }

  const renderHeader = () => {
    switch (view) {
      case 'signup':
        return {
          title: "Create Your TalentIQ Account",
          subtitle: "Register to access HR Copilot & demographics analytics"
        }
      case 'forgot_password':
        return {
          title: "Recover Your Password",
          subtitle: "Enter your corporate email to generate a secure reset token"
        }
      case 'reset_password':
        return {
          title: "Set New Password",
          subtitle: "Enter the verification token and choose your new password"
        }
      case 'login':
      default:
        return {
          title: "Welcome to TalentIQ",
          subtitle: "HR Knowledge Copilot & Demographics Analytics"
        }
    }
  }

  const headerInfo = renderHeader()

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-4 font-sans select-none">
      
      <div className="max-w-md w-full animate-scaleUp">
        {/* Brand / Logo */}
        <div className="text-center mb-6">
          <div className="bg-zinc-900 w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3.5 border border-zinc-800 scale-100 hover:border-zinc-700 transition-colors duration-200 cursor-pointer">
            <span className="text-xl font-bold text-white tracking-widest leading-none">T</span>
          </div>
          <h2 className="text-xl font-bold text-zinc-100 tracking-tight leading-tight">
            {headerInfo.title}
          </h2>
          <p className="text-xs text-zinc-400 font-medium mt-1">
            {headerInfo.subtitle}
          </p>
        </div>

        {/* Form Credentials Card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6.5 shadow-xl relative">
          
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            
            {/* Server auth error message */}
            {authError && (
              <div className="flex items-start gap-2.5 bg-rose-950/20 border border-rose-900/50 text-rose-300 text-xs font-semibold p-3 rounded-lg animate-shake">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            {/* Local verification validation message */}
            {localError && (
              <div className="flex items-start gap-2.5 bg-rose-950/20 border border-rose-900/50 text-rose-300 text-xs font-semibold p-3 rounded-lg animate-shake">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{localError}</span>
              </div>
            )}

            {/* Success notification banner */}
            {successInfo && (
              <div className="flex items-start gap-2.5 bg-emerald-950/20 border border-emerald-900/50 text-emerald-300 text-xs font-semibold p-3 rounded-lg animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>{successInfo}</span>
              </div>
            )}

            {/* View: forgot_password */}
            {view === 'forgot_password' && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="recovery-email" className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-0.5">
                    Email Address
                  </label>
                  <div className="relative group">
                    <Mail className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500 group-focus-within:text-zinc-300 transition-colors" />
                    <input
                      id="recovery-email"
                      type="email"
                      required
                      placeholder="name@company.com"
                      disabled={authLoading}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9.5 pr-3 py-2 text-zinc-200 placeholder:text-zinc-600 text-xs font-medium focus:outline-none focus:border-zinc-600 transition-all disabled:opacity-50"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-zinc-100 hover:bg-zinc-200 py-2.5 px-4 rounded-lg text-xs font-bold text-zinc-900 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {authLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Requesting Link...
                    </>
                  ) : (
                    "Request Reset Token"
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setView('login')
                    handleValidationReset()
                  }}
                  className="flex items-center justify-center gap-1.5 text-zinc-400 hover:text-zinc-200 text-xs font-bold transition-all py-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>
              </div>
            )}

            {/* View: reset_password */}
            {view === 'reset_password' && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="token-input" className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-0.5">
                    Verification Token (JWT)
                  </label>
                  <div className="relative group">
                    <LockKeyhole className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500 group-focus-within:text-zinc-300 transition-colors" />
                    <input
                      id="token-input"
                      type="text"
                      required
                      placeholder="Paste your reset token here..."
                      disabled={authLoading}
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9.5 pr-3 py-2 text-zinc-200 placeholder:text-zinc-650 text-xs font-mono font-medium focus:outline-none focus:border-zinc-600 transition-all disabled:opacity-50"
                    />
                  </div>
                  <span className="text-[9px] text-zinc-500 font-semibold italic ml-0.5">
                    * Note: Generated token is pre-filled in sandbox mode for your convenience!
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="new-password" className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-0.5">
                    New Password
                  </label>
                  <div className="relative group">
                    <KeyRound className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500 group-focus-within:text-zinc-300 transition-colors" />
                    <input
                      id="new-password"
                      type="password"
                      required
                      placeholder="Enter Password"
                      disabled={authLoading}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9.5 pr-3 py-2 text-zinc-200 placeholder:text-zinc-600 text-xs font-medium focus:outline-none focus:border-zinc-600 transition-all disabled:opacity-50"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="confirm-password" className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-0.5">
                    Confirm New Password
                  </label>
                  <div className="relative group">
                    <KeyRound className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500 group-focus-within:text-zinc-300 transition-colors" />
                    <input
                      id="confirm-password"
                      type="password"
                      required
                      placeholder="Enter Password"
                      disabled={authLoading}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9.5 pr-3 py-2 text-zinc-200 placeholder:text-zinc-600 text-xs font-medium focus:outline-none focus:border-zinc-600 transition-all disabled:opacity-50"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-zinc-100 hover:bg-zinc-200 py-2.5 px-4 rounded-lg text-xs font-bold text-zinc-900 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {authLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Resetting Password...
                    </>
                  ) : (
                    "Reset Password"
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setView('login')
                    handleValidationReset()
                  }}
                  className="flex items-center justify-center gap-1.5 text-zinc-400 hover:text-zinc-200 text-xs font-bold transition-all py-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>
              </div>
            )}

            {/* View: login / signup */}
            {(view === 'login' || view === 'signup') && (
              <>
                {/* Optional Full Name Input - Sign Up Mode Only */}
                {view === 'signup' && (
                  <div className="flex flex-col gap-1.5 animate-fadeIn">
                    <label htmlFor="name" className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-0.5">
                      Full Name (Optional)
                    </label>
                    <div className="relative group">
                      <User className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500 group-focus-within:text-zinc-300 transition-colors" />
                      <input
                        id="name"
                        type="text"
                        placeholder="Alex Vance"
                        disabled={authLoading}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9.5 pr-3 py-2 text-zinc-200 placeholder:text-zinc-600 text-xs font-medium focus:outline-none focus:border-zinc-600 transition-all disabled:opacity-50"
                      />
                    </div>
                  </div>
                )}

                {/* Email input group */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email" className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-0.5">
                    Corporate Email Address
                  </label>
                  <div className="relative group">
                    <Mail className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500 group-focus-within:text-zinc-300 transition-colors" />
                    <input
                      id="email"
                      type="email"
                      required
                      placeholder="name@company.com"
                      disabled={authLoading}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9.5 pr-3 py-2 text-zinc-200 placeholder:text-zinc-600 text-xs font-medium focus:outline-none focus:border-zinc-600 transition-all disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Password input group */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center px-0.5">
                    <label htmlFor="password" className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                      Password
                    </label>
                    {view === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setView('forgot_password')
                          handleValidationReset()
                        }}
                        className="text-[10px] font-semibold text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div className="relative group">
                    <KeyRound className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500 group-focus-within:text-zinc-300 transition-colors" />
                    <input
                      id="password"
                      type="password"
                      required
                      placeholder="••••••••"
                      disabled={authLoading}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9.5 pr-3 py-2 text-zinc-200 placeholder:text-zinc-600 text-xs font-medium focus:outline-none focus:border-zinc-600 transition-all disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Segmented Corporate Role Toggle Selector - Sign Up Mode Only */}
                {view === 'signup' && (
                  <div className="flex flex-col gap-1.5 animate-fadeIn">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-0.5">
                      Corporate Role
                    </label>
                    <div className="grid grid-cols-2 gap-2 bg-zinc-950 p-1 border border-zinc-800 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setRole('employee')}
                        className={`py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                          role === 'employee'
                            ? 'bg-zinc-100 text-zinc-950 border border-zinc-200 font-extrabold shadow-sm'
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        Employee
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole('hr_admin')}
                        className={`py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                          role === 'hr_admin'
                            ? 'bg-zinc-100 text-zinc-950 border border-zinc-200 font-extrabold shadow-sm'
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        HR Admin
                      </button>
                    </div>
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-zinc-100 hover:bg-zinc-200 py-2.5 px-4 rounded-lg text-xs font-bold text-zinc-900 shadow-none cursor-pointer flex items-center justify-center gap-2 hover:scale-[1.005] active:scale-[0.995] transition-all disabled:opacity-50 disabled:pointer-events-none"
                >
                  {authLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      {view === 'signup' ? "Creating Corporate Account..." : "Authenticating..."}
                    </>
                  ) : (
                    <>
                      {view === 'signup' ? (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          Create Corporate Account
                        </>
                      ) : (
                        <>
                          <LogIn className="w-3.5 h-3.5" />
                          Sign In with Credentials
                        </>
                      )}
                    </>
                  )}
                </button>

                {/* Footer Switcher */}
                <div className="text-center mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setView(view === 'signup' ? 'login' : 'signup')
                      handleValidationReset()
                    }}
                    className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                  >
                    {view === 'signup' ? (
                      <>
                        Already have a corporate account? <span className="text-zinc-200 underline underline-offset-4 font-bold">Sign In</span>
                      </>
                    ) : (
                      <>
                        Need a corporate account? <span className="text-zinc-200 underline underline-offset-4 font-bold">Sign Up</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Divider */}
                <div className="flex items-center gap-3 my-0.5">
                  <div className="h-[1px] bg-zinc-800 flex-1"></div>
                  <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Or Sign In With</span>
                  <div className="h-[1px] bg-zinc-800 flex-1"></div>
                </div>

                {/* OAuth Buttons */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleOAuthClick('google')}
                    disabled={authLoading}
                    className="bg-zinc-950 hover:bg-zinc-900/60 border border-zinc-800 rounded-lg py-2.5 px-4 text-xs font-semibold text-zinc-300 hover:text-white flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 disabled:pointer-events-none"
                  >
                    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                    </svg>
                    Google
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOAuthClick('microsoft')}
                    disabled={authLoading}
                    className="bg-zinc-950 hover:bg-zinc-900/60 border border-zinc-800 rounded-lg py-2.5 px-4 text-xs font-semibold text-zinc-300 hover:text-white flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 disabled:pointer-events-none"
                  >
                    <div className="grid grid-cols-2 gap-[2px] w-3 h-3 shrink-0">
                      <div className="bg-orange-500"></div>
                      <div className="bg-green-500"></div>
                      <div className="bg-blue-500"></div>
                      <div className="bg-yellow-500"></div>
                    </div>
                    Microsoft
                  </button>
                </div>
              </>
            )}

          </form>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* HIGH-FIDELITY SIMULATED OAUTH CONTEXT OVERLAY MODAL */}
      {/* ========================================================================= */}
      {oauthProvider && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-850 rounded-xl w-full max-w-md shadow-2xl overflow-hidden animate-scaleUp">
            
            {/* Browser Header Bar */}
            <div className="bg-zinc-950 px-4 py-3 border-b border-zinc-855 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-zinc-800"></div>
                <div className="w-2 h-2 rounded-full bg-zinc-800"></div>
                <div className="w-2 h-2 rounded-full bg-zinc-800"></div>
              </div>
              <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-3 py-1 rounded-md text-[10px] font-medium text-zinc-400 w-64 justify-center">
                <Lock className="w-3 h-3 text-zinc-400" />
                <span>auth.{oauthProvider}.com/oauth/v2/authorize</span>
              </div>
              <button 
                onClick={() => setOauthProvider(null)}
                className="text-zinc-500 hover:text-zinc-300 text-xs font-bold transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Choosing Stage */}
            {oauthStep === 'choose' ? (
              <div className="p-6 flex flex-col items-center">
                {oauthProvider === 'google' ? (
                  <div className="flex flex-col items-center text-center">
                    <svg className="w-9 h-9 mb-3 shrink-0" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#f4f4f5"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#e4e4e7"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" fill="#d4d4d8"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#a1a1aa"/>
                    </svg>
                    <h3 className="text-sm font-bold text-zinc-100">Sign in with Google</h3>
                    <p className="text-xs text-zinc-400 mt-1">to continue to <strong>TalentIQ Portal</strong></p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <div className="grid grid-cols-2 gap-[3px] w-8 h-8 shrink-0 mb-3">
                      <div className="bg-zinc-700"></div>
                      <div className="bg-zinc-600"></div>
                      <div className="bg-zinc-500"></div>
                      <div className="bg-zinc-400"></div>
                    </div>
                    <h3 className="text-sm font-bold text-zinc-100">Sign in with Microsoft</h3>
                    <p className="text-xs text-zinc-400 mt-1">to continue to <strong>TalentIQ Portal</strong></p>
                  </div>
                )}

                {/* Account selector list */}
                <div className="w-full flex flex-col gap-2 mt-6 border-t border-zinc-800 pt-4">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider ml-1 mb-1">Select account</p>
                  
                  {/* Account 1 */}
                  <button
                    onClick={() => handleSelectOAuthAccount('alex.hr@company.com', 'Alex Vance')}
                    className="w-full text-left bg-zinc-950/40 hover:bg-zinc-800/40 border border-zinc-850 rounded-lg p-3 flex items-center gap-3 transition-colors cursor-pointer group"
                  >
                    <div className="w-7 h-7 rounded-full bg-zinc-800 border border-zinc-750 flex items-center justify-center text-[10px] font-bold text-zinc-200 shrink-0">
                      AV
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-zinc-200 truncate leading-tight group-hover:text-white transition-colors">Alex Vance</p>
                      <p className="text-[10px] text-zinc-500 truncate mt-0.5">alex.hr@company.com</p>
                    </div>
                    <span className="text-[9px] bg-zinc-850 border border-zinc-750 text-zinc-400 font-bold px-1.5 py-0.5 rounded-md uppercase shrink-0">
                      HR Admin
                    </span>
                  </button>

                  {/* Account 2 */}
                  <button
                    onClick={() => handleSelectOAuthAccount('sarah.staff@company.com', 'Sarah Connor')}
                    className="w-full text-left bg-zinc-950/40 hover:bg-zinc-800/40 border border-zinc-850 rounded-lg p-3 flex items-center gap-3 transition-colors cursor-pointer group"
                  >
                    <div className="w-7 h-7 rounded-full bg-zinc-800 border border-zinc-750 flex items-center justify-center text-[10px] font-bold text-zinc-200 shrink-0">
                      SC
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-zinc-200 truncate leading-tight group-hover:text-white transition-colors">Sarah Connor</p>
                      <p className="text-[10px] text-zinc-500 truncate mt-0.5">sarah.staff@company.com</p>
                    </div>
                    <span className="text-[9px] bg-zinc-850 border border-zinc-750 text-zinc-400 font-bold px-1.5 py-0.5 rounded-md uppercase shrink-0">
                      Employee
                    </span>
                  </button>
                  
                  {/* Account 3 */}
                  <button
                    onClick={() => handleSelectOAuthAccount('devon.staff@company.com', 'Devon Miller')}
                    className="w-full text-left bg-zinc-950/40 hover:bg-zinc-800/40 border border-zinc-850 rounded-lg p-3 flex items-center gap-3 transition-colors cursor-pointer group"
                  >
                    <div className="w-7 h-7 rounded-full bg-zinc-850 border border-zinc-750 flex items-center justify-center text-[10px] font-bold text-zinc-200 shrink-0">
                      DM
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-zinc-200 truncate leading-tight group-hover:text-white transition-colors">Devon Miller</p>
                      <p className="text-[10px] text-zinc-500 truncate mt-0.5">devon.staff@company.com</p>
                    </div>
                    <span className="text-[9px] bg-zinc-850 border border-zinc-750 text-zinc-400 font-bold px-1.5 py-0.5 rounded-md uppercase shrink-0">
                      Employee
                    </span>
                  </button>
                </div>

                <div className="mt-6 text-[10px] text-zinc-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Secure 256-bit OAuth Sandbox Session</span>
                </div>
              </div>
            ) : (
              /* Verification/Loading Stage */
              <div className="p-8 flex flex-col items-center text-center justify-center h-[320px]">
                <div className="relative w-12 h-12 mb-6">
                  <div className="absolute inset-0 rounded-full border-4 border-zinc-800"></div>
                  <div className="absolute inset-0 rounded-full border-4 border-zinc-200 border-t-transparent animate-spin"></div>
                  <Lock className="w-4 h-4 text-zinc-400 absolute inset-0 m-auto animate-pulse" />
                </div>
                <h4 className="text-sm font-bold text-zinc-200 animate-pulse">Exchanging credentials...</h4>
                <p className="text-xs text-zinc-500 max-w-xs mt-2.5 font-medium leading-relaxed">
                  {oauthLoadingText}
                </p>
              </div>
            )}
            
            {/* browser footer */}
            <div className="bg-zinc-950 px-6 py-4 border-t border-zinc-850 flex justify-between items-center text-[10px] text-zinc-500">
              <span>TalentIQ Secure Authenticator v2.1</span>
              <span>Help | Terms | Privacy</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
