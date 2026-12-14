import { Headphones } from 'lucide-react';

export function LoadingScreen() {
  return <main className="auth-loading"><div className="brand-mark"><Headphones size={20} /></div><span>Connecting to OpsDesk…</span></main>;
}
