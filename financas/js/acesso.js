/* ============================================================
   ACESSO: senha única, recuperação, biometria/chave de acesso,
   bloqueio automático, sair. Tudo local, no próprio aparelho.
   ============================================================ */
'use strict';
const { ACOES, esc, aviso, abrirJanela, fecharJanela, botoesPadrao, cfg, setCfg, V, render, titular, $ } = window.MF;

/* ---------- SHA-256 em JS (reserva para quando o navegador não oferece crypto.subtle) ---------- */
function sha256js(bytes) {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const l = bytes.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n); m.set(bytes); m[l] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8); dv.setUint32(n - 8, Math.floor(l / 0x20000000));
  const w = new Uint32Array(64), r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let i = 0; i < n; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) { const s0 = r(w[t - 15], 7) ^ r(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = r(w[t - 2], 17) ^ r(w[t - 2], 19) ^ (w[t - 2] >>> 10); w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  const out = new Uint8Array(32), ov = new DataView(out.buffer); H.forEach((x, i) => ov.setUint32(i * 4, x)); return out;
}
const b64e = u8 => btoa(String.fromCharCode(...new Uint8Array(u8)));
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const aleatorio = n => crypto.getRandomValues(new Uint8Array(n));
const temSubtle = () => !!(window.crypto && crypto.subtle && window.isSecureContext !== false);

/* senha → hash (PBKDF2 quando dá; senão SHA-256 repetido) */
async function hashSenha(senha, saltB64, alg) {
  const salt = b64d(saltB64), dados = new TextEncoder().encode(senha);
  if (alg === 'pbkdf2') {
    const k = await crypto.subtle.importKey('raw', dados, 'PBKDF2', false, ['deriveBits']);
    return b64e(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, k, 256));
  }
  let h = sha256js(new Uint8Array([...salt, ...dados]));
  for (let i = 0; i < 20000; i++) h = sha256js(new Uint8Array([...h, ...salt]));
  return b64e(h);
}
async function novoHash(senha) { const alg = temSubtle() ? 'pbkdf2' : 'sha256x'; const salt = b64e(aleatorio(16)); return { alg, salt, hash: await hashSenha(senha, salt, alg) }; }
async function confere(senha, reg) { if (!reg || !reg.hash) return false; return (await hashSenha(senha, reg.salt, reg.alg)) === reg.hash; }

/* ---------- configuração guardada no banco ---------- */
const ACESSO_PADRAO = { ativo: false, nome: '', senha: null, rec: null, bio: null, bloqueio: 5 };
function lerAcesso() { try { return Object.assign({}, ACESSO_PADRAO, JSON.parse(cfg('acesso', 'null')) || {}); } catch (e) { return { ...ACESSO_PADRAO }; } }
async function gravarAcesso(a) { await DB.transacao(() => setCfg('acesso', JSON.stringify(a))); }
// um nome só: o titular (Pessoas) é o mesmo nome da conta de acesso
const nomeCompleto = () => { const t = titular(); return t && t !== 'Eu' ? t : (lerAcesso().nome || ''); };
const nomeUsuario = () => (nomeCompleto().split(' ')[0]) || 'Você';
async function salvarNomeTitular(n) { const a = lerAcesso(); a.nome = n; await DB.transacao(() => { setCfg('titular_nome', n); setCfg('acesso', JSON.stringify(a)); }); document.querySelector('.ola-lateral')?.remove(); }
const iniciais = n => { const p = String(n || '?').trim().split(/\s+/).filter(x => x.length > 2 || /^[A-ZÀ-Ú]/.test(x)); const v = p.length > 1 ? p[0][0] + p[p.length - 1][0] : (p[0] || '?')[0]; return v.toUpperCase(); };
// foto de perfil (guardada pequena, recortada em quadrado) ou as iniciais
const avatarUsuario = () => avatar('grande bv-av');
const avatar = (cls = '') => { const a = lerAcessoSeguro() || {}; return a.foto ? `<span class="av-mini tem-foto ${cls}"><img src="${a.foto}" alt=""></span>` : `<span class="av-mini ${cls}">${iniciais(nomeCompleto())}</span>`; };
function lerFotoArquivo(arq) {
  return new Promise((ok, erro) => {
    if (!arq || !/^image\//.test(arq.type)) return erro(new Error('Escolha um arquivo de imagem.'));
    const url = URL.createObjectURL(arq), img = new Image();
    img.onload = () => { const t = 320, lado = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = t;
      c.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, t, t); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .85)); };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('Não foi possível ler a imagem.')); };
    img.src = url;
  });
}
const codigoRecuperacao = () => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = aleatorio(16); return Array.from(b, x => L[x % L.length]).join('').match(/.{4}/g).join('-'); };
const normCodigo = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const TEMPOS_BLOQUEIO = [[0, 'Desativado'], [1, '1 minuto'], [2, '2 minutos'], [5, '5 minutos'], [10, '10 minutos'], [15, '15 minutos'], [30, '30 minutos'], [60, '1 hora']];

