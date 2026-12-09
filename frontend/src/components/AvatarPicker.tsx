import React, { useState, useRef } from 'react';
import {
  Upload, Sparkles, Check, X, LayoutGrid, RotateCcw,
  GraduationCap, BookOpen, Building2, User
} from 'lucide-react';
import {
  AVATAR_PRESETS,
  AvatarPreset,
  fetchMergedAvatarPresets,
  getEffectiveAvatar,
  getDefaultAvatarForRole,
} from '../avatarPresets';

export interface AvatarPickerProps {
  value?: string | null;
  onChange: (avatarUriOrPath: string) => void;
  gender?: string | null;
  name?: string | null;
  role?: string | null;
  compact?: boolean;
  notify?: (msg: string) => void;
}

export const AvatarPicker: React.FC<AvatarPickerProps> = ({
  value,
  onChange,
  gender,
  name,
  role,
  compact = false,
  notify = () => {},
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'all' | 'student' | 'teacher' | 'principal'>('all');
  const [isUploading, setIsUploading] = useState(false);
  const [presets, setPresets] = useState<AvatarPreset[]>(AVATAR_PRESETS);
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    let active = true;
    fetchMergedAvatarPresets(modalOpen).then((merged) => {
      if (active) setPresets(merged);
    });
    return () => { active = false; };
  }, [modalOpen]);

  const effectiveAvatar = getEffectiveAvatar(value, gender, name, role);
  const defaultAvatar = getDefaultAvatarForRole(gender, name, role);
  const isCustomOrPreset = Boolean(value && value.trim().length > 0);

  // Quick 3 presets to show inline (no height/width explosion)
  // 1: Female default, 2: Male default, 3: Next complementary based on role
  const quickPresets = React.useMemo(() => {
    const p1 = AVATAR_PRESETS[0]; // Elena (Braided female student)
    const p2 = AVATAR_PRESETS[1]; // Leo (Male student hoodie)
    const p3 = role === 'teacher' ? AVATAR_PRESETS[4] : AVATAR_PRESETS[2]; // Rachel or Maya
    return [p1, p2, p3];
  }, [role]);

  // File upload from PC / mobile
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      notify('Please select an image file (JPEG, PNG, WEBP).');
      return;
    }

    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Resize image to max 400x400 to keep it crisp yet lightweight
        const maxDim = 400;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          onChange(dataUrl);
          notify('Profile picture uploaded successfully from device!');
        }
        setIsUploading(false);
        setModalOpen(false);
      };
      img.onerror = () => {
        setIsUploading(false);
        notify('Could not process selected image.');
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = () => {
      setIsUploading(false);
      notify('Failed to read image from device.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const filteredPresets = React.useMemo(() => {
    if (activeCategory === 'all') return presets;
    return presets.filter((p) => p.category === activeCategory);
  }, [activeCategory, presets]);

  return (
    <div className="optimus-avatar-picker-container" style={{ width: '100%' }}>
      {/* Hidden file input for PC / mobile selection */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* Compact Quick Preset Bar: shows ONLY 2 or 3 presets + More button */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
          background: compact ? 'transparent' : '#f8fafc',
          padding: compact ? '4px 0' : '10px 12px',
          borderRadius: 14,
          border: compact ? 'none' : '1px solid #e2e8f0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginRight: 2 }}>
            3D Avatars:
          </span>

          {quickPresets.map((preset) => {
            const isSelected = value === preset.dataUri || (!value && defaultAvatar === preset.dataUri);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(preset.dataUri)}
                title={`${preset.name} (${preset.roleHint})`}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  border: isSelected ? '2px solid #0284c7' : '1.5px solid #e2e8f0',
                  padding: 1.5,
                  background: isSelected ? '#e0f2fe' : '#ffffff',
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: isSelected ? '0 0 0 2px rgba(2, 132, 199, 0.25)' : 'none',
                  transform: isSelected ? 'scale(1.05)' : 'none',
                  transition: 'all 0.15s ease',
                  flexShrink: 0,
                }}
              >
                <img
                  src={preset.dataUri}
                  alt={preset.name}
                  style={{ width: '100%', height: '100%', borderRadius: 8, objectFit: 'cover', display: 'block' }}
                />
                {isSelected && (
                  <span
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      right: 0,
                      background: '#0284c7',
                      color: '#ffffff',
                      borderRadius: '50%',
                      width: 12,
                      height: 12,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Check size={8} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}

          {/* "+ More" button opening full modal */}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            title="View all 12 3D character avatars"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 11,
              fontWeight: 700,
              padding: '6px 10px',
              borderRadius: 8,
              background: '#eff6ff',
              color: '#1d4ed8',
              border: '1px solid #bfdbfe',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              flexShrink: 0,
            }}
          >
            <LayoutGrid size={12} />
            <span>+ More (12)</span>
          </button>
        </div>

        {/* Device Upload and Reset Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            title="Upload custom photo from your PC or mobile device"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 11,
              fontWeight: 600,
              padding: '5px 9px',
              borderRadius: 8,
              background: '#ffffff',
              color: '#334155',
              border: '1px solid #cbd5e1',
              cursor: 'pointer',
              boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
            }}
          >
            <Upload size={12} />
            <span>{isUploading ? 'Uploading…' : 'Upload photo'}</span>
          </button>

          {isCustomOrPreset && (
            <button
              type="button"
              onClick={() => onChange('')}
              title="Reset to smart default based on gender/name"
              style={{
                background: 'none',
                border: 'none',
                fontSize: 11,
                fontWeight: 600,
                color: '#64748b',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '4px 6px',
                textDecoration: 'underline',
              }}
            >
              <RotateCcw size={11} />
              <span>Default</span>
            </button>
          )}
        </div>
      </div>

      {/* FULL 3D AVATAR GALLERY MODAL (Non-intrusive modal dialog) */}
      {modalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: 20,
              maxWidth: 620,
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
              overflow: 'hidden',
              border: '1px solid #e2e8f0',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '18px 24px',
                borderBottom: '1px solid #f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    background: 'linear-gradient(135deg, #0284c7, #0ea5e9)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                    Choose 3D Character Avatar
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>
                    Select from 12 animated 3D role models or upload from device
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748b',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Category Filter Pills */}
            <div
              style={{
                padding: '10px 24px',
                borderBottom: '1px solid #f1f5f9',
                display: 'flex',
                gap: 8,
                overflowX: 'auto',
                background: '#ffffff',
              }}
            >
              {[
                { id: 'all', label: `All Avatars (${presets.length})` },
                { id: 'student', label: `Students (${presets.filter(p => p.category === 'student').length})`, icon: GraduationCap },
                { id: 'teacher', label: `Faculty & Teachers (${presets.filter(p => p.category === 'teacher').length})`, icon: BookOpen },
                { id: 'principal', label: `Institutional Leadership (${presets.filter(p => p.category === 'principal').length})`, icon: Building2 },
              ].map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id as any)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 16,
                      fontSize: 12,
                      fontWeight: isActive ? 700 : 500,
                      background: isActive ? '#0284c7' : '#f1f5f9',
                      color: isActive ? '#ffffff' : '#475569',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      whiteSpace: 'nowrap',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {tab.icon && <tab.icon size={13} />}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Presets Grid */}
            <div
              style={{
                padding: '18px 24px',
                overflowY: 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
                gap: 14,
                flex: 1,
              }}
            >
              {filteredPresets.map((preset) => {
                const isSelected =
                  value === preset.dataUri || (!value && defaultAvatar === preset.dataUri);
                return (
                  <div
                    key={preset.id}
                    onClick={() => {
                      onChange(preset.dataUri);
                      setModalOpen(false);
                      notify(`Selected avatar: ${preset.name}`);
                    }}
                    style={{
                      border: isSelected ? '2px solid #0284c7' : '1px solid #e2e8f0',
                      borderRadius: 14,
                      padding: 8,
                      background: isSelected ? '#f0f9ff' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'center',
                      position: 'relative',
                      boxShadow: isSelected
                        ? '0 4px 12px rgba(2, 132, 199, 0.2)'
                        : '0 2px 4px rgba(0,0,0,0.02)',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        paddingBottom: '100%',
                        borderRadius: 10,
                        overflow: 'hidden',
                        marginBottom: 6,
                        backgroundColor: '#f1f5f9',
                      }}
                    >
                      <img
                        src={preset.dataUri}
                        alt={preset.name}
                        loading="lazy"
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                        }}
                      />
                      {isSelected && (
                        <div
                          style={{
                            position: 'absolute',
                            top: 6,
                            right: 6,
                            background: '#0284c7',
                            color: '#ffffff',
                            borderRadius: '50%',
                            width: 18,
                            height: 18,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                          }}
                        >
                          <Check size={11} strokeWidth={3} />
                        </div>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: isSelected ? '#0369a1' : '#1e293b',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {preset.name}
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        color: '#64748b',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        marginTop: 2,
                      }}
                    >
                      {preset.roleHint.split('•')[0]}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer with PC/Mobile file upload */}
            <div
              style={{
                padding: '14px 24px',
                borderTop: '1px solid #f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#f8fafc',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 14px',
                  borderRadius: 10,
                  background: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                }}
              >
                <Upload size={14} />
                <span>Upload from device (PC / Mobile)</span>
              </button>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setModalOpen(false);
                    notify('Reset to smart default profile picture.');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: 12,
                    color: '#64748b',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Reset to Default
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  style={{
                    padding: '7px 18px',
                    borderRadius: 10,
                    background: '#0284c7',
                    color: '#ffffff',
                    border: 'none',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AvatarPicker;
