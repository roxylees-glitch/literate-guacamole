import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
const sessionMock = vi.hoisted(() => ({ data: {} as { access?: string }, update: vi.fn(), clear: vi.fn(), use: vi.fn() }));
vi.mock('@tanstack/react-start/server', () => ({ useSession: sessionMock.use, setResponseHeader: vi.fn() }));
const fetchMock = vi.hoisted(() => vi.fn());
vi.stubGlobal('fetch', fetchMock);
import { matchesPasscode, accessStatus, unlock, requireAccess, lock } from '@/lib/access.server';
import { solveQuestion } from '@/lib/solver.server';
describe('Pre-session shared access', () => {
  beforeEach(() => {
    vi.stubEnv('SITE_PASSWORD', 'unit-test-passcode');
    vi.stubEnv('SESSION_SECRET', 'unit-test-session-key-that-is-long-enough-for-encryption');
    sessionMock.data = {};
    sessionMock.use.mockResolvedValue(sessionMock);
    sessionMock.update.mockImplementation(async (data: { access: string }) => { sessionMock.data = data; });
    sessionMock.clear.mockImplementation(async () => { sessionMock.data = {}; });
    fetchMock.mockClear();
  });
  afterEach(() => vi.unstubAllEnvs());
  it('compares different-length passcodes safely', () => { expect(matchesPasscode('a', 'long-value')).toBe(false); expect(matchesPasscode('same', 'same')).toBe(true); });
  it('starts locked and rejects the wrong passcode', async () => { expect((await accessStatus()).unlocked).toBe(false); expect((await unlock('wrong')).ok).toBe(false); expect(sessionMock.update).not.toHaveBeenCalled(); });
  it('unlocks before solving and uses a secure encrypted cookie', async () => { expect((await unlock('unit-test-passcode')).ok).toBe(true); expect((await accessStatus()).unlocked).toBe(true); expect(sessionMock.use).toHaveBeenCalledWith(expect.objectContaining({ cookie: expect.objectContaining({ httpOnly: true, secure: true, sameSite: 'none' }) })); });
  it('blocks direct AI calls without an unlocked session', async () => { await expect(solveQuestion({ text: 'A logic question', recheck: false })).rejects.toThrow('Unlock friend access'); expect(fetchMock).not.toHaveBeenCalled(); });
  it('does not spend AI on supported local questions', async () => { await unlock('unit-test-passcode'); const response = await solveQuestion({ text: '2 4 6 8 ?', recheck: false }); expect(response.result?.answer).toBe('10'); expect(fetchMock).not.toHaveBeenCalled(); });
  it('revokes previous sessions when the owner changes the passcode', async () => { await unlock('unit-test-passcode'); vi.stubEnv('SITE_PASSWORD', 'changed-unit-test-passcode'); await expect(requireAccess()).rejects.toThrow('Unlock friend access'); });
  it('ends the session and locks subsequent requests', async () => { await unlock('unit-test-passcode'); await lock(); expect((await accessStatus()).unlocked).toBe(false); });
  it('fails closed when friend access has not been configured', async () => { vi.stubEnv('SITE_PASSWORD', ''); expect(await accessStatus()).toEqual({ unlocked: false, configured: false }); expect((await unlock('anything')).ok).toBe(false); });
});
