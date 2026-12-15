import { useState } from 'react';
import { ArrowLeft, ArrowRight, CircleHelp, Headphones, Laptop, Search, ShieldCheck } from 'lucide-react';
import { GUIDES, searchGuides, type Guide } from './knowledgeContent';

const ICONS: Record<Guide['id'], JSX.Element> = {
  account: <ShieldCheck size={19} />,
  devices: <Laptop size={19} />,
  faq: <CircleHelp size={19} />,
};

export function KnowledgePage({ onCreate }: { onCreate: () => void }) {
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<Guide['id'] | null>(null);
  const open = GUIDES.find((guide) => guide.id === openId);
  const results = searchGuides(query);

  const contact = (
    <div className="knowledge-contact">
      <div className="contact-icon"><Headphones size={20} /></div>
      <div><strong>Couldn’t find what you’re looking for?</strong><p>Our support team can help you with anything else.</p></div>
      <button className="button button-primary" onClick={onCreate}>Contact support <ArrowRight size={15} /></button>
    </div>
  );

  if (open) {
    return (
      <section className="knowledge-page">
        <button className="text-button" onClick={() => setOpenId(null)}><ArrowLeft size={15} /> Back to knowledge base</button>
        <div className="eyebrow"><span className="eyebrow-dot" /> {open.type}</div>
        <h1>{open.title}</h1>
        <p className="welcome-subtitle">{open.description}</p>
        <div className="knowledge-article">
          {open.sections.map((section) => (
            <section key={section.heading} className="panel knowledge-section">
              <h2>{section.heading}</h2>
              {section.body && <p>{section.body}</p>}
              {section.steps && <ol>{section.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
            </section>
          ))}
        </div>
        {contact}
      </section>
    );
  }

  return (
    <section className="knowledge-page">
      <div className="eyebrow"><span className="eyebrow-dot" /> SELF-SERVICE SUPPORT</div>
      <h1>Knowledge base</h1>
      <p className="welcome-subtitle">Find quick answers and helpful guides from our support team.</p>
      <label className="knowledge-search"><Search size={18} /><input placeholder="What can we help you find?" aria-label="Search knowledge base" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      {results.length ? (
        <div className="knowledge-grid">
          {results.map((guide) => (
            <button className="knowledge-card" key={guide.id} onClick={() => setOpenId(guide.id)}>
              <span className="knowledge-icon">{ICONS[guide.id]}</span>
              <span className="knowledge-type">{guide.type}</span>
              <strong>{guide.title}</strong>
              <span className="knowledge-description">{guide.description}</span>
              <span className="knowledge-link">Read guide <ArrowRight size={15} /></span>
            </button>
          ))}
        </div>
      ) : (
        <p className="hover-card-empty" role="status">No guides match “{query}”. Try different words, or contact support below.</p>
      )}
      {contact}
    </section>
  );
}
