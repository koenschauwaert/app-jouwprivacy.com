// SPDX-License-Identifier: Apache-2.0
import { ApiClientError } from '@/api/ApiError';
import type { ApiErrorCode } from '@/api/contract';
import { refusalMessage } from '@/utils/refusalMessage';

const t = (key: string) => key;
const message = (code: ApiErrorCode) =>
  refusalMessage(new ApiClientError(code, 'x'), t, 'MFA_INVALID', 'wrong code');

describe('refusalMessage', () => {
  it('names a block, a rate limit and a wrong code apart', () => {
    expect(message('MFA_INVALID')).toBe('wrong code');
    expect(message('LOGIN_LOCKED')).toBe('auth.loginLocked');
    expect(message('RATE_LIMITED')).toBe('auth.tooManyAttempts');
  });

  it('falls back to the generic text for anything else', () => {
    expect(message('NETWORK')).toBe('errors.generic');
    expect(refusalMessage(new Error('x'), t, 'MFA_INVALID', 'wrong code')).toBe('errors.generic');
  });
});
