import { describe, expect, it } from 'vitest';
import {
  getError,
  getErrorMessage,
  InvalidJsonError,
  NetworkError,
  NoPnrProvidedError,
  PnrError,
  RequestLimitError,
  TimeoutError,
  UnauthorizedError,
  UnprocessableEntryError,
  ValidationError,
} from '../src/errors.js';

describe('Errors', () => {
  describe('PnrError', () => {
    it('should create error with message', () => {
      const error = new PnrError('Test error');
      expect(error.message).toBe('Test error');
      expect(error.name).toBe('PnrError');
      expect(error.statusCode).toBeUndefined();
    });

    it('should create error with message and status code', () => {
      const error = new PnrError('Test error', 500);
      expect(error.message).toBe('Test error');
      expect(error.statusCode).toBe(500);
    });

    it('should be instance of Error', () => {
      const error = new PnrError('Test error');
      expect(error).toBeInstanceOf(Error);
    });
  });

  describe('UnauthorizedError', () => {
    it('should have default message', () => {
      const error = new UnauthorizedError();
      expect(error.message).toBe('Unauthorized PE433');
      expect(error.name).toBe('UnauthorizedError');
      expect(error.statusCode).toBe(401);
    });

    it('should accept custom message', () => {
      const error = new UnauthorizedError('Custom unauthorized');
      expect(error.message).toBe('Custom unauthorized');
    });

    it('should be instance of PnrError', () => {
      const error = new UnauthorizedError();
      expect(error).toBeInstanceOf(PnrError);
    });
  });

  describe('RequestLimitError', () => {
    it('should have default message', () => {
      const error = new RequestLimitError();
      expect(error.message).toBe('Request Limit Reached');
      expect(error.name).toBe('RequestLimitError');
      expect(error.statusCode).toBe(401);
    });

    it('should accept custom message', () => {
      const error = new RequestLimitError('Quota exceeded');
      expect(error.message).toBe('Quota exceeded');
    });

    it('should be instance of PnrError', () => {
      const error = new RequestLimitError();
      expect(error).toBeInstanceOf(PnrError);
    });
  });

  describe('InvalidJsonError', () => {
    it('should have default message', () => {
      const error = new InvalidJsonError();
      expect(error.message).toBe(
        'Invalid JSON in request body. Make sure your PNR is inside quotes and uses \\n for newlines.',
      );
      expect(error.name).toBe('InvalidJsonError');
      expect(error.statusCode).toBe(400);
    });

    it('should accept custom message', () => {
      const error = new InvalidJsonError('Malformed JSON');
      expect(error.message).toBe('Malformed JSON');
    });

    it('should be instance of PnrError', () => {
      const error = new InvalidJsonError();
      expect(error).toBeInstanceOf(PnrError);
    });
  });

  describe('NoPnrProvidedError', () => {
    it('should have default message', () => {
      const error = new NoPnrProvidedError();
      expect(error.message).toBe('No PNR Provided');
      expect(error.name).toBe('NoPnrProvidedError');
      expect(error.statusCode).toBe(422);
    });

    it('should accept custom message', () => {
      const error = new NoPnrProvidedError('PNR field is empty');
      expect(error.message).toBe('PNR field is empty');
    });

    it('should be instance of PnrError', () => {
      const error = new NoPnrProvidedError();
      expect(error).toBeInstanceOf(PnrError);
    });
  });

  describe('UnprocessableEntryError', () => {
    it('should have default message', () => {
      const error = new UnprocessableEntryError();
      expect(error.message).toBe('Unprocessable Entry PE398');
      expect(error.name).toBe('UnprocessableEntryError');
      expect(error.statusCode).toBe(422);
    });

    it('should accept custom message', () => {
      const error = new UnprocessableEntryError('Cannot parse PNR');
      expect(error.message).toBe('Cannot parse PNR');
    });

    it('should be instance of PnrError', () => {
      const error = new UnprocessableEntryError();
      expect(error).toBeInstanceOf(PnrError);
    });
  });

  describe('ValidationError', () => {
    it('should create error with message and issues', () => {
      const issues = [{ path: 'pnr', message: 'Required' }];
      const error = new ValidationError('Validation failed', issues);
      expect(error.message).toBe('Validation failed');
      expect(error.name).toBe('ValidationError');
      expect(error.issues).toEqual(issues);
    });

    it('should be instance of PnrError', () => {
      const error = new ValidationError('Validation failed', []);
      expect(error).toBeInstanceOf(PnrError);
    });
  });

  describe('TimeoutError', () => {
    it('should have default message', () => {
      const error = new TimeoutError();
      expect(error.message).toBe('Request timed out');
      expect(error.name).toBe('TimeoutError');
    });

    it('should accept custom message', () => {
      const error = new TimeoutError('Connection timed out after 30s');
      expect(error.message).toBe('Connection timed out after 30s');
    });

    it('should be instance of PnrError', () => {
      const error = new TimeoutError();
      expect(error).toBeInstanceOf(PnrError);
    });
  });

  describe('NetworkError', () => {
    it('should create error with message', () => {
      const error = new NetworkError('Failed to connect');
      expect(error.message).toBe('Failed to connect');
      expect(error.name).toBe('NetworkError');
    });

    it('should be instance of PnrError', () => {
      const error = new NetworkError('Network unavailable');
      expect(error).toBeInstanceOf(PnrError);
    });
  });

  describe('getError (legacy title/details shape)', () => {
    it('should include status for PnrError subclasses', () => {
      const error = new UnauthorizedError();
      expect(getError(error)).toMatchObject({
        title: 'Authentication failed',
        details: ['Unauthorized PE433', { status: 401 }],
      });
    });

    it('should include issues for validation errors', () => {
      const issues = [{ path: 'pnr', message: 'Required' }];
      const error = new ValidationError('Validation failed', issues);
      expect(getError(error)).toMatchObject({
        title: 'Validation error',
        details: ['Validation failed', issues, { status: undefined }],
      });
    });

    it('should preserve status for API errors', () => {
      const error = new PnrError('Bad gateway', 502);
      expect(getError(error)).toMatchObject({
        title: 'API error',
        details: ['Bad gateway', { status: 502 }],
      });
    });

    it('should normalize unexpected errors', () => {
      const error = new Error('Boom');
      expect(getError(error)).toMatchObject({
        title: 'Unexpected error',
        details: ['Boom', { status: undefined }],
      });
    });

    it('should normalize abort errors as timeouts', () => {
      const error = new Error('Aborted');
      error.name = 'AbortError';
      expect(getError(error)).toMatchObject({
        title: 'Request timed out',
        details: ['Aborted', { status: undefined }],
      });
    });

    it('should normalize unknown values', () => {
      expect(getError('nope')).toMatchObject({
        title: 'Unknown error',
        details: ['nope', { status: undefined }],
      });
    });
  });

  describe('getError (typed summary)', () => {
    it.each([
      [new ValidationError('Invalid PNR request', []), 'VALIDATION', 'Validation error', undefined],
      [new UnauthorizedError(), 'UNAUTHORIZED', 'Authentication failed', 401],
      [new RequestLimitError(), 'RATE_LIMIT', 'Rate limit reached', 401],
      [new InvalidJsonError(), 'INVALID_JSON', 'Invalid JSON', 400],
      [new NoPnrProvidedError(), 'NO_PNR', 'No PNR provided', 422],
      [new UnprocessableEntryError(), 'UNPROCESSABLE', 'Cannot process PNR', 422],
      [new TimeoutError(), 'TIMEOUT', 'Request timed out', undefined],
      [new NetworkError('offline'), 'NETWORK', 'Network error', undefined],
      [new PnrError('Bad gateway', 502), 'API_ERROR', 'API error', 502],
    ] as const)('maps %o to code %s', (error, code, title, status) => {
      const summary = getError(error);

      expect(summary).toMatchObject({ code, title, message: getErrorMessage(error) });
      expect(summary.status).toBe(status);
    });

    it('omits status and issues when not applicable', () => {
      const summary = getError(new TimeoutError());

      expect('status' in summary).toBe(false);
      expect('issues' in summary).toBe(false);
    });

    it('exposes issues and an issue-aware message for validation errors', () => {
      const issues = [{ message: 'PNR cannot be empty' }];
      const summary = getError(new ValidationError('Invalid PNR request', issues));

      expect(summary.issues).toBe(issues);
      expect(summary.message).toBe('Invalid PNR request: PNR cannot be empty');
    });

    it.each(['AbortError', 'TimeoutError'])('maps native %s to TIMEOUT', (name) => {
      const error = new Error('aborted');
      error.name = name;

      expect(getError(error)).toMatchObject({ code: 'TIMEOUT', title: 'Request timed out' });
    });

    it('maps other errors to UNEXPECTED', () => {
      expect(getError(new Error('Boom'))).toMatchObject({
        code: 'UNEXPECTED',
        title: 'Unexpected error',
        message: 'Boom',
      });
    });

    it('never returns [object Object] as message for unknown values', () => {
      const summary = getError({ error: 'Request Limit Reached' });

      expect(summary).toMatchObject({
        code: 'UNKNOWN',
        title: 'Unknown error',
        message: 'Request Limit Reached',
      });
    });
  });

  describe('getErrorMessage', () => {
    it('returns the message of SDK and native errors', () => {
      expect(getErrorMessage(new UnauthorizedError())).toBe('Unauthorized PE433');
      expect(getErrorMessage(new TypeError('Boom'))).toBe('Boom');
    });

    it('appends valibot issue messages for validation errors', () => {
      const error = new ValidationError('Invalid PNR request', [
        { message: 'PNR cannot be empty' },
        { message: 'Airport code must be 3 characters' },
      ]);
      expect(getErrorMessage(error)).toBe(
        'Invalid PNR request: PNR cannot be empty; Airport code must be 3 characters',
      );
    });

    it('ignores validation issues without a message', () => {
      const error = new ValidationError('Invalid PNR request', [{}, null]);
      expect(getErrorMessage(error)).toBe('Invalid PNR request');
    });

    it('returns thrown strings, trimmed', () => {
      expect(getErrorMessage('  nope  ')).toBe('nope');
    });

    it('reads message or error from plain objects (API error shape)', () => {
      expect(getErrorMessage({ message: 'From object' })).toBe('From object');
      expect(getErrorMessage({ error: 'Request Limit Reached' })).toBe(
        'Request Limit Reached',
      );
    });

    it('falls back to the cause when the message is empty', () => {
      const error = new Error('', { cause: new Error('Root cause') });
      expect(getErrorMessage(error)).toBe('Root cause');
    });

    it('stops on circular causes', () => {
      const error = new Error('');
      Object.assign(error, { cause: error });
      expect(getErrorMessage(error)).toBe('Unexpected error');
    });

    it.each([null, undefined, 42, {}, '   ', new Error('')])(
      'returns the default fallback for %o',
      (value) => {
        expect(getErrorMessage(value)).toBe('Unexpected error');
      },
    );

    it('uses a custom fallback', () => {
      expect(getErrorMessage(null, 'Riprova più tardi')).toBe('Riprova più tardi');
    });
  });
});
