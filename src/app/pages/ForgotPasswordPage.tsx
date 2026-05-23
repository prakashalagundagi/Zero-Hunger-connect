import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../components/ui/card';
import { authAPI } from '../services/api';
import { setToken } from '../services/api';
import { toast } from 'sonner';
import { ArrowLeft, Eye, EyeOff, CheckCircle2, ShieldCheck, KeyRound } from 'lucide-react';

type Step = 'email' | 'questions' | 'reset' | 'success';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('email');
  const [isLoading, setIsLoading] = useState(false);

  // Step 1 — email
  const [email, setEmail] = useState('');

  // Step 2 — security questions
  const [questions, setQuestions] = useState<{ q1: string; q2: string; q3: string }>({ q1: '', q2: '', q3: '' });
  const [answers, setAnswers] = useState({ a1: '', a2: '', a3: '' });

  // Step 3 — reset password
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // ── Step 1: submit email ──────────────────────────────────────────────────
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await authAPI.forgotPassword(email);
      if (res.step === 'questions' && res.questions) {
        setQuestions(res.questions);
        setStep('questions');
      }
    } catch (err: any) {
      toast.error(err.message || 'No account found with this email.');
    } finally {
      setIsLoading(false);
    }
  };

  // ── Step 2: verify answers ────────────────────────────────────────────────
  const handleAnswersSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answers.a1.trim() || !answers.a2.trim() || !answers.a3.trim()) {
      toast.error('Please answer all 3 questions.');
      return;
    }
    setIsLoading(true);
    try {
      const res = await authAPI.forgotPassword(email, answers);
      if (res.step === 'verified' && res.resetToken) {
        setResetToken(res.resetToken);
        toast.success('Identity verified! Set your new password.');
        setStep('reset');
      }
    } catch (err: any) {
      toast.error(err.message || 'One or more answers are incorrect.');
    } finally {
      setIsLoading(false);
    }
  };

  // ── Step 3: reset password ────────────────────────────────────────────────
  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    try {
      const res = await authAPI.resetPassword(email, resetToken, newPassword);
      // Auto-login
      setToken(res.token);
      localStorage.setItem('zhc_current_user', JSON.stringify(res.user));
      setStep('success');
    } catch (err: any) {
      toast.error(err.message || 'Failed to reset password. Please start over.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      {/* ── Step indicators ── */}
      <div className="flex items-center justify-center gap-2 pt-6 px-6">
        {(['email', 'questions', 'reset'] as Step[]).map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
              step === s ? 'bg-green-600 text-white' :
              ['questions', 'reset', 'success'].indexOf(step) > i ? 'bg-green-200 text-green-700' :
              'bg-gray-200 text-gray-500'
            }`}>
              {['questions', 'reset', 'success'].indexOf(step) > i ? '✓' : i + 1}
            </div>
            {i < 2 && <div className={`h-0.5 w-8 ${['questions', 'reset', 'success'].indexOf(step) > i ? 'bg-green-400' : 'bg-gray-200'}`} />}
          </div>
        ))}
      </div>

      {/* ── Step 1: Email ── */}
      {step === 'email' && (
        <>
          <CardHeader>
            <CardTitle>Forgot Password</CardTitle>
            <CardDescription>Enter your registered email address</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full bg-green-600 hover:bg-green-700" disabled={isLoading}>
                {isLoading ? 'Checking...' : 'Continue'}
              </Button>
            </form>
          </CardContent>
        </>
      )}

      {/* ── Step 2: Security Questions ── */}
      {step === 'questions' && (
        <>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-green-600" />
              <CardTitle>Security Verification</CardTitle>
            </div>
            <CardDescription>Answer your 3 security questions to verify your identity</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAnswersSubmit} className="space-y-5">
              {[
                { q: questions.q1, key: 'a1' as const, label: 'Question 1' },
                { q: questions.q2, key: 'a2' as const, label: 'Question 2' },
                { q: questions.q3, key: 'a3' as const, label: 'Question 3' },
              ].map(({ q, key, label }) => (
                <div key={key} className="space-y-2">
                  <Label>{label}</Label>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 mb-1">
                    {q}
                  </div>
                  <Input
                    placeholder="Your answer"
                    value={answers[key]}
                    onChange={(e) => setAnswers(prev => ({ ...prev, [key]: e.target.value }))}
                    required
                  />
                </div>
              ))}
              <Button type="submit" className="w-full bg-green-600 hover:bg-green-700" disabled={isLoading}>
                {isLoading ? 'Verifying...' : 'Verify Identity'}
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => setStep('email')}>
                <ArrowLeft className="w-4 h-4 mr-1" /> Back
              </Button>
            </form>
          </CardContent>
        </>
      )}

      {/* ── Step 3: Reset Password ── */}
      {step === 'reset' && (
        <>
          <CardHeader>
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-green-600" />
              <CardTitle>Set New Password</CardTitle>
            </div>
            <CardDescription>Choose a strong new password for your account</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="newPassword">New Password</Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showNew ? 'text' : 'password'}
                    placeholder="Min. 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirm ? 'text' : 'password'}
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword && newPassword !== confirmPassword && (
                  <p className="text-xs text-red-500">Passwords do not match</p>
                )}
                {confirmPassword && newPassword === confirmPassword && (
                  <p className="text-xs text-green-600">✓ Passwords match</p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full bg-green-600 hover:bg-green-700"
                disabled={isLoading || newPassword !== confirmPassword || newPassword.length < 6}
              >
                {isLoading ? 'Resetting...' : 'Reset Password'}
              </Button>
            </form>
          </CardContent>
        </>
      )}

      {/* ── Step 4: Success ── */}
      {step === 'success' && (
        <>
          <CardHeader>
            <CardTitle>Password Reset!</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-6 space-y-4">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-12 h-12 text-green-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-1">Password Changed Successfully!</h3>
                <p className="text-sm text-gray-600">Your password has been reset. You are now logged in.</p>
              </div>
              <Button
                className="w-full bg-green-600 hover:bg-green-700"
                onClick={() => navigate('/')}
              >
                Go to Dashboard →
              </Button>
            </div>
          </CardContent>
        </>
      )}

      {step !== 'success' && (
        <CardFooter className="flex justify-center">
          <Link to="/login" className="flex items-center text-sm text-gray-600 hover:text-green-600">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back to Login
          </Link>
        </CardFooter>
      )}
    </Card>
  );
}