/* ---------- biometria / chave de acesso (WebAuthn, verificada no próprio aparelho) ---------- */
const bioSuportada = async () => {
  try {
    if (!window.PublicKeyCredential || !window.isSecureContext || !/^https?:$/.test(location.protocol)) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch (e) { return false; }
};
const motivoSemBio = () => location.protocol === 'file:' ? 'Para usar digital, rosto ou chave de acesso, abra o aplicativo instalado pelo endereço https (versão PWA). Aberto direto do arquivo, o navegador bloqueia esse recurso por segurança.' : 'Este aparelho ou navegador não oferece digital, rosto ou chave de acesso.';
// a chave da biometria é deste aparelho: fica no navegador, não no banco (cópias, restauração e sincronização não mexem nela)
function lerBio() {
  try {
    const x = JSON.parse(localStorage.getItem('mf.bio') || 'null'); if (x) return x;
    const a = lerAcesso(); if (a.bio && !localStorage.getItem('mf.bio.mig')) { localStorage.setItem('mf.bio', JSON.stringify(a.bio)); localStorage.setItem('mf.bio.mig', '1'); return a.bio; }
  } catch (e) { /* sem armazenamento */ }
  return null;
}
function gravarBio(x) { try { if (x) localStorage.setItem('mf.bio', JSON.stringify(x)); else localStorage.removeItem('mf.bio'); localStorage.setItem('mf.bio.mig', '1'); } catch (e) { /* sem armazenamento */ } }
async function ativarBiometria() { gravarBio(await criarCredencial()); const a = lerAcesso(); if (a.bio) { a.bio = null; await gravarAcesso(a); } }
async function criarCredencial() {
  const a = lerAcesso();
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: aleatorio(32), rp: { name: 'Minhas Finanças' },
    user: { id: aleatorio(16), name: (a.nome || 'usuario').toLowerCase(), displayName: a.nome || 'Usuário' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000, attestation: 'none' } });
  const r = cred.response, pk = r.getPublicKey ? r.getPublicKey() : null, alg = r.getPublicKeyAlgorithm ? r.getPublicKeyAlgorithm() : -7;
  return { id: b64e(cred.rawId), pk: pk ? b64e(pk) : null, alg };
}
function derParaRaw(der) { // assinatura ES256 vem em DER; o WebCrypto quer r||s
  let i = 2; if (der[1] & 0x80) i += der[1] & 0x7f;
  const ler = () => { i++; const len = der[i++]; let v = der.slice(i, i + len); i += len; while (v.length > 32 && v[0] === 0) v = v.slice(1); const o = new Uint8Array(32); o.set(v, 32 - v.length); return o; };
  const rr = ler(), ss = ler(), out = new Uint8Array(64); out.set(rr); out.set(ss, 32); return out;
}
async function entrarBiometria() {
  const bio = lerBio(); if (!bio) return false;
  const desafio = aleatorio(32);
  const ass = await navigator.credentials.get({ publicKey: { challenge: desafio, allowCredentials: [{ type: 'public-key', id: b64d(bio.id) }], userVerification: 'required', timeout: 60000 } });
  const r = ass.response, cd = JSON.parse(new TextDecoder().decode(r.clientDataJSON));
  const desafioVolta = cd.challenge.replace(/-/g, '+').replace(/_/g, '/');
  if (cd.type !== 'webauthn.get' || b64e(desafio).replace(/=+$/, '') !== desafioVolta.replace(/=+$/, '')) return false;
  const flags = new Uint8Array(r.authenticatorData)[32];
  if (!(flags & 0x04)) return false;                       // usuário verificado (digital/rosto/PIN do aparelho)
  if (!bio.pk || !temSubtle()) return true;               // sem chave pública guardada: confia na verificação do aparelho
  const hashCd = new Uint8Array(await crypto.subtle.digest('SHA-256', r.clientDataJSON));
  const dados = new Uint8Array([...new Uint8Array(r.authenticatorData), ...hashCd]);
  if (bio.alg === -257) {
    const k = await crypto.subtle.importKey('spki', b64d(bio.pk), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, r.signature, dados);
  }
  const k = await crypto.subtle.importKey('spki', b64d(bio.pk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, derParaRaw(new Uint8Array(r.signature)), dados);
}

/* ---------- tela de entrar / bloqueio / criar / recuperar ---------- */
let BLOQUEADO = false, ULTIMA_ACAO = Date.now(), FALHAS = 0, ESPERA_ATE = 0, ATIVAR_BIO_APOS = false;
const olhinho = nome => `<button type="button" class="ac-olho" data-olho="${nome}" aria-label="Mostrar senha"><i class="bi bi-eye"></i></button>`;
const campoSenha = (nome, ph, auto = 'current-password') => `<div class="ac-campo"><i class="bi bi-lock"></i><input type="password" name="${nome}" placeholder="${ph}" autocomplete="${auto}" required>${olhinho(nome)}</div>`;
function telaAcesso(modo, msg = '') {
  BLOQUEADO = modo !== 'pronto';
  document.body.classList.toggle('bloqueado', BLOQUEADO);
  let el = document.getElementById('telaAcesso');
  if (modo === 'pronto') { if (el) { el.classList.add('saindo'); setTimeout(() => el.remove(), 450); } ULTIMA_ACAO = Date.now(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'telaAcesso'; document.body.appendChild(el); }
  el.classList.remove('saindo');
  const a = lerAcesso(), nome = a.nome || nomeUsuario();
  const cab = `<div class="ac-avatar ${a.foto && modo !== 'criar' ? 'tem-foto' : ''}">${modo === 'criar' ? '<i class="bi bi-person-plus"></i>' : a.foto ? `<img src="${a.foto}" alt="">` : iniciais(nome)}</div>`;
  const corpo = {
    entrar: () => `${cab}<h1 class="ac-ola">Olá, ${esc(nome)}</h1><p class="ac-sub">${esc(msg || 'Digite sua senha para entrar')}</p>
      <form id="acForm" autocomplete="on"><input type="text" name="usuario" value="${esc(nome)}" autocomplete="username" hidden>${campoSenha('senha', 'Senha')}
      <div class="ac-erro" id="acErro"></div><button class="ac-btn" type="submit"><i class="bi bi-box-arrow-in-right"></i> Entrar</button></form>
      <div id="acBio"></div>
      <button type="button" class="ac-link" data-ac="recuperar"><i class="bi bi-question-circle"></i> Esqueci minha senha</button>`,
    criar: () => `${cab}<h1 class="ac-ola">Bem-vindo!</h1><p class="ac-sub">Crie seu acesso para proteger suas finanças neste aparelho</p>
      <form id="acForm"><div class="ac-campo"><i class="bi bi-person"></i><input name="nome" placeholder="Seu nome completo" maxlength="80" value="${esc(nomeCompleto())}" autocomplete="name" required></div>
      ${campoSenha('senha', 'Crie uma senha (mín. 4)', 'new-password')}${campoSenha('senha2', 'Repita a senha', 'new-password')}
      <div class="ac-erro" id="acErro"></div><button class="ac-btn" type="submit"><i class="bi bi-shield-check"></i> Criar acesso</button></form>
      <button type="button" class="ac-link" data-ac="semSenha">Usar sem senha por enquanto</button>`,
    recuperar: () => `${cab}<h1 class="ac-ola">Recuperar acesso</h1><p class="ac-sub">Use o código de recuperação que você guardou ao criar a senha</p>
      <form id="acForm"><div class="ac-campo"><i class="bi bi-key"></i><input name="codigo" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" required></div>
      ${campoSenha('senha', 'Nova senha (mín. 4)', 'new-password')}${campoSenha('senha2', 'Repita a nova senha', 'new-password')}
      <div class="ac-erro" id="acErro"></div><button class="ac-btn" type="submit"><i class="bi bi-arrow-repeat"></i> Trocar senha e entrar</button></form>
      <button type="button" class="ac-link" data-ac="entrar"><i class="bi bi-arrow-left"></i> Voltar</button>`,
    codigo: () => `<div class="ac-avatar ok"><i class="bi bi-key-fill"></i></div><h1 class="ac-ola">Guarde este código</h1>
      <p class="ac-sub">Ele é a única forma de recuperar o acesso se você esquecer a senha. Anote ou salve num lugar seguro.</p>
      <div class="ac-codigo" id="acCodigo">${esc(msg)}</div>
      <div class="ac-acoes"><button type="button" class="ac-btn sec" data-ac="copiar"><i class="bi bi-clipboard"></i> Copiar</button><button type="button" class="ac-btn sec" data-ac="baixar"><i class="bi bi-download"></i> Baixar</button></div>
      <label class="ac-check"><input type="checkbox" id="acGuardei"> Já guardei o código</label>
      <button type="button" class="ac-btn" data-ac="continuar" id="acContinuar" disabled><i class="bi bi-arrow-right"></i> Continuar</button>`
  }[modo]();
  el.innerHTML = `<div class="ab-bolhas"><span></span><span></span><span></span></div><div class="ac-caixa">${corpo}</div>
    <div class="ab-rodape"><i class="bi bi-shield-lock"></i> Minhas Finanças · dados só neste aparelho</div>`;
  const f = el.querySelector('#acForm');
  el.querySelectorAll('[data-olho]').forEach(b => b.onclick = () => { const i = el.querySelector(`[name=${b.dataset.olho}]`); const v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.innerHTML = `<i class="bi ${v ? 'bi-eye-slash' : 'bi-eye'}"></i>`; });
  el.querySelectorAll('[data-ac]').forEach(b => b.onclick = () => acaoAcesso(b.dataset.ac, msg));
  const g = el.querySelector('#acGuardei'); if (g) g.onchange = () => { el.querySelector('#acContinuar').disabled = !g.checked; };
  if (f) {
    setTimeout(() => (f.querySelector('input:not([hidden]):not([value]), input[name=senha]') || f.querySelector('input:not([hidden])'))?.focus(), 250);
    f.onsubmit = async e => { e.preventDefault(); const erro = el.querySelector('#acErro'); erro.textContent = ''; try { await enviarAcesso(modo, f, erro); } catch (err) { console.error(err); erro.textContent = 'Algo deu errado: ' + err.message; } };
  }
  if (modo === 'entrar') bioSuportada().then(ok => {
    const box = el.querySelector('#acBio'); if (!box) return;
    const icones = '<span class="ac-bio-ics"><i class="bi bi-fingerprint"></i><i class="bi bi-person-bounding-box"></i><i class="bi bi-key"></i></span>';
    const erroEl = () => el.querySelector('#acErro');
    const oferecerAtivar = (txt) => {
      box.innerHTML = `<div class="ac-ou"><span>ou</span></div><button type="button" class="ac-btn bio sec-bio" id="acBioBtn">${icones} ${txt || 'Ativar biometria neste aparelho'}</button><div class="ac-bio-dica" id="acBioDica"></div>`;
      el.querySelector('#acBioBtn').onclick = async () => {
        const campo = el.querySelector('[name=senha]'), dica = el.querySelector('#acBioDica');
        if (!campo.value) { dica.innerHTML = '<i class="bi bi-arrow-up-circle"></i> Digite sua senha acima e toque aqui de novo para ativar.'; campo.focus(); campo.closest('.ac-campo')?.classList.add('pisca'); setTimeout(() => campo.closest('.ac-campo')?.classList.remove('pisca'), 1200); return; }
        dica.textContent = '';
        let cred = null;
        try { cred = await criarCredencial(); } catch (e) { dica.textContent = 'Biometria cancelada ou indisponível neste aparelho.'; return; }   // pede a digital logo no toque (o navegador exige)
        if (!(await confere(campo.value, lerAcesso().senha))) { erroEl().textContent = 'Senha incorreta: a biometria não foi ativada.'; campo.value = ''; campo.focus(); return; }
        gravarBio(cred); FALHAS = 0; aviso('Biometria ativada! Da próxima vez entre com a digital, o rosto ou a chave de acesso.'); telaAcesso('pronto'); aposEntrar();
      };
    };
    if (ok && lerBio()) {
      box.innerHTML = `<div class="ac-ou"><span>ou</span></div><button type="button" class="ac-btn bio" id="acBioBtn">${icones} Entrar com biometria</button><div class="ac-bio-dica" id="acBioDica"></div>`;
      const tentar = async silencioso => { try { if (await entrarBiometria()) { FALHAS = 0; telaAcesso('pronto'); aposEntrar(); } else if (!silencioso) erroEl().textContent = 'Não foi possível confirmar. Use a senha.'; }
        catch (e) { if (silencioso) return; if (e && (e.name === 'NotAllowedError' || e.name === 'AbortError')) erroEl().textContent = 'Biometria cancelada. Toque de novo ou use a senha.';
          else { gravarBio(null); oferecerAtivar('Ativar a biometria de novo'); el.querySelector('#acBioDica').textContent = 'A biometria deste aparelho não foi encontrada. Digite a senha e ative de novo.'; } } };
      el.querySelector('#acBioBtn').onclick = () => tentar(false);
      setTimeout(() => tentar(true), 500); // já oferece a digital/rosto; se o navegador exigir um toque, fica o botão
    } else if (ok) {
      oferecerAtivar();
    } else {
      box.innerHTML = `<div class="ac-ou"><span>ou</span></div><button type="button" class="ac-btn bio indisp" id="acBioBtn">${icones} Biometria / chave</button><div class="ac-bio-dica" id="acBioDica"></div>`;
      el.querySelector('#acBioBtn').onclick = () => { el.querySelector('#acBioDica').textContent = motivoSemBio(); };
    }
  });
}
async function enviarAcesso(modo, f, erro) {
  const a = lerAcesso();
  if (modo === 'entrar') {
    if (Date.now() < ESPERA_ATE) { erro.textContent = `Muitas tentativas. Aguarde ${Math.ceil((ESPERA_ATE - Date.now()) / 1000)} s.`; return; }
    if (await confere(f.senha.value, a.senha)) {
      FALHAS = 0;
      if (ATIVAR_BIO_APOS) { ATIVAR_BIO_APOS = false; try { await ativarBiometria(); aviso('Pronto! Da próxima vez entre com a digital, o rosto ou a chave de acesso.'); } catch (e) { aviso('Biometria não ativada: ' + (e.message || 'cancelado')); } }
      telaAcesso('pronto'); aposEntrar(); return;
    }
    FALHAS++; if (FALHAS >= 5) { ESPERA_ATE = Date.now() + 30000; FALHAS = 0; }
    erro.textContent = 'Senha incorreta.'; f.senha.value = ''; f.senha.focus();
    f.closest('.ac-caixa').classList.remove('treme'); void f.offsetWidth; f.closest('.ac-caixa').classList.add('treme'); return;
  }
  const s1 = f.senha.value, s2 = f.senha2.value;
  if (s1.length < 4) { erro.textContent = 'A senha precisa ter pelo menos 4 caracteres.'; return; }
  if (s1 !== s2) { erro.textContent = 'As senhas não conferem.'; return; }
  if (modo === 'criar') {
    const nome = f.nome.value.trim(); if (!nome) { erro.textContent = 'Informe seu nome.'; return; }
    const cod = codigoRecuperacao();
    Object.assign(a, { ativo: true, nome, senha: await novoHash(s1), rec: await novoHash(normCodigo(cod)) });
    await gravarAcesso(a); await salvarNomeTitular(nome); telaAcesso('codigo', cod); return;
  }
  if (modo === 'recuperar') {
    if (!(await confere(normCodigo(f.codigo.value), a.rec))) { erro.textContent = 'Código de recuperação incorreto.'; return; }
    const cod = codigoRecuperacao();
    Object.assign(a, { senha: await novoHash(s1), rec: await novoHash(normCodigo(cod)) });
    await gravarAcesso(a); telaAcesso('codigo', cod);
  }
}
function acaoAcesso(ac, msg) {
  if (ac === 'recuperar') return telaAcesso('recuperar');
  if (ac === 'entrar') return telaAcesso('entrar');
  if (ac === 'semSenha') {
    const campo = document.querySelector('#telaAcesso [name=nome]'), nome = campo ? campo.value.trim() : '';
    if (!nome) { document.getElementById('acErro').textContent = 'Informe pelo menos o seu nome.'; campo?.focus(); return; }
    const a = lerAcesso(); a.ativo = false; gravarAcesso(a).then(() => salvarNomeTitular(nome)).then(() => { telaAcesso('pronto'); aposEntrar(); aviso('Sem senha por enquanto. Ative em Ajustes › Acesso e segurança.'); }); return;
  }
  if (ac === 'copiar') { navigator.clipboard?.writeText(msg).then(() => aviso('Código copiado.'), () => aviso('Não deu para copiar; anote o código.')); return; }
  if (ac === 'baixar') { const b = new Blob([`Minhas Finanças – código de recuperação\n\n${msg}\n\nNome: ${nomeUsuario()}\nGerado em ${new Date().toLocaleString('pt-BR')}\n`], { type: 'text/plain' }); const u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = 'codigo-recuperacao-minhas-financas.txt'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); return; }
  if (ac === 'continuar') { telaAcesso('pronto'); aposEntrar(); }
}
function aposEntrar() { if (typeof render === 'function') render(); pintarUsuario(); }

/* ---------- bloquear, sair e bloqueio automático ---------- */
function bloquear(motivo = 'Bloqueado. Digite sua senha para continuar') { const a = lerAcesso(); if (!a.ativo || !a.senha) return aviso('Crie uma senha em Ajustes para poder bloquear.'); if (typeof fecharJanela === 'function') fecharJanela(); telaAcesso('entrar', motivo); }
function sair() { const a = lerAcesso(); if (typeof fecharJanela === 'function') fecharJanela(); V.tela = 'painel'; V.bem = null; V.busca = ''; try { localStorage.setItem('mf.tela', 'painel'); } catch (e) { /* ignora */ }
  if (!a.ativo || !a.senha) { render(); return aviso('Sem senha ativa: não há o que encerrar. Crie uma em Ajustes.'); }
  document.getElementById('conteudo').innerHTML = ''; telaAcesso('entrar', 'Você saiu. Até logo!'); }
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(t => document.addEventListener(t, () => { ULTIMA_ACAO = Date.now(); }, { passive: true }));
function checarInatividade() {
  if (BLOQUEADO) return; const a = lerAcessoSeguro(); if (!a || !a.ativo || !a.senha || !Number(a.bloqueio)) return;
  if (Date.now() - ULTIMA_ACAO > Number(a.bloqueio) * 60000) bloquear('Bloqueado por inatividade');
}
const lerAcessoSeguro = () => { try { return lerAcesso(); } catch (e) { return null; } };
setInterval(checarInatividade, 10000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checarInatividade(); });

