function bufferToBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bufferToBase64(bytes);
}

export async function hashSecret(secret: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${secret}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bufferToBase64(digest);
}

export async function verifySecret(
  secret: string,
  salt: string | null,
  expectedHash: string | null,
): Promise<boolean> {
  if (!salt || !expectedHash) return false;
  const computed = await hashSecret(secret, salt);
  return computed === expectedHash;
}

export async function isBiometricAvailable(): Promise<boolean> {
  try {
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      !PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable
    ) {
      return false;
    }
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerBiometricCredential(userLabel = 'خزنتي'): Promise<string> {
  if (!window.PublicKeyCredential || !navigator.credentials?.create) {
    throw new Error('المتصفح أو الجهاز لا يدعم بصمة الإصبع (WebAuthn)');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const userId = new Uint8Array(16);
  crypto.getRandomValues(userId);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'خزنتي — إدارة المحفظة والسيولة',
      },
      user: {
        id: userId,
        name: userLabel,
        displayName: userLabel,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('تم إلغاء تسجيل بصمة الإصبع');
  }

  return bufferToBase64(credential.rawId);
}

export async function verifyBiometricCredential(credentialIdBase64: string): Promise<boolean> {
  if (!window.PublicKeyCredential || !navigator.credentials?.get) {
    throw new Error('المتصفح لا يدعم التحقق بالبصمة');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const allowId = base64ToUint8Array(credentialIdBase64);

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        {
          id: allowId.buffer as ArrayBuffer,
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  });

  return Boolean(assertion);
}
