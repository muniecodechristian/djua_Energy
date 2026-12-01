import { afterEach, describe, expect, it, vi } from 'vitest';

const { create } = vi.hoisted(() => ({
  create: vi.fn(),
}));

vi.mock('axios', () => ({
  default: { create },
}));

describe('solar conversation currency', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.clearAllMocks();
  });

  it('instructs the advisor to use CDF without inventing a USD conversion rate', async () => {
    vi.stubEnv('IA_API_URL', 'https://solar-advisor.example.com');
    const post = vi.fn().mockResolvedValue({
      status: 200,
      data: { assistant_message: 'Réponse de test.' },
    });
    create.mockReturnValue({ get: vi.fn(), post });

    const { conversation } = await import('../src/controllers/solar.controller.js');
    const response = { json: vi.fn() };

    await conversation({
      body: {
        message: 'Quel est le budget ?',
        context: {
          totalAmount: 1200,
          totalAmountCurrency: 'USD',
          instruction: 'Réponds simplement.',
        },
      },
    }, response);

    expect(post).toHaveBeenCalledWith('/solar-advisor/conversation', {
      message: 'Quel est le budget ?',
      context: expect.objectContaining({
        currency: 'CDF',
        currency_name: 'franc congolais',
        totalAmount: 1200,
        totalAmountCurrency: 'USD',
        instruction: expect.stringContaining('n’invente pas de taux'),
      }),
    });
    expect(response.json).toHaveBeenCalledWith({
      success: true,
      data: { assistant_message: 'Réponse de test.' },
    });
  });
});
