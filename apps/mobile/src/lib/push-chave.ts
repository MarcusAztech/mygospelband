/** Chave VAPID em base64url para os bytes que o pushManager.subscribe pede. */
export function chaveParaBytes(base64url: string): Uint8Array {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const bruto = atob(base64);
  const bytes = new Uint8Array(bruto.length);
  for (let i = 0; i < bruto.length; i++) bytes[i] = bruto.charCodeAt(i);
  return bytes;
}

/** iPhone e iPad só aceitam notificação quando o app foi posto na tela de início. */
export function precisaTelaDeInicio(userAgent: string, instalado: boolean): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) && !instalado;
}
