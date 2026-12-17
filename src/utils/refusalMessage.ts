// SPDX-License-Identifier: Apache-2.0
import { isApiClientError } from '@/api/ApiError';
import type { ApiErrorCode } from '@/api/contract';
import type { TranslationKey } from '@/i18n/I18nProvider';

/**
 * The text for a refused password or code: blocked for an hour, too many
 * requests, simply wrong (`wrongText`, for the code this endpoint sends then),
 * or the generic error.
 */
export function refusalMessage(
  error: unknown,
  t: (key: TranslationKey) => string,
  wrongCode: ApiErrorCode,
  wrongText: string,
): string {
  if (!isApiClientError(error)) return t('errors.generic');
  if (error.code === wrongCode) return wrongText;
  if (error.code === 'LOGIN_LOCKED') return t('auth.loginLocked');
  if (error.code === 'RATE_LIMITED') return t('auth.tooManyAttempts');
  return t('errors.generic');
}
