export interface GuideSection {
  heading: string;
  /** Short paragraph, or a list of steps when `steps` is given. */
  body?: string;
  steps?: string[];
}

export interface Guide {
  id: 'account' | 'devices' | 'faq';
  type: string;
  title: string;
  description: string;
  sections: GuideSection[];
}

export const GUIDES: Guide[] = [
  {
    id: 'account',
    type: 'ACCOUNT & ACCESS',
    title: 'Getting started with your account',
    description: 'Password resets, multi-factor authentication, and access requests.',
    sections: [
      { heading: 'Reset a forgotten password', steps: ['Open a new ticket and choose the IT department.', 'Set the priority to High and say which account is locked.', 'Support will verify who you are and give you a temporary password.', 'Sign in and change it from Settings straight away.'] },
      { heading: 'Multi-factor authentication', body: 'If you lose your phone or your codes stop working, open a ticket and mention multi-factor authentication. Support will reset it after confirming your identity.' },
      { heading: 'Ask for access to a system', steps: ['Open a ticket in the department that owns the system.', 'Name the system and the level of access you need.', 'Add your manager’s name so the request can be approved quickly.'] },
      { heading: 'Update your details', body: 'You can change your name and department in Settings. Your email address and role can only be changed by an administrator.' },
    ],
  },
  {
    id: 'devices',
    type: 'DEVICES & HARDWARE',
    title: 'Set up your work devices',
    description: 'Guides for laptops, printers, Wi-Fi, and other equipment.',
    sections: [
      { heading: 'Laptop will not connect to Wi-Fi', steps: ['Turn Wi-Fi off and on, then choose the company network again.', 'Restart the laptop.', 'Forget the network and reconnect with your work credentials.', 'Still failing? Open a ticket with the exact error message and your location.'] },
      { heading: 'Printer problems', steps: ['Check the printer has paper and no error light.', 'Remove the printer from your laptop and add it again.', 'If the printer is offline for everyone, open a ticket with the printer’s name or the label on its side.'] },
      { heading: 'Request new equipment', body: 'Open a ticket in IT, describe what you need and why. Include your manager’s name; equipment requests need their approval.' },
      { heading: 'Lost or stolen device', body: 'Open a Critical ticket immediately so support can lock the device and protect company data.' },
    ],
  },
  {
    id: 'faq',
    type: 'COMMON QUESTIONS',
    title: 'Frequently asked questions',
    description: 'Quick answers to the most common support questions.',
    sections: [
      { heading: 'How do I get help?', body: 'Choose New ticket, pick the right department and priority, and describe the problem. You can follow it from the Tickets page.' },
      { heading: 'How do I know when someone replies?', body: 'Open your ticket to read the comments and history. Support staff write their replies there, and you can answer in the same place.' },
      { heading: 'What do the priorities mean?', body: 'Low: a question or small request. Medium: it affects your work but you can continue. High: you are blocked. Critical: many people are affected or data is at risk.' },
      { heading: 'Why am I signed out?', body: 'Sessions expire after a while for safety. Sign in again and you will return to the page you were on. After five wrong passwords sign-in is paused for 15 minutes.' },
      { heading: 'Can I see other people’s tickets?', body: 'No. Employees only see their own tickets. Support staff and administrators can see every ticket.' },
    ],
  },
];

/** Guides whose title, description or content contains every word typed. */
export function searchGuides(query: string, guides: Guide[] = GUIDES): Guide[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return guides;
  return guides.filter((guide) => {
    const text = [
      guide.title, guide.description, guide.type,
      ...guide.sections.flatMap((section) => [section.heading, section.body ?? '', ...(section.steps ?? [])]),
    ].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
