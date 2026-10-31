// Life OS Mobile — Vitest Test Mock for expo-local-authentication

export enum AuthenticationType {
  FINGERPRINT = 1,
  FACIAL_RECOGNITION = 2,
  IRIS = 3,
}

export const mockLocalAuth = {
  hasHardware: true,
  isEnrolled: true,
  supportedTypes: [AuthenticationType.FINGERPRINT],
  authResult: { success: true } as { success: boolean; error?: string },
  reset() {
    this.hasHardware = true;
    this.isEnrolled = true;
    this.supportedTypes = [AuthenticationType.FINGERPRINT];
    this.authResult = { success: true };
  },
};

export async function hasHardwareAsync(): Promise<boolean> {
  return mockLocalAuth.hasHardware;
}

export async function isEnrolledAsync(): Promise<boolean> {
  return mockLocalAuth.isEnrolled;
}

export async function supportedAuthenticationTypesAsync(): Promise<AuthenticationType[]> {
  return mockLocalAuth.supportedTypes;
}

export async function authenticateAsync(_options?: any): Promise<{ success: boolean; error?: string }> {
  return mockLocalAuth.authResult;
}
