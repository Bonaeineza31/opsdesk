export function PageFooter({ onHelp }: { onHelp: () => void }) {
  return (
    <footer className="page-footer">
      <span>© {new Date().getFullYear()} OpsDesk</span>
      <span><i className="footer-live-dot" /> All systems operational</span>
      <button onClick={onHelp}>Help & support</button>
    </footer>
  );
}
