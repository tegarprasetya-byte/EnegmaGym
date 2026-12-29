/**
 * Adapter integrasi notifikasi masa depan:
 * - WhatsApp Business API / gateway eksternal (Fontte / Meta Cloud API)
 * - Web Push Notification (VAPID Service Worker)
 */
export interface NotificationDispatchPayload {
  recipientPhone?: string;
  title: string;
  message: string;
}

export interface NotificationProviderAdapter {
  readonly channel: 'whatsapp_api' | 'web_push';
  isConfigured(): boolean;
  send(payload: NotificationDispatchPayload): Promise<{ ok: boolean; error?: string }>;
}

export class WhatsAppApiAdapter implements NotificationProviderAdapter {
  readonly channel = 'whatsapp_api' as const;
  isConfigured(): boolean {
    return false; // Aktifkan setelah API key dikonfigurasi pada backend Edge Function
  }
  async send(_payload: NotificationDispatchPayload) {
    return {
      ok: false,
      error: 'Integrasi WhatsApp API otomatis belum diaktifkan. Gunakan tombol kirim via wa.me.',
    };
  }
}

export class WebPushAdapter implements NotificationProviderAdapter {
  readonly channel = 'web_push' as const;
  isConfigured(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
  }
  async requestPermission(): Promise<NotificationPermission> {
    if (!this.isConfigured()) return 'denied';
    return Notification.requestPermission();
  }
  async send(payload: NotificationDispatchPayload) {
    if (!this.isConfigured() || Notification.permission !== 'granted') {
      return { ok: false, error: 'Izin notifikasi browser belum diberikan.' };
    }
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(payload.title, {
      body: payload.message,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
    });
    return { ok: true };
  }
}