/* nome do usuário fixo no topo e no menu */
function pintarUsuario() {
  const n = nomeUsuario(), a = lerAcessoSeguro() || {};
  const b = document.getElementById('btnUsuario');
  if (b) b.innerHTML = `${avatar()}<span class="nome-topo d-none d-md-inline">${esc(n)}</span>${a.ativo && a.senha ? '<i class="bi bi-shield-lock-fill text-info ms-1 d-none d-md-inline" title="Protegido por senha"></i>' : ''}`;
  const l = document.getElementById('menuLateral');
  if (l && !l.querySelector('.ola-lateral')) l.insertAdjacentHTML('afterbegin', `<div class="ola-lateral" data-acao="fotoPerfil" title="Foto de perfil">${avatar('grande')}<div><small>Olá,</small><b>${esc(n)}</b></div></div>`);
}

/* início: chamado depois que o banco abriu */
function iniciarAcesso() {
  const a = lerAcesso();
  // une o nome do titular (Pessoas) com o da conta: fica um só
  const t = cfg('titular_nome', ''); if (!t && a.nome) salvarNomeTitular(a.nome); else if (t && a.nome !== t && (a.ativo || a.nome)) salvarNomeTitular(t);
  pintarUsuario();
  if (a.ativo && a.senha) telaAcesso('entrar');
  else if (!cfg('acesso', null)) telaAcesso('criar');      // primeira vez: oferece criar o acesso
}

