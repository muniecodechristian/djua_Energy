import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { post } = vi.hoisted(() => ({
  post: vi.fn(),
}));

vi.mock('axios', () => ({
  default: { post },
}));

describe('Brevo API mail service', () => {
  beforeEach(() => {
    vi.stubEnv('BREVO_API_KEY', 'brevo-api-key');
    vi.stubEnv('BREVO_SENDER_EMAIL', 'verified@example.com');
    vi.resetModules();

    post.mockResolvedValue({ data: { messageId: 'message-id' } });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.clearAllMocks();
  });

  it('sends through the Brevo API with the API key and a bounded request timeout', async () => {
    const { sendCredentialsEmail } = await import('../src/services/mail.service.js');

    await sendCredentialsEmail({
      toEmail: 'recipient@example.com',
      toName: 'Test User',
      role: 'technician',
      identifier: 'test-user',
      password: 'temporary-password',
    });

    expect(post).toHaveBeenCalledWith(
      'https://api.brevo.com/v3/smtp/email',
      expect.objectContaining({
        sender: { name: 'Djua Energy', email: 'verified@example.com' },
        to: [{ email: 'recipient@example.com', name: 'Test User' }],
        subject: 'Vos identifiants Djua Energy',
        htmlContent: expect.stringContaining('Bonjour Test User,'),
      }),
      {
        headers: {
          'api-key': 'brevo-api-key',
          accept: 'application/json',
          'content-type': 'application/json',
        },
        timeout: 15000,
      },
    );
  });
});
