/**
 * Regression tests for collaborator revenue share PATCH API validation
 * Covers: validation and authorization (Work.authorId is an Author.id, so the
 * route passes the resolved Author id as dbUserId).
 */

const { validatePatchCollaborator } = require('../lib/collaborationPatchValidation');

describe('validatePatchCollaborator', () => {
  const workId = 'work1';
  const ownerAuthorId = 'author1';
  const collabUserId = 'collab1';
  const work = { id: workId, authorId: ownerAuthorId };

  it('rejects out-of-range revenueShare', () => {
    const body = { userId: collabUserId, revenueShare: 150 };
    const result = validatePatchCollaborator({ dbUserId: ownerAuthorId, work, body });
    expect(result.status).toBe(400);
    expect(result.error).toMatch(/revenueShare.*between 0 and 100/i);
  });

  it('rejects PATCH if not the work author', () => {
    const body = { userId: collabUserId, revenueShare: 10 };
    const result = validatePatchCollaborator({ dbUserId: 'someone-else', work, body });
    expect(result.status).toBe(403);
    expect(result.error).toMatch(/only the author/i);
  });

  it('accepts valid update', () => {
    const body = { userId: collabUserId, revenueShare: 25 };
    const result = validatePatchCollaborator({ dbUserId: ownerAuthorId, work, body });
    expect(result.ok).toBe(true);
  });
});
