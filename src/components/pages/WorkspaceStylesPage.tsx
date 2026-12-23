import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import {
  enforceBriefWordLimit,
  type CustomStyleRecord,
} from '../../utils/eraserAiPlatformEngine';
import { Check, Palette, Plus } from 'lucide-react';

interface WorkspaceStylesPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

export function WorkspaceStylesPage({
  router,
  data,
  actions,
}: WorkspaceStylesPageProps) {
  const [selectedId, setSelectedId] = useState<string>(
    () => data.activeStyleId || data.styles[0]?.id || ''
  );
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newBrief, setNewBrief] = useState(
    'Crisp technical architecture style with hairline borders, clean sans-serif labels, muted container groups, and elbow connectors.'
  );
  const [draftBrief, setDraftBrief] = useState<string | null>(null);

  const selectedStyle = useMemo(
    () => data.styles.find((s) => s.id === selectedId) || data.styles[0] || null,
    [data.styles, selectedId]
  );

  const handleCreateStyle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const base = data.styles[0];
    const created: CustomStyleRecord = {
      id: `style_${Date.now()}`,
      name: trimmed,
      description: newDesc.trim() || 'Custom engineering diagram style',
      isDefault: false,
      brief: enforceBriefWordLimit(newBrief),
      palette: base?.palette || [
        { name: 'Primary', borderOrIcon: '#2563eb', shapeFill: '#eff6ff', groupFill: '#f8fafc' },
        { name: 'Data', borderOrIcon: '#059669', shapeFill: '#ecfdf5', groupFill: '#f0fdf4' },
        { name: 'Queue', borderOrIcon: '#d97706', shapeFill: '#fffbeb', groupFill: '#fefce8' },
      ],
      defaults: base?.defaults || {
        shape: {
          corners: 'rounded',
          borderStyle: 'solid',
          borderWidth: 1.5,
          align: 'center',
          iconSize: 'md',
          typeface: 'clean',
          fontSize: 'md',
        },
        group: {
          borderStyle: 'dashed',
          align: 'left',
          typeface: 'clean',
          fontSize: 'sm',
        },
        relationship: {
          connectorStyle: 'elbow',
          lineStyle: 'solid',
          lineWidth: 1.5,
          endArrowhead: 'arrow',
          typeface: 'clean',
        },
      },
      updatedAt: new Date().toISOString(),
    };
    actions.onSaveStyle(created);
    setSelectedId(created.id);
    setNewName('');
    setNewDesc('');
    setCreating(false);
  };

  const handleSaveBrief = () => {
    if (!selectedStyle || draftBrief === null) return;
    actions.onSaveStyle({
      ...selectedStyle,
      brief: enforceBriefWordLimit(draftBrief),
      updatedAt: new Date().toISOString(),
    });
    setDraftBrief(null);
  };

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[
        { label: 'Workspace', onClick: () => router.navigate('app-home') },
        { label: 'Visual Styles' },
      ]}
      topActions={
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="h-7.5 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#f4f3ef] dark:hover:bg-[#23262f]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Style</span>
        </button>
      }
    >
      <div
        data-testid="page-app-styles"
        className="max-w-6xl mx-auto px-5 py-6 space-y-6"
      >
        <div className="border-b border-[#e7e5df] dark:border-[#22252d] pb-5 space-y-1">
          <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em]">
            Visual Styles
          </h1>
          <p className="text-[13px] text-[#666b75] dark:text-[#989fa9]">
            Define semantic color roles, connector defaults, and AI style briefs applied across your diagrams.
          </p>
        </div>

        {creating && (
          <form
            onSubmit={handleCreateStyle}
            className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Style name (e.g., Technical Blueprint)"
                className="h-9 px-3 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-[#fcfbf9] dark:bg-[#191b22] text-[13px]"
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short description"
                className="h-9 px-3 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-[#fcfbf9] dark:bg-[#191b22] text-[13px]"
              />
            </div>
            <textarea
              rows={2}
              value={newBrief}
              onChange={(e) => setNewBrief(e.target.value)}
              placeholder="Style brief (up to 300 words)"
              className="w-full p-2.5 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-[#fcfbf9] dark:bg-[#191b22] text-[12.5px]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 px-3.5 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
              >
                Create Style
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Style List */}
          <div className="lg:col-span-5 space-y-2.5">
            {data.styles.map((style) => {
              const isSelected = selectedStyle?.id === style.id;
              const isActive = data.activeStyleId === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(style.id);
                    setDraftBrief(null);
                  }}
                  className={`w-full text-left p-4 rounded-[11px] border transition-colors cursor-pointer space-y-2 ${
                    isSelected
                      ? 'border-[#2563eb] bg-white dark:bg-[#15171c]'
                      : 'border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] hover:border-[#b7b4aa]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold inline-flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 opacity-70" />
                      {style.name}
                    </span>
                    {isActive && (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#666b75] dark:text-[#989fa9]">
                    {style.description}
                  </p>
                  <div className="flex items-center gap-1.5 pt-1">
                    {style.palette.slice(0, 6).map((role, idx) => (
                      <span
                        key={`${role.name}_${idx}`}
                        title={role.name}
                        className="w-5 h-5 rounded-[5px] border border-black/10"
                        style={{ backgroundColor: role.shapeFill, borderColor: role.borderOrIcon }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Style Inspector */}
          {selectedStyle && (
            <div className="lg:col-span-7 p-5 rounded-[12px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-semibold">{selectedStyle.name}</h2>
                  <p className="text-[12.5px] text-[#666b75] dark:text-[#989fa9]">
                    {selectedStyle.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => actions.onApplyStyleToWorkspace(selectedStyle)}
                  className="h-8 px-3.5 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
                >
                  {data.activeStyleId === selectedStyle.id
                    ? 'Active Workspace Style'
                    : 'Set as Workspace Style'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#7c818c]">
                  Semantic Palette Roles
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {selectedStyle.palette.map((role, idx) => (
                    <div
                      key={`${role.name}_${idx}`}
                      className="p-2.5 rounded-[8px] border border-[#e7e5df] dark:border-[#262a33] space-y-1.5"
                    >
                      <div className="text-[12px] font-medium">{role.name}</div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded-[4px] border border-black/10"
                          style={{ backgroundColor: role.borderOrIcon }}
                          title={`Border/Icon: ${role.borderOrIcon}`}
                        />
                        <span
                          className="w-5 h-5 rounded-[4px] border border-black/10"
                          style={{ backgroundColor: role.shapeFill }}
                          title={`Shape Fill: ${role.shapeFill}`}
                        />
                        <span
                          className="w-5 h-5 rounded-[4px] border border-black/10"
                          style={{ backgroundColor: role.groupFill }}
                          title={`Group Fill: ${role.groupFill}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
                <div className="p-3 rounded-[8px] bg-[#f8f7f4] dark:bg-[#191b22] space-y-1">
                  <div className="font-semibold text-[#525760] dark:text-[#a1a7b3]">Shapes</div>
                  <div className="font-mono text-[11px] text-[#7c818c]">
                    {selectedStyle.defaults.shape.corners} · {selectedStyle.defaults.shape.typeface} ·{' '}
                    {selectedStyle.defaults.shape.borderWidth}px
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[#f8f7f4] dark:bg-[#191b22] space-y-1">
                  <div className="font-semibold text-[#525760] dark:text-[#a1a7b3]">Groups</div>
                  <div className="font-mono text-[11px] text-[#7c818c]">
                    {selectedStyle.defaults.group.borderStyle} · {selectedStyle.defaults.group.align}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[#f8f7f4] dark:bg-[#191b22] space-y-1">
                  <div className="font-semibold text-[#525760] dark:text-[#a1a7b3]">Connectors</div>
                  <div className="font-mono text-[11px] text-[#7c818c]">
                    {selectedStyle.defaults.relationship.connectorStyle} ·{' '}
                    {selectedStyle.defaults.relationship.lineStyle}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#7c818c]">
                    AI Style Brief
                  </label>
                  {draftBrief !== null && (
                    <button
                      type="button"
                      onClick={handleSaveBrief}
                      className="text-[12px] font-medium text-[#2563eb] dark:text-[#60a5fa] hover:underline cursor-pointer"
                    >
                      Save Brief
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={draftBrief ?? selectedStyle.brief}
                  onChange={(e) => setDraftBrief(e.target.value)}
                  className="w-full p-2.5 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-[#fcfbf9] dark:bg-[#191b22] text-[12.5px] leading-relaxed focus:outline-none focus:border-[#2563eb]"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </AppWorkspaceShell>
  );
}
