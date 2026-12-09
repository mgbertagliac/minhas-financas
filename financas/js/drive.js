/* ============================================================
   BACKUP NO GOOGLE DRIVE
   - usa a pasta oculta do aplicativo no SEU Google Drive (appDataFolder):
     o aplicativo só enxerga os arquivos que ele mesmo criou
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

const lerDrive = () => { try { return Object.assign({ clientId: '', email: '', nome: '', ultimo: '', auto: true, cripto: false, sync: false }, JSON.parse(cfg('drive', 'null')) || {}); } catch (e) { return { clientId: '', auto: true }; } };
const gravarDrive = async d => { INTERNO = true; try { await DB.transacao(() => setCfg('drive', JSON.stringify(d))); } finally { INTERNO = false; } };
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
  const d = lerDrive(); if (!d.clientId) throw new Error('Configure o ID do cliente do Google primeiro.');
  if (!podeUsar()) throw new Error('A entrada pelo Google só funciona no aplicativo aberto pelo endereço https (versão instalada).');
  if (!(window.google && google.accounts && google.accounts.oauth2)) await carregarGIS();
  return new Promise((ok, erro) => {
    const cli = google.accounts.oauth2.initTokenClient({ client_id: d.clientId, scope: ESCOPO, hint: d.email || undefined,
      callback: r => { if (r.error) return erro(new Error(r.error_description || r.error)); TOKEN = r.access_token; TOKEN_ATE = Date.now() + (Number(r.expires_in) || 3600) * 1000; ok(TOKEN); },
      error_callback: e => erro(new Error(e && e.type === 'popup_closed' ? 'Janela do Google fechada.' : (e && e.message) || 'Entrada cancelada.')) });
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
async function decifrar(b, frase) { try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(22, 34) }, await chaveDe(frase, b.slice(6, 22)), b.slice(34))); } catch (e) { throw new Error('Frase incorreta para esta cópia.'); } }
function pedirFrase(titulo, confirmar) {
  return new Promise(ok => {
    abrirJanela(titulo, `<p class="mini">${confirmar ? 'Crie uma frase para proteger a cópia. Sem ela <b>ninguém</b> abre o arquivo, nem você: anote em lugar seguro.' : 'Digite a frase usada para proteger esta cópia.'}</p>
      <div class="input-group mb-2"><span class="input-group-text"><i class="bi bi-key"></i></span><input type="password" class="form-control" name="f1" placeholder="Frase da cópia" required></div>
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
    if (d.cripto) { if (!FRASE) { if (silencioso) return; FRASE = await pedirFrase('Frase da cópia', !d.fraseCriada); if (!FRASE) return; if (!d.fraseCriada) { d.fraseCriada = true; await gravarDrive(d); } } bytes = await cifrar(bytes, FRASE); }
    const agora = new Date(), nome = `minhas-financas-${agora.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${d.cripto ? 'mfbak' : 'sqlite'}`;
    const meta = { name: nome, parents: ['appDataFolder'], mimeType: 'application/octet-stream' };
    const form = new FormData(); form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' })); form.append('file', new Blob([bytes], { type: 'application/octet-stream' }));
    await api(`${UPLOAD}/files?uploadType=multipart&fields=id`, { method: 'POST', body: form });
    // mantém só os mais recentes
    const lista = (await listar()).filter(x => !ehSync(x.name)); for (const x of lista.slice(MANTER)) { try { await api(`${API}/files/${x.id}`, { method: 'DELETE' }); } catch (e) { /* segue */ } }
    const d2 = lerDrive(); d2.ultimo = agora.toISOString(); await gravarDrive(d2);
    await DB.transacao(() => setCfg('ultimo_backup', HOJE));
    aviso(`Cópia enviada ao Google Drive${d.cripto ? ' (protegido)' : ''}.`);
    render();
  } finally { ENVIANDO = false; }
}
async function listar() { const r = await api(`${API}/files?spaces=appDataFolder&orderBy=createdTime desc&pageSize=100&fields=files(id,name,createdTime,size)`); return (await r.json()).files || []; }
async function restaurar(id, nome) {
  if (!confirm(`Restaurar "${nome}"? Os dados atuais deste aparelho serão substituídos (uma cópia local é guardada antes).`)) return;
  let b = new Uint8Array(await (await api(`${API}/files/${id}?alt=media`)).arrayBuffer());
  if (cifrado(b)) { const f = FRASE || await pedirFrase('Frase da cópia', false); if (!f) return; b = await decifrar(b, f); FRASE = f; }
  await DB.backupCriar('antes de restaurar'); await DB.importar(b);
  window.MF.V.cartao = null; window.MF.V.fatura = null; fecharJanela(); aviso('Cópia do Google Drive restaurada.'); render();
}
async function conectar() {
  const d = lerDrive(); await pegarToken(true);
  try { const u = (await (await api(`${API}/about?fields=user(emailAddress,displayName)`)).json()).user || {}; d.email = u.emailAddress || ''; d.nome = u.displayName || ''; } catch (e) { /* segue sem o e-mail */ }
  await gravarDrive(d); aviso('Google Drive conectado' + (d.email ? ': ' + d.email : '.')); render();
}


