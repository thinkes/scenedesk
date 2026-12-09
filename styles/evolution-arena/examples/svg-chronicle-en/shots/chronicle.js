// Timeline-as-Code chronicle definition: 3 equal neutral AI labs x 6 distinct eras (2024 - 2026).
// Every version is a released model and every date its release month; sources in TREATMENT.md (Versions and dates).
export const STEP_SECONDS = 4.8;
export const COLD_OPEN_SECONDS = 4.8;
export const TOTAL_SECONDS = 36.0;

export const LANES = [
  {
    id: 'openai',
    name: 'OpenAI',
    pill: 'OpenAI · GPT',
    color: '#2dd4bf',
    generations: [
      { version: 'GPT-4o', date: '2024.05', tier: 0 },
      { version: 'o1-preview', date: '2024.09', tier: 1 },
      { version: 'OpenAI o3', date: '2025.04', tier: 2 },
      { version: 'GPT-5', date: '2025.08', tier: 3 },
      { version: 'GPT-5.4 Pro', date: '2026.03', tier: 4 },
      { version: 'GPT-6 Astra', date: '2026.09', tier: 5 },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    pill: 'Anthropic · Claude',
    color: '#fb923c',
    generations: [
      { version: 'Claude 3.5 Sonnet', date: '2024.06', tier: 0 },
      { version: 'Claude 3.5 (1022)', date: '2024.10', tier: 1 },
      { version: 'Claude 3.7 Sonnet', date: '2025.02', tier: 2 },
      { version: 'Claude Sonnet 4.5', date: '2025.09', tier: 3 },
      { version: 'Claude Opus 5', date: '2026.07', tier: 4 },
      { version: 'Claude Opus 5.5', date: '2026.09', tier: 5 },
    ],
  },
  {
    id: 'google',
    name: 'Google',
    pill: 'Google · Gemini',
    color: '#60a5fa',
    generations: [
      { version: 'Gemini 1.5 Pro', date: '2024.05', tier: 0 },
      { version: 'Gemini 2.0 Flash', date: '2024.12', tier: 1 },
      { version: 'Gemini 2.5 Pro', date: '2025.03', tier: 2 },
      { version: 'Gemini 3 Pro', date: '2025.11', tier: 3 },
      { version: 'Gemini 3.1 Pro', date: '2026.02', tier: 4 },
      { version: 'Gemini 4 Carbon', date: '2026.11', tier: 5 },
    ],
  },
];
