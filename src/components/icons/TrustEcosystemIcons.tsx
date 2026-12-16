import React from 'react';

export type RealAppIconId =
  | 'github'
  | 'linear'
  | 'slack'
  | 'vscode'
  | 'postgres'
  | 'kubernetes'
  | 'aws'
  | 'gcp'
  | 'notion'
  | 'docker'
  | 'vercel'
  | 'stripe'
  | 'excalidraw';

export interface RealAppEcosystemItem {
  id: RealAppIconId;
  name: string;
  category: string;
}

export const REAL_ECOSYSTEM_APPS: RealAppEcosystemItem[] = [
  { id: 'github', name: 'GitHub', category: 'PRs & RFCs' },
  { id: 'linear', name: 'Linear', category: 'Issue Sync' },
  { id: 'slack', name: 'Slack', category: 'Team Huddles' },
  { id: 'vscode', name: 'VS Code', category: 'Diagram-as-Code' },
  { id: 'postgres', name: 'PostgreSQL', category: 'SQL DDL ERDs' },
  { id: 'kubernetes', name: 'Kubernetes', category: 'Cluster Maps' },
  { id: 'aws', name: 'AWS', category: 'VPC Topologies' },
  { id: 'gcp', name: 'Google Cloud', category: 'Cloud Sync' },
  { id: 'notion', name: 'Notion', category: 'Live Embeds' },
  { id: 'docker', name: 'Docker', category: 'Containers' },
  { id: 'vercel', name: 'Vercel', category: 'Edge Flows' },
  { id: 'stripe', name: 'Stripe', category: 'Payment Rails' },
];

export function RealAppIcon({
  app,
  size = 16,
  className = 'shrink-0',
}: {
  app: RealAppIconId;
  size?: number;
  className?: string;
}) {
  switch (app) {
    case 'github':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12 2C6.477 2 2 6.59 2 12.253c0 4.53 2.865 8.374 6.839 9.73.5.095.682-.222.682-.493 0-.244-.009-.89-.014-1.747-2.782.618-3.369-1.375-3.369-1.375-.455-1.184-1.11-1.499-1.11-1.499-.908-.636.069-.623.069-.623 1.004.072 1.532 1.055 1.532 1.055.892 1.566 2.341 1.114 2.91.852.091-.663.35-1.114.636-1.37-2.22-.259-4.555-1.138-4.555-5.063 0-1.119.39-2.033 1.029-2.75-.103-.259-.446-1.302.098-2.713 0 0 .84-.275 2.75 1.05A9.35 9.35 0 0 1 12 6.836c.85.004 1.705.118 2.504.345 1.909-1.325 2.747-1.05 2.747-1.05.546 1.411.202 2.454.1 2.713.64.717 1.028 1.631 1.028 2.75 0 3.935-2.339 4.801-4.566 5.055.359.317.678.943.678 1.901 0 1.372-.012 2.48-.012 2.816 0 .274.18.594.688.492C19.138 20.623 22 16.78 22 12.253 22 6.59 17.523 2 12 2Z"
          />
        </svg>
      );

    case 'linear':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M5.2 14.5L9.5 18.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M4.3 10.6L13.4 19.7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M6.4 7.4L16.6 17.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'slack':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <path d="M9.5 4.5v5a1.5 1.5 0 1 1-3 0v-5a1.5 1.5 0 1 1 3 0Z" stroke="currentColor" strokeWidth="1.75" />
          <path d="M19.5 9.5h-5a1.5 1.5 0 1 1 0-3h5a1.5 1.5 0 1 1 0 3Z" stroke="currentColor" strokeWidth="1.75" />
          <path d="M14.5 19.5v-5a1.5 1.5 0 1 1 3 0v5a1.5 1.5 0 1 1-3 0Z" stroke="currentColor" strokeWidth="1.75" />
          <path d="M4.5 14.5h5a1.5 1.5 0 1 1 0 3h-5a1.5 1.5 0 1 1 0-3Z" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );

    case 'vscode':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <path
            d="M16.8 3.6L20.5 5.4V18.6L16.8 20.4L8.2 13.6L4.6 16.4L3.2 15.3L6.3 12L3.2 8.7L4.6 7.6L8.2 10.4L16.8 3.6Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M16.8 7.5V16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'postgres':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <ellipse cx="12" cy="6.2" rx="7.5" ry="2.9" stroke="currentColor" strokeWidth="1.75" />
          <path d="M4.5 6.2V17.8C4.5 19.4 7.86 20.7 12 20.7C16.14 20.7 19.5 19.4 19.5 17.8V6.2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M4.5 12C4.5 13.6 7.86 14.9 12 14.9C16.14 14.9 19.5 13.6 19.5 12" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );

    case 'kubernetes':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <polygon
            points="12,2.8 19.8,7.3 19.8,16.7 12,21.2 4.2,16.7 4.2,7.3"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" />
          <path d="M12 2.8V9M19.8 7.3L14.6 10.5M19.8 16.7L14.6 13.5M12 21.2V15M4.2 16.7L9.4 13.5M4.2 7.3L9.4 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'aws':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <path
            d="M6.8 14.2H17.2C19.3 14.2 21 12.6 21 10.6C21 8.8 19.6 7.3 17.8 7.1C17.2 4.8 15.1 3.2 12.6 3.2C9.8 3.2 7.5 5.3 7.2 8C5 8.2 3.3 10 3.3 12.2C3.3 13.3 4.8 14.2 6.8 14.2Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M5.5 17.8C9.2 20.1 14.8 20.1 18.8 17.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16.8 16.6L19.2 17.5L18.1 19.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'gcp':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <path
            d="M8.4 18.5H16.6C19.1 18.5 21 16.6 21 14.2C21 12 19.4 10.2 17.2 10C16.5 7.1 14 5 11 5C7.6 5 4.8 7.6 4.6 10.9C3.6 11.7 3 13 3 14.4C3 16.7 4.9 18.5 7.2 18.5H8.4Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="11.5" cy="12.4" r="2.3" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );

    case 'notion':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8.5 16V8L15.5 16V8" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'docker':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="5" y="10" width="3.3" height="3.3" rx="0.6" stroke="currentColor" strokeWidth="1.5" />
          <rect x="9.3" y="10" width="3.3" height="3.3" rx="0.6" stroke="currentColor" strokeWidth="1.5" />
          <rect x="13.6" y="10" width="3.3" height="3.3" rx="0.6" stroke="currentColor" strokeWidth="1.5" />
          <rect x="9.3" y="5.7" width="3.3" height="3.3" rx="0.6" stroke="currentColor" strokeWidth="1.5" />
          <path d="M3 13.8H21C20.4 17.5 17.5 19.8 12.2 19.8C6.6 19.8 3.6 17.6 3 13.8Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );

    case 'vercel':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M12 4L21 19.5H3L12 4Z" />
        </svg>
      );

    case 'stripe':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M15 9.2C14.3 8.5 13.1 8.2 11.9 8.2C10.2 8.2 9.1 9 9.1 10.2C9.1 11.5 10.4 12 12.2 12.4C14 12.8 15.2 13.4 15.2 14.9C15.2 16.3 13.9 17.1 11.9 17.1C10.5 17.1 9.4 16.7 8.6 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'excalidraw':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="4" y="4.5" width="16" height="15" rx="3" stroke="currentColor" strokeWidth="1.75" strokeDasharray="3 1.5" />
          <path d="M8 15L11.2 8.5L13.8 13.2L16.2 10.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export type TrustCredentialId = 'soc2' | 'encryption' | 'local-first' | 'realtime';

