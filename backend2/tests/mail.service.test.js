import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { createTransport } = vi.hoisted(() => ({
  createTransport: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  default: { createTransport },
}));

describe('Brevo SMTP mail service', () => {
  let sendMail;

  beforeEach(() => {
    vi.stubEnv('SMTP_HOST', 'smtp-relay.brevo.com');
    vi.stubEnv('SMTP_PORT', '2525');
    vi.stubEnv('SMTP_SECURE', 'false');
    vi.stubEnv('SMTP_USER', 'brevo-smtp-login');
    vi.stubEnv('SMTP_PASS', 'brevo-smtp-key');
    vi.stubEnv('SMTP_FROM', 'verified@example.com');
    vi.resetModules();

    sendMail = vi.fn().mockResolvedValue({
      messageId: 'message-id',
      accepted: ['recipient@example.com'],
      rejected: [],
    });
    createTransport.mockReturnValue({ sendMail });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.clearAllMocks();
  });

  it('sends through Brevo SMTP with a bounded connection timeout', async () => {
    const { sendCredentialsEmail } = await import('../src/services/mail.service.js');

    await sendCredentialsEmail({
      toEmail: 'recipient@example.com',
      toName: 'Test User',
      role: 'technician',
      identifier: 'test-user',
      password: 'temporary-password',
    });

    expect(createTransport).toHaveBeenCalledWith({
      host: 'smtp-relay.brevo.com',
      port: 2525,
      secure: false,
      requireTLS: true,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
      auth: {
        user: 'brevo-smtp-login',
        pass: 'brevo-smtp-key',
      },
    });
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: 'Djua Energy <verified@example.com>',
      to: 'recipient@example.com',
    }));
  });
});
