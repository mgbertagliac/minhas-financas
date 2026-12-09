/* ============================================================
   BACKUP NO GOOGLE DRIVE
   - usa a pasta oculta do app no SEU Google Drive (appDataFolder):
     o app só enxerga os arquivos que ele mesmo criou
   - login pelo Google (Google Identity Services), sem servidor
   - opcional: criptografar o backup com uma frase só sua
   ============================================================ */
'use strict';
(() => {
const { ACOES, esc, aviso, abrirJanela, fecharJanela, botoesPadrao, cfg, setCfg, render, HOJE, rotData } = window.MF;
const ESCOPO = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3', UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const MANTER = 15;                  // quantos backups ficam no Drive
let TOKEN = null, TOKEN_ATE = 0, FRASE = null, ENVIANDO = false;

const lerDrive = () => { try { return Object.assign({ clientId: '', email: '', nome: '', ultimo: '', auto: true, cripto: false }, JSON.parse(cfg('drive', 'null')) || {}); } catch (e) { return { clientId: '', auto: true }; } };
const gravarDrive = async d => DB.transacao(() => setCfg('drive', JSON.stringify(d)));
const podeUsar = () => /^https:$/.test(location.protocol) || ['localhost', '127.0.0.1'].includes(location.hostname);
const quando = iso => { if (!iso) return 'nunca'; const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const diasDesde = iso => iso ? (Date.now() - new Date(iso).getTime()) / 86400000 : Infinity;

/* ---------- login Google ---------- */
let gisPronto = null;
function carregarGIS() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  if (gisPronto) return gisPronto;
  gisPronto = new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = () => { gisPronto = null; erro(new Error('Sem internet ou o Google bloqueou o carregamento.')); }; document.head.appendChild(s); });
  return gisPronto;
}
async function pegarToken(interativo = true) {
  if (TOKEN && Date.now() < TOKEN_ATE - 60000) return TOKEN;
  const d = lerDrive(); if (!d.clientId) throw new Error('Configure o Client ID do Google primeiro.');
  if (!podeUsar()) throw new Error('O login do Google só funciona no app aberto pelo endereço https (versão instalada).');
  await carregarGIS();
  return new Promise((ok, erro) => {
    const cli = google.accounts.oauth2.initTokenClient({ client_id: d.clientId, scope: ESCOPO, hint: d.email || undefined,
      callback: r => { if (r.error) return erro(new Error(r.error_description || r.error)); TOKEN = r.access_token; TOKEN_ATE = Date.now() + (Number(r.expires_in) || 3600) * 1000; ok(TOKEN); },
      error_callback: e => erro(new Error(e && e.type === 'popup_closed' ? 'Janela do Google fechada.' : (e && e.message) || 'Login cancelado.')) });
    cli.requestAccessToken({ prompt: interativo && !d.email ? 'consent' : '' });
  });
}
async function api(url, opt = {}) {
  const t = await pegarToken();
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + t, ...(opt.headers || {}) } });
  if (r.status === 401) { TOKEN = null; throw new Error('Sessão do Google expirou. Tente de novo.'); }
  if (!r.ok) { let m = r.statusText; try { m = (await r.json()).error.message; } catch (e) { /* sem corpo */ } throw new Error('Google Drive: ' + m); }
  return r;
}

/* ---------- criptografia opcional (AES-GCM + PBKDF2) ---------- */
const MARCA = new TextEncoder().encode('MFENC1');
async function chaveDe(frase, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(frase), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
async function cifrar(bytes, frase) { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)); const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chaveDe(frase, salt), bytes)); const o = new Uint8Array(6 + 16 + 12 + c.length); o.set(MARCA); o.set(salt, 6); o.set(iv, 22); o.set(c, 34); return o; }
const cifrado = b => b.length > 34 && MARCA.every((x, i) => b[i] === x);
async function decifrar(b, frase) { try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(22, 34) }, await chaveDe(frase, b.slice(6, 22)), b.slice(34))); } catch (e) { throw new Error('Frase incorreta para este backup.'); } }
function pedirFrase(titulo, confirmar) {
  return new Promise(ok => {
    abrirJanela(titulo, `<p class="mini">${confirmar ? 'Crie uma frase para proteger o backup. Sem ela <b>ninguém</b> abre o arquivo, nem você: anote em lugar seguro.' : 'Digite a frase usada para proteger este backup.'}</p>
      <div class="input-group mb-2"><span class="input-group-text"><i class="bi bi-key"></i></span><input type="password" class="form-control" name="f1" placeholder="Frase do backup" required></div>
      ${confirmar ? '<div class="input-group"><span class="input-group-text"><i class="bi bi-key"></i></span><input type="password" class="form-control" name="f2" placeholder="Repita a frase" required></div>' : ''}<div class="text-danger small mt-2" id="erro"></div>`,
      botoesPadrao('Confirmar'), f => { setTimeout(() => f.f1.focus(), 300); document.getElementById('janela').addEventListener('hidden.bs.modal', () => ok(null), { once: true }); },
      async f => { if (f.f1.value.length < 6) { document.getElementById('erro').textContent = 'Use pelo menos 6 caracteres.'; return false; } if (confirmar && f.f1.value !== f.f2.value) { document.getElementById('erro').textContent = 'As frases não conferem.'; return false; } const v = f.f1.value; setTimeout(() => ok(v), 0); });
  });
}

