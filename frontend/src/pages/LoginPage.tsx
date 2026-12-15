import { useState, type FormEvent } from 'react';
import { Activity, ArrowRight, Check, Headphones, ShieldCheck, Sparkles } from 'lucide-react';
import type { AuthenticatedSession } from '../models';
import { login, registerEmployee } from '../services';
import { errorMessage } from '../utils';

export function LoginPage({ initialError, departments, departmentsError = '', onReloadDepartments, onAuthenticated, onClearError }: {
  initialError: string;
  departments: string[];
  departmentsError?: string;
  onReloadDepartments?: () => void;
  onAuthenticated: (session: AuthenticatedSession) => void;
  onClearError: () => void;
}) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [chosenDepartment, setDepartment] = useState('');
  const department = chosenDepartment && departments.includes(chosenDepartment) ? chosenDepartment : departments[0] ?? '';
  const [formError, setFormError] = useState('');
  const displayedError = formError || initialError;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setFormError('');
    onClearError();
    try {
      if (isRegistering) {
        await registerEmployee({ name, email, password, department });
        setIsRegistering(false);
      }
      onAuthenticated(await login(email, password));
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-story">
        <div className="auth-brand"><div className="brand-mark"><Headphones size={21} strokeWidth={2.5} /></div><span>ops<span>desk</span></span></div>
        <div className="auth-story-copy">
          <span className="auth-kicker"><i /> AC MOBILITY · INTERNAL SUPPORT</span>
          <h1>Work moves better when support just works.</h1>
          <p>One place to get help, track requests, and get back to what matters.</p>
          <div className="auth-benefits">
            <div><span><Check size={15} /></span><p><strong>One simple place to ask</strong><small>Get help from the right team without the runaround.</small></p></div>
            <div><span><Activity size={15} /></span><p><strong>Know where things stand</strong><small>Follow every request from open to resolved.</small></p></div>
            <div><span><ShieldCheck size={15} /></span><p><strong>Your requests stay yours</strong><small>Private, role-based access for your workspace.</small></p></div>
          </div>
        </div>
        <div className="auth-story-foot"><span>Thoughtful support. Clear answers.</span><span>OpsDesk · 2026</span></div>
        <div className="auth-orbit auth-orbit-one" /><div className="auth-orbit auth-orbit-two" />
      </section>
      <section className="auth-panel">
        <div className="auth-panel-inner">
          <div className="auth-mobile-brand"><div className="brand-mark"><Headphones size={19} /></div><span>ops<span>desk</span></span></div>
          <div className="auth-form-heading"><div className="auth-form-icon"><Sparkles size={19} /></div><h2>{isRegistering ? 'Create your account' : 'Welcome back'}</h2><p>{isRegistering ? 'Get started with your OpsDesk support workspace.' : 'Sign in to your support workspace to continue.'}</p></div>
          {displayedError && <div className="auth-error" role="alert">{displayedError}</div>}
          {isRegistering && !displayedError && departmentsError && <div className="auth-error" role="alert">Could not load departments. {departmentsError}</div>}
          <form className="auth-form" onSubmit={submit}>
            {isRegistering && <>
              <label>Full name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} placeholder="Your name" /></label>
              <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)} required disabled={!departments.length}>{departments.length ? departments.map((item) => <option key={item}>{item}</option>) : <option value="">No departments available</option>}</select></label>
            </>}
            <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@company.com" /></label>
            <label>Password<input type="password" autoComplete={isRegistering ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={isRegistering ? 6 : undefined} placeholder={isRegistering ? 'At least 6 characters' : 'Enter your password'} /></label>
            <button type="submit" className="button button-primary auth-submit" disabled={isSubmitting}>{isSubmitting ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'} <ArrowRight size={16} /></button>
          </form>
          <div className="auth-switch">{isRegistering ? 'Already have an account?' : 'New to OpsDesk?'} <button onClick={() => { if (!isRegistering) onReloadDepartments?.(); setIsRegistering(!isRegistering); setFormError(''); onClearError(); }}>{isRegistering ? 'Sign in' : 'Create an account'}</button></div>
          <p className="auth-privacy"><ShieldCheck size={14} /> Your account details are protected.</p>
        </div>
      </section>
    </main>
  );
}
