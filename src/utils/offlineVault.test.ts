import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  serializeVaultBackup,
  parseVaultBackup,
  estimateVaultSizeBytes,
  formatStorageBytes,
  recordRecentColor,
} from './offlineVault.ts';
import type { SceneDocument, WorkspaceFolder, LibraryComponent } from '../types/excalidraw.ts';

const sampleScene: SceneDocument = {
  id: 'scene_vault_1',
  title: 'Offline System Blueprint',
  folderId: 'folder_1',
  tags: ['Architecture'],
  updatedAt: 'Just now',
  isFavorite: false,
  author: 'Local User',
  collaboratorsCount: 1,
  elements: [],
  comments: [],
  appState: {
    viewBackgroundColor: '#fbfbf9',
    zoom: 1,
    scrollX: 0,
    scrollY: 0,
    gridSize: 24,
    gridStyle: 'dots',
    theme: 'light',
    zenModeEnabled: false,
    viewModeEnabled: false,
    roughBowing: 1,
    hachureGap: 5,
  },
};

const sampleFolders: WorkspaceFolder[] = [
  { id: 'folder_1', name: 'Core', parentId: null, color: '#254edb', iconName: 'Folder' },
];

const sampleLibraries: LibraryComponent[] = [];

describe('offlineVault', () => {
  it('round-trips a full v2 .calque.json backup including members, spaces, notifications, and checkpoints', () => {
    const json = serializeVaultBackup({
      scenes: [sampleScene],
      folders: sampleFolders,
      libraries: sampleLibraries,
      members: [
        {
          id: 'mem_1',
          name: 'Maya',
          email: 'maya@calque.dev',
          role: 'Editor',
          status: 'Active',
          avatarColor: '#2563eb',
          twoFactorEnabled: false,
        },
      ],
      policies: { allowOpenSessions: false, verifiedDomain: 'calque.dev' },
      projectSpaces: [
        {
          id: 'sp_1',
          name: 'Platform',
          slug: 'platform',
          description: 'Core infra',
          icon: 'P',
          color: '#1b43c6',
          owner: 'Alex',
          boardIds: ['scene_vault_1'],
          status: 'active',
          createdAt: '2026-12-01',
          updatedAt: '2026-12-01',
        },
      ],
      notifications: [
        {
          id: 'n_1',
          type: 'git_sync',
          title: 'PR Synced',
          body: 'Synced board',
          boardId: 'scene_vault_1',
          boardTitle: 'Offline System Blueprint',
          author: 'bot',
          read: false,
          timestamp: 'Just now',
        },
      ],
      checkpointsByScene: {
        scene_vault_1: [
          {
            id: 'cp_1',
            timestamp: 'Just now',
            label: 'v1',
            elementCount: 0,
            elements: [],
          },
        ],
      },
      recentColors: ['#254edb', '#168052'],
    });
    const parsed = parseVaultBackup(json);
    assert.ok(parsed);
    assert.equal(parsed.format, 'calque-offline-vault');
    assert.equal(parsed.scenes.length, 1);
    assert.equal(parsed.scenes[0].title, 'Offline System Blueprint');
    assert.equal(parsed.members?.length, 1);
    assert.equal(parsed.policies?.allowOpenSessions, false);
    assert.equal(parsed.projectSpaces?.length, 1);
    assert.equal(parsed.notifications?.length, 1);
    assert.equal(parsed.checkpointsByScene?.scene_vault_1?.length, 1);
    assert.deepEqual(parsed.recentColors, ['#254edb', '#168052']);
  });

  it('rejects malformed or non-vault JSON safely', () => {
    assert.equal(parseVaultBackup('not json'), null);
    assert.equal(parseVaultBackup('{ malformed json !!!'), null);
    assert.equal(parseVaultBackup(JSON.stringify({ format: 'other' })), null);
  });

  it('estimates and formats storage sizes cleanly', () => {
    const bytes = estimateVaultSizeBytes({
      scenes: [sampleScene],
      folders: sampleFolders,
      libraries: sampleLibraries,
      recentColors: ['#254edb'],
    });
    assert.ok(bytes > 100);
    assert.equal(formatStorageBytes(512), '512 B');
    assert.equal(formatStorageBytes(2048), '2.0 KB');
    assert.equal(formatStorageBytes(1024 * 1024 * 2.5), '2.50 MB');
  });

  it('deduplicates and caps recent colors to 12 entries', () => {
    let list: string[] = [];
    for (let i = 0; i < 15; i++) {
      list = recordRecentColor(`#0000${String(i).padStart(2, '0')}`, list);
    }
    assert.equal(list.length, 12);
    list = recordRecentColor('#000010', list);
    assert.equal(list[0], '#000010');
    assert.equal(list.filter((c) => c === '#000010').length, 1);
  });
});
