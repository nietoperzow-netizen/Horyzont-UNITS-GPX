import React, { useState } from 'react';
import { Shield, Users, Sparkles, X, Check, ChevronRight } from 'lucide-react';
import { TacticalUnit, UnitEchelon, UnitRolePresetKey } from '../types';
import {
  MILITARY_ROLE_BADGES,
  UNIT_TEMPLATES,
  UnitTemplateSpec
} from '../services/unitTacticalService';
import { Button, Card, FieldLabel, Input, cn } from './ui';

interface TacticalUnitModalProps {
  isOpen: boolean;
  existingUnits: TacticalUnit[];
  onClose: () => void;
  onCreateFromTemplate: (
    template: UnitTemplateSpec,
    options: {
      name?: string;
      callsign?: string;
      color?: string;
      deviceIdPrefix?: string;
    }
  ) => void;
  onCreateCustomUnit: (unitData: {
    name: string;
    callsign: string;
    echelon: UnitEchelon;
    rolePreset: UnitRolePresetKey;
    color: string;
    deviceIdPrefix: string;
  }) => void;
  t: (key: string) => string;
}

const UNIT_COLORS = [
  '#10b981', // emerald
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#ef4444', // red
  '#06b6d4', // cyan
  '#ec4899', // pink
  '#64748b'  // slate
];