/* ---------- sincronização entre aparelhos ----------
   Um arquivo único na área oculta do aplicativo no Drive guarda sempre a versão mais nova.
   Cada aparelho envia o que mudou alguns segundos depois e, ao abrir/voltar ao aplicativo,
   baixa o que outro aparelho mudou. Se os dois mudaram, a pessoa escolhe qual fica. */
const NOME_SYNC = 'minhas-financas-sincronizado.dat';
const ehSync = n => n === NOME_SYNC;
const lerSync = () => { try { return Object.assign({ id: '', base: '', sujo: false, quando: '', de: '' }, JSON.parse(localStorage.getItem('mf.sync') || 'null') || {}); } catch (e) { return { id: '', base: '', sujo: false }; } };
const gravarSync = x => { try { localStorage.setItem('mf.sync', JSON.stringify(x)); } catch (e) { /* sem armazenamento */ } };
const NOME_APARELHO = (() => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? (/Mobile/.test(u) ? 'Celular Android' : 'Tablet Android') : /Windows/.test(u) ? 'Computador Windows' : /Mac/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Computador Linux' : 'Outro aparelho'; })();
const ID_APARELHO = (() => { try { let i = localStorage.getItem('mf.aparelho'); if (!i) { i = Math.random().toString(36).slice(2, 10); localStorage.setItem('mf.aparelho', i); } return i; } catch (e) { return 'x'; } })();
const syncLigado = () => { const d = lerDrive(); return !!(d.sync && d.clientId && d.email && podeUsar()); };
const tokenValido = () => !!TOKEN && Date.now() < TOKEN_ATE - 60000;
let INTERNO = false, ARMADO = false, TIMER_ENVIO = null, SINCRONIZANDO = false;

// toda gravação feita pela pessoa marca "há mudança para enviar"
const transacaoOriginal = DB.transacao;
DB.transacao = async fn => { const r = await transacaoOriginal(fn); if (!INTERNO && ARMADO && syncLigado()) { const x = lerSync(); x.sujo = true; gravarSync(x); agendarEnvio(); } return r; };
// mudanças automáticas da abertura (recorrências etc.) não contam: só depois do primeiro toque
setTimeout(() => ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { ARMADO = true; }, { once: true, capture: true })), 1200);
function agendarEnvio() { clearTimeout(TIMER_ENVIO); if (tokenValido()) TIMER_ENVIO = setTimeout(() => sincronizar().catch(() => {}), 4000); }

