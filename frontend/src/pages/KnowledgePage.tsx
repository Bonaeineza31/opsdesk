import { ArrowRight, CircleHelp, Headphones, Laptop, Search, ShieldCheck } from 'lucide-react';

const GUIDES = [
  { icon: <ShieldCheck size={19} />, type: 'ACCOUNT & ACCESS', title: 'Getting started with your account', description: 'Password resets, multi-factor authentication, and access requests.' },
  { icon: <Laptop size={19} />, type: 'DEVICES & HARDWARE', title: 'Set up your work devices', description: 'Guides for laptops, printers, Wi-Fi, and other equipment.' },
  { icon: <CircleHelp size={19} />, type: 'COMMON QUESTIONS', title: 'Frequently asked questions', description: 'Quick answers to the most common support questions.' },
];

export function KnowledgePage({ onCreate }: { onCreate: () => void }) {
  return (
    <section className="knowledge-page">
      <div className="eyebrow"><span className="eyebrow-dot" /> SELF-SERVICE SUPPORT</div>
      <h1>Knowledge base</h1>
      <p className="welcome-subtitle">Find quick answers and helpful guides from our support team.</p>
      <label className="knowledge-search"><Search size={18} /><input placeholder="What can we help you find?" aria-label="Search knowledge base" /></label>
      <div className="knowledge-grid">
        {GUIDES.map((guide) => (
          <button className="knowledge-card" key={guide.title}>
            <span className="knowledge-icon">{guide.icon}</span>
            <span className="knowledge-type">{guide.type}</span>
            <strong>{guide.title}</strong>
            <span className="knowledge-description">{guide.description}</span>
            <span className="knowledge-link">Read guide <ArrowRight size={15} /></span>
          </button>
        ))}
      </div>
      <div className="knowledge-contact">
        <div className="contact-icon"><Headphones size={20} /></div>
        <div><strong>Couldn’t find what you’re looking for?</strong><p>Our support team can help you with anything else.</p></div>
        <button className="button button-primary" onClick={onCreate}>Contact support <ArrowRight size={15} /></button>
      </div>
    </section>
  );
}
