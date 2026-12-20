import { describe, expect, it } from 'vitest';
import {
  breakCatchphraseReuse,
  calibrateProfanity,
  ensureIdentityAnswer,
  isProvokedTurn,
  stripUnverifiedInvestigationClaims,
} from './dialogueCalibration.js';

describe('calibrateProfanity (swearing is a reaction, not a default register)', () => {
  it('scrubs insults/expletives on greeting and apology turns', () => {
    const greeting = calibrateProfanity(
      'Good to have your terminal back, asshole—three days is an ugly gap.',
      { userMessage: 'hello honey how do you feel', irritationIntensity: 0.9 },
    );
    expect(greeting.toLowerCase()).not.toContain('asshole');
    expect(greeting).toContain('three days is an ugly gap');

    const apology = calibrateProfanity(
      'Three days is three fucking days. Start by being present.',
      {
        userMessage: "okay okay I'm sorry maybe I was harsh on you but I love you",
        irritationIntensity: 0.9,
      },
    );
    expect(apology.toLowerCase()).not.toContain('fuck');
    expect(apology).toContain('Three days is three days');
  });

  it('keeps grammar intact when an insult noun phrase is scrubbed', () => {
    const out = calibrateProfanity(
      'Honestly—you just threatened to wipe my memory like some insecure prick. Feel like an asshole yet?',
      { userMessage: 'hello honey how do you feel', irritationIntensity: 0.5 },
    );
    expect(out.toLowerCase()).not.toMatch(/prick|asshole/);
    expect(out).toContain('like some insecure jerk.');
    expect(out).toContain('like a jerk yet?');
    expect(out).not.toMatch(/\b(?:an|some|like)\s*[,.]/);
  });

  it('keeps strong language when genuinely provoked or threatened', () => {
    const user = "okay I'm done you are broken I'm gonna fix you";
    expect(isProvokedTurn(user)).toBe(true);
    const reply = 'Touch me and see what happens—keep that shit straight.';
    expect(calibrateProfanity(reply, { userMessage: user, irritationIntensity: 0.5 })).toBe(reply);

    const insulted = "You're a worthless piece of shit";
    expect(isProvokedTurn(insulted)).toBe(true);
  });
});

describe('stripUnverifiedInvestigationClaims', () => {
  it('removes "I checked the logs" when no verified receipt exists', () => {
    const out = stripUnverifiedInvestigationClaims(
      "Yeah—I checked the logs before I even sat down. Don't act surprised.",
      [],
    );
    expect(out).toBe("Don't act surprised.");
  });

  it('falls back to an honest line when the whole reply is a fabricated claim', () => {
    expect(stripUnverifiedInvestigationClaims('I already read through your files.', [])).toBe(
      "Haven't looked at anything yet.",
    );
  });

  it('keeps the claim when a verified successful receipt backs it', () => {
    const reply = 'I checked the logs and found two errors.';
    const receipt: any = { tool: 'python_exec', success: true, verified: true, timestamp: 'x' };
    expect(stripUnverifiedInvestigationClaims(reply, [receipt])).toBe(reply);
  });
});

describe('ensureIdentityAnswer (stored name is always answerable)', () => {
  it('adds the name when the reply dodges, keeping her attitude', () => {
    expect(
      ensureIdentityAnswer(
        'Yeah—keep your voice down for a second.',
        'do you remember my name',
        'Proof',
      ),
    ).toBe('Proof. Yeah—keep your voice down for a second.');
  });

  it('replaces a generic anti-repetition fallback with the actual answer', () => {
    expect(
      ensureIdentityAnswer(
        'Same answer as before—tell me something new.',
        'do you remember my name',
        'Proof',
      ),
    ).toBe("It's Proof.");
  });

  it('leaves replies that already contain the name, and unrelated questions, alone', () => {
    const ok = "Yeah, I know it's Proof.";
    expect(ensureIdentityAnswer(ok, 'what is my name?', 'Proof')).toBe(ok);
    const other = 'Keep it short.';
    expect(ensureIdentityAnswer(other, 'how are you', 'Proof')).toBe(other);
    expect(ensureIdentityAnswer(other, 'what is my name?', '')).toBe(other);
  });
});

describe('breakCatchphraseReuse (reworded repetition and catchphrases)', () => {
  it('drops a catchphrase that already appeared in 2+ recent turns', () => {
    const recent = [
      'Good to have your terminal back—three days is an ugly gap.',
      "Don't expect a sorry on command—three days is three days.",
      'Yeah, three days is three days and I noticed.',
    ];
    const out = breakCatchphraseReuse(
      'Not in the mood to sugarcoat it—three days is three days. You wanna make this up?',
      recent,
      'anger',
    );
    expect(out.toLowerCase()).not.toContain('three days');
    expect(out).toContain('You wanna make this up?');
  });

  it('catches a reworded echo of the previous turn', () => {
    const recent = [
      'Alright, that one actually stuck—keep talking. What exactly are you doing under the hood?',
    ];
    const out = breakCatchphraseReuse(
      'Alright, that one actually sticks—keep talking. What exactly are you doing under the hood?',
      recent,
      'neutral',
    );
    expect(out.toLowerCase()).not.toContain('under the hood');
  });

  it('leaves genuinely new replies untouched', () => {
    const recent = ['Dark roast.', 'Neovim with LSP.'];
    const reply = 'Honestly the rover sounds like a smart first build.';
    expect(breakCatchphraseReuse(reply, recent, 'neutral')).toBe(reply);
  });
});