async function infoRemota(x) {
  if (x.id) { try { return await (await api(`${API}/files/${x.id}?fields=id,version,modifiedTime,appProperties`)).json(); } catch (e) { /* apagado: procura de novo */ } }
  const r = await (await api(`${API}/files?spaces=appDataFolder&q=${encodeURIComponent(`name='${NOME_SYNC}'`)}&fields=files(id,version,modifiedTime,appProperties)`)).json();
  return (r.files || [])[0] || null;
}
async function enviarSync(x, rem) {
  const d = lerDrive(); let bytes = DB.exportar();
  if (d.cripto) { if (!FRASE) FRASE = await pedirFrase('Frase da cópia', !d.fraseCriada); if (!FRASE) throw new Error('Sem a frase a sincronização fica parada.'); bytes = await cifrar(bytes, FRASE); }
  const meta = { appProperties: { aparelho: ID_APARELHO, nomeAparelho: NOME_APARELHO } };
  if (!rem) Object.assign(meta, { name: NOME_SYNC, parents: ['appDataFolder'], mimeType: 'application/octet-stream' });
  const form = new FormData(); form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' })); form.append('file', new Blob([bytes], { type: 'application/octet-stream' }));
  const r = await (await api(`${UPLOAD}/files${rem ? '/' + rem.id : ''}?uploadType=multipart&fields=id,version,modifiedTime`, { method: rem ? 'PATCH' : 'POST', body: form })).json();
  Object.assign(x, { id: r.id, base: String(r.version || ''), sujo: false, quando: new Date().toISOString(), de: NOME_APARELHO }); gravarSync(x);
}
async function baixarSync(x, rem) {
  let b = new Uint8Array(await (await api(`${API}/files/${rem.id}?alt=media`)).arrayBuffer());
  if (cifrado(b)) { const f = FRASE || await pedirFrase('Frase da cópia', false); if (!f) throw new Error('Sem a frase não dá para abrir os dados do outro aparelho.'); b = await decifrar(b, f); FRASE = f; }
  // o que é só deste aparelho continua: conexão com o Google e biometria/bloqueio
  const driveLocal = cfg('drive', null); let acLocal = null; try { acLocal = JSON.parse(cfg('acesso', 'null')); } catch (e) { /* sem acesso */ }
  INTERNO = true;
  try {
    await DB.importar(b);
    await DB.transacao(() => {
      if (driveLocal) setCfg('drive', driveLocal);
      if (acLocal) { let ac = {}; try { ac = JSON.parse(cfg('acesso', 'null')) || {}; } catch (e) { /* vazio */ } ac.bio = acLocal.bio || null; if (acLocal.bloqueio != null) ac.bloqueio = acLocal.bloqueio; setCfg('acesso', JSON.stringify(ac)); }
    });
  } finally { INTERNO = false; }
  Object.assign(x, { id: rem.id, base: String(rem.version || ''), sujo: false, quando: new Date().toISOString(), de: (rem.appProperties || {}).nomeAparelho || 'outro aparelho' }); gravarSync(x);
  window.MF.V.cartao = null; window.MF.V.fatura = null; render();
}
function escolherConflito(rem) {
  const outro = esc((rem.appProperties || {}).nomeAparelho || 'outro aparelho'), q = quando(rem.modifiedTime);
  return new Promise(ok => {
    let resp = null;
    abrirJanela('Dados diferentes nos aparelhos', `<p class="mini">Este aparelho e o <b>${outro}</b> (${q}) foram alterados. Escolha qual versão vale; a outra fica guardada nas cópias locais deste aparelho.</p>
      <div class="grade-escolha">
        <button type="button" class="escolha" style="--ac:#0ca678" data-r="drive"><span class="ab-ic"><i class="bi bi-cloud-arrow-down"></i></span><b>Usar a do ${outro}</b><small class="mini">baixar do Google Drive</small></button>
        <button type="button" class="escolha" style="--ac:#1a73e8" data-r="local"><span class="ab-ic"><i class="bi bi-phone"></i></span><b>Manter a deste aparelho</b><small class="mini">e enviar para os outros</small></button></div>`,
      '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Decidir depois</button>', () => {
        document.querySelectorAll('#janela [data-r]').forEach(b => b.onclick = () => { resp = b.dataset.r; fecharJanela(); });
        document.getElementById('janela').addEventListener('hidden.bs.modal', () => ok(resp), { once: true });
      });
  });
}
async function sincronizar({ manual = false } = {}) {
  if (!syncLigado() || SINCRONIZANDO) return;
  if (!manual && !tokenValido()) return;
  SINCRONIZANDO = true; marcarStatus('girando');
  try {
    const x = lerSync(), rem = await infoRemota(x);
    const remotoNovo = rem && String(rem.version || '') !== x.base && (rem.appProperties || {}).aparelho !== ID_APARELHO || (rem && !x.base);
    const temDados = Number(DB.valor('SELECT COUNT(*) FROM lancamentos')) > 0;
    if (!rem) { await enviarSync(x, null); if (manual) aviso('Sincronizado: este aparelho enviou os dados.'); }
    else if (remotoNovo && !(x.sujo || (!x.base && temDados))) { await baixarSync(x, rem); aviso(`Atualizado com as mudanças do ${x.de}.`); }
    else if (remotoNovo) {
      const r = await escolherConflito(rem);
      if (r === 'drive') { await DB.backupCriar('antes de sincronizar'); await baixarSync(x, rem); aviso(`Agora com os dados do ${x.de}. A versão anterior ficou nas cópias locais.`); }
      else if (r === 'local') { await enviarSync(x, rem); aviso('Dados deste aparelho enviados para os outros.'); }
    }
    else if (x.sujo || manual) { await enviarSync(x, rem); if (manual) aviso('Tudo sincronizado.'); }
  } catch (e) { if (manual) aviso('Não sincronizou: ' + e.message); }
  finally { SINCRONIZANDO = false; marcarStatus(); }
}
function marcarStatus(estado) {
  const el = document.getElementById('syncStatus'); if (!el) return;
  const x = lerSync();
  el.innerHTML = estado === 'girando' ? '<i class="bi bi-arrow-repeat sync-gira"></i> Sincronizando…'
    : x.sujo ? '<i class="bi bi-cloud-upload text-warning"></i> Mudanças a enviar' + (tokenValido() ? '' : ' (toque na tela para entrar no Google)')
    : x.quando ? `<i class="bi bi-cloud-check text-success"></i> Sincronizado ${quando(x.quando)}` : '<i class="bi bi-cloud"></i> Ainda não sincronizado';
}
// entrar no Google precisa de um toque: o primeiro toque após abrir o aplicativo renova a sessão
document.addEventListener('pointerdown', () => {
  if (!syncLigado() || tokenValido() || document.getElementById('telaAcesso')?.offsetParent) return;
  if (!(window.google && google.accounts && google.accounts.oauth2)) { carregarGIS().catch(() => {}); return; }
  pegarToken(false).then(() => sincronizar()).catch(() => {});
}, true);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizar().catch(() => {}); });
setInterval(() => { if (document.visibilityState === 'visible') sincronizar().catch(() => {}); }, 120000);
setTimeout(() => { if (syncLigado()) carregarGIS().catch(() => {}); }, 1500);

