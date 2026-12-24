/**
 * Transactional Email Adapter (Resend HTTP API).
 * Fails honestly when RESEND_API_KEY is not configured rather than faking delivery.
 */

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  provider: 'resend' | 'none';
  messageId?: string;
  error?: string;
}

export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isEmailConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim() && env.EMAIL_FROM?.trim());
}

export function buildWorkspaceInviteEmail(params: {
  inviterName: string;
  workspaceName: string;
  role: string;
  acceptUrl: string;
}): Omit<EmailMessage, 'to'> {
  const safeInviter = escapeHtml(params.inviterName);
  const safeWorkspace = escapeHtml(params.workspaceName);
  const safeRole = escapeHtml(params.role);
  const safeUrl = escapeHtml(params.acceptUrl);
  return {
    subject: `${params.inviterName} invited you to ${params.workspaceName} on Calque`,
    text: `${params.inviterName} invited you to join ${params.workspaceName} as ${params.role}. Accept: ${params.acceptUrl}`,
    html: `<div style="font-family:IBM Plex Sans,system-ui,sans-serif;color:#111827;line-height:1.5;max-width:520px;margin:0 auto;padding:24px;">
      <h2 style="margin:0 0 12px;font-size:18px;">Join ${safeWorkspace} on Calque</h2>
      <p style="margin:0 0 16px;color:#475569;">${safeInviter} invited you to collaborate as <strong>${safeRole}</strong>.</p>
      <a href="${safeUrl}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#111827;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;">Accept Invitation</a>
      <p style="margin:18px 0 0;font-size:12px;color:#64748b;">If you weren't expecting this invitation, you can safely ignore this email.</p>
    </div>`,
  };
}

export function buildVerificationEmail(params: {
  displayName: string;
  verifyUrl: string;
}): Omit<EmailMessage, 'to'> {
  const safeName = escapeHtml(params.displayName);
  const safeUrl = escapeHtml(params.verifyUrl);
  return {
    subject: 'Verify your Calque email address',
    text: `Hi ${params.displayName}, verify your Calque email: ${params.verifyUrl}`,
    html: `<div style="font-family:IBM Plex Sans,system-ui,sans-serif;color:#111827;line-height:1.5;max-width:520px;margin:0 auto;padding:24px;">
      <h2 style="margin:0 0 12px;font-size:18px;">Verify your email address</h2>
      <p style="margin:0 0 16px;color:#475569;">Hi ${safeName}, confirm your email address to unlock team invites, share links, and live AI workflows.</p>
      <a href="${safeUrl}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#3957a6;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;">Verify Email</a>
      <p style="margin:18px 0 0;font-size:12px;color:#64748b;">This link expires in 24 hours.</p>
    </div>`,
  };
}

export async function sendTransactionalEmail(
  message: EmailMessage,
  env: NodeJS.ProcessEnv = process.env
): Promise<EmailSendResult> {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    return {
      sent: false,
      configured: false,
      provider: 'none',
      error: 'RESEND_API_KEY and EMAIL_FROM are not configured on the server.',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const payload = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      return {
        sent: false,
        configured: true,
        provider: 'resend',
        error: payload.message || `Email provider returned HTTP ${res.status}.`,
      };
    }
    return {
      sent: true,
      configured: true,
      provider: 'resend',
      messageId: payload.id,
    };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      provider: 'resend',
      error: err instanceof Error ? err.message : 'Email delivery failed.',
    };
  }
}
