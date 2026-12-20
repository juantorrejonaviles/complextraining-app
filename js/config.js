/*
 * CONEXIÓN CON LA NUBE (Supabase)
 * Rellena estos dos datos con los de tu proyecto de Supabase:
 *   Supabase → Project Settings → API Keys  (o el botón "Connect" de arriba).
 * La "publishable key" (empieza por sb_publishable_) se puede poner aquí sin
 * problema: solo deja hacer lo que permiten las reglas de seguridad, y esas
 * reglas hacen que cada persona vea únicamente sus propios datos.
 * NUNCA pongas aquí la "secret key" (sb_secret_...) ni la "service_role".
 * Si se dejan vacíos, la app funciona igual que siempre, solo en este dispositivo.
 */
const NUBE_CONFIG = {
  url: 'https://nlrlcdljeosfkvuigcbq.supabase.co',
  clave: 'sb_publishable_6GO-VvWbpV5SoLxdZIF9IA_VAb0UXuZ',
  // true: la portada deja crear cuentas nuevas (hay que activarlo también en Supabase)
  registroAbierto: true,
  // Comprobación antirrobots (Cloudflare Turnstile). Solo la clave PÚBLICA (sitekey); la secreta va en Supabase.
  captcha: { siteKey: '0x4AAAAAAG46H0QptepTJRNz' },
  // datos que se muestran en la política de privacidad
  contacto: 'complextraining.app@gmail.com',
  region: 'servidores en la Unión Europea, Irlanda'
};