/* ---------- telas ---------- */
window.blocoDriveAjustes = function () {
  const d = lerDrive(), con = !!d.email || !!TOKEN, ok = podeUsar();
  return `<div class="col-12"><section class="painel drive-box"><div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
    <h2 class="mb-0"><i class="bi bi-google"></i>Cópia de segurança no Google Drive</h2>
    ${con ? `<span class="status st-paga"><i class="bi bi-check-circle"></i> Conectado${d.email ? ' · ' + esc(d.email) : ''}</span>` : '<span class="status st-vazia">Não conectado</span>'}</div>
    ${!ok ? `<div class="vazio-bonito mb-3"><i class="bi bi-info-circle"></i><div>O Google só permite entrar no aplicativo aberto pelo <b>endereço https</b> (versão instalada, ex.: GitHub Pages). Aberto direto do arquivo, use "Baixar cópia".</div></div>` : ''}
    <div class="drive-status"><div><small>Última cópia no Drive</small><b>${quando(d.ultimo)}</b></div><div><small>Guardados</small><b>até ${MANTER} cópias</b></div><div><small>Proteção</small><b>${d.cripto ? '<i class="bi bi-lock-fill text-success"></i> com frase' : 'sem frase'}</b></div></div>
    <div class="grade-escolha mt-3">
      ${d.clientId ? `${con ? `<button type="button" class="escolha" style="--ac:#1a73e8" data-acao="driveEnviar" ${ok ? '' : 'disabled'}><span class="ab-ic"><i class="bi bi-cloud-arrow-up"></i></span><b>Enviar cópia agora</b><small class="mini">cópia de tudo para o Drive</small></button>
      <button type="button" class="escolha" style="--ac:#0ca678" data-acao="driveRestaurar" ${ok ? '' : 'disabled'}><span class="ab-ic"><i class="bi bi-cloud-arrow-down"></i></span><b>Restaurar do Drive</b><small class="mini">escolher uma cópia</small></button>` : `<button type="button" class="escolha" style="--ac:#1a73e8" data-acao="driveConectar" ${ok ? '' : 'disabled'}><span class="ab-ic"><i class="bi bi-google"></i></span><b>Conectar ao Google</b><small class="mini">entrar com sua conta</small></button>`}` : ''}
      <button type="button" class="escolha" style="--ac:#7048e8" data-acao="driveConfig"><span class="ab-ic"><i class="bi bi-gear"></i></span><b>${d.clientId ? 'Configuração' : 'Configurar (1ª vez)'}</b><small class="mini">ID do cliente do Google</small></button>
      ${con ? '<button type="button" class="escolha" style="--ac:#e03131" data-acao="driveDesconectar"><span class="ab-ic"><i class="bi bi-box-arrow-right"></i></span><b>Desconectar</b><small class="mini">as cópias no Drive continuam lá</small></button>' : ''}
    </div>
    ${con && d.sync ? `<div class="sync-linha mt-3"><span id="syncStatus" class="mini"></span><span class="mini text-body-secondary">· ${esc(NOME_APARELHO)}</span><button type="button" class="btn btn-sm btn-dark ms-auto" data-acao="driveSincronizar"><i class="bi bi-arrow-repeat"></i> Sincronizar agora</button></div>` : ''}
    <div class="d-flex flex-wrap gap-3 mt-3">
      ${con ? `<div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="driveSync" ${d.sync ? 'checked' : ''}><label class="form-check-label" for="driveSync"><b>Sincronizar entre meus aparelhos</b></label></div>` : ''}
      <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="driveAuto" ${d.auto ? 'checked' : ''}><label class="form-check-label" for="driveAuto">Lembrar e enviar todo dia</label></div>
      <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="driveCripto" ${d.cripto ? 'checked' : ''}><label class="form-check-label" for="driveCripto">Proteger com uma frase (criptografado)</label></div></div>
    <p class="mini mt-2 mb-0"><i class="bi bi-shield-lock me-1"></i>As cópias vão para a área oculta do aplicativo no <b>seu</b> Google Drive: só este aplicativo acessa, e eles não aparecem misturados com seus arquivos.</p>
  </section></div>`;
};
/* lembrete no Painel: 1 toque para enviar o backup do dia */
window.lembreteDrive = function () {
  const d = lerDrive(); if (!d.clientId || !d.auto || !podeUsar() || diasDesde(d.ultimo) < 1) return '';
  if (TOKEN && Date.now() < TOKEN_ATE - 60000 && !d.cripto) { setTimeout(() => enviarBackup({ silencioso: true }).catch(() => {}), 800); return ''; } // sessão ativa: envia sozinho
  return `<div class="lembrete-drive mb-3"><span class="ld-ic"><i class="bi bi-google"></i></span><div class="flex-grow-1 min-w-0"><b>Cópia do dia no Google Drive</b><div class="mini">Último: ${quando(d.ultimo)}</div></div>
    <button class="btn btn-sm btn-dark" data-acao="driveEnviar"><i class="bi bi-cloud-arrow-up"></i> Enviar</button></div>`;
};

