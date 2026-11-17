import { describe, it, expect, beforeEach } from 'vitest';
import { BBoxDataStore } from '../lib/store';

describe('5MC BBOX — Profile Picture Upload & Member Invitation Verification', () => {
  let store: BBoxDataStore;

  beforeEach(() => {
    store = new BBoxDataStore();
  });

  it('allows employee to upload and update their profile picture with audit logging', () => {
    const ceo = store.getCurrentUser();
    const testAvatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    const updated = store.updateProfileAvatar(ceo.id, testAvatar);
    expect(updated.avatar_url).toBe(testAvatar);

    // Verify retrieval
    const retrieved = store.getAllProfiles().find((p) => p.id === ceo.id);
    expect(retrieved?.avatar_url).toBe(testAvatar);

    // Verify audit event was recorded
    const auditEvents = store.getAuditEvents();
    const avatarEvent = auditEvents.find(
      (e) => e.action === 'PROFILE_AVATAR_UPLOAD' && e.resource_id === ceo.id
    );
    expect(avatarEvent).toBeDefined();
    expect(avatarEvent?.actor_id).toBe(ceo.id);
  });

  it('enforces CEO & HOD governance: only CEO and HOD can invite team members', () => {
    // Switch to CEO -> invite succeeds
    store.switchRole('CEO');
    const invitedByCeo = store.inviteEmployee({
      full_name: 'Aditya Sharma',
      email: 'aditya.sharma@5mcollective.in',
      designation: 'Senior Motion Designer',
      role: 'MEMBER',
      city: 'Hyderabad',
      avatar_url: 'data:image/png;base64,mockAvatar1',
    });
    expect(invitedByCeo.id).toBeDefined();
    expect(invitedByCeo.avatar_url).toBe('data:image/png;base64,mockAvatar1');

    // Switch to HOD -> invite succeeds
    store.switchRole('HOD');
    const invitedByHod = store.inviteEmployee({
      full_name: 'Pooja Reddy',
      email: 'pooja.reddy@5mcollective.in',
      designation: 'Creative Director',
      role: 'HOD',
      city: 'Bengaluru',
    });
    expect(invitedByHod.id).toBeDefined();

    // Switch to HR -> invite fails per Rule #2
    store.switchRole('HR');
    expect(() =>
      store.inviteEmployee({
        full_name: 'Ramesh Patel',
        email: 'ramesh.patel@5mcollective.in',
        designation: 'Staff',
        role: 'MEMBER',
      })
    ).toThrow(/SECURITY RESTRICTION/);

    // Switch to MEMBER -> invite fails
    store.switchRole('MEMBER');
    expect(() =>
      store.inviteEmployee({
        full_name: 'Sneha Rao',
        email: 'sneha.rao@5mcollective.in',
        designation: 'Staff',
        role: 'MEMBER',
      })
    ).toThrow(/SECURITY RESTRICTION/);
  });

  it('allows updating an invited employee picture after invitation', () => {
    store.switchRole('CEO');
    const invited = store.inviteEmployee({
      full_name: 'Kavita Menon',
      email: 'kavita.menon@5mcollective.in',
      designation: 'VFX Compositor',
      role: 'MEMBER',
      city: 'Hyderabad',
    });
    expect(invited.avatar_url).toBeUndefined();

    // After invitation, employee uploads their photo
    const newAvatar = 'data:image/png;base64,kavitaPhotoBase64';
    const updated = store.updateProfileAvatar(invited.id, newAvatar);
    expect(updated.avatar_url).toBe(newAvatar);

    // Check directory reflects the uploaded photo
    const refreshed = store.getAllProfiles().find((p) => p.id === invited.id);
    expect(refreshed?.avatar_url).toBe(newAvatar);
  });
});
