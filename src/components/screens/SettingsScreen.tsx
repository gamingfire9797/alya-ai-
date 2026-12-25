import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  Shield,
  Clock,
  Globe,
  Languages,
  Check,
  Eye,
  EyeOff,
  Mic,
  MapPin,
  Key,
  ExternalLink,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  User,
  LogOut,
  BookOpen,
  Sliders,
  Cpu,
  Brain,
  Heart,
  UserPlus,
  RotateCcw,
  AlertTriangle,
  Lock,
  Download,
  Upload,
} from 'lucide-react';
import { AppSettings, UserProfile, OnboardingPreferences } from '../../types';
import { UserProfileCard } from '../profile/UserProfileCard';
import { EditProfileModal } from '../profile/EditProfileModal';
import { PersonalPreferencesModal } from '../profile/PersonalPreferencesModal';
import { TimeEngine } from '../../utils/time';
import { PermissionManager } from '../../utils/permissions';
import { usePWAInstall } from '../../utils/usePWAInstall';
import { Storage } from '../../utils/storage';
import { tryFirebaseUpdatePassword } from '../../utils/authService';
import {
  extractClientGeminiKey,
  hasUsableClientGeminiKey,
  MIN_GEMINI_API_KEY_LENGTH,
} from '../../utils/clientGeminiEngine';
import {
  apiFetch,
  clearUnreachableOriginsCache,
  getApiBaseUrl,
  getCustomApiBaseUrl,
  setCustomApiBaseUrl,
  isPackagedNativeOrigin,
  testBackendServerConnection,
} from '../../utils/apiConfig';