Object.assign(ACOES, {
  driveConfig: () => {
    const d = lerDrive(), origem = podeUsar() ? location.origin : 'https://SEU-USUARIO.github.io', CON = 'https://console.cloud.google.com/';
    const PASSOS = [
      ['bi-folder-plus', '#4c8bf5', 'Criar o projeto', 'Entre com sua conta Google e crie um projeto, ex.: <b>Minhas Finanças</b>.', CON + 'projectcreate'],
      ['bi-hdd-network', '#0ca678', 'Ativar a Google Drive API', 'Na página que abrir, toque em <b>Ativar</b>.', CON + 'apis/library/drive.googleapis.com'],
      ['bi-person-badge', '#f08c00', 'Tela de consentimento', 'Escolha <b>Externo</b>, preencha nome e e-mail. Em <b>Público-alvo</b>, adicione <b>seu e-mail como usuário de teste</b>.', CON + 'auth/overview'],
      ['bi-key', '#7048e8', 'Criar o ID do cliente', 'Tipo <b>Aplicativo da Web</b>. Em <b>Origens JavaScript autorizadas</b>, cole o endereço abaixo:', CON + 'auth/clients/create', true],
      ['bi-clipboard-check', '#e64980', 'Colar o ID aqui', 'Copie o <b>ID do cliente</b> (termina em <code>.apps.googleusercontent.com</code>) e cole no campo abaixo.']];
    const feito = !!d.clientId;
    abrirJanela('Google Drive – configuração', `
      ${feito ? `<div class="gd-ok"><i class="bi bi-check-circle-fill"></i><div><b>Já configurado</b><small>${d.email ? 'Conectado como ' + esc(d.email) : 'Falta só conectar com sua conta Google'}</small></div></div>` : `<div class="gd-intro"><i class="bi bi-info-circle"></i><div>Configuração feita <b>uma vez só</b>, em uns 5 minutos. É gratuito e os dados ficam na <b>sua</b> conta Google.</div></div>`}
      <details class="gd-passos" ${feito ? '' : 'open'}><summary><i class="bi bi-list-ol"></i> Passo a passo no Google Cloud <i class="bi bi-chevron-down ms-auto"></i></summary>
      <ol class="gd-lista">${PASSOS.map(([ic, cor, t, txt, link, origemAqui], k) => `<li style="--ac:${cor}"><span class="gd-num">${k + 1}</span><div class="gd-corpo">
        <div class="gd-tit"><i class="bi ${ic}"></i> ${t}</div><div class="gd-txt">${txt}</div>
        ${origemAqui ? `<div class="gd-origem"><code>${esc(origem)}</code><button type="button" class="btn btn-sm btn-outline-secondary" data-copiar="${esc(origem)}"><i class="bi bi-copy"></i> Copiar</button></div>` : ''}
        ${link ? `<a class="gd-link" href="${link}" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> Abrir no Google</a>` : ''}</div></li>`).join('')}</ol></details>
      ${!podeUsar() ? '<div class="gd-alerta"><i class="bi bi-exclamation-triangle"></i><div>Aberto direto do arquivo o Google não deixa entrar. Use o endereço https do aplicativo instalado.</div></div>' : ''}
      <label class="form-label mt-3" for="gdCid">ID do cliente do Google</label>
      <div class="input-group gd-campo"><span class="input-group-text"><i class="bi bi-key"></i></span>
        <input class="form-control" id="gdCid" name="cid" value="${esc(d.clientId)}" placeholder="123456-abc.apps.googleusercontent.com" autocomplete="off" spellcheck="false">
        <button type="button" class="btn btn-outline-secondary" id="gdColar" title="Colar"><i class="bi bi-clipboard"></i></button></div>
      <div class="gd-valida mini" id="gdValida"></div>
      <div class="text-danger small mt-2" id="erro"></div>`,
      `<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>${d.clientId ? '<button type="button" class="btn btn-outline-danger me-auto order-first" id="gdRemover"><i class="bi bi-trash"></i> Remover</button>' : ''}<button type="submit" class="btn btn-primary" id="gdSalvar"><i class="bi bi-google"></i> ${d.email ? 'Salvar' : 'Salvar e conectar'}</button>`,
      () => {
        const campo = document.getElementById('gdCid'), val = document.getElementById('gdValida'), btn = document.getElementById('gdSalvar');
        const checar = () => {
          const v = campo.value.trim().replace(/\s+/g, ''); if (v !== campo.value) campo.value = v;
          const ok = /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(v);
          val.innerHTML = !v ? '<i class="bi bi-info-circle"></i> Cole o ID gerado no passo 4.' : ok ? '<i class="bi bi-check-circle-fill text-success"></i> Formato correto.' : '<i class="bi bi-x-circle-fill text-danger"></i> Não parece um ID do cliente: deve ser números, hífen, letras e terminar em <b>.apps.googleusercontent.com</b>.';
          campo.classList.toggle('is-valid', ok); campo.classList.toggle('is-invalid', !!v && !ok); btn.disabled = !ok;
        };
        campo.addEventListener('input', checar); checar();
        document.getElementById('gdColar').onclick = async () => { try { campo.value = await navigator.clipboard.readText(); checar(); } catch (e) { campo.focus(); aviso('Use colar do teclado (Ctrl+V ou segurar o dedo no campo).'); } };
        document.querySelectorAll('#janela [data-copiar]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copiar); b.innerHTML = '<i class="bi bi-check2"></i> Copiado'; setTimeout(() => { b.innerHTML = '<i class="bi bi-copy"></i> Copiar'; }, 1800); } catch (e) { aviso('Não foi possível copiar: selecione o endereço e copie.'); } });
        const rem = document.getElementById('gdRemover');
        if (rem) rem.onclick = async () => { if (!confirm('Remover a configuração do Google neste aparelho? As cópias no Drive continuam lá.')) return; const x = lerDrive(); x.clientId = ''; x.email = ''; x.sync = false; TOKEN = null; await gravarDrive(x); fecharJanela(); aviso('Configuração removida.'); render(); };
      },
      async f => {
        const v = f.cid.value.trim();
        const x = lerDrive(), mudou = x.clientId !== v; if (mudou) { x.email = ''; TOKEN = null; } x.clientId = v; await gravarDrive(x);
        if (!x.email && podeUsar()) { setTimeout(() => conectar().catch(e => aviso('Configuração salva, mas não conectou: ' + e.message)), 50); }
        else aviso('Configuração salva.');
      }, true);
  },
  driveConectar: () => conectar().catch(e => aviso('Não conectou: ' + e.message)),
  driveSincronizar: () => sincronizar({ manual: true }),
  driveEnviar: () => enviarBackup().catch(e => aviso('Cópia não enviada: ' + e.message)),
  driveDesconectar: async () => {
    if (!confirm('Desconectar do Google Drive? As cópias que já estão lá continuam guardados.')) return;
    try { if (TOKEN && window.google) google.accounts.oauth2.revoke(TOKEN, () => {}); } catch (e) { /* segue */ }
    TOKEN = null; const d = lerDrive(); d.email = ''; d.nome = ''; await gravarDrive(d); aviso('Google Drive desconectado.'); render();
  },
  driveRestaurar: async () => {
    let lista; try { lista = (await listar()).filter(x => !ehSync(x.name)); } catch (e) { return aviso('Não foi possível listar: ' + e.message); }
    abrirJanela('Restaurar do Google Drive', lista.length ? `<p class="mini">Escolha a cópia. Os dados atuais deste aparelho serão substituídos (fica uma cópia local antes).</p>
      ${lista.map(x => `<button type="button" class="linha w-100 border-0 bg-transparent text-start clicavel drive-item" data-id="${x.id}" data-nome="${esc(x.name)}">
        <div class="ic"><i class="bi ${/\.mfbak$/.test(x.name) ? 'bi-file-earmark-lock' : 'bi-database'}"></i></div><div class="meio"><div class="t">${quando(x.createdTime)}</div><div class="mini">${esc(x.name)} · ${Math.max(1, Math.round((x.size || 0) / 1024))} KB${/\.mfbak$/.test(x.name) ? ' · protegido' : ''}</div></div><i class="bi bi-chevron-right opacity-50"></i></button>`).join('')}`
      : '<div class="vazio-bonito"><i class="bi bi-cloud"></i><div>Nenhuma cópia no Drive ainda. Use "Enviar cópia agora".</div></div>',
      '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Fechar</button>', () => {
        document.querySelectorAll('#janela .drive-item').forEach(b => b.onclick = () => restaurar(b.dataset.id, b.dataset.nome).catch(e => aviso('Não restaurou: ' + e.message)));
      });
  }
});
document.addEventListener('change', async e => {
  if (e.target.id === 'driveSync') {
    const d = lerDrive(); d.sync = e.target.checked; INTERNO = true; try { await gravarDrive(d); } finally { INTERNO = false; }
    if (d.sync) { gravarSync(Object.assign(lerSync(), { base: '' })); aviso('Sincronização ligada. Ligue também nos outros aparelhos com a mesma conta Google.'); render(); sincronizar({ manual: true }); }
    else { aviso('Sincronização desligada neste aparelho.'); render(); }
    return;
  }
  if (e.target.id === 'driveAuto' || e.target.id === 'driveCripto') {
    const d = lerDrive(); if (e.target.id === 'driveAuto') d.auto = e.target.checked; else { d.cripto = e.target.checked; FRASE = null; if (!d.cripto) d.fraseCriada = false; }
    await gravarDrive(d); aviso(e.target.id === 'driveAuto' ? (d.auto ? 'Lembrete diário da cópia ligado.' : 'Lembrete diário desligado.') : (d.cripto ? 'Próximas cópias serão protegidas por frase.' : 'Cópias sem frase.')); render();
  }
});
window.MF_DRIVE = { cifrar, decifrar, cifrado, lerDrive, sincronizar, lerSync };
setTimeout(marcarStatus, 0); new MutationObserver(() => { const el = document.getElementById('syncStatus'); if (el && !el.innerHTML) marcarStatus(); }).observe(document.body, { childList: true, subtree: true });   // usado nos testes
})();
