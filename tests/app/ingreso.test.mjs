// Ingreso con Google vía Diwilo (src/api/ingreso-externo.js): pase de un solo uso, por correo verificado o por cuenta asociada.
export default async function ({ check, diwilo, client, newBusiness }) {
  const K = await newBusiness('Negocio Ingreso', { login: true });
  const sub = `g-${Date.now()}`;
  const cfg = (await K.app('/api/config')).data;
  check('Ingreso: la pantalla de ingreso trae el enlace «Continuar con Google» de Diwilo', /\/ingreso\/google\?app=academia$/.test(cfg.google || ''), cfg.google);

  // Por correo verificado
  const p1 = await diwilo('POST', '/ingreso-externo', { proveedor: 'google', sub, email: K.mail, email_verificado: true });
  const nav = client();
  const e1 = await nav(`/api/auth/externo?t=${p1.data.token}`);
  const me = await nav('/api/auth/me');
  const otra = await client()(`/api/auth/externo?t=${p1.data.token}`);
  check('Ingreso: Diwilo pide el pase y la persona entra con su correo de Google (una sola vez)', p1.status === 200 && e1.status === 302 && me.status === 200 && me.data.user.email === K.mail
    && otra.status === 302 && (otra.headers.get('location') || '').includes('#ingreso=vencido'), JSON.stringify([p1, e1.status, me.status]));
  const sinVerificar = await diwilo('POST', '/ingreso-externo', { proveedor: 'google', sub: `${sub}-x`, email: K.mail, email_verificado: false });
  const nadie = await diwilo('POST', '/ingreso-externo', { proveedor: 'google', sub: `${sub}-y`, email: `nadie${Date.now()}@ejemplo.com`, email_verificado: true });
  check('Ingreso: correo sin verificar o sin cuenta en la app no entra (404)', sinVerificar.status === 404 && nadie.status === 404);
  check('Ingreso: la ruta de Diwilo no se puede llamar desde internet', (await nav('/api/platform/ingreso-externo', { method: 'POST', body: { proveedor: 'google', sub, email: K.mail, email_verificado: true } })).status !== 200);

  // Asociar otra cuenta de Google (otro correo)
  const as = await K.app('/api/auth/externo/asociar', { method: 'POST', body: { proveedor: 'google' } });
  const pase = new URL(as.data.url).searchParams.get('asociar');
  const subOtro = `${sub}-otro`;
  const p2 = await diwilo('POST', '/ingreso-externo', { proveedor: 'google', sub: subOtro, email: 'personal@gmail.com', email_verificado: true, asociar: pase });
  const repetido = await diwilo('POST', '/ingreso-externo', { proveedor: 'google', sub: subOtro, email: 'personal@gmail.com', email_verificado: true, asociar: pase });
  const p3 = await diwilo('POST', '/ingreso-externo', { proveedor: 'google', sub: subOtro, email: 'personal@gmail.com', email_verificado: true });
  const nav2 = client(); await nav2(`/api/auth/externo?t=${p3.data.token}`);
  const cuentas = (await K.app('/api/auth/externo/cuentas')).data.rows;
  check('Ingreso: asociar un Google con otro correo y luego entrar con él; el pase de asociar sirve una vez', as.status === 200 && /\/ingreso\/google\?app=academia&asociar=[a-f0-9]+$/.test(as.data.url) && p2.status === 200 && repetido.status === 400
    && (await nav2('/api/auth/me')).data.user?.email === K.mail && cuentas.some((c) => c.email === 'personal@gmail.com'), JSON.stringify([p2.status, repetido.status, cuentas]));
  await K.app('/api/auth/externo/cuentas/google', { method: 'DELETE' });
  check('Ingreso: al quitar Google, esa cuenta ya no entra', (await diwilo('POST', '/ingreso-externo', { proveedor: 'google', sub: subOtro, email: 'personal@gmail.com', email_verificado: true })).status === 404);
}