/* ---------- enviar, listar, restaurar ---------- */
async function enviarBackup({ silencioso = false } = {}) {
  if (ENVIANDO) return; ENVIANDO = true;
  try {
    const d = lerDrive();
    let bytes = DB.exportar();
    if (d.cripto) { if (!FRASE) { if (silencioso) return; FRASE = await pedirFrase('Frase do backup', !d.fraseCriada); if (!FRASE) return; if (!d.fraseCriada) { d.fraseCriada = true; await gravarDrive(d); } } bytes = await cifrar(bytes, FRASE); }
    const agora = new Date(), nome = `minhas-financas-${agora.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${d.cripto ? 'mfbak' : 'sqlite'}`;
    const meta = { name: nome, parents: ['appDataFolder'], mimeType: 'application/octet-stream' };
    const form = new FormData(); form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' })); form.append('file', new Blob([bytes], { type: 'application/octet-stream' }));
    await api(`${UPLOAD}/files?uploadType=multipart&fields=id`, { method: 'POST', body: form });
    // mantém só os mais recentes
    const lista = await listar(); for (const x of lista.slice(MANTER)) { try { await api(`${API}/files/${x.id}`, { method: 'DELETE' }); } catch (e) { /* segue */ } }
    const d2 = lerDrive(); d2.ultimo = agora.toISOString(); await gravarDrive(d2);
    await DB.transacao(() => setCfg('ultimo_backup', HOJE));
    aviso(`Backup enviado ao Google Drive${d.cripto ? ' (protegido)' : ''}.`);
    render();
  } finally { ENVIANDO = false; }
}
async function listar() { const r = await api(`${API}/files?spaces=appDataFolder&orderBy=createdTime desc&pageSize=100&fields=files(id,name,createdTime,size)`); return (await r.json()).files || []; }
async function restaurar(id, nome) {
  if (!confirm(`Restaurar "${nome}"? Os dados atuais deste aparelho serão substituídos (uma cópia local é guardada antes).`)) return;
  let b = new Uint8Array(await (await api(`${API}/files/${id}?alt=media`)).arrayBuffer());
  if (cifrado(b)) { const f = FRASE || await pedirFrase('Frase do backup', false); if (!f) return; b = await decifrar(b, f); FRASE = f; }
  await DB.backupCriar('antes de restaurar'); await DB.importar(b);
  window.MF.V.cartao = null; window.MF.V.fatura = null; fecharJanela(); aviso('Backup do Google Drive restaurado.'); render();
}
async function conectar() {
  const d = lerDrive(); await pegarToken(true);
  try { const u = (await (await api(`${API}/about?fields=user(emailAddress,displayName)`)).json()).user || {}; d.email = u.emailAddress || ''; d.nome = u.displayName || ''; } catch (e) { /* segue sem o e-mail */ }
  await gravarDrive(d); aviso('Google Drive conectado' + (d.email ? ': ' + d.email : '.')); render();
}