export function TrustCredentialIcon({
  credential,
  size = 20,
  className = 'shrink-0',
}: {
  credential: TrustCredentialId;
  size?: number;
  className?: string;
}) {
  switch (credential) {
    case 'soc2':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <path
            d="M12 2.8L19.5 6V11.8C19.5 16.4 16.4 19.9 12 21.4C7.6 19.9 4.5 16.4 4.5 11.8V6L12 2.8Z"
            fill="#c8e6cd"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M8.8 12.2L11 14.4L15.5 9.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'encryption':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="5" y="10.5" width="14" height="10" rx="2.8" fill="#dceeb1" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8.5 10.5V7.5C8.5 5.5 10 4 12 4C14 4 15.5 5.5 15.5 7.5V10.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="12" cy="15.4" r="1.4" fill="currentColor" />
        </svg>
      );

    case 'local-first':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <ellipse cx="12" cy="6.5" rx="7.5" ry="2.8" fill="#f4ecd6" stroke="currentColor" strokeWidth="1.75" />
          <path d="M4.5 6.5V17.5C4.5 19 7.8 20.3 12 20.3C16.2 20.3 19.5 19 19.5 17.5V6.5" fill="#f4ecd6" fillOpacity="0.6" stroke="currentColor" strokeWidth="1.75" />
          <path d="M4.5 12C4.5 13.5 7.8 14.8 12 14.8C16.2 14.8 19.5 13.5 19.5 12" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );

    case 'realtime':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="8.8" fill="#c5b0f4" fillOpacity="0.55" stroke="currentColor" strokeWidth="1.75" />
          <path d="M12 7.5V12.2L15.2 14" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" />
        </svg>
      );
  }
}