interface SettingsScreenProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  onResetSettings: () => void;
  hasGeminiKey: boolean;
  userApiKey?: string;
  onSaveApiKey?: (key: string) => void;
  onRemoveApiKey?: () => void;
  currentUser?: UserProfile | null;
  sessionToken?: string | null;
  onUpdateProfile?: (updated: UserProfile) => void;
  onSaveOnboardingPreferences?: (prefs: OnboardingPreferences) => Promise<void> | void;
  onImportUserBackup?: (imported: {
    profile: UserProfile;
    chats: { alya: any[]; jarvis: any[] };
    memories: any[];
    onboardingPreferences?: OnboardingPreferences | null;
  }) => void;
  onLogoutUser?: () => void;
  onUpgradeGuestAccount?: () => void;
  onClearChatHistory?: (alsoClearCloud?: boolean) => void;
  onResetLocalAppData?: () => void;
  onDeleteAccount?: () => Promise<void> | void;
  onOpenMemories?: () => void;
  onOpenGuide?: () => void;
  onOpenAutoFeatures?: () => void;
  onRequestLocationPermission?: () => void;
  focusSection?: 'api_key' | null;
  onClearFocusSection?: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  onResetSettings,
  hasGeminiKey,
  userApiKey = '',
  onSaveApiKey,
  onRemoveApiKey,
  currentUser,
  sessionToken,
  onUpdateProfile,
  onSaveOnboardingPreferences,
  onImportUserBackup,
  onLogoutUser,
  onUpgradeGuestAccount,
  onClearChatHistory,
  onResetLocalAppData,
  onDeleteAccount,
  onOpenMemories,
  onOpenGuide,
  onOpenAutoFeatures,
  onRequestLocationPermission,
  focusSection = null,
  onClearFocusSection,
}) => {
  const [keyInput, setKeyInput] = useState(userApiKey);
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ status: 'idle' | 'success' | 'error'; message: string }>({
    status: 'idle',
    message: '',
  });
  const [highlightApiKeyCard, setHighlightApiKeyCard] = useState(false);
  const apiKeyCardRef = useRef<HTMLDivElement | null>(null);
  const apiKeyInputRef = useRef<HTMLInputElement | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPreferencesModalOpen, setIsPreferencesModalOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    null | 'clear_chats' | 'reset_local' | 'delete_account' | 'change_password'
  >(null);
  const [alsoClearCloudChats, setAlsoClearCloudChats] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isExportingData, setIsExportingData] = useState(false);
  const [isImportingData, setIsImportingData] = useState(false);
  const backupFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [isExecutingAction, setIsExecutingAction] = useState(false);
  const [accountFeedback, setAccountFeedback] = useState<string | null>(null);
  const [backendUrlInput, setBackendUrlInput] = useState(() => getCustomApiBaseUrl());
  const [backendSaveStatus, setBackendSaveStatus] = useState<string>('');
  const [isTestingBackend, setIsTestingBackend] = useState(false);
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const isNativeContainer = isPackagedNativeOrigin();
  const activeBackendOrigin = getApiBaseUrl() || (typeof window !== 'undefined' ? window.location.origin : '');

  useEffect(() => {
    setKeyInput(userApiKey || '');
  }, [userApiKey]);

  useEffect(() => {
    if (focusSection === 'api_key' && apiKeyCardRef.current) {
      const scrollTimer = setTimeout(() => {
        apiKeyCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightApiKeyCard(true);
        setShowKey(true);
        setTimeout(() => apiKeyInputRef.current?.focus(), 250);
      }, 80);
      const clearHighlightTimer = setTimeout(() => {
        setHighlightApiKeyCard(false);
        onClearFocusSection?.();
      }, 3200);
      return () => {
        clearTimeout(scrollTimer);
        clearTimeout(clearHighlightTimer);
      };
    }
  }, [focusSection, onClearFocusSection]);

  // Time & Timezone data
  const timeContext = TimeEngine.getFullContext();
  const hasDeniedLocation = PermissionManager.hasUserDeniedLocation();

  const persistCleanApiKey = (rawVal: string, successMsg?: string): string => {
    const cleaned = extractClientGeminiKey(rawVal);
    setKeyInput(cleaned);
    if (cleaned && onSaveApiKey) {
      onSaveApiKey(cleaned);
      clearUnreachableOriginsCache();
      if (successMsg) {
        setTestResult({ status: 'success', message: successMsg });
      }
    }
    return cleaned;
  };

  const handleTestKey = async () => {
    const rawTrimmed = keyInput.trim();
    const keyToTest = extractClientGeminiKey(keyInput);
    if (keyToTest && keyToTest !== keyInput) {
      setKeyInput(keyToTest);
    }
    if (rawTrimmed && (!keyToTest || keyToTest.length < MIN_GEMINI_API_KEY_LENGTH)) {
      setTestResult({
        status: 'error',
        message: 'API key is empty or too short. Please paste your complete Gemini API key.',
      });
      return;
    }
    if (!keyToTest && !hasGeminiKey) {
      setTestResult({
        status: 'error',
        message: 'Please enter a Gemini API key first.',
      });
      return;
    }
    setIsTesting(true);
    setTestResult({ status: 'idle', message: '' });
    try {
      const res = await apiFetch('/api/validate-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: keyToTest || undefined }),
      });
      const data = await res.json();
      if (data.valid) {
        if (keyToTest) {
          persistCleanApiKey(keyToTest, 'API key verified and saved to your device!');
        } else {
          setTestResult({ status: 'success', message: 'API key is valid and connected!' });
        }
      } else {
        setTestResult({ status: 'error', message: data.message || 'Key validation failed.' });
      }
    } catch (err: any) {
      setTestResult({ status: 'error', message: err?.message || 'Connection error while validating key.' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveKey = () => {
    const cleaned = extractClientGeminiKey(keyInput);
    if (!cleaned || cleaned.length < MIN_GEMINI_API_KEY_LENGTH) {
      setTestResult({ status: 'error', message: 'API key is empty or too short. Please paste your complete Gemini API key.' });
      return;
    }
    persistCleanApiKey(cleaned, 'API key saved in device storage and ready to use!');
  };

  const handleRemoveKey = () => {
    if (onRemoveApiKey) {
      onRemoveApiKey();
      setKeyInput('');
      setTestResult({ status: 'idle', message: 'API key removed.' });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPasswordInput.trim().length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      return;
    }
    setIsExecutingAction(true);
    setPasswordError(null);
    setAccountFeedback(null);
    try {
      await tryFirebaseUpdatePassword(newPasswordInput.trim());
      if (sessionToken && !sessionToken.startsWith('offline_tok_') && !sessionToken.startsWith('local_tok_')) {
        const res = await apiFetch('/api/auth/change-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({
            currentPassword: currentPasswordInput.trim() || undefined,
            newPassword: newPasswordInput.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Could not update password.');
        }
      }
      if (currentUser?.id) {
        const offlineRes = await Storage.changeOfflinePassword(
          currentUser.id,
          currentPasswordInput.trim() || undefined,
          newPasswordInput.trim(),
        );
        if (!offlineRes.success && (!sessionToken || sessionToken.startsWith('local_tok_'))) {
          throw new Error(offlineRes.error || 'Could not update password.');
        }
      }
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmAction(null);
      setAccountFeedback('Your account password has been updated.');
    } catch (err: any) {
      setPasswordError(err?.message || 'Failed to update password.');
    } finally {
      setIsExecutingAction(false);
    }
  };

  const handleExportPersonalData = async () => {
    setIsExportingData(true);
    setAccountFeedback(null);
    try {
      const localBundle = Storage.exportLocalUserData(currentUser?.id);
      let exportBundle: any = localBundle;
      if (sessionToken && !sessionToken.startsWith('offline_tok_') && !sessionToken.startsWith('local_tok_')) {
        try {
          const res = await apiFetch('/api/user/export', {
            method: 'GET',
            headers: { Authorization: `Bearer ${sessionToken}` },
          });
          const data = await res.json();
          if (res.ok && data.success && data.exportBundle) {
            exportBundle = {
              ...localBundle,
              ...data.exportBundle,
              settings: localBundle.settings,
              autoFeatures: localBundle.autoFeatures,
              customBackgrounds: localBundle.customBackgrounds,
              activeBackground: localBundle.activeBackground,
            };
          }
        } catch (_) {}
      }

      const jsonStr = JSON.stringify(exportBundle, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeName = (currentUser?.username || 'user').replace(/[^a-z0-9_-]/gi, '_');
      link.href = url;
      link.download = `alya-ai-backup-${safeName}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setAccountFeedback('AI Backup exported as JSON!');
    } catch {
      setAccountFeedback('Could not export AI Backup.');
    } finally {
      setIsExportingData(false);
    }
  };

  const handleImportPersonalData = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsImportingData(true);
    setAccountFeedback(null);
    try {
      const text = await file.text();
      const result = Storage.importLocalUserData(text, {
        targetUserId: currentUser?.id,
        mergeWithExisting: true,
      });
      if (!result.success || !result.profile) {
        setAccountFeedback(result.error || 'Could not import AI Backup file.');
        return;
      }

      if (sessionToken && !sessionToken.startsWith('offline_tok_') && !sessionToken.startsWith('local_tok_')) {
        try {
          await apiFetch('/api/user/import', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionToken}`,
            },
            body: JSON.stringify({
              backup: JSON.parse(text),
              mergeWithExisting: true,
            }),
          });
        } catch (_) {}
      }

      onImportUserBackup?.({
        profile: result.profile,
        chats: result.chats || { alya: [], jarvis: [] },
        memories: result.memories || [],
        onboardingPreferences: result.onboardingPreferences,
      });

      const memCount = result.memories?.length || 0;
      const msgCount = (result.chats?.alya?.length || 0) + (result.chats?.jarvis?.length || 0);
      setAccountFeedback(`AI Backup imported! Active: ${memCount} memories & ${msgCount} messages.`);
    } catch {
      setAccountFeedback('Invalid AI Backup JSON file.');
    } finally {
      setIsImportingData(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col justify-between overflow-hidden bg-black/40 backdrop-blur-md p-4 space-y-3">
      <div>
        <h2 className="text-xl font-bold font-comfortaa text-white flex items-center gap-1.5">
          Settings <span className="text-slate-400 text-xs">• Account, Memory & Preferences</span>
        </h2>
        <p className="text-[11px] text-pink-300/80">
          Manage your personal account, isolated memory bank, language adaptation, voice delivery, and AI engine
        </p>
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {/* User Account & Profile Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300 px-1">
            <div className="flex items-center gap-2">
              <User size={14} className={settings.selectedCompanion === 'jarvis' ? 'text-amber-400' : 'text-pink-400'} />
              <span>User Account & Personal Profile</span>
            </div>
            {onLogoutUser && (
              <button
                type="button"
                onClick={onLogoutUser}
                className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/30 text-slate-300 hover:text-rose-300 transition-colors"
                title="Sign out or switch local profile"
              >
                <LogOut size={12} />
                <span>Switch Profile / Sign Out</span>
              </button>
            )}
          </div>
          <UserProfileCard
            profile={
              currentUser || {
                displayName: settings.userName || 'Explorer',
                username: 'explorer',
                avatarUrl: 'alya_pink',
                bannerUrl: 'cyber_neon',
              }
            }
            companion={settings.selectedCompanion}
            onEditProfile={() => setIsEditModalOpen(true)}
            showEditButton={true}
          />

          {/* Account Status & Personal Memory Actions */}
          <div className="glass-card rounded-2xl p-3 border border-pink-500/20 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Profile Mode:</span>
                {currentUser?.accountType === 'guest' ? (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 font-bold text-[10px]">
                    Guest Session (Local Only)
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-pink-500/20 border border-pink-500/30 text-pink-200 font-bold text-[10px]">
                    Isolated Local-First Profile
                  </span>
                )}
              </div>
              {currentUser?.id && (
                <span className="text-[10px] font-mono text-slate-500 truncate max-w-[180px]" title={currentUser.id}>
                  ID: {currentUser.id}
                </span>
              )}
            </div>

            {currentUser?.accountType === 'guest' && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-[11px] text-amber-200/90 leading-snug">
                  You are using <strong>Guest Mode</strong>. Guest chats & memories stay on this device only and may be lost if local storage is cleared.
                </p>
                {onUpgradeGuestAccount && (
                  <button
                    type="button"
                    onClick={onUpgradeGuestAccount}
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all shadow-sm"
                  >
                    <UserPlus size={12} />
                    <span>Create Dedicated Profile</span>
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPreferencesModalOpen(true)}
                className="py-2 px-3 rounded-xl bg-pink-500/15 hover:bg-pink-500/25 border border-pink-500/30 text-pink-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
              >
                <Heart size={13} className="text-pink-400" />
                <span>Personal Preferences & Questionnaire</span>
              </button>
              {onOpenMemories && (
                <button
                  type="button"
                  onClick={onOpenMemories}
                  className="py-2 px-3 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
                >
                  <Brain size={13} className="text-purple-400" />
                  <span>Manage Personal Memory Bank</span>
                </button>
              )}
            </div>

            <input
              ref={backupFileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportPersonalData}
              className="hidden"
            />

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 pt-1 border-t border-white/10">
              {currentUser?.accountType !== 'guest' && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPasswordInput('');
                    setNewPasswordInput('');
                    setPasswordError(null);
                    setConfirmAction('change_password');
                    setAccountFeedback(null);
                  }}
                  className="py-1.5 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
                >
                  <Lock size={11} className="text-pink-400" />
                  <span>Password</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExportPersonalData}
                disabled={isExportingData}
                className="py-1.5 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                title="Export your profile, memories, preferences, and chats as an AI Backup JSON file"
              >
                <Download size={11} className="text-emerald-400" />
                <span>{isExportingData ? 'Exporting...' : 'Export Backup'}</span>
              </button>
              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                disabled={isImportingData}
                className="py-1.5 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                title="Import an Alya AI Backup JSON file into this profile"
              >
                <Upload size={11} className="text-sky-400" />
                <span>{isImportingData ? 'Importing...' : 'Import Backup'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAlsoClearCloudChats(false);
                  setConfirmAction('clear_chats');
                  setAccountFeedback(null);
                }}
                className="py-1.5 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
              >
                <Trash2 size={11} className="text-amber-400" />
                <span>Clear Chats</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmAction('reset_local');
                  setAccountFeedback(null);
                }}
                className="py-1.5 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
              >
                <RotateCcw size={11} className="text-cyan-400" />
                <span>Reset Local</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmInput('');
                  setConfirmAction('delete_account');
                  setAccountFeedback(null);
                }}
                className="py-1.5 px-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
              >
                <AlertTriangle size={11} className="text-rose-400" />
                <span>Delete Account</span>
              </button>
            </div>

            {accountFeedback && (
              <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] flex items-center gap-1.5">
                <CheckCircle2 size={13} className="shrink-0" />
                <span>{accountFeedback}</span>
              </div>
            )}

            {/* Confirmation Dialogs for Password / Clear Chats / Reset Local / Delete Account */}
            {confirmAction === 'change_password' && (
              <form
                onSubmit={handleChangePassword}
                className="p-3 rounded-xl bg-pink-950/50 border border-pink-500/40 space-y-2.5 text-xs"
              >
                <div className="font-bold text-pink-200 flex items-center gap-1.5">
                  <Lock size={14} className="text-pink-400" />
                  <span>Change Account Password</span>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-300 font-semibold block">
                    Current Password (leave blank if setting a password for the first time)
                  </label>
                  <input
                    type="password"
                    value={currentPasswordInput}
                    onChange={(e) => setCurrentPasswordInput(e.target.value)}
                    placeholder="Current password"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/15 text-xs text-white focus:outline-none focus:border-pink-400"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-300 font-semibold block">
                    New Password (minimum 6 characters)
                  </label>
                  <input
                    type="password"
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="New password"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/15 text-xs text-white focus:outline-none focus:border-pink-400"
                  />
                </div>
                {passwordError && (
                  <p className="text-[11px] text-rose-300">{passwordError}</p>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="px-3 py-1 rounded-lg bg-white/10 text-slate-200 text-[11px] font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={newPasswordInput.trim().length < 6 || isExecutingAction}
                    className="px-3 py-1 rounded-lg bg-pink-500 hover:bg-pink-400 disabled:opacity-40 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    {isExecutingAction && <Loader2 size={11} className="animate-spin" />}
                    <span>Update Password</span>
                  </button>
                </div>
              </form>
            )}

            {confirmAction === 'clear_chats' && (
              <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 space-y-2 text-xs">
                <div className="font-bold text-amber-200 flex items-center gap-1.5">
                  <AlertCircle size={14} />
                  <span>Clear conversation history for {currentUser?.displayName || 'your profile'}?</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  By default, this clears local chat messages on this device while keeping your cloud backup intact. Your profile and memories remain untouched.
                </p>
                {currentUser?.accountType !== 'guest' && (
                  <label className="flex items-center gap-2 pt-0.5 cursor-pointer text-[11px] text-amber-200">
                    <input
                      type="checkbox"
                      checked={alsoClearCloudChats}
                      onChange={(e) => setAlsoClearCloudChats(e.target.checked)}
                      className="accent-amber-500 w-3.5 h-3.5"
                    />
                    <span>Also delete my saved cloud/server chat history</span>
                  </label>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="px-3 py-1 rounded-lg bg-white/10 text-slate-200 text-[11px] font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onClearChatHistory) onClearChatHistory(alsoClearCloudChats);
                      setConfirmAction(null);
                      setAccountFeedback(
                        alsoClearCloudChats
                          ? 'Local and cloud chat history cleared.'
                          : 'Local device chat history cleared (cloud history preserved).',
                      );
                    }}
                    className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-bold"
                  >
                    {alsoClearCloudChats ? 'Clear Local & Cloud Chats' : 'Clear Local Chats Only'}
                  </button>
                </div>
              </div>
            )}

            {confirmAction === 'reset_local' && (
              <div className="p-3 rounded-xl bg-cyan-950/60 border border-cyan-500/40 space-y-2 text-xs">
                <div className="font-bold text-cyan-200 flex items-center gap-1.5">
                  <RotateCcw size={14} />
                  <span>Reset all local app data on this device?</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  This clears cached sessions, guest data, and local storage on this device and returns to the Welcome screen. Server-saved accounts are not deleted.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="px-3 py-1 rounded-lg bg-white/10 text-slate-200 text-[11px] font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmAction(null);
                      if (onResetLocalAppData) onResetLocalAppData();
                    }}
                    className="px-3 py-1 rounded-lg bg-cyan-500 text-slate-950 text-[11px] font-bold"
                  >
                    Reset Device Storage
                  </button>
                </div>
              </div>
            )}

            {confirmAction === 'delete_account' && (
              <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/50 space-y-2.5 text-xs">
                <div className="font-bold text-rose-200 flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-rose-400" />
                  <span>Permanently Delete Account & Personal Data</span>
                </div>
                <p className="text-[11px] text-rose-100/90 leading-snug">
                  This will permanently delete your account (<strong>@{currentUser?.username || 'user'}</strong>), saved memories, onboarding answers, and chat history from both the server and this device. This cannot be undone.
                </p>
                <div className="space-y-1">
                  <label className="text-[10px] text-rose-200 font-semibold block">
                    Type <span className="font-mono font-bold text-white">DELETE</span> below to confirm:
                  </label>
                  <input
                    type="text"
                    value={deleteConfirmInput}
                    onChange={(e) => setDeleteConfirmInput(e.target.value)}
                    placeholder="Type DELETE"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-black/60 border border-rose-500/40 text-xs text-white font-mono focus:outline-none focus:border-rose-400"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmAction(null);
                      setDeleteConfirmInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white/10 text-slate-200 text-[11px] font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleteConfirmInput.trim() !== 'DELETE' || isExecutingAction}
                    onClick={async () => {
                      if (!onDeleteAccount) return;
                      setIsExecutingAction(true);
                      try {
                        await onDeleteAccount();
                      } finally {
                        setIsExecutingAction(false);
                        setConfirmAction(null);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    {isExecutingAction && <Loader2 size={11} className="animate-spin" />}
                    <span>Permanently Delete Account</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {isEditModalOpen && (
            <EditProfileModal
              isOpen={isEditModalOpen}
              onClose={() => setIsEditModalOpen(false)}
              currentUser={
                currentUser || {
                  id: 'usr_local',
                  displayName: settings.userName || 'Explorer',
                  username: 'explorer',
                  avatarUrl: 'alya_pink',
                  bannerUrl: 'cyber_neon',
                  companionPreference: settings.selectedCompanion,
                  hasCompletedProfile: true,
                  hasCompletedOnboarding: true,
                  hasCompletedKeySetup: false,
                  createdAt: new Date().toISOString(),
                }
              }
              sessionToken={sessionToken}
              companion={settings.selectedCompanion}
              onProfileUpdated={(updated) => {
                if (onUpdateProfile) onUpdateProfile(updated);
                onUpdateSettings({ userName: updated.displayName });
              }}
            />
          )}

          {isPreferencesModalOpen && (
            <PersonalPreferencesModal
              isOpen={isPreferencesModalOpen}
              onClose={() => setIsPreferencesModalOpen(false)}
              initialPreferences={currentUser?.onboardingPreferences}
              defaultCallsign={currentUser?.displayName || settings.userName || ''}
              companion={settings.selectedCompanion}
              onSavePreferences={async (prefs: OnboardingPreferences) => {
                if (onSaveOnboardingPreferences) {
                  await onSaveOnboardingPreferences(prefs);
                  setAccountFeedback('Personal preferences saved and synced to your Memory Bank!');
                }
              }}
            />
          )}
        </div>

        {/* Dynamic System Time & Date Engine Card */}
        <div className="glass-card rounded-2xl p-3.5 border border-cyan-500/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
              <Clock size={15} />
              <span>System Date & Time Context</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono font-bold">
              Year {timeContext.year}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 space-y-0.5">
              <span className="text-[10px] text-slate-400">Current Date</span>
              <div className="font-bold text-white text-xs">
                {timeContext.dayOfWeek}, {timeContext.month} {timeContext.date}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 space-y-0.5">
              <span className="text-[10px] text-slate-400">Current Time</span>
              <div className="font-bold text-white text-xs font-mono">
                {timeContext.time12} ({timeContext.time24})
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 space-y-0.5">
              <span className="text-[10px] text-slate-400">Timezone</span>
              <div className="font-bold text-cyan-200 text-xs truncate" title={timeContext.timezone}>
                {timeContext.timezone} ({timeContext.timezoneShort})
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 space-y-0.5">
              <span className="text-[10px] text-slate-400">UTC Offset & DST</span>
              <div className="font-bold text-slate-200 text-xs font-mono">
                {timeContext.utcOffset} • {timeContext.isDST ? 'DST Active' : 'Standard'}
              </div>
            </div>
          </div>

          <p className="text-[10px] text-slate-400 leading-normal">
            Alya retrieves date & time dynamically from your device clock on every turn. Outdated years (such as 2024) are completely replaced.
          </p>
        </div>

        {/* Automatic Language Adaptation Mode */}
        <div className="glass-card rounded-2xl p-3.5 border border-pink-500/25 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-pink-300">
            <div className="flex items-center gap-2">
              <Languages size={15} />
              <span>Language & Tone Adaptation</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 font-bold">
              {settings.preferredLanguage === 'hinglish'
                ? 'Hinglish Mode'
                : settings.preferredLanguage === 'hindi'
                ? 'Hindi Mode'
                : settings.preferredLanguage === 'english'
                ? 'English Mode'
                : 'Auto Dynamic'}
            </span>
          </div>

          <p className="text-[11px] text-slate-300 leading-normal">
            Choose how Alya responds to you. In <strong>Auto Dynamic</strong>, Alya mirrors your style: respond in Hinglish when you speak Hinglish, or English when you switch to English.
          </p>

          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {[
              { id: 'auto', label: 'Auto' },
              { id: 'hinglish', label: 'Hinglish' },
              { id: 'english', label: 'English' },
              { id: 'hindi', label: 'Hindi' },
            ].map((opt) => {
              const currentChoice = settings.preferredLanguage || 'auto';
              const isSelected = currentChoice === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ preferredLanguage: opt.id as any })}
                  className={`py-2 px-1 rounded-xl text-xs font-bold text-center border transition-all ${
                    isSelected
                      ? 'bg-pink-500/20 border-pink-400 text-pink-200 shadow-md ring-1 ring-pink-400'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Auto Features Quick Launcher */}
        {onOpenAutoFeatures && (
          <div className="glass-card rounded-2xl p-3 border border-pink-500/25 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-pink-300">
                <Sliders size={14} />
                <span>Auto Features & Hands-Free Flow</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 font-bold">
                Configured
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              Manage Auto Mic, Auto Listen, Auto Reply, Auto TTS, and Smart Interruption.
            </p>
            <button
              type="button"
              onClick={onOpenAutoFeatures}
              className="w-full py-2 px-3 rounded-xl bg-pink-600/30 hover:bg-pink-600/40 border border-pink-500/40 text-pink-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-98"
            >
              <Sliders size={13} />
              <span>Open Auto Features Controls</span>
            </button>
          </div>
        )}

        {/* API Configuration */}
        <div
          ref={apiKeyCardRef}
          className={`glass-card rounded-2xl p-3 border space-y-2.5 transition-all duration-300 ${
            highlightApiKeyCard
              ? 'border-pink-400 ring-2 ring-pink-400/60 shadow-[0_0_24px_rgba(244,114,182,0.35)]'
              : 'border-pink-500/25'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-pink-300">
            <div className="flex items-center gap-2">
              <Key size={14} />
              <span>Google Gemini API Configuration</span>
            </div>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                hasUsableClientGeminiKey(userApiKey)
                  ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30'
                  : hasGeminiKey
                  ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-950/40 text-amber-300 border-amber-500/30'
              }`}
            >
              {hasUsableClientGeminiKey(userApiKey)
                ? 'User Key Saved'
                : hasGeminiKey
                ? 'Server Key Active'
                : 'Key Needed'}
            </span>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <div className="relative flex items-center">
              <input
                ref={apiKeyInputRef}
                type={showKey ? 'text' : 'password'}
                value={keyInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  const extracted = extractClientGeminiKey(raw);
                  setKeyInput(raw);
                  if (extracted.length >= 28 && hasUsableClientGeminiKey(extracted) && extracted !== userApiKey) {
                    persistCleanApiKey(extracted, 'Gemini API key detected and saved automatically!');
                  }
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData?.getData('text') || '';
                  const extracted = extractClientGeminiKey(pasted);
                  if (extracted && extracted.length >= MIN_GEMINI_API_KEY_LENGTH) {
                    e.preventDefault();
                    persistCleanApiKey(extracted, 'Gemini API key pasted and saved automatically!');
                  }
                }}
                onBlur={() => {
                  const extracted = extractClientGeminiKey(keyInput);
                  if (
                    extracted &&
                    hasUsableClientGeminiKey(extracted) &&
                    extracted !== userApiKey
                  ) {
                    persistCleanApiKey(extracted, 'Gemini API key saved on device!');
                  }
                }}
                placeholder="Paste your Gemini API key (AQ... or AIza...)"
                className="w-full pl-3 pr-9 py-2 rounded-xl bg-black/60 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-pink-500 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2.5 text-slate-400 hover:text-white transition-colors"
                title={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>

            {testResult.status !== 'idle' && (
              <div
                className={`p-2 rounded-xl text-[11px] flex items-center gap-1.5 ${
                  testResult.status === 'success'
                    ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-950/40 text-rose-300 border border-rose-500/30'
                }`}
              >
                {testResult.status === 'success' ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                <span>{testResult.message}</span>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleTestKey}
                disabled={isTesting}
                className="flex-1 py-1.5 px-3 rounded-xl glass-panel border border-white/10 hover:bg-white/10 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
              >
                {isTesting ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                <span>Test Key</span>
              </button>
              <button
                type="button"
                onClick={handleSaveKey}
                disabled={extractClientGeminiKey(keyInput).length < MIN_GEMINI_API_KEY_LENGTH}
                className="flex-1 py-1.5 px-3 rounded-xl bg-pink-600 hover:bg-pink-500 disabled:opacity-50 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all shadow-md"
              >
                <Check size={12} />
                <span>
                  {userApiKey && extractClientGeminiKey(keyInput) === userApiKey ? 'Saved' : 'Save Key'}
                </span>
              </button>
              {userApiKey && (
                <button
                  type="button"
                  onClick={handleRemoveKey}
                  className="py-1.5 px-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-semibold flex items-center justify-center transition-colors"
                  title="Remove API Key"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>

            <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1">
              <span>Auto-saved securely on device</span>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-pink-400 hover:text-pink-300 flex items-center gap-1 font-semibold"
              >
                <span>Get Gemini Key</span>
                <ExternalLink size={10} />
              </a>
            </div>
          </div>
        </div>

        {/* Active AI Companion */}
        <div className="glass-card rounded-2xl p-3 border border-pink-500/20 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-pink-300">
            <Cpu size={14} />
            <span>Active AI Companion</span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  selectedCompanion: 'alya',
                  selectedVoiceId: 'alya_natural',
                })
              }
              className={`p-2.5 rounded-xl border text-left transition-all ${
                settings.selectedCompanion !== 'jarvis'
                  ? 'bg-pink-500/20 border-pink-400 shadow-[0_0_12px_rgba(244,114,182,0.3)] ring-1 ring-pink-400'
                  : 'glass-panel-subtle border-white/10 opacity-70 hover:opacity-100'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                <span>🌸</span>
                <span>Alya</span>
              </div>
              <p className="text-[10px] text-pink-200/80 mt-0.5">Anime Female Companion</p>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  selectedCompanion: 'jarvis',
                  selectedVoiceId: settings.jarvisVoice || 'jarvis_deep',
                })
              }
              className={`p-2.5 rounded-xl border text-left transition-all ${
                settings.selectedCompanion === 'jarvis'
                  ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.3)] ring-1 ring-amber-400'
                  : 'glass-panel-subtle border-white/10 opacity-70 hover:opacity-100'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                <span>⚡</span>
                <span>Jarvis</span>
              </div>
              <p className="text-[10px] text-amber-200/80 mt-0.5">Futuristic Tactical AI</p>
            </button>
          </div>
        </div>

        {/* Voice & Audio Playback */}
        <div className="glass-card rounded-2xl p-3 border border-purple-500/20 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-purple-300">
            <Volume2 size={14} />
            <span>Voice & Speech Delivery</span>
          </div>

          <div className="flex items-center justify-between text-xs py-1 border-b border-white/5">
            <div>
              <div className="font-semibold text-white">Auto-Speak Responses</div>
              <div className="text-[10px] text-slate-400">Read companion replies out loud</div>
            </div>
            <button
              onClick={() => onUpdateSettings({ autoSpeakResponse: !settings.autoSpeakResponse })}
              className={`w-10 h-6 rounded-full transition-colors relative p-0.5 ${
                settings.autoSpeakResponse ? 'bg-pink-500' : 'bg-white/20'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.autoSpeakResponse ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="space-y-1 py-1 border-b border-white/5">
            <div className="flex justify-between text-xs">
              <span className="text-white font-semibold">Voice Volume</span>
              <span className="text-pink-300 font-semibold">{Math.round((settings.voiceVolume ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.voiceVolume ?? 1}
              onChange={(e) => onUpdateSettings({ voiceVolume: parseFloat(e.target.value) })}
              className="w-full accent-pink-500 h-1.5 bg-white/10 rounded-lg cursor-pointer"
            />
          </div>

          <div className="space-y-1 py-1 border-b border-white/5">
            <div className="flex justify-between text-xs">
              <span className="text-white font-semibold">Speaking Speed</span>
              <span className="text-purple-300 font-semibold">{settings.voiceSpeed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.75"
              max="1.5"
              step="0.05"
              value={settings.voiceSpeed}
              onChange={(e) => onUpdateSettings({ voiceSpeed: parseFloat(e.target.value) })}
              className="w-full accent-purple-500 h-1.5 bg-white/10 rounded-lg cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between text-xs py-1 border-b border-white/5">
            <div>
              <div className="font-semibold text-white">Floating Alya Avatar</div>
              <div className="text-[10px] text-slate-400">Compact draggable anime widget with voice controls</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ floatingMiniEnabled: !settings.floatingMiniEnabled })}
              className={`w-10 h-6 rounded-full transition-colors relative p-0.5 ${
                settings.floatingMiniEnabled ? 'bg-pink-500' : 'bg-white/20'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.floatingMiniEnabled ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs py-1">
            <div>
              <div className="font-semibold text-white">Background Companion Service</div>
              <div className="text-[10px] text-slate-400">Keep Alya ready when app is minimized (User controlled)</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ backgroundServiceMode: !settings.backgroundServiceMode })}
              className={`w-10 h-6 rounded-full transition-colors relative p-0.5 ${
                settings.backgroundServiceMode ? 'bg-emerald-500' : 'bg-white/20'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.backgroundServiceMode ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Privacy-First Permissions */}
        <div className="glass-card rounded-2xl p-3 border border-emerald-500/20 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
            <div className="flex items-center gap-1.5">
              <Shield size={14} />
              <span>Privacy & Permissions Manager</span>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2 rounded-xl bg-white/5">
              <div className="flex items-center gap-2">
                <Mic size={15} className="text-pink-400" />
                <div>
                  <div className="font-medium text-slate-100">Microphone</div>
                  <div className="text-[10px] text-slate-400">Only requested when you tap voice or talk</div>
                </div>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold border bg-emerald-950/40 text-emerald-300 border-emerald-500/30">
                Ready on Demand
              </span>
            </div>

            <div className="flex items-center justify-between p-2 rounded-xl bg-white/5">
              <div className="flex items-center gap-2">
                <MapPin size={15} className="text-cyan-400" />
                <div>
                  <div className="font-medium text-slate-100">Optional Location</div>
                  <div className="text-[10px] text-slate-400">
                    {hasDeniedLocation ? 'Declined • Using browser timezone' : 'Optional enhancement only'}
                  </div>
                </div>
              </div>
              {onRequestLocationPermission && !hasDeniedLocation && (
                <button
                  type="button"
                  onClick={onRequestLocationPermission}
                  className="text-[10px] px-2.5 py-1 rounded-full font-semibold bg-white/10 hover:bg-white/20 text-slate-200 border border-white/10 transition-colors"
                >
                  Configure
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Cross-Platform App & Backend Connection */}
        <div className="glass-card rounded-2xl p-3.5 border border-purple-500/25 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-purple-300">
            <div className="flex items-center gap-1.5">
              <Globe size={14} />
              <span>Cross-Platform & Server Connection</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 font-semibold">
              {isNativeContainer ? 'Android APK Mode' : isInstalled ? 'Installed App' : 'Web / PWA'}
            </span>
          </div>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => promptInstall()}
              className="w-full py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-md active:scale-98"
            >
              <span>Install Alya App on Device</span>
            </button>
          )}

          {!isInstalled && isIOS && (
            <div className="p-2 rounded-xl bg-white/5 border border-white/10 text-[11px] text-slate-300">
              On iPhone/iPad: tap <span className="text-pink-300 font-semibold">Share</span> in Safari and choose{' '}
              <span className="text-pink-300 font-semibold">Add to Home Screen</span> for full-screen app mode.
            </div>
          )}

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-[11px] text-slate-300">
              <span>Active API Server</span>
              <span className="font-mono text-[10px] text-cyan-300 truncate max-w-[190px]" title={activeBackendOrigin}>
                {activeBackendOrigin}
              </span>
            </div>
            <div className="flex gap-1.5">
              <input
                type="url"
                value={backendUrlInput}
                onChange={(e) => setBackendUrlInput(e.target.value)}
                placeholder="Custom Backend HTTPS URL (optional for APK)"
                className="flex-1 bg-black/50 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-pink-500"
              />
              <button
                type="button"
                onClick={() => {
                  const savedOk = setCustomApiBaseUrl(backendUrlInput);
                  if (!savedOk) {
                    setBackendSaveStatus(
                      'Invalid backend URL. Enter a valid http:// or https:// server URL (localhost is not supported on Android APK).',
                    );
                    return;
                  }
                  setBackendUrlInput(getCustomApiBaseUrl());
                  setBackendSaveStatus(
                    backendUrlInput.trim()
                      ? 'Custom backend server URL saved.'
                      : 'Reset to default cloud backend server.',
                  );
                }}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/10 transition-colors"
              >
                Save
              </button>
              <button
                type="button"
                disabled={isTestingBackend}
                onClick={async () => {
                  setIsTestingBackend(true);
                  setBackendSaveStatus('Testing server connection...');
                  const res = await testBackendServerConnection(backendUrlInput.trim() || undefined);
                  setIsTestingBackend(false);
                  setBackendSaveStatus(res.diagnosticMessage);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 text-xs font-semibold border border-purple-500/30 transition-colors disabled:opacity-50"
              >
                {isTestingBackend ? 'Testing...' : 'Test'}
              </button>
            </div>
            {backendSaveStatus && (
              <p
                className={`text-[10px] leading-snug ${
                  backendSaveStatus.startsWith('Invalid') || backendSaveStatus.includes('Failed') || backendSaveStatus.includes('HTTP')
                    ? 'text-rose-400'
                    : 'text-emerald-300'
                }`}
              >
                {backendSaveStatus}
              </p>
            )}
            <p className="text-[10px] text-slate-400 leading-normal pt-0.5">
              On Android APK, adding your personal Gemini API key above enables direct on-device Gemini AI communication even when no remote backend server is reachable.
            </p>
          </div>
        </div>

        {/* Help Center */}
        {onOpenGuide && (
          <div className="glass-card rounded-2xl p-3.5 border border-pink-500/20 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-pink-300">
              <div className="flex items-center gap-1.5">
                <BookOpen size={14} />
                <span>Help & Guides</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenGuide}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 bg-gradient-to-r from-pink-600/80 to-purple-600/80 text-white transition-all shadow-md active:scale-98"
            >
              <BookOpen size={14} />
              <span>Open Getting Started Guide</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