/* ---------- telas ---------- */
window.blocoDriveAjustes = function () {
  const d = lerDrive(), con = !!d.email || !!TOKEN, ok = podeUsar();
  return `<div class="col-12"><section class="painel drive-box"><div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
    <h2 class="mb-0"><i class="bi bi-google"></i>Backup no Google Drive</h2>
    ${con ? `<span class="status st-paga"><i class="bi bi-check-circle"></i> Conectado${d.email ? ' · ' + esc(d.email) : ''}</span>` : '<span class="status st-vazia">Não conectado</span>'}</div>
    ${!ok ? `<div class="vazio-bonito mb-3"><i class="bi bi-info-circle"></i><div>O Google só permite o login no app aberto pelo <b>endereço https</b> (versão instalada, ex.: GitHub Pages). Aberto direto do arquivo, use "Baixar backup".</div></div>` : ''}
    <div class="drive-status"><div><small>Último backup no Drive</small><b>${quando(d.ultimo)}</b></div><div><small>Guardados</small><b>até ${MANTER} cópias</b></div><div><small>Proteção</small><b>${d.cripto ? '<i class="bi bi-lock-fill text-success"></i> com frase' : 'sem frase'}</b></div></div>
    <div class="grade-escolha mt-3">
      ${d.clientId ? `${con ? `<button type="button" class="escolha" style="--ac:#1a73e8" data-acao="driveEnviar" ${ok ? '' : 'disabled'}><span class="ab-ic"><i class="bi bi-cloud-arrow-up"></i></span><b>Enviar backup agora</b><small class="mini">cópia de tudo para o Drive</small></button>
      <button type="button" class="escolha" style="--ac:#0ca678" data-acao="driveRestaurar" ${ok ? '' : 'disabled'}><span class="ab-ic"><i class="bi bi-cloud-arrow-down"></i></span><b>Restaurar do Drive</b><small class="mini">escolher uma cópia</small></button>` : `<button type="button" class="escolha" style="--ac:#1a73e8" data-acao="driveConectar" ${ok ? '' : 'disabled'}><span class="ab-ic"><i class="bi bi-google"></i></span><b>Conectar ao Google</b><small class="mini">entrar com sua conta</small></button>`}` : ''}
      <button type="button" class="escolha" style="--ac:#7048e8" data-acao="driveConfig"><span class="ab-ic"><i class="bi bi-gear"></i></span><b>${d.clientId ? 'Configuração' : 'Configurar (1ª vez)'}</b><small class="mini">Client ID do Google</small></button>
      ${con ? '<button type="button" class="escolha" style="--ac:#e03131" data-acao="driveDesconectar"><span class="ab-ic"><i class="bi bi-box-arrow-right"></i></span><b>Desconectar</b><small class="mini">o backup no Drive continua lá</small></button>' : ''}
    </div>
    <div class="d-flex flex-wrap gap-3 mt-3">
      <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="driveAuto" ${d.auto ? 'checked' : ''}><label class="form-check-label" for="driveAuto">Lembrar e enviar todo dia</label></div>
      <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="driveCripto" ${d.cripto ? 'checked' : ''}><label class="form-check-label" for="driveCripto">Proteger com uma frase (criptografado)</label></div></div>
    <p class="mini mt-2 mb-0"><i class="bi bi-shield-lock me-1"></i>Os backups vão para a área oculta do app no <b>seu</b> Google Drive: só este app acessa, e eles não aparecem misturados com seus arquivos.</p>
  </section></div>`;
};
/* lembrete no Painel: 1 toque para enviar o backup do dia */
window.lembreteDrive = function () {
  const d = lerDrive(); if (!d.clientId || !d.auto || !podeUsar() || diasDesde(d.ultimo) < 1) return '';
  if (TOKEN && Date.now() < TOKEN_ATE - 60000 && !d.cripto) { setTimeout(() => enviarBackup({ silencioso: true }).catch(() => {}), 800); return ''; } // sessão ativa: envia sozinho
  return `<div class="lembrete-drive mb-3"><span class="ld-ic"><i class="bi bi-google"></i></span><div class="flex-grow-1 min-w-0"><b>Backup do dia no Google Drive</b><div class="mini">Último: ${quando(d.ultimo)}</div></div>
    <button class="btn btn-sm btn-dark" data-acao="driveEnviar"><i class="bi bi-cloud-arrow-up"></i> Enviar</button></div>`;
};