/* ---------- ajustes: modais ---------- */
function blocoAcessoAjustes() {
  const a = lerAcesso(), on = a.ativo && a.senha;
  return `<div class="col-12"><section class="painel"><div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
    <h2 class="mb-0"><i class="bi bi-shield-lock"></i>Acesso e segurança</h2>
    <div class="d-flex gap-2">${on ? '<button class="btn btn-outline-secondary btn-sm" data-acao="bloquearAgora"><i class="bi bi-lock"></i> Bloquear</button><button class="btn btn-outline-danger btn-sm" data-acao="sairConta"><i class="bi bi-box-arrow-right"></i> Sair</button>' : ''}</div></div>
    <div class="ac-perfil"><button type="button" class="av-editar" data-acao="fotoPerfil" title="Foto de perfil">${avatar('grande')}<i class="bi bi-camera-fill"></i></button><div class="flex-grow-1 min-w-0"><b>${nomeCompleto() ? esc(nomeCompleto()) : '<span class="text-danger">Defina seu nome</span>'}</b><div class="mini">${on ? '<span class="pos"><i class="bi bi-shield-check"></i> Protegido por senha</span>' : '<span class="neg"><i class="bi bi-shield-exclamation"></i> Sem senha</span>'}${a.bio ? ' · <i class="bi bi-fingerprint"></i> biometria ativa' : ''}</div></div>
      <div class="d-flex gap-2 flex-wrap justify-content-end"><button class="btn btn-outline-secondary btn-sm" data-acao="fotoPerfil"><i class="bi bi-camera"></i> Foto</button><button class="btn ${nomeCompleto() ? 'btn-outline-secondary' : 'btn-warning'} btn-sm" data-acao="editarNomeUsuario"><i class="bi bi-pencil"></i> Nome</button></div></div>
    <div class="grade-escolha mt-3">
      ${on ? `<button type="button" class="escolha" style="--ac:#2366c4" data-acao="alterarSenha"><span class="ab-ic"><i class="bi bi-key"></i></span><b>Alterar senha</b><small class="mini">pede a senha atual</small></button>
      <button type="button" class="escolha" style="--ac:#f08c00" data-acao="novoCodigoRec"><span class="ab-ic"><i class="bi bi-life-preserver"></i></span><b>Código de recuperação</b><small class="mini">gerar um novo</small></button>
      <button type="button" class="escolha" style="--ac:#0ca678" data-acao="biometria"><span class="ab-ic"><i class="bi bi-fingerprint"></i></span><b>${lerBio() ? 'Remover biometria' : 'Biometria / chave de acesso'}</b><small class="mini">digital, rosto ou PIN do aparelho</small></button>
      <button type="button" class="escolha" style="--ac:#e03131" data-acao="desativarSenha"><span class="ab-ic"><i class="bi bi-unlock"></i></span><b>Desativar senha</b><small class="mini">abrir sem pedir senha</small></button>`
      : `<button type="button" class="escolha" style="--ac:#2f9e44" data-acao="criarSenha"><span class="ab-ic"><i class="bi bi-shield-plus"></i></span><b>Criar senha</b><small class="mini">proteger o aplicativo neste aparelho</small></button>`}
    </div>
    <div class="row g-3 mt-1 align-items-end"><div class="col-sm-6 col-lg-4"><label class="form-label"><i class="bi bi-hourglass-split me-1"></i>Bloqueio automático</label>
      <select class="form-select" id="selBloqueio" ${on ? '' : 'disabled'}>${TEMPOS_BLOQUEIO.map(([v, r]) => `<option value="${v}" ${Number(a.bloqueio) === v ? 'selected' : ''}>${v ? 'Após ' + r + ' sem uso' : r}</option>`).join('')}</select></div>
      <div class="col-sm-6 col-lg-8 mini">A senha impede que outra pessoa abra o aplicativo neste aparelho. Ela não criptografa o arquivo da cópia de segurança.</div></div>
  </section></div>`;
}
function modalSenha(titulo, campos, ok) {
  abrirJanela(titulo, `<div class="row g-3">${campos.map(([n, r, auto]) => `<div class="col-12"><label class="form-label">${r}</label><div class="input-group"><span class="input-group-text"><i class="bi bi-lock"></i></span><input type="password" class="form-control" name="${n}" autocomplete="${auto || 'current-password'}" required></div></div>`).join('')}</div><div class="text-danger small mt-2" id="erro"></div>`,
    botoesPadrao('Confirmar'), f => setTimeout(() => f.querySelector('input')?.focus(), 300), async f => { const e = await ok(f); if (e && e.manter) return false; if (e) { $('#erro').textContent = e; return false; } });
}
function mostrarCodigoModal(cod) {
  abrirJanela('Novo código de recuperação', `<p class="mini">Guarde este código: é a única forma de recuperar o acesso se esquecer a senha. <b>O código anterior deixou de valer.</b></p><div class="ac-codigo claro">${esc(cod)}</div>`,
    `<button type="button" class="btn btn-outline-secondary" id="btnCopCod"><i class="bi bi-clipboard"></i> Copiar</button><button type="button" class="btn btn-outline-secondary" id="btnBaixCod"><i class="bi bi-download"></i> Baixar</button><button type="button" class="btn btn-warning fw-semibold" data-bs-dismiss="modal">Já guardei</button>`,
    () => { $('#btnCopCod').onclick = () => acaoAcesso('copiar', cod); $('#btnBaixCod').onclick = () => acaoAcesso('baixar', cod); });
}
Object.assign(ACOES, {
  usuario: () => { const a = lerAcesso(), on = a.ativo && a.senha;
    abrirJanela('Conta – ' + nomeUsuario(), `<div class="ac-perfil mb-3"><button type="button" class="av-editar" data-acao="fotoPerfil" title="Foto de perfil">${avatar('grande')}<i class="bi bi-camera-fill"></i></button><div><b>${esc(nomeUsuario())}</b><div class="mini">${on ? 'Protegido por senha' : 'Sem senha'}${on && Number(a.bloqueio) ? ' · bloqueia após ' + TEMPOS_BLOQUEIO.find(x => x[0] === Number(a.bloqueio))?.[1] : ''}</div></div></div>
      <div class="grade-escolha">${on ? `<button type="button" class="escolha" style="--ac:#2366c4" data-acao="bloquearAgora"><span class="ab-ic"><i class="bi bi-lock"></i></span><b>Bloquear</b><small class="mini">volta de onde parou</small></button>
      <button type="button" class="escolha" style="--ac:#e03131" data-acao="sairConta"><span class="ab-ic"><i class="bi bi-box-arrow-right"></i></span><b>Sair</b><small class="mini">volta ao início ao entrar</small></button>` : `<button type="button" class="escolha" style="--ac:#2f9e44" data-acao="criarSenha"><span class="ab-ic"><i class="bi bi-shield-plus"></i></span><b>Criar senha</b><small class="mini">proteger o aplicativo</small></button>`}
      <button type="button" class="escolha" style="--ac:#7048e8" data-acao="irSeguranca"><span class="ab-ic"><i class="bi bi-gear"></i></span><b>Acesso e segurança</b><small class="mini">senha, biometria, bloqueio</small></button></div>`,
      '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Fechar</button>'); },
  irSeguranca: () => { fecharJanela(); ACOES.ir('ajustes'); setTimeout(() => document.querySelector('.ac-perfil')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300); },
  bloquearAgora: () => bloquear(),
  sairConta: () => sair(),
  criarSenha: () => { fecharJanela(); telaAcesso('criar'); },
  alterarSenha: () => modalSenha('Alterar senha', [['atual', 'Senha atual'], ['nova', 'Nova senha (mín. 4)', 'new-password'], ['nova2', 'Repita a nova senha', 'new-password']], async f => {
    const a = lerAcesso(); if (!(await confere(f.atual.value, a.senha))) return 'Senha atual incorreta.';
    if (f.nova.value.length < 4) return 'A nova senha precisa ter pelo menos 4 caracteres.'; if (f.nova.value !== f.nova2.value) return 'As senhas novas não conferem.';
    a.senha = await novoHash(f.nova.value); await gravarAcesso(a); aviso('Senha alterada.');
  }),
  novoCodigoRec: () => modalSenha('Novo código de recuperação', [['atual', 'Confirme sua senha']], async f => {
    const a = lerAcesso(); if (!(await confere(f.atual.value, a.senha))) return 'Senha incorreta.';
    const cod = codigoRecuperacao(); a.rec = await novoHash(normCodigo(cod)); await gravarAcesso(a); mostrarCodigoModal(cod); return { manter: true }; // troca o conteúdo da janela pelo código (não fecha)
  }),
  desativarSenha: () => modalSenha('Desativar senha', [['atual', 'Confirme sua senha']], async f => {
    const a = lerAcesso(); if (!(await confere(f.atual.value, a.senha))) return 'Senha incorreta.';
    Object.assign(a, { ativo: false, senha: null, rec: null, bio: null }); await gravarAcesso(a); gravarBio(null); aviso('Senha desativada: o aplicativo abre direto.'); pintarUsuario();
  }),
  biometria: async () => {
    const a = lerAcesso();
    if (lerBio()) { if (!confirm('Remover a entrada por biometria/chave de acesso deste aparelho?')) return; gravarBio(null); if (a.bio) { a.bio = null; await gravarAcesso(a); } aviso('Biometria removida deste aparelho.'); return render(); }
    if (!(await bioSuportada())) return abrirJanela('Biometria / chave de acesso', `<div class="vazio-bonito"><i class="bi bi-fingerprint"></i><div>${esc(motivoSemBio())}</div></div><p class="mini mt-3 mb-0">Funciona com digital ou reconhecimento facial no Android e no iPhone (Face ID / Touch ID), e com Windows Hello, conforme o aparelho.</p>`, '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Entendi</button>');
    try { await ativarBiometria(); aviso('Biometria ativada. Na próxima entrada é só usar a digital ou o rosto.'); render(); } catch (e) { aviso('Não foi possível ativar: ' + (e.message || 'cancelado')); }
  },
  fotoPerfil: () => {
    const a = lerAcesso();
    const corpo = `<div class="text-center"><div class="foto-prev mx-auto mb-3" id="fotoPrev">${a.foto ? `<img src="${a.foto}" alt="">` : `<span>${iniciais(nomeUsuario())}</span>`}</div>
      <div class="d-flex flex-wrap gap-2 justify-content-center">
        <label class="btn btn-warning fw-semibold mb-0"><i class="bi bi-image"></i> ${a.foto ? 'Alterar foto' : 'Adicionar foto'}<input type="file" accept="image/*" id="fotoArq" hidden></label>
        <label class="btn btn-outline-secondary mb-0 d-md-none"><i class="bi bi-camera"></i> Tirar foto<input type="file" accept="image/*" capture="user" id="fotoCam" hidden></label>
        ${a.foto ? '<button type="button" class="btn btn-outline-danger" id="fotoRem"><i class="bi bi-trash"></i> Remover foto</button>' : ''}</div>
      <p class="mini mt-3 mb-0">A foto é recortada em quadrado e aparece no topo, no menu e na tela de entrar.</p></div>`;
    abrirJanela('Foto de perfil', corpo, '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Fechar</button>', () => {
      const salvar = async foto => { const x = lerAcesso(); x.foto = foto; await gravarAcesso(x); document.querySelector('.ola-lateral')?.remove(); fecharJanela(); render(); aviso(foto ? 'Foto de perfil salva.' : 'Foto removida.'); };
      const ao = async e => { const arq = e.target.files[0]; if (!arq) return; try { await salvar(await lerFotoArquivo(arq)); } catch (err) { aviso(err.message); } };
      document.getElementById('fotoArq').onchange = ao; const cam = document.getElementById('fotoCam'); if (cam) cam.onchange = ao;
      const rem = document.getElementById('fotoRem'); if (rem) rem.onclick = () => { if (confirm('Remover a foto de perfil?')) salvar(null); };
    });
  },
  editarNomeUsuario: () => ACOES.editarTitular()
});
document.addEventListener('change', async e => { if (e.target.id === 'selBloqueio') { const a = lerAcesso(); a.bloqueio = Number(e.target.value); await gravarAcesso(a); ULTIMA_ACAO = Date.now(); aviso(a.bloqueio ? 'Bloqueio automático: ' + TEMPOS_BLOQUEIO.find(x => x[0] === a.bloqueio)[1] + ' sem uso.' : 'Bloqueio automático desativado.'); } });
