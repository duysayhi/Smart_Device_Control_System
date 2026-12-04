'use client';

import { useCallback, useEffect, useState } from 'react';

export interface ClientUser {
  id: string;
  email: string;
  displayName: string;
  avatarColor: string;
  authProvider: 'email' | 'passkey' | 'local';
  role: 'owner' | 'member';
  createdAt: string;
  lastLoginAt: string;
}

export interface ClientSettings {
  autoRun: boolean;
  adaptiveRecovery: boolean;
  defaultStageView: 'screen' | '3d';
}

export interface PasskeyItem {
  id: string;
  device_name: string;
  created_at: string;
}

const b64urlToBuf = (val: string) =>
  Uint8Array.from(atob(val.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const bufToB64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

async function authApi(body?: unknown) {
  const res = await fetch('/api/auth', {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Lỗi kết nối tài khoản.');
  return data;
}

export function useAppAuth() {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [settings, setSettings] = useState<ClientSettings>({
    autoRun: true,
    adaptiveRecovery: true,
    defaultStageView: 'screen',
  });
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [hasAnyPasskey, setHasAnyPasskey] = useState(false);
  const [allowLocalQuick, setAllowLocalQuick] = useState(false);
  const [dbEngine, setDbEngine] = useState<'postgres' | 'pglite'>('pglite');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requireSignIn, setRequireSignIn] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setError('');
      const data = await authApi();
      setAuthenticated(Boolean(data.authenticated));
      setUser(data.user ?? null);
      if (data.settings) setSettings(data.settings);
      setPasskeys(Array.isArray(data.passkeys) ? data.passkeys : []);
      setHasAnyPasskey(Boolean(data.hasAnyPasskey));
      setAllowLocalQuick(data.allowLocalQuick === true);
      setRequireSignIn(data.requireSignIn === true);
      if (data.dbEngine) setDbEngine(data.dbEngine);
    } catch (cause) {
      setUser(null);
      setAuthenticated(false);
      setError(cause instanceof Error ? cause.message : 'Không kiểm tra được phiên.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await authApi({ type: 'LOGIN', email, password });
    setAuthenticated(true);
    setUser(data.user);
    if (data.settings) setSettings(data.settings);
    return data.user as ClientUser;
  }, []);

  const register = useCallback(async (email: string, password: string, displayName?: string) => {
    const data = await authApi({ type: 'REGISTER', email, password, displayName });
    setAuthenticated(true);
    setUser(data.user);
    if (data.settings) setSettings(data.settings);
    return data.user as ClientUser;
  }, []);

  const loginLocalQuick = useCallback(async () => {
    const data = await authApi({ type: 'LOCAL_QUICK' });
    setAuthenticated(true);
    setUser(data.user);
    if (data.settings) setSettings(data.settings);
    return data.user as ClientUser;
  }, []);

  const logout = useCallback(async () => {
    await authApi({ type: 'LOGOUT' });
    setAuthenticated(false);
    setUser(null);
    setPasskeys([]);
  }, []);

  const updateProfile = useCallback(async (displayName: string) => {
    const data = await authApi({ type: 'UPDATE_PROFILE', displayName });
    if (data.user) setUser(data.user);
  }, []);

  const updateSettings = useCallback(async (patch: Partial<ClientSettings>) => {
    setSettings((cur) => ({ ...cur, ...patch }));
    const data = await authApi({ type: 'UPDATE_SETTINGS', ...patch });
    if (data.settings) setSettings(data.settings);
  }, []);

  const enrollPasskey = useCallback(async (deviceName = 'Windows Hello / Passkey') => {
    if (!window.PublicKeyCredential) {
      throw new Error('Trình duyệt hiện tại chưa hỗ trợ Passkey.');
    }
    const start = await authApi({ type: 'PASSKEY_REGISTER_START' });
    const opts = start.options;
    const cred = (await navigator.credentials.create({
      publicKey: {
        ...opts,
        challenge: b64urlToBuf(opts.challenge),
        user: { ...opts.user, id: b64urlToBuf(opts.user.id) },
        excludeCredentials: (opts.excludeCredentials ?? []).map((c: { id: string; type: 'public-key' }) => ({
          ...c,
          id: b64urlToBuf(c.id),
        })),
      },
    })) as PublicKeyCredential | null;
    if (!cred) throw new Error('Đã hủy đăng ký Passkey.');
    const resp = cred.response as AuthenticatorAttestationResponse;
    await authApi({
      type: 'PASSKEY_REGISTER_FINISH',
      challengeId: start.challengeId,
      deviceName,
      response: {
        id: cred.id,
        rawId: bufToB64url(cred.rawId),
        type: cred.type,
        authenticatorAttachment: cred.authenticatorAttachment,
        clientExtensionResults: cred.getClientExtensionResults(),
        response: {
          clientDataJSON: bufToB64url(resp.clientDataJSON),
          attestationObject: bufToB64url(resp.attestationObject),
          transports: resp.getTransports?.() ?? [],
        },
      },
    });
    await refresh();
  }, [refresh]);

  const loginPasskey = useCallback(async () => {
    if (!window.PublicKeyCredential) {
      throw new Error('Trình duyệt hiện tại chưa hỗ trợ Passkey.');
    }
    const start = await authApi({ type: 'PASSKEY_LOGIN_START' });
    const opts = start.options;
    const cred = (await navigator.credentials.get({
      publicKey: {
        ...opts,
        challenge: b64urlToBuf(opts.challenge),
        allowCredentials: (opts.allowCredentials ?? []).map((c: { id: string; type: 'public-key' }) => ({
          ...c,
          id: b64urlToBuf(c.id),
        })),
      },
    })) as PublicKeyCredential | null;
    if (!cred) throw new Error('Đã hủy xác thực Passkey.');
    const resp = cred.response as AuthenticatorAssertionResponse;
    const data = await authApi({
      type: 'PASSKEY_LOGIN_FINISH',
      challengeId: start.challengeId,
      response: {
        id: cred.id,
        rawId: bufToB64url(cred.rawId),
        type: cred.type,
        authenticatorAttachment: cred.authenticatorAttachment,
        clientExtensionResults: cred.getClientExtensionResults(),
        response: {
          clientDataJSON: bufToB64url(resp.clientDataJSON),
          authenticatorData: bufToB64url(resp.authenticatorData),
          signature: bufToB64url(resp.signature),
          userHandle: resp.userHandle ? bufToB64url(resp.userHandle) : undefined,
        },
      },
    });
    setAuthenticated(true);
    setUser(data.user);
    if (data.settings) setSettings(data.settings);
    return data.user as ClientUser;
  }, []);

  return {
    user,
    authenticated,
    settings,
    passkeys,
    hasAnyPasskey,
    allowLocalQuick,
    dbEngine,
    loading,
    error,
    requireSignIn,
    refresh,
    login,
    register,
    loginLocalQuick,
    logout,
    updateProfile,
    updateSettings,
    enrollPasskey,
    loginPasskey,
  };
}
