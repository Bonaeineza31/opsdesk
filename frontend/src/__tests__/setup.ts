import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';

// Each test starts at the app's root URL, whatever page the previous one ended on.
afterEach(() => window.history.replaceState(null, '', '/'));