Object.assign(ACOES, {
  driveConfig: () => {
    const d = lerDrive(), origem = podeUsar() ? location.origin : 'https://SEU-USUARIO.github.io';
    abrirJanela('Google Drive – configuração', `<ol class="passos-drive">
      <li>Abra <b>console.cloud.google.com</b> com a sua conta Google e crie um projeto (ex.: "Minhas Finanças").</li>
      <li>Em <b>APIs e serviços › Biblioteca</b>, ative a <b>Google Drive API</b>.</li>
      <li>Em <b>Tela de consentimento OAuth</b> (Google Auth Platform), escolha <b>Externo</b>, preencha nome e e-mail e adicione o <b>seu e-mail como usuário de teste</b>.</li>
      <li>Em <b>Credenciais › Criar credenciais › ID do cliente OAuth</b>, tipo <b>Aplicativo da Web</b>.</li>
      <li>Em <b>Origens JavaScript autorizadas</b>, coloque exatamente:<div class="ac-codigo claro my-2" style="font-size:.95rem">${esc(origem)}</div></li>
      <li>Copie o <b>ID do cliente</b> (termina em <code>.apps.googleusercontent.com</code>) e cole abaixo.</li></ol>
      <label class="form-label">ID do cliente (Client ID)</label><input class="form-control" name="cid" value="${esc(d.clientId)}" placeholder="123456-abc.apps.googleusercontent.com" autocomplete="off">
      <div class="text-danger small mt-2" id="erro"></div>`,
      botoesPadrao('Salvar'), null, async f => {
        const v = f.cid.value.trim(); if (v && !/\.apps\.googleusercontent\.com$/.test(v)) { document.getElementById('erro').textContent = 'O ID precisa terminar em .apps.googleusercontent.com'; return false; }
        const x = lerDrive(); if (x.clientId !== v) { x.email = ''; TOKEN = null; } x.clientId = v; await gravarDrive(x); aviso(v ? 'Configuração salva. Agora toque em "Conectar ao Google".' : 'Configuração removida.');
      }, true);
  },
  driveConectar: () => conectar().catch(e => aviso('Não conectou: ' + e.message)),
  driveEnviar: () => enviarBackup().catch(e => aviso('Backup não enviado: ' + e.message)),
  driveDesconectar: async () => {
    if (!confirm('Desconectar do Google Drive? Os backups que já estão lá continuam guardados.')) return;
    try { if (TOKEN && window.google) google.accounts.oauth2.revoke(TOKEN, () => {}); } catch (e) { /* segue */ }
    TOKEN = null; const d = lerDrive(); d.email = ''; d.nome = ''; await gravarDrive(d); aviso('Google Drive desconectado.'); render();
  },
  driveRestaurar: async () => {
    let lista; try { lista = await listar(); } catch (e) { return aviso('Não foi possível listar: ' + e.message); }
    abrirJanela('Restaurar do Google Drive', lista.length ? `<p class="mini">Escolha a cópia. Os dados atuais deste aparelho serão substituídos (fica uma cópia local antes).</p>
      ${lista.map(x => `<button type="button" class="linha w-100 border-0 bg-transparent text-start clicavel drive-item" data-id="${x.id}" data-nome="${esc(x.name)}">
        <div class="ic"><i class="bi ${/\.mfbak$/.test(x.name) ? 'bi-file-earmark-lock' : 'bi-database'}"></i></div><div class="meio"><div class="t">${quando(x.createdTime)}</div><div class="mini">${esc(x.name)} · ${Math.max(1, Math.round((x.size || 0) / 1024))} KB${/\.mfbak$/.test(x.name) ? ' · protegido' : ''}</div></div><i class="bi bi-chevron-right opacity-50"></i></button>`).join('')}`
      : '<div class="vazio-bonito"><i class="bi bi-cloud"></i><div>Nenhum backup no Drive ainda. Use "Enviar backup agora".</div></div>',
      '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Fechar</button>', () => {
        document.querySelectorAll('#janela .drive-item').forEach(b => b.onclick = () => restaurar(b.dataset.id, b.dataset.nome).catch(e => aviso('Não restaurou: ' + e.message)));
      });
  }
});
document.addEventListener('change', async e => {
  if (e.target.id === 'driveAuto' || e.target.id === 'driveCripto') {
    const d = lerDrive(); if (e.target.id === 'driveAuto') d.auto = e.target.checked; else { d.cripto = e.target.checked; FRASE = null; if (!d.cripto) d.fraseCriada = false; }
    await gravarDrive(d); aviso(e.target.id === 'driveAuto' ? (d.auto ? 'Lembrete diário de backup ligado.' : 'Lembrete diário desligado.') : (d.cripto ? 'Próximos backups serão protegidos por frase.' : 'Backups sem frase.')); render();
  }
});
window.MF_DRIVE = { cifrar, decifrar, cifrado, lerDrive };   // usado nos testes
})();
