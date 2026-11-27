export type FormKind = 'contacto' | 'candidatura' | 'projeto' | 'parceria' | 'prozis' | 'encomenda';
export type SubmitResult = { ok: true } | { ok: false; message: string };

async function post(url: string, data: FormData): Promise<SubmitResult> {
  try {
    const res = await fetch(url, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
    const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; errors?: { message: string }[] } | null;
    // um alojamento sem API responde com uma página HTML: não conta como recebido
    if (res.ok && body) return { ok: true };
    return { ok: false, message: body?.error ?? body?.errors?.map((e) => e.message).join(', ') ?? 'Ocorreu um erro ao enviar. Tenta novamente.' };
  } catch {
    return { ok: false, message: 'Não foi possível enviar. Verifica a tua ligação à internet e tenta novamente.' };
  }
}

/**
 * Envia um formulário para dois sítios ao mesmo tempo: a caixa de mensagens do backoffice e o aviso por email (Formspree).
 * Basta um deles receber para a mensagem não se perder.
 */
export async function submitForm(endpoint: string, data: FormData, kind: FormKind): Promise<SubmitResult> {
  const copy = new FormData();
  data.forEach((v, k) => copy.append(k, v));
  copy.set('_kind', kind);
  const [inbox, email] = await Promise.all([post('/api/inbox', copy), endpoint ? post(endpoint, data) : null]);
  if (inbox.ok || email?.ok) return { ok: true };
  return email ?? inbox;
}