export const TacticalUnitModal: React.FC<TacticalUnitModalProps> = ({
  isOpen,
  existingUnits,
  onClose,
  onCreateFromTemplate,
  onCreateCustomUnit,
  t
}) => {
  const [tab, setTab] = useState<'template' | 'custom'>('template');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(UNIT_TEMPLATES[0].id);

  // Template custom fields override
  const selectedTemplate = UNIT_TEMPLATES.find((tpl) => tpl.id === selectedTemplateId) || UNIT_TEMPLATES[0];
  const nextUnitNumber = existingUnits.length + 1;

  const [tplName, setTplName] = useState<string>('');
  const [tplCallsign, setTplCallsign] = useState<string>('');
  const [tplPrefix, setTplPrefix] = useState<string>(`sec${nextUnitNumber}_`);
  const [tplColor, setTplColor] = useState<string>(selectedTemplate.color);

  // Custom unit state
  const [customName, setCustomName] = useState<string>(`Sekcja #${nextUnitNumber}`);
  const [customCallsign, setCustomCallsign] = useState<string>(`KROGULEC-${nextUnitNumber}`);
  const [customEchelon, setCustomEchelon] = useState<UnitEchelon>('squad');
  const [customRolePreset, setCustomRolePreset] = useState<UnitRolePresetKey>('wot_section_12');
  const [customColor, setCustomColor] = useState<string>(UNIT_COLORS[(nextUnitNumber - 1) % UNIT_COLORS.length]);
  const [customPrefix, setCustomPrefix] = useState<string>(`sec${nextUnitNumber}_`);

  if (!isOpen) return null;

  const handleTemplateSelect = (tpl: UnitTemplateSpec) => {
    setSelectedTemplateId(tpl.id);
    setTplColor(tpl.color);
    setTplCallsign(`${tpl.defaultCallsign.replace(/-1$/, '')}-${nextUnitNumber}`);
    setTplName(`${t(tpl.nameKey) || tpl.name} #${nextUnitNumber}`);
  };

  const handleConfirmTemplate = () => {
    onCreateFromTemplate(selectedTemplate, {
      name: tplName || `${t(selectedTemplate.nameKey) || selectedTemplate.name} #${nextUnitNumber}`,
      callsign: tplCallsign || `${selectedTemplate.defaultCallsign.replace(/-1$/, '')}-${nextUnitNumber}`,
      color: tplColor,
      deviceIdPrefix: tplPrefix || `sec${nextUnitNumber}_`
    });
    onClose();
  };

  const handleConfirmCustom = () => {
    onCreateCustomUnit({
      name: customName || `Jednostka #${nextUnitNumber}`,
      callsign: customCallsign || `UNIT-${nextUnitNumber}`,
      echelon: customEchelon,
      rolePreset: customRolePreset,
      color: customColor,
      deviceIdPrefix: customPrefix || `sec${nextUnitNumber}_`
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[4000] flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs">
      <div
        className="w-full max-w-2xl bg-[#ffffff] border border-[#eaeaea] rounded-[6px] shadow-[0_20px_60px_rgba(0,0,0,0.16)] flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tactical-modal-title"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#eaeaea] flex items-center justify-between bg-[#fafafa]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[6px] bg-[#171717] text-white flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 id="tactical-modal-title" className="text-sm font-semibold text-[#171717]">
                {t('modalCreateUnitTitle')}
              </h2>
              <p className="text-[11px] text-[#666666]">
                {t('modalCreateUnitDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-[6px] flex items-center justify-center text-[#666666] hover:text-[#171717] hover:bg-[#eaeaea] transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="px-5 pt-3 pb-2 border-b border-[#eaeaea] flex gap-2 bg-[#ffffff]">
          <button
            type="button"
            onClick={() => setTab('template')}
            className={cn(
              'px-3.5 py-2 text-xs font-medium rounded-[6px] transition-all flex items-center gap-1.5 min-h-[44px]',
              tab === 'template'
                ? 'bg-[#171717] text-white shadow-xs'
                : 'bg-[#fafafa] text-[#666666] hover:text-[#171717] hover:bg-[#f4f4f5]'
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('btnNewUnitTemplate')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('custom')}
            className={cn(
              'px-3.5 py-2 text-xs font-medium rounded-[6px] transition-all flex items-center gap-1.5 min-h-[44px]',
              tab === 'custom'
                ? 'bg-[#171717] text-white shadow-xs'
                : 'bg-[#fafafa] text-[#666666] hover:text-[#171717] hover:bg-[#f4f4f5]'
            )}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{t('btnNewCustomUnit')}</span>
          </button>
        </div>

        {/* Modal body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {tab === 'template' ? (
            <>
              {/* Template cards grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {UNIT_TEMPLATES.map((tpl) => {
                  const isSelected = tpl.id === selectedTemplateId;
                  const title = t(tpl.nameKey) || tpl.name;
                  const desc = t(tpl.descriptionKey) || tpl.description;

                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleTemplateSelect(tpl)}
                      className={cn(
                        'text-left p-3.5 rounded-[6px] border transition-all flex flex-col justify-between gap-2.5',
                        isSelected
                          ? 'border-[#171717] bg-[#fafafa] shadow-[0_2px_8px_rgba(0,0,0,0.06)]'
                          : 'border-[#eaeaea] bg-[#ffffff] hover:border-[#d4d4d8] hover:bg-[#fafafa]'
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: tpl.color }}
                            />
                            <span className="text-xs font-bold text-[#171717]">
                              {title}
                            </span>
                          </div>
                          {isSelected && (
                            <span className="w-4 h-4 rounded-full bg-[#171717] text-white flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#666666] leading-relaxed line-clamp-3">
                          {desc}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#eaeaea] flex items-center justify-between text-[11px] font-mono">
                        <span className="text-[#888888]">
                          {tpl.members.length} {t('badgeTrackersCount')}
                        </span>
                        <span className="text-[#171717] font-semibold">
                          {tpl.defaultCallsign}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Members Preview */}
              <div className="bg-[#fafafa] border border-[#eaeaea] rounded-[6px] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#171717]">
                  <span>Skład jednostki: {t(selectedTemplate.nameKey) || selectedTemplate.name}</span>
                  <span className="text-[11px] font-mono text-[#666666]">
                    {selectedTemplate.members.length} żołnierzy / trackerów OsmAnd
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {selectedTemplate.members.map((m, idx) => {
                    const badge = MILITARY_ROLE_BADGES[m.rolePreset] || 'STRZ';
                    return (
                      <div
                        key={idx}
                        className="bg-[#ffffff] border border-[#eaeaea] rounded-[4px] px-2 py-1 flex items-center gap-1.5 text-[10px]"
                      >
                        <span className="font-mono font-bold text-[9px] bg-[#171717] text-white px-1 py-0.5 rounded-[3px] shrink-0">
                          {badge}
                        </span>
                        <span className="truncate text-[#171717]">
                          {t(m.nameKey) || m.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Unit parameters override */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div>
                  <FieldLabel>{t('labelUnitName')}</FieldLabel>
                  <Input
                    value={tplName || `${t(selectedTemplate.nameKey) || selectedTemplate.name} #${nextUnitNumber}`}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder={t('placeholderUnitName')}
                  />
                </div>
                <div>
                  <FieldLabel>{t('labelUnitCallsign')}</FieldLabel>
                  <Input
                    value={tplCallsign || `${selectedTemplate.defaultCallsign.replace(/-1$/, '')}-${nextUnitNumber}`}
                    onChange={(e) => setTplCallsign(e.target.value)}
                    placeholder={t('placeholderCallsign')}
                  />
                </div>
                <div>
                  <FieldLabel>{t('labelUnitDevicePrefix')}</FieldLabel>
                  <Input
                    value={tplPrefix}
                    onChange={(e) => setTplPrefix(e.target.value)}
                    placeholder={t('placeholderUnitDevicePrefix')}
                  />
                </div>
              </div>
            </>
          ) : (
            /* Custom Unit Form */
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel>{t('labelUnitName')}</FieldLabel>
                  <Input
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={t('placeholderUnitName')}
                  />
                </div>
                <div>
                  <FieldLabel>{t('labelUnitCallsign')}</FieldLabel>
                  <Input
                    value={customCallsign}
                    onChange={(e) => setCustomCallsign(e.target.value)}
                    placeholder={t('placeholderCallsign')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel>{t('labelEchelon')}</FieldLabel>
                  <select
                    value={customEchelon}
                    onChange={(e) => setCustomEchelon(e.target.value as UnitEchelon)}
                    className="w-full h-9 px-3 rounded-[6px] border border-[#eaeaea] bg-white text-xs text-[#171717] focus:outline-hidden focus:border-[#171717]"
                  >
                    <option value="squad">{t('echelonSquad')}</option>
                    <option value="platoon">{t('echelonPlatoon')}</option>
                    <option value="company">{t('echelonCompany')}</option>
                  </select>
                </div>
                <div>
                  <FieldLabel>{t('labelUnitDevicePrefix')}</FieldLabel>
                  <Input
                    value={customPrefix}
                    onChange={(e) => setCustomPrefix(e.target.value)}
                    placeholder={t('placeholderUnitDevicePrefix')}
                  />
                </div>
              </div>

              {/* Color picker */}
              <div>
                <FieldLabel>{t('labelUnitColor')}</FieldLabel>
                <div className="flex items-center gap-2 pt-1">
                  {UNIT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCustomColor(c)}
                      className={cn(
                        'w-7 h-7 rounded-full transition-transform',
                        customColor === c ? 'scale-110 ring-2 ring-offset-2 ring-[#171717]' : 'hover:scale-105'
                      )}
                      style={{ backgroundColor: c }}
                      aria-label={c}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#eaeaea] flex items-center justify-end gap-2.5 bg-[#fafafa]">
          <Button variant="ghost" onClick={onClose}>
            {t('btnCloseDraw')}
          </Button>
          <Button
            variant="default"
            onClick={tab === 'template' ? handleConfirmTemplate : handleConfirmCustom}
            className="min-h-[44px] px-5"
          >
            {t('btnCreateUnitConfirm')}
          </Button>
        </div>
      </div>
    </div>
  );
};
